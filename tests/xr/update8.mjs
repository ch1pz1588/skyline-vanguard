// 0.27.5: what 0.27.4 shipped without a test. Two real game pages through the local relay: a car and a rock in Gamma Breaker's hand,
// thrown, seen by the other player; a warned blast in a squad; both bosses fought by two (helpers, Boulder Rain, Runes, the win for
// both). Then one player: the Foundry Titan's Slag Rain, and every hero's whole skill tree bought through the HQ console.
import { launch, sleep } from './harness.mjs';
import { startRelay } from '../net/relay.mjs';
import { open } from './vr.mjs';
const relay = await startRelay(); const q = `?test=1&traffic=1&net=ws://127.0.0.1:${relay.port}`;
const A = await launch({ iwer: false, width: 320, height: 180, query: q }), B = await launch({ iwer: false, width: 320, height: 180, query: q });
for (const t of [A, B]) await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
const ev = (t, f, a) => t.page.evaluate(f, a);
const pump = async (n, per = 6) => { for (let i = 0; i < n; i++) { await Promise.all([A, B].map((t) => ev(t, (k) => window.__SV.step(k), per))); await sleep(25); } };
let fails = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails++; };
const J = JSON.stringify, dist = (a, b) => +Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]).toFixed(2);
// (roaming demons are kept out: every check brings its own)
const setup = ([name, hero]) => { const S = window.__SV, g = S.game, P = g.player; g.settings.set('unlockAll', true); g.settings.set('name', name); g.activities.ambT = 1e9;
  window.IN = (r = {}, l = {}) => { g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.25, 1.3, -0.35], q: [0, 0, 0, 1], ...l }, right: { p: [0.25, 1.3, -0.35], q: [0, 0, 0, 1], ...r } }; };
  window.LP = [0.5, 1.15, -0.6];
  /** Stand so that the right hand is at x, z. */
  window.PUT = (x, y, z) => { let tx = x, tz = z; for (let k = 0; k < 4; k++) { P.teleport(tx, y, tz, 0); P.vel.set(0, 0, 0); S.step(4); const hp = g.rig.hands[1].pos; tx += x - hp.x; tz += z - hp.z; } };
  window.CAR = () => { const D = g.destruct; D.syncCars(); const rec = D.cars.filter((r) => !r.dead && !r.d.horiz && Math.hypot(r.d.x, r.d.z) > 150 && Math.abs(r.d.z) < 250).sort((a, b) => a.id - b.id)[0]; rec.d.v = 0; return rec; };
  S.start(hero, 'patrol'); g.missions.stop(); g.enemies.clear(); P.invuln = 1e9; P.maxHp = P.hp = 5000; window.IN(); S.step(12); };
await ev(A, setup, ['Alpha', 'earthshatter']); await ev(B, setup, ['Bravo', 'tempestforge']);
const [ja, jb] = await Promise.all([ev(A, () => window.__SV.join('UP8X')), ev(B, () => window.__SV.join('UP8X'))]); await pump(20);
const lead = (await ev(A, () => window.__SV.game.net.isLeader)) ? A : B, guest = lead === A ? B : A;
const held = (t) => ev(t, () => { const g = window.__SV.game, D = g.destruct, H = D.peerHeld, m = H && [...H.values()][0], p = [...g.net.peers.values()][0]; return { n: H ? H.size : 0, vis: !!(m && m.visible), kind: m ? m.userData.info.kind : null, at: m ? m.position.toArray().map((v) => +v.toFixed(2)) : null, scale: p && p.avatar ? p.avatar.body.scale : null, tossed: D.tossed.length, landed: D.landed || 0, land: D.lastLand || null, errors: 0 }; });

