// 0.24, "Game Update 2": enemies and buildings, Redline's visor cancel and no small lasers in the Overload, Bastion's thrown shield,
// the speed increase, the two new missions and the map.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n); const J = JSON.stringify;
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, LP = [-0.25, 1.2, -0.3], RP = [0.25, 1.2, -0.3];
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: LP, q: [0, 0, 0, 1], ...left }, right: { p: RP, q: [0, 0, 0, 1], ...right } });
const hero = async (id, x = -259, z = -288) => { await ev(([id, x, z]) => { const S = window.__SV, g = S.game; g.settings.set('unlockAll', true); S.start(id, 'patrol'); g.missions.stop(); g.enemies.clear(); g.player.teleport(x, 0, z, 0); g.player.vel.set(0, 0, 0); g.player.invuln = 1e9; }, [id, x, z]); await inj(); await step(10); };
const line = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => a.map((v, j) => v + (b[j] - v) * k / n));

// ================================================================= PART 1: enemies and buildings
await hero('tempestforge');
const walls = await ev(() => { const S = window.__SV, g = S.game, B = g.cityData.boxes, inBox = (x, z, y = 1) => B.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.y0 && y < b.y1);
  const b = B.find((q) => q.kind === 'bld' && q.y0 === 0 && q.y1 > 25 && q.x1 - q.x0 > 24 && q.z1 - q.z0 > 24 && !inBox((q.x0 + q.x1) / 2, q.z1 + 8) && !inBox((q.x0 + q.x1) / 2, q.z0 - 8) && Math.abs(q.x0) < 250 && Math.abs(q.z0) < 250); if (!b) return null;
  const cx = (b.x0 + b.x1) / 2; g.player.teleport(cx, 0, b.z1 + 8, 0); g.player.vel.set(0, 0, 0); S.step(5); g.enemies.clear(); const out = { box: [b.x0, b.z0, b.x1, b.z1].map(Math.round), inside: 0, minD: [], blocked: [] };
  // three brutes on the far side, one straight behind the building and two off to the sides; and a thug walked straight at the wall
  const es = [[0, 0], [-9, 3], [8, -2]].map(([ox, oz]) => g.enemies.spawn('brute', g.player.c.clone().set(cx + ox, 1.5, b.z0 - 8 + oz), 1));
  const th = g.enemies.spawn('thug', g.player.c.clone().set(cx + 4, 1, b.z0 - 6), 1); th.ai = function (dt) { this.vel.set(0, 0, 4); this.walkStep(dt); }; th.maxHp = th.hp = 1e6; for (const e of es) e.maxHp = e.hp = 1e6;
  const best = es.map(() => 1e9);
  for (let k = 0; k < 72 * 50; k++) { S.step(1); g.player.teleport(cx, 0, b.z1 + 8, 0); g.player.vel.set(0, 0, 0); for (const e of [...es, th]) if (inBox(e.pos.x, e.pos.z, e.pos.y)) out.inside++; es.forEach((e, i) => { best[i] = Math.min(best[i], Math.hypot(e.pos.x - cx, e.pos.z - (b.z1 + 8))); }); if (best.every((d) => d < 7)) { out.steps = k; break; } }
  out.minD = best.map((d) => +d.toFixed(1)); out.blocked = es.map((e) => e.blockedN || 0); out.thug = { z: +th.pos.z.toFixed(1), wall: b.z0, far: b.z1, blocked: th.blockedN || 0, x: +(th.pos.x - cx).toFixed(1) }; g.enemies.clear(); return out; });
