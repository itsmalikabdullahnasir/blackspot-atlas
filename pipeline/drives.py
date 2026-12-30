"""Turn three highways into one line each for the night drive on the website.

For every 2 km: where it is, which way it points, the district, and the skyline a
driver would see ahead. The heights are the open Terrain Tiles on AWS, read once.
Run it again only when the road map changes.
"""
import io
import json
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from heapq import heappop, heappush
from pathlib import Path

import numpy as np
from PIL import Image

DATA = Path(__file__).resolve().parent.parent / "data"
ROADS = {  # start, end, and how the two ends are called
    "N-5": ((67.06, 24.88), (71.56, 34.01), "Karachi", "Peshawar"),
    "N-55": ((68.30, 25.37), (71.53, 33.98), "Kotri", "Peshawar"),
    "N-35": ((72.71, 33.83), (75.42, 36.87), "Hasan Abdal", "Khunjerab Pass"),
}
STEP, ZOOM = 2.0, 7
BEARINGS = np.arange(-56, 57, 4)
NEAR, FAR = np.arange(2, 22, 1.0), np.arange(22, 150, 2.0)


def apart(a, b):
    k = math.cos(math.radians((a[1] + b[1]) / 2))
    return 111.32 * math.hypot((a[0] - b[0]) * k, a[1] - b[1])


def join(ref, start, end, roads):
    """Shortest way along the road. Other roads and gaps count as longer, so they only fill holes."""
    links, ends = {}, []
    def link(a, b, dear):
        d = apart(a, b)
        links.setdefault(a, []).append((b, d * dear, d))
        links.setdefault(b, []).append((a, d * dear, d))
    for f in roads:
        g = f["geometry"]
        for line in g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]:
            line = [(round(x, 3), round(y, 3)) for x, y in line]
            dear = 1 if f["properties"].get("ref") == ref else 4
            for a, b in zip(line, line[1:]):
                if a != b:
                    link(a, b, dear)
            ends += [line[0], line[-1]]
    ends = sorted(set(ends))
    points = np.array(sorted(links))
    for a in ends:
        near = np.hypot((points[:, 0] - a[0]) * 0.87, points[:, 1] - a[1]) * 111.32
        for i in np.argsort(near)[1:7]:
            if near[i] < 25:
                link(a, tuple(points[i]), 6)
    first = min(links, key=lambda p: apart(p, start))
    last = min(links, key=lambda p: apart(p, end))
    best, before, queue = {first: 0}, {}, [(0, first)]
    while queue:
        cost, a = heappop(queue)
        if a == last:
            break
        if cost > best[a]:
            continue
        for b, dear, _ in links[a]:
            if cost + dear < best.get(b, 1e9):
                best[b], before[b] = cost + dear, a
                heappush(queue, (cost + dear, b))
    way = [last]
    while way[-1] != first:
        way.append(before[way[-1]])
    return way[::-1]


def even(way):
    """The same line with a point every STEP km."""
    at = np.cumsum([0] + [apart(a, b) for a, b in zip(way, way[1:])])
    want = np.arange(0, at[-1], STEP)
    p = np.array(way)
    return np.stack([np.interp(want, at, p[:, 0]), np.interp(want, at, p[:, 1])], 1), float(at[-1])


class Heights:
    def __init__(self, west, south, east, north):
        self.x0, self.y0 = (int(v) for v in self.tile(west, north))
        x1, y1 = (int(v) for v in self.tile(east, south))
        def get(xy):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{xy[0]}/{xy[1]}.png"
            return xy, np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=30).read())).convert("RGB"), float)
        self.grid = np.zeros(((y1 - self.y0 + 1) * 256, (x1 - self.x0 + 1) * 256))
        every = [(x, y) for x in range(self.x0, x1 + 1) for y in range(self.y0, y1 + 1)]
        with ThreadPoolExecutor(6) as pool:
            for (x, y), t in pool.map(get, every):
                h = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
                self.grid[(y - self.y0) * 256:, (x - self.x0) * 256:][:256, :256] = h

    @staticmethod
    def tile(lon, lat):
        n, r = 2**ZOOM, np.radians(lat)
        return (np.asarray(lon) + 180) / 360 * n, (1 - np.arcsinh(np.tan(r)) / np.pi) / 2 * n

    def at(self, lon, lat):
        x, y = self.tile(lon, lat)
        i = np.clip(((y - self.y0) * 256).astype(int), 0, self.grid.shape[0] - 1)
        j = np.clip(((x - self.x0) * 256).astype(int), 0, self.grid.shape[1] - 1)
        return np.maximum(self.grid[i, j], 0)


def skyline(heights, lon, lat, heading, far):
    """How high the land stands above the road, in tenths of a degree, for each bearing ahead."""
    b, d = np.meshgrid(np.radians(heading + BEARINGS), far, indexing="ij")
    north, east = d * np.cos(b) / 111.32, d * np.sin(b) / 111.32 / math.cos(math.radians(lat))
    here = heights.at(np.array(lon), np.array(lat))
    rise = heights.at(lon + east, lat + north) - here - d**2 / 12.742 * 0.87
    return np.clip(np.degrees(np.arctan2(rise, d * 1000)).max(1) * 10, 0, 400).round().astype(int).tolist()


def inside(x, y, ring):
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def main():
    roads = json.loads((DATA / "roads.geojson").read_text(encoding="utf-8"))["features"]
    areas = []
    for f in json.loads((DATA / "districts.geojson").read_text(encoding="utf-8"))["features"]:
        g = f["geometry"]
        areas.append((f["properties"]["name"], [p[0] for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"])]))
    heights = Heights(64, 23.5, 78, 38)
    out = {}
    for ref, (start, end, a, b) in ROADS.items():
        way, km = even(join(ref, start, end, roads))
        lon, lat = way[:, 0], way[:, 1]
        step = np.gradient(way, axis=0)
        heading = np.unwrap(np.arctan2(step[:, 0] * np.cos(np.radians(lat)), step[:, 1]))
        smooth = np.convolve(np.pad(heading, 2, "edge"), np.ones(5) / 5, "valid")
        where, last = [], None
        for x, y in way:
            last = next((n for n, rings in areas if any(inside(x, y, r) for r in rings)), last)
            where.append(last)
        names = sorted({w for w in where if w})
        out[ref] = {
            "from": a, "to": b, "km": round(km), "step": STEP,
            "points": [[round(float(x), 3), round(float(y), 3)] for x, y in way],
            "heading": [round(float(h), 3) for h in smooth],
            "height": [int(h) for h in heights.at(lon, lat)],
            "names": names, "district": [names.index(w) if w else -1 for w in where],
            # Every third point is enough: the page blends between them.
            "near": [skyline(heights, lon[i], lat[i], math.degrees(smooth[i]), NEAR) for i in range(0, len(way), 3)],
            "far": [skyline(heights, lon[i], lat[i], math.degrees(smooth[i]), FAR) for i in range(0, len(way), 3)],
        }
        print(ref, round(km), "km,", len(way), "points, highest", max(out[ref]["height"]), "m, biggest gap",
              round(max(apart(p, q) for p, q in zip(way, way[1:])), 1), "km, skyline up to", max(map(max, out[ref]["near"])) / 10, "degrees")
        print("  ", " > ".join(names[i] for i, j in zip(out[ref]["district"], [None] + out[ref]["district"]) if i != j and i >= 0))
    (DATA / "drives.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")


main()
