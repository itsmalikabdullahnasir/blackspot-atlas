import type { Level } from "./rules.ts";

const TOWN = { car: 5, rickshaw: 3, van: 2, bike: 6, truck: 1 };
const HIGHWAY = { car: 5, van: 2, bus: 1, truck: 3, tanker: 1, bike: 8, rickshaw: 2 };

/** Five roads. `slug` is the real stretch in the atlas. The drawings are made for play. */
export const LEVELS: Level[] = [
  {
    id: "school", slug: "autobahn-road-saddar-cantt", title: "The school gate",
    story: "The bell has gone. Children cross to the vans and rickshaws on the other side.",
    added: "the school gate, the children and the overtaking",
    budget: 8, night: false, half: 5.4, median: 0, gap: 0, seed: 11,
    lanes: [{ dir: 1, n: -2.6, every: 3.1, speed: 11, mix: TOWN }, { dir: -1, n: 2.6, every: 3.1, speed: 11, mix: TOWN }],
    dangers: [
      { id: "A", kind: "cross", name: "Children cross at the gate and drivers do not slow down", s: -6, spread: 5, count: 9, dir: 0 },
      { id: "B", kind: "cross", name: "Parked rickshaws hide children who step out", s: 24, spread: 3, count: 5, dir: -1 },
      { id: "C", kind: "headon", name: "Impatient drivers pull out past the gate", s: -30, spread: 6, count: 4, dir: 0 },
    ],
    fixes: ["raised", "island", "humps", "zone", "fence", "camera", "barrier"],
    spots: [
      { id: "r1", kind: "road", s: -34, n: 0, name: "road before the school", takes: ["raised", "island", "humps"] },
      { id: "r2", kind: "road", s: -6, n: 0, name: "road at the school gate", takes: ["raised", "island", "humps"] },
      { id: "r3", kind: "road", s: 24, n: 0, name: "road at the parked rickshaws", takes: ["raised", "island", "humps"] },
      { id: "p1", kind: "side", s: -20, n: -7.6, name: "school side, before the gate", takes: ["zone", "fence", "camera", "barrier"] },
      { id: "p2", kind: "side", s: 9, n: -7.6, name: "school side, after the gate", takes: ["zone", "fence", "camera", "barrier"] },
    ],
    no: { barrier: "No vehicle leaves the road here, so there is nothing to hold." },
  },
  {
    id: "bazaar", slug: "m-9-ahsanabad", title: "The bazaar on the highway",
    story: "Shops grew along a fast road. Buses, dumpers, motorcycles and shoppers share it.",
    added: "the shops, the bus stop and the people crossing",
    budget: 10, night: false, half: 9.9, median: 0, gap: 0, seed: 23,
    lanes: [
      { dir: 1, n: -6.9, every: 2.7, speed: 11, mix: HIGHWAY }, { dir: 1, n: -2.6, every: 4.4, speed: 13, mix: { car: 5, van: 2 } },
      { dir: -1, n: 2.6, every: 4.4, speed: 13, mix: { car: 5, van: 2 } }, { dir: -1, n: 6.9, every: 2.7, speed: 11, mix: HIGHWAY },
    ],
    dangers: [
      { id: "A", kind: "cross", name: "Shoppers cross four fast lanes with nowhere to wait", s: -14, spread: 6, count: 9, dir: 0 },
      { id: "B", kind: "stop", name: "Buses and vans stop in the lane to pick people up", s: 20, spread: 3, count: 4, dir: -1 },
      { id: "C", kind: "squeeze", name: "Trucks pass motorcycles with no room to spare", s: 4, spread: 20, count: 5, dir: 0 },
    ],
    fixes: ["raised", "island", "humps", "bay", "bikelane", "fence", "lights"],
    spots: [
      { id: "r1", kind: "road", s: -14, n: 0, name: "road at the fruit market", takes: ["raised", "island", "humps"] },
      { id: "r2", kind: "road", s: 10, n: 0, name: "road before the bus stop", takes: ["raised", "island", "humps"] },
      { id: "r3", kind: "road", s: 34, n: 0, name: "road after the shops", takes: ["raised", "island", "humps"] },
      { id: "p1", kind: "side", s: -28, n: -12, name: "front of the shops", takes: ["bay", "fence", "lights"] },
      { id: "p2", kind: "side", s: 20, n: 12, name: "bus stop", takes: ["bay", "fence", "lights"] },
      { id: "l1", kind: "line", s: 0, n: 11.4, name: "both road edges", takes: ["bikelane"] },
    ],
    no: { lights: "This is the middle of the day. Lights change little." },
  },
  {
    id: "bend", slug: "n-35-tehsil-pattan", title: "The bend above the river",
    story: "Rain on the Karakoram Highway. The road turns, and the edge has nothing on it.",
    added: "the shape of the bend and the drivers who cut it",
    budget: 8, night: false, half: 5.2, median: 0, gap: 0, seed: 37,
    lanes: [
      { dir: 1, n: -2.6, every: 3.2, speed: 10.5, mix: { car: 4, van: 3, bus: 2, truck: 4, tanker: 1 } },
      { dir: -1, n: 2.6, every: 3.4, speed: 10, mix: { car: 4, van: 3, bus: 2, truck: 4 } },
    ],
    dangers: [
      { id: "A", kind: "drift", name: "Vehicles slide wide in the wet and reach the drop", s: 3, spread: 7, count: 8, dir: 1 },
      { id: "B", kind: "headon", name: "Drivers cut the corner into oncoming traffic", s: 0, spread: 16, count: 7, dir: -1 },
      { id: "C", kind: "drift", name: "The road edge is broken after the bend", s: 32, spread: 3, count: 4, dir: 1 },
    ],
    fixes: ["barrier", "skid", "rumble", "lines", "median", "humps", "lights"],
    spots: [
      { id: "p1", kind: "side", s: -27, n: -7.4, name: "river side, before the bend", takes: ["barrier", "lights"] },
      { id: "p2", kind: "side", s: 3, n: -7.4, name: "river side, on the bend", takes: ["barrier", "lights"] },
      { id: "p3", kind: "side", s: 32, n: -7.4, name: "river side, after the bend", takes: ["barrier", "lights"] },
      { id: "r1", kind: "road", s: -16, n: 0, name: "road going into the bend", takes: ["skid", "humps"] },
      { id: "r2", kind: "road", s: 14, n: 0, name: "road coming out of the bend", takes: ["skid", "humps"] },
      { id: "l1", kind: "line", s: -34, n: 0, name: "centre line", takes: ["median", "rumble", "lines"] },
      { id: "l2", kind: "line", s: 35, n: 5, name: "edge line", takes: ["rumble", "lines"] },
    ],
    no: { lights: "It is daytime. Drivers can see. They cannot hold the road." },
  },
  {
    id: "uturn", slug: "n-5-malir-halt", title: "The gap in the median",
    story: "Karachi, on the N-5. Tankers, dumpers and motorcycles, and one gap where everyone turns.",
    added: "the U-turn gap and the people crossing",
    budget: 10, night: false, half: 10.9, median: 1, gap: 11, seed: 58,
    lanes: [
      { dir: 1, n: -7.9, every: 2.8, speed: 11, mix: { truck: 4, tanker: 3, bike: 10, van: 2, rickshaw: 1 } }, { dir: 1, n: -3.6, every: 4.4, speed: 13, mix: { car: 6, van: 1 } },
      { dir: -1, n: 3.6, every: 4.4, speed: 13, mix: { car: 6, van: 1 } }, { dir: -1, n: 7.9, every: 2.8, speed: 11, mix: { truck: 4, tanker: 3, bike: 10, van: 2, rickshaw: 1 } },
    ],
    dangers: [
      { id: "A", kind: "turn", name: "Cars swing round in front of fast traffic", s: 0, spread: 0, count: 4, dir: 0 },
      { id: "B", kind: "squeeze", name: "Tankers and dumpers crowd motorcycles at the edge", s: 0, spread: 26, count: 9, dir: 0 },
      { id: "C", kind: "cross", name: "People run across from the bus stop", s: 31, spread: 4, count: 5, dir: 0 },
    ],
    fixes: ["pocket", "median", "bikelane", "humps", "camera", "island", "lines"],
    spots: [
      { id: "g1", kind: "road", s: 0, n: 0, name: "gap in the median", takes: ["pocket", "median"] },
      { id: "r1", kind: "road", s: -22, n: 0, name: "road before the gap", takes: ["humps", "island"] },
      { id: "r2", kind: "road", s: 31, n: 0, name: "road at the bus stop", takes: ["humps", "island"] },
      { id: "p1", kind: "side", s: -14, n: -13, name: "roadside before the gap", takes: ["camera"] },
      { id: "p2", kind: "side", s: 18, n: 13, name: "roadside after the gap", takes: ["camera"] },
      { id: "l1", kind: "line", s: -34, n: 12.4, name: "both road edges", takes: ["bikelane", "lines"] },
    ],
    no: { lines: "Drivers can see the lanes here. They choose to crowd each other." },
  },
  {
    id: "fog", slug: "m-2-ghalapur-bangla", title: "Night fog on the motorway",
    story: "January on the M-2. Fast cars, slow trucks, and a canal beside the road that nobody can see.",
    added: "the slow trucks and the second soft edge",
    budget: 9, night: true, half: 13.4, median: 2.8, gap: 0, seed: 71,
    lanes: [
      { dir: 1, n: -9.7, every: 2.9, speed: 13, mix: { truck: 5, tanker: 1, bus: 2, van: 2, car: 3 } }, { dir: 1, n: -5.3, every: 3.4, speed: 19, mix: { car: 6, van: 2, bus: 1 } },
      { dir: -1, n: 5.3, every: 3.4, speed: 19, mix: { car: 6, van: 2, bus: 1 } }, { dir: -1, n: 9.7, every: 2.9, speed: 13, mix: { truck: 5, tanker: 1, bus: 2, van: 2, car: 3 } },
    ],
    dangers: [
      { id: "A", kind: "rear", name: "Drivers see the slow truck ahead too late", s: -4, spread: 20, count: 9, dir: 0 },
      { id: "B", kind: "drift", name: "Drivers lose the road edge beside the canal", s: 20, spread: 8, count: 7, dir: 1 },
      { id: "C", kind: "drift", name: "Drivers drift off the far edge", s: -26, spread: 6, count: 4, dir: -1 },
    ],
    fixes: ["barrier", "rumble", "lines", "lights", "camera", "shoulder", "humps"],
    spots: [
      { id: "p1", kind: "side", s: -20, n: -16, name: "canal side, on the left", takes: ["barrier", "lights", "camera"] },
      { id: "p2", kind: "side", s: 20, n: -16, name: "canal side, at the bridge", takes: ["barrier", "lights", "camera"] },
      { id: "p3", kind: "side", s: -26, n: 16, name: "far side", takes: ["barrier", "lights", "camera"] },
      { id: "r1", kind: "road", s: 0, n: -7.5, name: "road surface", takes: ["humps"] },
      { id: "l1", kind: "line", s: 35, n: -12.6, name: "edge lines", takes: ["rumble", "lines"] },
      { id: "l2", kind: "line", s: 8, n: 15, name: "outside the edge lines", takes: ["rumble", "shoulder"] },
    ],
    no: { humps: "Nobody puts humps on a motorway. At this speed they are a new danger." },
  },
];
