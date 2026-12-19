// The open world: regions in their own parts of one map, standing and pushing on terrain, the Undervault cavern, beacons and fast travel,
// the portal to The Veil and back, lava, low gravity, roaming enemies (never at HQ), and the race / collect / clear activities and the leash.
import { open, checker } from './vr.mjs';
const C = checker(), check = C.check;
const { ev, step, st, inj, click, shot, pageErrors, t } = await open({ query: '?test=1&world=full' }); // (since 0.17 the game ships with just the city; this suite keeps the wider world, which is still in the code, working)
const S = () => ev(() => window.__SV.state());
await ev(() => window.__SV.hub('monkey')); await inj(); await step(5);
// ---- regions
const reg = await ev(() => {
  const W = window.__SV.game.world, R = 720, out = {}, A = { volcano: 0, alien: Math.PI / 4, forest: Math.PI / 2, under: 3 * Math.PI / 4, ruins: Math.PI, portal: -3 * Math.PI / 4, ice: -Math.PI / 2, lab: -Math.PI / 4 };
  for (const k in A) { const x = Math.cos(A[k]) * R, z = Math.sin(A[k]) * R; out[k] = W.regionAt(x, W.h(x, z) + 2, z); }
  out.city = W.regionAt(0, 130, 0); out.dimension = W.regionAt(6000, 300, 0); out.cavern = W.regionAt(-730, -40, 780); return out;
});
check('one map: city, ruins, forest, volcano, ice, lab, alien land, underground and portal fields each in their own direction, plus The Veil', Object.entries({ volcano: 'volcano', alien: 'alien', forest: 'forest', under: 'under', ruins: 'ruins', portal: 'portal', ice: 'ice', lab: 'lab', city: 'city', dimension: 'dimension', cavern: 'under' }).every(([k, v]) => reg[k] === v), JSON.stringify(reg));
// ---- terrain: land on it, push on it with your hands
const F = await ev(() => { const g = window.__SV.game, x = 30, z = 640, gh = g.collision.groundHeight(x, z, 1e4); g.player.teleport(x, gh + 2.5, z, 0); return { x, z, gh, th: g.world.h(x, z) }; });
st.left = { p: [-0.25, 1.5, -0.3], q: [0, 0, 0, 1] }; st.right = { p: [0.25, 1.5, -0.3], q: [0, 0, 0, 1] }; await inj(); await step(160);
let s = await S(); check('falling onto the forest floor you land on the terrain at your body height', s.grounded && Math.abs(s.pos[1] - F.gh - s.rest) < 0.2 && F.gh >= F.th - 0.05, JSON.stringify({ y: s.pos[1], gh: +F.gh.toFixed(2), rest: s.rest }));
check('the forest region is entered (banner, music, saved as explored)', await ev(() => { const g = window.__SV.game; return g.world.region === 'forest' && g.musicMood() === 'forest' && !!(window.localStorage.getItem('skyline-vanguard/save/v1') || '').includes('"forest":true'); }));
const hy = 1.6 - s.rest - 0.08; // hands just below the ground
st.left = { p: [-0.25, hy, -0.4], q: [0, 0, 0, 1] }; st.right = { p: [0.25, hy, -0.4], q: [0, 0, 0, 1] }; await inj(); await step(20); // hands set down on the ground (gently: a fast push would be a jump)
const p0 = (await S()).pos; const touch0 = (await S()).touch;
for (let k = 1; k <= 10; k++) { st.left.p = [-0.25, hy, -0.4 + k * 0.065]; st.right.p = [0.25, hy, -0.4 + k * 0.065]; await inj(); await step(2); }
const p1 = (await S()).pos; const moved = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
check('hands touch the terrain and pushing it back moves you forward', moved > 0.3 && p1[2] < p0[2], `moved ${moved.toFixed(2)} m ${JSON.stringify(touch0)}`);
st.left = { p: [-0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; st.right = { p: [0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; await inj();
// ---- roaming enemies: around you out here, never at HQ
await step(700);
const amb = await ev(() => { const g = window.__SV.game, h = g.rig.head, a = g.enemies.list.filter((e) => e.alive && e.ambient); return { n: a.length, d: a.map((e) => Math.round(Math.hypot(e.pos.x - h.x, e.pos.z - h.z))) }; });
check('roaming enemies appear around you in the wild', amb.n > 0, JSON.stringify(amb));
await shot('world-forest');
// ---- the Undervault cavern
const cav = await ev(() => { const g = window.__SV.game, c = g.collision; return { top: +c.groundHeight(-730, 780, 1e4).toFixed(1), floor: +c.groundHeight(-730, 780, -30).toFixed(1) }; });
check('the Undervault is a real cavern under the hills (land above, cave floor below)', cav.top > 0 && Math.abs(cav.floor + 40) < 1, JSON.stringify(cav));
await ev(() => window.__SV.game.player.teleport(-730, -39, 780, 0)); await step(120); s = await S();
check('you can stand on the cavern floor', s.grounded && Math.abs(s.pos[1] - (cav.floor + s.rest)) < 0.2, JSON.stringify(s.pos));
// ---- low gravity in the alien landscape
await ev(() => { const g = window.__SV.game, x = 660, z = 560; g.player.teleport(x, g.collision.groundHeight(x, z, 1e4) + 0.1, z, 0); }); await step(4);
check('the alien landscape has low gravity', (await ev(() => window.__SV.game.player.zoneGrav)) === 0.5);
// ---- lava
const lava = await ev(() => { const g = window.__SV.game, L = g.world.lava[0]; g.player.hp = g.player.maxHp; g.player.invuln = 0; g.player.teleport(L.x, L.y + 0.05, L.z, 0); return { x: L.x, z: L.z }; });
await step(8); const lv = await ev(() => { const g = window.__SV.game; return { hp: Math.round(g.player.hp), vy: +g.player.vel.y.toFixed(1), region: g.world.region }; });
check('lava in the volcano burns and throws you up', lv.region === 'volcano' && lv.hp < 100 && lv.vy > 2, JSON.stringify(lv));
// ---- beacons and fast travel
const bc = await ev(() => { const g = window.__SV.game, b = g.world.beacons.find((q) => q.id === 'lab') || g.world.beacons[1]; g.player.teleport(b.x + 2, b.y, b.z + 2, 0); return { id: b.id, x: b.x, z: b.z }; });
await step(6); check('walking up to a beacon unlocks fast travel there', await ev((id) => window.__SV.game.world.found(id), bc.id), bc.id);
await ev(() => window.__SV.hub()); await inj(); await step(4); await ev(() => { window.__SV.game.hub.tab = 'Map'; window.__SV.game.hub.con.invalidate(); }); await step(2);
await click('hub.con', 'cmtv' + bc.id); await step(4);
const ft = await ev(() => { const h = window.__SV.game.rig.head; return [h.x, h.z]; }); check('the HQ map fast-travels you to it', Math.hypot(ft[0] - bc.x, ft[1] - bc.z) < 12, JSON.stringify({ ft, bc }));
// ---- the portal to The Veil and back
await ev(() => { const g = window.__SV.game, p = g.world.portal; g.player.teleportHead(p.x, p.y, p.z, 0); }); await step(6);
const veil = await ev(() => { const g = window.__SV.game, h = g.rig.head; return { x: Math.round(h.x), region: g.world.region }; });
check('stepping into the portal takes you to The Veil', veil.x > 4000 && veil.region === 'dimension', JSON.stringify(veil));
await step(160); s = await S(); check('The Veil has ground to stand on', s.grounded && s.pos[1] > 250, JSON.stringify(s.pos));
await ev(() => { const g = window.__SV.game, p = g.world.dimPortal; g.player.teleportHead(p.x, p.y, p.z, 0); }); await step(150);
const back = await ev(() => { const g = window.__SV.game, h = g.rig.head; return { x: Math.round(h.x), z: Math.round(h.z), region: g.world.region }; });
check('and its return portal brings you back to the portal fields', back.x < 0 && back.region === 'portal', JSON.stringify(back));
// ---- activities: a ring race up the ice peak, collecting cores in the alien land, clearing the Undervault, and the leash
await ev(() => { window.__SV.game.hero.prof.level = 10; window.__SV.start('monkey', 'icepeak'); }); await step(3);
const nRings = await ev(() => window.__SV.game.missions.course.length);
for (let i = 0; i < nRings; i++) { await ev((i) => { const g = window.__SV.game, c = g.missions.course[i]; g.player.teleportHead(c.x, c.y, c.z, 0); }, i); await step(2); }
let ms = await ev(() => { const g = window.__SV.game; return { state: g.missions.state, rings: g.missions.raceIdx }; });
check('Ice Peak race: flying through all 7 rings in order completes it', nRings === 7 && ms.state === 'complete', JSON.stringify({ nRings, ms }));
await ev(() => { window.__SV.game.missions.stop(); window.__SV.start('monkey', 'alienhunt'); }); await step(3);
const nCores = await ev(() => window.__SV.game.missions.cores.length);
for (let i = 0; i < nCores; i++) { await ev((i) => { const g = window.__SV.game, c = g.missions.cores[i].o.position; g.player.teleportHead(c.x, c.y, c.z, 0); }, i); await step(3); }
ms = await ev(() => window.__SV.game.missions.state); check('Crash Site hunt: touching all 6 cores completes it', nCores === 6 && ms === 'complete', JSON.stringify({ nCores, ms }));
await ev(() => { window.__SV.game.missions.stop(); window.__SV.start('monkey', 'undervault'); }); await step(120);
const nFoes = await ev(() => window.__SV.game.enemies.list.filter((e) => e.alive && !e.ambient).length);
await ev(() => { const g = window.__SV.game; for (const e of g.enemies.list) if (e.alive && !e.ambient) e.hurt(1e5, null); }); await step(150);
ms = await ev(() => window.__SV.game.missions.state); check('Undervault: defeating every enemy down there completes it', nFoes >= 6 && ms === 'complete', JSON.stringify({ nFoes, ms }));
await ev(() => { window.__SV.game.missions.stop(); window.__SV.start('monkey', 'labdefense'); }); await step(3);
await ev(() => { const g = window.__SV.game; g.player.teleport(-400, 200, 400, 0); }); for (let i = 0; i < 12; i++) await step(150);
ms = await ev(() => { const g = window.__SV.game; return { active: !!g.missions.active, mode: g.mode }; }); check('leaving an activity far behind for 20 s abandons it (you stay in the world)', !ms.active && ms.mode === 'world', JSON.stringify(ms));
// ---- no roaming enemies at HQ
await ev(() => window.__SV.hub()); await inj(); await step(600);
const hq = await ev(() => { const g = window.__SV.game, h = g.rig.head, a = g.enemies.list.filter((e) => e.alive && e.ambient); return { n: a.length, near: a.filter((e) => Math.hypot(e.pos.x - h.x, e.pos.z - h.z) < 45).length }; });
check('no roaming enemies come to HQ (the far ones are cleared away)', hq.near === 0 && hq.n === 0, JSON.stringify(hq));
// ---- frame cost at a few places (for the record)
const perf = [];
for (const [name, x, z] of [['HQ', 0, 9], ['city street', 120, -40], ['forest', 30, 640], ['volcano', 860, 160], ['ice', -12, -980]]) {
  perf.push(await ev(([name, x, z]) => { const g = window.__SV.game; if (name !== 'HQ') g.player.teleport(x, g.collision.groundHeight(x, z, 1e4) + 0.05, z, 0); else g.goHub(); window.__SV.step(30); g.renderer.render(g.scene, g.camera); const i = g.renderer.info.render; return { name, calls: i.calls, tris: i.triangles }; }, [name, x, z]));
}
console.log('INFO frame cost:', JSON.stringify(perf));
const bad = pageErrors(); check('no page errors', bad.length === 0, JSON.stringify(bad.slice(0, 6)));
console.log(C.fails ? `\n${C.fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(C.fails ? 1 : 0);
