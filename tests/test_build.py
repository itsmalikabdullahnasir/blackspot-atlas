import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
from build import merge  # noqa: E402
from locate import bones, km  # noqa: E402


def report(i, day="2026-12-08", deaths=9, injuries=6, lon=73.0, lat=35.0, precision="spot", vehicles=("van",), district="Kohistan"):
    return {"id": i, "date": day, "deaths": deaths, "injuries": injuries, "lon": lon, "lat": lat, "precision": precision, "vehicles": list(vehicles), "district": district,
            "cause": None, "place": "x", "road": None, "road_name": None, "on_main_road": True, "several": False, "outlet": "o", "title": i, "url": i}


def test_two_papers_one_crash():
    crashes = merge([report("a", precision="district", lon=73.2), report("b", day="2026-12-09", injuries=3)])
    assert len(crashes) == 1 and len(crashes[0]["sources"]) == 2 and crashes[0]["precision"] == "spot"


def test_different_crashes_stay_apart():
    a = report("a")
    assert len(merge([a, report("b", day="2026-12-20")])) == 2
    assert len(merge([a, report("c", deaths=1, injuries=0)])) == 2
    assert len(merge([a, report("d", vehicles=("motorcycle",))])) == 2
    assert len(merge([a, report("e", lon=70.0, district="Karachi")])) == 2


def test_spelling_and_distance():
    assert bones("Jaranwala") == bones("Jarranwala") and bones("Sahiwal") != bones("Sialkot")
    assert 95 < km((74.0, 31.0), (74.0, 31.9)) < 105


def test_round_up_does_not_count_a_crash_twice():
    crashes = merge([report("a", deaths=14), report("b", deaths=24) | {"several": True}])
    assert [c["deaths"] for c in crashes] == [14]