// ---- the open world outside any quest: the leader's demons are in the guest's game too (0.27.5: they were not)
const gh = await ev(guest, () => window.__SV.game.rig.head.toArray());
await ev(lead, (h) => { const g = window.__SV.game, V = g.rig.head.constructor, e = g.enemies.spawn('thug', new V(h[0], 0.9, h[2] - 8), 1); e.riseT = 0; e.ai = () => {}; e.maxHp = e.hp = 5000; window._roam = e; }, gh); await pump(12);
const ow1 = await ev(guest, () => { const g = window.__SV.game, L = g.enemies.list.filter((e) => e.alive && !e.passive), e = L[0]; if (e) e.hurt(60, null, 1, { fromPlayer: true }); return { n: L.length, kind: e && e.kind, at: e ? e.pos.toArray().map((v) => +v.toFixed(1)) : null, auth: g.enemies.auth, quest: g.missions.state }; }); await pump(8);
const ow2 = await ev(lead, () => { const S = window.__SV, e = window._roam, out = { hp: Math.round(e.hp), at: e.pos.toArray().map((v) => +v.toFixed(1)), quest: S.game.missions.state }; e.hurt(1e6, null, 1, { fromPlayer: true }); S.step(3); return out; }); await pump(10);
const ow3 = await ev(guest, () => window.__SV.game.enemies.list.filter((e) => e.alive && !e.passive).length);
check('two players in the open world with no quest running: a demon run by the squad leader is in the other player\'s game too, in the same place; the other player\'s hit on it reaches the leader\'s game (60 damage); when the leader kills it, it is gone for both. (Before 0.27.5 a guest threw away everything the leader sent about enemies outside a quest, so a guest\'s open world had no demons)',
  ow1.n === 1 && ow1.kind === 'thug' && !ow1.auth && ow1.quest === 'idle' && ow2.quest === 'idle' && dist(ow1.at, ow2.at) < 0.5 && ow2.hp === 4940 && ow3 === 0, J({ ow1, ow2, ow3 }));

// ---- a car: picked up with the real gesture on one headset, seen in his hand on the other
const c1 = await ev(A, () => { const S = window.__SV, g = S.game, D = g.destruct, H = g.hero, rec = window.CAR(); window.IN({ p: window.LP }); window.PUT(rec.d.x, 0, rec.d.z); D.syncCars(); window.IN({ p: window.LP, grip: 1 }); S.step(4);
  return { id: rec.id, held: !!(H.held && H.held[1]), hand: g.rig.hands[1].pos.toArray() }; });
await pump(12);
const mine = await ev(A, () => window.__SV.game.hero.held[1].position.toArray()), b1 = await held(B), gone = await ev(B, (id) => window.__SV.game.destruct.cars[id].dead, c1.id);
check('two players: Gamma Breaker picks a car up with his hand and the other player sees it. The car is gone from the other player\'s street, and that car rides in front of the giant\'s fist in the other game, within half a metre of where it is in his own',
  ja.status === 'connected' && jb.status === 'connected' && c1.held && gone && b1.n === 1 && b1.vis && b1.kind === 'car' && b1.scale === 3 && dist(b1.at, mine) < 0.5, J({ c1: { id: c1.id, held: c1.held }, gone, b1, mine: mine.map((v) => +v.toFixed(2)), apart: b1.at ? dist(b1.at, mine) : null }));
