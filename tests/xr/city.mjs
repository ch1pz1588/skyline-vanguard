// The daytime city: sunny sky and lighting, facades with shops, billboards, street trees, furniture, door canopies, traffic that brakes for
// you, the big wheel, storms that darken the day and light the windows, and nothing placed inside anything else.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 640, height: 400 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a);

// ---- daylight ----
const day = await ev(() => { const S = window.__SV, g = S.game; S.start('monkey', 'patrol'); g.missions.stop(); g.player.teleport(-30, 1, 60, 0); S.step(30);
  const f = g.scene.fog.color, L = g.scene.children.filter((o) => o.isLight); const sun = L.find((o) => o.isDirectionalLight), hemi = L.find((o) => o.isHemisphereLight);
  return { day: +g.world.skyDay.toFixed(2), region: g.world.region, fog: [f.r, f.g, f.b].map((v) => +v.toFixed(2)), dens: +g.scene.fog.density.toFixed(4), sun: +sun.intensity.toFixed(2), hemi: +hemi.intensity.toFixed(2), sky: !!g.city.sky.material.uniforms.uClouds.value, shadow: !!g.city.group.getObjectByName('cityGround').material.uniforms.uShadow.value }; });
check('the city is in full daylight: bright blue haze, a strong sun, clouds in the sky and shadows baked onto the streets', day.region === 'city' && day.day > 0.97 && day.fog[2] > 0.6 && day.fog[2] > day.fog[0] && day.dens < 0.002 && day.sun > 2 && day.sky && day.shadow, JSON.stringify(day));

// ---- what stands in the streets ----
const c = await ev(() => { const g = window.__SV.game, C = g.city, col = g.collision, P = 72, off = (v) => Math.abs(v - Math.round(v / P) * P), band = (x, z) => Math.max(off(x), off(z));
  const kinds = {}; for (const p of C.billboards.placed) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
  const tb = C.trees.map((q) => band(q.x, q.z)), t0 = C.trees[0];
  const places = Object.values(C.furniturePlaces).flat().map((q) => band(q[0], q[1]));
  const bench = C.furniturePlaces.bench[0], d0 = C.doors[0];
  const m = C.billboards.mesh.material.map;
  return { boards: C.billboards.placed.length, kinds, atlas: [m.image.width, m.image.height], trees: C.trees.length, treeBand: [Math.min(...tb), Math.max(...tb)].map((v) => +v.toFixed(1)), trunk: col.inside(t0.x, 1.5, t0.z, 0), crown: col.inside(t0.x, 4.6 * t0.s, t0.z, 0),
    fur: C.furniture, furBand: [Math.min(...places), Math.max(...places)].map((v) => +v.toFixed(1)), bench: col.inside(bench[0], 0.3, bench[1], 0), doors: C.doors.length, canopy: col.inside(d0.x + d0.nx * 0.6, 3.1, d0.z + d0.nz * 0.6, 0), underCanopy: col.inside(d0.x + d0.nx * 0.6, 1.5, d0.z + d0.nz * 0.6, 0),
    styles: [...new Set(Array.from(g.city.group.getObjectByName('buildings').geometry.attributes.aStyle.array).filter((_, i) => i % 2 === 0))].sort() };
});
check('billboards with made-up brands hang on walls and stand on roofs, with tall signs and the bank\'s name board (one shared picture)', c.boards > 120 && c.kinds.wall > 30 && c.kinds.roof >= 3 && c.kinds.tall > 40 && c.kinds.bank === 1 && c.atlas[0] === 2048, JSON.stringify({ boards: c.boards, kinds: c.kinds, atlas: c.atlas }));
check('street trees line the sidewalks (never the road); trunks and crowns are solid, so you can climb them', c.trees > 200 && c.treeBand[0] > 22.5 && c.treeBand[1] < 25 && c.trunk && c.crown, JSON.stringify({ trees: c.trees, band: c.treeBand, trunk: c.trunk, crown: c.crown }));
check('benches, planters, cafe tables, hydrants, mailboxes, bins, newspaper boxes and bus shelters stand on the sidewalks', ['bench', 'planter', 'cafe', 'hydrant', 'mailbox', 'bin', 'news', 'shelter'].every((k) => c.fur[k] > 5) && c.furBand[0] > 22.5 && c.furBand[1] < 25 && c.bench, JSON.stringify({ fur: c.fur, band: c.furBand }));
check('every street door has a canopy over it that you can stand on and walk under', c.doors > 300 && c.fur.canopy === c.doors && c.canopy && !c.underCanopy, JSON.stringify({ doors: c.doors, canopies: c.fur.canopy, solid: c.canopy, under: c.underCanopy }));
check('buildings come in brick, stone and glass (plus the headquarters, containers and chimneys)', [0, 1, 2, 3, 4, 5].every((s) => c.styles.includes(s)), JSON.stringify(c.styles));

