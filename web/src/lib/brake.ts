import { random } from "./play/rules.ts";

/**
 * "Can you stop?": a car, a lamp and something in the road.
 * Metres and seconds. The car's nose is at `s`, its middle at `x` across the road.
 * The two lanes have their middles at -2.3 (left) and 2.3 (right).
 */
export const LANE = 2.3;
export const STEP = 1 / 100;
export const kmh = (v: number) => v * 3.6;
export const ms = (v: number) => v / 3.6;

/** Where the numbers come from. Each page was opened and read. */
export const SOURCES = {
  queensland: "https://www.qld.gov.au/transport/safety/road-safety/driving-safely/stopping-distances",
  manitoba: "https://apps.mpi.mb.ca/comms/drivershandbook/night-driving.html",
  victoria: "https://www.police.vic.gov.au/trucks-and-heavy-vehicles",
  mira: "https://tyrepress.com/2005/09/mira-produce-more-results",
  virginia: "https://news.vt.edu/articles/2009/07/2009-571.html",
  fog: "https://tribune.com.pk/story/2647460/fog-throws-travel-into-disarray-in-punjab",
} as const;

/** Queensland: a car with good brakes and tyres slows by about 7 m/s² on a dry road. */
const DRY = 7;
/** Queensland: grip falls from about 1 to about 0.7 on a wet road. */
const WET = DRY * 0.7;
/** MIRA: with 1 mm of tread the wet stopping distance was over 60% longer. */
const WORN = WET / 1.6;
/** Victoria Police: a truck needs 10 m more than a car from 60 km/h and almost 30 m more from 100 km/h. */
const TRUCK = 4.65;
export const GRIP = { dry: DRY, wet: WET, worn: WORN, truck: TRUCK } as const;
/** Queensland: the average driver takes about 1.5 s to react in an emergency. */
export const ROAD_REACTION = 1.5;
/** Manitoba: how far the lamps light the road, dipped and full. */
export const DIPPED = 30, FULL = 110;
/** Virginia Tech: a text takes the eyes off the road for 4.6 s in 6. */
export const LOOK = 4.6;

export const braking = (v: number, grip: number) => (v * v) / (2 * grip);
/** Reaction distance plus braking distance. */
export const stopping = (v: number, grip: number, reaction: number) => v * reaction + braking(v, grip);
/** The fastest speed that still stops within `metres`. */
export const fastest = (metres: number, grip: number, reaction: number) => grip * (Math.sqrt(reaction * reaction + (2 * Math.max(0, metres)) / grip) - reaction);
/** The speed left after `metres`, when the foot moves after `reaction`. */
export function speedAfter(v: number, metres: number, grip: number, reaction: number) {
  const left = v * v - 2 * grip * Math.max(0, metres - v * reaction);
  return left > 0 ? Math.sqrt(left) : 0;
}

export type Weather = "clear" | "rain" | "fog";
export type Stretch = {
  id: "dry" | "rain" | "fog" | "tyres" | "phone" | "truck";
  name: string; tell: string; tip: string;
  length: number; weather: Weather; grip: number; truck?: boolean; phone?: boolean; line?: boolean;
  /** Seconds to arrive in, if the steady driver below could not set the time. */
  par: number; hazards: number;
};
export const STRETCHES: Stretch[] = [
  { id: "dry", name: "A dry night", tell: "Good tyres, dry road. Your lamps dip when a car comes the other way.", tip: "The line on the road shows where you would stop. Keep it inside the light.", length: 1000, weather: "clear", grip: DRY, line: true, par: 60, hazards: 3 },
  { id: "rain", name: "Rain", tell: "The road is wet. The car needs much more road to stop.", tip: "No line this time. Feel it.", length: 1150, weather: "rain", grip: WET, par: 78, hazards: 4 },
  { id: "fog", name: "Fog in Punjab", tell: "Fog comes and goes. Sometimes you see 50 m, sometimes half of that.", tip: "Watch how far you can see, not the clock.", length: 950, weather: "fog", grip: DRY, par: 72, hazards: 4 },
  { id: "phone", name: "The phone rings", tell: "Dry road again. The shop owner keeps calling. Answer, and he waits 5 seconds longer.", tip: "Reading a text takes your eyes off the road for 4.6 seconds.", length: 1250, weather: "clear", grip: DRY, phone: true, par: 80, hazards: 4 },
  { id: "tyres", name: "Worn tyres in the rain", tell: "Only 1 mm of tread is left, and it is raining.", tip: "Slow down early when lamps come towards you.", length: 1050, weather: "rain", grip: WORN, par: 78, hazards: 4 },
  { id: "truck", name: "A loaded truck", tell: "Dry road, but you carry a full load. You sit higher. You stop later.", tip: "It is slow to get going too, so do not waste your speed.", length: 1150, weather: "clear", grip: TRUCK, truck: true, par: 90, hazards: 4 },
];

