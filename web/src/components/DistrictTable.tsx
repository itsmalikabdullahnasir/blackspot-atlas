"use client";
import { useState } from "react";

type Row = { name: string; province: string; crashes: number; deaths: number; injuries: number; calls: number | null };
type Key = "name" | "crashes" | "deaths" | "injuries" | "calls";
const HEAD: [Key, string][] = [["name", "District"], ["deaths", "Killed"], ["injuries", "Hurt"], ["crashes", "Crashes in the news"], ["calls", "Rescue 1122 crash calls"]];

export function DistrictTable({ rows, until }: { rows: Row[]; until: string }) {
  const [province, setProvince] = useState("");
  const [by, setBy] = useState<Key>("deaths");
  const shown = rows.filter((r) => !province || r.province === province).sort((a, b) => (by === "name" ? a.name.localeCompare(b.name) : (b[by] ?? -1) - (a[by] ?? -1) || a.name.localeCompare(b.name)));
  const top = Math.max(1, ...shown.map((r) => r.deaths));
  return (
    <section className="mt-14">
      <label className="block max-w-xs"><span className="label">Province</span>
        <select className="field" value={province} onChange={(e) => setProvince(e.target.value)}>
          <option value="">All of Pakistan</option>
          {[...new Set(rows.map((r) => r.province))].sort().map((p) => <option key={p}>{p}</option>)}
        </select>
      </label>
      <div className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label="District table">
        <table className="w-full min-w-[720px] text-left tabular-nums">
          <thead><tr className="border-b-4 border-paint">
            {HEAD.map(([k, name]) => <th key={k} aria-sort={by === k ? (k === "name" ? "ascending" : "descending") : "none"} className="pr-4"><button className={`min-h-11 cursor-pointer text-left font-bold ${by === k ? "underline decoration-2" : ""}`} onClick={() => setBy(k)}>{name}</button></th>)}
          </tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.name} className="border-b border-line">
              <th scope="row" className="py-2.5 pr-4 font-bold">{r.name} <span className="font-normal text-soft">{r.province !== r.name && r.province}</span></th>
              <td className="w-[28%] pr-4"><span className="flex items-center gap-3"><span className="w-8">{r.deaths}</span><span className="h-3 rounded-r bg-stop" style={{ width: `${(82 * r.deaths) / top}%` }} /></span></td>
              <td className="pr-4">{r.injuries}</td><td className="pr-4">{r.crashes}</td><td>{r.calls?.toLocaleString("en") ?? <span className="text-soft">Not published</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-4 max-w-2xl text-soft">Rescue 1122 calls are running totals from October 2004 to {until}, for Punjab only. Chiniot is counted inside Jhang, Nankana Sahib inside Sheikhupura and Murree inside Rawalpindi, because the map uses older borders.</p>
    </section>
  );
}
