// The map is just the city (0.17): no outer regions, roads, beacons or far missions; water and a boundary round the city; you cannot leave.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a);
const w = await ev(() => { const S = window.__SV, g = S.game, W = g.world; g.settings.set('unlockAll', true); S.start('aetherion', 'roam'); g.missions.stop && g.missions.stop(); g.enemies.clear(); g.player.invuln = 1e9; S.step(20);
  let ground = 0, far = 0; for (const l of W.terrain.group.children) { ground++; if (Math.max(Math.abs(l.position.x), Math.abs(l.position.z)) > 520) far++; }
  return { regions: Object.keys(g.worldRegions), beacons: W.beacons.map((b) => b.id), ground, far, props: !!W.group.getObjectByName('regionProps'), sea: !!W.group.getObjectByName('sea'), limits: !!W.group.getObjectByName('limits'), regionFar: W.regionAt(900, 20, -700), missions: g.activities.givers.map((v) => v.m.id + ':' + v.m.region + ':' + Math.round(Math.max(Math.abs(v.x), Math.abs(v.z)))), tris: g.renderer.info.render.triangles }; });
check('there is one region, the city; the only fast-travel point is HQ; nothing of the outer regions is built (only the ground the city stands on, no regional scenery), and there is water round the city', w.regions.join() === 'city' && w.beacons.join() === 'hq' && w.ground >= 8 && w.ground <= 16 && w.far === 0 && !w.props && w.sea && w.limits && w.regionFar === 'city', JSON.stringify({ regions: w.regions, beacons: w.beacons, ground: w.ground, props: w.props, sea: w.sea }));
check('every mission is in the city, and the Titan\'s gate is among them (moved to Foundry Plaza)', w.missions.length >= 6 && w.missions.every((m) => m.split(':')[1] === 'city' && +m.split(':')[2] < 340) && w.missions.some((m) => m.startsWith('titan:')), JSON.stringify(w.missions));
// you cannot leave: fly at the edge in each direction, on the ground and high up
const edge = await ev(() => { const S = window.__SV, g = S.game, P = g.player, out = []; for (const [x, z, y, vx, vz] of [[330, 0, 0.3, 40, 0], [-330, 40, 120, -60, 0], [10, 330, 0.3, 0, 40], [0, -330, 200, 0, -80], [330, 330, 60, 50, 50]]) { P.teleport(x, y, z, 0); let far = 0; for (let k = 0; k < 90; k++) { P.vel.set(vx, P.vel.y, vz); S.step(1); far = Math.max(far, Math.abs(P.c.x), Math.abs(P.c.z)); } out.push(Math.round(far)); }
  const wall = g.world.limits.visible, op = +g.world.limitMat.opacity.toFixed(2), hits = g.world.limitHits || 0; P.teleport(0, 0.3, 60, 0); S.step(10); return { far: out, wall, op, hits, wallMid: g.world.limits.visible }; });
check('pushed hard at the edge in five places (on the ground and in the air) you stop at the city limit, 348 m out; the wall of light shows there and not in the middle of town', edge.far.every((d) => d <= 349) && edge.far.some((d) => d >= 347) && edge.wall && edge.op > 0.2 && edge.hits >= 1 && !edge.wallMid, JSON.stringify(edge));
const arena = await ev(() => { const S = window.__SV, g = S.game, P = g.player; P.teleport(0, 302, 520, 0); P.vel.set(0, 0, 0); S.step(5); return { z: Math.round(P.c.z), y: Math.round(P.c.y) }; });
check('the Battle Hub island (above the south edge) is still reachable', arena.z > 500 && arena.y > 280, JSON.stringify(arena));
const pe = t.errors.map((e) => e.split('\n')[0]); check('no page errors', pe.length === 0, JSON.stringify(pe.slice(0, 4)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