export type Kind = "truck" | "trolley" | "person" | "animal" | "rickshaw" | "uturn";
export const NAMES: Record<Kind, string> = {
  truck: "a stopped truck without lights", trolley: "a tractor trolley without lights", person: "a person crossing", animal: "buffaloes on the road",
  rickshaw: "a rickshaw on the wrong side", uturn: "a car making a U-turn",
};
/** Half the width it blocks, and how long it is. */
const HALF: Record<Kind, number> = { truck: 1.25, trolley: 1.45, person: 0.35, animal: 1.35, rickshaw: 0.65, uturn: 2.1 };
const LONG: Record<Kind, number> = { truck: 8, trolley: 6.5, person: 0.5, animal: 0.9, rickshaw: 2.7, uturn: 1.8 };

export type Thing = {
  id: number; kind: Kind; s: number; x: number; v: number; awake: boolean; t: number;
  /** The second buffalo walks behind the first. */
  with?: number; seen: boolean; gone: boolean;
};
export type Decoy = { s: number; x: number; kind: "standing" | "goats" | "parked" };
export type Convoy = { at: number; cars: number[] };
/** What happened with one thing on the road. */
export type Event = {
  kind: Kind;
  /** The car when the thing came into the light, and how far away the thing was. */
  seenS: number; seenV: number; gap: number; light: number;
  /** Seconds until the foot reached the brake. Null: never, or it was already there. */
  reaction: number | null; brakeS: number | null; already: boolean; phone: boolean; steered: boolean;
  /** There was no time to wait and see. Only then does the delay say how fast this driver reacts. */
  urgent: boolean;
  /** How it ended, where the car was, how fast, and where the thing was. */
  end: "stopped" | "passed" | "hit"; endS: number; endV: number; thingS: number;
};
export type Input = { go: boolean; brake: boolean };
type Open = Event & { thing: number; seenT: number; released: boolean; over: boolean };

export class Sim {
  readonly stretch: Stretch;
  s = 0; v = 0; x = -LANE; t = 0;
  lane: -1 | 1 = -1;
  /** How far the lamps reach now, and the farthest point of road they have shown. */
  light = FULL; frontier = FULL;
  dipped = false;
  /** Seconds to arrive in. */
  par: number;
  done: "no" | "arrived" | "hit" = "no";
  things: Thing[] = []; decoys: Decoy[] = []; convoys: (Convoy & { on: boolean })[] = [];
  events: Open[] = [];
  /** Metres driven, and how many of them were driven able to stop in the light. */
  driven = 0; safe = 0;
  extra = 0;
  calls: { at: number; state: "wait" | "ring" | "read" | "over"; t: number }[] = [];
  /** Slowing down now, for the picture on screen. */
  slowing = 0;
  private reaction: number;
  private fogSeed: number;
  private braked = false;

