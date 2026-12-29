import type { Crash } from "./data";

export type Fix = { name: string; why: string; effect: string; url: string };
const road = (slug: string) => `https://toolkit.irap.org/safer-road-treatments/${slug}/`;
const F = {
  barrier: { name: "Roadside safety barriers", effect: "40–60% fewer casualties", url: road("roadside-safety-barriers") },
  median: { name: "A median between directions", effect: "60% or more fewer casualties", url: road("median") },
  shoulder: { name: "Paved shoulder", effect: "25–40% fewer casualties", url: road("paved-shoulder") },
  motorcycle: { name: "Separate motorcycle lane", effect: "25–40% fewer casualties", url: road("motorcycle-lanes") },
  raised: { name: "Raised pedestrian crossing", effect: "40–60% fewer casualties", url: road("pedestrian-crossing-raised") },
  footpath: { name: "Footpath beside the road", effect: "40–60% fewer casualties", url: road("pedestrian-footpath") },
  calm: { name: "Speed management and traffic calming", effect: "25–40% fewer casualties", url: road("speed-management-and-traffic-calming") },
  rumble: { name: "Rumble strips", effect: "10–25% fewer casualties", url: road("rumble-strips") },
  delineation: { name: "Clear lane lines, posts and reflectors", effect: "10–25% fewer casualties", url: road("delineation") },
  skid: { name: "Better skid resistance", effect: "25–40% fewer casualties", url: road("skid-resistance") },
  overtaking: { name: "Overtaking lane (2+1 road)", effect: "25–40% fewer casualties", url: road("overtaking-lane-and-2-plus-1-road") },
  vehicles: { name: "Vehicle safety inspections", effect: "60% or more fewer casualties", url: "https://toolkit.irap.org/safer-vehicle-treatments/motor-vehicle-standards/" },
};

/** Match the crash pattern at one place to treatments in the iRAP Road Safety Toolkit. */
export function fixesFor(rows: Crash[]): Fix[] {
  const has = (v: string) => rows.filter((c) => c.vehicles.includes(v)).length;
  const cause = (...names: string[]) => rows.filter((c) => c.cause && names.includes(c.cause)).length;
  const out: Fix[] = [];
  const add = (key: keyof typeof F, why: string) => { if (!out.some((f) => f.name === F[key].name)) out.push({ ...F[key], why }); };
  if (cause("ravine")) add("barrier", "Vehicles left the road and fell here.");
  if (cause("wrong way", "overtaking")) { add("median", "Reports mention overtaking or driving on the wrong side."); add("overtaking", "It gives drivers a safe place to pass."); }
  if (has("pedestrian")) { add("raised", "People on foot were hit here."); add("footpath", "It keeps people off the carriageway."); }
  if (has("motorcycle") + has("rickshaw")) add("motorcycle", "Motorcycles or rickshaws were hit by larger vehicles.");
  if (cause("fog")) { add("delineation", "Reports mention fog. Drivers need to see the edge of the road."); add("rumble", "Drivers feel the edge even when they cannot see it."); }
  if (cause("wet or slippery road")) add("skid", "Reports mention rain or skidding.");
  if (cause("driver asleep")) add("rumble", "Reports mention a sleeping driver. Strips wake drivers who drift.");
  if (cause("brake failure", "tyre burst")) add("vehicles", "Reports mention failed brakes or a burst tyre.");
  if (cause("speeding")) add("calm", "Reports mention speeding.");
  if (!out.length || (has("truck") && has("car") && out.length < 3)) add("shoulder", "It gives broken-down and slow vehicles room to stop off the lane.");
  if (out.length < 2) add("calm", "Lower speeds make every kind of crash less deadly.");
  return out.slice(0, 5);
}
