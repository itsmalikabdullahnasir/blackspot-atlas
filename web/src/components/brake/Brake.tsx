"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DIPPED, FULL, GRIP, Pilot, ROAD_REACTION, STEP, STRETCHES, Sim, closest, fair, fastest, kmh, median, nightOf, timeFor, type Marks } from "@/lib/brake";
import { Diamonds } from "@/components/play/Diamonds";
import { Cockpit, type Result } from "./Cockpit";
import { BrakeScene } from "./scene";
import { SideView } from "./SideView";
import { BrakeSound } from "./sound";
import { keep, useKept } from "./store";

const USUAL = 0.7;
type Drive = { seed: number; par: number; tries: number };
type Phase = "page" | "drive" | "black" | "card" | "end";
const today = () => new Date().toLocaleDateString("en-CA");

export function Brake() {
  const kept = useKept();
  const [phase, setPhase] = useState<Phase>("page");
  const [index, setIndex] = useState(0);
  const [drive, setDrive] = useState<Drive>({ seed: 1, par: 60, tries: 0 });
  const [result, setResult] = useState<Result | null>(null);
  const [pick, setPick] = useState(0);
  const [times, setTimes] = useState<number[]>([]);
  const [tonight, setTonight] = useState<(Marks | null)[]>([]);
  const [sound, setSound] = useState<BrakeSound | null>(null);
  const speaker = useRef<BrakeSound | null>(null), sheet = useRef<HTMLDivElement>(null);
  const stretch = STRETCHES[index], next = STRETCHES[index + 1];
  const mine = median(times) ?? kept.reaction ?? USUAL;

  useEffect(() => () => { speaker.current?.close(); speaker.current = null; }, []);
  // The page behind must not scroll while the game covers it.
  useEffect(() => {
    if (phase === "page") return;
    const old = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = old; };
  }, [phase]);
  useEffect(() => { if (phase !== "page" && phase !== "drive") sheet.current?.focus(); }, [phase]);

  const open = (i: number, tries = 0) => {
    const seed = nightOf(today()) + i * 13 + tries * 101;
    setIndex(i); setDrive({ seed, par: timeFor(STRETCHES[i], seed), tries }); setPhase("drive");
  };
  const begin = (i: number) => { setTimes([]); setTonight([]); open(i); };
  const hear = () => {
    if (speaker.current) { speaker.current.close(); speaker.current = null; } else speaker.current = new BrakeSound();
    setSound(speaker.current);
  };
  const done = useCallback((r: Result) => {
    const all = [...times, ...r.events.filter(fair).map((e) => e.reaction!)];
    setTimes(all); setResult(r); setPick(Math.max(0, closest(r.events)));
    setTonight((old) => { const list = [...old]; list[index] = Math.max(list[index] ?? 0, r.marks) as Marks; return list; });
    keep(STRETCHES[index].id, r.marks, median(all));
    setPhase(r.done === "hit" ? "black" : "card");
  }, [index, times]);
  const forward = () => (next ? open(index + 1) : setPhase("end"));
  const leave = () => setPhase("page");
  const event = result?.events[pick];

  return (
    <>
      <section className="dark relative h-[calc(100svh-7.5rem)] max-h-[860px] min-h-[540px] overflow-hidden bg-[#101114] text-chalk md:h-[calc(100svh-5rem)]" aria-label="Can you stop?">
        {phase === "page" && <Demo />}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101114] from-30% to-transparent pb-7 pt-40 md:pb-12">
          <div className="wrap">
            <h1>Can you stop?</h1>
            <p className="mt-4 max-w-xl text-xl leading-snug text-[#e4e6e8]">You drive at night. Your lamps show {DIPPED} to {FULL} m of road. Get there on time, but stop for what stands in the dark.</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <button type="button" className="btn btn-paint !min-h-14 min-w-40 !text-xl max-sm:w-full" onClick={() => begin(0)}>Start driving</button>
              {kept.reaction && <p className="text-lg">Your last reaction time: <b>{kept.reaction.toFixed(2)} s</b></p>}
            </div>
          </div>
        </div>
      </section>
      <div className="lane bg-tar" />

      <section className="wrap pt-14">
        <h2>Six short drives</h2>
        <ol className="mt-7 grid gap-x-10 md:grid-cols-2">
          {STRETCHES.map((s, i) => (
            <li key={s.id} className="border-t-2 border-line">
              <button type="button" onClick={() => begin(i)} className="grid w-full cursor-pointer grid-cols-[1fr_auto] items-center gap-4 py-4 text-left hover:bg-verge">
                <span><b className="block text-xl font-extrabold leading-tight">{i + 1}. {s.name}</b><span className="mt-1 block leading-snug text-soft">{s.tell}</span></span>
                <span className="rounded-lg bg-tar px-2.5 pb-1 pt-2"><Diamonds n={kept.marks[s.id] ?? 0} className="size-6" /></span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-5 max-w-3xl text-lg">Three signs on each drive: one for getting there, one for being on time, and one for driving so that you could stop within your light 90% of the way.</p>
      </section>

      {phase !== "page" && (
        <div className="dark fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-tar text-chalk" role="dialog" aria-modal="true" aria-label="Can you stop?">
          {phase === "drive" && <Cockpit key={`${stretch.id}-${drive.seed}`} stretch={stretch} number={`Drive ${index + 1} of ${STRETCHES.length}`} seed={drive.seed} par={drive.par} reaction={mine} sound={sound} onSound={hear} onDone={done} onLeave={leave} />}

          {phase === "black" && result && (
            <div ref={sheet} tabIndex={-1} className="grid min-h-full place-items-center bg-black px-6 text-center outline-none">
              <div>
                <p className="text-2xl font-bold">Too late. You were still going</p>
                <p className="mt-3 text-[clamp(5rem,24vw,11rem)] font-black leading-none tabular-nums">{Math.max(1, Math.round(result.speed))}</p>
                <p className="text-2xl font-bold">km/h</p>
                <button type="button" className="btn btn-paint mt-9 !min-h-14 !px-8 !text-lg" onClick={() => setPhase("card")}>See why</button>
              </div>
            </div>
          )}

          {phase === "card" && result && (
            <div ref={sheet} tabIndex={-1} className="mx-auto flex min-h-full w-[min(820px,100%-2rem)] flex-col justify-center py-6 outline-none">
              <p className="font-bold text-paint">Drive {index + 1} of {STRETCHES.length}. {stretch.name}</p>
              <h2 className="mt-1">{result.done === "hit" ? "You could not stop in time" : result.left >= 0 ? "You got there on time" : "You got there late"}</h2>
              {event && <div className="mt-3"><SideView event={event} stretch={stretch} usual={mine} /></div>}
              {result.events.length > 1 && (
                <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Pick a meeting">
                  <span className="mr-1 font-bold">You met</span>
                  {result.events.map((_, i) => <button key={i} type="button" aria-pressed={i === pick} onClick={() => setPick(i)} className="size-11 cursor-pointer rounded-lg pt-1 text-lg font-extrabold shadow-[inset_0_0_0_2px_#8d9299] aria-pressed:bg-paint aria-pressed:text-ink aria-pressed:shadow-none" aria-label={`Meeting ${i + 1}`}>{i + 1}</button>)}
                </div>
              )}
              {result.done === "arrived" && (
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t-2 border-[#565b62] pt-4">
                  <Diamonds n={result.marks} />
                  <p className="leading-snug">{result.left >= 0 ? `${Math.floor(result.left)} s early.` : `${Math.ceil(-result.left)} s late.`} You could stop within your light for <b>{Math.floor(result.light * 100)}%</b> of the way{result.light >= 0.9 ? "." : ". You need 90%."}</p>
                </div>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                {result.done === "hit" ? <>
                  <button type="button" className="btn btn-paint !min-h-14 !text-lg max-sm:w-full" onClick={() => open(index, drive.tries + 1)}>Try again</button>
                  <button type="button" className="btn btn-quiet hover:!bg-white/10 !min-h-14 max-sm:flex-1" onClick={forward}>{next ? "Next drive" : "Finish"}</button>
                </> : <>
                  <button type="button" className="btn btn-paint !min-h-14 !text-lg max-sm:w-full" onClick={forward}>{next ? `Next: ${next.name}` : "See your result"}</button>
                  <button type="button" className="btn btn-quiet hover:!bg-white/10 !min-h-14 max-sm:flex-1" onClick={() => open(index, drive.tries + 1)}>Drive it again</button>
                </>}
                <button type="button" className="btn btn-quiet hover:!bg-white/10 !min-h-14 max-sm:flex-1" onClick={leave}>Leave</button>
              </div>
            </div>
          )}

          {phase === "end" && <div ref={sheet} tabIndex={-1} className="outline-none"><End measured={median(times)} mine={mine} count={times.length} tonight={tonight} onAgain={() => begin(0)} onLeave={() => { leave(); requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("numbers")?.scrollIntoView())); }} /></div>}
        </div>
      )}
    </>
  );
}

const ROWS = [["Dry road", GRIP.dry], ["Wet road", GRIP.wet], ["Worn tyres, wet road", GRIP.worn], ["Loaded truck, dry road", GRIP.truck]] as const;

function End({ measured, mine, count, tonight, onAgain, onLeave }: { measured: number | null; mine: number; count: number; tonight: (Marks | null)[]; onAgain: () => void; onLeave: () => void }) {
  const [react, setReact] = useState(() => Math.round(mine * 100) / 100);
  const top = (grip: number, metres: number) => Math.floor(kmh(fastest(metres, grip, react)));
  const signs = tonight.reduce<number>((n, v) => n + (v ?? 0), 0);
  return (
    <div className="mx-auto w-[min(900px,100%-2rem)] py-8 md:py-12">
      <h2>{measured ? <>Your reaction time: <span className="text-paint">{measured.toFixed(2)} s</span></> : "No reaction time this time"}</h2>
      <p className="mt-3 max-w-2xl text-lg leading-snug">{measured ? `The middle of ${count} ${count === 1 ? "stop" : "stops"}. But you were waiting for something. On a real road the average driver takes about ${ROAD_REACTION} s.` : "Nothing made you brake in a hurry. Drive again to measure it."}</p>
      <h3 className="mt-7 !text-2xl">The fastest you can go and still stop within your light</h3>
      <table className="mt-3 w-full text-left tabular-nums">
        <thead><tr className="border-b-4 border-paint align-bottom leading-tight"><th className="py-2 pr-2">km/h</th><th className="py-2 pr-2">Dipped lamps, {DIPPED} m</th><th className="py-2">Full lamps, {FULL} m</th></tr></thead>
        <tbody>{ROWS.map(([name, grip]) => (
          <tr key={name} className="border-b border-[#565b62]"><th className="py-2 pr-2 font-bold leading-tight">{name}</th>{[DIPPED, FULL].map((d) => <td key={d} className="pr-2 pt-1 text-3xl font-black text-paint md:text-4xl">{top(grip, d)}</td>)}</tr>
        ))}</tbody>
      </table>
      <label className="mt-6 block"><span className="text-lg"><b>Tired? Not expecting it?</b> Slide to a reaction time of <b className="text-paint">{react.toFixed(2)} s</b></span>
        <input type="range" min={0.3} max={2.5} step={0.05} value={react} onChange={(e) => setReact(Number(e.target.value))} className="mt-1 h-11 w-full cursor-pointer accent-paint" /></label>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-quiet hover:!bg-white/10" onClick={() => setReact(Math.round(mine * 100) / 100)}>Mine</button>
        <button type="button" className="btn btn-quiet hover:!bg-white/10" onClick={() => setReact(ROAD_REACTION)}>A real road, {ROAD_REACTION} s</button>
      </div>
      <h3 className="mt-8 !text-2xl">Tonight: {signs} of {STRETCHES.length * 3} signs</h3>
      <ul className="mt-3 grid gap-x-10 sm:grid-cols-2">{STRETCHES.map((s, i) => <li key={s.id} className="flex items-center justify-between gap-3 border-t border-[#565b62] py-2"><span className="leading-tight">{s.name}</span><Diamonds n={tonight[i] ?? 0} className="size-6" /></li>)}</ul>
      <div className="mt-7 flex flex-wrap gap-3">
        <button type="button" className="btn btn-paint !min-h-14 !text-lg max-sm:w-full" onClick={onAgain}>Drive again</button>
        <button type="button" className="btn btn-quiet hover:!bg-white/10 !min-h-14 max-sm:w-full" onClick={onLeave}>Where the numbers come from</button>
      </div>
    </div>
  );
}

/** A careful driver on the road behind the title. */
function Demo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new BrakeScene(c, getComputedStyle(document.body).fontFamily);
    let seed = 3, sim = new Sim(STRETCHES[0], seed), pilot = new Pilot("steady", 0.7, seed), frame = 0, before = 0, rest = 0, clock = 0, size = "";
    // Start with something already in the light.
    const ahead = () => { while (sim.done === "no" && !sim.events.length) sim.step(pilot.drive(sim)); };
    ahead();
    const tick = (ms: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (ms - before) / 1000 || 0), box = `${c.clientWidth}x${c.clientHeight}`;
      before = ms;
      if (!c.clientWidth || !c.clientHeight) return;
      const fresh = box !== size;
      if (fresh) { size = box; scene.resize(c.clientWidth, c.clientHeight, 0.4); }
      if (still) { if (fresh) scene.draw(sim, { clock: 0, still, line: false, reaction: 0.7 }); return; }
      clock += dt;
      for (rest += dt; rest >= STEP; rest -= STEP) sim.step(pilot.drive(sim));
      if (sim.done !== "no") { seed++; sim = new Sim(STRETCHES[seed % 2 ? 0 : 1], seed); pilot = new Pilot("steady", 0.7, seed); ahead(); }
      scene.draw(sim, { clock, still, line: false, reaction: 0.7 });
    };
    const wake = () => { cancelAnimationFrame(frame); if (!document.hidden) { before = 0; frame = requestAnimationFrame(tick); } };
    wake();
    document.addEventListener("visibilitychange", wake);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return <canvas ref={canvas} className="absolute inset-0 h-full w-full" role="img" aria-label="A dark road in the light of two headlamps" />;
}