  constructor(stretch: Stretch, seed: number, reaction = 0.7, par = stretch.par) {
    this.stretch = stretch;
    this.par = par;
    this.reaction = reaction;
    const rnd = random(seed * 7919 + stretch.id.length * 31 + stretch.length);
    this.fogSeed = rnd() * 6.283;
    const kinds: Kind[] = ["truck", "trolley", "person", "animal", "rickshaw", "uturn"];
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const first = 270, room = (stretch.length - first - 90) / stretch.hazards;
    // Half of the things stand where the lamps will be dipped.
    const dips = Array.from({ length: stretch.hazards }, (_, i) => i % 2 === (seed % 2));
    for (let i = 0; i < stretch.hazards; i++) {
      const kind = kinds[i % kinds.length], s = first + i * room + rnd() * (room - 170 > 0 ? Math.min(60, room - 170) : 0);
      const side = rnd() < 0.62 ? -LANE : LANE, id = this.things.length;
      const x = kind === "person" ? -4 + rnd() * 1.8 : kind === "animal" ? -2.4 : kind === "uturn" ? 3.6 : side;
      this.things.push({ id, kind, s, x, v: 0, awake: false, t: 0, seen: false, gone: false });
      if (kind === "animal") this.things.push({ id: id + 1, kind, s: s + 1.6, x: 1.3, v: 0, awake: false, t: 0, with: id, seen: false, gone: false });
      if (dips[i] && stretch.weather !== "fog") this.convoys.push({ at: s - 262 - rnd() * 24, cars: Array.from({ length: 4 + Math.floor(rnd() * 3) }, (_, k) => k * (40 + rnd() * 14)), on: false });
      if (stretch.phone && i !== 1) this.calls.push({ at: s - 175 - rnd() * 45, state: "wait", t: 0 });
      if (rnd() < 0.7) this.decoys.push({ s: s - 75 - rnd() * 55, x: -7.6 - rnd() * 1.2, kind: (["standing", "goats", "parked"] as const)[Math.floor(rnd() * 3)] });
    }
    this.light = this.frontier = this.reach();
  }

  get length() { return this.stretch.length; }
  /** Half the width of what you drive. */
  get half() { return this.stretch.truck ? 1.2 : 0.85; }
  get reading() { return this.calls.find((c) => c.state === "read") ?? null; }
  get ringing() { return this.calls.find((c) => c.state === "ring") ?? null; }
  /** Seconds until you are late. */
  get left() { return this.par + this.extra - this.t; }
  /** Metres of road ahead that the lamps have shown. */
  get clear() { return this.frontier - this.s; }

  private reach() {
    if (this.stretch.weather === "fog") {
      // Banks of fog, each a few hundred metres long.
      const a = Math.sin(this.s / 62 + this.fogSeed) * 0.65 + Math.sin(this.s / 27 + this.fogSeed * 2.7) * 0.35;
      return 37.5 + a * 12.5;
    }
    return this.dipped ? DIPPED : FULL;
  }

  steer(to: -1 | 1) {
    if (this.lane === to || this.done !== "no") return;
    this.lane = to;
    for (const e of this.events) if (!e.over) e.steered = true;
  }
  answer() {
    const c = this.ringing;
    if (!c) return;
    c.state = "read"; c.t = 0; this.extra += 5;
  }

  /** Does this thing stand in the way of a car whose middle is at `x`? */
  blocks(o: Thing, x = this.x) {
    const half = o.kind === "uturn" && o.t > 5 ? 0.85 : HALF[o.kind];
    return Math.abs(o.x - x) < half + this.half - 0.1;
  }