check('enemies and buildings: three brutes starting behind a building never set foot inside any building in 50 s, each met the wall, and all three walked round it and reached the player on the other side', walls && walls.inside === 0 && walls.minD.every((d) => d <= 7.05) && walls.blocked.every((n) => n > 0), J(walls));
check('a thug marched straight at a wall never goes in: it slides along the wall to the corner and carries on down the side of the building', walls && walls.inside === 0 && walls.thug.blocked > 0 && walls.thug.z > walls.thug.wall + 10 && Math.abs(walls.thug.x) > 20, J(walls && walls.thug));
const slam = await ev(() => { const S = window.__SV, g = S.game, B = g.cityData.boxes, P = g.player; const b = B.find((q) => q.kind === 'bld' && q.y0 === 0 && q.y1 > 25 && Math.abs(q.x0) < 250 && !B.some((o) => o !== q && q.x1 + 1.5 > o.x0 && q.x1 + 1.5 < o.x1 && q.z1 - 3 > o.z0 && q.z1 - 3 < o.z1) && !B.some((o) => o !== q && q.x1 - 3 > o.x0 && q.x1 - 3 < o.x1 && q.z1 + 1.5 > o.z0 && q.z1 + 1.5 < o.z1));
  P.invuln = 0; P.teleport(b.x1 + 1.5, 0, b.z1 - 3, 0); P.vel.set(0, 0, 0); S.step(3); P.invuln = 0; const V = P.c.constructor, h0 = P.hp;
  g.combat.shockwave(new V(b.x1 - 3, P.floorY, b.z1 + 1.5), 6.5, 30); const round = +(h0 - P.hp).toFixed(1); // round the corner of the building: 6.4 m away, wall between
  P.vel.set(0, 0, 0); g.combat.shockwave(new V(b.x1 + 1.5, P.floorY, b.z1 - 8), 6.5, 30); const open = +(P.hp - 0).toFixed(1), hurt = +(h0 - round - P.hp).toFixed(1); P.invuln = 1e9; P.hp = P.maxHp; return { round, hurt, open }; });
check('a slam on the other side of a building corner (within its reach, wall in between) does not hurt you; the same slam 5 m along the open street does', slam.round === 0 && slam.hurt > 5, J(slam));

// ================================================================= PARTS 2 and 4: Redline
await hero('redline');
const EAR = [0.18, 1.58, -0.02], LEAR = [-0.18, 1.58, -0.02], FACE = [0.03, 1.58, -0.17], AWAY = [0.3, 1.25, -0.5];
const rs = () => ev(() => { const g = window.__SV.game, H = g.hero; let small = 0; g.projectiles.near(g.rig.head, 400, 'p', () => small++); return { un: H.unleashed, shots: H.shots, beaming: H.beaming, beam: !!H.beam, small, busy: g.fx.beams.filter((b) => b.busy).length, wash: !!(H.wash && H.wash.visible), visor: H.heldLim.visible, cancels: H.cancels || 0, ult: Math.round(g.player.ult), latch: !!H.ultLatch }; });
await ev(() => { const S = window.__SV, g = S.game; S.spawn('thug', 0, 0, -10); for (const e of g.enemies.list) { e.stunFor(600); e.maxHp = e.hp = 1e6; } S.step(50); g.player.ult = 100; g.hero.unleash(1); });
await inj({ p: AWAY, grip: 1, trigger: 1 }); await step(20); const u0 = await rs(); let worst = { small: 0, busy: 0, beam: false, beaming: false };
for (const L of [{ p: LEAR, trigger: 1 }, { p: LEAR }, { p: LEAR, trigger: 1, grip: 1 }, { p: LEAR }, { p: LEAR, trigger: 1 }]) { await inj({ p: AWAY, grip: 1, trigger: 1 }, L); for (let k = 0; k < 4; k++) { await step(3); const s = await rs(); worst = { small: Math.max(worst.small, s.small), busy: Math.max(worst.busy, s.busy), beam: worst.beam || s.beam, beaming: worst.beaming || s.beaming }; } }
const u1 = await rs();
check('Optic Overload fires only the giant laser: with the other hand at the ear pulling its trigger and grip in every combination, no Optic Blast is fired, the Barrage does not start, no small beam is drawn and no projectile exists', u0.un && u1.un && u1.shots === u0.shots && worst.small === 0 && worst.busy === 3 && !worst.beaming && !u1.wash, J({ u0, u1, worst })); // (0.27.4: the ultimate is three pieces of one real beam, root, beam and core; no wash)
// put the visor back on: the hand that holds it returns to the face
await inj({ p: FACE, grip: 1, trigger: 1 }); await step(3); const c1 = await rs(); await inj({ p: EAR, grip: 1, trigger: 1 }); await step(30); const c2 = await rs();
check('putting the visor back (the hand holding it returns to your face) cancels the Overload at once: laser off, visor back on your face, damage stops; the meter stays spent', !c1.un && c1.cancels === 1 && !c1.wash && !c1.visor && c1.ult < 30, J(c1));
check('the buttons still held from the Overload do not fire anything: hand at the ear with trigger and grip still down, no Barrage and no Blast until you let go', !c2.beaming && !c2.beam && c2.shots === u0.shots && c2.latch, J(c2));
await inj({ p: EAR }); await step(6); await inj({ p: EAR, trigger: 1 }); await step(4); const c3 = await rs(); await inj({ p: EAR }); await step(20);
check('after letting go, the Optic Blast works again', c3.shots === u0.shots + 1 && !c3.latch, J(c3));
const again = await ev(() => { const S = window.__SV, g = S.game, H = g.hero; const r = []; for (let k = 0; k < 3; k++) { g.player.ult = 100; H.unleash(1); S.step(72 * 7); r.push([H.unleashed, H.shots, !!H.beam, H.wash.visible]); } return r; });
check('three more Overloads, each left to burn out: each ends by itself with nothing left on', again.every((x) => !x[0] && !x[2] && !x[3]) && again[2][1] === again[0][1], J(again));

