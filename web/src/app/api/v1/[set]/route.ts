import { crashes, sections, type Crash, type Section } from "@/lib/data";

const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" };
type Row = Record<string, string | number | boolean | null>;
const crashRow = (c: Crash): Row => ({
  id: c.id, date: c.date, deaths: c.deaths, injuries: c.injuries, vehicles: c.vehicles.join("; "), cause: c.cause, place: c.place, road: c.road, district: c.district, province: c.province,
  precision: c.precision, several: c.several, lon: c.lon, lat: c.lat, outlets: c.sources.map((s) => s.outlet).join("; "), urls: c.sources.map((s) => s.url).join(" "),
});
const sectionRow = (s: Section): Row => ({ rank: s.rank, road: s.road, place: s.place, district: s.district, province: s.province, score: s.score, crashes: s.crashes, deaths: s.deaths, injuries: s.injuries, lon: s.lon, lat: s.lat, crash_ids: s.crash_ids.join(" ") });
const cell = (v: Row[string]) => {
  const s = v == null ? "" : String(v);
  const safe = /^[=+@\t]/.test(s) ? `'${s}` : s; // a spreadsheet must not run a headline as a formula
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

export async function GET(request: Request, { params }: { params: Promise<{ set: string }> }) {
  const { set } = await params;
  const q = new URL(request.url).searchParams;
  const like = (value: string | null, key: string) => !q.get(key) || value?.toLowerCase() === q.get(key)!.toLowerCase();
  const place = (r: Crash | Section) => like(r.province, "province") && like(r.district, "district") && like(r.road, "road");
  for (const key of ["from", "to"]) if (q.get(key) && !/^\d{4}-\d{2}-\d{2}$/.test(q.get(key)!)) return Response.json({ error: `Write ${key} as YYYY-MM-DD.` }, { status: 400, headers });
  const least = Number(q.get("min_deaths") ?? 0);
  if (!Number.isFinite(least)) return Response.json({ error: "min_deaths must be a number." }, { status: 400, headers });
  let rows: Row[];
  if (set === "crashes") rows = crashes.filter((c) => place(c) && (!q.get("vehicle") || c.vehicles.includes(q.get("vehicle")!.toLowerCase())) && c.date >= (q.get("from") ?? "") && c.date <= (q.get("to") ?? "9") && c.deaths >= least).map(crashRow);
  else if (set === "sections") rows = sections.filter(place).map(sectionRow);
  else return Response.json({ error: "Use crashes or sections." }, { status: 404, headers });
  const format = q.get("format") ?? "json";
  if (format === "csv") {
    const names = Object.keys(set === "crashes" ? crashRow(crashes[0]) : sectionRow(sections[0]));
    const body = [names.join(","), ...rows.map((r) => names.map((n) => cell(r[n])).join(","))].join("\r\n");
    return new Response("\ufeff" + body, { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="blackspot-${set}.csv"` } });
  }
  if (format === "geojson") return new Response(JSON.stringify({ type: "FeatureCollection", features: rows.map((r) => ({ type: "Feature", geometry: { type: "Point", coordinates: [r.lon, r.lat] }, properties: r })) }), { headers: { ...headers, "Content-Type": "application/geo+json" } });
  if (format !== "json") return Response.json({ error: "Use json, csv or geojson." }, { status: 400, headers });
  return Response.json({ count: rows.length, rows }, { headers });
}