  step(input: Input, dt = STEP) {
    if (this.done !== "no") return;
    this.t += dt;
    const { grip, truck } = this.stretch;

    // The car
    const top = truck ? 29 : 36, push = truck ? 1.9 : 3.6;
    const a = input.brake ? -grip : input.go ? push * (1 - (this.v / top) ** 2) : -0.8;
    const before = this.v;
    this.v = Math.max(0, this.v + a * dt);
    this.slowing = (before - this.v) / dt;
    const move = this.v * dt;
    this.s += move;
    const goal = this.lane * LANE, side = Math.min(Math.abs(goal - this.x), (this.v > 2 ? 2.1 : 1.3) * dt);
    this.x += Math.sign(goal - this.x) * side;

    // The other side of the road, and the lamps
    this.dipped = false;
    for (const c of this.convoys) {
      if (!c.on && this.s >= c.at) { c.on = true; c.cars = c.cars.map((k) => this.s + 420 + k); }
      if (!c.on) continue;
      c.cars = c.cars.map((k) => k - 22 * dt);
      if (c.cars[0] - this.s < 215 && c.cars[c.cars.length - 1] - this.s > 0) this.dipped = true;
    }
    const want = this.reach();
    this.light += (want - this.light) * Math.min(1, dt * 9);
    this.frontier = Math.max(this.frontier, this.s + this.light);
    if (this.v > 3) {
      this.driven += move;
      if (stopping(this.v, grip, this.reaction) <= this.clear + 1) this.safe += move;
    }

    // The phone
    for (const c of this.calls) {
      if (c.state === "wait" && this.s >= c.at) { c.state = "ring"; c.t = 0; }
      else if (c.state === "ring" || c.state === "read") { c.t += dt; if (c.t > (c.state === "ring" ? 5 : LOOK)) c.state = "over"; }
    }

    this.world(dt);
    this.watch(input);
    if (this.done === "no" && this.s >= this.length) this.done = "arrived";
    this.braked = input.brake;
  }

  private world(dt: number) {
    for (const o of this.things) {
      if (o.gone) continue;
      const z = o.s - this.s;
      if (z < -14 && o.kind !== "trolley" && o.kind !== "uturn") { o.gone = true; continue; }
      if (z < -60) { o.gone = true; continue; }
      if (!o.awake) {
        if (z > Math.max(this.light, this.clear) + 9) continue;
        o.awake = true;
        o.v = o.kind === "trolley" ? 4 : o.kind === "rickshaw" ? -3.5 : 0;
      }
      // Nobody walks or drives into the side of a car that is passing.
      if (z < 1 && z > -LONG[o.kind] - 9 && this.v > 1 && !this.blocks(o)) { o.s += o.kind === "trolley" ? o.v * dt : 0; continue; }
      o.t += dt;
      if (o.kind === "person") o.x += 1.35 * dt;
      else if (o.kind === "animal") o.x += 0.95 * dt;
      else if (o.kind === "rickshaw") {
        // The driver sees your lamps, slows down and goes to the edge of the road.
        if (z < 48 && o.v < 0) o.v = this.v < 1 && z < 8 ? 0 : Math.min(0, o.v + 2.4 * dt);
        if (o.v === 0) o.x += Math.sign(o.x) * 1.15 * dt;
      } else if (o.kind === "uturn") {
        if (o.t < 5) o.x = Math.max(-LANE, o.x - 1.25 * dt);
        else o.v = Math.min(17, o.v + 2.6 * dt);
      }
      o.s += o.v * dt;
    }
  }

