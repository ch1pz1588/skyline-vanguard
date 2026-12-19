import test from 'node:test';
import assert from 'node:assert/strict';
import { ResScaler } from '../../src/core/resscale.js';

const run = (r, dt, secs, target = 1 / 72) => { let s = r.scale; for (let t = 0; t < secs; t += dt) s = r.update(dt, target); return s; };
test('auto resolution: steady full-rate frames keep full resolution', () => { const r = new ResScaler(); assert.equal(run(r, 1 / 72, 20), 1); });
test('auto resolution: missed frames lower it step by step, never below the floor', () => {
  const r = new ResScaler(); const s1 = run(r, 1 / 36, 1.2); assert.ok(s1 < 1 && s1 >= 0.8, 'dropped within about a second: ' + s1);
  assert.equal(run(r, 1 / 36, 60), 0.7);
});
test('auto resolution: it climbs back when frames are on time again, but not straight back to the level that was too much', () => {
  const r = new ResScaler(); run(r, 1 / 36, 1.2); run(r, 1 / 72, 2); const low = r.scale; const s = run(r, 1 / 72, 30); assert.ok(low < 1 && s > low && s < 1, `climbed from ${low} to ${s}, below 1`);
  assert.equal(run(r, 1 / 72, 120), 1, 'after a minute of good frames it may try full resolution again');
});
test('auto resolution: a pause or one long hitch changes nothing', () => { const r = new ResScaler(); r.update(0.3, 1 / 72); r.update(0, 1 / 72); assert.equal(r.scale, 1); });
