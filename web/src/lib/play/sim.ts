/**
 * The traffic. Everybody lives in road coordinates: `s` runs along the road, `n` across it
 * (negative is the side where traffic goes towards larger `s`; Pakistan drives on the left).
 * Vehicles follow the one in front (the intelligent driver model). People wait for a gap.
 * At fixed moments somebody takes a risk, or no longer does because of a fix. Which moments
 * stay risky is decided in rules.ts, never here.
 */
import { FIXES, events, happens, random, type Event, type FixId, type Level, type Plan, type VehicleType } from "./rules.ts";

export const SIZE: Record<VehicleType, [number, number]> = { car: [4.9, 2.2], van: [5.6, 2.3], bus: [10, 2.8], truck: [9, 2.8], tanker: [10, 2.8], rickshaw: [3.1, 1.6], bike: [2.4, 0.9] };
const PACE: Record<VehicleType, number> = { car: 1.05, van: 1, bus: 0.92, truck: 0.86, tanker: 0.82, rickshaw: 0.72, bike: 0.66 };
export const END = 74;
export const STEP = 1 / 60;
/** A run never lasts longer than this many seconds of road time. */
export const LIMIT = 76;

type Move =
  | { type: "drift"; s: number; amp: number; marked: boolean; held: boolean }
  | { type: "shift"; at: number; width: number; amp: number }
  | { type: "stop"; s: number; hold: number; bay: boolean }
  | { type: "turn"; s: number; going: number; from: number; to: number; risky: boolean; event: Run };
type Run = Event & { risky: boolean; state: "wait" | "going" | "done"; watch?: () => boolean; eased?: boolean };
export type Vehicle = {
  id: number; type: VehicleType; len: number; wid: number; paint: number; dir: 1 | -1; lane: number; n: number; s: number;
  v: number; v0: number; a: number; ang: number; off: number; move: Move | null; late: Vehicle | null; braking: boolean; changed: number;
};
export type Person = {
  id: number; s: number; n: number; side: 1 | -1; to: number; state: "walk" | "wait" | "cross" | "leave"; v: number; look: number; child: boolean;
  event: Run; waited: number; hurry: boolean; crossing: boolean; moving: boolean; laneAt: number; gone: number;
};
export type Mark = { id: number; danger: "A" | "B" | "C"; s: number; n: number; t: number };
export type Skid = { s: number; n: number; ang: number; wid: number };

const bump = (x: number) => (Math.abs(x) >= 1 ? 0 : Math.cos((x * Math.PI) / 2) ** 2);

export class Sim {
  t = 0;
  cars: Vehicle[] = [];
  people: Person[] = [];
  marks: Mark[] = [];
  skids: Skid[] = [];
  /** Vehicles a barrier has held. Drawn as a small tick, never counted. */
  held: { s: number; n: number; t: number }[] = [];
  runs: Run[];
  plan: Plan;
  level: Level;
  forced = 0;
  forcedKinds: string[] = [];
  private next = 0;
  private spawns: { t: number; lane: number; type: VehicleType; paint: number; pace: number }[] = [];
  private zones: { s: number; id: FixId }[] = [];

  /** `quiet` runs plain traffic with no risky moments, for the planning step. */
  constructor(level: Level, plan: Plan = {}, quiet = false) {
    this.level = level;
    this.plan = plan;
    const rnd = random(level.seed * 7 + 1);
    level.lanes.forEach((lane, i) => {
      const bag = Object.entries(lane.mix).flatMap(([k, n]) => Array<VehicleType>(n).fill(k as VehicleType));
      for (let t = -16 + rnd() * lane.every; t < 150; t += lane.every * (0.55 + rnd() * 0.9)) this.spawns.push({ t, lane: i, type: bag[Math.floor(rnd() * bag.length)], paint: Math.floor(rnd() * 1000), pace: 0.94 + rnd() * 0.12 });
    });
    this.spawns.sort((a, b) => a.t - b.t);
    this.runs = quiet ? [] : events(level).map((e) => ({ ...e, risky: happens(level, plan, e), state: "wait" }));
    this.setPlan(plan);
    this.t = -16;
    while (this.t < 0) this.step();
    this.t = 0;
    this.skids = [];
  }

