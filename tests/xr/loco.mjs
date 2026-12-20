// Gorilla Tag movement (a port of GorillaLocomotion), driven with scripted hands and fixed-step physics:
// no legs (you rest on a short torso or stand on your hands), hands stick where they touch, pushing the ground moves you, a fast push
// jumps, walls are climbed by pushing down on them, the head can't enter walls, turning doesn't drag you, heroes' extras still work,
// and fingertips stand on the floor instead of sinking into it.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n); const st = () => ev(() => window.__SV.state());
let head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const hand = (o) => ({ p: [0, 1.3, -0.3], q: [0, 0, 0, 1], ...o });
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: hand({ p: [-0.25, 1.3, -0.3], ...left }), right: hand({ p: [0.25, 1.3, -0.3], ...right }) });
/** Move both hands from pose a to pose b over n frames (linear), stepping the game each frame. */
async function sweep(a, b, n, extra = {}) {
  for (let i = 1; i <= n; i++) { const f = i / n; const lerp = (u, v) => u.map((x, k) => x + (v[k] - x) * f); await inj({ ...extra, p: lerp(a[1], b[1]) }, { ...extra, p: lerp(a[0], b[0]) }); await step(1); }
}
const H = (y, z = -0.3, dx = 0.25) => [[-dx, y, z], [dx, y, z]]; // both hands at room height y
// (0.27.4: roaming demons are kept out of this suite. They now have moves that shove you, a Shuffler's head-butt and a Gloomwing's dive, and this suite measures your own movement only.)
await ev(() => window.__SV.start('monkey', 'patrol')); await ev(() => { const g = window.__SV.game; g.activities.ambT = 1e9; g.enemies.clear && g.enemies.clear(); }); await inj(); await step(3);
// find an open street spot next to a tall building's east wall
const spot = await ev(() => {
  const g = window.__SV.game, col = g.collision; for (const b of g.cityData.boxes) {
    if (b.y0 > 0.01 || b.y1 < 20 || b.z1 - b.z0 < 12) continue; const x = b.x1 + 0.9, z = (b.z0 + b.z1) / 2;
    let ok = true; for (let y = 0.3; y < 8; y += 0.5) for (let dx = 0.6; dx < 9; dx += 0.4) if (col.inside(b.x1 + dx, y, z, 0.35)) ok = false;
    if (ok) return { x, z, wallX: b.x1 };
  } return null;
});
check('found an open street next to a wall', !!spot, JSON.stringify(spot));
const place = (x, y, z, yaw = 0) => ev((a) => { const g = window.__SV.game; g.player.teleport(a[0], a[1], a[2], a[3]); g.player.vel.set(0, 0, 0); }, [x, y, z, yaw]);
const sx = spot.x + 6, sz = spot.z; // a little away from the wall
// ---- 1. no legs: hands up, the body rests on its short torso
await place(sx, 0, sz, 0); await inj(); await step(60); let s = await st();
check('no legs: with your hands up you rest on a short torso at your body height', s.grounded && !s.planted && Math.abs(s.pos[1] - s.rest) < 0.03 && s.rest > 0.44 && s.rest < 0.86, `head ${s.pos[1]} m above the street, body height ${s.rest}`);
// ---- 2. lower your hands slowly: they land on the street and hold you up (no jump)
await sweep(H(1.3), H(0.7), 60); await sweep(H(0.7), H(0.7), 30); s = await st();
check('hands on the ground hold your body up (stand on your hands)', s.planted && s.touch.every((x) => x === 'glued1') && Math.abs(s.pos[1] - 0.95) < 0.04 && s.speed < 0.2, `head ${s.pos[1]} touch ${s.touch} speed ${s.speed}`);
// ---- 3. push the ground back: the body moves forward; lift the hands: you keep going; then the torso slides to a stop
let s0 = await st(); await sweep(H(0.7, -0.35), H(0.7, -0.35), 4); await sweep(H(0.7, -0.35), H(0.7, 0.3), 14); let s1 = await st();
const pushed = s0.pos[2] - s1.pos[2]; check('pushing the ground back moves you forward (hand stays where it touched)', pushed > 0.55, `moved ${pushed.toFixed(2)} m`);
await sweep(H(0.7, 0.3), H(1.3, 0.3), 3); let s2 = await st(); check('lifting the hands keeps the momentum', s2.vel[2] < -1.5 && !s2.planted, JSON.stringify(s2.vel));
await inj(); await step(110); let s3 = await st(); check('resting on the torso, friction stops the slide', s3.speed < 0.3 && s3.grounded, `speed ${s3.speed}`);
// ---- 4. a quick push down is a jump (velocity x1.1, capped at 6.5 m/s)
await place(sx, 0, sz - 12, 0); await inj(); await step(30); await sweep(H(1.3), H(0.7), 40); await sweep(H(0.7), H(0.7), 20);
const y0 = (await st()).pos[1]; await sweep(H(0.7), H(0.32), 6); await sweep(H(0.32), H(1.3), 2);
let peak = y0, vmax = 0; for (let i = 0; i < 60; i++) { await step(1); const q = await st(); peak = Math.max(peak, q.pos[1]); vmax = Math.max(vmax, q.vel[1]); }
check('a fast push down launches you (jump)', peak - y0 > 0.8 && vmax <= 6.55, `rose ${(peak - y0).toFixed(2)} m, top speed ${vmax}`);
// ---- 5. a slow push does not launch (velocity below the limit decays while the hands still touch)
await place(sx, 0, sz - 12, 0); await inj(); await step(30); await sweep(H(1.3), H(0.7), 40); await sweep(H(0.7), H(0.55), 50); await sweep(H(0.55), H(0.55), 20);
const ys = (await st()).pos[1]; await sweep(H(0.55), H(1.3), 4); peak = ys; for (let i = 0; i < 40; i++) { await step(1); peak = Math.max(peak, (await st()).pos[1]); }
check('a slow push only lifts you; letting go after holding still is not a jump', peak - ys < 0.08, `rose ${(peak - ys).toFixed(2)} m`);
// ---- 6. walls (no grabbing in Gorilla Tag): resting a hand on a wall does not hold you; a quick stroke down the wall throws you up it
await place(spot.x - 0.3, 3, spot.z, Math.PI / 2); await inj(); await step(1); // facing -x, head 0.6 m from the wall, 3 m up
const wallP = H(1.45, -0.565, 0.2), wallD = H(0.95, -0.9, 0.2);
await sweep(H(1.45, -0.3, 0.2), wallP, 10); let w0 = await st(); await sweep(wallP, wallP, 30); let w1 = await st();
check('resting your hands on a wall does not hold you up', w1.pos[1] < w0.pos[1] - 0.25, `y ${w0.pos[1]} -> ${w1.pos[1]}`);
await place(spot.x - 0.3, 3, spot.z, Math.PI / 2); await inj(); await step(1);
await sweep(H(1.45, -0.3, 0.2), wallP, 10); w0 = await st(); await sweep(wallP, H(0.95, -0.66, 0.2), 8); await sweep(H(0.95, -0.66, 0.2), H(1.2, -0.3, 0.2), 2);
let wpk = w0.pos[1]; for (let i = 0; i < 40; i++) { await step(1); wpk = Math.max(wpk, (await st()).pos[1]); }
check('a quick stroke down the wall throws you up it (wall climbing)', wpk > w0.pos[1] + 0.5, `y ${w0.pos[1]} -> peak ${wpk.toFixed(2)}`);
// ---- 7. the head can't go into a wall: lean in and the world pushes you back
await place(spot.x + 0.15, 0, spot.z, Math.PI / 2); await inj(); await step(40);
for (let i = 1; i <= 24; i++) { head = { p: [0, 1.6, -i * 0.05], q: [0, 0, 0, 1] }; await inj(); await step(1); } let hw = await st(); head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
check('your head stays out of walls', hw.pos[0] > spot.wallX + 0.13, `head x ${hw.pos[0]} wall ${spot.wallX}`);
await inj(); await step(10);
// ---- 8. snap turning with hands planted does not drag you sideways
await place(sx, 0, sz - 20, 0); await inj(); await step(30); await sweep(H(1.3), H(0.7, -0.4), 40); await sweep(H(0.7, -0.4), H(0.7, -0.4), 15); let r0 = await st();
await inj({ sx: 1, p: [0.25, 0.7, -0.4] }, { p: [-0.25, 0.7, -0.4] }); await step(1); await inj({ p: [0.25, 0.7, -0.4] }, { p: [-0.25, 0.7, -0.4] }); await step(20); let r1 = await st();
check('snap turning with planted hands keeps you in place', Math.hypot(r1.pos[0] - r0.pos[0], r1.pos[2] - r0.pos[2]) < 0.12 && r1.speed < 0.5, `moved ${Math.hypot(r1.pos[0] - r0.pos[0], r1.pos[2] - r0.pos[2]).toFixed(2)} speed ${r1.speed}`);
// ---- 9. no stick walking unless the accessibility option is on
await place(sx, 0, sz, 0); await inj(); await step(20); const k0 = await st(); await inj({}, { sy: 1 }); await step(72); const k1 = await st();
check('left stick does not walk by default', Math.hypot(k1.pos[0] - k0.pos[0], k1.pos[2] - k0.pos[2]) < 0.15, `moved ${Math.hypot(k1.pos[0] - k0.pos[0], k1.pos[2] - k0.pos[2]).toFixed(2)} m`);
await ev(() => window.__SV.game.settings.set('stickMove', true)); await step(72); const k2 = await st(); await ev(() => window.__SV.game.settings.set('stickMove', false));
check('stick walking works when the accessibility option is on', Math.hypot(k2.pos[0] - k1.pos[0], k2.pos[2] - k1.pos[2]) > 1.5, `moved ${Math.hypot(k2.pos[0] - k1.pos[0], k2.pos[2] - k1.pos[2]).toFixed(2)} m`);
await inj(); await step(5);
// ---- 10. monkey at high speed touching the ground: Gorilla Tag caps you at the max jump speed (no superhero skim)
await place(sx, 0, sz + 30, 0); await inj(); await step(30); await ev(() => window.__SV.game.player.vel.set(0, 0, -20)); await sweep(H(0.7), H(0.7), 2); await sweep(H(0.7), H(1.3), 3); const m1 = await st();
check('monkey: hitting the ground at speed slows you to Gorilla Tag\'s max jump speed', m1.speed <= 6.6, `speed ${m1.speed}`);
// ---- 11. heroes: while a power carries you fast (a dash), hands skim the ground instead of stopping you
await ev(() => { const g = window.__SV.game; g.settings.set('unlockAll', true); g.transform('bastion', { instant: true }); }); await place(sx, 0, sz + 30, 0); await inj(); await step(30);
await ev(() => { const h = window.__SV.game.hero; h.dashA = { el: 'force' }; h.dashV.set(0, 0, -20); h.dashT = 0.4; h.dashHit = new Set(); });
await sweep(H(0.7), H(0.7), 10); const d1 = await st(); check('hero dash: hands skim the ground at speed', !d1.planted && d1.speed > 12, `speed ${d1.speed} planted ${d1.planted}`);
// ---- 12. wall-crawler (Threadrunner): grip on a wall hangs on, pull down to climb, let go to drop
await ev(() => window.__SV.game.transform('threadrunner', { instant: true })); await place(spot.x - 0.3, 6, spot.z, Math.PI / 2); await inj(); await step(1);
const wallG = H(1.45, -0.9, 0.2), wallGD = H(0.95, -0.9, 0.2);
await sweep(H(1.45, -0.3, 0.2), wallG, 3, { grip: 1 }); const c0 = await st(); await sweep(wallG, wallG, 72, { grip: 1 }); const c1 = await st();
check('Threadrunner: gripping a wall holds you up', c1.planted && Math.abs(c1.pos[1] - c0.pos[1]) < 0.06, JSON.stringify({ y0: c0.pos[1], y1: c1.pos[1], touch: c1.touch }));
await sweep(wallG, wallGD, 18, { grip: 1 }); const c2 = await st(); check('Threadrunner: pulling down while gripping climbs', c2.pos[1] - c1.pos[1] > 0.4, `climbed ${(c2.pos[1] - c1.pos[1]).toFixed(2)} m`);
await sweep(wallGD, wallGD, 15, { grip: 1 }); await sweep(wallGD, wallGD, 3, { grip: 0 }); await sweep(wallGD, H(1.3, -0.3, 0.2), 3); await step(30); const c3 = await st(); check('Threadrunner: releasing the grip drops you', c3.pos[1] < c2.pos[1] - 0.3, `y ${c2.pos[1]} -> ${c3.pos[1]}`);
// ---- 13. Threadrunner: yanking an attached thread hauls you toward the anchor
await place(spot.x + 8, 20, spot.z, Math.PI / 2); await inj(); await step(1);
await inj({ trigger: 1, p: [0.25, 1.4, -0.3] }); await step(10); const tq = await ev(() => { const L = window.__SV.game.hero.lines[1]; return { on: L.on, attached: L.attached, len: L.len }; });
check('Threadrunner: a thread line attaches to the wall', tq.attached, JSON.stringify(tq));
const v0 = await ev(() => { const g = window.__SV.game, L = g.hero.lines[1]; const d = L.anchor.clone().sub(g.player.c).normalize(); return g.player.vel.dot(d); });
for (let i = 1; i <= 8; i++) { await inj({ trigger: 1, p: [0.25, 1.4 - i * 0.06, -0.3 + i * 0.09] }); await step(1); }
const v1 = await ev(() => { const g = window.__SV.game, L = g.hero.lines[1]; const d = L.anchor.clone().sub(g.player.c).normalize(); return g.player.vel.dot(d); });
check('Threadrunner: yanking the web hand pulls you toward the anchor', v1 > v0 + 2, `speed toward anchor ${v0.toFixed(1)} -> ${v1.toFixed(1)}`);
await inj(); await step(5);
// ---- fingers: point them at the floor and lower the hand: the fingertips stop on the floor (never below it) and you can push up on them
const qxd = (deg) => { const a = deg * Math.PI / 360; return [Math.sin(a), 0, 0, Math.cos(a)]; };
const tipInfo = () => ev(() => { const g = window.__SV.game, P = g.player, h = g.hero.hands[1], V = h.group.position.constructor;
  const low = Math.min(...h.tips.map((t, k) => new V().copy(t).applyQuaternion(h.group.quaternion).add(h.group.position).y - h.tipR[k]));
  const fl = g.collision.groundHeight(h.group.position.x, h.group.position.z, h.group.position.y, 0); return { low: +(low - fl).toFixed(3), head: +g.rig.head.y.toFixed(3), drop: +P.drop[1].toFixed(3), touch: P.contacts[1].touch }; });
