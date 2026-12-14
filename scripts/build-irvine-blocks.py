"""Makes the two 3D versions of the Irvine map. Run after build-irvine-map.py,
with the same Python:

    /tmp/map/bin/python scripts/build-irvine-blocks.py

- lib/map/irvine-blocks.json: the small dashboard picture. Positions are points on
  a tilted ground, which lib/map/blocks.ts raises into blocks.
- public/map/irvine-blocks.geojson: the areas on the real map, pulled in slightly at
  the edges so that neighboring blocks don't run together.
"""

import json
import math
from pathlib import Path

from shapely.affinity import scale
from shapely.geometry import mapping, shape

ROOT = Path(__file__).resolve().parent.parent
WIDTH, HEIGHT = 600, 450
CENTER = (-117.772, 33.688)
SCALE, TILT, TURN = 3650, 0.6, math.radians(-24)
SQUEEZE = math.cos(math.radians(CENTER[1]))


def project(point):
    x = (point[0] - CENTER[0]) * SQUEEZE * SCALE
    y = (CENTER[1] - point[1]) * SCALE
    return (
        WIDTH / 2 + x * math.cos(TURN) - y * math.sin(TURN),
        HEIGHT * 0.53 + (x * math.sin(TURN) + y * math.cos(TURN)) * TILT,
    )


def thin(points, gap):
    """Drops points closer than `gap`, keeping both ends."""
    kept = [points[0]]
    for point in points[1:-1]:
        if math.dist(point, kept[-1]) >= gap:
            kept.append(point)
    return [*kept, points[-1]]


def area(ring):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) / 2


def parts(geometry, single):
    return [geometry["coordinates"]] if geometry["type"] == single else geometry["coordinates"]


def load(name):
    return json.loads((ROOT / "public/map" / name).read_text())["features"]


GAP = 55 / 111_320  # 55 meters, in degrees of latitude

zones = {}
pulled_in = []
for area_shape in load("irvine-zones.geojson"):
    rings = []
    for polygon in parts(area_shape["geometry"], "Polygon"):
        ring = thin([project(point) for point in polygon[0]], 1.8)[:-1]
        # Slivers too small to see would only add weight.
        if len(ring) < 3 or abs(area(ring)) < 2:
            continue
        if area(ring) < 0:
            ring.reverse()
        rings.append([[round(x, 1), round(y, 1)] for x, y in ring])
    zones[area_shape["properties"]["id"]] = rings

    square = scale(shape(area_shape["geometry"]), SQUEEZE, 1, origin=(0, 0))
    smaller = square.buffer(-GAP, join_style="mitre").simplify(GAP / 4)
    geometry = mapping(scale(smaller, 1 / SQUEEZE, 1, origin=(0, 0)))
    # Five decimals is about a meter.
    geometry = json.loads(json.dumps(geometry), parse_float=lambda text: round(float(text), 5))
    pulled_in.append({**area_shape, "geometry": geometry})

roads = {"freeway": "", "main": ""}
for road in load("irvine-base.geojson"):
    kind = road["properties"]["kind"]
    if kind not in roads:
        continue
    for line in parts(road["geometry"], "LineString"):
        run = []
        for point in [*thin([project(p) for p in line], 5), None]:
            if point and -40 < point[0] < WIDTH + 40 and -40 < point[1] < HEIGHT + 40:
                run.append(f"{point[0]:.0f} {point[1]:.0f}")
                continue
            if len(run) > 1:
                roads[kind] += "M" + "L".join(run)
            run = []

out = ROOT / "lib/map/irvine-blocks.json"
out.write_text(json.dumps({"width": WIDTH, "height": HEIGHT, "roads": roads, "zones": zones}, separators=(",", ":")) + "\n")
blocks = ROOT / "public/map/irvine-blocks.geojson"
blocks.write_text(json.dumps({"type": "FeatureCollection", "features": pulled_in}, separators=(",", ":")) + "\n")
print(f"{len(zones)} areas, {out.stat().st_size / 1024:.0f} KB and {blocks.stat().st_size / 1024:.0f} KB")