  setPlan(plan: Plan) {
    this.plan = plan;
    this.zones = this.level.spots.flatMap((s) => (plan[s.id] ? [{ s: s.s, id: plan[s.id] }] : []));
  }
  has(id: FixId) { return this.zones.some((z) => z.id === id); }
  get done() { return this.runs.every((r) => r.state === "done" || (!r.risky && this.t > r.t)); }

  private outward(v: { dir: number }) { return v.dir > 0 ? -1 : 1; }
  private mark(e: Run, s: number, n: number) {
    if (e.state === "done") return;
    e.state = "done";
    this.marks.push({ id: e.i, danger: e.danger.id, s, n, t: this.t });
  }

  /** The speed a driver wants at this place, with the fixes that slow people down. */
  private wish(v: Vehicle) {
    let want = v.v0;
    const slowTo = (at: number, to: number, half: number) => {
      const d = (at - v.s) * v.dir;
      if (d > -half - v.len / 2 && d < 45) want = Math.min(want, Math.sqrt(to * to + 5 * Math.max(0, d - half)));
    };
    for (const z of this.zones) {
      if (this.level.no[z.id]) continue;
      if (z.id === "humps") slowTo(z.s, 4.5, 3);
      else if (z.id === "raised") slowTo(z.s, 5.5, 2.5);
      else if (z.id === "camera" && Math.abs(z.s - v.s) < 26) want = Math.min(want, v.v0 * 0.76);
      else if (z.id === "zone" && Math.abs(z.s - v.s) < 22) want = Math.min(want, v.v0 * 0.8);
      else if (z.id === "island" && Math.abs(z.s - v.s) < 12) want = Math.min(want, v.v0 * 0.85);
    }
    return want;
  }

  private follow(v: Vehicle, want: number, gap: number, vl: number, comfy = 3.5) {
    const dv = v.v - vl;
    const star = 1.8 + Math.max(0, v.v * 0.9 + (v.v * dv) / (2 * Math.sqrt(2.6 * comfy)));
    return 2.6 * (1 - Math.min(2.5, (v.v / Math.max(0.5, want)) ** 4) - (star / Math.max(0.2, gap)) ** 2);
  }

  /** Time until the first vehicle in a lane band reaches `s`. 0 means somebody is there now. */
  private arrival(n: number, s: number, skip?: Vehicle, reach = 2.3, tight = 0): { t: number; v: Vehicle | null } {
    let best = Infinity;
    let who: Vehicle | null = null;
    for (const c of this.cars) {
      if (c === skip || Math.min(Math.abs(c.n - n), Math.abs(c.lane - n)) > reach) continue;
      const d = (s - c.s) * c.dir - c.len / 2 - 0.9;
      if (d < -c.len - 1.8) continue;
      const t = c.v < 1.2 && d > tight ? 99 : d <= 0 ? 0 : d / Math.max(1.5, c.v + Math.max(0, c.a) * 0.6);
      if (t < best) { best = t; who = c; }
    }
    return { t: best, v: who };
  }

  step() {
    const dt = STEP;
    this.t += dt;
    this.spawn();
    for (const e of this.runs) if (e.state === "wait" && this.t >= e.t) this.fire(e);
    for (const e of this.runs) if (e.state === "going" && e.watch?.()) e.state = "done";
    if (this.t > LIMIT) for (const e of this.runs) if (e.risky && e.state === "going") { this.forced++; this.forcedKinds.push(e.danger.kind); this.mark(e, e.s, e.danger.kind === "cross" ? e.dir * (this.level.half - 1.5) : 0); }
    this.drive(dt);
    this.walk(dt);
    this.cars = this.cars.filter((c) => Math.abs(c.s) < END + 6);
    if (this.skids.length > 900) this.skids.splice(0, this.skids.length - 900);
  }

