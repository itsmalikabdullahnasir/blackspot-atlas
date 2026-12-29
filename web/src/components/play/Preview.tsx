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
  const flip = useRef<() => void>(() => {});
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const level = LEVELS.find((l) => l.id === id)!;
    const scene = new RoadScene(c, level, { still, cover: true });
    scene.showLetters = false;
    let on = false;
    scene.onMark = (_, all) => setCount(all.length);
    flip.current = () => { on = !on; setFixed(on); setCount(0); scene.before = on ? [...scene.sim.marks] : []; scene.restart(on ? plan : {}); if (still) { while (scene.sim.t < 30) scene.sim.step(); setCount(scene.sim.marks.length); scene.draw(); } };
    scene.onEnd = () => flip.current();
    if (still) { while (scene.sim.t < 30) scene.sim.step(); requestAnimationFrame(() => setCount(scene.sim.marks.length)); }
    const size = new ResizeObserver(() => scene.resize(c.clientWidth, c.clientHeight));
    size.observe(c);
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting && !still) scene.play(); else scene.pause(); });
    seen.observe(c);
    return () => { size.disconnect(); seen.disconnect(); scene.destroy(); };
  }, [id, plan]);
  return (
    <div className="relative h-full w-full">
      <canvas ref={canvas} className="h-full w-full" role="img" aria-label="Moving drawing of a road at a school gate, seen from above. Yellow marks show near misses." />
      <div className="absolute bottom-3 left-0 right-0">
        <div className="wrap flex items-center justify-between gap-3">
          <p className="rounded-lg bg-ink/85 px-4 pb-1.5 pt-2.5 font-bold leading-none"><span className="text-2xl font-black text-paint tabular-nums">{count}</span> near {count === 1 ? "miss" : "misses"}{fixed ? " with fixes" : " today"}</p>
          <button type="button" onClick={() => flip.current()} className="min-h-11 rounded-lg bg-ink/85 px-4 pt-1 font-bold hover:bg-ink">{fixed ? "Show it as it is" : "Show it with fixes"}</button>
        </div>
      </div>
    </div>
  );
}
