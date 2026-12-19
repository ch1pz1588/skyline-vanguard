// Deterministic physics test of the Tether swing: fixed-step simulation driven by scripted controller input (no XR runtime needed).
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
const qPitch = (deg) => { const a = deg * Math.PI / 360; return [Math.sin(a), 0, 0, Math.cos(a)]; }; // +deg = aim up
const inj = (o) => t.page.evaluate((o) => { window.__SV.game.input.inject = o; }, o);
const step = (n) => t.page.evaluate((n) => window.__SV.step(n), n);
const st = () => t.page.evaluate(() => { const g = window.__SV.game, s = window.__SV.state(), h = g.hero; const L = h.lines[1]; s.line = [L.on, L.attached, +L.len.toFixed(1), L.anchor.toArray().map((v) => +v.toFixed(1))]; s.rope = L.attached ? +g.player.c.distanceTo(L.anchor).toFixed(2) : null; return s; });
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const base = (right = {}, left = {}) => ({ head, left: { p: [-0.25, 1.2, -0.3], q: [0, 0, 0, 1], ...left }, right: { p: [0.25, 1.2, -0.3], q: [0, 0, 0, 1], ...right } });
await t.page.evaluate(() => window.__SV.start('threadrunner', 'patrol'));
await step(2); let s = await st(); console.log('start', JSON.stringify(s));
await inj(base({}, { sy: 1 }));
for (let i = 0; i < 200; i++) { await step(2); s = await st(); if (s.pos[1] < 124) break; }
console.log('stepped off the roof:', JSON.stringify(s.pos), 'grounded', s.grounded);
await inj(base({}, { sy: 0 }));
// keep falling until a taller building face is ahead, then aim the right hand at a point on it (above us) and squeeze the trigger
let aim = null;
for (let i = 0; i < 300 && !aim; i++) {
  await step(2);
  aim = await t.page.evaluate(() => {
    const g = window.__SV.game, o = g.rig.hands[1].pos, col = g.collision; let best = null, bestScore = -1e9;
    for (let yd = -60; yd <= 60; yd += 5) for (let pd = -5; pd <= 40; pd += 5) {
      const yw = yd * Math.PI / 180, pt = pd * Math.PI / 180; const d = [Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)];
      const h = col.raycast(o.x, o.y, o.z, d[0], d[1], d[2], 90); if (!h || h.t < 14 || h.t > 60 || h.y < o.y - 2 || h.i < 0) continue;
      const score = -Math.abs(h.t - 28) - Math.abs(yd) * 0.1; if (score > bestScore) { bestScore = score; best = { d, t: h.t, hit: [h.x, h.y, h.z] }; }
    }
    if (!best) return null;
    const c = Math.cos(-g.rig.yaw), sn = Math.sin(-g.rig.yaw); const lx = best.d[0] * c + best.d[2] * sn, lz = -best.d[0] * sn + best.d[2] * c;
    return { dir: [lx, best.d[1], lz], dist: +best.t.toFixed(1), hit: best.hit.map((v) => +v.toFixed(1)), at: [o.x, o.y, o.z].map((v) => +v.toFixed(1)) };
  });
}
console.log('aiming at', JSON.stringify(aim));
const qFromDir = (d) => { // rotation taking -Z to d
  const [x, y, z] = d; const from = [0, 0, -1]; const dot = from[0] * x + from[1] * y + from[2] * z; const cx = from[1] * z - from[2] * y, cy = from[2] * x - from[0] * z, cz = from[0] * y - from[1] * x;
  const w = 1 + dot; const l = Math.hypot(cx, cy, cz, w); return [cx / l, cy / l, cz / l, w / l];
};
const aimQ = qFromDir(aim.dir);
await inj(base({ q: aimQ, trigger: 1 }));
let maxSp = 0, minY = 1e9, maxViol = -1e9; const rows = [];
for (let i = 0; i < 60; i++) {
  await step(6); s = await st(); maxSp = Math.max(maxSp, s.speed); minY = Math.min(minY, s.pos[1]); if (await t.page.evaluate(() => { const g = window.__SV.game; return g.collision.inside(g.player.c.x, g.player.c.y, g.player.c.z, 0); })) { console.log('INSIDE A BUILDING at', JSON.stringify(s.pos)); }
  if (s.rope !== null) maxViol = Math.max(maxViol, s.rope - s.line[2]);
  if (i % 6 === 0) rows.push(`t=${(i * 6 / 72).toFixed(2)} pos=${s.pos} v=${s.vel} sp=${s.speed} line=${JSON.stringify(s.line)} rope=${s.rope}`);
}
console.log(rows.join('\n')); console.log('maxSpeed', maxSp, 'minY', minY, 'max rope overshoot (m):', maxViol.toFixed(3));
const before = await st(); await inj(base({ q: aimQ, trigger: 0 })); await step(2); const after = await st();
console.log('release: speed', before.speed, '->', after.speed, 'line on:', after.line[0]);
await step(72); s = await st(); console.log('1 s after release', JSON.stringify(s));
await t.page.waitForTimeout(300);
await t.page.screenshot({ path: '/tmp/claude-0/s/024235900649/scratchpad/swing.png' });
const bad = t.errors.concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource/.test(l)));
console.log('page errors:', bad.slice(0, 5)); await t.close();
