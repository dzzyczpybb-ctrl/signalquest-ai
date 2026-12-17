"""Builds the Irvine map from public data. Run only to refresh it:

    python3 -m venv /tmp/map && /tmp/map/bin/pip install shapely
    /tmp/map/bin/python scripts/build-irvine-map.py

Then run build-tustin-areas.py, build-irvine-streets.py and build-irvine-blocks.py,
because this replaces the files they add to.

Boundaries and home counts: 2020 Census blocks (U.S. Census Bureau, public domain).
Names, streets, parks and water: OpenStreetMap contributors (ODbL).

A neighborhood is a group of whole Census blocks. Each block joins the nearest
OpenStreetMap neighborhood name, where crossing a major road counts as much
farther. The edges are therefore approximate. City of Irvine map data is not used:
the city allows non-commercial use only.
"""

import heapq
import json
import re
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

from shapely import STRtree
from shapely.affinity import scale
from shapely.geometry import LineString, Point, mapping, shape
from shapely.ops import linemerge, polygonize, unary_union

ROOT = Path(__file__).resolve().parent.parent
CENSUS = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/"
OVERPASS = "https://overpass-api.de/api/interpreter"
WEST, SOUTH, EAST, NORTH = -117.880, 33.590, -117.665, 33.785
# Freeways and main roads continue past the city, so the map has no hard edge.
WIDE = (33.40, -118.15, 34.00, -117.40)

# Shrinks longitude so that distances are equal in both directions at Irvine.
KX = 0.8325
METER = 1 / 111_000

# Railway-era place names that no longer exist, a planning name locals don't use, and
# Altair, one gated community that would otherwise take in most of Portola Springs.
NOT_NEIGHBORHOODS = {"Kathryn", "Frances", "Myford", "Lower Peters Canyon", "Altair"}
# Well-known neighborhoods OpenStreetMap has only as a named residential area.
ALSO_NEIGHBORHOODS = {"West Irvine", "Northpark", "University Hills"}
# Places that belong to a neighborhood but are cut off from its name by a major road.
PART_OF = {
    "Central Park West": "Irvine Business Complex",
    "Park Place": "Irvine Business Complex",
    "Villa Siena": "Irvine Business Complex",
    "Toscana Apartments Community": "Irvine Business Complex",
    "Elements Apartments*": "Irvine Business Complex",
    "Monarch Park at Portola Springs": "Portola Springs",
}
RENAME = {
    "UCI - North Campus": "UCI North Campus",
    "University of California, Irvine": "UC Irvine",
    "Walnut": "Walnut (College Park)",
}


def post(url, params):
    request = urllib.request.Request(
        url,
        data=urllib.parse.urlencode(params).encode(),
        headers={"User-Agent": "neighborhood-map-build/1.0", "Accept": "application/json"},
    )
    for attempt in range(4):
        try:
            return json.load(urllib.request.urlopen(request, timeout=180))
        except Exception:
            if attempt == 3:
                raise
            time.sleep(10)


def census(layer, **params):
    features = []
    while True:
        page = post(
            f"{CENSUS}{layer}/query",
            {
                "where": "1=1", "outFields": "*", "outSR": 4326, "geometryPrecision": 6,
                "f": "geojson", "resultOffset": len(features), "resultRecordCount": 500, **params,
            },
        )["features"]
        features += page
        if len(page) < 500:
            return features


def overpass(*selectors, area=(SOUTH, WEST, NORTH, EAST)):
    body = "".join(f"{selector}{str(area)};" for selector in selectors)
    return post(OVERPASS, {"data": f"[out:json][timeout:170];({body});out geom;"})["elements"]


flat = lambda geometry: scale(geometry, KX, 1, origin=(0, 0))
unflat = lambda geometry: scale(geometry, 1 / KX, 1, origin=(0, 0))


