"""Run from this directory with requests and shapely, then blender -b -P build.py."""

import requests, json
from pathlib import Path
import shapely as s
from shapely.affinity import translate, rotate

assets = Path("../../mobile/assets/models")
url = "https://services.gis.msu.edu/agsent04/rest/services/IndoorFacility/L01_IndoorFacility_MIL/FeatureServer/"


def query(layer):
    response = requests.get(
        f"{url}{layer}/query",
        params=dict(
            where="LEVEL_ID='CAMPUS-0061-02'",
            outFields="ROOM,SPACETHEMENAME" if layer == 2 else "LEVEL_ID",
            outSR=26916,
            f="json",
        ),
        timeout=45,
    )
    response.raise_for_status()
    data = response.json()
    assert not data.get("exceededTransferLimit")
    for f in data["features"]:
        rings = f["geometry"]["rings"]
        # UTM metres, aligned to the Shaw Lane facade. Blender +Y is north.
        p = rotate(
            translate(s.Polygon(rings[0], rings[1:]), -706064.34, -4733521.62),
            -1.45,
            (0, 0),
        )
        yield f["attributes"], p


def coords(r):
    return [[round(x, 3), round(y, 3)] for x, y in r.coords]


units = []
for d, p in query(2):
    if d["ROOM"] == "2HW6":
        assert p.contains(s.Point(-15, 45))
    units.append(
        dict(
            room=d["ROOM"],
            use=d["SPACETHEMENAME"],
            rings=[coords(r) for r in [p.exterior, *p.interiors]],
        )
    )
assert len(units) == 73
_, level = next(query(3))
for name, value in [
    ("02", units),
    ("slab", [coords(level.buffer(0.32, join_style=2).exterior)]),
]:
    (assets / f"stem-{name}.json").write_text(json.dumps(value, separators=(",", ":")))
