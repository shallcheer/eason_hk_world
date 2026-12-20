"""Rebuild the scene's elevation profiles from the Lands Department 5 m grid."""
import json
from pathlib import Path
import sys
import zipfile

import numpy as np
from pyproj import Transformer

x0, y0 = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.1592, 22.2822)
ix = round((x0 - 800000) / 5)
# HK1980 Grid, north to south. Keep only the window needed by the two ridgelines.
with zipfile.ZipFile(sys.argv[1]) as archive, archive.open("Whole_HK_DTM_5m.asc") as src:
    header = dict(next(src).lower().split() for _ in range(6))
    assert float(header[b"cellsize"]) == 5
    grid = []
    for i, line in enumerate(src):
        y = 848000 - i * 5
        if y < y0 - 2500:
            break
        if y <= y0 + 10000:
            grid.append(np.fromstring(line, sep=" ")[ix - 1200:ix + 1201])


def height(x, z):
    row = int((y0 + 10000) // 5 - round((y0 - z) / 5))
    column = 1200 + round((x0 + x) / 5) - round(x0 / 5)
    return grid[row][column]


def sample(x, z):
    # Damp viaducts/trees. Blend the harbour apron into the sloping streets.
    offsets = range(-25, 26, 5)
    q = np.percentile([height(x+i, z+j) for i in offsets for j in offsets], 38)
    weight = (z + 180) / 110 if x < -225 else (z - 65) / 120
    return round(max(0, q - 5) * max(0, min(1, weight)), 2)


def ridge(direction):
    distances = range(800, 2400, 25) if direction > 0 else range(3900, 9700, 25)
    return [0.05] + [
        round(max(height(k*t/100, direction*t)/t for t in distances if abs(k*t/100) < 5980), 5)
        for k in range(-149, 150)
    ] + [0.05]


grade = [[sample(x, z) for x in range(-600, 601, 30)] for z in range(-240, 661, 30)]
output = Path(__file__).resolve().parents[1] / "src/data/centralHeights.ts"
with output.open("w", encoding="utf8") as out:
    print("// Derived from Hong Kong Lands Department 5 m DTM (2019 revision). See TERRAIN.md.", file=out)
    for name, values in [("grade", grade), ("northProfile", ridge(-1)), ("southProfile", ridge(1))]:
        print(f"export const {name} = {json.dumps(values)};", file=out)