// ================================================================= PART 3: Bastion's shield throw
await hero('bastion');
await ev(() => { const S = window.__SV, g = S.game; for (const [x, z] of [[0.3, -8], [3, -11], [-3, -12]]) S.spawn('thug', x, 0, z); for (const e of g.enemies.list) { e.stunFor(600); e.maxHp = e.hp = 5000; } window._tg = g.enemies.list.slice(); S.step(50); g.player.energy = g.player.maxEnergy; });
const bs = () => ev(() => { const g = window.__SV.game, H = g.hero; return { throws: H.throws, inHand: H.basic.inHand, blocking: H.blocking, last: H.lastThrow, hurt: window._tg.map((e) => Math.round(5000 - e.hp)), cd: +(H.cd.s1 || 0).toFixed(1), casts: H.casts }; });
const G = { grip: 1 };
await inj({ p: [0.25, 1.3, -0.3], ...G }); await step(20); const b0 = await bs();
await inj({ a: true, p: [0.25, 1.3, -0.3], ...G }); await step(3); await inj({ p: [0.25, 1.3, -0.3], ...G }); await step(10); const bA = await bs();
check('Bastion Zero: holding the grip is still Shield Block, and the A button no longer throws the shield (nothing happens)', b0.blocking && bA.throws === 0 && bA.inHand && bA.casts === b0.casts, J({ b0, bA }));
await inj({ p: [0.25, 1.3, -0.3] }); await step(10); const bS = await bs(); // let go without any motion
for (const p of line([0.25, 1.3, -0.3], [0.25, 1.3, -0.34], 4)) { await inj({ p, ...G }); await step(1); } await inj({ p: [0.25, 1.3, -0.34] }); await step(10); const bT = await bs(); // a small twitch forward
check('letting go of the grip without a throwing motion, or after only a small hand movement, does not throw', bS.throws === 0 && bT.throws === 0 && bT.inHand, J({ bS, bT }));
const fling = async (to) => { await inj({ p: [0.25, 1.3, -0.3], ...G }); await step(6); for (const p of line([0.25, 1.3, -0.3], [0.25, 1.3, -0.08], 6)) { await inj({ p, ...G }); await step(1); } for (const p of line([0.25, 1.3, -0.08], to, 5)) { await inj({ p, ...G }); await step(1); } await inj({ p: to }); await step(2); };
await fling([0.25, 1.32, -0.8]); const bF = await bs(); await step(200); const bR = await bs();
check('grip, pull the arm back, swing forward and let go: the shield flies the way the hand was moving (forward), bounces through the enemies (all three hit) and comes back to his arm', bF.throws === 1 && !bF.inHand && bF.last.dir[2] < -0.9 && bR.inHand && bR.hurt.every((h) => h > 0), J({ bF, bR }));
await ev(() => { const g = window.__SV.game; g.hero.cd.s1 = 0; g.player.energy = g.player.maxEnergy; }); await fling([-0.2, 1.3, -0.62]); const bL = await bs(); await step(200);
await ev(() => { const g = window.__SV.game; g.hero.cd.s1 = 0; g.player.energy = g.player.maxEnergy; }); await inj({ p: [0.25, 1.3, -0.3], ...G }); await step(6); for (const p of line([0.25, 1.3, -0.3], [0.25, 1.3, -0.08], 6)) { await inj({ p, ...G }); await step(1); } for (const p of line([0.25, 1.3, -0.08], [0.25, 1.3, -0.42], 10)) { await inj({ p, ...G }); await step(1); } await inj({ p: [0.25, 1.3, -0.42] }); await step(2); const bW = await bs(); await step(200);
check('the throw follows your arm: swung forward and to the left it goes left; a gentler swing is a slower throw than a hard one', bL.throws === 2 && bL.last.dir[0] < -0.4 && bW.throws === 3 && bW.last.power < bF.last.power, J({ left: bL.last, soft: bW.last, hard: bF.last }));
await inj(); await step(10);

