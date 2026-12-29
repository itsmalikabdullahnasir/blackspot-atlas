"use client";
import { useEffect, useMemo, useState } from "react";
import { RoadMap, type Dot, type Spot } from "./RoadMap";

export type Row = Dot & { date: string; province: string; road: string | null; vehicles: string[]; injuries: number };
type SpotRow = Spot & { province: string; road: string | null };

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="min-w-0">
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
  const [told, setTold] = useState<Dot[]>([]);
  useEffect(() => {
    fetch("/api/places").then((r) => (r.ok ? r.json() : { places: [] })).then((d: { places: { lon: number; lat: number; problem: string; details: string | null }[] }) =>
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
  const shown = useMemo(
    () => rows.filter((r) => (!province || r.province === province) && (!road || r.road === road) && (!vehicle || r.vehicles.includes(vehicle)) && (!when || r.date.startsWith(when)) && (!fatal || r.deaths >= Number(fatal))),
    [rows, province, road, vehicle, when, fatal],
  );
  const shownSpots = useMemo(() => (vehicle || when || fatal ? [] : spots.filter((s) => (!province || s.province === province) && (!road || s.road === road))), [spots, province, road, vehicle, when, fatal]);
  const dots = useMemo(() => [...shown, ...(province || road || vehicle || when || fatal ? [] : told)], [shown, told, province, road, vehicle, when, fatal]);
  const deaths = shown.reduce((a, r) => a + r.deaths, 0);
  return (
    <section id="map" className="dark bg-tar text-chalk">
      <div className="wrap grid grid-cols-2 gap-3 pb-5 pt-10 md:grid-cols-5">
        <Pick label="Province" value={province} onChange={setProvince} options={[["", "All"], ...options.provinces.map((p) => [p, p] as [string, string])]} />
        <Pick label="Road" value={road} onChange={setRoad} options={[["", "All"], ...options.roads.map((p) => [p, p] as [string, string])]} />
        <Pick label="Vehicle" value={vehicle} onChange={setVehicle} options={[["", "Any"], ...options.vehicles.map((p) => [p, cap(p)] as [string, string])]} />
        <Pick label="Year" value={when} onChange={setWhen} options={[["", "All"], ...options.years.map((p) => [p, p] as [string, string])]} />
        <Pick label="Deaths" value={fatal} onChange={setFatal} options={[["", "Any"], ["1", "1 or more"], ["5", "5 or more"], ["10", "10 or more"]]} />
      </div>
      <div className="h-[min(84vh,860px)] min-h-[440px]"><RoadMap dots={dots} spots={shownSpots} label="Map of reported road crashes in Pakistan" /></div>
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