  private spawn() {
    while (this.next < this.spawns.length && this.spawns[this.next].t <= this.t) {
      const x = this.spawns[this.next++];
      const lane = this.level.lanes[x.lane];
      const [len, wid] = SIZE[x.type];
      const s = -lane.dir * END;
      if (this.cars.some((c) => c.dir === lane.dir && Math.abs(c.lane - lane.n) < 2 && (c.s - s) * lane.dir < c.len / 2 + len / 2 + 5)) continue;
      const out = -lane.dir;
      const edge = this.level.lanes.every((l) => l.dir !== lane.dir || Math.abs(l.n) <= Math.abs(lane.n));
      const at = x.type === "bike" && edge ? (this.has("bikelane") ? out * (this.level.half + 1.5) : out * (this.level.half - 0.75)) : lane.n;
      this.cars.push({ id: this.next, type: x.type, len, wid, paint: x.paint, dir: lane.dir, lane: at, n: at, s, v: Math.min(lane.speed * 0.8, ...this.cars.filter((c) => c.dir === lane.dir && Math.abs(c.lane - at) < 2.5 && (c.s - s) * lane.dir < 30).map((c) => c.v + 1)), v0: lane.speed * PACE[x.type] * x.pace * (this.level.night && len > 8 ? 0.72 : 1), a: 0, ang: lane.dir > 0 ? 0 : Math.PI, off: 0, move: null, late: null, braking: false, changed: -9 });
    }
  }

  private drive(dt: number) {
    const { level } = this;
    for (const v of this.cars) {
      const turning = v.move?.type === "turn" && v.move.going > 0;
      if (turning) { this.swing(v, dt); continue; }
      const want = this.wish(v);
      let a = 2.6 * (1 - Math.min(2.5, (v.v / Math.max(0.5, want)) ** 4));
      let hard = false;
      let lead: Vehicle | null = null;
      let gap = Infinity;
      for (const o of this.cars) {
        if (o === v || o.dir !== v.dir) continue;
        const ds = (o.s - v.s) * v.dir;
        if (ds <= 0 || ds > 70 || this.beside(o, v) >= (o.wid + v.wid) / 2 + 0.02) continue;
        const g = ds - (o.len + v.len) / 2;
        if (g < gap) { gap = g; lead = o; }
      }
      const urgent = (g: number, vl: number) => { const dv = v.v - vl; return dv > 0 ? (dv * dv) / (2 * Math.max(0.35, g - 1)) : 0; };
      if (lead) {
        const need = urgent(gap, lead.v);
        if (v.late === lead && !v.braking && need < 6 && gap > 2.4) a = Math.min(a, 0.4);
        else if (v.late === lead) {
          v.braking = true; hard = true;
          a = Math.min(a, -Math.max(need * 1.12, 3.5));
          if (v.v <= lead.v + 0.3) { v.late = null; v.braking = false; }
        } else a = Math.min(a, this.follow(v, want, gap, lead.v));
        if (need > 7) { a = Math.min(a, -need * 1.1); hard = true; }
      } else if (v.late) { v.late = null; v.braking = false; }
      // people on the road, and people waiting at a crossing
      for (const p of this.people) {
        if (p.state === "walk" || p.state === "leave") continue;
        const m = -p.side;
        const band = v.wid / 2 + (p.moving ? 0.8 : 0.3);
        const across = (v.n - p.n) * m; // how far they still have to go to reach this driver's path
        if (across < -band) continue;
        const d = (p.s - v.s) * v.dir - v.len / 2;
        if (d < 0.2) continue;
        const inPath = p.state === "cross" && (across < band || (p.moving && across < band + 1.7));
        const yields = p.crossing && !p.event.risky && across < 9;
        if (!inPath && !yields) continue;
        const g = d - (p.crossing ? 1.6 : 1.1);
        const need = (v.v * v.v) / (2 * Math.max(0.3, g));
        if (!inPath && need > 4) continue;
        a = Math.min(a, inPath ? (need > 3.2 ? -need * 1.12 : this.follow(v, want, g, 0)) : this.follow(v, want, g + 1, 0));
        if (inPath && need > 4) hard = true;
      }
      // a vehicle swinging round blocks the other direction
      for (const o of this.cars) {
        if (o.move?.type !== "turn" || !o.move.going || o.dir === v.dir) continue;
        const g = (o.move.s + o.dir * 9.2 - v.s) * v.dir - v.len / 2;
        if (g < -2) continue;
        const need = (v.v * v.v) / (2 * Math.max(0.3, g));
        a = Math.min(a, need > 3.5 ? -need * 1.12 : this.follow(v, want, g + 1.2, 0));
        if (need > 4) hard = true;
      }
      const m = v.move;
      if (m?.type === "stop") {
        const g = (m.s - v.s) * v.dir;
        if (m.hold > 0) { a = Math.min(a, this.follow(v, want, Math.max(0.2, g + 1.6), 0, 5)); if (v.v < 0.35 && g < 3) m.hold -= dt; }
      } else if (m?.type === "turn") a = Math.min(a, this.follow(v, want, Math.max(0.2, (m.s - v.s) * v.dir + 1.8), 0));

      a = Math.max(-13, a);
      v.a = a;
      v.v = Math.max(0, v.v + a * dt);
      if (v.v < 0.02 && a < 0) v.v = 0;
      if (hard && a < -4.2 && v.v > 2.5) this.skids.push({ s: v.s - v.dir * v.len * 0.3, n: v.n, ang: v.ang, wid: v.wid });
      const before = v.n;
      this.steer(v, lead, gap, dt);
      v.s += v.dir * v.v * dt;
      const slope = v.v > 0.6 ? Math.atan2(v.n - before, v.v * dt) : 0;
      const target = v.dir > 0 ? slope : Math.PI - slope;
      v.ang += (target - v.ang) * Math.min(1, dt * 9);
    }
    void level;
  }