  private watch(input: Input) {
    for (const o of this.things) {
      if (o.gone) continue;
      const z = o.s - this.s;
      if (!o.seen && z <= Math.max(this.light, this.clear - 1e-6) && z > -1) {
        o.seen = true;
        // Two buffaloes are one surprise, and something in the other lane is still something to see.
        if (o.with === undefined) this.events.push({
          kind: o.kind, thing: o.id, seenT: this.t, seenS: this.s, seenV: this.v, gap: z, light: this.light, reaction: null, brakeS: null,
          already: input.brake, released: false, phone: !!this.reading, steered: false, urgent: z < 1.35 * stopping(this.v, this.stretch.grip, ROAD_REACTION), end: "passed", endS: this.s, endV: this.v, thingS: o.s, over: false,
        });
      }
    }
    const pressed = input.brake && !this.braked;
    for (const e of this.events) {
      if (e.over) continue;
      const o = this.things[e.thing], z = o.s - this.s;
      if (pressed && e.brakeS === null) { e.brakeS = this.s; if (!e.already) e.reaction = this.t - e.seenT; }
      if (e.already && e.brakeS === null) e.brakeS = this.s;
      if (this.v < 0.3 && e.brakeS !== null) { e.over = true; e.end = z > -0.5 ? "stopped" : "passed"; e.endS = this.s; e.endV = 0; e.thingS = o.s; }
      else if (z < -LONG[o.kind] - 3 || (z > 130 && this.t - e.seenT > 4) || o.gone) { e.over = true; e.endS = this.s; e.endV = this.v; e.thingS = o.s; }
    }
    // Is anything about to touch the car?
    for (const o of this.things) {
      if (o.gone || !this.blocks(o)) continue;
      const z = o.s - this.s, long = LONG[o.kind] + (this.stretch.truck ? 8 : 4.2);
      if (z < -long) continue;
      if (z < 1.4 && this.v - o.v < 2.2 && z > -0.6) { this.v = Math.max(0, Math.min(this.v, o.v)); continue; }
      const closing = this.v - Math.max(0, o.v);
      if (z > 0.9 + this.v * 0.07 || closing <= 0) continue;
      if (input.brake && braking(closing, this.stretch.grip) < z - 0.2) continue;
      // Alongside it already: the car only moved over too early or too late.
      this.done = "hit";
      const first = o.with ?? o.id, e = this.events.find((k) => k.thing === first && !k.over) ?? this.events.find((k) => k.thing === first);
      if (e) { e.over = true; e.end = "hit"; e.endS = this.s; e.endV = this.v; e.thingS = Math.max(o.s, this.s + 0.5); }
      return;
    }
  }

  /** Everything met so far, without the parts only the game needs. */
  report(): Event[] { return this.events.filter((e) => e.over || this.done !== "no"); }
}

export type Marks = 0 | 1 | 2 | 3;
/** One sign for arriving, one for being on time, one for staying within the light. */
export const WITHIN = 0.9;
export const inLight = (sim: Sim) => (sim.driven ? sim.safe / sim.driven : 1);
export const marks = (sim: Sim): Marks => (sim.done !== "arrived" ? 0 : (1 + Number(sim.left >= 0) + Number(inLight(sim) >= WITHIN))) as Marks;

/** The side view: where the foot moved, where the car stopped, and the same at another speed. Metres from where it was seen. */
export type Trace = { v: number; foot: number; stop: number; /** Speed left at the thing, if it could not stop. */ left: number };
export function trace(v: number, thing: number, grip: number, reaction: number): Trace {
  const foot = v * reaction, stop = foot + braking(v, grip);
  return { v, foot, stop, left: stop > thing ? speedAfter(v, thing, grip, reaction) : 0 };
}
export type Picture = {
  you: Trace; slower: Trace; thing: number; light: number;
  /** The fastest speed that would have stopped in front of it, with the same reaction. */
  enough: number; reaction: number; real: boolean;
  /** The foot never reached the brake. The slower car is then drawn with the usual reaction. */
  never: boolean;
};
/** `usual` is this driver's middle reaction time, used when the foot was already down or never moved. */
export function picture(e: Event, grip: number, usual: number): Picture {
  const reaction = e.reaction ?? (e.already ? 0 : usual), thing = Math.max(1, e.end === "passed" ? e.gap : e.thingS - e.seenS);
  const you = trace(e.seenV, thing, grip, reaction), real = e.end === "stopped" && e.brakeS !== null;
  if (real) { you.foot = Math.max(0, e.brakeS! - e.seenS); you.stop = e.endS - e.seenS; you.left = 0; }
  if (e.end === "hit") { you.left = e.endV; if (e.brakeS !== null) { you.foot = e.brakeS - e.seenS; you.stop = Math.max(you.stop, thing + braking(e.endV, grip)); } }
  const never = e.end === "hit" && e.brakeS === null;
  return { never, you, slower: trace(Math.max(0, e.seenV - ms(20)), thing, grip, e.urgent ? reaction : Math.min(reaction, usual)), thing, light: e.light, enough: fastest(thing - 1, grip, reaction), reaction, real };
}
/** The one worth showing: the miss, or else the closest stop. */
export function closest(events: Event[]) {
  const room = (e: Event) => e.end === "hit" ? -1000 : e.end === "stopped" ? e.thingS - e.endS : 500 - e.endV;
  return events.reduce((best, e, i) => (best < 0 || room(e) < room(events[best]) ? i : best), -1);
}
/** Reactions that say something about the driver: not a guess, not a choice to wait, not with a phone in hand. */
export const fair = (e: Event) => e.reaction !== null && e.urgent && !e.phone && e.reaction > 0.12 && e.reaction < 2.5;
export function median(list: number[]) {
  if (!list.length) return null;
  const a = [...list].sort((p, q) => p - q), i = a.length >> 1;
  return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
}
/** A new night every day, the same for everybody. */
export const nightOf = (iso: string) => [...iso].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, 7);

