"""Load roads and districts (once), then the current crashes, and score the roads."""
import json
import sys
import zipfile
from pathlib import Path

from connect import connect

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from osm import read as osm  # noqa: E402


def load_roads(db) -> None:
    if db.execute("select count(*) from roads").fetchone()[0]:
        return
    with db.cursor().copy("copy roads (ref, name, class, geom) from stdin") as copy:
        for file in ("roads_major", "roads_primary"):
            for w in osm(file):
                points = w.get("geometry", [])
                if len(points) > 1:
                    t = w["tags"]
                    line = ",".join(f"{p['lon']:.5f} {p['lat']:.5f}" for p in points)
                    copy.write_row((t.get("ref", "").split(";")[0] or None, t.get("name:en") or t.get("name"), t["highway"], f"SRID=4326;LINESTRING({line})"))
    with zipfile.ZipFile(ROOT / "data" / "source" / "geoboundaries-pak-adm2.zip") as z:
        for f in json.loads(z.read("geoBoundaries-PAK-ADM2.geojson"))["features"]:
            db.execute("insert into districts (name, geom) values (%s, st_makevalid(st_simplifypreservetopology(st_setsrid(st_geomfromgeojson(%s), 4326), 0.002)))", (f["properties"]["shapeName"], json.dumps(f["geometry"])))


def main() -> None:
    crashes = json.loads((ROOT / "data" / "crashes.json").read_text(encoding="utf-8"))
    with connect() as db:
        load_roads(db)
        db.execute("delete from crashes")
        with db.cursor() as cur:
            cur.executemany(
                "insert into crashes (id, happened_on, deaths, injuries, vehicles, cause, precision, place, road, district, geom) values (%(id)s, %(date)s, %(deaths)s, %(injuries)s, %(vehicles)s, %(cause)s, %(precision)s, %(place)s, %(road)s, %(district)s, st_setsrid(st_makepoint(%(lon)s, %(lat)s), 4326))",
                crashes,
            )
        db.execute("select snap_crashes()")
        rows = db.execute("select id, road, lon, lat, score::float, crashes, deaths, injuries, crash_ids from sections order by score desc, deaths desc, id").fetchall()
    # Keep one section per stretch: a lower one that shares a crash with a higher one is dropped.
    kept, used = [], set()
    for r in rows:
        if not used & set(r[8]):
            kept.append(dict(zip(("id", "road", "lon", "lat", "score", "crashes", "deaths", "injuries", "crash_ids"), r)))
            used |= set(r[8])
    (ROOT / "data" / "sections.json").write_text("[\n" + ",\n".join(json.dumps(k, ensure_ascii=False) for k in kept) + "\n]\n", encoding="utf-8")
    print(len(crashes), "crashes loaded;", len(kept), "sections;", sum(k["crashes"] > 1 for k in kept), "with two or more crashes")


if __name__ == "__main__":
    main()