  /** Lane changes and the small sideways moves. */
  private steer(v: Vehicle, lead: Vehicle | null, gap: number, dt: number) {
    const out = this.outward(v);
    let off = 0;
    const m = v.move;
    if (m?.type === "drift") {
      const x = (v.s - m.s) * v.dir;
      off = out * m.amp * bump(x / 13);
      if (x > -1 && !m.marked) {
        m.marked = true;
        if (m.held) this.held.push({ s: v.s, n: v.n + out * v.wid * 0.6, t: this.t });
      }
      if (x > 13) v.move = null;
    } else if (m?.type === "shift") {
      const x = (this.t - m.at) / m.width;
      off = m.amp * bump(x);
      if (x > 1) v.move = null;
    } else if (m?.type === "stop") {
      const g = (m.s - v.s) * v.dir;
      off = m.bay ? out * 4.3 * (m.hold > 0 ? Math.min(1, Math.max(0, (24 - g) / 17)) : Math.max(0, 1 + Math.max(g, -17) / 17)) : 0;
      if (m.hold <= 0 && (!m.bay || g < -17)) v.move = null;
      if (m.hold <= 0 && m.bay && g > -2) { // wait for a gap before leaving the bay
        const lane = this.arrival(v.lane, v.s, v, 3);
        if (lane.t < 2.2) m.hold = 0.05;
      }
    } else if (m?.type === "turn" && this.has("pocket")) off = -out * Math.min(1, Math.max(0, (26 - (m.s - v.s) * v.dir) / 15)) * 2.9;

    v.off = off;
    const same = this.level.lanes.filter((l) => l.dir === v.dir);
    if (!m && !v.late && v.type !== "bike" && same.length > 1 && lead && gap < 24 && lead.v < v.v0 * 0.72 && lead.move?.type !== "shift" && this.t - v.changed > 4 && v.v > 2) {
      const other = same.find((l) => Math.abs(l.n - v.lane) > 1);
      if (other && !this.people.some((p) => p.state === "cross" && (p.s - v.s) * v.dir > -3 && (p.s - v.s) * v.dir < 45) && !this.cars.some((c) => c !== v && c.dir === v.dir && Math.min(Math.abs(c.n - other.n), Math.abs(c.lane - other.n)) < 2.4 + (c.wid - 2.2) / 2 && (c.s - v.s) * v.dir > -(12 + c.len / 2 + Math.max(0, c.v - v.v) * 2.5) && (c.s - v.s) * v.dir < 9 + c.len / 2 + v.len / 2)) { v.lane = other.n; v.changed = this.t; }
    }
    const base = v.n - (v as { shown?: number }).shown!;
    const from = Number.isFinite(base) ? base : v.n;
    const go = v.lane - from;
    const now = from + Math.sign(go) * Math.min(Math.abs(go), 2.6 * dt);
    (v as { shown?: number }).shown = off;
    v.n = now + off;
  }