// ---- nothing sits inside the new props ----
const clash = await ev(() => { const S = window.__SV, g = S.game, C = g.collision, bad = []; S.crystals(true); S.step(3);
  const chk = (kind, x, y, z, pad) => { if (C.inside(x, y, z, pad)) bad.push([kind, Math.round(x), Math.round(z)]); };
  for (const v of g.activities.givers) chk('giver ' + v.m.id, v.x, v.y + 0.9, v.z, 0.35); for (const s of g.chests.sites) chk('chest', s.x, s.y + 0.4, s.z, 0.3); for (const s of g.crystals.sites) chk('crystal', s.x, s.y + 0.5, s.z, 0.4);
  const n = { givers: g.activities.givers.length, chests: g.chests.sites.length, crystals: g.crystals.sites.length }; S.crystals(false); return { bad, n }; });
check('mission givers, treasure chests and chip crystals are all clear of trees, signs and furniture', clash.bad.length === 0 && clash.n.givers >= 6 && clash.n.chests >= 15 && clash.n.crystals >= 30, JSON.stringify(clash));

// ---- traffic ----
const cars = await ev(() => { const g = window.__SV.game, C = g.city, D = C.drive, d = D[0], lane0 = D.map((q) => (q.horiz ? q.z : q.x));
  const p = { x: d.horiz ? d.x + d.dir * 12 : d.x, y: 1, z: d.horiz ? d.z : d.z + d.dir * 12 }, start = d.horiz ? d.x : d.z; for (let i = 0; i < 360; i++) C.update(1 / 72, i / 72, p);
  const moved = ((d.horiz ? d.x : d.z) - start) * d.dir, stopped = d.v; const away = { x: 0, y: 131, z: 0 };
  for (let i = 0; i < 360; i++) C.update(1 / 72, 5 + i / 72, away); const resumed = d.v;
  // someone high above the road (a hero swinging past) does not stop the traffic
  const q0 = D[5], above = { x: q0.horiz ? q0.x + q0.dir * 10 : q0.x, y: 20, z: q0.horiz ? q0.z : q0.z + q0.dir * 10 }; for (let i = 0; i < 100; i++) C.update(1 / 72, 12 + i / 72, above); const overhead = q0.v;
  let minGap = 1e9; for (let i = 0; i < 1500; i++) { C.update(1 / 72, 20 + i / 72, away); if (i > 900 && i % 50 === 0) for (const q of D) if (q.ahead) { let gap = ((q.horiz ? q.ahead.x : q.ahead.z) - (q.horiz ? q.x : q.z)) * q.dir; if (gap < 0) gap += 656; minGap = Math.min(minGap, gap); } }
  const inLane = D.every((q, i) => Math.abs((q.horiz ? q.z : q.x) - lane0[i]) < 1e-6), onRoad = D.every((q) => { const a = Math.abs((q.horiz ? q.z : q.x) - (Math.round(((q.horiz ? q.z : q.x) - 36) / 72) * 72 + 36)); return a > 3 && a < 10; });
  return { n: D.length, moved: +moved.toFixed(1), stopped, resumed, overhead, minGap: +minGap.toFixed(1), inLane, onRoad, cabs: g.cityData.cars.filter((q) => q.color[0] > 0.9 && q.color[1] > 0.7 && q.color[2] < 0.2).length };
});
check('traffic drives along the lanes, brakes for a player standing in the road and drives on once the road is clear', cars.n === 150 && cars.moved > 1 && cars.moved < 7 && cars.stopped === 0 && cars.resumed > 6 && cars.overhead > 6, JSON.stringify(cars));
// 0.22: the sedan is shaded smoothly (it looked dented), and cars and enemies have a soft shadow under them
const pol = await ev(() => { const S = window.__SV, g = S.game, C = g.city.cars, hi = C.fleet.find((f) => f.hi).hi, N = hi.geometry.attributes.normal, P = hi.geometry.attributes.position; const seen = new Map(); let shared = 0, same = 0, unit = 0;
  for (let i = 0; i < N.count; i++) { const k = Math.round(P.getX(i) * 250) + ',' + Math.round(P.getY(i) * 250) + ',' + Math.round(P.getZ(i) * 250), j = seen.get(k); if (Math.abs(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) - 1) < 0.02) unit++; if (j === undefined) { seen.set(k, i); continue; } shared++; if (N.getX(i) * N.getX(j) + N.getY(i) * N.getY(j) + N.getZ(i) * N.getZ(j) > 0.999) same++; }
  g.enemies.clear(); S.spawn('thug', 2, 0, -6); S.spawn('drone', -2, 3, -6); S.step(60); const es = g.enemies.shadows, m = new (g.camera.matrix.constructor)(); es.getMatrixAt(0, m); const e0 = g.enemies.list[0];
  const r = { smooth: +(same / shared).toFixed(2), unit: unit === N.count, carShadows: C.shadows.count, cars: C.count, enemyShadows: es.count, under: +Math.hypot(m.elements[12] - e0.pos.x, m.elements[14] - e0.pos.z).toFixed(2), onGround: +m.elements[13].toFixed(2) }; g.enemies.clear(); S.step(2); r.after = es.count; return r; });
