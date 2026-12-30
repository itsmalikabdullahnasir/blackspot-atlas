// The night drive's road: npm test
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { layOut, stopAt } from "../src/lib/drive.ts";

const file = new URL("../public/data/drives.json", import.meta.url);
const drives = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const crashes = existsSync(file) ? JSON.parse(readFileSync(new URL("../src/generated/crashes.json", import.meta.url), "utf8")) : [];
const killed = (id) => crashes.find((c) => c.id === id).deaths;

test("kilometres and drawn metres turn into each other and never run backwards", { skip: !crashes.length }, () => {
  for (const [ref, route] of Object.entries(drives)) {
    const way = layOut(route, killed);
    let last = -1;
    for (let s = 0; s <= way.length; s += 7) { const km = way.toKm(s); assert.ok(km >= last, ref); last = km; }
    assert.equal(way.toKm(0), 0);
    assert.ok(Math.abs(way.toKm(way.length) - route.km) < 1e-6);
    route.stops.forEach((s, i) => assert.ok(Math.abs(way.toKm(way.at[i]) - s.km) < 1e-6));
  }
});
test("there is exactly one lamp for each person killed", { skip: !crashes.length }, () => {
  for (const route of Object.values(drives)) {
    const way = layOut(route, killed);
    assert.equal(way.lamps.length, route.stops.reduce((n, s) => n + killed(s.id), 0));
    way.lamps.forEach((l, i) => assert.ok(!i || l.s > way.lamps[i - 1].s));
  }
});
test("the board shows the crash whose sign is in the headlights", { skip: !crashes.length }, () => {
  const way = layOut(drives["N-5"], killed);
  assert.equal(stopAt(way, 0), -1);
  way.at.forEach((s, i) => assert.equal(stopAt(way, s), i));
});
