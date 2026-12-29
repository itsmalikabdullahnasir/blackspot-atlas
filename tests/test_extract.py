import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
from extract import RuleExtractor  # noqa: E402

READ = RuleExtractor().extract


def report(title, text, published="2026-12-09T05:10:32+05:00"):
    return {"title": title, "text": text, "published": published, "listed": "2026-12-09"}


def test_reads_numbers_road_and_day():
    r = READ(report("Nine killed, six injured in KKH accident", "Nine people died and six others sustained injuries when a passenger van plunged into a ravine along the Karakoram Highway in the Jijal area of Kohistan on Tuesday."))
    assert (r["deaths"], r["injuries"], r["date"]) == (9, 6, "2026-12-08")
    assert "N-35" in r["roads"] and "van" in r["vehicles"] and "Kohistan" in r["places"]


@pytest.mark.parametrize(
    "title,deaths,injuries",
    [
        ("Couple killed, woman injured in bus-motorcycle collision", 2, 1),
        ("3 killed, one injured as bus hits motorcycle", 3, 1),
        ("Man killed, motorcyclist injured in Kot Addu road accident", 1, 1),
        ("Two killed as tractor-trolley hits rickshaw", 2, 0),
        ("Twenty-one injured as bus overturns", 0, 21),
        ("Truck crushes motorcyclist to death", 1, 0),
    ],
)
def test_counts_people(title, deaths, injuries):
    r = READ(report(title, "OKARA - A road accident happened near Renala Khurd."))
    assert (r["deaths"], r["injuries"]) == (deaths, injuries)


def test_ages_are_not_counts():
    r = READ(report("Youth killed, 7 injured in accident", "RAWALPINDI - A 20-year-old man was killed and seven others, including a 14-year-old girl, were injured in a three-car collision on Saturday."))
    assert (r["deaths"], r["injuries"]) == (1, 7)


@pytest.mark.parametrize(
    "title,text",
    [
        ("Bus crash in eastern France leaves 2 dead", "At least two people were killed in a bus crash in France."),
        ("18 die in Punjab road crashes", "At least 18 people died in 1,513 Road Traffic Crashes (RTCs) in Punjab during the last 24 hours, many on motorcycles."),
        ("Prisoner killed in attack on police van", "Gunmen opened fire on a van in an accident-prone area, killing one."),
    ],
)
def test_leaves_out_what_is_not_one_crash_in_pakistan(title, text):
    assert READ(report(title, text)) is None


def test_marks_reports_of_several_crashes():
    assert READ(report("Three motorcyclists die in accidents", "Three motorcyclists were killed in two road accidents in the city on Sunday."))["several"]


def test_place_names_stop_at_the_sentence_end():
    r = READ(report("Two boys killed as tractor trolley hits motorbike", "HYDERABAD - Two boys were killed near Thandi Sarak on Sunday. According to police, the driver fled."))
    assert "Thandi Sarak" in r["places"] and "@Hyderabad" in r["places"]
    assert not any("According" in p or "Sunday" in p for p in r["places"])


def test_updated_death_toll():
    assert READ(report("Nathiagali accident death toll rises to five", "The jeep fell into a ravine near Kundla Turn in Nathiagali."))["deaths"] == 5


def test_leaves_out_foreign_crash_named_only_in_the_title():
    assert READ(report("21 killed in road accident in South Africa’s Western Cape", "At least 21 people were killed when a van crashed on Prince Albert Road.")) is None


def test_a_killing_is_not_a_crash():
    assert READ(report("Man crushed to death over canal water dispute", "VEHARI - A man died when rivals ran him over with a tractor near Chak No. 120-WB.")) is None


def test_people_are_not_places_and_village_numbers_survive():
    r = READ(report("Two die in bike-van collision", "MAILSI - Two people died near Chak No. 198 when a van hit a motorcycle. Yousaf, son of Usman, was a resident of Vehari."))
    assert "Chak No 198" in r["places"] and not {"Yousaf", "Usman"} & set(r["places"])


def test_reads_kills_four():
    assert READ(report("Truck overturns on rickshaw, kills four people", "LAHORE - A truck overturned on a rickshaw near MAO College."))["deaths"] == 4


def test_counts_everyone_when_the_title_gives_two_numbers():
    assert READ(report("2 girls among 4 killed in school van crash", "A dumper hit a school van near Sillanwali."))["deaths"] == 4


def test_yearly_totals_animals_and_litres_are_not_deaths():
    assert READ(report("316 lives lost in road accidents in Faisalabad in 2025: Rescue 1122", "Accidents with motorcycles were most common.")) is None
    assert READ(report("12 cows killed, 8 injured in Chishtian road accident", "A truck hit the animals.")) is None
    assert READ(report("40,000-litre fuel oil tanker overturns", "The driver died when the tanker overturned near Multan."))["deaths"] == 1


def test_fatally_injured_counts_as_a_death_only():
    r = READ(report("One killed in motorbike accident in Karachi", "KARACHI - The motorcycle skidded, leaving the rider fatally injured."))
    assert (r["deaths"], r["injuries"]) == (1, 0)


def test_crushed_to_death_is_a_crash():
    assert READ(report("Man, 3 kids crushed to death by trailer", "A trailer crushed a motorcycle rider in Okara."))["deaths"] >= 3


def test_old_totals_ages_and_family_size_are_not_casualties():
    r = READ(report("Four of a family among five killed in Karachi road accidents", "KARACHI - Five people were killed on Tuesday. Accidents killed nearly 500 people and injured 4,879 in 2024, according to hospital data. Six were injured when a car hit a wall."))
    assert (r["deaths"], r["injuries"]) == (5, 6)
    assert READ(report("Mother of six killed in road crash", "A truck hit the motorcycle near Baloch Colony."))["deaths"] == 1
    assert READ(report("Man, daughter killed in road accident", "A truck ran over a family on a motorcycle near Mian Channu."))["deaths"] == 2


def test_the_injured_are_not_added_to_the_dead():
    r = READ(report("Five of a family perish in Khanewal crash", "The accident claimed the lives of five members of the same family and left three others seriously injured when a truck overturned onto a rickshaw."))
    assert (r["deaths"], r["injuries"]) == (5, 3)
