// 0.28.1: the polish pass. Leaks on hero change, shaders built before they are needed, demons kept out of walls without getting stuck, other
// players drawn where they really are, less network traffic, held weapons shown in the mirror and to the squad, and the balance changes.
import { launch, sleep } from './harness.mjs';
import { startRelay } from '../net/relay.mjs';
let fails = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails++; };
const J = JSON.stringify;
const t = await launch({ iwer: false, width: 480, height: 300, query: '?test=1&traffic=1' });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
const ev = (f, a) => t.page.evaluate(f, a);
await ev(() => { for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = 'none'; } const S = window.__SV, g = S.game; g.settings.set('unlockAll', true); g.activities.ambT = 1e9;
  window.IN = (r = {}, l = {}, q = [0, 0, 0, 1]) => { g.input.inject = { head: { p: [0, 1.6, 0], q }, left: { p: [-0.25, 1.3, -0.35], q: [0, 0, 0, 1], ...l }, right: { p: [0.25, 1.3, -0.35], q: [0, 0, 0, 1], ...r } }; };
  window.FRAMES = (n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }); window.IN(); });

// ---- 1. nothing left on the GPU when the hero changes; 2. shaders are built before the first use
const gp = await ev(async () => { const S = window.__SV, g = S.game, R = g.renderer, o = {}; S.start('bastion', 'patrol'); g.missions.stop(); g.enemies.clear(); g.player.teleport(36, 0, 150, 0); g.player.invuln = 1e9; await window.FRAMES(10);
  const tex0 = R.info.memory.textures, geo0 = R.info.memory.geometries; for (let k = 0; k < 8; k++) { g.setHero(k % 2 ? 'bastion' : 'razorback'); await window.FRAMES(3); } o.tex = R.info.memory.textures - tex0; o.geo = R.info.memory.geometries - geo0;
  o.ult = []; for (const id of ['tempestforge', 'redline', 'chaosweaver', 'infernowraith']) { S.start(id, 'patrol'); g.missions.stop(); g.player.teleport(36, 0, 150, 0); await window.FRAMES(4); const p0 = R.info.programs.length; g.player.ult = 100; if (id === 'redline') g.hero.unleash(1); else if (id === 'tempestforge') g.hero.transform(); else g.hero.ultimate(); await window.FRAMES(30); o.ult.push(R.info.programs.length - p0); if (id === 'redline') g.hero.endUnleash(true); }
  const p1 = R.info.programs.length; g.fx.explosion(g.rig.head.clone().setY(1), 4, 0xffa040); await window.FRAMES(5); o.boom = R.info.programs.length - p1; o.warmed = g.warmed || 0; return o; });
check('changing hero eight times leaves no textures or geometry behind on the graphics card (it left two textures each time: the hands\' skeletons); and the shaders are built in advance: the first ultimate of four heroes and the first explosion build no new shader in the middle of play (each did, a stop of up to 46 ms in the emulator)',
  gp.tex <= 0 && gp.geo <= 2 && gp.ult.every((n) => n === 0) && gp.boom === 0 && gp.warmed > 0, J(gp));

// ---- 3. demons: not inside walls, and not stuck where a lamp post stands close to a shop front
const dm = await ev(() => { const S = window.__SV, g = S.game, P = g.player, col = g.collision, o = { inside: 0, samples: 0 }; S.start('tempestforge', 'patrol'); g.missions.stop(); g.enemies.clear(); P.invuln = 1e9; P.teleport(108, 0, 108, 0); S.step(5); const V = P.c.constructor;
  const e = g.enemies.spawn('brute', new V(49.2, 1.45, 80), 1); e.riseT = 0; const z0 = e.pos.z; let zmin = 1e9, zmax = -1e9;
  for (let f = 0; f < 72 * 6; f++) { S.step(1); zmin = Math.min(zmin, e.pos.z); zmax = Math.max(zmax, e.pos.z); if (f % 12 === 0) { o.samples++; if (col.inside(e.pos.x, e.pos.y, e.pos.z, 0.05)) o.inside++; } }
  o.range = +(zmax - zmin).toFixed(1);
  // a crowd chasing round a block
  g.enemies.clear(); const M = g.missions; M.loc = { x: 36, y: 0, z: 108 }; for (let k = 0; k < 18; k++) { const q = M.spawnGround(['thug', 'grub', 'brute', 'ram', 'hexer'][k % 5], 36, 108, 45); if (q) q.riseT = 0; }
  const path = [[36, 36], [108, 36], [108, 108], [36, 108]]; let inside2 = 0, n2 = 0; for (let f = 0; f < 72 * 20; f++) { const seg = Math.floor(f / 360) % 4, u = (f % 360) / 360, a = path[seg], b = path[(seg + 1) % 4]; P.teleport(a[0] + (b[0] - a[0]) * u, 0, a[1] + (b[1] - a[1]) * u, 0); S.step(1); if (f % 36) continue; for (const q of g.enemies.list) { if (!q.alive || q.passive || q.kind === 'drone') continue; n2++; if (col.inside(q.pos.x, q.pos.y, q.pos.z, 0.05)) inside2++; } }
  o.crowd = [inside2, n2]; return o; });
