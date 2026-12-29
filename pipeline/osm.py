"""Download Pakistan's main roads and place names from OpenStreetMap (ODbL)."""
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
URL = "https://overpass-api.de/api/interpreter"
AREA = '[out:json][timeout:170];area["ISO3166-1"="PK"][admin_level=2]->.pk;'
QUERIES = {
    "roads_major": AREA + 'way(area.pk)["highway"~"^(motorway|trunk)$"];out tags geom;',
    "roads_primary": AREA + 'way(area.pk)["highway"="primary"];out tags geom;',
    "places": AREA + 'node(area.pk)["place"~"^(city|town|village|suburb|neighbourhood|locality)$"]["name"];out tags center;',
}


def main() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or QUERIES:
        out = RAW / f"{name}.json"
        if out.exists():
            continue
        request = urllib.request.Request(URL, urllib.parse.urlencode({"data": QUERIES[name]}).encode(), {"User-Agent": "blackspot-research/1.0", "Accept": "*/*"})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(request, timeout=200) as r:
                    data = json.load(r)
                out.write_text(json.dumps(data))
                print(name, len(data["elements"]), flush=True)
                break
            except (OSError, ValueError) as error:
                print(name, "retry", error, flush=True)
                time.sleep(20)
        time.sleep(5)


if __name__ == "__main__":
    main()