// ---- thrown: it leaves his hand in both games, flies, lands in the same place, and hurts a demon run by the squad leader
await ev(lead, (h) => { const g = window.__SV.game, V = g.rig.head.constructor, e = g.enemies.spawn('thug', new V(h[0], 0.9, h[2] - 13), 1); e.riseT = 0; e.ai = () => {}; e.maxHp = e.hp = 5000; window._foe = e; }, c1.hand); await pump(12);
const t1 = await ev(A, () => { const S = window.__SV, g = S.game, D = g.destruct, H = g.hero, lp = window.LP; let z = lp[2]; for (let k = 0; k < 5; k++) { z -= 0.08; window.IN({ p: [lp[0], lp[1] + k * 0.02, z], grip: 1 }); S.step(1); } window.IN({ p: [lp[0], lp[1] + 0.1, z - 0.08] }); S.step(1); return { tosses: H.tosses || 0, toss: H.lastToss, flying: D.tossed.length }; });
await pump(2); const mid = await held(B); await pump(45);
const a2 = await ev(A, () => { const g = window.__SV.game, D = g.destruct; return { landed: D.landed || 0, land: D.lastLand, hit: g.hero.lastTossHit }; }), b2 = await held(B), foe = await ev(lead, () => Math.round(5000 - window._foe.hp));
check('two players: he throws the car. It is out of his hand in the other game at once and is seen flying there; it comes down within 1.5 m of the same spot in both games; a demon where it lands (run by the squad leader) is hurt, whichever of the two is the leader',
  t1.tosses === 1 && t1.flying === 1 && mid.n === 0 && mid.tossed === 1 && a2.landed === 1 && b2.landed === 1 && b2.tossed === 0 && a2.land && b2.land && dist(a2.land, b2.land) < 1.5 && foe > 50, J({ t1, mid: { n: mid.n, tossed: mid.tossed }, a2, b2: { landed: b2.landed, land: b2.land }, foe, leaderIsThrower: lead === A }));
// ---- rubble: the building comes down for both; the piece he holds is shown in his hand, and its throw is seen
await ev(lead, () => window.__SV.game.enemies.clear());
const r1 = await ev(A, () => { const S = window.__SV, g = S.game, D = g.destruct, H = g.hero, b = D.blds.filter((q) => !q.safe && !q.dead)[0]; D.damage(b, 1e8, null); S.step(72 * 3); const ch = D.chunks[0]; window.IN({ p: window.LP }); window.PUT(ch.x, 0.45, ch.z); window.IN({ p: window.LP, grip: 1 }); S.step(4);
  return { bid: b.id, kind: H.held && H.held[1] ? H.held[1].userData.info.kind : null, size: H.held && H.held[1] ? H.held[1].scale.toArray().map((v) => +v.toFixed(2)) : null }; });
await pump(40); const b3 = await held(B), down = await ev(B, (id) => window.__SV.game.destruct.blds[id].dead, r1.bid), bsize = await ev(B, () => { const m = [...window.__SV.game.destruct.peerHeld.values()][0]; return m ? m.scale.toArray().map((v) => +v.toFixed(2)) : null; });
await ev(A, () => { const S = window.__SV; window.IN({ p: window.LP }); S.step(2); }); await pump(40); const b4 = await held(B);
check('two players: a building he brings down is down for the other player; the piece of rubble he picks up is shown in his hand in the other game, the same size; when he lets go it leaves his hand there and lands',
  r1.kind === 'rock' && down && b3.n === 1 && b3.vis && b3.kind === 'rock' && J(bsize) === J(r1.size) && b4.n === 0 && b4.landed === 2, J({ r1, down, b3: { n: b3.n, vis: b3.vis, kind: b3.kind }, bsize, b4: { n: b4.n, landed: b4.landed } }));
// ---- a warned blast (what the new enemy attacks and the bosses use): the ring is drawn for the other player, nothing hurts before it ends, then it does
const gp = await ev(guest, () => { const g = window.__SV.game, P = g.player; P.teleport(-259, 0, -288, 0); P.vel.set(0, 0, 0); window.IN(); window.__SV.step(10); P.invuln = 0; P.maxHp = P.hp = 5000; return { at: g.rig.head.toArray(), warned: g.enemies.warned || 0 }; });
await ev(lead, () => { const g = window.__SV.game, P = g.player; P.teleport(-200, 0, -288, 0); window.__SV.step(4); }); await pump(6);
await ev(lead, (p) => { const g = window.__SV.game, gy = g.collision.groundHeight(p[0], p[2], p[1] + 0.5, 0); g.enemies.blastLater(p[0], gy, p[2], 5, 40, 1.0, 1); }, gp.at); await pump(5);
const w1 = await ev(guest, () => { const g = window.__SV.game; return { warned: g.enemies.warned || 0, hp: g.player.hp }; }); await pump(14);
const w2 = await ev(guest, () => window.__SV.game.player.hp);
check('two players: a warned blast set off by the squad leader\'s game. The other player gets the warning ring, is not hurt while it grows (0.4 s in), and is hurt when it goes off if still standing in it',
  w1.warned - gp.warned === 1 && w1.hp === 5000 && w2 < 4990, J({ rings: w1.warned - gp.warned, during: w1.hp, after: Math.round(w2) }));