// ================================================================= PART 5: everyone a little faster
const sp = await ev(() => { const S = window.__SV, g = S.game, T = [], out = {}; for (const id of ['monkey', 'threadrunner', 'aetherion', 'tempestforge', 'earthshatter', 'bastion', 'razorback', 'redline']) { S.start(id, 'patrol'); g.missions.stop(); const base = { jumpMul: 1.1, maxJump: 6.5, ...(g.hero.locoParams() || {}) }; const a = [g.player.loco.jumpMul / base.jumpMul, g.player.loco.maxJump / base.maxJump]; g.respawn(); g.respawn(); const b = [g.player.loco.jumpMul / base.jumpMul, g.player.loco.maxJump / base.maxJump]; out[id] = [...a, ...b].map((v) => +v.toFixed(3)).join(); } return out; });
check('every form (the monkey and all seven heroes) moves 8% faster on its hands, by the same amount, and respawning twice does not add to it', Object.values(sp).every((v) => v === '1.08,1.08,1.08,1.08'), J(sp));

// ================================================================= PARTS 6 and 7: the new missions and the map
const purge = await ev(() => { const S = window.__SV, g = S.game, M = g.missions; delete g.save; const Sv = JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')); const c0 = Sv.credits ?? Sv.chips ?? 0;
  S.start('tempestforge', 'purge'); g.player.invuln = 1e9; S.step(30); const out = { start: [M.state, M.objective, M.sub, g.enemies.countKind(), M.beaconBeams.length] };
  g.player.teleport(M.loc.x, M.loc.y, M.loc.z + 10, 0); S.step(10); out.arrived = [M.objective, g.enemies.countKind()]; let maxAlive = 0, texts = new Set();
  for (let k = 0; k < 4000 && M.state === 'running'; k++) { S.step(10); g.player.teleport(M.loc.x, M.loc.y, M.loc.z + 10, 0); maxAlive = Math.max(maxAlive, g.enemies.countKind()); texts.add(M.objective); if (k % 3 === 0) { const e = g.enemies.list.find((q) => q.alive && !q.passive && !q.ambient); if (e) e.hurt(1e5, null, 1, { fromPlayer: true }); } }
  out.end = [M.state, maxAlive, [...texts].filter((x) => /defeated/.test(x)).length, [...texts].pop()]; out.done = (JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).done || {}).purge || 0; return out; });