def to_geometry(element):
    """An OpenStreetMap element as a point, line or area."""
    if element["type"] == "node":
        return flat(Point(element["lon"], element["lat"]))
    rings = (
        [element["geometry"]]
        if element["type"] == "way"
        else [m["geometry"] for m in element["members"] if "geometry" in m and m["role"] != "inner"]
    )
    lines = [flat(LineString([(p["lon"], p["lat"]) for p in ring])) for ring in rings if len(ring) > 1]
    if "highway" in element["tags"]:
        return lines[0]
    return unary_union(list(polygonize(unary_union(lines))))


def rounded(value):
    if isinstance(value, float):
        return round(value, 5)
    if isinstance(value, (list, tuple)):
        return [rounded(item) for item in value]
    return value


def feature(geometry, **properties):
    shaped = mapping(unflat(geometry))
    return {
        "type": "Feature",
        "properties": properties,
        "geometry": {"type": shaped["type"], "coordinates": rounded(shaped["coordinates"])},
    }


def save(path, data):
    target = ROOT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"{path}: {target.stat().st_size / 1024:.0f} KB")


print("Downloading")
city = flat(shape(census(
    "tigerWMS_Current/MapServer/28", where="STATE='06' AND BASENAME='Irvine'")[0]["geometry"])).buffer(0)
blocks = []
for item in census(
    "tigerWMS_Census2020/MapServer/10", geometry=f"{WEST},{SOUTH},{EAST},{NORTH}",
    geometryType="esriGeometryEnvelope", inSR=4326, spatialRel="esriSpatialRelIntersects"):
    area = flat(shape(item["geometry"])).buffer(0)
    if city.contains(area.representative_point()):
        blocks.append((area, item["properties"]["HU100"] or 0, item["properties"]["POP100"] or 0))
states = census("State_County/MapServer/54", maxAllowableOffset=0.02, geometryPrecision=3)
places = overpass(
    'node["place"="suburb"]', 'way["landuse"="residential"]["name"]',
    'relation["landuse"="residential"]["name"]', 'way["leisure"="park"]["name"]')
roads = overpass('way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)$"]')
far_roads = overpass('way["highway"~"^(motorway|trunk|primary)$"]', area=WIDE)
nature = overpass(
    'way["leisure"="park"]', 'relation["leisure"="park"]', 'way["natural"="water"]', 'relation["natural"="water"]')

print("Grouping blocks")
areas = [area for area, _, _ in blocks]
seeds = defaultdict(list)
for place in places:
    name = place["tags"]["name"]
    is_suburb = place["tags"].get("place") == "suburb"
    home = PART_OF.get(name) or (name if is_suburb or name in ALSO_NEIGHBORHOODS else None)
    geometry = to_geometry(place)
    if not home or home in NOT_NEIGHBORHOODS or geometry.is_empty or not city.contains(geometry.representative_point()):
        continue
    inside = [i for i, area in enumerate(areas) if geometry.contains(area.representative_point())]
    seeds[home] += inside or [min(range(len(areas)), key=lambda i: areas[i].distance(geometry))]

MAJOR = {"motorway", "trunk", "primary", "secondary"}
major = STRtree([to_geometry(road) for road in roads if road["tags"]["highway"] in MAJOR])
tree = STRtree(areas)
neighbors = defaultdict(list)
for i, area in enumerate(areas):
    for j in map(int, tree.query(area, predicate="intersects")):
        if j <= i:
            continue
        edge = area.intersection(areas[j])
        if edge.length < 5 * METER:
            continue
        pieces = [piece for piece in getattr(edge, "geoms", [edge]) if piece.length > 0]
        on_major = sum(
            piece.length for piece in pieces
            if len(major.query(piece.interpolate(0.5, normalized=True), predicate="dwithin", distance=30 * METER))
        ) > edge.length / 2
        distance = area.representative_point().distance(areas[j].representative_point())
        cost = distance * 5 + 400 * METER if on_major else distance
        neighbors[i].append((j, cost))
        neighbors[j].append((i, cost))