// ---- the two bosses, fought by two
const boss = async (id, helperKind, nHelp, special) => {
  await Promise.all([A, B].map((t) => ev(t, () => { const g = window.__SV.game, P = g.player; g.missions.stop(); P.invuln = 1e9; P.maxHp = P.hp = 5000; window.IN(); window.__SV.step(3); }))); await ev(lead, () => window.__SV.game.enemies.clear()); await pump(6);
  await ev(lead, (id) => window.__SV.game.startMission(id), id); await pump(25);
  const st = await Promise.all([lead, guest].map((t) => ev(t, () => { const g = window.__SV.game, M = g.missions; return { state: M.state, id: M.active && M.active.id, obj: M.objective, bosses: g.enemies.list.filter((e) => e.alive && e.cfg && e.cfg.boss).length, auth: g.enemies.auth }; })));
  // stand apart, near the boss; the boss holds still so that only what is asked for happens
  const at = await ev(lead, () => { const g = window.__SV.game, B = g.missions.boss, P = g.player; B.ai = () => {}; P.teleport(B.pos.x + 24, 0, B.pos.z, 0); P.vel.set(0, 0, 0); window.__SV.step(4); return [B.pos.x, B.pos.z]; });
  await ev(guest, (at) => { const g = window.__SV.game, P = g.player; P.teleport(at[0] - 24, 0, at[1], 0); P.vel.set(0, 0, 0); window.__SV.step(4); }, at); await pump(10);
  const en = await ev(lead, () => { const S = window.__SV, g = S.game, B = g.missions.boss; B.hurt(B.maxHp * 0.55, null, 1, { fromPlayer: true }); S.step(2); for (const e of g.enemies.list) if (e !== B) e.ai = () => {}; return { phase: B.phase, helpers: B.helpers || 0, n: g.enemies.list.filter((e) => e.alive && !e.passive).length, kinds: g.enemies.list.filter((e) => e.alive && !e.passive && e !== B).map((e) => e.kind), frac: +(B.hp / B.maxHp).toFixed(2), targets: g.enemies.targets.filter((t) => t.isPlayer || t.isLocal === false).length }; }); await pump(14);
  const gs = await ev(guest, () => { const g = window.__SV.game, L = g.enemies.list.filter((e) => e.alive && !e.passive), b = L.find((e) => e.cfg && e.cfg.boss); return { n: L.length, frac: b ? +(b.hp / b.maxHp).toFixed(2) : null, phase: b ? b.phase : null, helpers: b ? b.helpers || 0 : null }; });
  // the new attack, aimed at every player
  const h0 = await Promise.all([lead, guest].map((t) => ev(t, () => { const g = window.__SV.game, P = g.player; P.invuln = 0; P.maxHp = P.hp = 5000; return g.enemies.warned || 0; })));
  const rings = await ev(lead, special); await pump(5);
  const during = await Promise.all([lead, guest].map((t) => ev(t, () => { const g = window.__SV.game; return { warned: g.enemies.warned || 0, hp: g.player.hp }; }))); await pump(40);
  const after = await Promise.all([lead, guest].map((t) => ev(t, () => { const g = window.__SV.game, P = g.player, hp = P.hp; P.invuln = 1e9; return Math.round(5000 - hp); })));
  await ev(lead, () => { const S = window.__SV, B = S.game.missions.boss; B.hurt(1e7, null, 1, { fromPlayer: true }); S.step(5); }); await pump(10); await sleep(3400); await pump(12);
  const end = await Promise.all([lead, guest].map((t) => ev(t, (id) => { const g = window.__SV.game; return { state: g.missions.state, done: (JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).done || {})[id] || 0, left: g.enemies.list.filter((e) => e.alive && e.cfg && e.cfg.boss).length }; }, id)));
  return { st, en, gs, rings, ringsSeen: [during[0].warned - h0[0], during[1].warned - h0[1]], hpDuring: [during[0].hp, during[1].hp], hurt: after, end, ok: st[0].state === 'running' && st[1].state === 'guest' && st[0].id === id && st[1].id === id && st[0].obj === st[1].obj && st[0].bosses === 1 && st[1].bosses === 1 && st[0].auth && !st[1].auth &&
    en.phase === 2 && en.helpers === nHelp && en.n === 1 + nHelp && en.kinds.every((k) => k === helperKind) && gs.n === 1 + nHelp && gs.helpers === 0 && Math.abs(gs.frac - en.frac) < 0.03 &&
    rings >= 2 && during[0].warned - h0[0] === rings && during[1].warned - h0[1] === rings && during[0].hp === 5000 && during[1].hp === 5000 && after[0] > 5 && after[1] > 5 &&
    end.every((e) => e.done >= 1 && e.left === 0) };
};
const k = await boss('warlord', 'thug', 2, () => { const g = window.__SV.game, B = g.missions.boss, C = B.cfg, w0 = g.enemies.warned || 0; B.rainOn(g.enemies.targets[0], C.rainN + 2, C.rainR, C.rainDmg * B.dmgMul, C.rainWarn, 0xffb060); return (g.enemies.warned || 0) - w0; });
check('two players fight Kragmaw: the leader starts the quest and the other is in it with the same objective and ONE boss; below half health exactly two imps join, called by the leader\'s game only, and the other player sees the same three enemies and the same health; Boulder Rain puts a warned blast under BOTH players (seven rings, the same seven in both games), nobody is hurt while they grow, both are hurt if they stand still; when he falls the quest is won for both',
  k.ok, J(k));
