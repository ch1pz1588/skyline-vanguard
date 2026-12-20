// 0.23: two real game pages talk through the local relay. What each player's hero does is seen by the other (effects, a bigger Gamma
// Breaker, Redline's beams), the chosen character and health arrive, what a guest reports is checked by the host, bad messages are
// thrown away, and leaving and coming back leaves exactly one copy of each player.
import { launch, sleep } from './harness.mjs';
import { startRelay } from '../net/relay.mjs';
const relay = await startRelay(); const q = `?test=1&net=ws://127.0.0.1:${relay.port}`;
const A = await launch({ iwer: false, width: 320, height: 180, query: q }), B = await launch({ iwer: false, width: 320, height: 180, query: q });
for (const t of [A, B]) await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
const ev = (t, f, a) => t.page.evaluate(f, a);
const pump = async (n, per = 6) => { for (let i = 0; i < n; i++) { await Promise.all([A, B].map((t) => ev(t, (k) => window.__SV.step(k), per))); await sleep(25); } };
let fails = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails++; };
const J = JSON.stringify;
const pose = (t, right = {}) => ev(t, (right) => { const g = window.__SV.game; g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.3, 1.3, -0.3], q: [0, 0, 0, 1] }, right: { p: [0.3, 1.3, -0.3], q: [0, 0, 0, 1], ...right } }; }, right);
await Promise.all([A, B].map((t) => pose(t)));
await ev(A, () => { const S = window.__SV; S.game.settings.set('unlockAll', true); S.game.settings.set('name', 'Alpha'); S.hub('earthshatter'); });
await ev(B, () => { const S = window.__SV; S.game.settings.set('unlockAll', true); S.game.settings.set('name', 'Bravo'); S.hub('redline'); });
const [ja, jb] = await Promise.all([ev(A, () => window.__SV.join('FXFX')), ev(B, () => window.__SV.join('FXFX'))]);
await pump(20);
const peer = (t) => ev(t, () => { const g = window.__SV.game, n = g.net, p = [...n.peers.values()][0]; return p ? { n: n.peers.size, name: p.name, hero: p.heroId, heroName: p.heroName, hp: p.target ? p.target.hp : null, scale: p.avatar ? p.avatar.body.scale : null, avatars: g.scene.children.filter((c) => /^avatar-/.test(c.name) && c.visible).length, replayed: g.fx.replayed, sent: n.fxSent, rejected: n.rejected } : { n: 0, avatars: g.scene.children.filter((c) => /^avatar-/.test(c.name) && c.visible).length }; });
let a = await peer(A), b = await peer(B);
check('two players in one private room see each other: name, chosen character and health arrive on both sides', ja.status === 'connected' && jb.status === 'connected' && a.n === 1 && b.n === 1 && a.name === 'Bravo' && a.hero === 'redline' && b.name === 'Alpha' && b.hero === 'earthshatter' && b.heroName === 'Gamma Breaker' && a.hp === 100 && b.hp === 100, J([a, b]));
// A (Gamma Breaker) uses his ultimate and a clap: B's game draws the effects and sees him bigger
const r0 = b.replayed;
await ev(A, () => { const g = window.__SV.game, H = g.hero; g.player.ult = 100; g.fx.scope++; H.ultimate(); g.fx.scope--; }); await pump(12);
b = await peer(B); const afterUlt = b.replayed;
check("Gamma Breaker's ultimate on one headset is drawn on the other (rings, flashes and bursts replayed there), and the other player sees his whole body four times ordinary size (0.27.3)", afterUlt - r0 >= 5 && b.scale === 4, J({ replayed: afterUlt - r0, scale: b.scale }));
await ev(A, () => { window.__SV.step(72 * 15); }); await pump(12); b = await peer(B);
check('when Gamma Overload ends he is back to his normal size for the other player too (three times everyone else\'s, since 0.27.3)', b.scale === 3, J({ scale: b.scale }));
// B (Redline) fires his beam with the real input (hand at the ear, trigger + grip): A sees beams, with nobody calling anything by hand
a = await peer(A); const a0 = a.replayed; await pose(B, { p: [0.18, 1.58, -0.02] }); await pump(3); await pose(B, { p: [0.18, 1.58, -0.02], grip: 1, trigger: 1 }); await pump(12);
const bm = await ev(B, () => ({ beaming: window.__SV.game.hero.beaming, sent: window.__SV.game.net.fxSent })); await pose(B, {}); await pump(4); a = await peer(A);
check("Redline's Optic Barrage, fired with the controller, is seen by the other player as a beam (sent about ten times a second while it is on)", bm.beaming && bm.sent > 0 && a.replayed - a0 >= 4, J({ bm, replayed: a.replayed - a0 }));
await ev(B, () => { const g = window.__SV.game; g.player.ult = 100; g.hero.unleash(1); }); const a1 = (await peer(A)).replayed; await pump(10); a = await peer(A);
check("Redline's Optic Overload, which fills his own view, is a thick beam from his head for the other player", a.replayed - a1 >= 6, J({ replayed: a.replayed - a1 }));
await ev(B, () => window.__SV.game.hero.endUnleash(true)); await pump(3);
// bad effect messages are thrown away without an error
const before = (await peer(A)).replayed;
await ev(B, () => { const n = window.__SV.game.net; n.send('fx', [['r', 0 / 0, 0, 0, 0, 1, 0, 1, 1, 1], 'junk', ['zz', 1, 2, 3, 4], ['f', 1e9, 0, 0, 1, 1, 1], ['b', 0, 130, 0, 1, '5', 1, 1, 1], null]); n.send('fx', 'nonsense'); n.send('fx', { a: 1 }); }); await pump(6);
a = await peer(A);
check('nonsense effect messages (not numbers, far outside the world, unknown kinds, not a list) are ignored and break nothing', a.replayed === before && A.errors.length === 0, J({ replayed: a.replayed - before, errors: A.errors.slice(0, 2) }));
// the host checks what a guest reports before an enemy is touched (in the open world the squad leader runs the enemies: activities.js)
const lead = (await ev(A, () => window.__SV.game.net.isLeader)) ? A : B, guest = lead === A ? B : A;
const id = await ev(lead, () => { const S = window.__SV, g = S.game; S.step(2); g.enemies.clear(); S.spawn('thug', 0, 0, -6); const e = g.enemies.list.filter((q) => q.kind === 'thug').pop(); e.ai = () => {}; e.maxHp = e.hp = 5000; window._e = e; return e.id; });
await ev(guest, (id) => { const n = window.__SV.game.net; n.send('hit', { id, d: 1e9, k: null }); n.send('hit', { id, d: 0 / 0, k: null }); n.send('hit', { id, d: -50, k: null }); n.send('hit', { id, d: 40, k: [900, 0, 0] }); n.send('stun', { id, t: 1e6 }); n.send('stat', { id, k: 'explode', d: 5, p: 5 }); n.send('stat', { id, k: 'burn', d: 5, p: 1e9 }); n.send('throw', { id, v: [0, 5000, 0], d: 10 }); }, id); await pump(6);
const bad = await ev(lead, () => ({ hp: window._e.hp, rejected: window.__SV.game.net.rejected, burn: window._e.st.burn, stun: +window._e.stun.toFixed(0), auth: window.__SV.game.enemies.auth }));
await ev(guest, (id) => { window.__SV.game.net.send('hit', { id, d: 50, k: [3, 1, 0] }); }, id); await pump(6);
const good = await ev(lead, () => ({ hp: window._e.hp, rejected: window.__SV.game.net.rejected }));
const mirror = await ev(guest, (id) => { const g = window.__SV.game; return { auth: g.enemies.auth }; }, id);
check('the host (the squad leader; the other player does not run enemies) refuses impossible reports from a guest (a billion damage, not-a-number, negative, absurd knockback, endless stun, unknown or absurd status, absurd throw): eight refused, the enemy untouched; an honest 50 damage hit is applied', bad.auth && !mirror.auth && bad.hp === 5000 && bad.rejected === 8 && bad.burn === 0 && bad.stun <= 12 && good.hp === 4950 && good.rejected === 8, J({ bad, good, mirror }));
// 0.24: a new mission played together: the leader starts Hold the Relay, the guest is taken into it, sees the same objective, and the win is recorded for both
await ev(lead, () => { const g = window.__SV.game; g.enemies.clear(); g.startMission('relay'); }); await pump(25);
const ms = await Promise.all([lead, guest].map((t) => ev(t, () => { const g = window.__SV.game, M = g.missions; return { state: M.state, id: M.active && M.active.id, obj: M.objective, sub: M.sub, beacons: M.beaconBeams.length, auth: g.enemies.auth }; })));
await ev(lead, () => window.__SV.game.missions.complete()); await pump(15);
const md = await Promise.all([lead, guest].map((t) => ev(t, () => ((JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).done || {}).relay || 0))));
check('a new mission in a squad: the leader starts Hold the Relay and the other player is in it too, as a guest of the same mission with the same objective text and the beam to follow; when it is won, both have it recorded', ms[0].state === 'running' && ms[1].state === 'guest' && ms[0].id === 'relay' && ms[1].id === 'relay' && ms[0].obj === ms[1].obj && ms[1].beacons === 1 && ms[0].auth && !ms[1].auth && md[0] >= 1 && md[1] >= 1, J({ ms, md }));
await Promise.all([lead, guest].map((t) => ev(t, () => { const S = window.__SV; S.game.missions.stop(); S.step(3); }))); await pump(4);
// leaving and coming back
await ev(B, () => window.__SV.game.leaveSquad()); await pump(8); a = await peer(A);
check('when a player leaves, they are gone from the other game (no player listed, no body left standing) and nothing breaks', a.n === 0 && a.avatars === 0 && A.errors.length === 0, J(a));
const jb2 = await ev(B, () => window.__SV.join('FXFX')); await pump(20); a = await peer(A); b = await peer(B);
check('when they join again with the same code there is exactly one of each player again (no duplicates), with name and character', jb2.status === 'connected' && a.n === 1 && b.n === 1 && a.avatars === 1 && b.avatars === 1 && a.name === 'Bravo' && a.hero === 'redline', J([a, b]));
// a third player
const C = await launch({ iwer: false, width: 320, height: 180, query: q }); await C.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
await ev(C, () => { const S = window.__SV, g = S.game; g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.3, 1.3, -0.3], q: [0, 0, 0, 1] }, right: { p: [0.3, 1.3, -0.3], q: [0, 0, 0, 1] } }; g.settings.set('unlockAll', true); g.settings.set('name', 'Charlie'); S.hub('razorback'); });
const jc = await ev(C, () => window.__SV.join('FXFX')); for (let i = 0; i < 20; i++) { await Promise.all([A, B, C].map((t) => ev(t, () => window.__SV.step(6)))); await sleep(25); }
const three = await Promise.all([A, B, C].map((t) => ev(t, () => { const g = window.__SV.game, n = g.net; return { n: n.peers.size, heroes: [...n.peers.values()].map((p) => p.heroId).sort().join(), avatars: g.scene.children.filter((c) => /^avatar-/.test(c.name) && c.visible).length, leaders: n.isLeader ? 1 : 0 }; })));
check('a third player joins the same room: each of the three sees the other two with their characters, and exactly one of them is the squad leader', jc.status === 'connected' && three.every((x) => x.n === 2 && x.avatars === 2) && three[0].heroes === 'razorback,redline' && three[2].heroes === 'earthshatter,redline' && three.reduce((s, x) => s + x.leaders, 0) === 1, J(three));
// 0.27: a building one player brings down is down for the others too
const wk = await A.page.evaluate(() => { const D = window.__SV.game.destruct, r = D.blds.find((q) => !q.safe); D.damage(r, 1e7, null); return { id: r.id, dead: r.dead, n: D.blds.length }; });
for (let i = 0; i < 12; i++) { await Promise.all([A, B, C].map((t) => ev(t, () => window.__SV.step(6)))); await sleep(25); }
const wk2 = await Promise.all([B, C].map((t) => t.page.evaluate((id) => { const D = window.__SV.game.destruct, r = D.blds[id]; return { dead: r.dead, n: D.blds.length, open: window.__SV.game.collision.clear(r.box[0] - 3, 5, (r.box[2] + r.box[5]) / 2, r.box[0] + 3, 5, (r.box[2] + r.box[5]) / 2) }; }, wk.id)));
check('0.27: a building one player brings down comes down in the other two games as well (same building, walls gone from their collision world)', wk.dead && wk2.every((q) => q.dead && q.open && q.n === wk.n), J([wk, wk2]));
// 0.27.3: a card one player throws is a card in the other players' games too
await A.page.evaluate(() => { const g = window.__SV.game, V = g.player.c.constructor, h = g.rig.head; g.projectiles.fire({ kind: 'card', pos: new V(h.x, h.y + 1, h.z), vel: new V(0, 6, 0), dmg: 1, life: 2.2, hex: 0xff3fb4, scale: 1.8, look: 1 }); });
for (let i = 0; i < 4; i++) { await Promise.all([A, B, C].map((t) => ev(t, () => window.__SV.step(3)))); await sleep(25); }
const cards = await Promise.all([B, C].map((t) => t.page.evaluate(() => { const PR = window.__SV.game.projectiles; return PR.pool.filter((s) => s.on && s.cfg.card).map((s) => s.kind + ':' + s.look + ':' + s.scale); })));
check('0.27.3: a card thrown by one player flies as a card (same size, same fully-charged look) in the other two games', cards.every((c) => c.length === 1 && c[0] === 'acard:1:1.8'), J(cards));
check('no page errors on any of the three', A.errors.length + B.errors.length + C.errors.length === 0, J([A.errors.slice(0, 2), B.errors.slice(0, 2), C.errors.slice(0, 2)]));
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); await Promise.all([A.close(), B.close(), C.close()]); relay.close && relay.close(); process.exit(fails ? 1 : 0);
