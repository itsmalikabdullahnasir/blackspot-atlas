// Can you stop? The physics, the picture and the balance: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { DIPPED, FULL, GRIP, Pilot, ROAD_REACTION, STRETCHES, Sim, braking, closest, fair, fastest, inLight, kmh, marks, median, ms, picture, run, speedAfter, stopping, timeFor } from "../src/lib/brake.ts";

const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why ?? ""} ${a} is not near ${b}`);

test("stopping distances match the tables of Queensland's transport authority", () => {
  // km/h, metres on a dry road, metres on a wet road
  for (const [v, dry, wet] of [[40, 26, 30], [60, 45, 54], [80, 69, 85], [100, 98, 122], [110, 113, 143]]) {
    near(stopping(ms(v), GRIP.dry, ROAD_REACTION), dry, 1.5, `dry ${v}`);
    near(stopping(ms(v), GRIP.wet, ROAD_REACTION), wet, 2.5, `wet ${v}`);
  }
});
test("a loaded truck needs about 10 m more from 60 km/h and almost 30 m more from 100 km/h", () => {
  const more = (v) => braking(ms(v), GRIP.truck) - braking(ms(v), GRIP.dry);
  near(more(60), 10, 0.5); near(more(100), 28.5, 1.5);
});
test("the fastest safe speed stops exactly at the edge of the light", () => {
  for (const grip of Object.values(GRIP)) for (const light of [DIPPED, FULL]) for (const r of [0.4, 0.9, 1.5]) {
    const v = fastest(light, grip, r);
    near(stopping(v, grip, r), light, 1e-6);
    near(speedAfter(v, light, grip, r), 0, 1e-3);
    assert.ok(speedAfter(v + 3, light, grip, r) > 3, "a little faster leaves a lot of speed");
  }
});
test("the driven car stops where the sum says", () => {
  const sim = new Sim({ ...STRETCHES[0], hazards: 0 }, 1);
  while (sim.v < 25) sim.step({ go: true, brake: false });
  const s = sim.s, v = sim.v;
  while (sim.v > 0) sim.step({ go: false, brake: true });
  near(sim.s - s, braking(v, GRIP.dry), 0.3);
});
test("the same night plays the same way twice", () => {
  const go = () => run(new Sim(STRETCHES[1], 9), new Pilot("sensible", 0.6, 4));
  const a = go(), b = go();
  assert.equal(a.t, b.t); assert.equal(a.done, b.done); assert.deepEqual(a.events, b.events);
});
test("the reaction time is measured from the moment the thing is lit", () => {
  for (const wait of [0.4, 0.8]) for (let seed = 1; seed < 8; seed++) {
    const sim = new Sim(STRETCHES[0], seed);
    while (!sim.events.length) sim.step({ go: sim.v < 24, brake: false });
    const seen = sim.t;
    while (sim.t < seen + wait) sim.step({ go: true, brake: false });
    while (sim.v > 0 && sim.done === "no") sim.step({ go: false, brake: true });
    near(sim.events[0].reaction, wait, 0.03);
    assert.equal(fair(sim.events[0]), sim.events[0].gap < 100, "far away there is time to wait, so it is not a reaction");
  }
});
test("a steady driver who stays within the light is never too fast to stop, whatever the night", () => {
  for (const stretch of STRETCHES) {
    let hit = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const sim = run(new Sim(stretch, seed), new Pilot("timid", 0.6, seed));
      assert.notEqual(sim.done, "no", "nobody gets stuck");
      if (sim.done === "hit") hit++;
    }
    assert.equal(hit, 0, stretch.id);
  }
});
test("the drawn picture agrees with what happened", () => {
  let hits = 0, stops = 0;
  for (const stretch of STRETCHES) for (let seed = 1; seed <= 12; seed++) for (const style of ["lazy", "sensible"]) {
    const sim = run(new Sim(stretch, seed), new Pilot(style, 0.6, seed)), events = sim.report();
    if (sim.done === "hit") { hits++; assert.equal(events[closest(events)].end, "hit"); assert.ok(sim.v > 0); assert.equal(marks(sim), 0, "nothing is earned"); }
    for (const e of events) {
      const p = picture(e, stretch.grip, 0.7);
      assert.ok(p.slower.v <= p.you.v && p.slower.stop <= p.you.stop + 1e-6 || e.end === "stopped");
      assert.ok(p.you.foot <= p.you.stop + 1e-6);
      if (e.end === "stopped") { stops++; assert.ok(p.you.stop <= p.thing + 0.6, `${stretch.id} ${seed} ${e.kind} ${p.you.stop} ${p.thing}`); }
      if (e.end === "hit") { assert.ok(p.you.left > 0); assert.equal(p.never, e.brakeS === null); if (!p.never) assert.ok(p.you.stop >= p.thing); }
    }
  }
  assert.ok(hits > 10 && stops > 30);
});
test("balance: sensible wins clearly but not always, lazy and random lose, too slow is late", () => {
  let all = 0;
  for (const stretch of STRETCHES) {
    const N = 24, score = {}, there = {};
    for (const style of ["sensible", "lazy", "random", "timid"]) {
      score[style] = there[style] = 0;
      for (let seed = 1; seed <= N; seed++) {
        const sim = run(new Sim(stretch, seed, 0.6, timeFor(stretch, seed)), new Pilot(style, 0.6, seed));
        score[style] += marks(sim) / N; there[style] += Number(sim.done === "arrived") / N;
        if (style === "timid") assert.ok(sim.left < 0, "38 km/h all the way is always late");
      }
    }
    assert.ok(score.sensible > score.lazy + 0.9 && score.sensible > score.random + 0.9, `${stretch.id} ${JSON.stringify(score)}`);
    assert.ok(there.sensible > 0.7 && score.sensible > score.timid + 0.2, `${stretch.id} ${JSON.stringify(there)}`);
    all += there.sensible / STRETCHES.length;
  }
  assert.ok(all < 0.99, "even a sensible driver is caught out now and then");
});
test("small helpers", () => {
  assert.equal(median([]), null); assert.equal(median([3, 1, 2]), 2); assert.equal(median([1, 2]), 1.5);
  assert.equal(Math.round(kmh(ms(50))), 50);
  assert.equal(inLight(new Sim(STRETCHES[0], 1)), 1);
});
