"use client";
import Link from "next/link";
import { useEffect, useMemo } from "react";

const DAY = 86400000;
export const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const say = (t: number, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) => new Date(t * DAY).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
/** Days of the film per second. Two years take about 45 seconds. */
const PACE = 16;

export type Born = { t: number; title: string; slug: string };
type Props = {
  first: number; last: number; at: number | null; playing: boolean;
  /** Day and deaths of every crash that passes the filters, oldest first. */
  rows: { t: number; deaths: number }[];
  onMove: (at: number | null | ((old: number | null) => number | null)) => void; onPlay: (on: boolean) => void;
};

/** The date and the running count, laid over the empty corner of the map. */
export function FilmTitle({ at, rows, born }: { at: number; rows: Props["rows"]; born: Born[] }) {
  const past = rows.filter((r) => r.t <= at);
  const newest = born.filter((b) => b.t <= at).at(-1);
  return (
    <div className="pointer-events-none absolute left-0 right-0 top-0 z-10">
      <div className="wrap pt-2 md:pt-8">
        <p className="text-[2rem] font-black leading-none tabular-nums md:text-[3.4rem]">{say(at, { day: "numeric", month: "long" })}<br /><span className="text-paint">{say(at, { year: "numeric" })}</span></p>
        <p className="mt-3 text-lg leading-snug md:text-xl"><strong className="tabular-nums">{past.length.toLocaleString("en")}</strong> crashes in the news<br /><strong className="tabular-nums">{past.reduce((a, r) => a + r.deaths, 0).toLocaleString("en")}</strong> people killed</p>
        {newest && (
          <p key={newest.slug} className="film-in mt-4 max-w-[15rem] border-l-[6px] border-paint pl-3 leading-snug max-md:hidden">
            <Link href={`/spot/${newest.slug}`} className="pointer-events-auto font-bold underline">{newest.title}</Link><br /><span className="text-[#d5d8dc]">Second crash within 3 km, {say(newest.t, { day: "numeric", month: "long" })}</span>
          </p>
        )}
      </div>
    </div>
  );
}

export function FilmBar({ first, last, at, playing, rows, onMove, onPlay }: Props) {
  useEffect(() => {
    if (!playing) return;
    let frame = 0, old = 0, spare = 0;
    const tick = (now: number) => {
      spare += old ? Math.min(0.1, (now - old) / 1000) * PACE : 0;
      old = now;
      const whole = Math.floor(spare);
      if (whole) { spare -= whole; onMove((t) => Math.min(last, (t ?? first) + whole)); }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, first, last, onMove]);

  const months = useMemo(() => {
    const out: { key: string; from: number; to: number; n: number }[] = [];
    const d = new Date(first * DAY);
    for (let y = d.getUTCFullYear(), m = d.getUTCMonth(); ; m++) {
      const from = Math.round(Date.UTC(y, m, 1) / DAY), to = Math.round(Date.UTC(y, m + 1, 1) / DAY);
      if (from > last) break;
      out.push({ key: `${from}`, from, to, n: rows.filter((r) => r.t >= from && r.t < to).length });
    }
    return out;
  }, [first, last, rows]);
  const top = Math.max(1, ...months.map((m) => m.n));
  const now = at ?? last;
  const atEnd = at !== null && at >= last;
  const start = () => {
    if (playing) return onPlay(false);
    if (at === null || atEnd) onMove(first);
    onPlay(true);
  };
  return (
    <div className="wrap flex items-end gap-4 pt-4">
      <button type="button" onClick={start} className="grid size-14 shrink-0 place-items-center rounded-full bg-paint text-ink hover:bg-[#ffd95c] md:size-16" aria-label={playing ? "Pause the film" : atEnd ? "Play the two years again" : "Play the two years as a film"}>
        <svg viewBox="0 0 20 20" className="size-7" aria-hidden="true"><path d={playing ? "M4 3h4v14H4zM12 3h4v14h-4z" : "M5 2.5v15l12.5-7.5z"} fill="currentColor" /></svg>
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex min-h-6 items-baseline justify-between gap-3 text-[#d5d8dc]">
          <span>{at === null ? "Crashes each month. Press play to see them happen." : `${say(now)}`}</span>
          {at !== null && <button type="button" onClick={() => { onPlay(false); onMove(null); }} className="-my-3 min-h-11 whitespace-nowrap font-semibold text-chalk underline">Show all</button>}
        </div>
        <div className="relative mt-1.5 h-14">
          <div className="absolute inset-0 flex items-end gap-[2px] md:gap-1" aria-hidden="true">
            {months.map((m) => {
              const share = Math.max(0, Math.min(1, (now - m.from + 1) / (m.to - m.from)));
              return <i key={m.key} className="min-w-0 flex-1 rounded-t-[3px]" style={{ height: `${Math.max(4, (m.n / top) * 100)}%`, background: `linear-gradient(90deg, #ffc91f ${share * 100}%, #565b62 ${share * 100}%)` }} />;
            })}
          </div>
          <input type="range" min={first} max={last} value={now} onChange={(e) => { onPlay(false); onMove(Number(e.target.value)); }} aria-label="Day" aria-valuetext={say(now)} className="scrub absolute inset-0 h-full w-full" />
        </div>
        <div className="mt-1 flex justify-between text-sm text-[#c9ccd0]"><span>{say(first, { month: "short", year: "numeric" })}</span><span>{say(last, { month: "short", year: "numeric" })}</span></div>
      </div>
    </div>
  );
}