  /** A U-turn: half a circle from the inner lane to the far lane of the other side. */
  private swing(v: Vehicle, dt: number) {
    const m = v.move as Extract<Move, { type: "turn" }>;
    const r = Math.abs(m.to - m.from) / 2;
    v.v = Math.min(5, v.v + 3 * dt);
    v.a = 1;
    m.going += (v.v * dt) / r;
    const th = Math.min(Math.PI, m.going);
    const side = Math.sign(m.to - m.from);
    v.s = m.s + v.dir * Math.sin(th) * r;
    v.n = m.from + side * (1 - Math.cos(th)) * r;
    v.ang = Math.atan2(side * Math.sin(th), v.dir * Math.cos(th));
    if (th >= Math.PI) {
      v.dir = -v.dir as 1 | -1;
      v.lane = v.n = m.to;
      (v as { shown?: number }).shown = 0;
      v.ang = v.dir > 0 ? 0 : Math.PI;
      v.move = null;
      m.event.state = "done";
    }
  }

  private fire(e: Run) {
    const { level } = this;
    const waited = this.t - e.t;
    const loose = waited > 5;
    if (!e.risky && waited > 4) { e.state = "done"; return; }
    const free = (c: Vehicle) => !c.move && !c.late;
    if (waited > 40 || this.t > LIMIT) { // traffic never gave this one a chance; keep the count right
      this.forced++;
      this.forcedKinds.push(e.danger.kind);
      if (e.risky) this.mark(e, e.s, 0); else e.state = "done";
      return;
    }
    const kind = e.danger.kind;
    if (kind === "cross") {
      const fix = e.risky ? undefined : level.spots.find((s) => (this.plan[s.id] === "raised" || this.plan[s.id] === "island") && Math.abs(s.s - e.s) <= FIXES.raised.reach * 2);
      const s = fix ? fix.s + ((e.i % 3) - 1) * 0.9 : e.s;
      const child = level.id === "school" && e.i % 5 !== 4;
      const n = e.dir * (level.half + 2.4);
      const pals = child && e.i % 3 === 0 ? 2 : 1;
      for (let k = 0; k < pals; k++) this.people.push({ id: e.i * 3 + k, s: s + (e.i % 2 ? 7 : -7) + k * 1.3, n: n + e.dir * k * 0.3, side: e.dir, to: s + k * 1.3, state: "walk", v: 2.3, look: e.i * 7 + k * 3, child, event: e, waited: 0, hurry: false, crossing: !!fix, moving: true, laneAt: -1, gone: 0 });
      e.state = "going";
      const mine = this.people.filter((p) => p.event === e);
      if (!e.risky) e.watch = () => mine.every((p) => p.state === "leave");
      return;
    }
    if (kind === "drift") {
      const c = this.cars.find((x) => x.dir === e.dir && free(x) && x.type !== "bike" && Math.abs(x.lane) >= Math.abs(level.lanes.find((l) => l.dir === e.dir)!.n) - 0.1 && this.outerLane(x) && (e.s - x.s) * x.dir > 14 && (e.s - x.s) * x.dir < 22 && Math.abs(x.lane - x.n) < 0.3 && (loose || x.v > 5));
      if (!c) return;
      const held = !e.risky && level.spots.some((s) => this.plan[s.id] === "barrier" && Math.abs(s.s - e.s) <= FIXES.barrier.reach * 2);
      const room = level.half - Math.abs(c.lane) - c.wid / 2;
      c.move = { type: "drift", s: e.s, amp: e.risky ? room + c.wid * 0.62 : held ? room + 0.35 : Math.max(0.3, room * 0.4), marked: false, held };
      e.state = "going";
      e.watch = () => {
        if ((c.s - e.s) * c.dir < 0.5) return false;
        if (e.risky) { this.mark(e, c.s, this.outward(c) * (level.half + 0.4)); c.v *= 0.8; }
        return true;
      };
      return;
    }
    if (kind === "headon") {
      const reach = loose ? 26 : 13;
      for (const a of this.cars) {
        if ((a.dir !== e.dir && !loose) || !free(a) || a.type === "bike" || a.v < 4) continue;
        for (const b of this.cars) {
          if (b.dir === a.dir || !free(b) || b.type === "bike" || b.v < 3) continue;
          const tm = ((b.s - a.s) * a.dir - (a.len + b.len) / 2) / (a.v + b.v);
          if (tm < 1 || tm > 1.7) continue;
          const at = a.s + a.dir * a.v * tm;
          if (Math.abs(at - e.s) > reach || this.people.some((p) => (p.state === "cross" || p.state === "wait") && Math.abs(p.s - at) < 16)) continue;
          if (this.cars.some((x) => x.type === "bike" && Math.abs(x.s - at) < 14 && x.dir === b.dir)) continue;
          const mid = this.t + tm + (a.len + b.len) / 4 / (a.v + b.v);
          if (e.risky) {
            a.move = { type: "shift", at: mid - 0.15, width: 1.25, amp: this.outward(b) * 1.75 };
            b.move = { type: "shift", at: mid + 0.05, width: 1.2, amp: this.outward(b) * 1.5 };
          }
          e.state = "going";
          e.watch = () => {
            if (this.t < mid) return false;
            if (e.risky) { this.mark(e, (a.s + b.s) / 2, (a.n + b.n) / 2); b.v *= 0.82; }
            return true;
          };
          return;
        }
      }
      return;
    }
    if (kind === "squeeze") {
      if (waited > 5 && !e.eased) { // a slower rider, so that a truck does catch up
        const b = this.cars.find((x) => x.type === "bike" && x.dir === e.dir && free(x) && x.s * x.dir < 0 && this.cars.some((c) => c.dir === x.dir && c.wid > 1.5 && this.outerLane(c) && (x.s - c.s) * x.dir > 0 && (x.s - c.s) * x.dir < 32));
        if (b) { b.v0 = Math.max(4.6, b.v0 * 0.75); e.eased = true; }
      }
      for (const b of this.cars) {
        if (b.type !== "bike" || (b.dir !== e.dir && (!loose || e.danger.dir)) || !free(b)) continue;
        for (const c of this.cars) {
          if (c.dir !== b.dir || c.type === "bike" || !free(c) || !this.outerLane(c) || Math.abs(c.lane - c.n) > 0.3 || (!loose && c.wid < 2.7) || c.v <= b.v + 0.4) continue;
          const tm = ((b.s - c.s) * c.dir) / (c.v - b.v);
          const at = b.s + b.dir * b.v * tm;
          if (tm < 0.7 || tm > (loose ? 7 : 3) || Math.abs(at - e.s) > (loose ? 50 : 26) || Math.abs(at) > 42) continue;
          if (this.cars.some((x) => x !== b && x !== c && x.type === "bike" && x.dir === b.dir && Math.abs(x.s - at) < 9)) continue;
          const mid = this.t + tm;
          const out = this.outward(b);
          c.move = { type: "shift", at: mid, width: 1.5, amp: out * (e.risky ? 0.42 : -0.35) };
          if (e.risky) b.move = { type: "shift", at: mid, width: 1.9, amp: out * 0.8 };
          e.state = "going";
          e.watch = () => {
            if (this.t < mid) return false;
            if (e.risky) { this.mark(e, b.s, b.n - out * 0.5); b.v *= 0.8; }
            return true;
          };
          return;
        }
      }
      return;
    }
    if (kind === "stop") {
      if (this.cars.some((c) => c.move?.type === "stop" && c.move.hold > 0)) return;
      for (const c of this.cars) {
        const d = (e.s - c.s) * c.dir;
        if (c.dir !== e.dir || !free(c) || !this.outerLane(c) || c.type === "bike" || (!loose && (c.type === "tanker" || c.type === "truck")) || Math.abs(c.lane - c.n) > 0.3) continue;
        if (waited < 3 && c.type === "car") continue;
        if (d < (waited > 9 ? 10 : 15) || d > 36 || c.v < (waited > 9 ? 2 : 4)) continue;
        if (waited < 10 && this.cars.some((b) => b.type === "bike" && b.dir === c.dir && (c.s - b.s) * c.dir > -12 && (c.s - b.s) * c.dir < 26)) continue;
        c.move = { type: "stop", s: e.s, hold: 1, bay: this.has("bay") && !e.risky };
        e.state = "going";
        const began = this.t;
        let f: Vehicle | null = null;
        e.watch = () => {
          const m = c.move;
          if (!e.risky) return m?.type !== "stop";
          if (m?.type === "stop") m.hold = Math.max(m.hold, 0.4); // stays until the next driver has had to brake
          if (!f) {
            const b = this.behind(c);
            if (b && b.gap > 3 && b.gap < 60 && b.v.type !== "bike" && free(b.v) && b.v.v > 3) { f = b.v; f.late = c; }
          }
          const near = this.behind(c);
          if (!f && c.v < 0.5 && near && near.gap < 14 && near.v.v < 1) { this.mark(e, (c.s + near.v.s) / 2, c.n); return true; }
          if (!f && this.t < began + 25) return false;
          if (f && !f.braking && f.late && this.t < began + 32) return false;
          this.mark(e, f ? (c.s + f.s) / 2 + c.dir * 1.5 : c.s, c.n);
          return true;
        };
        return;
      }
      return;
    }
    if (kind === "rear") {
      for (const f of this.cars) {
        if ((f.dir !== e.dir && !loose) || !free(f) || f.type === "bike") continue;
        const l = this.ahead(f);
        if (!l || !free(l.v) || l.v.v > f.v - (loose ? 1.5 : 3) || l.gap < 9 || l.gap > 55 || Math.abs(l.v.s) > 48 || Math.abs(f.lane - f.n) > 0.3) continue;
        const meet = f.s + f.dir * f.v * (l.gap / (f.v - l.v.v));
        if (Math.abs(meet - e.s) > (loose ? 50 : 34) || Math.abs(meet) > 40) continue;
        if (!e.risky) { e.state = "done"; return; }
        f.late = l.v;
        f.changed = this.t + 2;
        e.state = "going";
        const began = this.t;
        e.watch = () => {
          if (f.braking || !f.late || this.t > began + 8) { this.mark(e, (l.v.s + f.s) / 2, f.n); return true; }
          return false;
        };
        return;
      }
      return;
    }
    // turn
    const busy = this.cars.find((c) => c.move?.type === "turn");
    if (busy?.move?.type === "turn" && !busy.move.going) return;
    const lanes = level.lanes;
    const inner = Math.min(...lanes.map((l) => Math.abs(l.n)));
    const outer = Math.max(...lanes.map((l) => Math.abs(l.n)));
    for (const c of this.cars) {
      const d = (e.s - c.s) * c.dir;
      if ((busy ? c.dir !== busy.dir : c.dir !== e.dir && waited < 2) || !free(c) || !(waited > 9 ? c.len < 9.5 && c.type !== "bike" : ["car", "van", "rickshaw"].includes(c.type)) || Math.abs(Math.abs(c.lane) - inner) > 0.1 || Math.abs(c.lane - c.n) > 0.2 || d < (waited > 9 ? 12 : 20) || d > (waited > 9 ? 60 : 46)) continue;
      if (!e.risky && this.has("median")) { e.state = "done"; return; } // the gap is closed, so they drive on
      const from = -c.dir * inner;
      c.move = { type: "turn", s: e.s - c.dir * 3, going: 0, from, to: c.dir * outer, risky: e.risky, event: e };
      e.state = "going";
      const began = this.t;
      let clearSince = 0;
      e.watch = () => {
        const m = c.move;
        if (m?.type !== "turn" || m.going) return false;
        if (c.v > 0.5 || (m.s - c.s) * c.dir > 1.6) return false;
        const block = m.s + c.dir * 9.2;
        let t = Infinity;
        for (const x of this.cars) {
          if (x.dir === c.dir) continue;
          const g = (block - x.s) * x.dir - x.len / 2;
          if (g < -(15 + x.len) || (g < -1 && (15 + x.len + g) / Math.max(0.1, x.v) < 2.2)) continue; // they will be gone in time
          t = Math.min(t, g <= 0 ? 0 : g / Math.max(1.5, x.v));
        }
        const wait = this.t - began;
        const go = e.risky ? t > (wait > 8 ? 0.7 : 1.15) && t < (wait > 9 ? 99 : wait > 6 ? 3 : 1.9) : t > (wait > 10 ? 1.5 : wait > 5 ? 2.1 : 3);
        if (!go) return false;
        m.going = 0.001;
        m.s = c.s;
        m.from = c.n;
        if (e.risky) {
          clearSince = this.t;
          this.mark(e, m.s + c.dir * 7.4, c.dir * (inner + outer) / 2);
        }
        void clearSince;
        return false;
      };
      return;
    }
  }

