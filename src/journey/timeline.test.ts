// node --test src/journey/timeline.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { seconds, pace, STOPS, LENGTH, SEC, worldAt, entrance, spans, stop, nextStop, onQuad, quadToUnit } from "./timeline.ts";

test("clip time never runs backwards while scrolling on", () => {
  for (const w of ["west", "glitch", "nest"] as const) for (let p = 0, last = -1; p <= LENGTH; p += 0.01) { const s = seconds(w, p); assert.ok(s >= last - 1e-9, `${w} at ${p}`); last = s; }
});
test("footage runs at the speed it was recorded", () => {
  for (const [a, b, w] of [["title", "book", "west"], ["still", "n1", "nest"], ["n1", "n2", "nest"], ["n2", "n3", "nest"], ["n3", "n4", "nest"], ["c3", "room", "glitch"]] as const) {
    const p = (stop(a).at + stop(b).at) / 2, dt = 0.05;
    assert.ok(Math.abs((seconds(w, p + pace(p, 1) * dt) - seconds(w, p)) / dt - 1) < 0.01, `${a} to ${b}`);
  }
});
test("stops are in order and each clip is at the second it promises", () => {
  STOPS.forEach((s, i) => assert.ok(!i || s.at > STOPS[i - 1].at));
  for (const id of ["title", "book"] as const) assert.equal(seconds("west", stop(id).at), SEC[id]);
  for (const id of ["still", "n1", "n2", "n3", "n4"] as const) assert.ok(Math.abs(seconds("nest", stop(id).at) - SEC[id]) < 1e-9);
  let p = 0, seen = 1; while (nextStop(p, 1)) { p = nextStop(p, 1)!.at; seen++; } assert.equal(seen, STOPS.length);
  while (nextStop(p, -1)) p = nextStop(p, -1)!.at; assert.equal(p, 0);
});
test("menu entrances land in their world, transitions do not overlap", () => {
  for (const w of ["west", "city", "armoury", "nest", "camp"] as const) assert.equal(worldAt(entrance(w)), w);
  for (const s of STOPS) assert.equal(worldAt(s.at), s.world, s.id);
  const s = Object.values(spans); for (let i = 1; i < s.length; i++) assert.ok(s[i][0] >= s[i - 1][1]);
});
test("a wall's corners map to the unit square, inside points stay in front", () => {
  const q = [100, 50, 400, 90, 380, 300, 80, 260] as const;
  const m = quadToUnit([...q]);
  const at = (x: number, y: number) => { const z = m[6] * x + m[7] * y + m[8]; assert.ok(z > 0); return [(m[0] * x + m[1] * y + m[2]) / z, (m[3] * x + m[4] * y + m[5]) / z]; };
  const want = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 4; i++) at(q[i * 2], q[i * 2 + 1]).forEach((v, j) => assert.ok(Math.abs(v - want[i][j]) < 1e-6));
  at(...onQuad([...q], 0.77, 0.3)).forEach((v, j) => assert.ok(Math.abs(v - [0.77, 0.3][j]) < 1e-6));
});
