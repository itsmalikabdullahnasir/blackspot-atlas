/**
 * The rules of "Fix this road". No browser code here, so `node --test` can check them.
 *
 * How much a fix helps is the casualty reduction range published in the iRAP Road
 * Safety Toolkit (the camera range is from a Cochrane review). The game uses the
 * middle of the range. Everything else (which danger a fix helps, how far it
 * reaches, how two fixes add up) is simplified for play.
 */
export type Kind = "cross" | "drift" | "headon" | "squeeze" | "stop" | "turn" | "rear";
export type FixId =
  | "raised" | "island" | "humps" | "zone" | "fence" | "barrier" | "median" | "rumble" | "lines"
  | "skid" | "shoulder" | "bikelane" | "bay" | "pocket" | "camera" | "lights";

export type FixInfo = {
  name: string;
  what: string;
  /** Published range in percent. A single "60 or more" is stored as [60, 60]. */
  range: [number, number];
  /** Budget blocks. 1 is iRAP's "low" cost, 2 "low to medium", 3 "medium", 4 "medium to high". */
  cost: number;
  /** How far along the road it works at full strength, in metres of the drawing. */
  reach: number;
  helps: Partial<Record<Kind, number>>;
  /** Only works when one of these is also close by. */
  needs?: FixId[];
  url: string;
};
const irap = (slug: string) => `https://toolkit.irap.org/safer-road-treatments/${slug}/`;
export const CAMERA_SOURCE = "https://www.cochrane.org/CD004607/INJ_do-speed-cameras-reduce-road-traffic-crashes-injuries-and-deaths";
const ALL = 999;

export const FIXES: Record<FixId, FixInfo> = {
  raised: { name: "Raised crossing", what: "People cross on a flat hump. Drivers must slow down.", range: [40, 60], cost: 3, reach: 11, helps: { cross: 1 }, url: irap("pedestrian-crossing-raised") },
  island: { name: "Crossing with island", what: "People cross one direction at a time and wait safely in the middle.", range: [25, 40], cost: 2, reach: 11, helps: { cross: 1, headon: 0.5 }, url: irap("pedestrian-refuge-island") },
  humps: { name: "Speed humps", what: "Drivers have to slow down here.", range: [25, 40], cost: 3, reach: 16, helps: { cross: 1, turn: 1, headon: 0.5, drift: 0.5, stop: 0.5, squeeze: 0.5 }, url: irap("speed-management-and-traffic-calming") },
  zone: { name: "School zone signs", what: "Signs, markings and a crossing guard at school hours.", range: [10, 25], cost: 2, reach: 18, helps: { cross: 1 }, url: irap("school-zones") },
  fence: { name: "Footpath fence", what: "Leads people to the crossing. It needs a crossing close by.", range: [25, 40], cost: 1, reach: 16, helps: { cross: 1 }, needs: ["raised", "island"], url: irap("pedestrian-fencing") },
  barrier: { name: "Safety barrier", what: "Holds vehicles that leave the road.", range: [40, 60], cost: 3, reach: 13, helps: { drift: 1 }, url: irap("roadside-safety-barriers") },
  median: { name: "Raised median", what: "A kerb between the two directions.", range: [60, 60], cost: 4, reach: ALL, helps: { headon: 1, turn: 1 }, url: irap("median") },
  rumble: { name: "Rumble strips", what: "Drivers feel and hear when they leave their lane.", range: [10, 25], cost: 1, reach: ALL, helps: { drift: 1, headon: 1 }, url: irap("rumble-strips") },
  lines: { name: "Lines and reflectors", what: "Shows drivers where the lane and the edge are.", range: [10, 25], cost: 1, reach: ALL, helps: { drift: 1, headon: 1, rear: 0.5 }, url: irap("delineation") },
  skid: { name: "Grippy surface", what: "Tyres hold better on a wet road.", range: [25, 40], cost: 2, reach: 13, helps: { drift: 1, rear: 0.5 }, url: irap("skid-resistance") },
  shoulder: { name: "Paved shoulder", what: "Room to recover, and room to stop off the lane.", range: [25, 40], cost: 3, reach: ALL, helps: { drift: 1, headon: 0.5, rear: 0.5 }, url: irap("paved-shoulder") },
  bikelane: { name: "Motorcycle lane", what: "Keeps motorcycles apart from trucks.", range: [25, 40], cost: 3, reach: ALL, helps: { squeeze: 1 }, url: irap("motorcycle-lanes") },
  bay: { name: "Bus bay", what: "Buses stop beside the road, not on it.", range: [10, 25], cost: 2, reach: 14, helps: { stop: 1 }, url: irap("regulate-roadside-commercial-activity") },
  pocket: { name: "U-turn lane", what: "A place to wait out of the fast lane, with a clear view.", range: [25, 40], cost: 2, reach: 14, helps: { turn: 1 }, url: irap("median-crossing-upgrade") },
  camera: { name: "Speed camera", what: "Fewer drivers go too fast near it.", range: [11, 44], cost: 4, reach: 15, helps: { cross: 1, headon: 1, turn: 1, drift: 1, rear: 1, squeeze: 0.5, stop: 0.5 }, url: CAMERA_SOURCE },
  lights: { name: "Street lights", what: "Drivers see further at night. They change little by day.", range: [10, 25], cost: 3, reach: 24, helps: { rear: 1, cross: 1, drift: 0.5, turn: 0.5 }, url: irap("street-lighting") },
};

