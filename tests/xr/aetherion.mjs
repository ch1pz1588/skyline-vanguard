// Aetherion's controls: each trigger fires its own hand's cannon at that hand's crosshair; Grip + Trigger charges and launches the
// Aerial Boost; Grip in the air after a boost hovers and drains the energy bar (which refills on the ground or after a pause);
// hands together, both grips + both triggers charge the big crosshair until it turns red, and pushing both hands forward fires the missile
// barrage. In the air every shot is three bolts.
import { open, checker, qFromDir } from './vr.mjs';
const qd = (v) => { const l = Math.hypot(...v); return qFromDir(v.map((c) => c / l)); }; // controller orientation pointing along v
const C = checker(), check = C.check;
const { ev, step, st, inj, shot, pageErrors, t } = await open();
const S = () => ev(() => window.__SV.state());
const rest = () => { st.left = { p: [-0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; st.right = { p: [0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; };
const spot = (x, z) => ev(([x, z]) => { const g = window.__SV.game; g.enemies.clear(); g.projectiles.clearAll(); g.player.teleport(x, g.collision.groundHeight(x, z, 1e4) + 0.05, z, 0); g.player.vel.set(0, 0, 0); g.player.energy = g.player.maxEnergy; }, [x, z]);
await ev(() => { const g = window.__SV.game; window.__SV.hub('monkey'); window.__SV.transform('aetherion'); const h = g.hero; h._n = [0, 0]; const f = h.fireBolt.bind(h); h.fireBolt = (i, n) => { h._n[i]++; f(i, n); }; });
await spot(120, -40); rest(); await inj(); await step(60);
let s = await S(); check('Aetherion is in play, standing on the street (legless body resting on its hands)', s.hero === 'aetherion' && s.grounded, JSON.stringify({ hero: s.hero, grounded: s.grounded }));
// ---- crosshairs: one per hand, each on its own hand's ray ----
st.left = { p: [-0.3, 1.3, -0.25], q: qd([-0.35, 0, -1]) }; st.right = { p: [0.3, 1.3, -0.25], q: qd([0.35, 0.05, -1]) }; await inj(); await step(4);
const xh = await ev(() => { const g = window.__SV.game, h = g.hero, out = []; for (let i = 0; i < 2; i++) { const s = h.ui.hand[i], w = g.rig.hands[i], o = h.aim[i].o, d = s.position.clone().sub(o).normalize(), n = new s.position.constructor(0, 0, 1).applyQuaternion(s.quaternion); out.push({ vis: s.visible && h.ui.dot[i].visible, deg: +(Math.acos(Math.min(1, d.dot(w.dir))) * 180 / Math.PI).toFixed(2), far: +s.position.distanceTo(o).toFixed(2), palm: +o.distanceTo(w.pos).toFixed(2), square: +Math.abs(n.dot(w.dir)).toFixed(3), x: +s.position.x.toFixed(2) }); } return out; });
check('each hand has its own crosshair: a sight floating 2.6 m in front of that palm, square to the shot, exactly on its line', xh.every((c) => c.vis && c.deg < 0.2 && Math.abs(c.far - 2.6) < 0.05 && c.palm < 0.25 && c.square > 0.999) && xh[0].x < xh[1].x - 1, JSON.stringify(xh));
await shot('aetherion-crosshairs');
// ---- Dual Energy Cannons: each trigger fires its own hand ----
const shots = () => ev(() => window.__SV.game.hero._n.slice());
st.right.trigger = 1; await inj(); await step(72); let n = await shots(); st.right.trigger = 0; await inj(); await step(4);
check('right trigger fires only the right cannon, and holding it keeps firing', n[1] >= 4 && n[0] === 0, JSON.stringify(n));
st.left.trigger = 1; await inj(); await step(20); const n2 = await shots(); st.left.trigger = 0; await inj(); await step(4);
check('left trigger fires only the left cannon', n2[0] >= 1 && n2[1] === n[1], JSON.stringify(n2));
st.left.trigger = 1; st.right.trigger = 1; await inj(); await step(36); const n3 = await shots(); st.left.trigger = 0; st.right.trigger = 0; await inj(); await step(4);
check('both triggers fire both cannons at once (each on its own)', n3[0] > n2[0] && n3[1] > n2[1], JSON.stringify(n3));
// on the ground a shot is one bolt; in the air it is three
const bolts = async (y) => { await ev((y) => { const g = window.__SV.game; g.projectiles.clearAll(); if (y) { g.player.teleport(120, y, -40, 0); g.player.vel.set(0, 0, 0); } g.hero.fireT[1] = 0; }, y); await step(1); st.right.trigger = 1; await inj(); await step(2); const n = await ev(() => window.__SV.game.projectiles.pool.filter((q) => q.on && q.kind === 'pulse').length); st.right.trigger = 0; await inj(); await step(4); return n; };
const gb = await bolts(0), ab = await bolts(90); await spot(120, -40); rest(); await inj(); await step(40);
check('a shot is one bolt on the ground and three in the air', gb === 1 && ab === 3, JSON.stringify({ ground: gb, air: ab }));
// a shot leaves the palm and flies straight down the crosshair's line; while firing the hand bends back so its palm faces the target
await ev(() => { const g = window.__SV.game; g.enemies.clear(); g.projectiles.clearAll(); g.hero.fireT[1] = 0; }); st.right = { p: [0.3, 1.3, -0.25], q: qd([0.2, 0.3, -1]) }; await inj(); await step(3);
const palm = () => ev(() => { const g = window.__SV.game, h = g.hero, w = g.rig.hands[1], V = w.pos.constructor, n = new V(-1, 0, 0).applyQuaternion(h.hands[1].mesh.quaternion).applyQuaternion(h.hands[1].group.quaternion); return +n.dot(w.dir).toFixed(3); });
const palm0 = await palm(); st.right.trigger = 1; await inj(); await step(2);
const sh = await ev(() => { const g = window.__SV.game, h = g.hero, w = g.rig.hands[1], q = g.projectiles.pool.filter((q) => q.on && q.kind === 'pulse'); if (!q.length) return null; const s = q[q.length - 1], v = s.v.clone().normalize(), c = h.ui.hand[1].position.clone().sub(h.aim[1].o).normalize(); return { along: +v.dot(w.dir).toFixed(5), sight: +v.dot(c).toFixed(5), n: q.length }; });
await step(12); const palm1 = await palm(); st.right.trigger = 0; await inj(); await step(30); const palm2 = await palm();
check('shots fly straight through the middle of the crosshair', !!sh && sh.along > 0.9999 && sh.sight > 0.9999, JSON.stringify(sh));
check('while a hand fires, it bends back so its palm faces where it shoots, and relaxes afterwards', palm0 < 0.6 && palm1 > 0.97 && palm2 < 0.6, JSON.stringify({ palm0, palm1, palm2 }));
// the Aim height setting tips the aim up or down from where the controller points
const tiltDeg = await ev(() => { const S = window.__SV, g = S.game, w = g.rig.hands[1], d0 = w.dir.clone(); g.settings.set('aimTilt', 10); S.step(2); const a = Math.acos(Math.min(1, d0.dot(w.dir))) * 180 / Math.PI, up = w.dir.y - d0.y; g.settings.set('aimTilt', 0); S.step(2); return { a: +a.toFixed(1), up: +up.toFixed(3), back: +d0.dot(w.dir).toFixed(4) }; });
check('Settings > Aim height tips the aim (10 degrees higher here) and Level puts it back', Math.abs(tiltDeg.a - 10) < 0.2 && tiltDeg.up > 0 && tiltDeg.back > 0.9999, JSON.stringify(tiltDeg));
// aim one hand at an enemy: its crosshair turns red and the shots land
await spot(120, -40); rest(); await inj(); await step(30);
await ev(() => { const g = window.__SV.game; window.__SV.spawn('thug', 0.9, -0.6, -9); for (const e of g.enemies.list) e.stunFor(30); window.__SV.step(2); });
const tgt = await ev(() => { const g = window.__SV.game, h = g.rig.head, e = g.enemies.list.filter((q) => q.alive && q.kind === 'thug').sort((a, b) => a.pos.distanceTo(h) - b.pos.distanceTo(h))[0], r = g.rig.group; window._aim = e; const v = e.pos.clone(); r.worldToLocal(v); return [v.x, v.y, v.z, e.hp]; }); // (the thug just spawned: roaming demons may be about too)
st.right = { p: [0.3, 1.3, -0.25], q: qd([tgt[0] - 0.3, tgt[1] - 1.3, tgt[2] + 0.25]) }; await inj(); await step(4);
const red = await ev(() => { const g = window.__SV.game; return { col: g.hero.ui.hand[1].material.color.getHex(), enemy: !!g.hero.aim[1].enemy, leftEnemy: !!g.hero.aim[0].enemy }; });
st.right.trigger = 1; await inj(); await step(40); st.right.trigger = 0; await inj(); await step(20);
const hp1 = await ev(() => { const e = window._aim; return e && e.alive ? e.hp : 0; });
check('aiming a hand at an enemy turns only that crosshair red, and its shots hit', red.enemy && !red.leftEnemy && red.col === 0xff3b4e && hp1 < tgt[3], JSON.stringify({ red, hp0: Math.round(tgt[3]), hp1: Math.round(hp1) }));
// ---- Aerial Boost: grip + trigger on one hand ----
await spot(120, -40); rest(); await inj(); await step(30); const e0 = (await ev(() => window.__SV.game.player.energy)); const y0 = (await S()).pos[1]; const nb = await shots();
st.right.grip = 1; st.right.trigger = 1; await inj(); await step(12);
const mid = await ev(() => { const g = window.__SV.game; return { charge: +g.hero.boostCharge.toFixed(2), vy: g.player.vel.y }; });
await step(30); s = await S(); const eb = await ev(() => window.__SV.game.player.energy); const nb2 = await shots();
check('Grip + Trigger charges (no shot) and then launches you into the air', mid.charge > 0.2 && mid.charge < 1 && mid.vy < 1 && s.vel[1] > 5 && s.pos[1] > y0 + 1 && nb2[1] === nb[1], JSON.stringify({ mid, vel: s.vel, rose: +(s.pos[1] - y0).toFixed(2), shots: nb2[1] - nb[1] }));
check('the boost uses some energy', eb < e0 - 15, `${Math.round(e0)} -> ${Math.round(eb)}`);
// ---- Hover: keep holding the grip ----
st.right.trigger = 0; await inj(); await step(70); const ha = await S(); const ea = await ev(() => window.__SV.game.player.energy);
await step(140); const hb = await S(); const ebb = await ev(() => window.__SV.game.player.energy);
const hov = await ev(() => window.__SV.game.hero.hovering);
check('holding Grip in the air after the boost hovers: your height holds', hov && Math.abs(hb.pos[1] - ha.pos[1]) < 0.6 && Math.abs(hb.vel[1]) < 1, JSON.stringify({ y1: ha.pos[1], y2: hb.pos[1], vy: hb.vel[1] }));
check('hovering drains the energy bar (more slowly since 0.27.3)', ebb < ea - 12, `${Math.round(ea)} -> ${Math.round(ebb)}`);
await shot('aetherion-hover');
st.right.grip = 0; await inj(); await step(60); s = await S(); check('letting go of the grip drops you', s.vel[1] < -3, JSON.stringify(s.vel));
// energy refills in the air after a pause, and fast on the ground
await ev(() => { const g = window.__SV.game; g.player.teleport(120, g.collision.groundHeight(120, -40, 1e4) + 60, -40, 0); g.player.vel.set(0, 0, 0); g.player.energy = 50; g.hero.hoverIdle = 0; }); await step(30);
const ef0 = await ev(() => window.__SV.game.player.energy); await step(100); const ef1 = await ev(() => window.__SV.game.player.energy); const air1 = !(await S()).grounded;
check('energy waits a moment, then starts refilling in the air when you are not hovering', air1 && Math.abs(ef0 - 50) < 0.5 && ef1 > ef0 + 4, `${ef0.toFixed(1)} -> ${ef1.toFixed(1)}`);
await spot(120, -40); await ev(() => { window.__SV.game.player.energy = 20; }); await step(72); const eg = await ev(() => window.__SV.game.player.energy);
check('...and refills fast on the ground', eg > 55, eg.toFixed(1));
// hovering needs a boost first, and stops when the energy runs out
await ev(() => { const g = window.__SV.game; g.player.teleport(120, g.collision.groundHeight(120, -40, 1e4) + 12, -40, 0); g.player.vel.set(0, 0, 0); }); st.right.grip = 1; await inj(); await step(50); s = await S();
check('without a boost, holding Grip in the air does not hover (you fall)', s.vel[1] < -3 && !(await ev(() => window.__SV.game.hero.hovering)), JSON.stringify(s.vel));
st.right.grip = 0; await inj(); await spot(120, -40); rest(); await inj(); await step(20);
st.right.grip = 1; st.right.trigger = 1; await inj(); await step(40); st.right.trigger = 0; await inj(); await step(60); await ev(() => { window.__SV.game.player.energy = 4; }); await step(40);
const dep = await ev(() => { const g = window.__SV.game; return { hovering: g.hero.hovering, depleted: g.hero.depleted, vy: g.player.vel.y }; });
check('when the energy runs out the hover stops', !dep.hovering && dep.depleted && dep.vy < -1, JSON.stringify(dep));
st.right.grip = 0; await inj(); await step(10);
// ---- the old buttons do nothing ----
await spot(120, -40); rest(); await inj(); await step(30); await ev(() => { window.__SV.game.player.ult = 100; });
st.right.a = true; st.right.b = true; st.left.a = true; await inj(); await step(3); st.right.a = false; st.right.b = false; st.left.a = false; st.left.b = true; await inj(); await step(60); st.left.b = false; await inj(); await step(3);
const old = await ev(() => { const g = window.__SV.game; return { ult: g.player.ult, barrage: g.hero.barrageT, missiles: g.projectiles.pool.filter((q) => q.on && q.kind === 'missile').length }; });
check('A, B, X and holding Y do nothing for Aetherion', old.ult === 100 && old.barrage <= 0 && old.missiles === 0, JSON.stringify(old));
// ---- Cosmic Missile Barrage ----
const fwd = (k) => { st.left.p = [-0.14, 1.25, -0.25 - k]; st.right.p = [0.14, 1.25, -0.25 - k]; }; // (hands close together, as the barrage needs)
await spot(36, 40); rest(); await inj(); await step(20); // (a stretch of street with nothing in the way)
await ev(() => { const g = window.__SV.game; g.player.ult = 60; g.enemies.clear(); window.__SV.spawn('thug', -2, -0.6, -14); window.__SV.spawn('thug', 2, -0.6, -16); window.__SV.spawn('drone', 0, 1.5, -18); window._tg = g.enemies.list.slice(); for (const e of g.enemies.list) e.stunFor(30); window.__SV.step(2); }); // (tracked: roaming enemies may wander in too)
st.left = { p: [-0.14, 1.25, -0.25], q: [0, 0, 0, 1], grip: 1, trigger: 1 }; st.right = { p: [0.14, 1.25, -0.25], q: [0, 0, 0, 1], grip: 1, trigger: 1 }; await inj(); await step(100);
let u = await ev(() => { const g = window.__SV.game, h = g.hero; return { big: h.ui.big.visible, col: h.ui.big.material.color.getHex(), armed: h.ultArmed }; });
for (let k = 1; k <= 6; k++) { fwd(k * 0.06); await inj(); await step(1); } await step(10);
let b = await ev(() => { const g = window.__SV.game; return { barrage: g.hero.barrageT > 0, ult: g.player.ult }; });
check('with the ultimate not charged, all four inputs show a grey crosshair and pushing does nothing', u.big && !u.armed && u.col === 0x8a93a6 && !b.barrage && b.ult === 60, JSON.stringify({ u, b }));
st.left.grip = st.left.trigger = st.right.grip = st.right.trigger = 0; rest(); await inj(); await step(10);
await ev(() => { window.__SV.game.player.ult = 100; });
// hands apart: nothing charges (and it is never a surprise boost)
st.left = { p: [-0.3, 1.25, -0.25], q: [0, 0, 0, 1], grip: 1, trigger: 1 }; st.right = { p: [0.3, 1.25, -0.25], q: [0, 0, 0, 1], grip: 1, trigger: 1 }; await inj(); await step(100);
const apart = await ev(() => { const g = window.__SV.game, h = g.hero; return { armed: h.ultArmed, charge: h.ultCharge, big: h.ui.big.visible, boosts: h.boosts, vy: +g.player.vel.y.toFixed(1), ult: g.player.ult }; });
check('all four inputs with your hands apart charge nothing (hands must be close together), and never boost', !apart.armed && apart.charge === 0 && !apart.big && apart.boosts === 0 && apart.vy < 1 && apart.ult === 100, JSON.stringify(apart));
st.left.grip = st.left.trigger = st.right.grip = st.right.trigger = 0; rest(); await inj(); await step(10);
st.left = { p: [-0.14, 1.25, -0.25], q: [0, 0, 0, 1], grip: 1, trigger: 1 }; st.right = { p: [0.14, 1.25, -0.25], q: [0, 0, 0, 1], grip: 1, trigger: 1 }; await inj(); await step(30);
const early = await ev(() => { const h = window.__SV.game.hero; return { armed: h.ultArmed, charge: +h.ultCharge.toFixed(2), col: h.ui.big.material.color.getHex() }; });
check('hands together, holding both grips and both triggers charges the big crosshair (not red yet)', !early.armed && early.charge > 0.2 && early.col !== 0xff3b4e, JSON.stringify(early));
await step(60); u = await ev(() => { const g = window.__SV.game, h = g.hero; return { big: h.ui.big.visible, col: h.ui.big.material.color.getHex(), armed: h.ultArmed, locks: h.locks.length, barrage: h.barrageT > 0 }; });
check('...until it turns red (locked onto the enemies ahead), and nothing fires yet', u.big && u.armed && u.col === 0xff3b4e && u.locks >= 2 && !u.barrage, JSON.stringify(u));
await shot('aetherion-ultimate-ready');
const hp0 = await ev(() => window._tg.reduce((a, e) => a + (e.alive ? e.hp : 0), 0));
for (let k = 1; k <= 6; k++) { fwd(k * 0.06); await inj(); await step(1); } await step(4);
b = await ev(() => { const g = window.__SV.game; return { barrage: g.hero.barrageT > 0, ult: g.player.ult, missiles: g.projectiles.pool.filter((q) => q.on && q.kind === 'missile').length }; });
check('pushing both hands forward while still holding all four fires the Cosmic Missile Barrage', b.barrage && b.ult === 0 && b.missiles > 0, JSON.stringify(b));
await step(20); await shot('aetherion-barrage');
st.left.grip = st.left.trigger = st.right.grip = st.right.trigger = 0; rest(); await inj(); await step(300);
const hpB = await ev(() => window._tg.reduce((a, e) => a + (e.alive ? e.hp : 0), 0)); const nMade = await ev(() => window.__SV.game.hero.barrageN);
console.log('INFO targets after the barrage', JSON.stringify(await ev(() => { const h = window.__SV.game.rig.head; return window._tg.map((e) => [e.kind, e.alive, Math.round(e.hp), +(e.pos.x - h.x).toFixed(1), +(e.pos.y - h.y).toFixed(1), +(e.pos.z - h.z).toFixed(1)]); })));
check('the missiles home in and hurt the enemies', hpB < hp0 * 0.5 && nMade >= 30, JSON.stringify({ hp0: Math.round(hp0), hpB: Math.round(hpB), missiles: nMade }));
const bad = pageErrors(); check('no page errors', bad.length === 0, JSON.stringify(bad.slice(0, 6)));
console.log(C.fails ? `\n${C.fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(C.fails ? 1 : 0);