/** A driver made of rules, for the demo on the page and for the balance test. */
export type Style = "steady" | "sensible" | "lazy" | "timid" | "random" | "chatty";
export class Pilot {
  private late = new Map<number, number>();
  private luck: () => number;
  private mood: Input = { go: true, brake: false };
  private next = 0;
  private judge = 0.93;
  private style: Style;
  private reaction: number;
  constructor(style: Style, reaction = 0.6, seed = 1) { this.style = style; this.reaction = reaction; this.luck = random(seed + 77); }
  drive(sim: Sim): Input {
    if (this.style === "random") {
      if (sim.t > this.next) { const r = this.luck(); this.mood = { go: r < 0.62, brake: r > 0.86 }; this.next = sim.t + 0.3 + this.luck() * 1.2; if (this.luck() < 0.12) sim.steer(sim.lane === 1 ? -1 : 1); }
      return this.mood;
    }
    if (this.style === "chatty" && sim.ringing) sim.answer();
    const blind = !!sim.reading, grip = sim.stretch.grip;
    // People misjudge speed. The steady driver does not.
    if (this.style === "sensible" && sim.t > this.next) { this.next = sim.t + 2 + this.luck() * 3; this.judge = 0.78 + this.luck() * 0.27; }
    const base = this.style === "timid" ? ms(38) : this.style === "sensible" || this.style === "steady" ? this.judge * fastest(sim.clear, grip, this.reaction) : 99;
    let limit = base;
    for (const o of sim.things) {
      const z = o.s - sim.s;
      if (!o.seen || o.gone || z < -8) continue;
      if (!this.late.has(o.id)) { if (blind) continue; this.late.set(o.id, sim.t + this.reaction * (0.85 + this.luck() * 0.4)); }
      if (sim.t < this.late.get(o.id)!) continue;
      const still = o.kind === "truck" || o.kind === "trolley";
      const other = (sim.lane === 1 ? -1 : 1) as -1 | 1;
      const free = (lane: number) => !sim.things.some((k) => k.seen && !k.gone && k.s > sim.s - 9 && k.s < sim.s + 45 && sim.blocks(k, lane * LANE));
      if (sim.blocks(o, sim.lane * LANE) && still && free(other) && z > 0) sim.steer(other);
      if (z > -1 && (sim.blocks(o) || sim.blocks(o, sim.lane * LANE) || (!still && Math.abs(o.x - sim.x) < 4.5 && o.x < sim.x) || (o.kind === "uturn" && o.t < 5))) limit = Math.min(limit, Math.max(0, o.v) + Math.sqrt(2 * grip * 0.86 * Math.max(0, z - 3)));
      else if (z > 0) limit = Math.min(limit, 14);
    }
    return { go: sim.v < limit - 0.5, brake: sim.v > limit + (sim.v < 1 ? 0 : 0.6) };
  }
}
/** Play a whole stretch without drawing it. */
export function run(sim: Sim, pilot: Pilot, most = 240) {
  while (sim.done === "no" && sim.t < most) sim.step(pilot.drive(sim));
  return sim;
}
/** The time to beat: a steady driver who always stays within the light, plus a little. */
export function timeFor(stretch: Stretch, seed: number) {
  const sim = run(new Sim(stretch, seed), new Pilot("steady", 0.7));
  return Math.ceil(sim.done === "arrived" ? sim.t * 1.06 : stretch.par);
}
