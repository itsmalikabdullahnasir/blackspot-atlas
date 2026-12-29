"""Turn reports into one list of crashes: locate them, then merge repeat reports."""
import hashlib
import json
import re
import sys
from datetime import date
from pathlib import Path

from locate import Map, Nominatim, km, locate

ROOT = Path(__file__).resolve().parents[1]


def same(a: dict, b: dict) -> bool:
    """Two reports of one crash: close in time and place, with similar numbers."""
    days = abs((date.fromisoformat(a["date"]) - date.fromisoformat(b["date"])).days)
    apart = km((a["lon"], a["lat"]), (b["lon"], b["lat"]))
    if days <= 4 and apart <= 15 and re.search(r"\btoll\b.*\b(?:rises|climbs|jumps|reaches)\b", f"{a.get('title', '')} {b.get('title', '')}", re.I):
        return True  # an update to the same crash as more people die
    if days == 2 and apart <= 25 and a["deaths"] == b["deaths"] >= 2 and set(a["vehicles"]) & set(b["vehicles"]):
        return True
    if days > 1:
        return False
    if min(a["deaths"], b["deaths"]) >= 8 and set(a["vehicles"]) & set(b["vehicles"]):
        gap = abs(a["deaths"] - b["deaths"])  # disasters are reported many times, with early counts and rough places
        limit = 150 if min(a["deaths"], b["deaths"]) < 20 else 1500  # two crashes this deadly on one day are not chance
        return apart <= limit and gap <= 0.5 * max(a["deaths"], b["deaths"])
    if a["district"] != b["district"] and apart > 25:
        return False
    if a["precision"] == b["precision"] == "spot" and apart > 15:
        return False
    if a["vehicles"] and b["vehicles"] and not set(a["vehicles"]) & set(b["vehicles"]):
        return False
    return abs(a["deaths"] - b["deaths"]) <= max(1, 0.35 * max(a["deaths"], b["deaths"])) and abs(a["injuries"] - b["injuries"]) <= max(3, 0.6 * max(a["injuries"], b["injuries"]))


def covered(roundup: dict, r: dict) -> bool:
    days = abs((date.fromisoformat(roundup["date"]) - date.fromisoformat(r["date"])).days)
    return days <= 1 and 0 < r["deaths"] <= roundup["deaths"] and km((roundup["lon"], roundup["lat"]), (r["lon"], r["lat"])) <= 80


ORDER = {"spot": 0, "town": 1, "district": 2}


def merge(reports: list[dict]) -> list[dict]:
    crashes: list[dict] = []
    single = [r for r in reports if not r["several"]]
    for r in sorted(reports, key=lambda r: (r["date"], ORDER[r["precision"]], r["id"])):
        if r["several"] and any(covered(r, s) for s in single):
            continue  # this round-up includes a crash that has its own report
        source = {"outlet": r["outlet"], "title": r["title"], "url": r["url"]}
        match = next((c for c in reversed(crashes[-80:]) if same(c, r)), None)
        if match:
            match["sources"].append(source)
            match["deaths"], match["injuries"] = max(match["deaths"], r["deaths"]), max(match["injuries"], r["injuries"])
            match["vehicles"] = sorted(set(match["vehicles"]) | set(r["vehicles"]))
            match["cause"] = match["cause"] or r["cause"]
            if ORDER[r["precision"]] < ORDER[match["precision"]]:
                match |= {k: r[k] for k in ("lon", "lat", "precision", "place", "road", "road_name", "on_main_road", "district")}
        else:
            crashes.append({k: v for k, v in r.items() if k not in ("url", "outlet", "roads", "places", "said_district")} | {"sources": [source]})
    return crashes


def main(fresh: bool = False) -> None:
    """Add newly read reports to the located ones we keep, then merge all of them again.

    data/reports.json holds facts, headlines and links, never article text, so the daily job
    can carry on from it without the articles. Use --fresh after changing the rules.
    """
    kept_path = ROOT / "data" / "reports.json"
    kept = {} if fresh or not kept_path.exists() else {r["id"]: r for r in json.loads(kept_path.read_text(encoding="utf-8"))}
    reports = [r for r in json.loads((ROOT / "data" / "raw" / "reports.json").read_text(encoding="utf-8")) if r["id"] not in kept]
    atlas, search = Map(), Nominatim()
    lost = 0
    for r in reports:
        where = locate(r, atlas, search)
        if where:
            kept[r["id"]] = r | where
        else:
            lost += 1
    search.save()
    save(kept_path, sorted(kept.values(), key=lambda r: (r["date"], r["id"])))
    crashes = merge(list(kept.values()))
    for c in crashes:
        c.pop("title", None)
    for c in crashes:  # a short id that stays the same between runs
        c["id"] = f"{c['date']}-{hashlib.sha1(c['sources'][0]['url'].encode()).hexdigest()[:6]}"
    save(ROOT / "data" / "crashes.json", crashes)
    n = {p: sum(c["precision"] == p for c in crashes) for p in ORDER}
    print(len(reports), "new reports;", lost, "could not be placed;", len(crashes), "separate crashes:", n, "| asked Nominatim", search.asked)


def save(path: Path, rows: list[dict]) -> None:
    path.write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, sort_keys=True) for r in rows) + "\n]\n", encoding="utf-8")


if __name__ == "__main__":
    main("--fresh" in sys.argv)
