import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCity, CITY, LANDMARKS, randomStreetPoint } from '../../src/world/citygen.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { Rng } from '../../src/core/util.js';

const city = generateCity();
const world = new CollisionWorld();
for (const b of city.boxes) world.add(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b);

test('city is deterministic for a given seed (needed so friends share one world)', () => {
  const a = generateCity(1337), b = generateCity(1337);
  assert.equal(a.boxes.length, b.boxes.length);
  assert.deepEqual(a.boxes[17], b.boxes[17]);
  assert.notEqual(generateCity(7).boxes.length + JSON.stringify(generateCity(7).boxes[5]), a.boxes.length + JSON.stringify(a.boxes[5]));
});
test('every box is valid (min < max on every axis) and sane in size', () => {
  assert.ok(city.boxes.length > 150 && city.boxes.length < 700, 'box count ' + city.boxes.length);
  for (const b of city.boxes) { assert.ok(b.x1 > b.x0 && b.y1 > b.y0 && b.z1 > b.z0, JSON.stringify(b)); assert.ok(b.y1 < 260); }
});
test('HQ tower roof is where the launch pad expects it', () => {
  const hq = city.boxes.find((b) => b.kind === 'hq');
  assert.equal(hq.y1, CITY.HQ_ROOF); assert.equal(LANDMARKS.launch.y, CITY.HQ_ROOF);
  assert.ok(Math.abs(LANDMARKS.launch.z) < 15);
});
test('ray from the HQ roof straight down hits the roof, not the ground', () => {
  const h = world.raycast(0, 140, 0, 0, -1, 0, 500); assert.ok(h); assert.ok(Math.abs(h.y - CITY.HQ_ROOF) < 1e-3); assert.equal(h.ny, 1);
});
test('ray along a street at 2 m height hits nothing for a long way (streets are open)', () => {
  const h = world.raycast(-300, 2, 36, 1, 0, 0, 600); assert.equal(h, null);
});
test('ray into a building reports a wall normal facing back at the shooter', () => {
  const b = city.boxes.find((q) => q.kind === 'bld' && q.y1 > 40);
  const cy = Math.min(b.y1 - 5, 30), cz = (b.z0 + b.z1) / 2;
  const h = world.raycast(b.x0 - 30, cy, cz, 1, 0, 0, 100);
  assert.ok(h); assert.equal(h.nx, -1);
});
test('pushSphere lands on ground and on roofs, and slides out of walls', () => {
  const c = { x: 0, y: -1, z: 36 }; const m = world.pushSphere(c, 0.3); assert.ok(m & 1); assert.ok(Math.abs(c.y - 0.3) < 1e-6);
  const r = { x: 3, y: CITY.HQ_ROOF + 0.1, z: 3 }; world.pushSphere(r, 0.3); assert.ok(r.y >= CITY.HQ_ROOF + 0.3 - 1e-6);
  const b = city.boxes.find((q) => q.kind === 'bld' && q.y1 > 30); const w = { x: b.x0 + 0.1, y: 10, z: (b.z0 + b.z1) / 2 };
  const m2 = world.pushSphere(w, 0.4); assert.ok(m2 & 2); assert.ok(w.x <= b.x0 - 0.39);
});
test('groundHeight finds roofs', () => { assert.equal(world.groundHeight(0, 0, CITY.HQ_ROOF + 1), CITY.HQ_ROOF); assert.equal(world.groundHeight(0, 36, 5), 0); });
test('street points are never inside buildings', () => {
  const rng = new Rng(5);
  for (let i = 0; i < 300; i++) { const p = randomStreetPoint(rng, rng.range(-250, 250), rng.range(-250, 250), 60); assert.ok(!world.inside(p.x, 1.5, p.z), JSON.stringify(p)); }
});