const m = await boss('matron', 'drone', 3, () => { const g = window.__SV.game, B = g.missions.boss, w0 = g.enemies.warned || 0; B.pat = 3; B.cast(); return (g.enemies.warned || 0) - w0; });
check('two players fight the Hex Matron: one boss, the same objective; below half health exactly three gloomwings join and both games have the same four enemies; her Runes go under BOTH players, with the same warning rings in both games, no hurt while they grow, hurt after for whoever stands still; the win is recorded for both',
  m.ok, J(m));
// ---- he leaves while holding something: it does not stay hanging in the other game
await Promise.all([A, B].map((t) => ev(t, () => { const g = window.__SV.game; g.missions.stop(); window.IN(); window.__SV.step(3); }))); await pump(6);
const c2 = await ev(A, () => { const S = window.__SV, g = S.game, D = g.destruct, H = g.hero, rec = window.CAR(); window.IN({ p: window.LP }); window.PUT(rec.d.x, 0, rec.d.z); D.syncCars(); window.IN({ p: window.LP, grip: 1 }); S.step(4); return { held: !!(H.held && H.held[1]) }; }); await pump(12);
const b5 = await held(B); await ev(A, () => window.__SV.game.leaveSquad()); await pump(12);
const b6 = await ev(B, () => { const g = window.__SV.game; return { n: g.destruct.peerHeld.size, peers: g.net ? g.net.peers.size : 0 }; });
check('two players: if he leaves the squad with a car in his hand, the car in his hand is removed from the other game with him; no errors on either page', c2.held && b5.n === 1 && b6.n === 0 && b6.peers === 0 && A.errors.length === 0 && B.errors.length === 0, J({ c2, before: b5.n, b6, errors: A.errors.concat(B.errors).slice(0, 2) }));
await B.close();

