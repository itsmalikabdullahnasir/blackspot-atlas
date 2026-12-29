// Turn ../data into what the pages and the download API read.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(`../../data/${name}`, import.meta.url), "utf8");
const lines = (name) => read(name).trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
const areas = JSON.parse(read("districts.geojson"));
const province = Object.fromEntries(areas.features.map((f) => [f.properties.name, f.properties.province]));
const crashes = JSON.parse(read("crashes.json")).map((c) => ({ ...c, province: province[c.district] }));
const byId = Object.fromEntries(crashes.map((c) => [c.id, c]));

const taken = new Set();
const slug = (...parts) => {
  const base = parts.join(" ").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  let s = base;
  for (let n = 2; taken.has(s); n++) s = `${base}-${n}`;
  taken.add(s);
  return s;
};
const sections = JSON.parse(read("sections.json")).map((s) => {
  const c = byId[s.id];
  const road = /^road \d+$/.test(s.road) ? null : s.road;
  return { ...s, road, place: c.place, district: c.district, province: c.province, slug: slug(road ?? c.district, c.place) };
});
sections.sort((a, b) => (b.crashes > 1) - (a.crashes > 1) || b.score - a.score); // places where crashes repeat come first
sections.forEach((s, i) => (s.rank = i + 1));

// Rescue 1122 counts some newer districts apart; the map's borders are older.
const inside = { Chiniot: "Jhang", "Nankana Sahib": "Sheikhpura", Murree: "Rawalpindi" };
const rows = lines("rescue1122.csv");
const until = rows.map((r) => r[0]).sort().at(-1);
const calls = {};
for (const [day, name, n] of rows) if (day === until) calls[inside[name] ?? name] = (calls[inside[name] ?? name] ?? 0) + Number(n);
const districts = Object.keys(province).map((name) => {
  const mine = crashes.filter((c) => c.district === name);
  return { name, province: province[name], crashes: mine.length, deaths: mine.reduce((a, c) => a + c.deaths, 0), injuries: mine.reduce((a, c) => a + c.injuries, 0), calls: calls[name] ?? null };
});
const accuracy = existsSync(new URL("../../data/accuracy.json", import.meta.url)) ? JSON.parse(read("accuracy.json")) : null;

mkdirSync(new URL("../src/generated/", import.meta.url), { recursive: true });
mkdirSync(new URL("../public/data/", import.meta.url), { recursive: true });
const out = (name, value) => writeFileSync(new URL(`../src/generated/${name}`, import.meta.url), JSON.stringify(value));
out("crashes.json", crashes);
out("sections.json", sections);
out("districts.json", { until, districts });
out("accuracy.json", accuracy);
for (const f of ["roads.geojson", "districts.geojson"]) copyFileSync(new URL(`../../data/${f}`, import.meta.url), new URL(`../public/data/${f}`, import.meta.url));

// MapLibre loads its worker from a separate file.
const dist = new URL("../node_modules/maplibre-gl/dist/", import.meta.url);
mkdirSync(new URL("../public/map/", import.meta.url), { recursive: true });
for (const name of readdirSync(dist)) if (/^maplibre-gl-(worker|shared)\.mjs$/.test(name)) copyFileSync(new URL(name, dist), new URL(`../public/map/${name}`, import.meta.url));
