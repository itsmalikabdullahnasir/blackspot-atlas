"use client";
import { useEffect, useRef, useState } from "react";
import { STEP, Sim, inLight, kmh, marks, type Event, type Marks, type Stretch } from "@/lib/brake";
import { BrakeScene } from "./scene";
import type { BrakeSound } from "./sound";

export type Result = { done: "arrived" | "hit"; marks: Marks; events: Event[]; speed: number; light: number; left: number };
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const START = { speed: 0, metres: 0, time: 0, light: 0, dipped: false, ring: false, read: false, lane: -1, on: false, braking: false, going: false };

/** The drive itself: the road, the numbers and two big pedals. */
export function Cockpit({ stretch, number, seed, par, reaction, sound, onSound, onDone, onLeave }: {
  stretch: Stretch; number: string; seed: number; par: number; reaction: number; sound: BrakeSound | null;
  onSound: () => void; onDone: (r: Result) => void; onLeave: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef({ go: false, brake: false, steer: 0 as -1 | 0 | 1, answer: false, pause: false });
  const speaker = useRef(sound), finish = useRef(onDone);
  const [now, setNow] = useState({ ...START, metres: stretch.length, time: par });
  const [fresh, setFresh] = useState(true);

  useEffect(() => { speaker.current = sound; finish.current = onDone; }, [sound, onDone]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const scene = new BrakeScene(c, getComputedStyle(document.body).fontFamily), sim = new Sim(stretch, seed, reaction, par), still = calm(), i = input.current;
    Object.assign(i, { go: false, brake: false, steer: 0, answer: false, pause: false });
    let frame = 0, before = 0, rest = 0, clock = 0, on = false, size = "", shown = "", over = false;
    const tick = (ms: number) => {
      if (over) return;
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (ms - before) / 1000 || 0);
      before = ms;
      if (i.pause) { on = false; i.pause = false; i.go = i.brake = false; speaker.current?.hush(); }
      if (!on && i.go) { on = true; setFresh(false); }
      if (on) {
        if (i.steer) { sim.steer(i.steer); i.steer = 0; }
        if (i.answer) { sim.answer(); i.answer = false; }
        for (rest += dt; rest >= STEP; rest -= STEP) sim.step(i);
        clock += dt;
        speaker.current?.drive(sim.v / 36, sim.slowing, stretch.weather === "rain", !!sim.ringing);
      } else i.steer = 0;
      const box = `${c.clientWidth}x${c.clientHeight}`;
      if (c.clientWidth && c.clientHeight) {
        if (box !== size) { size = box; scene.resize(c.clientWidth, c.clientHeight, c.clientWidth < 700 ? 0.42 : 0.46); shown = ""; }
        scene.draw(sim, { clock, still, line: !!stretch.line, reaction });
      }
      const next = {
        speed: Math.round(kmh(sim.v)), metres: Math.max(0, Math.ceil((sim.length - sim.s) / 10) * 10), time: Math.ceil(sim.left), light: Math.round(sim.light / 5) * 5,
        dipped: sim.dipped, ring: !!sim.ringing, read: !!sim.reading, lane: sim.lane as number, on, braking: i.brake, going: i.go,
      };
      const key = Object.values(next).join("|");
      if (key !== shown) { shown = key; setNow(next); }
      if (sim.done !== "no") {
        over = true; cancelAnimationFrame(frame); speaker.current?.hush();
        finish.current({ done: sim.done, marks: marks(sim), events: sim.report(), speed: kmh(sim.v), light: inLight(sim), left: sim.left });
      }
    };
    frame = requestAnimationFrame(tick);

    const KEYS: Record<string, "go" | "brake"> = { ArrowUp: "go", KeyW: "go", ArrowDown: "brake", KeyS: "brake", Space: "brake" };
    const down = (e: KeyboardEvent) => {
      const pedal = KEYS[e.code];
      if (pedal) { e.preventDefault(); i[pedal] = true; if (pedal === "brake") i.go = false; }
      else if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); if (!e.repeat) i.steer = -1; }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); if (!e.repeat) i.steer = 1; }
      else if (e.code === "KeyP") i.answer = true;
      else if (e.code === "Escape") i.pause = true;
    };
    const up = (e: KeyboardEvent) => { const pedal = KEYS[e.code]; if (pedal) { e.preventDefault(); i[pedal] = false; } };
    const stop = () => { i.pause = true; };
    const hidden = () => { if (document.hidden) stop(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", stop); document.addEventListener("visibilitychange", hidden);
    return () => {
      over = true; cancelAnimationFrame(frame); speaker.current?.hush();
      window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", stop); document.removeEventListener("visibilitychange", hidden);
    };
  }, [stretch, seed, reaction, par]);

  const pedal = (name: "go" | "brake") => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { e.preventDefault(); input.current[name] = true; if (name === "brake") input.current.go = false; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerUp: () => { input.current[name] = false; }, onPointerCancel: () => { input.current[name] = false; }, onLostPointerCapture: () => { input.current[name] = false; },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const turn = (to: -1 | 1) => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); input.current.steer = to; }, onClick: () => { input.current.steer = to; }, onContextMenu: (e: React.MouseEvent) => e.preventDefault() });
  const late = now.time < 0;

  return (
    <div className="absolute inset-0 select-none overflow-hidden bg-[#101114] [-webkit-touch-callout:none]">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" role="img" aria-label={`A dark road from the driver's seat. ${stretch.name}.`} />
      <div className="absolute inset-x-0 top-0 h-1.5 bg-[#383c42]" aria-hidden="true"><i className="block h-full bg-paint" style={{ width: `${100 - (100 * now.metres) / stretch.length}%` }} /></div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-[#101114]/85 to-transparent px-4 pb-8 pt-5 md:px-8 md:pt-7">
        <p className="leading-none"><b className="text-[3.4rem] font-black leading-none tabular-nums md:text-[5.2rem]">{now.speed}</b><span className="ml-1.5 text-lg">km/h</span>
          <span className={`mt-1 block text-[1.05rem] font-bold md:text-xl ${now.dipped ? "text-paint" : "text-[#d5d8dc]"}`}>{stretch.weather === "fog" ? `You can see ${now.light} m` : now.dipped ? `Lamps dipped: ${now.light} m` : `Lamps reach ${now.light} m`}</span></p>
        <p className="text-right leading-tight"><b className={`block text-3xl font-black leading-none tabular-nums md:text-5xl ${late ? "text-[#ff8a80]" : ""}`}>{late ? `${-now.time} s late` : `${now.time} s`}</b>
          <span className="mt-1 block text-lg text-[#d5d8dc]">{now.metres} m to go</span></p>
      </div>
      <div className="absolute right-4 top-[6.6rem] flex gap-5 md:right-8 md:top-[8.6rem]">
        <button type="button" className="min-h-11 cursor-pointer font-semibold underline" onClick={onSound}>Sound: {sound ? "on" : "off"}</button>
        <button type="button" className="min-h-11 cursor-pointer font-semibold underline" onClick={onLeave}>Leave</button>
      </div>

      {!now.on && <div className="absolute inset-x-4 top-[10.2rem] mx-auto max-w-xl rounded-xl bg-[#1f2226]/95 px-5 py-5 md:top-[24%] md:px-7 md:py-6">
        {fresh ? <>
          <p className="font-bold text-paint">{number}</p>
          <h1 className="!text-[clamp(1.8rem,4vw,2.8rem)]">{stretch.name}</h1>
          <p className="mt-2 text-lg leading-snug">{stretch.tell} {stretch.tip}</p>
          <p className="mt-2 text-lg leading-snug">Get there in <b>{par} seconds</b>, and stop for whatever is in the road.</p>
          <p className="mt-3 hidden text-[#d5d8dc] md:block">Keys: up to go, down or space to brake, left and right to change lane.</p>
        </> : <><h2>Paused</h2><p className="mt-2 text-lg">Hold GO to drive on.</p></>}
      </div>}

      {now.ring && <button type="button" onClick={() => { input.current.answer = true; }} className="absolute left-1/2 top-[11rem] w-[min(21rem,calc(100%-2rem))] -translate-x-1/2 cursor-pointer rounded-2xl bg-chalk px-5 py-4 text-left text-ink shadow-[0_0_0_5px_#101114] md:top-[26%]">
        <b className="block text-xl leading-tight">Shop owner is calling</b><span className="mt-0.5 block leading-snug">Tap to answer. He waits 5 seconds longer.<span className="hidden md:inline"> Key: P</span></span>
      </button>}
      {now.read && <div className="pointer-events-none absolute inset-0 grid place-items-center bg-[#08090b]/[.97] pb-[24svh]">
        <div className="w-[min(19rem,80vw)] rounded-[2rem] bg-chalk p-6 text-ink shadow-[0_0_0_9px_#2a2d31]"><b className="text-lg">Shop owner</b><p className="mt-3 rounded-xl bg-verge p-4 text-lg leading-snug">Where are you? The customer is still here. I will give you 5 more seconds.</p><p className="mt-4 font-bold text-stop">Your eyes are off the road.</p></div>
      </div>}

      <div className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-2.5 p-2.5 md:grid-cols-[15rem_1fr_15rem] md:items-end md:p-6">
        <div className="order-first col-span-2 flex justify-center gap-2.5 md:order-none md:col-span-1 md:col-start-2">
          {([-1, 1] as const).map((d) => <button key={d} type="button" {...turn(d)} aria-label={d < 0 ? "Left lane" : "Right lane"} aria-pressed={now.lane === d} className="grid h-14 w-24 cursor-pointer touch-none place-items-center rounded-xl bg-[#1f2226]/80 text-chalk shadow-[inset_0_0_0_2px_#8d9299] aria-pressed:text-paint aria-pressed:shadow-[inset_0_0_0_3px_#ffc91f]">
            <svg viewBox="0 0 40 24" className={`h-7 ${d > 0 ? "-scale-x-100" : ""}`} aria-hidden="true"><path d="M36 12H6M15 3 6 12l9 9" fill="none" stroke="currentColor" strokeWidth="4" /></svg></button>)}
        </div>
        <button type="button" {...pedal("brake")} data-pedal="brake" aria-label="Brake: hold" className={`h-[17svh] min-h-28 cursor-pointer touch-none rounded-2xl text-3xl font-black text-white md:order-none md:col-start-1 md:row-start-1 md:h-28 ${now.braking ? "bg-stop" : "bg-[#7d1519]/90 shadow-[inset_0_0_0_3px_#e0686c]"}`}>Brake</button>
        <button type="button" {...pedal("go")} data-pedal="go" aria-label="Go: hold" className={`h-[17svh] min-h-28 cursor-pointer touch-none rounded-2xl text-3xl font-black text-white md:col-start-3 md:row-start-1 md:h-28 ${now.going ? "bg-[#0a8f5a]" : "bg-sign/90 shadow-[inset_0_0_0_3px_#5fb893]"}`}>{now.on ? "Go" : "Hold to go"}</button>
      </div>
    </div>
  );
}