let fin = null; const fins = [];
for (const hero of ['monkey', 'threadrunner']) {
  await ev((id) => { const S = window.__SV, g = S.game; S.start(id, 'patrol'); g.missions.stop(); g.enemies.clear(); g.player.teleport(-259, 0, -288, 0); }, hero); await inj(); await step(10);
  const h0 = (await tipInfo()).head; let minLow = 9, touched = false;
  for (let k = 0; k <= 12; k++) { await inj({ p: [0.25, 1.1 - k * 0.025, -0.35], q: qxd(-75) }); for (let j = 0; j < 4; j++) { await step(1); fin = await tipInfo(); minLow = Math.min(minLow, fin.low); if (fin.touch) touched = true; } }
  fins.push({ hero, drop: fin.drop, minLow, touched, rise: +(fin.head - h0).toFixed(2) });
}
check('fingers: fingertips pointed at the floor stop on it (never sink in), and pushing down on them lifts you (monkey and a hero)', fins.every((f) => f.drop > 0.05 && f.touched && f.minLow > -0.012 && f.rise > 0.12), JSON.stringify(fins));
// ---- slow motion slows the world, never you: the same medium push lifts you the same with and without it, and your hand speed reads true
const stepC = (n) => ev((n) => window.__SV.stepClock(n), n);
async function pushRise(slow) {
  await place(sx, 0, sz - 12, 0); await inj(); await step(30); await sweep(H(1.3), H(0.7), 40); await sweep(H(0.7), H(0.7), 20); const y = (await st()).pos[1];
  await ev((slow) => { const g = window.__SV.game; g.slowT = 0; g.slowScale = 1; if (slow) g.slowmo(0.2, 30); }, slow);
  const mv = async (a, b, n) => { for (let i = 1; i <= n; i++) { const f = i / n, lerp = (u, v) => u.map((x, k) => x + (v[k] - x) * f); await inj({ p: lerp(a[1], b[1]) }, { p: lerp(a[0], b[0]) }); await stepC(1); } };
  await mv(H(0.7), H(0.5), 12); // a medium push: 1.2 m/s
  const rel = await ev(() => +window.__SV.game.rig.hands[1].rel.length().toFixed(2)); await mv(H(0.5), H(1.3), 3);
  let pk = y; for (let i = 0; i < 50; i++) { await stepC(1); pk = Math.max(pk, (await st()).pos[1]); }
  await ev(() => { const g = window.__SV.game; g.slowT = 0; g.slowScale = 1; }); return { rise: +(pk - y).toFixed(2), rel };
}
const pn = await pushRise(false), ps = await pushRise(true);
check('slow motion never speeds up your hands: the same push lifts you the same, and your hand speed reads the same', Math.abs(ps.rise - pn.rise) < 0.12 && Math.abs(ps.rel - pn.rel) < 0.3 && pn.rel < 2.5, JSON.stringify({ normal: pn, slow: ps }));
await inj(); await step(5);
const errs = t.errors.map((e) => e.split('\n')[0]).concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall/.test(l))); check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 5)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
