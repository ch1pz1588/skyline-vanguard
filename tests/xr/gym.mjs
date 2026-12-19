// Bars, bounce pads and the Training Gym on the HQ roof: grab a bar and hang from it on your arm (pull up, row to swing, let go to fly),
// climbing holds and the tower's summit rail, pads (landing on them and slapping them), rooftop pads around the city, target dummies,
// and the Training checklist from start to finish.
import { launch } from './harness.mjs';
let fails = 0; const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? '  ' + info : ''}`); if (!ok) fails++; };
const t = await launch({ iwer: false, width: 480, height: 270 });
const ev = (fn, arg) => t.page.evaluate(fn, arg);
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
await ev(() => localStorage.clear()); await t.page.reload(); await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
const step = (n) => ev((n) => window.__SV.step(n), n); const st = () => ev(() => window.__SV.state());
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const roomOf = (w) => ev((w) => { const g = window.__SV.game; const v = new g.camera.position.constructor(w[0], w[1], w[2]); g.rig.group.updateMatrixWorld(true); g.rig.group.worldToLocal(v); return v.toArray(); }, w);
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: [-0.25, 1.2, -0.3], q: [0, 0, 0, 1], ...left }, right: { p: [0.25, 1.2, -0.3], q: [0, 0, 0, 1], ...right } });
const hooks = () => ev(() => window.__SV.hooks());
const putHead = (x, y, z) => ev((a) => { const g = window.__SV.game; g.player.teleportHead(a[0], a[1], a[2], 0); g.player.vel.set(0, 0, 0); }, [x, y, z]);
/** Hang from a world point with the right hand: put the head below it, the hand on it, squeeze the grip. Returns the hand's room position. */
async function grab(pt, below = 0.6, back = 0.05) { await putHead(pt[0] - 0.1, pt[1] - below, pt[2] + back); const r = await roomOf(pt); await inj({ p: r }); await step(1); await inj({ p: r, grip: 1 }); await step(1); return r; }
const hold = async (r, n, left = null) => { for (let i = 0; i < n; i++) { await inj({ p: r, grip: 1 }, left || {}); await step(1); } };

await ev(() => window.__SV.hub('monkey')); await inj(); await step(5);
const P = await ev(() => window.__SV.props()); const G = P.gym, Y = G.y;
check('the gym has monkey bars (11 rungs), a swing bar, climbing holds and a summit rail', P.bars.filter((b) => b.set === 'monkey').length === 11 && P.bars.some((b) => b.set === 'high') && P.bars.filter((b) => b.set === 'hold').length >= 20 && P.bars.some((b) => b.set === 'summit'));
const gymPads = P.pads.filter((p) => p.kind === 'gym'), cityPads = P.pads.filter((p) => p.kind === 'city');
check('4 bounce pads in the gym and bounce pads on rooftops around the city', gymPads.length === 4 && cityPads.length >= 8, `${cityPads.length} rooftop pads`);
const padsOk = await ev((pads) => { const col = window.__SV.game.collision; return pads.map((p) => !col.inside(p.x, p.top + 1.2, p.z, 0.3) && col.groundHeight(p.x, p.z, p.top + 0.05, 0) >= p.top - 0.01); }, cityPads);
check('every rooftop pad sits on a roof with open sky above it', padsOk.every(Boolean), JSON.stringify(padsOk));

// ---- the swing bar: grab, hang, pull up, row, swing, let go
const high = P.bars.find((b) => b.set === 'high'); const barY = high.a[1], barZ = high.a[2], onPt = [0.1, barY, barZ];
let r = await grab(onPt); let hk = await hooks(); const busy = await ev(() => { const h = window.__SV.game.input.hands[1]; return { mask: h.mask, trig: h.triggerHeld, grip: h.gripHeld }; });
check('squeezing the grip near a bar grabs it', hk[1] && hk[1].set === 'high' && !hk[0], JSON.stringify(hk));
check('a hand holding a bar is busy (no powers from its buttons)', busy.mask && !busy.grip && !busy.trig, JSON.stringify(busy));
const rel = Math.hypot(r[0], r[1] - 1.6, r[2]); await hold(r, 90); let s = await st(); hk = await hooks();
const dAnchor = (q) => Math.hypot(q.pos[0] - hk[1].p[0], q.pos[1] - hk[1].p[1], q.pos[2] - hk[1].p[2]);
check('holding on, you hang below the bar on your arm instead of falling', s.hanging && Math.abs(s.pos[1] - (barY - rel)) < 0.07 && dAnchor(s) < rel + 0.03, `head ${s.pos[1].toFixed(2)}, bar ${barY.toFixed(2)}, arm ${rel.toFixed(2)}`);
const yHang = s.pos[1]; const pulled = [r[0], r[1] - 0.32, r[2]];
for (let i = 1; i <= 12; i++) { await inj({ p: [r[0], r[1] - 0.32 * i / 12, r[2]], grip: 1 }); await step(1); } await hold(pulled, 30); s = await st();
check('bending the arm pulls you up toward the bar (a pull-up)', s.pos[1] > yHang + 0.22 && s.hanging, `rose ${(s.pos[1] - yHang).toFixed(2)} m`);
for (let i = 1; i <= 12; i++) { await inj({ p: [r[0], pulled[1] + 0.32 * i / 12, r[2]], grip: 1 }); await step(1); } await hold(r, 120);
let v0 = (await st()).vel; for (let i = 1; i <= 6; i++) { await inj({ p: [r[0], r[1], r[2] + 0.3 * i / 6], grip: 1 }); await step(1); } s = await st();
check('sweeping the arm back swings you forward (rowing)', s.vel[2] < v0[2] - 0.9, `vz ${v0[2].toFixed(2)} -> ${s.vel[2].toFixed(2)}`);
const rb = [r[0], r[1], r[2] + 0.3]; let minZ = 1e9, maxY = -1e9, turned = false, far = 0; hk = await hooks();
for (let i = 0; i < 70; i++) { await hold(rb, 1); const q = await st(); minZ = Math.min(minZ, q.pos[2]); maxY = Math.max(maxY, q.pos[1]); if (q.vel[2] > 0.05) turned = true; far = Math.max(far, dAnchor(q) - hk[1].want); }
check('then you swing like a pendulum: forward and up, and back again, never further than your arm', turned && maxY > yHang + 0.04 && minZ < barZ - 0.15 && far < 0.03, `forward ${(barZ - minZ).toFixed(2)} m, up ${(maxY - yHang).toFixed(2)} m, stretch ${far.toFixed(3)}`);
const sw0 = (await ev(() => window.__SV.stats())).barSwings || 0;
await ev(() => { window.__SV.game.player.vel.set(0, 0, -5); }); await hold(rb, 2); await inj({ p: rb }); await step(1); s = await st();
let z1 = s.pos[2]; await inj(); await step(20); const s2 = await st(); const sw1 = (await ev(() => window.__SV.stats())).barSwings || 0;
check('letting go mid-swing flies you onward with a little extra speed', !s.hanging && s.lastLaunch > 4.6 && z1 - s2.pos[2] > 1.2 && sw1 === sw0 + 1, `launch ${s.lastLaunch} m/s, flew ${(z1 - s2.pos[2]).toFixed(2)} m`);
await ev(() => window.__SV.hub('monkey')); await inj(); await step(5); await inj({ grip: 1 }); await step(3); hk = await hooks();
check('a grip far from any bar grabs nothing', !hk[0] && !hk[1]); await inj(); await step(2);

// ---- the climbing tower: holds, and pulling yourself over the top on the summit rail
const T = G.tower, holdsMid = P.bars.filter((b) => b.set === 'hold' && b.idx < 20).sort((a, b) => a.a[1] - b.a[1]), topHold = holdsMid[holdsMid.length - 1];
const hp = [(topHold.a[0] + topHold.b[0]) / 2, topHold.a[1], topHold.a[2]]; r = await grab(hp, 0.55, 0.22); await hold(r, 60); s = await st(); hk = await hooks();
check('the coloured holds on the tower can be gripped and hung from', hk[1] && hk[1].set === 'hold' && s.hanging && s.pos[2] > T.z1 + 0.12, JSON.stringify({ hk: hk[1] && hk[1].set, z: s.pos[2] }));
await inj(); await step(2);
const rail = P.bars.find((b) => b.set === 'summit'); const rp = [0.1, rail.a[1], rail.a[2]];
await putHead(0, Y + T.h - 0.15, T.z1 + 0.2); let rr = await roomOf(rp); await inj({ p: rr }); await step(1); await inj({ p: rr, grip: 1 }); await step(1);
const near = [0.05, 1.68, -0.12]; for (let i = 1; i <= 24; i++) { const f = i / 24; await inj({ p: rr.map((x, k) => x + (near[k] - x) * f), grip: 1 }); await step(1); } await hold(near, 60);
const onTop = await ev(() => window.__SV.game.props.onTower(window.__SV.game.rig.head)); s = await st();
check('pulling in on the summit rail hauls you up and over the edge onto the tower', onTop, `head ${s.pos.map((n) => n.toFixed(2))}`);
await inj(); await step(2);

// ---- bounce pads
const pad = gymPads[1]; await ev((p) => { window.__SV.game.player.teleport(p.x, p.top + 1.2, p.z, 0); }, pad); await inj();
let b0 = (await st()).bounces, peak = -1e9, vmax = 0; for (let i = 0; i < 140; i++) { await step(1); const q = await st(); peak = Math.max(peak, q.pos[1]); vmax = Math.max(vmax, q.vel[1]); }
s = await st(); check('landing on a bounce pad throws you high', s.bounces > b0 && vmax > pad.boost - 0.3 && peak > pad.top + s.rest + 3.0, `boost ${vmax.toFixed(1)} m/s, rose ${(peak - pad.top - s.rest).toFixed(2)} m`);
await ev((p) => { const g = window.__SV.game; g.player.teleport(p.x, p.top - 0.18, p.z + p.half + 0.55, 0); }, pad); await inj(); await step(40);
const oL = await roomOf([pad.x - 0.2, pad.top + 0.4, pad.z + pad.half - 0.35]), oR = await roomOf([pad.x + 0.2, pad.top + 0.4, pad.z + pad.half - 0.35]);
await inj({ p: oR }, { p: oL }); await step(2); b0 = (await st()).bounces;
for (let i = 1; i <= 4; i++) { await inj({ p: [oR[0], oR[1] - 0.16 * i, oR[2]] }, { p: [oL[0], oL[1] - 0.16 * i, oL[2]] }); await step(1); } s = await st();
check('slapping a pad with your hands bounces you too', s.bounces > b0 && s.vel[1] > 5, `bounces ${b0} -> ${s.bounces}, vy ${s.vel[1]}`);
await inj(); await step(160);

// ---- Training: dummies and the checklist
await ev(() => window.__SV.start('monkey', 'training')); await inj(); await step(5);
let tr = await ev(() => ({ t: window.__SV.training(), dummies: window.__SV.game.enemies.list.filter((e) => e.kind === 'dummy').length, st: window.__SV.state() }));
check('Training starts you at the gym, facing it, with three target dummies and a 7-task checklist', tr.dummies === 3 && tr.t.tasks.length === 7 && Math.abs(tr.st.pos[2] - G.spawn.z) < 0.35 && Math.abs(tr.st.pos[1] - (Y + tr.st.rest)) < 0.12, JSON.stringify({ d: tr.dummies, pos: tr.st.pos }));
const dm = await ev(() => { const g = window.__SV.game, e = g.enemies.list.find((q) => q.kind === 'dummy'), k0 = window.__SV.stats().kills || 0; e.hurt(5000, null, 1, { fromPlayer: true }); return { id: e.id, alive: e.alive, down: e.downT > 0, k0 }; });
await step(5); const dm1 = await ev((id) => { const e = window.__SV.game.enemies.byId.get(id); return e && { alive: e.alive, down: e.downT > 0, kills: window.__SV.stats().kills || 0 }; }, dm.id);
await step(200); const dm2 = await ev((id) => { const e = window.__SV.game.enemies.byId.get(id); return e && { hp: e.hp, max: e.maxHp, down: e.downT > 0 }; }, dm.id);
check('a beaten dummy falls over and springs back up with full health (it never dies and gives no kill)', dm.alive && dm.down && dm1 && dm1.alive && dm1.kills === dm.k0 && dm2 && !dm2.down && dm2.hp === dm2.max, JSON.stringify({ dm, dm1, dm2 }));
const pad0 = gymPads[0]; await ev((p) => { window.__SV.game.player.teleport(p.x, p.top + 0.6, p.z, 0); }, pad0); await inj(); await step(320);
r = await grab(onPt); await hold(r, 30); await ev(() => { window.__SV.game.player.vel.set(0, 0, -5); }); await hold(r, 2); await inj({ p: r }); await step(2); await inj(); await step(60);
const M = G.monkey, rung0 = [(M.x0 + M.x1) / 2, Y + M.y, M.z], rungN = [(M.x0 + M.x1) / 2 + 0.1, Y + M.y, M.z - M.step * (M.n - 1)];
r = await grab(rung0); await hold(r, 30); tr = await ev(() => window.__SV.training());
await inj({ p: r }); await step(1);
await ev((dz) => { const g = window.__SV.game; g.rig.moveBy(0, 0, dz); g.rig.pose(g.input); g.player.syncC(); g.player.clearContacts(); g.player.vel.set(0, 0, 0); }, rungN[2] - rung0[2]);
const lr = await roomOf(rungN); await inj({}, { p: lr }); await step(1); await inj({}, { p: lr, grip: 1 }); await step(3); const trM = await ev(() => window.__SV.training());
check('hanging from one end of the monkey bars and reaching the other end in the air counts', tr.cross && trM.tasks.find((q) => q.id === 'monkey').done, JSON.stringify({ cross: tr.cross, hooks: await hooks() }));
await inj(); await step(3);
await ev((T) => { const g = window.__SV.game; g.player.teleport(0, T.y + T.tower.h, (T.tower.z0 + T.tower.z1) / 2, 0); }, G); await inj(); await step(10);
await ev(() => window.__SV.game.player.teleport(0, 130, 1.3, 0)); await inj(); await step(10);
// powers and the ultimate belong to heroes now (the monkey has none): become one, start three different cooldowns, fire the ultimate
const asMonkey = await ev(() => { const S = window.__SV, g = S.game; for (const [r, l] of [['a', 0], ['b', 0], [0, 'a'], [0, 'b']]) { g.input.inject = { ...g.input.inject, right: { ...g.input.inject.right, a: r === 'a', b: r === 'b' }, left: { ...g.input.inject.left, a: l === 'a', b: l === 'b' } }; S.step(4); } const tr = S.training(); if (g.dex.open) g.dex.show(false); return { abil: tr.tasks.find((q) => q.id === 'abil').n, ult: tr.tasks.find((q) => q.id === 'ult').n }; });
check('as the monkey, A, B and X use no power and Y fires no ultimate', asMonkey.abil === 0 && asMonkey.ult === 0, JSON.stringify(asMonkey));
await inj(); await step(5);
await ev(() => { const S = window.__SV, g = S.game; S.transform('earthshatter'); S.step(10); const h = g.hero, real = h.hudRows.bind(h), f = [1, 1, 1]; h.hudRows = () => real().map((r, k) => ({ ...r, frac: f[k] })); S.step(3); for (let k = 0; k < 3; k++) { f[k] = 0; S.step(3); f[k] = 1; S.step(3); } h.hudRows = real; S.cast(0); S.step(40); });
tr = await ev(() => window.__SV.training()); const done = Object.fromEntries(tr.tasks.map((q) => [q.id, q.done]));
check('Training tracks every task: bounces, a swing, the monkey bars, the tower, dummy hits, three abilities and the ultimate', tr.tasks.every((q) => q.done), JSON.stringify(done));
const fin = await ev(() => ({ mode: window.__SV.game.mode, trainings: window.__SV.stats().trainings, obj: window.__SV.game.missions.objective }));
check('finishing the checklist pays out once and lets you keep practising', tr.done && fin.trainings === 1 && fin.mode === 'world' && /complete/i.test(fin.obj), JSON.stringify(fin));
const lay = await ev(() => { const g = window.__SV.game; g.missions.stop(); g.goHub(); const gv = g.activities.givers.find((v) => v.m.id === 'training'); return gv && { giver: gv.m.giver, hq: g.atHQ({ x: gv.x, y: gv.y + 1, z: gv.z }) }; });
check('Training is offered by its giver on the HQ roof (no mission menu)', lay && lay.hq, JSON.stringify(lay));

const errs = t.errors.map((e) => e.split('\n')[0]).concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall/.test(l))); check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 5)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
