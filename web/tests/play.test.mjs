// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVELS } from "../src/lib/play/levels.ts";
import { FIXES, bestPlan, cost, events, misses, random } from "../src/lib/play/rules.ts";
import { Sim } from "../src/lib/play/sim.ts";

/** Random plans that fit the money. */
function plans(level, count) {
  const rnd = random(5);
  return Array.from({ length: count }, () => {
    const plan = {};
    let money = level.budget;
    for (const spot of level.spots) {
      const fix = spot.takes[Math.floor(rnd() * spot.takes.length)];
      if (rnd() < 0.4 || FIXES[fix].cost > money) continue;
      plan[spot.id] = fix;
      money -= FIXES[fix].cost;
    }
    return plan;
  });
}

for (const level of LEVELS) {
  test(`${level.id}: money forces a choice and the best plan helps a lot`, () => {
    const all = level.spots.reduce((a, s) => a + Math.max(...s.takes.map((f) => FIXES[f].cost)), 0);
    assert.ok(all > level.budget, "the money does not buy everything");
    const best = bestPlan(level);
    const before = misses(level, {}).length;
    assert.ok(before >= 15 && before <= events(level).length);
    assert.ok(cost(best.plan) <= level.budget);
    assert.ok(misses(level, best.plan).length <= before * 0.6);
  });

  test(`${level.id}: a fix never makes a road worse`, () => {
    const before = new Set(misses(level, {}).map((e) => e.i));
    for (const plan of plans(level, 40)) for (const e of misses(level, plan)) assert.ok(before.has(e.i));
  });

  test(`${level.id}: the traffic shows exactly what the rules decide, and nobody is hit`, () => {
    for (const plan of [{}, bestPlan(level).plan, ...plans(level, 6)]) {
      const sim = new Sim(level, plan);
      let n = 0;
      while (!sim.done && sim.t < 120) {
        sim.step();
        if (n++ % 6) continue;
        for (const p of sim.people) if (p.state === "cross") for (const c of sim.cars) assert.ok(!(Math.abs(p.s - c.s) < c.len / 2 && Math.abs(p.n - c.n) < c.wid / 2), `${c.type} at ${sim.t.toFixed(1)} s`);
      }
      assert.ok(sim.done, "the run ends");
      assert.equal(sim.marks.length, misses(level, plan).length, JSON.stringify(plan));
    }
  });
}