check('0.22: most corners of the sedan now share one shading direction with their neighbours (smooth panels, sharp edges kept), every car has a shadow, and each enemy has one on the ground right under it that goes when the enemy does', pol.smooth > 0.6 && pol.smooth < 0.99 && pol.unit && pol.carShadows === pol.cars && pol.enemyShadows === 2 && pol.under < 0.01 && pol.onGround < 0.2 && pol.after === 0, JSON.stringify(pol));
// 0.21: the headquarters is Vanguard Tower, the game's own landmark, built round the shaft and roof that were already there
const tw = await ev(() => { const S = window.__SV, g = S.game, T = g.scene.getObjectByName('vanguardTower'); if (!T) return null; const names = T.children.map((c) => c.name), holo = T.getObjectByName('towerHologram'), C = g.collision; g.city.update(0.016, 10); const r0 = holo.rotation.y; g.city.update(0.016, 12);
  const hit = C.raycast(30, 60, 16.6, -1, 0, 0, 40), deck = C.groundHeight(22.5, 0, 125, 0), roof = C.groundHeight(0, 5.5, 136, 0), steel = T.getObjectByName('towerSteel');
  return { names: [...new Set(names)].sort(), plates: names.filter((n) => n === 'towerEmblem').length, turned: Math.abs(holo.rotation.y - r0 - 0.7) < 1e-6, holoY: holo.position.y, pylonAt: hit ? +(30 - hit.t).toFixed(1) : null, deck: +deck.toFixed(1), roof: +roof.toFixed(1), tris: steel.geometry.index ? steel.geometry.index.count / 3 : steel.geometry.attributes.position.count / 3 }; });
