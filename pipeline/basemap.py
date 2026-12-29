"""Make the light road and district layers the website draws. Run when OSM data is refreshed."""
import json
import zipfile
from collections import defaultdict
from pathlib import Path

from shapely.geometry import LineString, mapping, shape
from shapely.ops import linemerge

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
PROVINCES = {
    "Punjab": "Attock Bahawalnagar Bahawalpur Bhakkar Chakwal Dera_Ghazi_Khan Faisalabad Gujranwala Gujrat Hafizabad Jhang Jhelum Kasur Khanewal Khushab Lahore Layyah Lodhran Mandi_Bahauddin Mianwali Multan Muzaffargarh Narowal Okara Pakpattan Rahim_Yar_Khan Rajanpur Rawalpindi Sahiwal Sargodha Sheikhpura Sialkot Toba_Tek_Singh Vihari",
    "Sindh": "Badin Dadu Ghotki Hyderabad Jacobabad Jamshoro Karachi Kashmore Khairpur Matiari Mirpurkhas Naushehro_Feroze Nawabshah Qambar_Shahdadkot Sanghar Shikarpur Sukkur Tando_Allahyar Tando_Muhammad_Khan Tharparkar Thatta Umerkot",
    "Khyber Pakhtunkhwa": "Abbottabad Bajaur Bannu Battagram Buner Charsadda Chitral Dera_Ismail_Khan Hangu Haripur Karak Khyber Kohat Kohistan Kurram Lakki_Marwat Lower_Dir Malakand Mansehra Mardan Mohmand North_Waziristan Nowshera Orakzai Peshawar Shangla South_Waziristan Swabi Swat Tank Upper_Dir",
    "Balochistan": "Awaran Barkhan Chagai Dera_Bugti Gwadar Jafarabad Jhal_Magsi Kachhi Kalat Kech Kharan Khuzdar Kohlu Lasbela Loralai Mastung Musakhel Nasirabad Nushki Panjgur Pishin Qilla_Abdullah Qilla_Saifullah Quetta Sibi Zhob Ziarat",
    "Gilgit-Baltistan": "Astore Diamer Ghanche Ghizer Gilgit Hunza Kharmang Nagar Shigar Skardu",
    "Azad Kashmir": "Azad_Kashmir",
    "Islamabad": "Islamabad_Capital_Territory",
}
PROVINCE = {d.replace("_", " "): p for p, ds in PROVINCES.items() for d in ds.split()}


def rounded(geometry: dict) -> dict:
    def walk(c):
        return [round(c[0], 4), round(c[1], 4)] if isinstance(c[0], (int, float)) else [walk(x) for x in c]

    return {"type": geometry["type"], "coordinates": walk(geometry["coordinates"])}


def write(name: str, features: list) -> None:
    path = ROOT / "data" / name
    path.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(name, len(features), path.stat().st_size // 1024, "KB")


def main() -> None:
    groups = defaultdict(list)
    for file, kind in (("roads_major.json", "main"), ("roads_primary.json", "other")):
        for w in json.loads((RAW / file).read_text(encoding="utf-8"))["elements"]:
            if len(w.get("geometry", [])) > 1:
                ref = w["tags"].get("ref", "").split(";")[0]
                cls = "motorway" if w["tags"]["highway"] == "motorway" else kind
                groups[(cls, ref if cls != "other" else "")].append(LineString([(p["lon"], p["lat"]) for p in w["geometry"]]))
    features = []
    for (cls, ref), lines in groups.items():
        merged = linemerge(lines) if len(lines) > 1 else lines[0]
        merged = merged.simplify(0.0015 if cls != "other" else 0.004)
        parts = [g for g in getattr(merged, "geoms", [merged]) if g.length > (0.004 if cls != "other" else 0.02)]
        if parts:
            features.append({"type": "Feature", "properties": {"kind": cls, "ref": ref}, "geometry": rounded({"type": "MultiLineString", "coordinates": [mapping(p)["coordinates"] for p in parts]})})
    write("roads.geojson", features)
    with zipfile.ZipFile(ROOT / "data" / "source" / "geoboundaries-pak-adm2.zip") as z:
        areas = json.loads(z.read("geoBoundaries-PAK-ADM2.geojson"))["features"]
    write("districts.geojson", [{"type": "Feature", "properties": {"name": f["properties"]["shapeName"], "province": PROVINCE[f["properties"]["shapeName"]]}, "geometry": rounded(mapping(shape(f["geometry"]).simplify(0.008)))} for f in areas])


if __name__ == "__main__":
    main()