check('Demon Purge (Enemy Elimination): it starts with a marked place to travel to and no enemies; arriving starts the fight; never more than six at once; the objective counts up to 14 / 14 defeated; then MISSION COMPLETE and it is recorded as won', purge.start[0] === 'running' && /Go to/.test(purge.start[1]) && /m away/.test(purge.start[2]) && purge.start[3] === 0 && purge.start[4] === 1 && purge.arrived[1] > 0 && purge.end[0] === 'complete' && purge.end[1] <= 6 && purge.end[2] >= 8 && /14 \/ 14 defeated/.test(purge.end[3]) && purge.done >= 1, J(purge));
const relay = await ev(() => { const S = window.__SV, g = S.game, M = g.missions; S.step(2); S.start('tempestforge', 'relay'); g.player.invuln = 1e9; S.step(10); const out = { start: [M.state, M.objective, !!g.scene.getObjectByName('relay'), M.beaconBeams.length] };
  g.player.teleport(M.loc.x + 12, M.loc.y, M.loc.z, 0); let waves = new Set(), hpMin = 100, moved = false, toward = null;
  for (let k = 0; k < 6000 && M.state === 'running'; k++) { S.step(10); g.player.teleport(M.loc.x + 12, M.loc.y, M.loc.z, 0); const D = M.df; if (!D) break; waves.add(D.wave); hpMin = Math.min(hpMin, D.hp);
    const list = g.enemies.list.filter((q) => q.alive && !q.passive && !q.ambient);
    if (D.wave === 1 && !moved && list.length) { const e = list[0]; e.stunFor(3); e.pos.set(M.loc.x + 2, e.pos.y, M.loc.z + 2); moved = true; S.step(72); out.sub = M.sub; out.afterReach = +D.hp.toFixed(1); }
    if (D.wave === 2 && toward === null) { const th = list.find((q) => q.forRelay); if (th) { const d0 = Math.hypot(th.pos.x - M.loc.x, th.pos.z - M.loc.z); th.home && (toward = [+d0.toFixed(1), +Math.hypot(th.home.x - M.loc.x, th.home.z - M.loc.z).toFixed(1)]); } }
    if (k % 2 === 0 && (D.wave !== 1 || moved)) { const e = list[0]; if (e) e.hurt(1e5, null, 1, { fromPlayer: true }); } }
  out.end = [M.state, [...waves].join(), +hpMin.toFixed(1)]; out.toward = toward; S.step(5); out.done = (JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).done || {}).relay || 0; return out; });
check('Hold the Relay (Area Defense): a relay stands at the marked place; four waves come (their imps are sent to the relay itself); a demon that reaches it wears it down and the objective says so; with every wave beaten the mission completes and is recorded', relay.start[0] === 'running' && relay.start[2] && relay.start[3] === 1 && relay.end[0] === 'complete' && relay.end[1] === '0,1,2,3,4' && relay.afterReach < 100 && relay.afterReach > 90 && /Relay 9\d%/.test(relay.sub) && /AT THE RELAY/.test(relay.sub) && relay.toward && relay.toward[1] < 1 && relay.done >= 1, J(relay));
const lost = await ev(() => { const S = window.__SV, g = S.game, M = g.missions; S.step(450); S.start('tempestforge', 'relay'); g.player.invuln = 1e9; g.player.teleport(M.loc.x + 12, M.loc.y, M.loc.z, 0); const d0 = (JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).done || {}).relay || 0; let st = '';
  for (let k = 0; k < 3000; k++) { S.step(10); if (!M.df) { st = M.state; break; } for (const e of g.enemies.list) if (e.alive && !e.passive && !e.ambient) { e.stunFor(5); e.pos.set(M.loc.x + 1, e.pos.y, M.loc.z + 1); } }
  return { state: st, relayGone: !g.scene.getObjectByName('relay'), done: ((JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).done || {}).relay || 0) - d0, enemies: g.enemies.countKind() }; });
check('Hold the Relay can be lost: demons left at the relay destroy it, the mission fails (not counted as won), and the relay and its enemies are cleared away', lost.state === 'idle' && lost.relayGone && lost.done === 0, J(lost));
const map = await ev(() => { const S = window.__SV, g = S.game; S.start('tempestforge', 'purge'); S.step(5); g.drawCityMap(g.hub.con, 1000, 300, 400); const during = g.mapMarks.map((m) => ({ ...m })); g.missions.stop(); S.step(2); g.drawCityMap(g.hub.con, 1000, 300, 400); const after = g.mapMarks; const f = (L, id) => L.find((m) => m.id === id);
  return { n: during.length, purge: f(during, 'purge'), relay: f(during, 'relay'), activeDuring: during.filter((m) => m.active).map((m) => m.id).join(), activeAfter: after.filter((m) => m.active).length, bank: f(after, 'bank'), wp: !!g.hud }; });
check('the map shows every city mission where it is, with its own kind of mark; the two new ones are at their places and ticked as won; the mission being played (and only that one) is marked ACTIVE, and the mark clears when it ends', map.n >= 6 && map.purge && map.purge.kind === 'eliminate' && map.purge.x === 180 && map.purge.z === -180 && map.purge.done && map.relay && map.relay.kind === 'defend' && map.relay.done && map.activeDuring === 'purge' && map.activeAfter === 0 && map.bank && !map.bank.active, J(map));
check('no page errors', t.errors.length === 0, J(t.errors.slice(0, 3)));
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
