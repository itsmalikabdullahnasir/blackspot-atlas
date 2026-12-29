"use client";
import { useCallback, useEffect, useState } from "react";

type Report = { id: string; lon: number; lat: number; problem: string; details: string };
export function Moderate() {
  const [rows, setRows] = useState<Report[] | null>(null);
  const [message, setMessage] = useState("Loading…");
  const load = useCallback(async () => {
    const reply = await fetch("/api/moderate").catch(() => null);
    const data = await reply?.json().catch(() => null);
    if (reply?.ok) setRows(data.reports); else setMessage(data?.error ?? "The reports could not be loaded.");
  }, []);
  useEffect(() => { queueMicrotask(load); }, [load]);
  async function decide(id: string, status: string) {
    const reply = await fetch("/api/moderate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) }).catch(() => null);
    if (reply?.ok) load();
  }
  if (!rows) return <p role="status">{message} <a className="underline" href="/report">Sign in</a></p>;
  if (!rows.length) return <p>Nothing is waiting.</p>;
  return (
    <ul className="grid gap-5">{rows.map((r) => (
      <li key={r.id} className="max-w-2xl rounded-xl bg-verge p-6">
        <h2 className="!text-2xl">{r.problem[0].toUpperCase() + r.problem.slice(1)}</h2>
        <p className="mt-2">{r.details}</p>
        <p className="mt-2"><a className="underline" href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=16/${r.lat}/${r.lon}`}>See the place</a></p>
        <div className="mt-4 flex gap-3"><button className="btn" onClick={() => decide(r.id, "shown")}>Show on the map</button><button className="btn btn-quiet" onClick={() => decide(r.id, "refused")}>Do not accept</button></div>
      </li>
    ))}</ul>
  );
}
