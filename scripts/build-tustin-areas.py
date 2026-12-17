"""Adds a few Tustin neighborhoods to the Irvine map. Run after build-irvine-map.py
and before build-irvine-streets.py and build-irvine-blocks.py, with the same Python:

    /tmp/map/bin/python scripts/build-tustin-areas.py
    /tmp/map/bin/python scripts/build-irvine-streets.py
    /tmp/map/bin/python scripts/build-irvine-blocks.py

Boundaries and home counts: 2020 Census blocks (U.S. Census Bureau, public domain).
Names and streets: OpenStreetMap contributors (ODbL).

An area is added only where OpenStreetMap draws the neighborhood itself. It is made
of the whole Census blocks whose middle lies inside that drawing, so the edge
follows the blocks and is approximate. Running it again replaces what it added.

- lib/map/tustin-zones.json: the areas, their homes and where they are.
- public/map/irvine-zones.geojson: their outlines, after Irvine's.
- public/map/irvine-base.geojson: their streets, which the Irvine map leaves out.
"""

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

from shapely.affinity import scale
from shapely.geometry import LineString, Polygon, mapping, shape
from shapely.ops import linemerge, unary_union

ROOT = Path(__file__).resolve().parent.parent
CENSUS = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/"
OVERPASS = "https://overpass-api.de/api/interpreter"
KX = 0.8325  # cosine of the latitude, as in build-irvine-map.py
METER = 1 / 111_000
PLACE = "Tustin"

# The label shown in the app, and the neighborhood's name in OpenStreetMap.
AREAS = {"Greenwood (Tustin)": "Greenwood Tustin Legacy"}


def post(url, params):
    request = urllib.request.Request(
        url,
        data=urllib.parse.urlencode(params).encode(),
        headers={"User-Agent": "neighborhood-map-build/1.0", "Accept": "application/json"},
    )
    for attempt in range(6):
        try:
            return json.load(urllib.request.urlopen(request, timeout=180))
        except Exception:
            if attempt == 5:
                raise
            # The public OpenStreetMap server is often busy.
            time.sleep(20 * (attempt + 1))


flat = lambda geometry: scale(geometry, KX, 1, origin=(0, 0))
unflat = lambda geometry: scale(geometry, 1 / KX, 1, origin=(0, 0))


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


def load(path):
    return json.loads((ROOT / path).read_text())


def save(path, data):
    target = ROOT / path
    target.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"{path}: {target.stat().st_size / 1024:.0f} KB")


print("Downloading")
city = flat(shape(post(f"{CENSUS}tigerWMS_Current/MapServer/28/query", {
    "where": f"STATE='06' AND BASENAME='{PLACE}'", "outFields": "BASENAME", "outSR": 4326, "f": "geojson",
})["features"][0]["geometry"])).buffer(0)

found = {}
for label, osm_name in AREAS.items():
    elements = post(OVERPASS, {
        "data": f'[out:json][timeout:120];way["place"="neighbourhood"]["name"="{osm_name}"];out geom;'
    })["elements"]
    assert len(elements) == 1, f"Expected one {osm_name} in OpenStreetMap, found {len(elements)}."
    drawn = flat(Polygon([(p["lon"], p["lat"]) for p in elements[0]["geometry"]])).buffer(0)
    assert city.contains(drawn.representative_point()), f"{osm_name} isn't in {PLACE}."
    found[label] = drawn

west, south, east, north = unflat(unary_union(list(found.values())).buffer(400 * METER)).bounds
blocks = post(f"{CENSUS}tigerWMS_Census2020/MapServer/10/query", {
    "where": "1=1", "outFields": "GEOID,HU100", "outSR": 4326, "geometryPrecision": 6, "f": "geojson",
    "geometry": f"{west},{south},{east},{north}", "geometryType": "esriGeometryEnvelope", "inSR": 4326,
    "spatialRel": "esriSpatialRelIntersects", "resultRecordCount": 2000,
})["features"]
roads = post(OVERPASS, {"data": (
    f'[out:json][timeout:120];way["highway"~"^(tertiary|residential|unclassified|living_street)$"]'
    f"({south},{west},{north},{east});out geom;"
)})["elements"]

print("Grouping blocks")
blocks = [(flat(shape(b["geometry"])).buffer(0), b["properties"]["HU100"] or 0) for b in blocks]
blocks = [(area, homes) for area, homes in blocks if city.contains(area.representative_point())]

zones, outlines, streets = [], [], []
taken = set()
for label, drawn in found.items():
    inside = [i for i, (area, _) in enumerate(blocks) if drawn.contains(area.representative_point())]
    assert inside and not taken & set(inside), f"No blocks of its own for {label}."
    taken |= set(inside)
    zone = unary_union([blocks[i][0] for i in inside]).buffer(0).simplify(6 * METER)
    zone_id = "tustin-ca-" + re.sub(r"[^a-z0-9]+", "-", label.split(" (")[0].lower()).strip("-")
    largest = max(getattr(zone, "geoms", [zone]), key=lambda part: part.area)
    zones.append({
        "id": zone_id, "name": label, "homes": sum(blocks[i][1] for i in inside),
        "center": rounded(mapping(unflat(largest.representative_point()))["coordinates"]),
        "bounds": rounded(unflat(zone).bounds),
    })
    outlines.append(feature(zone, id=zone_id, name=label))

    near = zone.buffer(60 * METER)
    by_name = {}
    for road in roads:
        name = road["tags"].get("name")
        line = flat(LineString([(p["lon"], p["lat"]) for p in road["geometry"]])).intersection(near)
        if name and not line.is_empty:
            kind = "minor" if road["tags"]["highway"] == "tertiary" else "local"
            by_name.setdefault((kind, name), []).append(line)
    for (kind, name), lines in sorted(by_name.items()):
        merged = unary_union(lines)
        merged = linemerge(merged) if merged.geom_type == "MultiLineString" else merged
        streets.append(feature(merged.simplify(4 * METER), kind=kind, name=name, place=PLACE))
    print(f"{label}: {len(inside)} blocks, {zones[-1]['homes']} homes, {len(by_name)} streets")

print("Saving")
save("lib/map/tustin-zones.json", {"city": PLACE, "zones": zones})
outline_file = load("public/map/irvine-zones.geojson")
outline_file["features"] = [
    f for f in outline_file["features"] if not f["properties"]["id"].startswith("tustin-")
] + outlines
save("public/map/irvine-zones.geojson", outline_file)
base = load("public/map/irvine-base.geojson")
base["features"] = [f for f in base["features"] if f["properties"].get("place") != PLACE] + streets
save("public/map/irvine-base.geojson", base)
