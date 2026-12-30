/** The night drive: how kilometres of real road become metres of drawn road. */
export type Stop = { id: string; km: number; rough: boolean };
export type Route = {
  from: string; to: string; km: number; step: number; points: [number, number][]; heading: number[]; height: number[];
  names: string[]; district: number[]; near: number[][]; far: number[][]; stops: Stop[]; missing: number;
};
/** Something to draw at one point of the drawn road. */
export type Lamp = { s: number; stop: number };
export type Way = {
  length: number; at: number[]; lamps: Lamp[]; borders: { s: number; name: string }[];
  toKm: (s: number) => number; toS: (km: number) => number;
};

const LEAD = 420; // drawn metres before the first crash and after the last
export const LAMP_GAP = 6;

/**
 * Between two crashes the car hurries, near a crash it goes slowly. A long gap gets
 * more drawn road than a short one, but far less than its real share.
 */
export function layOut(route: Route, killed: (id: string) => number): Way {
  const S = [0], K = [0], at: number[] = [], lamps: Lamp[] = [];
  let s = 0, km = 0;
  route.stops.forEach((stop, i) => {
    s += (i ? 230 : LEAD) + 24 * Math.sqrt(Math.max(0, stop.km - km));
    km = stop.km;
    S.push(s); K.push(km); at.push(s);
    const n = killed(stop.id);
    for (let k = 0; k < n; k++) lamps.push({ s: s + 10 + k * LAMP_GAP, stop: i });
    s += 10 + n * LAMP_GAP;
    S.push(s); K.push(km);
  });
  s += LEAD + 24 * Math.sqrt(route.km - km);
  S.push(s); K.push(route.km);
  const blend = (from: number[], to: number[], v: number) => {
    let i = 1;
    while (i < from.length - 1 && from[i] < v) i++;
    const wide = from[i] - from[i - 1];
    return to[i - 1] + (wide > 0 ? Math.min(1, Math.max(0, (v - from[i - 1]) / wide)) : 1) * (to[i] - to[i - 1]);
  };
  const toKm = (v: number) => blend(S, K, v), toS = (v: number) => blend(K, S, v);
  const borders: Way["borders"] = [];
  let last = -1, since = 0;
  route.district.forEach((d, i) => {
    // A road that zigzags along a border would put up a sign every few kilometres.
    if (d < 0 || d === last || i * route.step - since < 14) return;
    if (last >= 0) borders.push({ s: toS(i * route.step), name: route.names[d] });
    last = d; since = i * route.step;
  });
  return { length: s, at, lamps, borders: borders.filter((b, i) => !i || b.s - borders[i - 1].s > 60), toKm, toS };
}

/** Which crash the car is at: the last one that has come into the headlights. */
export function stopAt(way: Way, s: number, ahead = 120) {
  let i = -1;
  while (i + 1 < way.at.length && way.at[i + 1] - ahead <= s) i++;
  return i;
}
export const districtAt = (route: Route, km: number) => route.names[route.district[Math.min(route.district.length - 1, Math.max(0, Math.round(km / route.step)))]] ?? "";
