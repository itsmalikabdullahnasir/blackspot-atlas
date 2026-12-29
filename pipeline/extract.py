"""Pull the facts out of a crash report with plain rules.

Anything with an `extract(article) -> dict | None` method can replace
RuleExtractor, for example a language model. The rest of the pipeline only
needs the fields listed in FIELDS.
"""
import json
import re
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Protocol

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ["date", "deaths", "injuries", "vehicles", "cause", "roads", "places", "several", "title"]

SMALL = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
NUMBERS = {w: i for i, w in enumerate(SMALL, 1)} | {"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "a dozen": 12, "dozen": 12, "a": 1, "an": 1, "another": 1}
TENS = {"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60}
N = r"(?:(?<![\d,.])\d{1,3}(?![,.]?\d|-?\s?lit|-?\s?ton|%%)|(?:twenty|thirty|forty|fifty|sixty)[- ](?:%s)|%s|twenty|thirty|forty|fifty|a dozen)" % ("|".join(SMALL[:9]), "|".join(SMALL))
PERSON = r"(?:people|persons?|passengers?|men|women|man|woman|boys?|girls?|child|children|students?|motorcyclists?|bikers?|labourers?|workers?|members?|friends|brothers|sisters|siblings|youths?|pilgrims?|devotees|policemen|soldiers?|minors?|teenagers?|pedestrians?|riders?|couple|drivers?|lives|others?|victims|occupants|individuals|family)"
ONE = r"(?:man|woman|boy|girl|child|youth|motorcyclist|biker|pedestrian|student|driver|labourer|worker|teenager|rider|cop|policeman|constable|toddler|minor|infant|groom|bride|father|mother|son|daughter|teacher|doctor|passenger|person|baby|cyclist|farmer|soldier|conductor)"
KILL = r"(?:killed|dead|died|dies?|perished|lost (?:their|his|her) li(?:fe|ves)|crushed to death|losing (?:their|his|her) li(?:fe|ves)|fatalities|to death|martyred)"
HURT = r"(?:injur\w+|wounded|hurt|sustain\w* (?:\w+ ){0,3}(?:injuries|wounds))"
GONE = r"\bfatally injur\w+|\binjur\w+ (?:which|that) proved fatal"

VEHICLES = {
    "motorcycle": r"motor[- ]?cycl\w*|motor[- ]?bikes?|bikes?\b|bikers?",
    "bus": r"\bbus(?:es)?\b|\bcoach\b",
    "van": r"\bvans?\b|wagon|hiace|coaster|mini-?bus",
    "truck": r"\btrucks?\b|trailer|dumper|tanker|container|lorry|oil tanker|loader|mazda",
    "car": r"\bcars?\b|\bjeeps?\b|corolla|\bsuv\b|pick-?up|\btaxi\b|vehicle carrying",
    "rickshaw": r"rickshaw|qingqi|chingchi",
    "tractor": r"tractor|trolley",
    "pedestrian": r"pedestrian|crossing the road|while crossing|run over|walking (?:along|on|by)|roadside",
}
CAUSES = {
    "fog": r"\bfog\b|foggy|low visibility|smog",
    "speeding": r"over-?speed\w*|speeding|high speed|speedy|rash(?:ly)?\b|reckless",
    "brake failure": r"brakes?.{0,12}fail|failed brakes?",
    "tyre burst": r"ty?i?re.{0,12}burst|burst ty?i?re",
    "driver asleep": r"dozed? off|fell asleep|asleep at",
    "wrong way": r"wrong (?:side|way|direction)|one-?wheeling",
    "overtaking": r"overtak\w+",
    "wet or slippery road": r"slippery|\brain\b|skidded",
    "ravine": r"ravine|gorge|plunged? into",
}
WORD = r"(?:(?:[A-Z]\.)+|(?:Dr|St)\.|[A-Z][\w’'-]*)"
CAPS = rf"{WORD}(?:[ -](?:{WORD}|of|\d{{1,3}}(?:-[A-Z]+)?))*"
NOT_PLACE = r"^(?:The|An?|He|She|They|It|Police|Rescue|According|Upon|On|In|At|As|After|Edhi|Chhipa|Hospital|District Headquarters.*|DHQ.*|THQ.*|.*Hospital|.*Police(?: Station)?|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day.*|(?:January|February|March|April|May|June|July|August|September|October|November|December).*|CCTV|Eid.*|(?:Muhammad|Mohammad|Abdul|Ali|Ahmed|Usman|Yousaf|Shabbir|Hassan|Hussain|Imran|Bilal|Hamza|Asif|Nawaz|Iqbal|Aslam|Akram|Rashid|Tariq|Khalid|Saleem|Zahid|Naveed|Shahid|Amir|Waqas|Faisal|Kamran|Adnan|Irfan|Bibi)(?: .*)?|Gilgit-Baltistan|G-B|Chak No|Pakistan|Punjab|Sindh|Balochistan|Khyber.*|K-?P|KP)$"
ROAD_WORD = r"(?:Road|Highway|Motorway|Expressway|Bypass|By-pass|Avenue|Boulevard|Shahrah)"
NAMED_ROADS = [
    (r"\bM-?\s?(\d{1,2})\b", lambda m: f"M-{int(m.group(1))}"),
    (r"\bN-?\s?(\d{1,3})\b", lambda m: f"N-{int(m.group(1))}"),
    (r"Lahore[- –]+Islamabad Motorway|Islamabad[- –]+Lahore Motorway", "M-2"),
    (r"Peshawar[- –]+Islamabad Motorway|Islamabad[- –]+Peshawar Motorway", "M-1"),
    (r"Sukkur[- –]+Multan Motorway|Multan[- –]+Sukkur Motorway", "M-5"),
    (r"Lahore[- –]+Sialkot Motorway|Sialkot[- –]+Lahore Motorway", "M-11"),
    (r"Swat (?:Motorway|Expressway)", "M-16"),
    (r"Hazara (?:Motorway|Expressway)", "M-15"),
    (r"Hakla|CPEC (?:Motorway|route)|D\.?I\.? ?Khan Motorway", "M-14"),
    (r"Northern Bypass", "M-10"),
    (r"Super ?[Hh]ighway|Karachi[- –]+Hyderabad Motorway|Hyderabad[- –]+Karachi Motorway|M9", "M-9"),
    (r"Karakoram Highway|Karakorum Highway|\bKKH\b", "N-35"),
    (r"Indus Highway", "N-55"),
    (r"Coastal Highway", "N-10"),
    (r"RCD (?:High)?way|Quetta[- –]+Karachi (?:National )?Highway|Karachi[- –]+Quetta (?:National )?Highway", "N-25"),
    (r"\bG\.? ?T\.? Road|Grand Trunk Road", "N-5"),
    (r"National Highway", "national highway"),
]
# Hospitals and roads that only one city has, for stories that say just "the city".
CITY_SIGNS = {
    "Karachi": r"\bJPMC\b|Jinnah Postgraduate|Abbasi Shaheed|Chhipa|Shar[ah]*e[- ]e?[- ]?Faisal|Shahrah?-[ei]-Faisal|Super ?[Hh]ighway|Korangi",
    "Lahore": r"Mayo Hospital|Lahore General Hospital|Services Hospital|Ferozepur Road|Multan Road",
    "Faisalabad": r"Allied Hospital",
    "Rawalpindi": r"Benazir Bhutto Hospital|Holy Family Hospital",
}
FOREIGN = r"\b(?:India|Indian|Iran|Nepal|Bangladesh|China|France|Spain|Turkey|Turkiye|Egypt|Morocco|Mexico|Brazil|Peru|Kenya|Uganda|Nigeria|Saudi Arabia|Oman|UAE|Dubai|Russia|Ukraine|Italy|Germany|Britain|London|United States|California|Texas|New York|Afghanistan|Kabul|Indonesia|Thailand|Vietnam|Philippines|South Africa|Sri Lanka|Greece|Bolivia|Colombia|Zimbabwe|Ghana|Tanzania|Ethiopia|Congo|Zambia|Malaysia|Portugal|Lisbon|Poland|Polish|Hungary|Guatemala|Ecuador|Honduras|Chile|Argentina|Venezuela|Russian|English coast|North Sea|Japan|Tokyo|South Korea|Hong Kong|Switzerland|Swiss|Austria|Sweden|Norway|Denmark|Netherlands|Belgium|French|Spanish|Canary Islands|Florida|Carolina|Manhattan|New Jersey|Connecticut|Washington|Israel|Gaza|Lebanon|Qatar|Kuwait|Bahrain|Myanmar|Cambodia|Laos|Mongolia|Kazakhstan|Uzbekistan|Tajikistan|Azerbaijan|Senegal|Mali|Niger|Cameroon|Angola|Mozambique|Malawi|Madagascar|Sudan|Somalia|Libya|Cuba|Haiti|Jamaica|Panama|Paraguay|Uruguay|Algeria|Tunisia|Iraq|Syria|Jordan|Yemen|Canada|Vancouver|Australia|Los Angeles|Hollywood)\b"
DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]


class Extractor(Protocol):
    def extract(self, article: dict) -> dict | None: ...


def number(text: str) -> int:
    text = text.lower().strip()
    if text.isdigit():
        return int(text)
    if m := re.match(r"(twenty|thirty|forty|fifty|sixty)[- ](\w+)", text):
        return TENS[m.group(1)] + NUMBERS[m.group(2)]
    return NUMBERS.get(text, TENS.get(text, 0))


def tidy(text: str) -> str:
    """Take out numbers that are not casualties: old totals, ages, and "mother of six"."""
    text = re.sub(r"[^.]*(?:\bin 20\d\d\b|hospital data|\b(?:nearly|almost) \d{3})[^.]*\.?", " ", text)
    text = re.sub(rf"\b(mother|father) of {N}\b", r"\1", text, flags=re.I)
    text = re.sub(rf"\b([A-Z][a-z]+),? \(?\d\d\)?(?! (?:\w+ )?(?:{PERSON}|{HURT}|{KILL}))", r"\1", text)
    text = re.sub(r"\b([A-Z][a-z]+),? \(?\d\d\)?(?= (?:got|was|were|died|years))", r"\1", text)
    return re.sub(r"([a-z])(\d)", r"\1 \2", text)


def count(text: str, verb: str, other: str) -> int | None:
    """How many people, reading "five killed", "killed three men" or "man dies"."""
    gap = rf"(?:(?!{other}|[.;]|\b(?:and|left|leaving|besides|while) (?:\w+ ){{0,2}}{N}\b).){{0,75}}?"
    found = [number(m.group(1)) for m in re.finditer(rf"(?=\b({N})\b(?!\s*(?:-?year|km|kilomet|am\b|pm\b|vehicles?|cars?\b|trucks?|(?:\w+ )?(?:tankers?|dumpers?|trailers?|motorcycles|motorbikes|bikes|rickshaws?|vans?)\b|buses|accidents|crashes|incidents|separate|different|wheeler)){gap}\b{verb})", text, re.I)]
    if verb is KILL and (m := re.search(rf"(?:death )?toll (?:\w+ ){{0,5}}to ({N})\b", text, re.I)):
        return number(m.group(1))
    found += [number(m.group(1)) for m in re.finditer(rf"\b(?:{verb}|kills?|killing|claimed(?: the lives of)?|claims?|injuring|leaving|left)\s+(?:at least |the lives of |over |around )?({N})\s+(?:\w+ ){{0,2}}{PERSON}", text, re.I) if verb is KILL and not re.match(r"(?:injur|leaving|left)", m.group(0), re.I) or verb is HURT and re.match(r"injur", m.group(0), re.I)]
    if verb is KILL:
        found += [number(m.group(1)) for m in re.finditer(rf"\bkills? ({N})\b(?=\s*(?:$|[.,;]|in |on |near |at |and ))", text, re.I)]
    if found:
        return max(found)
    if verb is HURT and re.search(r"\banother (?:\w+ )?(?:injured|hurt|wounded)", text, re.I):
        return 1
    if verb is KILL and re.search(rf"\b(?:man|woman|couple|father|mother|teen)(?: and (?:his |her )?|, (?:his |her )?)(?:son|daughter|wife|husband|child|brother|sister|father|mother|girl|boy)\b{gap}\b{verb}", text, re.I):
        return 2
    if re.search(rf"\bcouple\b{gap}\b{verb}", text, re.I):
        return 2
    if re.search(rf"\b{ONE}\b{gap}\b{verb}", text, re.I) or (verb is KILL and re.search(rf"(?:kills|crushes|claims life of)\s+(?:\w+ ){{0,3}}{ONE}\b", text, re.I)):
        return 1
    return None


class RuleExtractor:
    def extract(self, article: dict) -> dict | None:
        title = re.sub(r"\s*\|\s*The Express Tribune.*$", "", article["title"]).strip()
        body = re.sub(r"\b(No|Nos)\.\s*(?=\d)", r"\1 ", article["text"].replace("\xad", ""))
        sentences = re.split(r"(?<=[a-z\d)”\"])\.\s+(?=[A-Z“\"])", body.replace("\n", " "))
        lead = ". ".join(sentences[:4])
        both = f"{title}. {lead}"
        vehicles = [v for v, pattern in VEHICLES.items() if re.search(pattern, both, re.I)]
        crash = re.search(r"accident|crash|collid|collision|overturn|plung|ran over|run over|rammed|hit by|struck|\bhits?\b|skidded|fell (?:in)?to|falls into|mishap|crush\w+|head-on", both, re.I)
        both = re.sub(GONE, "killed", both, flags=re.I)
        lead = re.sub(GONE, "killed", lead, flags=re.I)
        if not (vehicles or re.search(r"\bvehicles?\b", both, re.I)) or not crash or re.search(FOREIGN, both) or re.search(r"\b(?:gunmen|opened fire|shot dead|blast|suicide|train|helicopter|robbery|snatching|theory|suspicious|verdict|bail|actor|actress|singer|celebrit\w+|challans?|sentenced|petition)\b", both, re.I):
            return None
        if re.search(r"\b(?:booked|arrested|held|dispute|murder\w*|FIR|case|court|condol\w*|grief|griev\w+|compensation|probe|inquiry|protest\w*|fine[sd]?|helmets?|campaign|policy|strategy|law enforcement|crackdown|CCTV|footage|body|bodies|funeral|cows?|cattle|buffalo\w*|goats?|robbed|recover\w*)\b", title, re.I):
            return None  # police and court follow-ups, or not a crash
        if re.search(r"(?:last|past) 24 hours|\bRTCs?\b|so far this year|this year|(?:during|in) the (?:month|year|first|last|past)|\b(?:last|past) (?:\w+ )?(?:weeks|months|years?)\b|per ?cent", lead) or re.search(r"\bin 20\d\d\b|\bin [\d,]+ (?:\w+ ){0,2}(?:accidents|crashes|mishaps)|(?<!-)\b(?:weeks?|months?|years?|24 hours|daily|annual)\b(?![- ]old)", title, re.I):
            return None  # daily or yearly totals, read by bulletins.py
        clean_title, clean_lead = tidy(title), tidy(lead)
        deaths, injuries = count(clean_title, KILL, HURT), count(clean_title, HURT, KILL)
        deaths = deaths if deaths is not None else count(clean_lead, KILL, HURT)
        injuries = injuries if injuries is not None else count(clean_lead, HURT, KILL)
        if not deaths and not injuries and not (re.search(r"overturn|collid|collision", title, re.I) and any(re.search(p, title, re.I) for p in VEHICLES.values())):
            return None
        if (deaths or 0) > 25 and count(clean_title, KILL, HURT) != deaths:
            return None  # such a toll is always in the headline; elsewhere it is a yearly total or an age
        published = datetime.fromisoformat(article["published"]).date() if article["published"] else date.fromisoformat(article["listed"])
        return {
            "date": str(self.day(lead, published)),
            "deaths": deaths or 0,
            "injuries": injuries or 0,
            "vehicles": vehicles,
            "cause": next((c for c, p in CAUSES.items() if re.search(p, both, re.I)), None),
            "roads": self.roads(both),
            "places": self.places(both) + [f"@{city}" for city, p in CITY_SIGNS.items() if re.search(p, body)],
            "said_district": next((m.group(1) or m.group(2) for m in re.finditer(r"\b[Dd]istrict,? ([A-Z][a-z]+(?: [A-Z][a-z]+)*)|([A-Z][a-z]+(?: [A-Z][a-z]+){0,2}) district\b", both)), None),
            "several": bool(re.search(r"\b(?:accidents|crashes|mishaps|collisions)\b", title, re.I) or re.search(r"\b(?:two|three|four|five|six|separate|different|various|several)\s+(?:\w+\s+){0,2}(?:accidents|crashes|mishaps|collisions|incidents)\b", " ".join(sentences[:2]), re.I)),
            "title": title,
        }

    @staticmethod
    def day(text: str, published: date) -> date:
        m = re.search(r"\bon (Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)[\xad-]?day\b", text, re.I)
        if not m:
            return published
        return published - timedelta(days=(published.weekday() - DAYS.index(m.group(1).lower() + "day")) % 7)

    @staticmethod
    def roads(text: str) -> list[str]:
        found = []
        for pattern, ref in NAMED_ROADS:
            for m in re.finditer(pattern, text):
                found.append(ref(m) if callable(ref) else ref)
        found += [m.group(1) for m in re.finditer(rf"\b({CAPS} {ROAD_WORD})\b", text)]
        return list(dict.fromkeys(found))

    @staticmethod
    def places(text: str) -> list[str]:
        """Names after near, at, in and so on, nearest wording first."""
        found = []
        for lead_in in (r"near(?: the| to)?", r"at(?: the)?", r"in(?: the)?|area of|district|tehsil", r"on(?: the)?|outside|between"):
            for m in re.finditer(rf"\b(?:{lead_in})\s+({CAPS})", text):
                name = re.sub(r"['’]s\b.*$", "", m.group(1)).strip(" .-'’")
                if not re.match(NOT_PLACE, name):
                    found.append(name)
        dateline = re.match(r"^[^.]*?\.\s*([A-Z][A-Z .'-]{2,30}|[A-Z][a-z]+(?: [A-Z][a-z]+)*)(?:\s*/\s*[A-Z ]+)?\s+[-–—]\s", text)
        if dateline:
            found.append("@" + dateline.group(1).title().strip())
        return list(dict.fromkeys(f for f in found if len(f) > 2))


def main() -> None:
    extractor: Extractor = RuleExtractor()
    out, seen = [], 0
    for path in sorted((ROOT / "data" / "raw" / "articles").glob("*.json")):
        a = json.loads(path.read_text(encoding="utf-8"))
        seen += 1
        facts = extractor.extract(a)
        if facts:
            out.append({"id": path.stem, "url": a["url"], "outlet": a["outlet"], **facts})
    (ROOT / "data" / "raw" / "reports.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(out), "crash reports from", seen, "articles")


if __name__ == "__main__":
    main()