check('a brute walking down the narrow strip between a lamp post and a shop front is never found with its middle inside the wall (it was), and does not stand stuck there (it turns back at the post and goes the other way); eighteen demons chasing round a block are never found inside a wall',
  dm.inside === 0 && dm.range > 4 && dm.crowd[0] === 0 && dm.crowd[1] > 300, J(dm));

// ---- 7. the balance changes
const bl = await ev(() => { const S = window.__SV, g = S.game, T = {}; const H = (id) => { S.start(id, 'patrol'); g.missions.stop(); return g.hero; };
  T.shadowclaw = H('shadowclaw').def.basic.melee; T.voidfang = H('voidfang').def.basic.melee; const sc = H('shadowclaw'); T.scCd = [sc.meleeCdMul(), (sc.predT = 5, sc.meleeCdMul())]; sc.predT = 0;
  return T; });
check('balance (0.28.1, from the measurements in docs/STATUS.md): Shadowclaw\'s claws hit harder (2.1, was 1.25) and come quicker (0.6 of the usual wait, 0.45 in Predator Mode); Voidfang\'s claws 2.5 (was 1.7); the other changes are covered by their own suites (seven, aetherion, redline)',
  bl.shadowclaw === 2.1 && bl.voidfang === 2.5 && bl.scCd[0] === 0.6 && bl.scCd[1] === 0.45, J(bl));
check('no page errors (one player)', t.errors.length === 0, J(t.errors.slice(0, 3)));
await t.close();

// ---- two players: 4. drawn where they are; 5. less traffic; 6. what is in their hands
const relay = await startRelay(); const q = `?test=1&net=ws://127.0.0.1:${relay.port}`;
const A = await launch({ iwer: false, width: 320, height: 180, query: q }), B = await launch({ iwer: false, width: 320, height: 180, query: q });
for (const p of [A, B]) await p.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
const pv = (p, f, a) => p.page.evaluate(f, a);
for (const [p, n, h] of [[A, 'A', 'chaosmerc'], [B, 'B', 'tempestforge']]) await pv(p, ([n, h]) => { const S = window.__SV, g = S.game; g.settings.set('unlockAll', true); g.settings.set('name', n); g.activities.ambT = 1e9; g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.25, 1.3, -0.35], q: [0, 0, 0, 1] }, right: { p: [0.25, 1.3, -0.35], q: [0, 0, 0, 1] } }; S.start(h, 'patrol'); g.missions.stop(); g.enemies.clear(); g.player.invuln = 1e9; g.player.teleport(-200, 40, -200, 0); S.step(3); }, [n, h]);
const [ja, jb] = await Promise.all([pv(A, () => window.__SV.join('P281')), pv(B, () => window.__SV.join('P281'))]);
for (let i = 0; i < 20; i++) { await Promise.all([A, B].map((p) => pv(p, () => window.__SV.step(6)))); await sleep(25); }
// moving at 15 m/s; real time and game time kept together
await pv(A, () => { window._x = -200; });
const errs = []; for (let i = 0; i < 60; i++) { const t0 = Date.now();
  const a = await pv(A, () => { const S = window.__SV, g = S.game, P = g.player; for (let k = 0; k < 4; k++) { window._x += 15 / 72; P.teleport(window._x, 40, -200, 0); P.vel.set(15, 0, 0); S.step(1); } return g.rig.head.toArray(); });
  const b = await pv(B, () => { const S = window.__SV, g = S.game; S.step(4); const p = [...g.net.peers.values()][0]; return p && p.head ? p.head.toArray() : null; });
  if (i > 15 && b) errs.push(Math.hypot(a[0] - b[0], a[2] - b[2])); const w = 1000 / 18 - (Date.now() - t0); if (w > 0) await sleep(w); }