check('0.21: Vanguard Tower stands at the middle of the city: steel pylons, lights, an emblem on each of its four faces, a hologram turning above the roof and a beam; a pylon is solid, you can stand on the halo deck 16.5 m under the roof, and the roof you spawn on is where it was', tw && tw.names.join() === 'towerBeam,towerEmblem,towerHologram,towerLights,towerSteel' && tw.plates === 4 && tw.turned && tw.holoY === 156 && tw.pylonAt === 18.6 && tw.deck === 113.5 && tw.roof === 130 && tw.tris < 400, JSON.stringify(tw));
// 0.19: billboards no longer flicker against their walls (drawn as nearer at any distance) or show a line of the next picture along an edge
const bb = await ev(() => { const g = window.__SV.game, m = g.scene.getObjectByName('billboards'), mat = m.material, uv = m.geometry.attributes.uv, W = mat.map.image.width, H = mat.map.image.height; let inset = 1e9;
  const edge = (v, step) => Math.abs(v - Math.round(v / step) * step);
  for (let i = 0; i < uv.count; i++) { const u = uv.getX(i) * W, t = (1 - uv.getY(i)) * H, wide = t < H / 2 - 0.5 || (t < H / 2 + 0.5 && uv.getY(i) > 0.5); inset = Math.min(inset, wide ? edge(u, 512) : edge(u, 204), wide ? edge(t, 256) : edge(t, 1024)); }
  return { n: uv.count / 4, offset: mat.polygonOffset, factor: mat.polygonOffsetFactor, units: mat.polygonOffsetUnits, mips: mat.map.generateMipmaps, insetPx: +inset.toFixed(2) }; });
check('0.19: billboards are drawn in front of their walls at any distance (the cause of the flicker), all 301 still there, and each picture is read 3 pixels inside its own edge of the sheet (was 2)', bb.n === 301 && bb.offset && bb.factor < 0 && bb.units < 0 && bb.mips && bb.insetPx >= 2.9, JSON.stringify(bb));
// 0.18: the cars are the player's sedan model in seven colours; the model is drawn for the cars near you, a plain box for the rest
const sedan = await ev(async () => { const S = window.__SV, g = S.game, F = g.city.cars.fleet, D = g.city.drive, P = g.player; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const count = () => ({ hi: F.reduce((n, f) => n + (f.hi ? f.hi.count : 0), 0), lo: F.reduce((n, f) => n + f.lo.count, 0) });
  const d = D[0]; P.teleport(d.x + 4, 0.4, d.z + 4, 0); P.vel.set(0, 0, 0); S.step(3); await wait(350); const street = count(), near = g.city.cars.near;
  P.teleport(0, 200, 0, 0); P.vel.set(0, 0, 0); S.step(3); await wait(350); const high = count(); P.teleport(36, 0.3, 100, 0); S.step(3);
  const geo = F[0].hi && F[0].hi.geometry, t = geo ? geo.attributes.aTint : null; let cols = new Set(); if (t) for (const f of F) { const a = f.hi.geometry.attributes.aTint; cols.add([a.getX(0), a.getY(0), a.getZ(0)].map((v) => v.toFixed(2)).join()); }
  return { colours: F.length, model: !!geo, tris: geo ? geo.attributes.position.count / 3 : 0, shared: F.every((f) => f.hi && f.hi.geometry.attributes.position === geo.attributes.position), street, near, high }; });
check('traffic is the sedan model in seven colours (one shape, shared); the cars near you on the street are drawn as the model and the rest as plain boxes; from high above none are', sedan.colours === 7 && sedan.model && sedan.tris > 3000 && sedan.tris < 4500 && sedan.shared && sedan.street.hi >= 1 && sedan.street.hi < 40 && sedan.street.hi + sedan.street.lo === 150 && sedan.near === sedan.street.hi && sedan.high.hi === 0 && sedan.high.lo === 150, JSON.stringify(sedan));
check('cars keep their distance, stay in their lanes, and many are yellow cabs', cars.minGap > 6 && cars.inLane && cars.onRoad && cars.cabs > 40, JSON.stringify(cars));