// ================================================================ one player: the Foundry Titan's Slag Rain
const ti = await ev(A, () => { const S = window.__SV, g = S.game, P = g.player, out = {}; S.start('aetherion', 'titan'); P.invuln = 1e9; P.maxHp = P.hp = 5000; window.IN(); S.step(20); const e = g.enemies.list.find((x) => x.kind === 'titan'); if (!e) return { none: true };
  out.hp = Math.round(e.maxHp); P.teleport(e.pos.x + 28, 0, e.pos.z, 0); P.vel.set(0, 0, 0); S.step(6); for (const k in e.cd) e.cd[k] = 99; e.attack = null; e.cd.rain = 0; const w0 = g.enemies.warned || 0; P.invuln = 0; let n = 0; while (!(e.rains >= 1) && n++ < 72 * 4) S.step(1);
  out.rains = e.rains || 0; out.rings = (g.enemies.warned || 0) - w0; out.cd = +e.cd.rain.toFixed(1); S.step(72); out.early = Math.round(5000 - P.hp); S.step(72 * 2); out.still = Math.round(5000 - P.hp);
  // again, and this time he steps away when the rings appear
  for (const k in e.cd) e.cd[k] = 99; e.cd.rain = 0; P.hp = 5000; n = 0; while (!(e.rains >= 2) && n++ < 72 * 4) S.step(1); S.step(20); const h = g.rig.head; P.teleport(h.x + 14, 0, h.z + 14, 0); P.vel.set(0, 0, 0); S.step(72 * 3); out.moved = Math.round(5000 - P.hp); out.rains2 = e.rains; P.invuln = 1e9; g.missions.stop(); return out; });
check('the Foundry Titan (6,500 health at level 1) uses Slag Rain: five warning rings (one under the player, four around), nothing hurts in the first second, a player who stands still is hurt after, a player who steps away when the rings appear is not; it waits 10 s before the next',
  !ti.none && ti.hp >= 6500 && ti.rains === 1 && ti.rings === 5 && ti.cd > 8 && ti.early === 0 && ti.still > 10 && ti.rains2 === 2 && ti.moved === 0, J(ti));
check('no page errors (two-player and Titan pages)', A.errors.length === 0, J(A.errors.slice(0, 2)));
await A.close(); relay.close && relay.close();

