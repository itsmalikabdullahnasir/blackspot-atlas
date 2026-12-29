"use client";
import { useEffect, useRef, useState } from "react";
import { LEVELS } from "@/lib/play/levels";
import type { Plan, Scene } from "@/lib/play/rules";
import { RoadScene } from "./scene";

/** One still picture of a road, drawn by the game itself. */
export function Still({ id, at = 9 }: { id: Scene; at?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const level = LEVELS.find((l) => l.id === id)!;
    const scene = new RoadScene(c, level, { still: true });
    scene.showLetters = false;
    while (scene.sim.t < at) scene.sim.step();
    const watcher = new ResizeObserver(() => scene.resize(c.clientWidth, c.clientHeight));
    watcher.observe(c);
    return () => { watcher.disconnect(); scene.destroy(); };
  }, [id, at]);
  return <canvas ref={canvas} className="h-full w-full" aria-hidden="true" />;
}

/** A live band of road: first as it is, then the same traffic with fixes, over and over. */
export function LiveRoad({ id, plan }: { id: Scene; plan: Plan }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fixed, setFixed] = useState(false);
  const [count, setCount] = useState(0);
  const [going, setGoing] = useState(false);
  const flip = useRef<() => void>(() => {});
  const toggle = useRef<() => void>(() => {});
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const level = LEVELS.find((l) => l.id === id)!;
    const scene = new RoadScene(c, level, { still, cover: true });
    scene.showLetters = false;
    let on = false;
    scene.onMark = (_, all) => setCount(all.length);
    flip.current = () => { on = !on; setFixed(on); setCount(0); scene.before = on ? [...scene.sim.marks] : []; scene.restart(on ? plan : {}); if (!scene.running) { while (scene.sim.t < 30) scene.sim.step(); setCount(scene.sim.marks.length); scene.draw(); } };
    let wanted = !still;
    let visible = false;
    const apply = () => { if (wanted && visible) scene.play(); else scene.pause(); setGoing(wanted); };
    toggle.current = () => { wanted = !wanted; apply(); };
    scene.onEnd = () => flip.current();
    if (still) { while (scene.sim.t < 30) scene.sim.step(); requestAnimationFrame(() => setCount(scene.sim.marks.length)); }
    const size = new ResizeObserver(() => scene.resize(c.clientWidth, c.clientHeight));
    size.observe(c);
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; apply(); });
    seen.observe(c);
    return () => { size.disconnect(); seen.disconnect(); scene.destroy(); };
  }, [id, plan]);
  return (
    <div className="relative h-full w-full">
      <canvas ref={canvas} className="h-full w-full" role="img" aria-label="Moving drawing of a road at a school gate, seen from above. Yellow marks show near misses." />
      <div className="absolute bottom-3 left-0 right-0">
        <div className="wrap flex items-center justify-between gap-3">
          <p className="rounded-lg bg-ink/85 px-4 pb-1.5 pt-2.5 font-bold leading-none"><span className="text-2xl font-black text-paint tabular-nums">{count}</span> near {count === 1 ? "miss" : "misses"}<span className="max-sm:hidden">{fixed ? " with fixes" : " as it is"}</span></p>
          <span className="flex gap-2"><button type="button" onClick={() => toggle.current()} className="grid size-11 place-items-center rounded-lg bg-ink/85 hover:bg-ink" aria-label={going ? "Pause the traffic" : "Play the traffic"}><svg viewBox="0 0 20 20" className="size-5" aria-hidden="true"><path d={going ? "M4 3h4v14H4zM12 3h4v14h-4z" : "M5 3v14l12-7z"} fill="currentColor" /></svg></button>
          <button type="button" onClick={() => flip.current()} className="min-h-11 rounded-lg bg-ink/85 px-4 pt-1 font-bold hover:bg-ink"><span className="max-sm:hidden">Show it </span><span className="max-sm:capitalize">{fixed ? "as it is" : "with fixes"}</span></button></span>
        </div>
      </div>
    </div>
  );
}