owner = {}
queue = [(0, i, name) for name, found in sorted(seeds.items()) for i in found]
heapq.heapify(queue)
while queue:
    cost, i, name = heapq.heappop(queue)
    if i in owner:
        continue
    owner[i] = name
    for j, step in neighbors[i]:
        if j not in owner:
            heapq.heappush(queue, (cost + step, j, name))
assert len(owner) == len(blocks), "Some blocks are cut off from every neighborhood."
assert set(owner.values()) == set(seeds), f"No blocks left for {set(seeds) - set(owner.values())}."

groups = {name: unary_union([areas[i] for i in owner if owner[i] == name]).buffer(0) for name in seeds}

# Simplify shared edges once, so that neighbors still meet exactly.
network = linemerge(unary_union([group.boundary for group in groups.values()]))
pieces = list(polygonize([arc.simplify(6 * METER) for arc in network.geoms]))
zones = {
    name: unary_union([piece for piece in pieces if group.contains(piece.representative_point())])
    for name, group in groups.items()
}

zone_list, zone_features = [], []
for name in sorted(zones, key=lambda name: RENAME.get(name, name)):
    label = RENAME.get(name, name)
    zone_id = "irvine-ca-" + re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")
    largest = max(getattr(zones[name], "geoms", [zones[name]]), key=lambda part: part.area)
    center = mapping(unflat(largest.representative_point()))["coordinates"]
    homes = sum(blocks[i][1] for i in owner if owner[i] == name)
    zone_list.append({
        "id": zone_id, "name": label, "homes": homes, "center": rounded(center),
        "bounds": rounded(unflat(zones[name]).bounds),
    })
    zone_features.append(feature(zones[name], id=zone_id, name=label))

total_homes, total_people = sum(b[1] for b in blocks), sum(b[2] for b in blocks)
assert sum(zone["homes"] for zone in zone_list) == total_homes
covered = unary_union(list(zones.values())).area / city.area
print(f"{len(zone_list)} neighborhoods, {total_homes} homes, {total_people} people, {covered:.1%} of the city")

print("Saving")
save("lib/map/irvine-zones.json", {
    "city": "Irvine, California", "totalHomes": total_homes,
    "bounds": rounded(unflat(city).bounds), "zones": zone_list,
})
save("public/map/irvine-zones.geojson", {"type": "FeatureCollection", "features": zone_features})

view = city.buffer(1500 * METER)
grouped = defaultdict(list)
seen = set()
for road in roads + far_roads:
    if road["id"] in seen:
        continue
    seen.add(road["id"])
    kind = road["tags"]["highway"]
    level = ("freeway" if kind in ("motorway", "trunk") else "main" if kind in ("primary", "secondary")
             else "minor" if kind == "tertiary" else "local")
    line = to_geometry(road)
    if level == "local":
        line = line.intersection(city.buffer(60 * METER))
    elif kind in ("secondary", "tertiary"):
        line = line.intersection(view)
    if not line.is_empty:
        grouped[level, road["tags"].get("name") or road["tags"].get("ref") or ""].append(line)
base = []
for (level, name), lines in sorted(grouped.items()):
    merged = unary_union(lines)
    merged = linemerge(merged) if merged.geom_type == "MultiLineString" else merged
    base.append(feature(merged.simplify(4 * METER), kind=level, **({"name": name} if name else {})))
for kind, key in (("park", "leisure"), ("water", "natural")):
    shapes = [to_geometry(n).buffer(0) for n in nature if key in n["tags"]]
    merged = unary_union([s for s in shapes if s.intersects(view)]).simplify(5 * METER)
    base.append(feature(merged, kind=kind))
base.append(feature(city.simplify(6 * METER), kind="city"))
save("public/map/irvine-base.geojson", {"type": "FeatureCollection", "features": base})
save("public/map/us-states.geojson", {"type": "FeatureCollection", "features": [
    {"type": "Feature", "properties": {"name": s["properties"]["NAME"]}, "geometry": s["geometry"]} for s in states]})
