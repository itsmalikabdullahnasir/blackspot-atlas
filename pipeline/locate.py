"""Work out where each reported crash happened.

Order of trust: a named village, junction or landmark near the town the story
mentions; then the town; then the district. Every crash keeps its precision, and
only "spot" crashes are used to find black spots.
"""
import json
import math
import re
import time
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

from shapely import STRtree
from shapely.geometry import LineString, Point, shape

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
CACHE = ROOT / "data" / "geocode_cache.json"
ROADLIKE = r"\b(?:Road|Highway|Motorway|Expressway|Superhighway|Bypass|By-pass|Avenue|Boulevard|Shahrah)\b(?!.*(?:Chowk|Interchange|Morr?|Stop|Bridge|Toll))"
# Whole neighbourhoods, and buildings where the hurt were taken: neither is the place of a crash.
AREA = r"\b(?:Town|Area|Society|Colony|Block|Sector|Phase|Scheme|Nazimabad|Defence)\b|^(?:North|New) Karachi$|^(?:Korangi|Landhi|Landi|Malir|Orangi|Lyari|Clifton|Surjani|Bhara Kahu)$"
BUILDING = r"\b(?:Bank|Hospital|Medical|Institute|Clinic|Morgue)\b"
RANK = {"city": 4, "town": 3, "suburb": 2, "village": 1, "neighbourhood": 1, "locality": 1}
REACH_KM = 60
ALIASES = {
    "dg khan": "dera ghazi khan", "di khan": "dera ismail khan", "pindi": "rawalpindi", "kpt": "karachi", "nawabshah": "nawabshah",
    "shaheed benazirabad": "nawabshah", "sheikhupura": "sheikhpura", "ry khan": "rahim yar khan", "rahimyar khan": "rahim yar khan", "islamabad": "islamabad capital territory",
    "mirpur khas": "mirpurkhas", "mandi bahauddin": "mandi bahauddin", "umarkot": "umerkot", "naushahro feroze": "naushehro feroze", "layyah": "layyah", "leiah": "layyah",
    "hub": "lasbela", "bela": "lasbela", "upper chitral": "chitral", "lower chitral": "chitral", "lower kohistan": "kohistan", "upper kohistan": "kohistan", "murree": "rawalpindi",
    "talagang": "chakwal", "chiniot": "jhang", "nankana sahib": "sheikhpura", "kot addu": "muzaffargarh", "wazirabad": "gujranwala", "dir": "lower dir", "diamir": "diamer", "kambar shahdadkot": "qambar shahdadkot",
    "dir upper": "upper dir", "dir lower": "lower dir", "bolan": "kachhi", "ajk": "azad kashmir", "haveli": "azad kashmir", "landi": "karachi", "jatoi": "muzaffargarh",
}


def norm(name: str) -> str:
    name = re.sub(r"[^a-z0-9 ]+", " ", name.lower().replace(".", "").replace("’", "").replace("'", ""))
    name = re.sub(r"\b(?:city|town area|area|village|tehsil|district)\b", " ", name)
    return " ".join(name.split())


def bones(name: str) -> str:
    """Spelling-proof form: Jaranwala and Jarranwala, Uch and Uchh match."""
    s = re.sub(r"([a-z])\1", r"\1", norm(name).replace(" ", "")).replace("ph", "f").replace("q", "k").replace("w", "v").replace("z", "s")
    return s[:1] + re.sub(r"[aeiouyh]", "", s[1:])


def km(a: tuple, b: tuple) -> float:
    x = math.radians(b[0] - a[0]) * math.cos(math.radians((a[1] + b[1]) / 2))
    return 6371 * math.hypot(x, math.radians(b[1] - a[1]))


