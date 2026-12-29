"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LEVELS } from "@/lib/play/levels";
import { FIXES, cost, events, grade, misses, reason, worth, type FixId, type Plan, type Scene, type Spot } from "@/lib/play/rules";
import type { Mark } from "@/lib/play/sim";
import { save, useProgress } from "@/lib/play/store";
import { FixIcon } from "./FixIcon";
import { RoadScene } from "./scene";

export type Real = { place: string; road: string; district: string; href: string; facts: string };
type Phase = "ready" | "watch" | "plan" | "run" | "done";
type View = { project: (s: number, n: number) => [number, number] };
const near = (n: number) => `${n} near ${n === 1 ? "miss" : "misses"}`;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Blocks({ total, used }: { total: number; used: number }) {
  return (
    <span className="flex flex-wrap gap-1" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => <i key={i} className={`h-5 w-2.5 rounded-[3px] md:h-6 md:w-3.5 ${i < total - used ? "bg-paint" : "shadow-[inset_0_0_0_2px_#6d727a]"}`} />)}
    </span>
  );
}
export function Diamonds({ n, className = "size-7" }: { n: number; className?: string }) {
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`${n} of 3 signs earned`}>
      {[0, 1, 2].map((i) => <svg key={i} viewBox="0 0 40 40" className={className} aria-hidden="true"><path d="M20 3 37 20 20 37 3 20Z" fill={i < n ? "#ffc91f" : "none"} stroke={i < n ? "#ffc91f" : "#8d9299"} strokeWidth="3" strokeLinejoin="round" />{i < n && <path d="m13 20 5 5 9-10" fill="none" stroke="#1f2226" strokeWidth="4" />}</svg>)}
    </span>
  );
}