export type Danger = {
  id: "A" | "B" | "C";
  kind: Kind;
  /** What the player learns after looking at one of its marks. */
  name: string;
  s: number;
  spread: number;
  count: number;
  /** Direction of the vehicle at fault, or the side people start from. 0 takes turns. */
  dir: 1 | -1 | 0;
};
/** `kind` says how it is drawn: across the road, beside it, or along all of it. */
export type Spot = { id: string; kind: "road" | "side" | "line"; s: number; n: number; name: string; takes: FixId[] };
export type Lane = { dir: 1 | -1; n: number; every: number; speed: number; mix: Partial<Record<VehicleType, number>> };
export type VehicleType = "car" | "van" | "bus" | "truck" | "tanker" | "rickshaw" | "bike";
export type Scene = "school" | "bazaar" | "bend" | "uturn" | "fog";
export type Level = {
  id: Scene;
  slug: string;
  title: string;
  /** One line that sets the scene. */
  story: string;
  /** What in the drawing does not come from the news reports. */
  added: string;
  budget: number;
  night: boolean;
  /** Half the width of the tarmac, half the median, and how wide a median gap is. */
  half: number;
  median: number;
  gap: number;
  lanes: Lane[];
  dangers: Danger[];
  fixes: FixId[];
  spots: Spot[];
  /** Fixes that do nothing here, with the reason. */
  no: Partial<Record<FixId, string>>;
  seed: number;
};
export type Plan = Record<string, FixId>;
export type Event = { i: number; danger: Danger; s: number; dir: 1 | -1; t: number; u: number };

export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every risky moment of the day. The same list in every run, so runs can be compared. */
export function events(level: Level): Event[] {
  const rnd = random(level.seed);
  const rows = level.dangers.flatMap((danger) => {
    const order = Array.from({ length: danger.count }, (_, i) => (i + 0.5) / danger.count);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return order.map((u, i) => ({ danger, u, s: danger.s + (rnd() * 2 - 1) * danger.spread, dir: (danger.dir || (i % 2 ? 1 : -1)) as 1 | -1, at: ((i + 0.3 + rnd() * 0.4) / danger.count) * (danger.kind === "stop" || danger.kind === "turn" ? 0.7 : 1) }));
  });
  rows.sort((a, b) => a.at - b.at);
  return rows.map(({ at, ...r }, i) => ({ ...r, i, t: 1.5 + at * 36 }));
}

