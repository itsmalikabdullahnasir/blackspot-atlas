"""Find and read news reports of road crashes.

The Nation and The Express Tribune both allow automated reading in robots.txt.
Each site gets at most one request a second. Article text stays in data/raw,
which is not published: the project shares only facts, headlines and links.
"""
import argparse
import gzip
import json
import re
import threading
import time
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "articles"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; blackspot-research/1.0)", "Accept-Encoding": "gzip"}

VEHICLE = (
    r"bus|buses|coach|coaster|van|wagon|hiace|truck|trailer|dumper|tanker|tractor|trolley|car|jeep|pickup|rickshaw"
    r"|motorcycl\w*|motorbike\w*|bike|biker\w*|vehicle\w*|pedestrian\w*"
)
HARM = r"kill\w*|dead|dea?ths?|dies?|died|injur\w*|hurt|wound\w*|fatal\w*|claims?|perish\w*|lives"
CRASH = r"accidents?|crash\w*|collision\w*|collid\w*|overturn\w*|plung\w*|mishaps?|pile-?up|run-over|hit-and-run|crushed"
SKIP = (
    r"helicopter|plane|aircraft|aviation|airline|\bair-|train|railway|mine\b|miners?|movie|film|trailer-(?!truck)|game|stock|psx|market"
    r"|crypto|cricket|cup|squash|drone|missile|polio|gun|firing|shot|blast|bomb|website|server|india|iran|nepal|china|egypt|morocco|turkey"
    r"|bangladesh|afghan|sudan|indonesia|kenya|nigeria|saudi|uk\b|us\b|spain|mexico|brazil|peru|editorial"
)


def looks_like_crash(url: str) -> bool:
    slug = url.rstrip("/").rsplit("/", 1)[-1].lower()
    if re.search(rf"\b(?:{SKIP})", slug):
        return False
    crash, harm = re.search(rf"\b(?:{CRASH})\b", slug), re.search(rf"\b(?:{HARM})\b", slug)
    return bool((crash and (harm or re.search(r"\b(road|traffic|highway|motorway)\b", slug))) or (crash and re.search(rf"\b(?:{VEHICLE})\b", slug)) or (harm and re.search(rf"\b(?:{VEHICLE}|road)\b", slug)))


class Site:
    """One polite connection: never more than one request a second."""

    def __init__(self) -> None:
        self.last = 0.0

    def get(self, url: str) -> str | None:
        for attempt in range(3):
            time.sleep(max(0.0, self.last + 1 - time.monotonic()))
            self.last = time.monotonic()
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=40) as r:
                    body = r.read()
                    if r.headers.get("Content-Encoding") == "gzip":
                        body = gzip.decompress(body)
                    return body.decode("utf-8", "replace")
            except urllib.error.HTTPError as error:
                if error.code == 404:
                    return None
                time.sleep(10 * (attempt + 1))
            except OSError:
                time.sleep(5 * (attempt + 1))
        return None


def article(html: str) -> dict:
    soup = BeautifulSoup(html, "lxml")
    title = soup.find("meta", property="og:title")
    found = re.search(r'"datePublished"\s*:\s*"([^"]+)"', html)
    paragraphs = [p.get_text(" ", strip=True) for p in soup.select(".story-text p, .news-detail-content-class p, .detail-page-main p, article p")]
    if not paragraphs:
        paragraphs = [p.get_text(" ", strip=True) for p in soup.select("p")]
    stop = next((i for i, p in enumerate(paragraphs) if re.match(r"(COMMENTS|Comments are moderated|Copyright)", p)), len(paragraphs))
    return {
        "title": (title.get("content") if title else soup.title.get_text() if soup.title else "").strip(),
        "published": found.group(1) if found else None,
        "text": "\n".join(dict.fromkeys(p for p in paragraphs[:stop] if len(p) > 25)),
    }


def nation(first: date, last: date):
    site, day = Site(), last
    while day >= first:
        listing = site.get(f"https://www.nation.com.pk/sitemap_{day}.xml") or ""
        for url in re.findall(r"<loc>([^<]+)</loc>", listing):
            if looks_like_crash(url):
                yield site, "The Nation", url, day
        day -= timedelta(days=1)


def tribune(first: date, last: date):
    site, page = Site(), 1
    while True:
        rows = re.findall(r"<loc>([^<]+)</loc>\s*<lastmod>(\d{4}-\d\d-\d\d)", site.get(f"https://tribune.com.pk/sitemap/posts-{page}.xml") or "")
        for url, day in rows:
            if first <= date.fromisoformat(day) <= last and looks_like_crash(url):
                yield site, "The Express Tribune", url, date.fromisoformat(day)
        if not rows or date.fromisoformat(rows[-1][1]) < first:
            return
        page += 1


def run(source, first: date, last: date) -> None:
    n = 0
    for site, outlet, url, day in source(first, last):
        name = re.sub(r"[^a-z0-9]+", "-", url.split("//", 1)[1].lower()).strip("-")[-140:]
        path = RAW / f"{name}.json"
        if path.exists():
            continue
        html = site.get(url)
        if html:
            path.write_text(json.dumps({"url": url, "outlet": outlet, "listed": str(day), **article(html)}, ensure_ascii=False), encoding="utf-8")
            n += 1
            if n % 50 == 0:
                print(outlet, n, day, flush=True)
    print(source.__name__, "finished:", n, "new", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--first", type=date.fromisoformat, default=date.today() - timedelta(days=4))
    ap.add_argument("--last", type=date.fromisoformat, default=date.today())
    args = ap.parse_args()
    RAW.mkdir(parents=True, exist_ok=True)
    threads = [threading.Thread(target=run, args=(s, args.first, args.last)) for s in (nation, tribune)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()


if __name__ == "__main__":
    main()