export function Game({ id, real, best }: { id: Scene; real: Real | null; best: { plan: Plan; left: number } }) {
  const index = LEVELS.findIndex((l) => l.id === id);
  const level = LEVELS[index];
  const next = LEVELS[index + 1];
  const list = useMemo(() => events(level), [level]);
  const total = list.length;

  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLElement>(null);
  const scene = useRef<RoadScene | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [view, setView] = useState<View | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [before, setBefore] = useState<Mark[]>([]);
  const [known, setKnown] = useState<string[]>([]);
  const [plan, setPlan] = useState<Plan>({});
  const [tool, setTool] = useState<FixId | null>(null);
  const [aim, setAim] = useState<string | null>(null);
  const [fast, setFast] = useState(false);
  const [paused, setPaused] = useState(false);
  const [say, setSay] = useState("");
  const [drag, setDrag] = useState<{ id: FixId; x: number; y: number } | null>(null);
  const progress = useProgress();
  const money = level.budget - cost(plan);

  // the drawing
  useEffect(() => {
    if (!canvas.current || !box.current) return;
    const made = new RoadScene(canvas.current, level, { quiet: true, still: calm() });
    scene.current = made;
    const fit = () => {
      if (!box.current) return;
      made.resize(box.current.clientWidth, box.current.clientHeight);
      setView({ project: (s, n) => made.project(s, n) });
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(box.current);
    document.fonts?.ready.then(() => made.draw());
    return () => { watcher.disconnect(); made.destroy(); scene.current = null; };
  }, [level]);

  /** On a phone the road stays at the top and the notes start right below it. */
  const toRoad = () => { if (window.innerWidth < 1024) root.current?.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" }); };

  const planning = useCallback((seen: Mark[], keep: Plan) => {
    const s = scene.current;
    if (!s) return;
    s.pause();
    s.onMark = s.onEnd = undefined;
    s.before = seen; s.solid = true;
    s.speed = 1;
    s.restart(keep, true);
    s.play();
    setPhase("plan"); setPaused(false); setMarks([]); setTool(null); setAim(null);
    if (window.innerWidth < 1024) root.current?.scrollIntoView({ block: "start" });
  }, []);

  function watch() {
    const s = scene.current;
    if (!s) return;
    s.pause();
    s.before = []; s.solid = false; s.speed = fast ? 2 : 1;
    s.onMark = (_, all) => setMarks([...all]);
    s.onEnd = () => { setBefore([...s.sim.marks]); setSay("The day is over. Now choose your fixes."); planning([...s.sim.marks], {}); };
    s.restart({});
    s.play();
    setPhase("watch"); setMarks([]); setBefore([]); setKnown([]); setPlan({}); setPaused(false);
    setSay("Watch the road. Tap a yellow mark to see what went wrong.");
    toRoad();
  }
  /** Let the rest of the day pass at once. */
  function finish() {
    const s = scene.current;
    if (!s) return;
    s.pause();
    while (!(s.sim.done && s.sim.t > 41) && s.sim.t < 100) s.sim.step();
    const all = [...s.sim.marks];
    if (phase === "watch") { setBefore(all); setSay("Now choose your fixes."); planning(all, {}); }
    else { setMarks(all); s.draw(); end(); }
  }
  function end() {
    const left = misses(level, plan, list).length;
    save(level.id, { left, total, marks: grade(total, left, best.left) });
    setPhase("done"); setPaused(false);
    setSay(`${near(total)} before. ${left} after.`);
    requestAnimationFrame(toRoad);
  }
  function run() {
    const s = scene.current;
    if (!s) return;
    s.pause();
    s.before = before; s.solid = false; s.speed = fast ? 2 : 1;
    s.onMark = (_, all) => setMarks([...all]);
    s.onEnd = end;
    s.restart(plan);
    s.play();
    setPhase("run"); setMarks([]); setTool(null); setAim(null); setPaused(false);
    setSay("The same traffic again, on your road.");
    toRoad();
  }
  function change(to: Plan) { setPlan(to); scene.current?.setPlan(to); scene.current?.setGhost(null); }

  function place(spot: Spot, fix: FixId) {
    const old = plan[spot.id];
    const left = money + (old ? FIXES[old].cost : 0);
    if (!spot.takes.includes(fix)) return setSay(`${FIXES[fix].name} does not fit at the ${spot.name}.`);
    if (FIXES[fix].cost > left) return setSay(`${FIXES[fix].name} costs ${FIXES[fix].cost}. You have ${left} left. Take something away first.`);
    change({ ...plan, [spot.id]: fix });
    setTool(null); setAim(null);
    setSay(`${FIXES[fix].name} placed: ${spot.name}. ${left - FIXES[fix].cost} of ${level.budget} blocks left.`);
  }
  function remove(spot: Spot) {
    const rest = { ...plan };
    delete rest[spot.id];
    change(rest);
    setSay(`${FIXES[plan[spot.id]].name} taken away.`);
  }
  function choose(fix: FixId) {
    if (FIXES[fix].cost > money) return setSay(`${FIXES[fix].name} costs ${FIXES[fix].cost}. You have ${money} left. Take something away first.`);
    const spot = level.spots.find((s) => s.id === aim);
    if (spot?.takes.includes(fix)) return place(spot, fix);
    setAim(null);
    setTool(tool === fix ? null : fix);
    if (tool !== fix) setSay(`${FIXES[fix].what} Now tap a place on the road.`);
  }
  function tapSpot(spot: Spot) {
    if (tool) return place(spot, tool);
    setAim(aim === spot.id ? null : spot.id);
    setSay(`You picked the ${spot.name}. Now choose what to build there.`);
  }
  function reveal(letter: string) {
    if (!known.includes(letter)) setKnown([...known, letter]);
    setSay(level.dangers.find((d) => d.id === letter)!.name + ".");
  }

  // drag a card onto the road
  const start = useRef<{ x: number; y: number; id: FixId; moved: boolean } | null>(null);
  const nearest = (x: number, y: number, fix: FixId) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || !view) return null;
    let hit: Spot | null = null, close = 95;
    for (const s of level.spots) {
      if (!s.takes.includes(fix)) continue;
      const [px, py] = view.project(s.s, s.n);
      const d = Math.hypot(px + r.left - x, py + r.top - y);
      if (d < close) { close = d; hit = s; }
    }
    return hit;
  };
  const drags = (fix: FixId) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { if (e.button || FIXES[fix].cost > money) return; start.current = { x: e.clientX, y: e.clientY, id: fix, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => {
      const d = start.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) return;
      if (!d.moved) { d.moved = true; setTool(fix); setAim(null); }
      setDrag({ id: fix, x: e.clientX, y: e.clientY });
      const spot = nearest(e.clientX, e.clientY, fix);
      scene.current?.setGhost(spot ? { id: fix, spot } : null);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = start.current;
      if (!d?.moved) return;
      const spot = nearest(e.clientX, e.clientY, fix);
      scene.current?.setGhost(null);
      setDrag(null); setTool(null);
      if (spot) place(spot, fix); else setSay("Drop it on one of the circles.");
    },
    onPointerCancel: () => { start.current = null; scene.current?.setGhost(null); setDrag(null); },
    onClick: () => { const moved = start.current?.moved; start.current = null; if (!moved) choose(fix); },
  });

  function toggle() { const s = scene.current; if (!s) return; if (paused) s.play(); else s.pause(); setPaused(!paused); }
  function quick() { setFast(!fast); if (scene.current) scene.current.speed = fast ? 1 : 2; }

  const moving = phase === "watch" || phase === "run";
  const shownMarks = phase === "plan" ? before : moving || phase === "done" ? marks : [];
  const left = phase === "done" ? misses(level, plan, list).length : 0;
  const got = grade(total, left, best.left);
  const counts = (from: Mark[]) => Object.fromEntries(level.dangers.map((d) => [d.id, from.filter((m) => m.danger === d.id).length]));
  const all = Object.fromEntries(level.dangers.map((d) => [d.id, d.count]));
  const nowCounts = counts(marks);

  const step = { ready: "Meet the road", watch: "1. Watch", plan: "2. Fix", run: "3. Run it again", done: "Result" }[phase];

  return (
    <section ref={root} className="game dark bg-tar text-chalk" onKeyDown={(e) => { if (e.key === "Escape") { setTool(null); setAim(null); scene.current?.setGhost(null); } }}>
      <div className="mx-auto grid max-w-[1720px] lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* the road */}
        <div className="sticky top-0 z-20 lg:static">
          <div ref={box} className="relative h-[54svh] min-h-[340px] scroll-mt-0 overflow-hidden bg-tar-2 lg:h-[calc(100svh-78px)] lg:min-h-[600px]">
            <canvas ref={canvas} className="absolute inset-0 h-full w-full" role="img" aria-label={`Road drawn from above. ${level.story}`} />

            {phase === "plan" && view && level.spots.map((spot) => {
              const [x, y] = view.project(spot.s, spot.n);
              const has = plan[spot.id];
              const fits = tool ? spot.takes.includes(tool) : true;
              if (!fits && !has) return null;
              const style = { left: x, top: y };
              return has ? (
                <button key={spot.id} type="button" onClick={() => (tool && tool !== has && fits ? place(spot, tool) : remove(spot))} style={style} className="absolute z-10 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center" aria-label={`Take away ${FIXES[has].name}, ${spot.name}`}>
                  <span className="grid size-8 place-items-center rounded-full bg-chalk text-ink shadow-[0_0_0_2px_#1f2226] hover:bg-paint"><svg viewBox="0 0 20 20" className="size-4" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" stroke="currentColor" strokeWidth="3.4" /></svg></span>
                </button>
              ) : (
                <button key={spot.id} type="button" onClick={() => tapSpot(spot)} style={style} aria-pressed={aim === spot.id} className={`absolute z-10 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] border-dashed border-white bg-ink/55 text-white md:size-14 hover:bg-sign ${tool ? "spot-on" : ""} aria-pressed:border-solid aria-pressed:bg-sign`} aria-label={`${tool ? `Put ${FIXES[tool].name} here` : "Choose this place"}: ${spot.name}`}>
                  <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true"><path d="M10 3v14M3 10h14" stroke="currentColor" strokeWidth="3" /></svg>
                </button>
              );
            })}
            {phase !== "run" && view && shownMarks.map((m) => {
              const [x, y] = view.project(m.s, m.n);
              return <button key={m.id} type="button" tabIndex={-1} onClick={() => reveal(m.danger)} style={{ left: x, top: y }} className="absolute size-11 -translate-x-1/2 -translate-y-1/2 rounded-full" aria-label={`Near miss ${m.danger}`} />;
            })}

            {(moving || phase === "done") && (
              <p className="pointer-events-none absolute left-3 top-3 flex items-end gap-2 rounded-lg bg-ink/85 px-3 pb-1 pt-2 md:left-5 md:top-5">
                <span className="text-4xl font-black leading-none text-paint tabular-nums md:text-5xl">{phase === "done" ? left : marks.length}</span>
                <span className="pb-1 leading-tight">{phase === "watch" ? <>near<br />{marks.length === 1 ? "miss" : "misses"}</> : <>near misses<br /><span className="text-[#c9ccd0]">{total} before</span></>}</span>
              </p>
            )}
            {moving && (
              <div className="absolute right-3 top-3 flex gap-2 md:right-5 md:top-5">
                <button type="button" onClick={toggle} className="grid size-12 place-items-center rounded-lg bg-ink/85 hover:bg-ink" aria-label={paused ? "Play" : "Pause"}>
                  <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true">{paused ? <path d="M5 3v14l12-7z" fill="currentColor" /> : <path d="M4 3h4v14H4zM12 3h4v14h-4z" fill="currentColor" />}</svg>
                </button>
                <button type="button" onClick={quick} aria-pressed={fast} className="h-12 min-w-12 rounded-lg bg-ink/85 px-3 pt-1 text-lg font-extrabold hover:bg-ink aria-pressed:bg-paint aria-pressed:text-ink" aria-label="Double speed">2×</button>
              </div>
            )}
            {phase === "ready" && (
              <div className="absolute inset-0 grid place-items-center bg-ink/45 p-4">
                <button type="button" onClick={watch} className="btn btn-paint !min-h-16 !px-7 !text-xl"><svg viewBox="0 0 20 20" className="size-6 -translate-y-px" aria-hidden="true"><path d="M4 2v16l14-8z" fill="currentColor" /></svg>Watch this road</button>
              </div>
            )}
          </div>
          <div className="lane" />
        </div>

        {/* the notebook */}
        <div className="flex min-h-[46svh] flex-col gap-3 px-5 pb-8 pt-3 lg:gap-4 lg:h-[calc(100svh-72px)] lg:min-h-[606px] lg:overflow-y-auto lg:px-6 lg:pt-6">
          <div className={`flex items-center justify-between gap-3 ${phase === "plan" ? "max-lg:hidden" : ""}`}>
            <p className="font-bold text-paint">{step}</p>
            <Link href="/play" className="inline-flex min-h-11 items-center underline">All five roads</Link>
          </div>
          <p role="status" className={say && phase !== "done" ? "min-h-[3.4em] rounded-lg lg:-mt-2 bg-tar-2 px-4 pb-2 pt-2.5 leading-snug" : "sr-only"}>{say}</p>

          {phase === "ready" && (
            <>
              <h1 className="!text-[2.4rem]">{level.title}</h1>
              <p className="text-lg text-[#d5d8dc]">{level.story}</p>
              {real && (
                <div className="gantry p-5">
                  <p className="font-black text-paint">{real.road}</p>
                  <p className="text-2xl font-extrabold leading-tight">{real.place}, {real.district}</p>
                  <p className="mt-2 text-[#dcefe5]">{real.facts}</p>
                  <Link className="mt-1 inline-flex min-h-11 items-center font-semibold underline" href={real.href}>Read what happened there</Link>
                </div>
              )}
              <p className="text-[#c9ccd0]">People died on roads like this one, so nobody is hurt in this game. A yellow mark is a near miss. The drawing is made for play, and so are {level.added}.</p>
              <button type="button" className="btn btn-paint" onClick={watch}>Watch this road</button>
            </>
          )}

          {(phase === "watch" || phase === "plan") && (
            <div>
              <h2 className={`!text-xl ${phase === "plan" ? "max-lg:sr-only" : ""}`}>What is going wrong</h2>
              <ul className={`grid gap-1.5 lg:mt-2.5 ${phase === "plan" ? "max-lg:grid-cols-3" : "mt-2"}`}>
                {level.dangers.map((d) => {
                  const n = phase === "plan" ? all[d.id] : nowCounts[d.id];
                  const open = known.includes(d.id);
                  return (
                    <li key={d.id}>
                      <button type="button" disabled={!n} onClick={() => reveal(d.id)} className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-1.5 py-1 text-left hover:bg-tar-2 disabled:opacity-45 ${phase === "plan" ? "max-lg:justify-center max-lg:bg-tar-2" : ""}`}>
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-paint pt-0.5 text-lg font-black text-ink">{d.id}</span>
                        <span className={`min-w-0 flex-1 leading-snug ${phase === "plan" ? "max-lg:sr-only" : ""} ${open ? "font-semibold" : "text-[#c9ccd0]"}`}>{open ? d.name : n ? "Tap to see what this is" : "Not seen yet"}</span>
                        <span className="text-2xl font-black tabular-nums">{n}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {phase === "watch" && <button type="button" className="btn btn-quiet hover:!bg-white/10" onClick={finish}>I have seen enough</button>}

          {phase === "plan" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <h2 className="!text-xl">Your money: {money} of {level.budget}</h2>
                <Blocks total={level.budget} used={cost(plan)} />
              </div>
              <ul className="-mt-1 grid grid-cols-2 gap-2">
                {level.fixes.map((f) => {
                  const spot = level.spots.find((s) => s.id === aim);
                  const poor = FIXES[f].cost > money;
                  const off = poor || (spot && !spot.takes.includes(f));
                  return (
                    <li key={f}>
                      <button type="button" {...drags(f)} aria-pressed={tool === f} aria-disabled={poor} title={FIXES[f].what} className={`flex min-h-[54px] w-full cursor-grab lg:min-h-[60px] touch-none select-none items-center gap-2.5 rounded-lg bg-tar-2 p-2 text-left leading-tight hover:bg-[#474c53] aria-pressed:bg-chalk aria-pressed:text-ink ${off ? "opacity-45" : ""}`}>
                        <FixIcon id={f} className="size-10" />
                        <span className="min-w-0 flex-1 pt-0.5 text-[.95rem] font-bold">{FIXES[f].name}<span className="flex gap-0.5 pt-1" aria-hidden="true">{Array.from({ length: FIXES[f].cost }, (_, i) => <i key={i} className="h-2 w-2.5 rounded-[2px] bg-paint shadow-[0_0_0_1px_rgb(0_0_0/.25)]" />)}</span><span className="sr-only">, costs {FIXES[f].cost}</span></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button type="button" className="btn btn-paint !min-h-14 !text-lg" onClick={run} disabled={!cost(plan)}>Run the same traffic</button>
            </>
          )}

          {phase === "run" && (
            <>
              <p className="text-lg text-[#d5d8dc]">White rings show where near misses were before. Yellow marks are what still happens.</p>
              <ul className="grid gap-2">
                {Object.entries(plan).map(([s, f]) => <li key={s} className="flex items-center gap-3"><FixIcon id={f} className="size-10" /><span className="pt-0.5 leading-tight"><strong>{FIXES[f].name}</strong><br /><span className="text-[#c9ccd0]">{level.spots.find((x) => x.id === s)!.name}</span></span></li>)}
              </ul>
              <button type="button" className="btn btn-quiet hover:!bg-white/10" onClick={finish}>Skip to the result</button>
            </>
          )}

          {phase === "done" && (
            <>
              <div>
                <div className="flex items-end gap-4">
                  <p className="text-7xl font-black leading-[.8] text-[#9aa0a6]">{total}</p>
                  <svg viewBox="0 0 40 24" className="mb-1 w-11" aria-hidden="true"><path d="M2 12h32M25 3l10 9-10 9" fill="none" stroke="currentColor" strokeWidth="4.5" /></svg>
                  <p className="text-7xl font-black leading-[.8] text-paint">{left}</p>
                  <p className="pb-0.5 leading-tight">near<br />misses</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className={`size-4 rounded-full ${i < left ? "bg-paint" : "bg-[#0c9560]"}`} />)}</div>
              </div>
              <div className="flex items-center gap-4">
                <Diamonds n={got} className="size-9" />
                <p className="flex-1 leading-snug">{got === 3 ? "Nobody can do better with this money." : <>The best plan for this money leaves {best.left}.{got === 0 && " Look at where the marks are, then try again."}</>}</p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {next && got > 0 ? <Link className="btn btn-paint flex-1" href={`/play/${next.id}`}>Next road</Link> : null}
                <button type="button" className={`btn flex-1 ${next && got > 0 ? "btn-quiet hover:!bg-white/10" : "btn-paint"}`} onClick={() => { planning(before, plan); setSay("Change the plan and run it again."); }}>Change my plan</button>
              </div>
              <ul className="grid gap-1.5 border-t-2 border-tar-2 pt-4">
                {level.dangers.map((d) => <li key={d.id} className="flex items-center gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-paint pt-0.5 font-black text-ink">{d.id}</span><span className="flex-1 leading-snug">{d.name}</span><span className="whitespace-nowrap text-lg font-black tabular-nums"><span className="text-[#9aa0a6]">{all[d.id]}</span> → {misses(level, plan, list).filter((e) => e.danger.id === d.id).length}</span></li>)}
              </ul>
              <ul className="grid gap-3 border-t-2 border-tar-2 pt-4">
                {Object.entries(plan).map(([s, f]) => {
                  const n = worth(level, plan, s);
                  return (
                    <li key={s} className="flex gap-3"><FixIcon id={f} className="size-11" />
                      <p className="flex-1 leading-snug"><strong>{FIXES[f].name}:</strong> {n ? <>it prevented {near(n)}.</> : reason(level, plan, s)} <a className="text-[#c9ccd0] underline" href={FIXES[f].url}>{f === "camera" ? "Cochrane review" : "iRAP"}: {FIXES[f].range[0] === FIXES[f].range[1] ? `${FIXES[f].range[0]}% or more` : `${FIXES[f].range[0]} to ${FIXES[f].range[1]}%`} fewer {f === "camera" ? "serious crashes" : "casualties"}</a></p>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap gap-x-6 border-t-2 border-tar-2 pt-2">
                {got < 3 && <button type="button" className="min-h-11 font-semibold underline" onClick={() => { setPlan(best.plan); planning(before, best.plan); setSay("This is one of the best plans. Run it, or change it."); }}>Show me the best plan</button>}
                <button type="button" className="min-h-11 font-semibold underline" onClick={watch}>Start again</button>
                {real && <Link className="inline-flex min-h-11 items-center font-semibold underline" href={real.href}>The real crashes at {real.place}</Link>}
              </div>
              {!next && <p className="text-[#c9ccd0]">That was the last road. {Object.keys(progress).length === LEVELS.length ? "You have worked on all five." : ""} <Link className="underline" href="/play">See your results</Link></p>}
            </>
          )}
        </div>
      </div>
      {drag && <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[120%]" style={{ left: drag.x, top: drag.y }}><FixIcon id={drag.id} className="size-14 shadow-[0_0_0_3px_#fff]" /></div>}
    </section>
  );
}