const near = (distance: number, reach: number) => (distance <= reach ? 1 : distance <= reach * 2 ? 0.5 : 0);
/** The middle of the published range, as a share. */
export const middle = (id: FixId) => (FIXES[id].range[0] + FIXES[id].range[1]) / 200;

/** What is left of one danger at one place, from 1 (nothing changed) towards 0. */
export function left(level: Level, plan: Plan, kind: Kind, s: number): number {
  const best = new Map<FixId, number>();
  const placed = level.spots.flatMap((spot) => (plan[spot.id] ? [{ spot, id: plan[spot.id] }] : []));
  for (const { spot, id } of placed) {
    const f = FIXES[id];
    if (level.no[id]) continue;
    if (f.needs && !placed.some((p) => f.needs!.includes(p.id) && Math.abs(p.spot.s - spot.s) <= 24)) continue;
    const cut = middle(id) * (f.helps[kind] ?? 0) * near(Math.abs(spot.s - s), f.reach);
    best.set(id, Math.max(best.get(id) ?? 0, cut));
  }
  let rest = 1;
  for (const cut of best.values()) rest *= 1 - cut;
  return rest;
}
/** A risky moment still happens when its fixed rank is below what is left of the danger. */
export const happens = (level: Level, plan: Plan, e: Event) => e.u < left(level, plan, e.danger.kind, e.s);
export const misses = (level: Level, plan: Plan, list = events(level)) => list.filter((e) => happens(level, plan, e));
export const cost = (plan: Plan) => Object.values(plan).reduce((a, id) => a + FIXES[id].cost, 0);

/** Try every plan the money allows. Small enough to do on a phone. */
export function bestPlan(level: Level): { plan: Plan; left: number } {
  const list = events(level);
  let best = { plan: {} as Plan, left: list.length };
  const plan: Plan = {};
  const walk = (i: number, money: number) => {
    if (i === level.spots.length) {
      const n = misses(level, plan, list).length;
      if (n < best.left || (n === best.left && cost(plan) < cost(best.plan))) best = { plan: { ...plan }, left: n };
      return;
    }
    walk(i + 1, money);
    const spot = level.spots[i];
    for (const id of spot.takes) {
      if (FIXES[id].cost > money || level.no[id]) continue;
      plan[spot.id] = id;
      walk(i + 1, money - FIXES[id].cost);
      delete plan[spot.id];
    }
  };
  walk(0, level.budget);
  return best;
}

/** 0 to 3 marks, by how close the plan comes to the best one for the same money. */
export function grade(total: number, mine: number, best: number): 0 | 1 | 2 | 3 {
  const share = total === best ? 1 : (total - mine) / (total - best);
  return share >= 0.999 ? 3 : share >= 0.75 ? 2 : share >= 0.4 ? 1 : 0;
}
/** How many near misses would come back if this one fix were taken away. */
export function worth(level: Level, plan: Plan, spot: string): number {
  const without = { ...plan };
  delete without[spot];
  return misses(level, without).length - misses(level, plan).length;
}

/** Why a fix changed little here, in words for the player. */
export function reason(level: Level, plan: Plan, spot: string): string {
  const id = plan[spot];
  const here = level.spots.find((s) => s.id === spot)!;
  const f = FIXES[id];
  if (level.no[id]) return level.no[id]!;
  if (f.needs && !level.spots.some((s) => plan[s.id] && f.needs!.includes(plan[s.id]) && Math.abs(s.s - here.s) <= 24)) return "A fence needs a crossing close by to lead people to.";
  const helped = level.dangers.filter((d) => f.helps[d.kind]);
  if (!helped.length) return "It does not help with the dangers on this road.";
  if (helped.every((d) => Math.abs(d.s - here.s) > f.reach * 2)) return "It is too far from where the danger is.";
  if (Object.entries(plan).some(([k, v]) => k !== spot && v === id)) return "The same fix is already doing this job here.";
  return "It helped a little, but not enough to stop a near miss.";
}