  /** Sideways distance. Somebody who swerves for a moment still counts as being in the lane. */
  private beside(o: Vehicle, v: Vehicle) {
    const d = Math.abs(o.n - v.n);
    if (v.type === "bike" && o.move?.type === "stop" && o.move.bay && Math.abs(o.off) > 0.2 && Math.abs(o.off) < 4) return 0; // riders let a bus in and out of its bay
    return o.move?.type === "drift" || o.move?.type === "shift" ? Math.min(d, Math.abs(o.lane - v.n)) : d;
  }
  private outerLane(c: Vehicle) { return this.level.lanes.every((l) => l.dir !== c.dir || Math.abs(l.n) <= Math.abs(c.lane) + 0.2); }
  private ahead(v: Vehicle) {
    let best: { v: Vehicle; gap: number } | null = null;
    for (const o of this.cars) {
      const ds = (o.s - v.s) * v.dir;
      if (o === v || o.dir !== v.dir || ds <= 0 || Math.abs(o.n - v.n) > (o.wid + v.wid) / 2) continue;
      const gap = ds - (o.len + v.len) / 2;
      if (!best || gap < best.gap) best = { v: o, gap };
    }
    return best;
  }
  private behind(v: Vehicle) {
    let best: { v: Vehicle; gap: number } | null = null;
    for (const o of this.cars) {
      const ds = (v.s - o.s) * v.dir;
      if (o === v || o.dir !== v.dir || ds <= 0 || Math.abs(o.n - v.n) > (o.wid + v.wid) / 2) continue;
      const gap = ds - (o.len + v.len) / 2;
      if (!best || gap < best.gap) best = { v: o, gap };
    }
    return best;
  }

