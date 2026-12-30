# BlackSpot Atlas

**Live site:** https://blackspot-atlas.vercel.app · **Copy on GitHub Pages:** https://itsmalikabdullahnasir.github.io/blackspot-atlas/

Rescue 1122 went to 482,870 road crashes in Punjab in 2025, yet no public map shows where on Pakistan's roads people keep dying. BlackSpot Atlas reads road crash stories in the news, finds the place, and marks the stretches where it happens again.

![The two years of crashes played as a film on the map](docs/map.jpg)

![One black spot, with its crashes and possible fixes](docs/spot.jpg)

## The night drive

[Drive the N-5, N-55 or N-35 at night](https://blackspot-atlas.vercel.app/drive). Each lamp by the road is one person killed in a crash that made the news, at the kilometre where it happened. The bends, districts and mountain skyline come from real data, prepared by `pipeline/drives.py`. Every stop links to its report.

![Lamps by the N-5 at night](web/public/drive.jpg)

## Can you stop?

![Driving at night in the rain, with a sugarcane trolley without lights in the headlamps](docs/brake.jpg)

[Drive it here](https://blackspot-atlas.vercel.app/brake). You drive six short stretches at night: dry, rain, fog, a ringing phone, worn tyres and a loaded truck. Things stand in the dark and the lamps find them late. After each drive a side view shows where you saw it, where your foot moved, where the car stopped, and the same at 20 km/h less. At the end you get your reaction time and the fastest speed at which you can stop within the light.

- Stopping distance is speed × reaction time + speed² ÷ (2 × braking). Braking on dry and wet roads comes from the [Queensland Government](https://www.qld.gov.au/transport/safety/road-safety/driving-safely/stopping-distances), lamp ranges from the [Manitoba driver's handbook](https://apps.mpi.mb.ca/comms/drivershandbook/night-driving.html), the loaded truck from [Victoria Police](https://www.police.vic.gov.au/trucks-and-heavy-vehicles) and worn tyres from [MIRA tests](https://tyrepress.com/2005/09/mira-produce-more-results).
- The roads, what stands in them and the arrival times are made up. If you cannot stop, the screen goes black before anything touches.
- The rules are in `web/src/lib/brake.ts`. `npm test` checks them against Queensland's table and plays every stretch with a sensible, a lazy, a random and a very slow driver.

## Fix this road, a small game

![The school gate level, with a crossing and school signs placed](docs/play.jpg)

[Play it here](https://blackspot-atlas.vercel.app/play). You are the road engineer. Watch the traffic, find where people nearly get hurt, spend a little money, then run the same traffic again. There are five roads, each linked to a real stretch in the atlas.

- How much each fix helps is the middle of the range in the [iRAP Road Safety Toolkit](https://toolkit.irap.org/safer-road-treatments/). Speed cameras use a [Cochrane review](https://www.cochrane.org/CD004607/INJ_do-speed-cameras-reduce-road-traffic-crashes-injuries-and-deaths), and their cost is our guess.
- The drawings, the number of near misses, how far a fix reaches and how fixes add up are simplified for play. Nobody is hurt in the game.
- Results stay on the player's device. The rules are in `web/src/lib/play/rules.ts`.

## The 20 worst stretches

From 873 crashes and 2,045 deaths reported between 1 January 2025 and 28 December 2026. Stretches with repeated crashes come first, then single crashes with many deaths. This table is fixed; the site updates daily.

| # | Road | Place | District | Crashes | Killed | Hurt |
|---|---|---|---|---|---|---|
| 1 | N-5 | Malir Halt | Karachi | 3 | 9 | 3 |
| 2 | N-35 | Tehsil Pattan | Kohistan | 3 | 12 | 3 |
| 3 | M-2 | Dhoke Sial | Chakwal | 2 | 18 | 31 |
| 4 | Pakpattan Arifwala Road | Chak 156 | Pakpattan | 2 | 9 | 17 |
| 5 | M-9 | Ahsanabad | Karachi | 4 | 3 | 4 |
| 6 | M-2 | Chakri | Rawalpindi | 2 | 5 | 33 |
| 7 | New M A Jinnah Road | Jail Chowrangi | Karachi | 2 | 3 | 3 |
| 8 | Faisalabad - Sheikhupura - Lahore Road | Balochni | Faisalabad | 2 | 2 | 4 |
| 9 | M-9 | Federal B Area | Karachi | 2 | 3 | 3 |
| 10 | Chunian-Changa Manga Road | Changa Manga | Kasur | 2 | 4 | 2 |
| 11 | M-1 | Brahma Interchange | Rawalpindi | 2 | 3 | 33 |
| 12 | N-5 | MAO College | Lahore | 2 | 5 | 2 |
| 13 | N-90 | Shangla Top | Shangla | 2 | 1 | 28 |
| 14 | Autobahn Road | Saddar Cantt | Hyderabad | 2 | 1 | 4 |
| 15 | N-35 | Maira | Shangla | 2 | 0 | 14 |
| 16 | M-2 | Ghalapur Bangla | Sargodha | 1 | 14 | 0 |
| 17 | M-9 | DHA City Karachi | Karachi | 1 | 13 | 6 |
| 18 | N-55 | Ambiri Kallay | Karak | 1 | 12 | 13 |
| 19 | E-4 | Chak No 268-JB | Faisalabad | 1 | 11 | 0 |
| 20 | N-39 | Azad Pattan | Azad Kashmir | 1 | 6 | 0 |

Read this as "places the news keeps mentioning", not as an official ranking. Two or three reported crashes are a weak signal.

## How accurate is it?

Fifty articles were drawn at random and labelled before looking at the program's answers.

| Question | Precision | Recall | Articles |
|---|---|---|---|
| Is it a road crash in Pakistan? | 100% | 93% | 30 |
| Number of deaths | 82% | 77% | 30 |
| Number of injured | 73% | 68% | 28 |
| District | 79% | 70% | 27 |

- The labels were made by an AI assistant reading each article. A person should check them: [data/accuracy_labels.csv](data/accuracy_labels.csv).
- An earlier sample of 50 was used to find and fix faults, so its score is not reported as a fair test.
- The faults this second sample showed were fixed afterwards, and the score was not measured again.

## How it works

```mermaid
flowchart LR
  N[The Nation and Express Tribune sitemaps] --> C[collect.py, one page a second]
  C --> E[extract.py, plain rules]
  E --> L[build.py: find the place, join repeat reports]
  O[OpenStreetMap roads and places] --> L
  M[Nominatim, one search a second] --> L
  L --> D[(Neon Postgres with PostGIS)]
  D -->|snap to road, score about 1 km| S[sections.json]
  R[Rescue 1122 totals] --> W
  S --> W[Next.js site on Vercel]
  U[Public reports] --> Q[Moderator] --> W
```

- A GitHub Action runs every morning and commits new crashes.
- `extract.py` uses rules only. Anything with the same `extract(article)` method can replace it, such as a language model. No paid service is used.
- Only crashes with a named place count towards a black spot. When just the town is known, the crash is drawn faintly.
- A crash with deaths scores 3 points, plus 1 for every second extra death, up to 8. An injury crash scores 1. Crashes up to 3 km away on the same road count for less. See [db/002_find_black_spots.sql](db/002_find_black_spots.sql).
- Suggested fixes follow simple rules and link to the iRAP Road Safety Toolkit and WHO.
- Article text is never published or stored in this repository, only facts, headlines and links.

## Run it

```bash
pip install -r pipeline/requirements.txt
python pipeline/collect.py            # last 4 days
python pipeline/extract.py
python pipeline/build.py              # add --fresh after changing the rules
pytest tests

cd web && npm install
npm test                              # the game rules, the traffic and the braking
vercel env pull .env.local            # or fill in .env.example
python ../db/migrate.py && python ../db/load.py
npm run dev
```

`pytest db` checks the access rules against the real database and undoes everything it does. To make someone a moderator: `insert into admins select id from neon_auth."user" where email = '…';`

## Data

The [data page](https://blackspot-atlas.vercel.app/data) has CSV and GeoJSON. The same files come from `/api/v1/crashes` and `/api/v1/sections`, with filters such as `?format=csv&province=Sindh`.

| Data | Source | Terms |
|---|---|---|
| Crash facts | [The Nation](https://www.nation.com.pk/), [The Express Tribune](https://tribune.com.pk/) | Facts, headlines and links only |
| Roads and places | [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL |
| Districts, 2019 | [geoBoundaries](https://www.geoboundaries.org/) | Public domain |
| Emergency calls | [Rescue 1122 Punjab](https://www.rescue.gov.pk/) | Public figures |
| Effect of fixes | [iRAP Road Safety Toolkit](https://toolkit.irap.org/) | Linked |

## Limits

- News misses most crashes. For Lahore we found 20 of the 88,743 crashes Rescue 1122 went to in 2025. Cities and deadly crashes are over-represented.
- Two English papers only. Dawn asks AI readers to stay out, so it is not used.
- Only 193 of 873 crashes have a place precise enough to count towards a black spot.
- Two reports of one crash can be counted twice, or two nearby crashes joined.
- The district map is from 2019. Newer districts such as Chiniot and Kot Addu are inside their old ones.
- Rescue 1122 figures cover Punjab only.
