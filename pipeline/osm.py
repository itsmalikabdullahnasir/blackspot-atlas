"""Pakistan's main roads and place names from OpenStreetMap (ODbL), kept as small files in the repo.

Run this by hand when the roads need refreshing. The free Overpass server is often too busy to
rely on every day.
"""
import gzip
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "data" / "source"
URL = "https://overpass-api.de/api/interpreter"
AREA = '[out:json][timeout:170];area["ISO3166-1"="PK"][admin_level=2]->.pk;'
QUERIES = {
    "roads_major": AREA + 'way(area.pk)["highway"~"^(motorway|trunk)$"];out tags geom;',
    "roads_primary": AREA + 'way(area.pk)["highway"="primary"];out tags geom;',
    "places": AREA + 'node(area.pk)["place"~"^(city|town|village|suburb|neighbourhood|locality)$"]["name"];out tags center;',
}
KEEP = {"ref", "name", "name:en", "alt_name", "alt_name:en", "highway", "place"}


def read(name: str) -> list[dict]:
    return json.loads(gzip.decompress((SOURCE / f"{name}.json.gz").read_bytes()))["elements"]


def write(name: str, elements: list[dict]) -> None:
    small = []
    for e in elements:
        where = {"geometry": [{"lon": round(p["lon"], 5), "lat": round(p["lat"], 5)} for p in e["geometry"]]} if "geometry" in e else {"lon": e["lon"], "lat": e["lat"]}
        small.append({"tags": {k: v for k, v in e["tags"].items() if k in KEEP}, **where})
    (SOURCE / f"{name}.json.gz").write_bytes(gzip.compress(json.dumps({"elements": small}, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0))


def main() -> None:
    for name in sys.argv[1:] or QUERIES:
        request = urllib.request.Request(URL, urllib.parse.urlencode({"data": QUERIES[name]}).encode(), {"User-Agent": "blackspot-research/1.0", "Accept": "*/*"})
        for _ in range(3):
            try:
                with urllib.request.urlopen(request, timeout=200) as r:
                    data = json.load(r)
                write(name, data["elements"])
                print(name, len(data["elements"]), flush=True)
                break
            except (OSError, ValueError) as error:
                print(name, "retry", error, flush=True)
                time.sleep(20)
        time.sleep(5)


if __name__ == "__main__":
    main()
