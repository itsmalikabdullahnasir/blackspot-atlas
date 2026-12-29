"""Save Rescue 1122's published count of road crash calls for each Punjab district.

The page gives running totals since October 2004. Each run adds a dated copy, so
the monthly change can be worked out from now on.
"""
import csv
import re
import urllib.request
from pathlib import Path

from bs4 import BeautifulSoup

URL = "https://www.rescue.gov.pk/performance.aspx"
OUT = Path(__file__).resolve().parents[1] / "data" / "rescue1122.csv"
NAMES = {"Gujranawala": "Gujranwala", "Jehlum": "Jhelum", "Vehari": "Vihari", "D.G. Khan": "Dera Ghazi Khan", "Sheikhupura": "Sheikhpura", "Toba Tek Singh": "Toba Tek Singh", "T.T. Singh": "Toba Tek Singh", "M.B. Din": "Mandi Bahauddin", "Mandi Bahauddin": "Mandi Bahauddin"}


def main() -> None:
    with urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "blackspot-research/1.0"}), timeout=60) as r:
        soup = BeautifulSoup(r.read(), "lxml")
    day, month, year = re.search(r"To\s+(\d{2})/(\d{2})/(\d{4})", soup.get_text(" ")).groups()
    until = f"{year}-{month}-{day}"
    rows = []
    for tr in soup.select("table tr"):
        cells = [c.get_text(" ", strip=True) for c in tr.select("td,th")]
        if len(cells) >= 10 and cells[0] != "Total" and cells[2].replace(",", "").isdigit():
            rows.append((until, NAMES.get(cells[0], cells[0]), int(cells[2].replace(",", ""))))
    old = list(csv.reader(OUT.open(encoding="utf-8")))[1:] if OUT.exists() else []
    keep = [r for r in old if r[0] != until]
    with OUT.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["until", "district", "road_crash_calls_since_2004"])
        w.writerows(keep + sorted(rows))
    print(until, len(rows), "districts")


if __name__ == "__main__":
    main()
