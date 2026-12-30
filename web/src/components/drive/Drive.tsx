"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { count, day } from "@/lib/say";
import { districtAt, layOut, stopAt, type Route, type Stop } from "@/lib/drive";
import { BASE } from "@/lib/site";
import { NightDrive } from "./scene";
import { DriveSound } from "./sound";

export type Card = Stop & { date: string; place: string; district: string; deaths: number; injuries: number; vehicles: string[]; outlet: string; title: string; url: string; slug: string | null };
export type Trip = { ref: string; name: string; from: string; to: string; km: number; missing: number; stops: Card[] };
const FAST = 78, SLOW = 34;
const people = (n: number) => count(n, "person", "people");
const what = (c: Card) => `${c.deaths ? `${people(c.deaths)} killed` : "No deaths reported"}${c.injuries ? `, ${c.injuries} hurt` : ""}`;

export function Drive({ trips }: { trips: Trip[] }) {
  const [ref, setRef] = useState(trips[0].ref);
  const trip = trips.find((t) => t.ref === ref)!;
  const [routes, setRoutes] = useState<Record<string, Route> | null>(null);
  const [failed, setFailed] = useState(false);
  const [going, setGoing] = useState(false);
  const [now, setNow] = useState({ stop: -1, km: 0, district: "", lamps: 0, end: false });
  const [sound, setSound] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), range = useRef<HTMLInputElement>(null), speaker = useRef<DriveSound | null>(null);
  const drive = useRef({ s: 0, v: 0, going: false });
  const route = routes?.[ref] ?? null;
  const way = useMemo(() => {
    if (!route) return null;
    const killed = new Map(trip.stops.map((c) => [c.id, c.deaths]));
    return layOut(route, (id) => killed.get(id) ?? 0);
  }, [route, trip]);
  const all = trip.stops.reduce((n, c) => n + c.deaths, 0);

  useEffect(() => { fetch(`${BASE}/data/drives.json`).then((r) => { if (!r.ok) throw r; return r.json(); }).then(setRoutes).catch(() => setFailed(true)); }, []);
  useEffect(() => () => { speaker.current?.close(); speaker.current = null; }, []);
  useEffect(() => { drive.current.going = going; if (!going) speaker.current?.speed(0); }, [going]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !route || !way) return;
    const scene = new NightDrive(c, route, way, ref, getComputedStyle(document.body).fontFamily);
    const d = drive.current;
    d.s = 0; d.v = 0;
    let frame = 0, before = 0, clock = 0, shown = "", drawn = -1, passed = 0, size = "";
    const tick = (ms: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (ms - before) / 1000 || 0);
      before = ms;
      // Slow down where people died, hurry on between.
      const i = stopAt(way, d.s, 150), from = way.at[i], long = i >= 0 ? 34 + trip.stops[i].deaths * 6 : 0;
      const want = d.going ? (i >= 0 && d.s < from + long ? SLOW : FAST) : 0;
      d.v += (want - d.v) * Math.min(1, dt * (want ? 1.4 : 3));
      if (d.v > 0.3) { d.s += d.v * dt; clock += dt; }
      if (d.s >= way.length - 1) { d.s = way.length - 1; if (d.going) { d.going = false; setGoing(false); } }
      const box = `${c.clientWidth}x${c.clientHeight}`;
      if (box !== size) { size = box; scene.resize(c.clientWidth, c.clientHeight); drawn = -1; }
      if (drawn !== d.s) { scene.draw(d.s, clock); drawn = d.s; }
      let lamps = 0;
      while (lamps < way.lamps.length && way.lamps[lamps].s < d.s + 4) lamps++;
      if (d.going && lamps === passed + 1) speaker.current?.lamp(passed);
      passed = lamps;
      if (d.going) speaker.current?.speed(d.v / FAST);
      const km = Math.round(way.toKm(d.s)), stop = stopAt(way, d.s), key = `${km}|${stop}|${lamps}|${d.s >= way.length - 2}`;
      if (key !== shown) { shown = key; setNow({ stop, km, district: districtAt(route, km), lamps, end: d.s >= way.length - 2 }); }
      if (range.current && document.activeElement !== range.current) range.current.value = String(km);
      else if (range.current && d.going) range.current.value = String(km);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [route, way, ref, trip]);

  const jump = (to: number) => { if (!way) return; drive.current.s = Math.max(0, Math.min(way.length - 1, to)); drive.current.v = 0; };
  const go = () => { if (now.end) jump(0); setGoing(!going); };
  const step = (by: number) => { const i = Math.min(trip.stops.length - 1, Math.max(0, now.stop + by)); jump((way?.at[i] ?? 0) - 26); };
  const pick = (next: string) => { setGoing(false); setNow({ stop: -1, km: 0, district: "", lamps: 0, end: false }); setRef(next); };
  const hear = () => { if (sound) { speaker.current?.close(); speaker.current = null; } else speaker.current = new DriveSound(); setSound(!sound); };
  const last = trip.stops[now.stop], here = last && !now.end && now.km - last.km < 24 ? last : null;

  return (
    <div className="game">
      <section className="dark relative bg-tar text-chalk" aria-label={`The ${trip.name} at night`}>
        <div className="relative h-[54svh] min-h-[360px] overflow-hidden bg-[#1a1b1f] md:h-[min(72svh,780px)]">
          <canvas ref={canvas} className="absolute inset-0 h-full w-full" role="img" aria-label={`A night road with one lamp for each person killed. ${now.lamps} passed so far.`} />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4 md:p-6">
            <p className="leading-tight"><b className="block text-3xl font-black tabular-nums md:text-5xl">{now.km} km</b><span className="text-[#d5d8dc]">{now.district || trip.from}</span></p>
            <p className="text-right leading-tight"><b className="block text-3xl font-black tabular-nums text-paint md:text-5xl">{now.lamps}</b><span className="text-[#d5d8dc]">killed so far</span></p>
          </div>
          {!going && now.km === 0 && <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101114] to-transparent px-4 pb-5 pt-24 md:px-6 md:pb-8">
            <div className="wrap !w-full"><h1 className="!text-[clamp(2.2rem,5.4vw,4.6rem)]">Drive the {ref} tonight</h1><p className="mt-3 max-w-xl text-lg">{trip.from} to {trip.to}, {trip.km.toLocaleString("en")} km. Every lamp by the road is one person killed there since January 2025.</p></div>
          </div>}
          {now.end && <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101114] to-transparent px-4 pb-5 pt-28 md:px-6 md:pb-8">
            <div className="wrap !w-full"><h2 className="!text-[clamp(2rem,4.6vw,3.8rem)]">Morning at {trip.to}</h2><p className="mt-3 max-w-xl text-lg">You passed {trip.stops.length} crashes that made the news, and lamps for {people(all)}. They are all in your mirror. Many more were never reported.</p></div>
          </div>}
          {here && <div key={here.id} className="film-in absolute bottom-6 right-6 hidden w-[390px] md:block"><Board c={here} /></div>}
        </div>
        <div className="wrap pb-6 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-paint min-w-32 !min-h-14 !text-lg max-sm:w-full" onClick={go} disabled={!way}>{failed ? "Could not load" : !way ? "Loading" : going ? "Stop" : now.end ? "Drive again" : now.km ? "Drive on" : "Drive"}</button>
            <button type="button" className="btn btn-quiet hover:!bg-white/10 max-sm:!px-3" onClick={() => step(-1)} disabled={!way || now.stop <= 0}>Last crash</button>
            <button type="button" className="btn btn-quiet hover:!bg-white/10 max-sm:!px-3" onClick={() => step(1)} disabled={!way || now.stop >= trip.stops.length - 1}>Next crash</button>
            <button type="button" className="ml-auto min-h-11 cursor-pointer font-semibold underline" onClick={hear}>Sound: {sound ? "on" : "off"}</button>
          </div>
          <div className="relative mt-4 h-14">
            <div className="absolute inset-x-[7px] bottom-0 top-0" aria-hidden="true">
              <i className="absolute inset-x-0 bottom-[7px] h-1 bg-[#565b62]" /><i className="absolute bottom-[7px] left-0 h-1 bg-paint" style={{ width: `${(100 * now.km) / trip.km}%` }} />
              {trip.stops.map((c) => <i key={c.id} className={`absolute bottom-[11px] w-1 -translate-x-1/2 rounded-t-full ${c.km <= now.km + 1 && now.km ? "bg-paint" : "bg-[#9a9fa6]"}`} style={{ left: `${(100 * c.km) / trip.km}%`, height: 5 + Math.min(38, c.deaths * 3.4) }} />)}
            </div>
            <input ref={range} type="range" min={0} max={trip.km} defaultValue={0} key={ref} onChange={(e) => { setGoing(false); if (way) jump(way.toS(Number(e.target.value))); }} aria-label="Kilometre" aria-valuetext={`${now.km} km, ${now.district}`} className="scrub absolute inset-0 h-full w-full" />
          </div>
          <div className="mt-1 flex justify-between text-[#c9ccd0]"><span>{trip.from}</span><span>{trip.to}</span></div>
          {here && <div className="mt-5 md:hidden"><Board c={here} /></div>}
        </div>
      </section>

      <section className="wrap pt-14">
        <h2>Pick a road</h2>
        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          {trips.map((t) => (
            <button key={t.ref} type="button" onClick={() => { pick(t.ref); window.scrollTo({ top: 0 }); }} aria-pressed={t.ref === ref} className="cursor-pointer rounded-xl bg-verge p-6 text-left hover:bg-[#e2dfd4] aria-pressed:bg-sign aria-pressed:text-white">
              <b className="block text-4xl font-black">{t.ref}</b><span className="mt-1 block text-lg font-bold">{t.from} to {t.to}</span>
              <span className="mt-3 block">{t.km.toLocaleString("en")} km, {count(t.stops.length, "crash", "crashes")}, {t.stops.reduce((n, c) => n + c.deaths, 0)} killed</span>
            </button>
          ))}
        </div>
      </section>

      <section className="wrap pt-16">
        <h2>Every stop on the {ref}</h2>
        <ol className="mt-6 grid gap-x-12 md:grid-cols-2">
          {trip.stops.map((c, i) => (
            <li key={c.id} className="grid grid-cols-[4.5rem_1fr] gap-4 border-t-2 border-line py-4">
              <button type="button" onClick={() => { setGoing(false); jump((way?.at[i] ?? 0) - 26); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="cursor-pointer self-start rounded-md bg-paint px-1 pb-1 pt-2 text-center font-black leading-none hover:bg-[#ffd95c]" aria-label={`Go to kilometre ${c.km}`}>{c.km}<span className="block text-sm font-bold">km</span></button>
              <div><h3>{c.place}, {day(c.date)}</h3><p className="mt-0.5">{what(c)}. <a className="underline" href={c.url}>{c.outlet}</a></p></div>
            </li>
          ))}
        </ol>
        {trip.missing > 0 && <p className="mt-5 text-soft">{count(trip.missing, "more crash", "more crashes")} on the {ref} could not be placed closely enough to put a lamp there.</p>}
      </section>
    </div>
  );
}

function Board({ c }: { c: Card }) {
  return (
    <div className="gantry px-6 py-5">
      <p className="font-bold text-paint">{day(c.date)}{c.rough ? ", near" : ""}</p>
      <h2 className="!text-[1.9rem]">{c.place}</h2>
      <p className="mt-1.5 text-xl font-bold">{what(c)}</p>
      {c.vehicles.length > 0 && <p className="text-[#cfe9dc]">{c.vehicles.join(", ")}</p>}
      <a className="mt-1 inline-flex min-h-11 items-center underline" href={c.url} target="_blank" rel="noreferrer">Read it in {c.outlet}</a>
    </div>
  );
}
