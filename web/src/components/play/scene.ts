import { FIXES, random, type FixId, type Level, type Plan, type Spot } from "@/lib/play/rules";
import { Sim, STEP, type Mark } from "@/lib/play/sim";
import { person, vehicle } from "./sprites";

type G = CanvasRenderingContext2D;
const PAINT = "#ffc91f";
const LEN = 90; // metres of road that must fit on a wide screen
const LEN_TALL = 78;
const WIDE = 47;
const FAR = 96;

type Look = { ground: string; speck: string; verge: string; tar: string; line: string };
const LOOK: Record<Level["id"], Look> = {
  school: { ground: "#cdb98c", speck: "#b8a273", verge: "#d8c8a0", tar: "#44484e", line: "#f2f0e9" },
  bazaar: { ground: "#c4ad84", speck: "#ab936a", verge: "#b7a27c", tar: "#3f4349", line: "#e9e6dc" },
  bend: { ground: "#6d7358", speck: "#5b624a", verge: "#8a8468", tar: "#33383e", line: "#dcdcd4" },
  uturn: { ground: "#b9b2a2", speck: "#a69f8f", verge: "#c9c3b4", tar: "#43474d", line: "#f2f0e9" },
  fog: { ground: "#5d6b4a", speck: "#4c5a3b", verge: "#7d7a5e", tar: "#3b3f46", line: "#f2f0e9" },
};

/** Draws one road and its traffic, and runs the clock. No React in here. */
export class RoadScene {
  sim: Sim;
  /** Near misses of the first watch, kept on the road as chalk rings. */
  before: Mark[] = [];
  /** Letters while planning, plain rings while the fixed road runs. */
  solid = false;
  speed = 1;
  showLetters = true;
  onMark?: (m: Mark, all: Mark[]) => void;
  onEnd?: () => void;
  private canvas: HTMLCanvasElement;
  private g: G;
  private ground = document.createElement("canvas");
  private dark = document.createElement("canvas");
  private sprites = new Map<string, HTMLCanvasElement>();
  private bend: { x: number; y: number; a: number }[] | null = null;
  private w = 1; private h = 1; private dpr = 1; private k = 8;
  private tall = false;
  private raf = 0;
  private last = 0;
  private left = 0;
  private seen = 0;
  private clock = 0;
  private ended = false;
  private still: boolean;
  /** Fill a wide band and cut off the sides, for the strip on the home page. */
  private cover: boolean;
  private ghost: { id: FixId; spot: Spot } | null = null;
  readonly level: Level;
  private plan: Plan;
  running = false;
  private font = "Overpass";

  constructor(canvas: HTMLCanvasElement, level: Level, options: { plan?: Plan; quiet?: boolean; still?: boolean; cover?: boolean } = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d")!;
    this.level = level;
    this.plan = options.plan ?? {};
    this.still = !!options.still;
    this.cover = !!options.cover;
    this.font = getComputedStyle(document.body).fontFamily.split(",")[0] || "Overpass";
    if (level.id === "bend") this.bend = this.curve();
    this.sim = new Sim(level, this.plan, options.quiet);
  }

  /** Start again with the same traffic. */
  restart(plan: Plan, quiet = false) {
    this.plan = plan;
    this.sim = new Sim(this.level, plan, quiet);
    this.seen = 0;
    this.ended = false;
    this.paintGround();
    this.draw();
  }
  /** Change the fixes while the traffic keeps moving. */
  setPlan(plan: Plan) {
    this.plan = plan;
    this.sim.setPlan(plan);
    this.paintGround();
    if (!this.running) this.draw();
  }
  setGhost(ghost: { id: FixId; spot: Spot } | null) { this.ghost = ghost; if (!this.running) this.draw(); }

  resize(w: number, h: number) {
    if (w < 2 || h < 2) return;
    this.w = w; this.h = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.tall = !this.cover && h > w * 1.02;
    const along = this.tall ? h : w;
    const across = this.tall ? w : h;
    this.k = Math.min(along / (this.tall ? LEN_TALL : LEN), across / WIDE);
    if (this.cover) this.k = Math.max(7, along / 144);
    for (const c of [this.canvas, this.ground]) { c.width = Math.round(w * this.dpr); c.height = Math.round(h * this.dpr); }
    this.dark.width = Math.round(w / 2); this.dark.height = Math.round(h / 2);
    this.sprites.clear();
    this.paintGround();
    this.draw();
  }
  play() {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }
  pause() { this.running = false; cancelAnimationFrame(this.raf); }
  destroy() { this.pause(); this.onMark = this.onEnd = undefined; }

  /** Road position to a place on the canvas, in CSS pixels. */
  project(s: number, n: number): [number, number] {
    const p = this.at(s, n);
    return this.tall ? [this.w / 2 - p.y * this.k, this.h / 2 + p.x * this.k] : [this.w / 2 + p.x * this.k, this.h / 2 + p.y * this.k];
  }

  private tick = (now: number) => {
    if (!this.running) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : STEP;
    this.last = now;
    this.clock += dt;
    this.left += dt * this.speed;
    while (this.left >= STEP) { this.left -= STEP; this.sim.step(); }
    while (this.seen < this.sim.marks.length) this.onMark?.(this.sim.marks[this.seen++], this.sim.marks);
    this.draw();
    if (!this.ended && this.sim.runs.length && this.sim.t > 41 && this.sim.done) { this.ended = true; this.onEnd?.(); }
    if (this.running) this.raf = requestAnimationFrame(this.tick);
  };

  // ---- geometry

  private curve() {
    const out: { x: number; y: number; a: number }[] = [];
    let x = 0, y = 0;
    const turn = (s: number) => 0.56 * Math.sin((Math.max(-1, Math.min(1, s / 26)) * Math.PI) / 2);
    const half = FAR * 2;
    for (let i = 0; i <= half; i++) { out[half + i] = { x, y: y - 5, a: turn(i / 2) }; x += Math.cos(turn(i / 2)) / 2; y += Math.sin(turn(i / 2)) / 2; }
    x = 0; y = 0;
    for (let i = 0; i <= half; i++) { out[half - i] = { x, y: y - 5, a: turn(-i / 2) }; x -= Math.cos(turn(-i / 2)) / 2; y -= Math.sin(turn(-i / 2)) / 2; }
    return out;
  }
  private at(s: number, n: number) {
    if (!this.bend) return { x: s, y: n, a: 0 };
    const i = Math.max(0, Math.min(this.bend.length - 1.001, (s + FAR) * 2));
    const f = i % 1;
    const p = this.bend[Math.floor(i)], q = this.bend[Math.floor(i) + 1];
    const a = p.a + (q.a - p.a) * f;
    return { x: p.x + (q.x - p.x) * f - Math.sin(a) * n, y: p.y + (q.y - p.y) * f + Math.cos(a) * n, a };
  }
  /** Set the canvas so that one unit is one metre of road. */
  private world(g: G, scale = this.dpr) {
    const k = this.k * scale, w = (this.w / 2) * scale, h = (this.h / 2) * scale;
    if (this.tall) g.setTransform(0, k, -k, 0, w, h); else g.setTransform(k, 0, 0, k, w, h);
  }
  private trace(g: G, n: number, s1 = -FAR, s2 = FAR, move = true) {
    const step = this.bend ? 1.5 : Math.abs(s2 - s1);
    const dir = Math.sign(s2 - s1) || 1;
    for (let s = s1, first = true; ; s += dir * step) {
      if ((s - s2) * dir > 0) s = s2;
      const p = this.at(s, n);
      if (first && move) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      first = false;
      if (s === s2) break;
    }
  }
  private strip(g: G, n1: number, n2: number, fill: string | CanvasPattern, s1 = -FAR, s2 = FAR) {
    g.beginPath(); this.trace(g, n1, s1, s2); this.trace(g, n2, s2, s1, false); g.closePath(); g.fillStyle = fill; g.fill();
  }
  private stroke(g: G, n: number, width: number, colour: string, dash: number[] = [], s1 = -FAR, s2 = FAR) {
    g.beginPath(); this.trace(g, n, s1, s2); g.setLineDash(dash); g.lineWidth = width; g.strokeStyle = colour; g.lineCap = "butt"; g.stroke(); g.setLineDash([]);
  }
  private put(g: G, s: number, n: number, draw: () => void, turn = 0) {
    const p = this.at(s, n);
    g.save(); g.translate(p.x, p.y); g.rotate(p.a + turn); draw(); g.restore();
  }