errs.sort((x, y) => x - y); const med = +errs[errs.length >> 1].toFixed(2);
check('two players: a player moving at 15 m/s is drawn where they are: half the time within 0.45 m of their real place in the other game (before 0.28.1, 1.05 m behind: poses come 15 times a second and were not carried forward)', ja.status === 'connected' && jb.status === 'connected' && med < 0.45, J({ median: med, p90: +errs[Math.floor(errs.length * 0.9)].toFixed(2) }));
// held weapons
await pv(A, () => { const g = window.__SV.game; g.input.inject.right = { p: [0.25, 1.3, -0.35], q: [0, 0, 0, 1], grip: 1 }; g.input.inject.left = { p: [-0.25, 1.3, -0.35], q: [0, 0, 0, 1], trigger: 1 }; window.__SV.step(6); });
for (let i = 0; i < 12; i++) { await Promise.all([A, B].map((p) => pv(p, () => window.__SV.step(6)))); await sleep(25); }
const mine = await pv(A, () => window.__SV.game.hero.heldBits()), seen = await pv(B, () => { const p = [...window.__SV.game.net.peers.values()][0], h = p && p.avatar && p.avatar.body.held; return h ? h.map((m) => (m ? (m.visible ? 1 : 0) : -1)) : null; });
await pv(A, () => { const g = window.__SV.game; g.input.inject.right = { p: [0.25, 1.3, -0.35], q: [0, 0, 0, 1] }; g.input.inject.left = { p: [-0.25, 1.3, -0.35], q: [0, 0, 0, 1] }; window.__SV.step(6); });
for (let i = 0; i < 12; i++) { await Promise.all([A, B].map((p) => pv(p, () => window.__SV.step(6)))); await sleep(25); }
const after = await pv(B, () => { const p = [...window.__SV.game.net.peers.values()][0], h = p && p.avatar && p.avatar.body.held; return h ? h.filter((m) => m && m.visible).length : -1; });
check('two players: a Chaos Mercenary with a katana in his right hand and a pistol in his left is seen holding exactly those by the other player (they saw empty hands), and seen with empty hands again when he puts them away', mine === 6 && J(seen) === J([0, 1, 1, 0]) && after === 0, J({ mine, seen, after }));
// traffic: demons that stand still are not resent between key frames
const lead = (await pv(A, () => window.__SV.game.net.isLeader)) ? A : B;
await pv(lead, () => { const S = window.__SV, g = S.game, V = g.rig.head.constructor, h = g.rig.head; for (let k = 0; k < 12; k++) { const e = g.enemies.spawn('thug', new V(h.x + (k - 6) * 2, 1, h.z - 12), 1); if (e) { e.riseT = 0; e.ai = () => {}; } } const n = g.net; window._rows = 0; window._snaps = 0; const s0 = n.send.bind(n); n.send = (t, d, to) => { if (t === 'snap') { window._snaps++; window._rows += Array.isArray(d) ? d.length : d.p.length; } return s0(t, d, to); }; });
for (let i = 0; i < 40; i++) { await Promise.all([A, B].map((p) => pv(p, () => window.__SV.step(4)))); await sleep(20); }
const tr = await pv(lead, () => ({ snaps: window._snaps, rows: window._rows })), gs = await pv(lead === A ? B : A, () => window.__SV.game.enemies.list.filter((e) => e.alive && !e.passive).length);
check('two players: twelve demons standing still are sent once a second, not ten times (rows sent over about 2 s: about 24, not 240), and the other player still has all twelve', tr.rows > 0 && tr.rows <= 48 && gs === 12, J({ ...tr, guestHas: gs }));
check('no page errors (two players)', A.errors.length + B.errors.length === 0, J(A.errors.concat(B.errors).slice(0, 3)));
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); await Promise.all([A.close(), B.close()]); relay.close && relay.close(); process.exit(fails ? 1 : 0);