class Map:
    def __init__(self) -> None:
        with zipfile.ZipFile(ROOT / "data" / "source" / "geoboundaries-pak-adm2.zip") as z:
            features = json.loads(z.read("geoBoundaries-PAK-ADM2.geojson"))["features"]
        self.names = [f["properties"]["shapeName"] for f in features]
        self.shapes = [shape(f["geometry"]) for f in features]
        self.tree = STRtree(self.shapes)
        self.district_by_norm = {norm(n): i for i, n in enumerate(self.names)}
        self.places, self.by_bones = defaultdict(list), defaultdict(list)
        for e in json.loads((RAW / "places.json").read_text(encoding="utf-8"))["elements"]:
            t = e["tags"]
            for name in {t.get("name:en"), t.get("name"), t.get("alt_name:en"), t.get("alt_name")} - {None}:
                if re.search("[A-Za-z]", name):
                    row = (norm(name), RANK[t["place"]], (e["lon"], e["lat"]))
                    self.places[row[0]].append(row)
                    if len(bones(name)) >= 4:
                        self.by_bones[bones(name)].append(row)
        self.roads, self.lines = [], []
        for file in ("roads_major.json", "roads_primary.json"):
            for w in json.loads((RAW / file).read_text(encoding="utf-8"))["elements"]:
                if len(w.get("geometry", [])) > 1:
                    self.lines.append(LineString([(p["lon"], p["lat"]) for p in w["geometry"]]))
                    self.roads.append((w["tags"].get("ref", ""), w["tags"].get("name:en") or w["tags"].get("name") or ""))
        self.road_tree = STRtree(self.lines)
        self.by_ref = defaultdict(list)
        for i, (ref, _) in enumerate(self.roads):
            for r in re.split(r"[;,/ ]+", ref):
                self.by_ref[r].append(i)
            if self.roads[i][1]:
                self.by_ref["~" + bones(self.roads[i][1])].append(i)
        self.ref_trees = {}

    def district(self, at: tuple) -> str | None:
        p = Point(at)
        hits = [i for i in self.tree.query(p) if self.shapes[i].covers(p)]
        return self.names[hits[0]] if hits else None

    def centre(self, i: int) -> tuple:
        """The district's main town when OSM has one by that name, else its middle."""
        towns = [r for r in self.places.get(norm(self.names[i]), []) if r[1] >= 3]
        p = self.shapes[i].representative_point()
        return max(towns, key=lambda r: r[1])[2] if towns else (p.x, p.y)

    def anchor(self, places: list[str], said: str | None = None) -> tuple | None:
        """(point, 'town' or 'district', name) of the city, town or district the story names."""
        inside = self.district_by_norm.get(ALIASES.get(norm(said), norm(said))) if said else None
        ordered = [p for p in places if not p.startswith("@")] + [p[1:] for p in places if p.startswith("@")]
        towns = []
        for name in ordered:
            n = norm(name)
            found = [r for r in self.places.get(n, []) if r[1] >= 3]
            if inside is not None:  # the story names the district, so a namesake elsewhere is wrong
                found = [r for r in found if self.shapes[inside].buffer(0.1).covers(Point(r[2]))]
            if found:
                towns.append((max(found, key=lambda r: r[1])[2], "town", n))
            else:
                i = self.district_by_norm.get(ALIASES.get(n, n))
                if i is not None:
                    towns.append((self.centre(i), "district", n))
        if inside is not None:
            return next((t for t in towns if self.shapes[inside].buffer(0.1).covers(Point(t[0]))), None) or (self.centre(inside), "district", norm(said))
        if not towns:  # no city named: a suburb or village whose name exists in only one area will do
            for name in ordered:
                rows = self.places.get(norm(name), [])
                if len(norm(name)) > 5 and rows and all(km(rows[0][2], r[2]) < 40 for r in rows):
                    return rows[0][2], "town", norm(name)
        return towns[0] if towns else None

    def near(self, name: str, anchor: tuple, refs: list[str]) -> tuple | None:
        """(point, exact) for a place near the town. Suburbs are several km wide, so not exact."""
        rows = [r for r in self.places.get(norm(name), []) if km(r[2], anchor) <= REACH_KM] or [r for r in self.by_bones.get(bones(name), []) if km(r[2], anchor) <= REACH_KM]
        if not rows:
            return None
        on_road = [r for r in rows if refs and (d := self.snap(r[2], refs)) and d[1] < 5]
        best = min(on_road or rows, key=lambda r: (r[1] > 1, km(r[2], anchor)))
        return best[2], best[1] == 1

    def snap(self, at: tuple, refs: list[str]) -> tuple | None:
        """(point on road, distance in km, road ref, road name), on the named road if there is one."""
        p, best = Point(at), None
        for ref in refs:
            if ref in self.by_ref and ref not in self.ref_trees:
                self.ref_trees[ref] = STRtree([self.lines[i] for i in self.by_ref[ref]])
            if ref in self.ref_trees:
                i = self.by_ref[ref][self.ref_trees[ref].nearest(p)]
                line = self.lines[i]
                q = line.interpolate(line.project(p))
                d = km(at, (q.x, q.y))
                if best is None or d < best[1]:
                    best = ((q.x, q.y), d, ref, self.roads[i][1])
        if best or refs:
            return best
        i = self.road_tree.nearest(p)
        line = self.lines[i]
        q = line.interpolate(line.project(p))
        return (q.x, q.y), km(at, (q.x, q.y)), self.roads[i][0], self.roads[i][1]


