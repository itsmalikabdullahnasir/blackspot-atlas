"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FilmBar, FilmTitle, dayNumber } from "./Film";
import { RoadMap, type Dot, type Spot } from "./RoadMap";
import { MAIN } from "@/lib/site";

export type Row = Dot & { id: string; date: string; province: string; road: string | null; vehicles: string[]; injuries: number };
type SpotRow = Spot & { ids: string[]; province: string; road: string | null };

function Pick({ label, value, onChange, options, wide }: { wide?: boolean; label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className={`min-w-0 ${wide ? "col-span-3" : "col-span-2"} md:col-span-1`}>
      <span className="mb-1 block text-[.95rem] font-semibold text-[#d5d8dc]">{label}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
      </select>
    </label>
  );
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const PROBLEMS = "Reported by a road user, checked by a moderator";

export function Explorer({ rows, spots }: { rows: Row[]; spots: SpotRow[] }) {
  const [province, setProvince] = useState("");
  const [road, setRoad] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [when, setWhen] = useState("");
  const [fatal, setFatal] = useState("");
  const [at, setAt] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [told, setTold] = useState<Dot[]>([]);
  useEffect(() => {
    fetch(`${MAIN}/api/places`).then((r) => (r.ok ? r.json() : { places: [] })).then((d: { places: { lon: number; lat: number; problem: string; details: string | null }[] }) =>
      setTold(d.places.map((p) => ({ lon: p.lon, lat: p.lat, title: p.problem, text: PROBLEMS, deaths: 0, public: true })))).catch(() => {});
  }, []);
  const options = useMemo(() => {
    const roads = new Map<string, number>();
    for (const r of rows) if (r.road && /^[MN]-\d+$/.test(r.road)) roads.set(r.road, (roads.get(r.road) ?? 0) + 1);
    return {
      provinces: [...new Set(rows.map((r) => r.province))].sort(),
      roads: [...roads].sort((a, b) => b[1] - a[1]).map(([r]) => r),
      years: [...new Set(rows.map((r) => r.date.slice(0, 4)))].sort().reverse(),
      vehicles: [...new Set(rows.flatMap((r) => r.vehicles))].sort(),
    };
  }, [rows]);
  const dated = useMemo(() => rows.map((r) => ({ ...r, t: dayNumber(r.date) })).sort((a, b) => a.t - b.t), [rows]);
  const first = dated[0]?.t ?? 0;
  const last = dated.at(-1)?.t ?? 0;
  const shown = useMemo(
    () => dated.filter((r) => (!province || r.province === province) && (!road || r.road === road) && (!vehicle || r.vehicles.includes(vehicle)) && (!when || r.date.startsWith(when)) && (!fatal || r.deaths >= Number(fatal))),
    [dated, province, road, vehicle, when, fatal],
  );
  // a black spot appears on the day of its second crash, counting only crashes that pass the filters
  const shownSpots = useMemo(() => {
    const days = new Map(shown.map((r) => [r.id, r.t]));
    return spots.flatMap((s) => {
      const hits = s.ids.map((id) => days.get(id)).filter((t): t is number => t !== undefined).sort((a, b) => a - b);
      return hits.length > 1 ? [{ ...s, t: hits[1], crashes: hits.length }] : [];
    }).sort((a, b) => a.t - b.t);
  }, [spots, shown]);
  const move = useCallback((to: Parameters<typeof setAt>[0]) => setAt(to), []);
  const running = playing && (at === null || at < last);
  const plain = at === null && !(province || road || vehicle || when || fatal);
  const dots = useMemo(() => (plain ? [...shown, ...told] : shown), [shown, told, plain]);
  const deaths = shown.reduce((a, r) => a + r.deaths, 0);
  return (
    <section id="map" className="dark bg-tar text-chalk">
      <div className="wrap grid grid-cols-6 gap-3 pb-5 pt-10 md:grid-cols-5">
        <Pick wide label="Province" value={province} onChange={setProvince} options={[["", "All"], ...options.provinces.map((p) => [p, p] as [string, string])]} />
        <Pick wide label="Road" value={road} onChange={setRoad} options={[["", "All"], ...options.roads.map((p) => [p, p] as [string, string])]} />
        <Pick label="Vehicle" value={vehicle} onChange={setVehicle} options={[["", "Any"], ...options.vehicles.map((p) => [p, cap(p)] as [string, string])]} />
        <Pick label="Year" value={when} onChange={setWhen} options={[["", "All"], ...options.years.map((p) => [p, p] as [string, string])]} />
        <Pick label="Deaths" value={fatal} onChange={setFatal} options={[["", "Any"], ["1", "1 or more"], ["5", "5 or more"], ["10", "10 or more"]]} />
      </div>
      <div className="relative h-[min(72vh,760px)] min-h-[440px]">
        <RoadMap dots={dots} spots={shownSpots} until={at} label="Map of reported road crashes in Pakistan" />
        {at !== null && <FilmTitle at={at} rows={shown} born={shownSpots} />}
      </div>
      <FilmBar first={first} last={last} at={at} playing={running} rows={shown} onMove={move} onPlay={setPlaying} />
      <div className="wrap flex flex-wrap items-center gap-x-8 gap-y-3 py-5">
        <p role="status" className="text-lg font-bold">{shown.length ? `${shown.length.toLocaleString("en")} crashes, ${deaths.toLocaleString("en")} people killed` : "No reported crashes match. Try fewer filters."}</p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[#d5d8dc]">
          <li className="flex items-center gap-2"><svg viewBox="0 0 40 40" className="size-5" aria-hidden="true"><path d="M20 2 38 20 20 38 2 20Z" fill="#ffc91f" /><circle cx="20" cy="20" r="7" fill="#1f2226" /></svg>Crashes repeat here</li>
          <li className="flex items-center gap-2"><i className="size-3.5 rounded-full bg-[#ff5a52]" />People killed</li>
          <li className="flex items-center gap-2"><i className="size-3 rounded-full bg-white" />People hurt</li>
          <li className="flex items-center gap-2"><i className="size-3.5 rounded-full bg-[#ff5a52]/40" />Faint: only the town is known</li>
          {told.length > 0 && <li className="flex items-center gap-2"><i className="size-3.5 rounded-full bg-[#5cc8ff]" />Reported by road users</li>}
        </ul>
      </div>
    </section>
  );
}
