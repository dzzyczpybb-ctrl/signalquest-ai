"""Splits the Irvine streets by neighborhood, so each one can be marked as covered.
Run after build-irvine-map.py, with the same Python:

    /tmp/map/bin/python scripts/build-irvine-streets.py

- public/map/streets/<area id>.geojson: the named streets in one area.
- lib/map/irvine-streets.json: how many there are in each.
- lib/map/irvine-street-ids.json: the streets an account may save, for the server.

Freeways and main roads are left out, because few homes face them. Private drives
inside apartment and condo complexes aren't in the map data. A street that runs
along an edge or through several areas is listed in each of them.

A street's id is its area and name, so marks survive a rebuild.
"""

import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

from shapely import STRtree
from shapely.affinity import scale
from shapely.geometry import mapping, shape
from shapely.ops import linemerge, unary_union

ROOT = Path(__file__).resolve().parent.parent
METER = 1 / 111_320
SQUEEZE = 0.832  # cosine of Irvine's latitude
EDGE = 15 * METER
LEAST = 60 * METER


def flat(geometry):
    return scale(geometry, SQUEEZE, 1, origin=(0, 0))


def lines_in(geometry):
    merged = unary_union(geometry)
    merged = linemerge(merged) if merged.geom_type == "MultiLineString" else merged
    parts = getattr(merged, "geoms", [merged])
    return [line for line in parts if line.geom_type == "LineString"]


def load(name):
    return json.loads((ROOT / "public/map" / name).read_text())["features"]


def save(path, data):
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


def slug(name):
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")


zones = [(f["properties"]["id"], flat(shape(f["geometry"]))) for f in load("irvine-zones.geojson")]
tree = STRtree([area.buffer(EDGE) for _, area in zones])

named = defaultdict(list)
for road in load("irvine-base.geojson"):
    kind, name = road["properties"]["kind"], road["properties"].get("name")
    if kind in ("local", "minor") and name:
        named[name].append(flat(shape(road["geometry"])))

pieces = defaultdict(lambda: defaultdict(list))
for name, roads in sorted(named.items()):
    # One name can belong to several separate streets around the city.
    for road in lines_in(roads):
        for index in tree.query(road):
            zone_id, area = zones[index]
            inside = lines_in([road.intersection(area.buffer(EDGE))])
            lines = [line for line in inside if line.length > 10 * METER]
            if sum(line.length for line in lines) >= min(LEAST, road.length / 2) and lines:
                pieces[zone_id][name] += lines
streets = {
    zone_id: {name: unary_union(lines).simplify(3 * METER) for name, lines in pieces[zone_id].items()}
    for zone_id, _ in zones
}

for zone_id, found in streets.items():
    assert len({slug(name) for name in found}) == len(found), zone_id
    features = []
    for name, road in found.items():
        geometry = json.loads(
            json.dumps(mapping(scale(road, 1 / SQUEEZE, 1, origin=(0, 0)))),
            parse_float=lambda text: round(float(text), 5),
        )
        features.append({
            "type": "Feature", "properties": {"id": f"{zone_id}/{slug(name)}", "name": name}, "geometry": geometry,
        })
    save(ROOT / f"public/map/streets/{zone_id}.geojson", {"type": "FeatureCollection", "features": features})

counts = {zone_id: len(found) for zone_id, found in streets.items()}
save(ROOT / "lib/map/irvine-streets.json", counts)
ids = {zone_id: sorted(slug(name) for name in found) for zone_id, found in streets.items()}
save(ROOT / "lib/map/irvine-street-ids.json", ids)
print(f"{sum(counts.values())} streets in {len(counts)} areas")
city = unary_union([area for _, area in zones])
lost = {name: round(unary_union(roads).intersection(city).length / METER) for name, roads in named.items()
        if not any(name in found for found in streets.values())}
print("Left out, with meters inside the city:", {name: meters for name, meters in lost.items() if meters > 20})