class Nominatim:
    """OpenStreetMap's free search. One request a second at most; every answer is kept."""

    def __init__(self) -> None:
        self.cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
        self.last, self.asked = 0.0, 0

    def find(self, name: str, anchor: tuple) -> tuple | None:
        key = f"{norm(name)}|{anchor[0]:.1f},{anchor[1]:.1f}"
        if key not in self.cache:
            time.sleep(max(0.0, self.last + 1.1 - time.monotonic()))
            self.last = time.monotonic()
            box = f"{anchor[0] - 0.5},{anchor[1] + 0.5},{anchor[0] + 0.5},{anchor[1] - 0.5}"
            query = urllib.parse.urlencode({"q": name, "format": "jsonv2", "limit": 1, "countrycodes": "pk", "viewbox": box, "bounded": 1})
            request = urllib.request.Request(f"https://nominatim.openstreetmap.org/search?{query}", headers={"User-Agent": "blackspot-atlas/1.0 (open road safety map)"})
            try:
                with urllib.request.urlopen(request, timeout=30) as r:
                    rows = json.load(r)
            except (OSError, ValueError):
                return None  # not saved, so it is asked again next time
            self.cache[key] = [round(float(rows[0]["lon"]), 5), round(float(rows[0]["lat"]), 5), rows[0]["category"]] if rows else None
            self.asked += 1
            if self.asked % 50 == 0:
                self.save()
        hit = self.cache[key]
        return tuple(hit) if hit else None

    def save(self) -> None:
        CACHE.write_text(json.dumps(self.cache, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")


def locate(report: dict, atlas: Map, search: Nominatim) -> dict | None:
    refs = [r for r in report["roads"] if re.fullmatch(r"[MN]-\d+", r)]
    named = [r for r in report["roads"] if r not in refs and r != "national highway"]
    places = [p for p in report["places"] if p.strip("@")]
    keys = refs + ["~" + bones(r) for r in named if len(bones(r)) > 5]  # roads by number, then by name
    anchor = atlas.anchor(places + [w for r in named for w in re.split(r"[- –]+", r)[:2]], report.get("said_district"))
    if not anchor:
        return None
    start, kind, town = anchor
    fine = [p for p in places if not p.startswith("@") and norm(p) != town and norm(p) not in ALIASES and norm(p) not in atlas.district_by_norm]
    dateline = {bones(p) for p in places if p.startswith("@")}
    fine = [p for p in fine if not re.search(ROADLIKE, p) and not re.search(BUILDING, p) and bones(p) not in dateline]
    spot, by, exact = None, None, True
    for name in fine[:5]:
        if (found := atlas.near(name, start, refs)) and (not spot or found[1]):
            spot, by, exact = found[0], name, found[1] and not re.search(AREA, name)
            if exact:
                break
    if not spot or not exact:
        for name in [p for p in fine[:3] if len(norm(p)) > 4]:
            hit = search.find(name, start)
            allowed = ("place", "highway", "railway") if " " not in norm(name) else ("place", "highway", "railway", "amenity", "building", "man_made", "tourism", "historic", "landuse", "leisure", "natural")
            if hit and hit[2] in allowed and not (name == by):
                area = bool(re.search(AREA, name))
                if area and spot:
                    continue
                spot, by, exact = hit[:2], name, not area
                if exact:
                    break
    # One story about several crashes cannot give one exact place.
    precision = "spot" if spot and exact and not report["several"] else "town" if spot else kind
    at = spot or start
    snapped = atlas.snap(at, keys)
    if keys and (not snapped or snapped[1] > 10):
        keys, snapped = refs, atlas.snap(at, refs)
    if spot and not exact and keys and snapped and snapped[1] <= 5 and not report["several"]:
        precision = "spot"  # a suburb and a named road together give one place
    road, road_name, on_road = None, None, False
    if snapped and snapped[1] <= (10 if keys else 1.5):
        road, road_name, on_road = snapped[2] or None, snapped[3] or None, True
        if spot and precision == "spot":
            at = snapped[0]
    if not on_road and refs:
        road = refs[0]
    district = atlas.district(at)
    if not district:
        return None
    # Close to a border, a district the story names is better than the map's rough outline.
    for name in [report.get("said_district") or "", *[p.strip("@") for p in report["places"]]]:
        i = atlas.district_by_norm.get(ALIASES.get(norm(name), norm(name)))
        if i is not None and atlas.shapes[i].distance(Point(at)) < 0.15:
            district = atlas.names[i]
            break
    return {"lon": round(at[0], 5), "lat": round(at[1], 5), "precision": precision, "place": by or town.title(), "road": road, "road_name": road_name, "on_main_road": on_road, "district": district}