  private walk(dt: number) {
    const { level } = this;
    const lanes = level.lanes.map((l) => l.n).sort((a, b) => a - b);
    for (const p of this.people) {
      p.moving = true;
      if (p.state === "walk") {
        const d = p.to - p.s;
        p.s += Math.sign(d) * Math.min(Math.abs(d), p.v * dt);
        const kerb = p.side * (level.half + 0.7);
        if (Math.abs(d) < 3) p.n += Math.sign(kerb - p.n) * Math.min(Math.abs(kerb - p.n), 1.6 * dt);
        if (Math.abs(d) < 0.05 && Math.abs(kerb - p.n) < 0.05) p.state = "wait";
        continue;
      }
      if (p.state === "leave") {
        p.gone += dt;
        p.n += -p.side * 1.9 * dt;
        continue;
      }
      const m = -p.side;
      // the next lane they have not stepped into yet
      const order = m > 0 ? lanes : [...lanes].reverse();
      const next = order.findIndex((n, i) => i > p.laneAt && (n - 2.1 * m - p.n) * m > -0.4);
      const line = next === 0 ? -m * (level.half + 0.7) : next > 0 ? order[next] - 2.25 * m : NaN;
      const atLine = next >= 0 && (line - p.n) * m < 0.12;
      if (atLine) {
        const { t: at, v: who } = this.arrival(order[next], p.s, undefined, 2.3, p.crossing ? -0.7 : 0);
        p.waited += dt;
        const conflict = p.event.risky && next === 0 && p.event.state === "going";
        const speed = who?.v ?? 0;
        let go: boolean;
        if (conflict) go = p.waited > 9 ? at > Math.max(0.7, speed / 11) : at > 1.25 && at < (p.waited > 7 ? 2.4 : 1.75) && speed > (p.waited > 7 ? 2.5 : 4);
        else go = at > (p.waited > 7 ? 1.9 : 2.5);
        if (!go) { p.moving = false; if (p.state === "wait") continue; else continue; }
        p.waited = 0;
        p.laneAt = next;
        p.state = "cross";
        if (conflict) {
          p.hurry = true;
          this.mark(p.event, p.s, order[0] - 0.4 * m);
          for (const pal of this.people) if (pal !== p && pal.event === p.event) pal.event = { ...pal.event, risky: false };
        }
      }
      p.n += m * (p.hurry ? 3.1 : p.v) * dt;
      if (p.state === "wait") p.state = "cross";
      if (p.n * m > level.half + 0.6) { p.state = "leave"; p.hurry = false; }
    }
    this.people = this.people.filter((p) => p.gone < 4);
  }
}