// ---- the big wheel ----
const wh = await ev(() => { const g = window.__SV.game, W = g.city.wheel, p = W.group.position, gy = g.world.h(p.x, p.z); const rot = W.group.children.find((o) => o.isGroup), r0 = rot.rotation.z; g.city.update(1 / 72, g.time + 20, null);
  return { z: p.z, onGround: Math.abs(p.y - gy) < 0.01, turned: rot.rotation.z !== r0, gondolas: W.group.children.find((o) => o.isInstancedMesh).count, base: g.collision.inside(p.x, p.y + 0.5, p.z, 0) }; });
check('a big wheel with sixteen gondolas stands just south of the city and turns', wh.z > 340 && wh.onGround && wh.turned && wh.gondolas === 16 && wh.base, JSON.stringify(wh));

// ---- weather and regions ----
const sky = await ev(() => { const S = window.__SV, g = S.game, out = {}; g.player.teleport(-30, 1, 60, 0); S.step(10); const sun = g.scene.children.find((o) => o.isDirectionalLight);
  out.before = +g.world.skyDay.toFixed(2); const i0 = sun.intensity; S.storm(true); S.step(420); out.storm = +g.world.skyDay.toFixed(2); out.dimmer = sun.intensity < i0 - 0.2; out.fogDark = g.scene.fog.color.b < 0.55;
  S.storm(false); S.step(900); out.after = +g.world.skyDay.toFixed(2);
  g.player.teleport(700, g.world.h(700, 0) + 2, 0, 0); S.step(260); out.volcano = { region: g.world.region, day: +g.world.skyDay.toFixed(2) };
  g.player.teleport(-30, 1, 60, 0); S.step(320); out.back = { region: g.world.region, day: +g.world.skyDay.toFixed(2) }; return out; });
check('a thunderstorm darkens the day (and lights the windows and lamps); afterwards the sun comes back', sky.before > 0.97 && sky.storm < 0.6 && sky.dimmer && sky.fogDark && sky.after > 0.9, JSON.stringify(sky));
check('the map is just the city (0.17): where the volcano used to be is still "city", in full daylight', sky.volcano.region === 'city' && sky.volcano.day > 0.95 && sky.back.region === 'city' && sky.back.day > 0.95, JSON.stringify({ volcano: sky.volcano, back: sky.back }));

// ---- cost ----
await ev(() => { const S = window.__SV, g = S.game; g.player.teleport(-30, 1, 60, 0); g.enemies.clear(); S.step(5); }); await new Promise((r) => setTimeout(r, 600));
const cost = await ev(() => { const r = window.__SV.game.renderer.info.render; return { tris: r.triangles, calls: r.calls }; });
check('a street view stays under 200,000 triangles and 130 draw calls', cost.tris < 200000 && cost.calls < 130, JSON.stringify(cost));
// the bust on the HQ pedestal is as heavy as a player: it must only be drawn while you are at HQ
const bust = await ev(() => { const S = window.__SV, g = S.game, a = g.hub.avatar; const street = a ? a.group.visible : null; S.hub(g.hero.id); S.step(10); const b = g.hub.avatar, hq = b ? b.group.visible : null; let tris = 0; b && b.group.traverse((m) => { if (m.isMesh && m.visible) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return { street, hq, tris: Math.round(tris), atHQ: g.atHQ() }; });
check('the hero bust at HQ is not drawn out in the city, and is drawn at HQ', bust.street === false && bust.hq === true && bust.tris > 10000, JSON.stringify(bust));
const errs = t.errors.filter((e) => !/ERR_TUNNEL|fonts\.g|GPU stall/.test(e));
check('no page errors (every shader compiles)', errs.length === 0, JSON.stringify(errs.slice(0, 4)));
await t.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