// ================================================================ one player: every hero's skill tree, bought at the HQ console with the controller
const H = await open(); const hv = (f, a) => H.t.page.evaluate(f, a);
await hv(() => { const k = 'skyline-vanguard/save/v1', d = JSON.parse(localStorage.getItem(k) || '{}'); d.credits = 200000; localStorage.setItem(k, JSON.stringify(d)); });
await H.t.page.reload(); await H.t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 120000 });
await hv(() => { for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = 'none'; } window.__SV.game.settings.set('unlockAll', true); });
const btn = (id) => hv((id) => { const p = window.__SV.game.hub.con; p.refresh && p.refresh(); const b = p.buttons.find((q) => q.id === id); return b ? { enabled: b.enabled !== false, label: b.label || b.text || '' } : null; }, id);
const trees = {}; let allOk = true; const bad = [];
for (const id of ['threadrunner', 'aetherion', 'tempestforge', 'earthshatter', 'bastion', 'razorback', 'redline', 'dealer', 'riftrunner', 'mysticwarden', 'chaosweaver', 'shadowclaw', 'chaosmerc', 'voidfang', 'infernowraith']) {
  await hv((id) => { const S = window.__SV; S.hub(id); S.game.hero.prof.sp = 0; S.game.hero.prof.skills = {}; S.game.hero.mods = S.game.hero.computeMods(); }, id); await H.inj(); await H.step(5); await H.click('hub.con', 'tabSkills');
  const defs = await hv(() => window.__SV.game.hero.def.skills.map((s) => ({ id: s.id, req: s.req, cost: s.cost, max: s.max, mods: s.mods })));
  const first = defs[0], child = defs.find((s) => s.req.length);
  // no points: nothing can be bought
  const noPts = await btn('sk' + first.id); await H.click('hub.con', 'sk' + first.id); const r0 = await hv((s) => window.__SV.game.hero.prof.skills[s] || 0, first.id);
  await hv(() => { window.__SV.game.hero.prof.sp = 40; window.__SV.game.hub.con.invalidate(); }); await H.step(2);
  const avail = await btn('sk' + first.id), locked = child ? await btn('sk' + child.id) : null; if (child) await H.click('hub.con', 'sk' + child.id); const rl = child ? await hv((s) => window.__SV.game.hero.prof.skills[s] || 0, child.id) : 0;
  const chips0 = await hv(() => window.__SV.save().credits); let spent = 0;
  for (const s of defs) { await H.click('hub.con', 'sk' + s.id); spent += s.cost; }
  const got = await hv(() => { const g = window.__SV.game, h = g.hero; return { ranks: { ...h.prof.skills }, sp: h.prof.sp, mods: { ...h.mods }, chips: window.__SV.save().credits, tab: g.hub.tab }; });
  const want = {}; for (const s of defs) for (const k in s.mods) want[k] = (want[k] || 0) + s.mods[k];
  const modsOk = Object.keys(want).every((k) => Math.abs((got.mods[k] || 0) - want[k]) < 1e-9), ranksOk = defs.every((s) => got.ranks[s.id] === 1);
  const maxed = defs.filter((s) => s.max === 1).length ? (await btn('sk' + defs.find((s) => s.max === 1).id)) : null;
  const ok = noPts && !noPts.enabled && r0 === 0 && avail && avail.enabled && (!child || (locked && !locked.enabled && rl === 0)) && ranksOk && modsOk && got.sp === 40 - spent && got.chips < chips0 && got.tab === 'Skills';
  trees[id] = { skills: defs.length, bought: Object.keys(got.ranks).length, spLeft: got.sp, chips: chips0 - got.chips }; if (!ok) { allOk = false; bad.push({ id, noPts, r0, avail, locked, rl, ranksOk, modsOk, got, want, spent }); }
}
check('skill trees, bought with the controller at the HQ console, all fifteen heroes (0.28): with no points a skill\'s button is off and pressing it buys nothing; with points the first skill is on and one that needs another first is off and cannot be bought; then every skill in the tree is bought in order (one rank each): each is recorded, points and chips are taken, and the hero has exactly the effects the tree says, the 0.27.4 ones included',
  allOk, J(allOk ? trees : bad.slice(0, 2)));
// saved: after the page is loaded again the ranks are still there and the hero still has the effects; RESPEC gives everything back
await H.t.page.reload(); await H.t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 120000 });
await hv(() => { for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = 'none'; } window.__SV.game.settings.set('unlockAll', true); });
const kept = await hv(() => { const S = window.__SV, d = JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')); S.hub('bastion'); const h = S.game.hero; return { saved: ['bastion', 'earthshatter', 'razorback', 'tempestforge', 'dealer'].map((id) => Object.keys(d.heroes[id].skills).length), storm: h.mod('storm'), bounces: h.mod('bounces'), arsenal: h.mod('arsenal'), chips: S.save().credits, sp: h.prof.sp }; });
await H.inj(); await H.step(5); await H.click('hub.con', 'tabSkills'); await H.click('hub.con', 'respec');
const back = await hv(() => { const S = window.__SV, h = S.game.hero; return { ranks: Object.keys(h.prof.skills).length, sp: h.prof.sp, chips: S.save().credits }; });
check('skills are saved: after the game is loaded again all five reworked heroes still have their nine skills and Bastion Zero still has Storm Caller, Ricochet and the longer Arsenal; RESPEC at the console gives the points and the chips back',
  kept.saved.every((n) => n === 9) && kept.storm === 1 && kept.bounces === 1 && kept.arsenal === 2 && back.ranks === 0 && back.sp > kept.sp && back.chips > kept.chips, J({ kept, back }));
check('no page errors (console page)', H.pageErrors().length === 0, J(H.pageErrors().slice(0, 2)));
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); await H.t.close(); process.exit(fails ? 1 : 0);