  // ---- the still part of the picture

  private paintGround() {
    if (this.w < 2) return;
    const g = this.ground.getContext("2d")!;
    const { level } = this;
    const look = LOOK[level.id];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = look.ground;
    g.fillRect(0, 0, this.ground.width, this.ground.height);
    this.world(g);
    const rnd = random(level.seed);
    g.fillStyle = look.speck;
    for (let i = 0; i < 900; i++) { const r = 0.08 + rnd() * 0.28; g.globalAlpha = 0.25 + rnd() * 0.4; g.beginPath(); g.ellipse((rnd() - 0.5) * 150, (rnd() - 0.5) * 100, r * 1.6, r, rnd() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    this.under(g, rnd);
    const { half, median } = level;
    const shoulder = this.has("shoulder");
    this.strip(g, -half - (shoulder ? 3.2 : 1.7), half + (shoulder ? 3.2 : 1.7), look.verge);
    if (shoulder) { this.strip(g, -half - 2.6, -half, "#5a5f66"); this.strip(g, half, half + 2.6, "#5a5f66"); }
    if (this.has("bikelane")) this.bikeLanes(g);
    this.strip(g, -half, half, look.tar);
    // wear: darker wheel paths and a few patches
    g.globalAlpha = 0.16;
    for (const l of level.lanes) for (const o of [-0.85, 0.85]) this.stroke(g, l.n + o, 0.55, "#15171a");
    g.globalAlpha = 0.3;
    for (let i = 0; i < 9; i++) { const s = (rnd() - 0.5) * 110, n = (rnd() - 0.5) * half * 1.6, l = 2 + rnd() * 5; this.strip(g, n, n + 0.8 + rnd() * 1.2, i % 2 ? "#2b2e33" : "#565b62", s, s + l); }
    g.globalAlpha = 1;
    this.marking(g, look);
    if (median) this.medianStrip(g);
    if (level.id === "bend") this.wet(g);
    this.scenery(g, rnd);
    for (const spot of level.spots) { const id = this.plan[spot.id]; if (id) this.fix(g, id, spot); }
  }
  private has(id: FixId) { return Object.values(this.plan).includes(id); }

  private marking(g: G, look: Look) {
    const { level } = this;
    const { half, median } = level;
    const crisp = this.has("lines");
    const faint = crisp ? 1 : level.id === "fog" || level.id === "bend" ? 0.4 : 0.75;
    g.globalAlpha = faint;
    this.stroke(g, -half + 0.35, crisp ? 0.32 : 0.18, look.line);
    this.stroke(g, half - 0.35, crisp ? 0.32 : 0.18, look.line);
    if (median) { this.stroke(g, -median - 0.4, 0.18, PAINT); this.stroke(g, median + 0.4, 0.18, PAINT); }
    else if (level.lanes.length > 2) { this.stroke(g, -0.22, 0.17, PAINT); this.stroke(g, 0.22, 0.17, PAINT); }
    else this.stroke(g, 0, crisp ? 0.3 : 0.2, look.line, level.id === "bend" ? [] : [3, 4]);
    const inner = level.lanes.filter((l) => l.dir > 0).map((l) => Math.abs(l.n)).sort((a, b) => a - b);
    if (inner.length > 1) { const mid = (inner[0] + inner[1]) / 2; this.stroke(g, -mid, 0.2, look.line, [3, 4.5]); this.stroke(g, mid, 0.2, look.line, [3, 4.5]); }
    g.globalAlpha = 1;
    if (crisp) for (let s = -72; s < 72; s += 4.5) for (const n of [-half + 0.35, half - 0.35, ...(median ? [] : [0])]) this.put(g, s, n, () => { g.fillStyle = "#fff"; g.fillRect(-0.3, -0.28, 0.6, 0.56); g.fillStyle = n ? "#ff8a1f" : PAINT; g.fillRect(-0.16, -0.16, 0.32, 0.32); });
  }
  private medianStrip(g: G) {
    const { median: m, gap, id } = this.level;
    const parts = gap && !(this.plan.g1 === "median") ? [[-FAR, -gap / 2 - 0.5], [gap / 2 + 0.5, FAR]] : [[-FAR, FAR]];
    for (const [a, b] of parts) {
      this.strip(g, -m, m, "#d9d5c8", a, b);
      this.strip(g, -m + 0.3, m - 0.3, id === "fog" ? "#4f5c3c" : "#8d8a6c", a, b);
      if (id === "fog") this.stroke(g, 0, 0.35, "#9aa0a6", [], a, b);
      else for (let s = Math.ceil(a / 7) * 7; s < b; s += 7) if (Math.abs(s) < 75) this.bush(g, s, 0, 0.75, "#5d7a3f");
    }
    if (gap && this.plan.g1 !== "median") for (const s of [-gap / 2 - 0.5, gap / 2 + 0.5]) this.put(g, s, 0, () => { for (let i = -2; i < 2; i++) { g.fillStyle = i % 2 ? "#1f2226" : PAINT; g.fillRect(-0.3, i * 0.5, 0.6, 0.5); } });
  }
  private wet(g: G) {
    const rnd = random(5);
    for (let i = 0; i < 26; i++) {
      const s = -30 + rnd() * 66, n = -4.4 + rnd() * 8;
      this.put(g, s, n, () => { const r = 1 + rnd() * 2.6; const m = g.createRadialGradient(0, 0, 0, 0, 0, r); m.addColorStop(0, "rgba(176,200,214,.34)"); m.addColorStop(0.7, "rgba(150,178,196,.16)"); m.addColorStop(1, "rgba(150,178,196,0)"); g.fillStyle = m; g.scale(1.7, 0.6); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); });
    }
  }
  private bikeLanes(g: G) {
    const { half } = this.level;
    for (const side of [-1, 1]) {
      this.strip(g, side * half, side * (half + 2.7), "#0b7a4d");
      this.stroke(g, side * (half + 0.15), 0.34, "#fff", [1.6, 0.9]);
      this.stroke(g, side * (half + 2.55), 0.16, "#fff");
      for (let s = -60; s <= 60; s += 20) this.put(g, s, side * (half + 1.45), () => { g.strokeStyle = "#fff"; g.lineWidth = 0.2; g.beginPath(); g.arc(-0.8, 0.2, 0.42, 0, 7); g.moveTo(1.22, 0.2); g.arc(0.8, 0.2, 0.42, 0, 7); g.moveTo(-0.8, 0.2); g.lineTo(-0.1, -0.35); g.lineTo(0.55, -0.35); g.lineTo(0.8, 0.2); g.stroke(); }, side > 0 ? Math.PI : 0);
    }
  }

  private bush(g: G, s: number, n: number, r: number, colour: string) {
    this.put(g, s, n, () => {
      g.fillStyle = "rgba(20,24,20,.25)"; g.beginPath(); g.arc(r * 0.25, r * 0.35, r, 0, 7); g.fill();
      g.fillStyle = colour; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(Math.cos(i * 1.05) * r * 0.42, Math.sin(i * 1.05) * r * 0.42, r * 0.62, 0, 7); g.fill(); }
      g.fillStyle = "rgba(255,255,220,.16)"; g.beginPath(); g.arc(-r * 0.3, -r * 0.35, r * 0.45, 0, 7); g.fill();
    });
  }
  private roof(g: G, x: number, y: number, w: number, h: number, colour: string, rnd: () => number) {
    g.fillStyle = "rgba(20,20,20,.24)"; g.fillRect(x + 0.7, y + 0.9, w, h);
    g.fillStyle = "#7c7364"; g.fillRect(x, y, w, h);
    g.fillStyle = colour; g.fillRect(x + 0.35, y + 0.35, w - 0.7, h - 0.7);
    g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 0.35, y + 0.35, w - 0.7, 0.4);
    if (w > 5 && h > 5) {
      const tx = x + 1.4 + rnd() * (w - 5), ty = y + 1.3 + rnd() * (h - 4.6);
      g.fillStyle = "rgba(0,0,0,.2)"; g.beginPath(); g.arc(tx + 0.3, ty + 0.35, 0.95, 0, 7); g.fill();
      g.fillStyle = rnd() > 0.5 ? "#2f6fae" : "#25282c"; g.beginPath(); g.arc(tx, ty, 0.9, 0, 7); g.fill();
      g.fillStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.arc(tx - 0.2, ty - 0.2, 0.35, 0, 7); g.fill();
      if (rnd() > 0.45) for (let i = 0; i < 3; i++) { g.fillStyle = "#26425f"; g.fillRect(x + w - 4.4 + i * 1.2, y + h - 2.6, 1.05, 1.6); }
    }
  }
  private parked(g: G, type: Parameters<typeof vehicle>[1], x: number, y: number, a: number, paint: number) {
    g.save(); g.translate(x, y); g.rotate(a); g.save(); g.translate(0.2, 0.3); g.fillStyle = "rgba(0,0,0,.22)"; g.beginPath(); g.roundRect(-1.7, -0.9, 3.4, 1.8, 0.4); g.fill(); g.restore(); vehicle(g, type, paint); g.restore();
  }

  /** What lies under the road: river, canal, fields. */
  private under(g: G, rnd: () => number) {
    const id = this.level.id;
    if (id === "bend") {
      // inside of the bend: rock. outside: the slope and the river
      for (let i = 0; i < 9; i++) this.strip(g, 7 + i * 3.2, 80, ["#7c7a5f", "#747158", "#857f63", "#6b6950", "#7a7358", "#66634b", "#736d53", "#605d47", "#6d674e"][i]);
      for (let i = 0; i < 70; i++) { const s = (rnd() - 0.5) * 120, n = 9 + rnd() * 34; this.put(g, s, n, () => { g.fillStyle = rnd() > 0.5 ? "#958e70" : "#565340"; g.beginPath(); g.moveTo(-1.4 * rnd() - 0.5, 0.5); g.lineTo(0, -1.2 * rnd() - 0.4); g.lineTo(1.6 * rnd() + 0.4, 0.4); g.fill(); }); }
      this.strip(g, -6, -80, "#5d5744");
      this.strip(g, -8.5, -80, "#4c4838");
      this.strip(g, -11, -80, "#3f3d31");
      for (let i = 0; i < 80; i++) { const s = (rnd() - 0.5) * 130; this.stroke(g, -7 - rnd() * 6, 0.18, "rgba(20,18,12,.45)", [], s, s + 1.5 + rnd() * 3); }
      this.strip(g, -14.5, -80, "#6f9a9d");
      this.strip(g, -16, -80, "#5b8c94");
      for (let i = 0; i < 36; i++) { const s = (rnd() - 0.5) * 140; this.stroke(g, -15.2 - rnd() * 18, 0.22, "rgba(232,244,242,.55)", [2.5, 3, 5, 4], s, s + 8 + rnd() * 16); }
      for (let i = 0; i < 20; i++) this.put(g, (rnd() - 0.5) * 120, -14.6 - rnd() * 3, () => { g.fillStyle = "#8b8874"; g.beginPath(); g.ellipse(0, 0, 0.6 + rnd(), 0.5 + rnd() * 0.5, rnd(), 0, 7); g.fill(); });
      return;
    }
    if (id === "fog") {
      for (let i = 0; i < 7; i++) { g.fillStyle = ["#66744f", "#56643f", "#707a50", "#4d5b3b"][i % 4]; g.fillRect(-72 + i * 22, 17, 21, 40); g.strokeStyle = "rgba(30,36,22,.35)"; g.lineWidth = 0.25; for (let r = 0; r < 12; r++) { g.beginPath(); g.moveTo(-72 + i * 22, 19 + r * 2.4); g.lineTo(-51 + i * 22, 19 + r * 2.4); g.stroke(); } }
      this.strip(g, -15.6, -30, "#8d8264"); // canal bank, then the dry bed
      this.strip(g, -17.4, -28, "#6c6048"); this.strip(g, -18.8, -26.6, "#54492f"); this.strip(g, -20.4, -25, "#453b27");
      for (let i = 0; i < 60; i++) { const s = (rnd() - 0.5) * 130; this.stroke(g, -18 - rnd() * 8, 0.14, "rgba(20,14,6,.5)", [], s, s + 1 + rnd() * 3); }
    }
  }

  private scenery(g: G, rnd: () => number) {
    const id = this.level.id;
    const { half } = this.level;
    if (id === "school") {
      // the school, on the side that is up on a wide screen
      this.strip(g, -half - 1.7, -half - 4.6, "#c0a878");
      g.fillStyle = "#e2d5ad"; g.fillRect(-32, -30, 48, 19);
      g.strokeStyle = "#f2ead0"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-9.5, -11); g.lineTo(-32, -11); g.lineTo(-32, -40); g.moveTo(-2.5, -11); g.lineTo(16, -11); g.lineTo(16, -40); g.stroke();
      g.fillStyle = "#0f7a4a"; g.fillRect(-10.4, -11.8, 1.1, 1.5); g.fillRect(-2.7, -11.8, 1.1, 1.5);
      this.roof(g, -31, -29, 20, 7.5, "#efe2b4", rnd); this.roof(g, 3, -29, 12, 13, "#efe2b4", rnd);
      g.strokeStyle = "#0f7a4a"; g.lineWidth = 0.35; g.strokeRect(-30.4, -28.4, 18.8, 6.3);
      g.fillStyle = "#c4161c"; g.globalAlpha = 0.18; g.fillRect(-9, -21, 10, 8); g.globalAlpha = 1; g.strokeStyle = "#fff"; g.lineWidth = 0.18; g.strokeRect(-9, -21, 10, 8); g.beginPath(); g.moveTo(-4, -21); g.lineTo(-4, -13); g.stroke();
      g.fillStyle = "#6a6f76"; g.fillRect(-13.2, -20.6, 0.25, 0.25); g.fillStyle = "#01683f"; g.fillRect(-13, -20.6, 2.6, 1.6); g.fillStyle = "#fff"; g.fillRect(-13, -20.6, 0.6, 1.6);
      for (const [x, y, r] of [[-28, -14.5, 1.7], [-20, -15, 1.4], [13, -13.4, 1.4], [-36, -14, 2], [38, -17, 2.2], [43, -13, 1.6]]) this.bush(g, x, y, r, "#5f7d3c");
      this.roof(g, 20, -29, 13, 11, "#c9b7a0", rnd); this.roof(g, 35, -30, 14, 9, "#b9a58d", rnd); this.roof(g, -52, -28, 15, 12, "#bfae95", rnd);
      for (const [x, p] of [[16.2, 1], [19.6, 3], [28, 0], [31.4, 4]]) this.parked(g, "rickshaw", x, -half - 1.9, 0, p);
      // the far side: shops and vans waiting
      this.strip(g, half + 1.7, half + 4.4, "#c0a878");
      for (let x = -50; x < 50; x += 12.5) this.roof(g, x, 14.5 + rnd() * 1.4, 11, 10 + rnd() * 4, ["#c7a27f", "#d2c3a2", "#a9b0a7", "#cbb58d"][Math.floor(rnd() * 4)], rnd);
      for (let i = 0; i < 6; i++) this.awning(g, -44 + i * 16, 12.6, 5.6, 2, i);
      for (const [x, p] of [[-26, 5], [-19, 9], [12, 4]]) this.parked(g, "van", x, half + 2.3, Math.PI, p);
      for (const [x, y, r] of [[-34, 12.6, 1.5], [28, 12.4, 1.8], [44, 12.8, 1.5]]) this.bush(g, x, y, r, "#6c8a45");
      return;
    }
    if (id === "bazaar") {
      for (const side of [-1, 1]) {
        this.strip(g, side * (half + 1.7), side * (half + 5), "#ab9468");
        for (let i = 0; i < 9; i++) { const x = -56 + i * 12.6; this.roof(g, x, side > 0 ? 18.6 : -31, 11.8, 12.4, ["#b98f6d", "#cdbb95", "#9fa8a4", "#c2a97d", "#b77f63"][(i + (side > 0 ? 2 : 0)) % 5], rnd); }
        for (let i = 0; i < 19; i++) { const x = -56 + i * 6.1; if (side > 0 && x > 12 && x < 30) continue; this.awning(g, x, side > 0 ? 16.6 : -18.4, 5.4, 2.4, i + (side > 0 ? 3 : 0)); }
        for (let i = 0; i < 10; i++) { const x = -48 + i * 10.4 + rnd() * 3; if (side > 0 && x > 8 && x < 33) continue; this.cart(g, x, side * (half + 4.4), i); }
      }
      this.shelter(g, 20, half + 4.6);
      for (const [x, y, p] of [[-34, -13.6, 1], [-31.6, -13.7, 2], [30, -13.5, 5], [-22, 13.6, 7]]) this.parked(g, "bike", x, y, Math.PI / 2.3, p);
      this.parked(g, "rickshaw", 38, 13.4, Math.PI, 4); this.parked(g, "rickshaw", 5, -13.3, 0, 1);
      return;
    }
    if (id === "bend") {
      for (let i = 0; i < 46; i++) { const s = (rnd() - 0.5) * 120, n = 11 + rnd() * 26; this.pine(g, s, n, 1.1 + rnd() * 1.1); }
      for (let i = 0; i < 12; i++) this.pine(g, (rnd() - 0.5) * 120, -9.5 - rnd() * 3.2, 0.8 + rnd() * 0.6);
      this.stroke(g, 7.3, 0.9, "#a39b7c"); this.stroke(g, 7.3, 0.2, "#6d674e", [1.1, 0.5]);
      // the broken edge
      for (let i = 0; i < 9; i++) this.put(g, 25 + i * 1.7, -half + 0.1, () => { g.fillStyle = "#5d5744"; g.beginPath(); g.ellipse(0, 0, 1, 0.55 + rnd() * 0.5, 0, 0, 7); g.fill(); });
      return;
    }
    if (id === "uturn") {
      for (const side of [-1, 1]) {
        this.strip(g, side * (half + 1.7), side * (half + 4.6), "#cfc8b8");
        g.strokeStyle = "rgba(120,112,96,.35)"; g.lineWidth = 0.08; for (let x = -70; x < 70; x += 1.6) { g.beginPath(); g.moveTo(x, side * (half + 1.7)); g.lineTo(x, side * (half + 4.6)); g.stroke(); }
        for (let i = 0; i < 7; i++) this.roof(g, -60 + i * 18 + (side > 0 ? 5 : 0), side > 0 ? 18 : -34, 16.4, 16, ["#c9c0ad", "#b7b9b4", "#c7ad94", "#d6cfbf", "#a9a79c"][(i + (side > 0 ? 1 : 0)) % 5], rnd);
        for (let i = 0; i < 10; i++) { const x = -58 + i * 13 + (side > 0 ? 4 : 0); if (Math.abs(x - 31) > 7) this.palm(g, x, side * (half + 4)); }
      }
      this.shelter(g, 34, half + 4); this.shelter(g, 28, -half - 4);
      // a filling station
      g.fillStyle = "#a9a69a"; g.fillRect(-32, half + 4.6, 22, 12); g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(-26.4, half + 7.2, 12, 6.6); g.fillStyle = "#0f7a4a"; g.fillRect(-27, half + 6.4, 12, 6.6); g.fillStyle = "#fff"; g.fillRect(-26.3, half + 7.1, 10.6, 5.2); g.fillStyle = PAINT; g.fillRect(-26.3, half + 9.2, 10.6, 1);
      this.parked(g, "tanker", -21, half + 15, 0, 2);
      return;
    }
    // fog: trees along the fields, a small bridge over the canal
    for (let i = 0; i < 15; i++) this.bush(g, -68 + i * 9.6 + rnd() * 3, 19.5 + rnd() * 2, 1.7 + rnd() * 0.7, "#44562f");
    for (let i = 0; i < 9; i++) this.bush(g, -66 + i * 15 + rnd() * 4, -31 - rnd() * 3, 2 + rnd(), "#3f5130");
    g.fillStyle = "#9c968a"; g.fillRect(27, -31, 5, 15); g.fillStyle = "#c9c3b4"; g.fillRect(27, -31, 0.6, 15); g.fillRect(31.4, -31, 0.6, 15);
  }
  private awning(g: G, x: number, y: number, w: number, h: number, i: number) {
    g.fillStyle = "rgba(20,16,10,.28)"; g.fillRect(x + 0.4, y + 0.6, w, h);
    const [a, b] = [["#c4161c", "#f4efe2"], ["#0f7a4a", "#f4efe2"], ["#1f5fa8", "#ffc91f"], ["#e07b1a", "#f4efe2"], ["#7a2a6b", "#f3c4d2"]][i % 5];
    const n = 7;
    for (let k = 0; k < n; k++) { g.fillStyle = k % 2 ? a : b; g.fillRect(x + (k * w) / n, y, w / n + 0.03, h); }
    g.fillStyle = "rgba(0,0,0,.14)"; g.fillRect(x, y, w, 0.35);
  }
  private cart(g: G, x: number, y: number, i: number) {
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x - 1.2, y - 0.6, 3, 1.9);
    g.fillStyle = "#8a5a33"; g.fillRect(x - 1.5, y - 0.9, 3, 1.8);
    const c = [["#f08a1d", "#ffb347"], ["#c4161c", "#e2574c"], ["#7fae3a", "#b6d36a"], ["#f2c521", "#ffe27a"]][i % 4];
    for (let k = 0; k < 14; k++) { g.fillStyle = c[k % 2]; g.beginPath(); g.arc(x - 1.15 + (k % 7) * 0.38, y - 0.38 + Math.floor(k / 7) * 0.72, 0.27, 0, 7); g.fill(); }
  }
  private shelter(g: G, x: number, y: number) {
    g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(x - 3.6, y - 0.7, 8, 2.5);
    g.fillStyle = "#1f5fa8"; g.fillRect(x - 4, y - 1.2, 8, 2.4); g.fillStyle = "#fff"; g.fillRect(x - 3.7, y - 0.9, 7.4, 0.35);
    g.fillStyle = "#17467c"; for (let k = -3; k <= 3; k++) g.fillRect(x + k * 1.1, y - 0.4, 0.12, 1.5);
  }
  private pine(g: G, s: number, n: number, r: number) {
    this.put(g, s, n, () => {
      g.fillStyle = "rgba(10,14,8,.35)"; g.beginPath(); g.arc(r * 0.35, r * 0.5, r, 0, 7); g.fill();
      for (let k = 0; k < 3; k++) { g.fillStyle = ["#2f4a2c", "#3d5c37", "#517148"][k]; g.beginPath(); for (let i = 0; i <= 14; i++) { const q = r * (1 - k * 0.3) * (i % 2 ? 0.72 : 1); const a = (i / 14) * Math.PI * 2 + k; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); }
    });
  }
  private palm(g: G, x: number, y: number) {
    g.strokeStyle = "rgba(0,0,0,.2)"; g.lineWidth = 0.4; for (let i = 0; i < 8; i++) { const a = i * 0.785 + x; g.beginPath(); g.moveTo(x + 0.5, y + 0.6); g.lineTo(x + 0.5 + Math.cos(a) * 1.7, y + 0.6 + Math.sin(a) * 1.7); g.stroke(); }
    g.lineWidth = 0.46; for (let i = 0; i < 8; i++) { const a = i * 0.785 + x; g.strokeStyle = i % 2 ? "#4f7a3b" : "#699a4a"; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2, x + Math.cos(a + 0.3) * 1.9, y + Math.sin(a + 0.3) * 1.9); g.stroke(); }
  }

  // ---- the fixes

  private fix(g: G, id: FixId, spot: Spot) {
    const { half, median } = this.level;
    const { s, n } = spot;
    const side = Math.sign(n) || -1;
    const reach = FIXES[id].reach;
    const across = (from: number, to: number, draw: (n: number, i: number) => void, step: number) => { for (let q = from, i = 0; q < to - 0.01; q += step, i++) draw(q, i); };
    if (id === "raised") {
      this.strip(g, -half, half, "#8e3b30", s - 3.6, s + 3.6);
      this.strip(g, -half, half, "#a8473a", s - 2.6, s + 2.6);
      across(-half + 0.5, half - 0.6, (q) => this.strip(g, q, q + 0.7, "#fbfaf6", s - 2.1, s + 2.1), 1.4);
      for (const e of [-1, 1]) across(-half + 0.5, half - 1, (q) => this.put(g, s + e * 3.1, q, () => { g.fillStyle = "#fbfaf6"; g.beginPath(); g.moveTo(-e * 0.45, 0); g.lineTo(e * 0.45, 0.45); g.lineTo(-e * 0.45, 0.9); g.fill(); }), 1.4);
      this.studs(g, s);
    } else if (id === "island") {
      across(-half + 0.5, half - 0.6, (q) => { if (Math.abs(q + 0.35) > 1.2 + (median ? 0.4 : 0)) this.strip(g, q, q + 0.7, "#fbfaf6", s - 2.1, s + 2.1); }, 1.4);
      const w = Math.max(1.15, median);
      for (const e of [-1, 1]) this.put(g, s + e * 4.2, 0, () => { g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.roundRect(-1.9, -w + 0.2, 4.2, w * 2, w); g.fill(); g.fillStyle = "#ece8dc"; g.beginPath(); g.roundRect(-2.1, -w, 4.2, w * 2, w); g.fill(); g.fillStyle = "#c4161c"; g.beginPath(); g.roundRect(-1.7, -w + 0.4, 3.4, w * 2 - 0.8, w - 0.4); g.fill(); g.fillStyle = PAINT; g.beginPath(); g.arc(e * 1, 0, 0.5, 0, 7); g.fill(); g.fillStyle = "#1f2226"; g.beginPath(); g.arc(e * 1, 0, 0.2, 0, 7); g.fill(); });
      this.studs(g, s);
    } else if (id === "humps") {
      for (const e of [-3, 3]) { this.strip(g, -half + 0.3, half - 0.3, "rgba(0,0,0,.35)", s + e - 0.7, s + e + 0.95); across(-half + 0.3, half - 0.4, (q, i) => this.strip(g, q, Math.min(half - 0.3, q + 1), i % 2 ? "#1f2226" : PAINT, s + e - 0.8, s + e + 0.8), 1); }
    } else if (id === "skid") {
      this.strip(g, -half + 0.45, half - 0.45, "rgba(150,62,44,.85)", s - reach, s + reach);
      const rnd = random(9); g.fillStyle = "rgba(230,190,160,.5)"; for (let i = 0; i < 420; i++) { const p = this.at(s + (rnd() - 0.5) * 2 * reach, (rnd() - 0.5) * 2 * (half - 0.6)); g.fillRect(p.x, p.y, 0.16, 0.16); }
      this.stroke(g, 0, 0.22, "#f2f0e9", [], s - reach, s + reach);
    } else if (id === "zone") {
      for (const l of this.level.lanes) { const at = s - l.dir * 4; this.strip(g, l.n - 2.1, l.n + 2.1, "rgba(255,201,31,.9)", at - 3, at + 3); this.put(g, at, l.n, () => { g.fillStyle = "#1f2226"; g.font = "900 2px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.rotate(l.dir > 0 ? Math.PI / 2 : -Math.PI / 2); g.scale(0.62, 1.5); g.fillText("SLOW", 0, 0.1); }); }
      this.sign(g, s, n, "triangle"); this.sign(g, s + 18, -n, "triangle");
      this.put(g, -6, -half - 0.9, () => { person(g, 7, 0, false); g.fillStyle = "#e8f04a"; g.fillRect(-0.4, -0.55, 0.75, 1.1); g.fillStyle = "#c4161c"; g.beginPath(); g.arc(0.5, 1.1, 0.55, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillRect(0.15, 1, 0.7, 0.2); }, Math.PI / 2);
    } else if (id === "fence") {
      const q = side * (half + 1.2);
      const breaks = this.level.spots.filter((x) => this.plan[x.id] === "raised" || this.plan[x.id] === "island").map((x) => x.s);
      for (let x = s - reach; x < s + reach; x += 2) { if (breaks.some((b) => Math.abs(b - x - 1) < 3.4)) continue; this.stroke(g, q + 0.35, 0.3, "rgba(0,0,0,.25)", [], x, x + 2); this.stroke(g, q, 0.32, "#f4f2ea", [], x, x + 2); this.put(g, x, q, () => { g.fillStyle = "#0b7a4d"; g.fillRect(-0.22, -0.36, 0.44, 0.72); }); this.put(g, x + 1, q, () => { g.fillStyle = "#0b7a4d"; g.fillRect(-0.12, -0.26, 0.24, 0.52); }); }
    } else if (id === "barrier") {
      const q = side * (half + 0.85);
      this.stroke(g, q + 0.4, 0.6, "rgba(0,0,0,.35)", [], s - reach, s + reach);
      for (let x = s - reach; x <= s + reach; x += 2) this.put(g, x, q + side * 0.3, () => { g.fillStyle = "#4d535a"; g.fillRect(-0.2, -0.3, 0.4, 0.6); });
      this.stroke(g, q, 0.62, "#c7ccd1", [], s - reach, s + reach); this.stroke(g, q, 0.18, "#fff", [], s - reach, s + reach);
      for (let x = s - reach + 1; x <= s + reach; x += 4) this.put(g, x, q, () => { g.fillStyle = x % 8 ? "#c4161c" : PAINT; g.fillRect(-0.3, -0.3, 0.6, 0.6); });
    } else if (id === "median") {
      const a = this.level.gap ? -this.level.gap / 2 - 1 : -FAR, b = this.level.gap ? this.level.gap / 2 + 1 : FAR;
      if (!median) { this.stroke(g, 0.25, 1, "rgba(0,0,0,.3)"); this.stroke(g, 0, 0.95, "#ece8dc"); this.stroke(g, 0, 0.95, "#1f2226", [1.6, 1.6]); this.stroke(g, 0, 0.35, PAINT); }
      else { this.strip(g, -median, median, "#ece8dc", a, b); this.stroke(g, 0, median * 1.4, "#c7ccd1", [], a, b); for (let x = a + 1; x < b; x += 2) this.put(g, x, 0, () => { g.fillStyle = "#c4161c"; g.fillRect(-0.4, -median, 0.8, median * 2); }); }
    } else if (id === "rumble") {
      const rows = this.level.id === "bend" && spot.n === 0 ? [0] : [-half + 0.95, half - 0.95];
      for (const q of rows) this.stroke(g, q, 0.85, "#f2f0e9", [0.28, 0.42]);
    } else if (id === "lines") {
      for (const e of this.level.id === "uturn" ? [] : [-1, 1]) for (let x = -66; x <= 66; x += 9) this.put(g, x, e * (half + 1.1), () => { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(-0.05, 0.05, 0.5, 0.7); g.fillStyle = "#fff"; g.fillRect(-0.25, -0.25, 0.5, 0.5); g.fillStyle = "#c4161c"; g.fillRect(-0.25, -0.05, 0.5, 0.2); });
    } else if (id === "bay") {
      const far = half + 5.4;
      g.beginPath();
      [[s - 15, half], [s - 8, far], [s + 8, far], [s + 15, half]].forEach(([x, q], i) => { const p = this.at(x, side * q); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
      g.closePath(); g.fillStyle = "#54595f"; g.fill(); g.strokeStyle = "#ece8dc"; g.lineWidth = 0.35; g.stroke();
      this.stroke(g, side * half, 0.3, PAINT, [1.2, 1], s - 14, s + 14);
      this.put(g, s, side * (half + 2.9), () => { g.fillStyle = PAINT; g.font = "900 2.6px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BUS", 0, 0.15); }, side > 0 ? 0 : 0);
    } else if (id === "pocket") {
      const e = this.level.gap / 2;
      for (const d of [-1, 1]) {
        const a = d > 0 ? -e - 17 : e + 17, b = d > 0 ? -e : e;
        g.beginPath();
        const top = -d * median, low = d * 0.6;
        [[a, top], [a + d * 7, low], [b, low], [b, top]].forEach(([x, q], i) => (i ? g.lineTo(x, q) : g.moveTo(x, q)));
        g.closePath(); g.fillStyle = "#565b62"; g.fill();
        g.strokeStyle = "#fff"; g.lineWidth = 0.18; g.setLineDash([1, 0.7]); g.beginPath(); g.moveTo(a + d * 5, top - d * 0.35); g.lineTo(b, top - d * 0.35); g.stroke(); g.setLineDash([]);
        g.strokeStyle = "#fff"; g.lineWidth = 0.28; const x = b - d * 7; g.beginPath(); g.moveTo(x - d * 2, -d * 0.2); g.lineTo(x, -d * 0.2); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, -d * 0.7); g.lineTo(x + d * 1.1, -d * 0.2); g.lineTo(x, d * 0.3); g.fill();
      }
      this.sign(g, -e - 1.4, 0, "round"); this.sign(g, e + 1.4, 0, "round");
    } else if (id === "camera") {
      const m = this.at(s, side * (half + 1.6));
      for (const d of [-1, 1]) { const p1 = this.at(s + d * 17, side * half), p2 = this.at(s + d * 13, -side * half * (this.level.lanes.length > 2 ? 0.1 : 1)); g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.closePath(); g.fillStyle = "rgba(255,226,120,.2)"; g.fill(); }
      this.put(g, s, side * (half + 1.6), () => { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(-0.9, -0.5, 2.4, 1.7); g.fillStyle = PAINT; g.beginPath(); g.roundRect(-1.2, -0.8, 2.4, 1.6, 0.25); g.fill(); for (const d of [-1, 1]) { g.fillStyle = "#1f2226"; g.beginPath(); g.arc(d * 0.6, 0, 0.42, 0, 7); g.fill(); g.fillStyle = "#7fb6d6"; g.beginPath(); g.arc(d * 0.6, 0, 0.18, 0, 7); g.fill(); } });
      this.sign(g, s - 15, side * (half + 1.6), "round");
    } else if (id === "lights") {
      for (const x of this.lamps(spot)) this.put(g, x, side * (half + 1.4), () => { g.strokeStyle = "rgba(0,0,0,.3)"; g.lineWidth = 0.3; g.beginPath(); g.moveTo(0.4, 0.5); g.lineTo(0.4, -side * 3 + 0.5); g.stroke(); g.strokeStyle = "#d3d7da"; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -side * 3); g.stroke(); g.fillStyle = "#6a7077"; g.beginPath(); g.arc(0, 0, 0.45, 0, 7); g.fill(); g.fillStyle = "#fff3c4"; g.beginPath(); g.ellipse(0, -side * 3, 0.45, 0.8, 0, 0, 7); g.fill(); });
    } else if (id === "shoulder") {
      for (const e of [-1, 1]) this.stroke(g, e * (half + 2.45), 0.16, "#f2f0e9");
    }
  }
  private lamps(spot: Spot) { return [-18, -6, 6, 18].map((d) => spot.s + d); }
  private studs(g: G, s: number) { const { half } = this.level; for (const e of [-1, 1]) for (const d of [-3.2, 3.2]) this.put(g, s + d, e * (half + 0.9), () => { g.fillStyle = "#1f2226"; g.beginPath(); g.arc(0, 0, 0.5, 0, 7); g.fill(); g.fillStyle = PAINT; g.beginPath(); g.arc(0, 0, 0.36, 0, 7); g.fill(); }); }
  private sign(g: G, s: number, n: number, shape: "triangle" | "round") {
    this.put(g, s, n, () => {
      g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.arc(0.3, 0.4, 1, 0, 7); g.fill();
      if (shape === "round") { g.fillStyle = "#c4161c"; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 0.68, 0, 7); g.fill(); g.fillStyle = "#1f2226"; g.fillRect(-0.35, -0.12, 0.7, 0.24); }
      else { g.fillStyle = "#c4161c"; g.beginPath(); g.moveTo(0, -1.25); g.lineTo(1.2, 0.85); g.lineTo(-1.2, 0.85); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -0.7); g.lineTo(0.72, 0.55); g.lineTo(-0.72, 0.55); g.fill(); g.fillStyle = "#1f2226"; g.fillRect(-0.1, -0.25, 0.2, 0.6); }
    });
  }

  // ---- the moving part

  private sprite(key: string, w: number, h: number, draw: (g: G) => void) {
    let c = this.sprites.get(key);
    if (!c) {
      const k = this.k * this.dpr;
      c = document.createElement("canvas");
      c.width = Math.ceil(w * k) + 4; c.height = Math.ceil(h * k) + 4;
      const g = c.getContext("2d")!;
      g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
      draw(g);
      this.sprites.set(key, c);
    }
    return c;
  }
  private stamp(g: G, c: HTMLCanvasElement) { const k = this.k * this.dpr; g.drawImage(c, -c.width / k / 2, -c.height / k / 2, c.width / k, c.height / k); }

  draw() {
    const { g, sim, level } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.ground, 0, 0);
    this.world(g);
    // tyre marks
    g.fillStyle = "rgba(12,13,15,.32)";
    for (const m of sim.skids) this.put(g, m.s, m.n, () => { g.rotate(m.ang); g.fillRect(-0.18, -m.wid * 0.38, 0.4, 0.3); g.fillRect(-0.18, m.wid * 0.38 - 0.3, 0.4, 0.3); });
    // a soft glow where near misses pile up
    for (const m of sim.marks) this.glow(g, m, sim.t);
    if (this.ghost) { g.globalAlpha = 0.55; this.fix(g, this.ghost.id, this.ghost.spot); g.globalAlpha = 1; }
    this.strollers(g);
    for (const p of sim.people) {
      const lane = p.state === "cross" || p.state === "wait";
      const face = p.state === "walk" && Math.abs(p.to - p.s) > 2 ? (p.to > p.s ? 0 : Math.PI) : -p.side * (Math.PI / 2);
      const swing = p.moving ? Math.sin((p.s + p.n + sim.t * (p.hurry ? 14 : 9)) * 1) : 0;
      g.globalAlpha = p.state === "leave" ? Math.max(0, 1 - Math.max(0, p.gone - 2) / 2) : 1;
      this.put(g, p.s, p.n, () => person(g, p.look, swing, p.child), face);
      g.globalAlpha = 1;
      void lane;
    }
    for (const v of sim.cars) {
      const key = `${v.type}${v.paint % 60}`;
      const c = this.sprite(key, v.len + 0.6, v.wid + 0.6, (q) => vehicle(q, v.type, v.paint % 60));
      const p = this.at(v.s, v.n);
      g.save(); g.translate(p.x + 0.3, p.y + 0.45); g.rotate(p.a + v.ang); g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.roundRect(-v.len / 2, -v.wid / 2, v.len, v.wid, 0.5); g.fill(); g.restore();
      g.save(); g.translate(p.x, p.y); g.rotate(p.a + v.ang); this.stamp(g, c);
      if (v.a < -1.6 || (v.v < 0.4 && v.a < 0.5)) { const hot = v.a < -4; for (const e of [-1, 1]) { if (v.type === "bike" && e > 0) break; const y = v.type === "bike" ? 0 : e * (v.wid / 2 - 0.35); if (hot) { g.fillStyle = "rgba(255,60,40,.35)"; g.beginPath(); g.arc(-v.len / 2, y, 1, 0, 7); g.fill(); } g.fillStyle = "#ff2e22"; g.fillRect(-v.len / 2 - 0.1, y - 0.28, 0.32, 0.56); } }
      g.restore();
    }
    if (level.id === "bend") this.rain(g);
    if (level.night) this.night(g);
    this.marks(g);
  }

  private glow(g: G, m: Mark, now: number) {
    const p = this.at(m.s, m.n);
    const r = 5.2;
    const c = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    c.addColorStop(0, "rgba(255,120,20,.3)"); c.addColorStop(1, "rgba(255,120,20,0)");
    g.fillStyle = c; g.globalAlpha = Math.min(1, (now - m.t) * 2 + 0.2); g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); g.globalAlpha = 1;
  }

  private strollers(g: G) {
    const id = this.level.id;
    if (id === "bend" || id === "fog") return;
    const { half } = this.level;
    const count = id === "bazaar" ? 26 : id === "school" ? 12 : 14;
    const t = this.sim.t + 30;
    for (let i = 0; i < count; i++) {
      const dir = i % 2 ? 1 : -1;
      const pace = 0.7 + ((i * 37) % 10) / 14;
      const s = ((((i * 23.7 + dir * t * pace) % 130) + 130) % 130) - 65;
      const n = (i % 4 < 2 ? 1 : -1) * (half + 2.9 + ((i * 13) % 7) * (id === "bazaar" ? 0.55 : 0.2));
      this.put(g, s, n, () => person(g, i * 5 + 1, Math.sin(t * 7 * pace + i), id === "school" && i % 3 === 0), dir > 0 ? 0 : Math.PI);
    }
    if (id === "school") for (let i = 0; i < 8; i++) { const a = t * (0.5 + i * 0.05) + i * 2; this.put(g, -4 + Math.cos(a) * (2 + (i % 3)), -17 + Math.sin(a * 1.3) * 2.6, () => person(g, i * 3 + 1, Math.sin(t * 9 + i), true), a + 1.6); }
  }

  private rain(g: G) {
    if (this.still) return;
    g.strokeStyle = "rgba(214,228,236,.3)"; g.lineWidth = 0.07;
    g.beginPath();
    for (let i = 0; i < 120; i++) { const x = ((i * 47.3 + this.clock * 9) % 130) - 65, y = ((i * 31.7 + this.clock * 46) % 64) - 32; g.moveTo(x, y); g.lineTo(x + 0.35, y + 1.7); }
    g.stroke();
  }

  private night(g: G) {
    const d = this.dark.getContext("2d")!;
    const { half } = this.level;
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, this.dark.width, this.dark.height);
    d.fillStyle = "rgba(9,14,27,.74)"; d.fillRect(0, 0, this.dark.width, this.dark.height);
    this.world(d, 0.5);
    // fog that drifts over everything
    d.globalCompositeOperation = "source-over";
    for (let i = 0; i < 22; i++) {
      const x = ((((i * 37 + this.clock * (0.8 + (i % 4) * 0.35)) % 150) + 150) % 150) - 75, y = ((i * 23) % 56) - 28, r = 12 + ((i * 7) % 10);
      const c = d.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, "rgba(176,190,204,.2)"); c.addColorStop(1, "rgba(176,190,204,0)");
      d.fillStyle = c; d.beginPath(); d.arc(x, y, r, 0, 7); d.fill();
    }
    d.globalCompositeOperation = "destination-out";
    const hole = (x: number, y: number, r: number, a: number) => { const c = d.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(0,0,0,${a})`); c.addColorStop(1, "rgba(0,0,0,0)"); d.fillStyle = c; d.beginPath(); d.arc(x, y, r, 0, 7); d.fill(); };
    const lamps = this.level.spots.flatMap((s) => (this.plan[s.id] === "lights" ? this.lamps(s).map((x) => [x, Math.sign(s.n) * (half - 3)]) : []));
    for (const [x, y] of lamps) hole(x, y, 13, 0.85);
    const cones: [number, number, number, number][] = [];
    for (const v of this.sim.cars) {
      const p = this.at(v.s, v.n);
      hole(p.x, p.y, v.len * 0.75, 0.5);
      cones.push([p.x, p.y, p.a + v.ang, v.len]);
    }
    const cone = (q: G, [x, y, a, l]: [number, number, number, number], near: string, far: string) => { q.save(); q.translate(x, y); q.rotate(a); q.translate(l / 2, 0); const c = q.createRadialGradient(0, 0, 0, 0, 0, 15); c.addColorStop(0, near); c.addColorStop(1, far); q.fillStyle = c; q.beginPath(); q.moveTo(0, -0.7); q.lineTo(15, -3.6); q.lineTo(15, 3.6); q.lineTo(0, 0.7); q.fill(); q.restore(); };
    for (const c of cones) cone(d, c, "rgba(0,0,0,.85)", "rgba(0,0,0,0)");
    d.globalCompositeOperation = "source-over";
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(this.dark, 0, 0, this.canvas.width, this.canvas.height); g.restore();
    this.world(g);
    g.globalCompositeOperation = "lighter";
    for (const c of cones) cone(g, c, "rgba(255,232,170,.3)", "rgba(255,232,170,0)");
    for (const [x, y] of lamps) { const c = g.createRadialGradient(x, y, 0, x, y, 12); c.addColorStop(0, "rgba(255,206,120,.3)"); c.addColorStop(1, "rgba(255,206,120,0)"); g.fillStyle = c; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
    for (const v of this.sim.cars) { const p = this.at(v.s, v.n); g.save(); g.translate(p.x, p.y); g.rotate(p.a + v.ang); const slow = v.len > 8 && !(v.a < -1.6); g.fillStyle = `rgba(255,48,32,${slow ? 0.25 : v.a < -1.6 ? 0.95 : 0.55})`; for (const e of [-1, 1]) g.fillRect(-v.len / 2 - 0.15, e * (v.wid / 2 - 0.35) - 0.25, 0.4, 0.5); g.restore(); }
    g.globalCompositeOperation = "source-over";
    if (this.has("lines")) for (let s = -72; s < 72; s += 4.5) for (const n of [-half + 0.35, half - 0.35]) { g.fillStyle = "rgba(255,190,90,.95)"; g.fillRect(s - 0.25, n - 0.2, 0.5, 0.4); }
  }

  /** Near misses, drawn like the paint marks a surveyor sprays on the road. */
  private marks(g: G) {
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const size = Math.max(11, this.k * 1.5);
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const m of this.before) {
      const [x, y] = this.project(m.s, m.n);
      if (this.solid) this.badge(g, x, y, size, m.danger);
      else { g.beginPath(); g.arc(x, y, size, 0, 7); g.setLineDash([4, 4]); g.lineWidth = 2; g.strokeStyle = "rgba(255,255,255,.75)"; g.stroke(); g.setLineDash([]); }
    }
    for (const h of this.sim.held) {
      const age = this.sim.t - h.t; if (age > 2.5) continue;
      const [x, y] = this.project(h.s, h.n);
      g.globalAlpha = Math.min(1, 2.5 - age); g.fillStyle = "#00673f"; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x - 1, y + 4); g.lineTo(x + 6, y - 4); g.stroke(); g.globalAlpha = 1;
    }
    for (const m of this.sim.marks) {
      const age = this.sim.t - m.t;
      const [x, y] = this.project(m.s, m.n);
      if (age < 1.1 && !this.still) { g.beginPath(); g.arc(x, y, size + age * 34, 0, 7); g.lineWidth = 4 * (1.1 - age); g.strokeStyle = `rgba(255,201,31,${1 - age / 1.1})`; g.stroke(); }
      const late = age - 0.65; // first let the eye see what happened, then put the mark on top
      if (late < 0 && !this.still) { g.beginPath(); g.arc(x, y, size * 1.5, 0, 7); g.lineWidth = 3; g.strokeStyle = PAINT; g.stroke(); continue; }
      const pop = this.still ? 1 : late < 0.25 ? 0.4 + late * 2.9 : late < 0.4 ? 1.12 - (late - 0.25) * 0.8 : 1;
      this.badge(g, x, y, size * pop, m.danger);
    }
  }
  private badge(g: G, x: number, y: number, r: number, letter: string) {
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = PAINT; g.fill(); g.lineWidth = 2.5; g.strokeStyle = "#1f2226"; g.stroke();
    if (!this.showLetters) return;
    g.fillStyle = "#1f2226"; g.font = `900 ${Math.round(r * 1.15)}px ${this.font}, system-ui, sans-serif`; g.fillText(letter, x, y + r * 0.1);
  }
}
