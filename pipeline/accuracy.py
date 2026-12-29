"""Compare the rules with 50 articles that were read and labelled by hand.

The articles were drawn at random (seed 2025) from January to October 2025, and none was used
to write the rules. Labels were written before the extractor's answers were looked at.
A story that only follows up an earlier crash, or gives totals for a province, counts as "no".
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def score(pairs: list[tuple]) -> dict:
    """pairs of (truth, answer), where None means nothing to find or nothing given."""
    right = sum(t is not None and a is not None and t == a for t, a in pairs)
    given, wanted = sum(a is not None for _, a in pairs), sum(t is not None for t, _ in pairs)
    return {"precision": round(right / given, 3) if given else 0, "recall": round(right / wanted, 3) if wanted else 0, "n": wanted}


def main() -> None:
    labels = list(csv.DictReader((ROOT / "data" / "accuracy_labels.csv").open(encoding="utf-8")))
    found = {r["url"]: r for r in json.loads((ROOT / "data" / "raw" / "reports.json").read_text(encoding="utf-8"))}
    placed = {r["url"]: r for r in json.loads((ROOT / "data" / "reports.json").read_text(encoding="utf-8"))}
    crash, deaths, injuries, district = [], [], [], []
    for x in labels:
        yes, got, where = x["is_crash"] == "yes", found.get(x["url"]), placed.get(x["url"])
        crash.append((True if yes else None, True if got else None))
        if not yes:
            if got:
                print("wrongly kept:", got["title"])
            continue
        deaths.append((int(x["deaths"]), got["deaths"] if got else None))
        injuries.append((int(x["injuries"]), got["injuries"] if got else None))
        ok = where and where["district"] in x["district"].split("/")
        district.append((x["district"] or None, (x["district"] if ok else where["district"] + "?") if where else None))
        if not got:
            print("missed:", x["article"])
        elif deaths[-1][0] != deaths[-1][1] or injuries[-1][0] != injuries[-1][1] or (x["district"] and not ok):
            print("differs:", got["title"], "| truth", x["district"], x["deaths"], x["injuries"], "| rules", where and where["district"], got["deaths"], got["injuries"])
    out = {
        "articles": len(labels),
        "by": "Labels were made by an AI assistant that read each article before seeing the rules' answers. No person has checked them yet.",
        "fields": [{"name": n, **score(p)} for n, p in (("Is it a road crash in Pakistan?", crash), ("Number of deaths", deaths), ("Number of injured", injuries), ("District", district))],
    }
    (ROOT / "data" / "accuracy.json").write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    for f in out["fields"]:
        print(f)


if __name__ == "__main__":
    main()
