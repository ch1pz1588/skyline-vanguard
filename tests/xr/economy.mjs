// Demons, chips and everything you spend them on: sculpted demon bodies (near and far meshes), demons that pop when beaten, chips that
// burst out and fly to you, chip crystals to mine, gift codes, hero mastery, and skills that cost chips.
import { launch, sleep } from './harness.mjs';
const t = await launch({ iwer: false, width: 640, height: 400 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
const ev = (f, a) => t.page.evaluate(f, a);
let fails = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails++; };
await ev(() => window.__SV.crystals(true));
await ev(() => { const g = window.__SV.game; g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.3, 1.1, -0.3], q: [0, 0, 0, 1] }, right: { p: [0.3, 1.1, -0.3], q: [0, 0, 0, 1] } }; });

// ---- demons
const d = await ev(() => {
  const S = window.__SV, g = S.game; S.start('threadrunner', 'roam'); S.step(5); g.player.teleport(-259, 0.2, -288, 0); S.step(30); g.enemies.clear();
  for (const [k, dx, dy, dz] of [['thug', -1, -0.6, -2.4], ['drone', 1, 0.6, -5], ['brute', 3, -0.3, -9], ['thug', 2, -0.6, -40]]) S.spawn(k, dx, dy, dz);
  S.step(4);
  return g.enemies.list.filter((e) => !e.passive).map((e) => { const geo = e.body.geometry; return { kind: e.kind, tris: geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3, glow: !!geo.attributes.aGlow, lod: e.lod, wings: e.wings ? e.wings.length : 0, y: +e.pos.y.toFixed(2) }; });
});
check('imps, gloomwings and brutes are sculpted demons with glowing parts', d.length === 4 && d.every((e) => e.glow && e.tris > 1000), JSON.stringify(d.map((e) => [e.kind, e.tris])));
check('gloomwings have two flapping bat wings', d.find((e) => e.kind === 'drone').wings === 2);
check('demons use lighter meshes with distance: full within reach, half a few steps away, a quarter far off', d[0].lod === 0 && d[2].lod === 2 && d[3].lod === 1 && d[3].tris < d[0].tris * 0.5 && d[2].tris < 9000, JSON.stringify(d.map((e) => [e.kind, e.lod, e.tris])));
const fall = await ev(() => { const S = window.__SV, g = S.game; S.step(120); return g.enemies.list.filter((e) => e.kind !== 'drone' && !e.passive).map((e) => +e.pos.y.toFixed(2)); });
check('walking demons that start with their feet in the ground climb out (they used to fall out of the world)', fall.every((y) => y > -1 && y < 3), JSON.stringify(fall));

// ---- defeat: the demon pops, chips burst out and fly to you, the HUD counts them as they land
const k = await ev(() => {
  const S = window.__SV, g = S.game, e = g.enemies.list.filter((q) => q.kind === 'thug').sort((a, b) => a.pos.distanceTo(g.rig.head) - b.pos.distanceTo(g.rig.head))[0]; const c0 = S.save().credits;
  e.hurt(99999, null, 1, {}); S.step(2); const out = { c1: S.save().credits - c0, dying: g.enemies.dying.length, flying: g.chips.list.length, shown: g.chips.shown(S.save().credits) - c0 };
  S.step(40); out.dyingAfter = g.enemies.dying.length; S.step(220); out.flyingAfter = g.chips.list.length; out.shownAfter = g.chips.shown(S.save().credits) - c0; return out;
});
check('a beaten demon pays chips (14 for an imp)', k.c1 === 14, JSON.stringify(k));
check('it swells and pops instead of vanishing', k.dying === 1 && k.dyingAfter === 0, JSON.stringify([k.dying, k.dyingAfter]));
check('its chips burst out, then fly to you; the HUD counter catches up as they land', k.flying >= 2 && k.shown < 14 && k.flyingAfter === 0 && k.shownAfter === 14, JSON.stringify(k));

// ---- chip crystals
const cr = await ev(() => {
  const S = window.__SV, g = S.game; g.goHub(); S.step(10); const s = g.crystals.sites[0]; g.player.teleport(s.x, s.y - 0.6, s.z + 3, 0); S.step(40);
  const c = g.crystals.nearest(g.rig.head); if (!c) return { none: true, sites: g.crystals.sites.length };
  const kinds = g.crystals.sites.reduce((m, q) => (m[q.where] = (m[q.where] || 0) + 1, m), {});
  const c0 = S.save().credits, hp0 = c.hp; c.hurt(30, null, 1, {}); S.step(12); const perHit = S.save().credits - c0;
  const lock = g.hero.pickEnemy(g.rig.head.clone(), c.pos.clone().sub(g.rig.head).normalize(), 40, 30, false);
  const counted = g.enemies.countKind(); c.hurt(9999, null, 1, {}); S.step(3); const total = S.save().credits - c0; const kills = S.stats().kills;
  S.step(60); const s0 = g.crystals.sites[0], back0 = !!(s0.e && s0.e.alive); s0.wait = 0; S.step(40); const back1 = !!(s0.e && s0.e.alive);
  return { kinds, hp0, perHit, total, lockedOn: lock ? lock.kind : null, counted, kills, back0, back1, n: g.crystals.sites.length };
});
check('chip crystals are placed in the gym, on sidewalks and on rooftops (the map is just the city since 0.17)', cr.kinds && cr.kinds.gym === 1 && cr.kinds.city >= 15 && cr.kinds.roof >= 6 && Object.keys(cr.kinds).length === 3, JSON.stringify(cr.kinds));
check('hitting a crystal chips a few chips off it; breaking it bursts out more', cr.perHit === 2 && cr.total === 34, JSON.stringify(cr));
check('crystals are not demons: no lock-on, not counted as enemies or kills', cr.lockedOn === null && cr.counted === 0, JSON.stringify(cr));
check('a broken crystal grows back later', !cr.back0 && cr.back1, JSON.stringify([cr.back0, cr.back1]));

// ---- gift codes
const gc = await ev(() => {
  const S = window.__SV, g = S.game, c0 = S.save().credits, res = [];
  const red = (c) => { const h = g.hub; h.code = c; h.tab = 'Codes'; h.con.invalidate(); h.con.refresh(); const b = h.con.buttons.find((q) => q.id === 'kgo'); b.cb(); return h.msg; };
  res.push(red('SKYLINE')); const c1 = S.save().credits; res.push(red('skyline')); res.push(red('NOTACODE')); const c2 = S.save().credits;
  return { res, gain: c1 - c0, again: c2 - c1, codes: S.save().codes };
});
check('a gift code pays out once (case does not matter), unknown codes are refused', gc.gain === 500 && gc.again === 0 && gc.codes.SKYLINE && /already/.test(gc.res[1]) && /not a code/.test(gc.res[2]), JSON.stringify(gc));

// ---- skills cost chips as well as points; respec refunds both
const sk2 = await ev(() => {
  const S = window.__SV, g = S.game, h = g.hub; h.tab = 'Skills'; h.heroSel = 'threadrunner'; const hero = S.game.hero; const prof = hero.prof; prof.sp = 3; const c0 = S.save().credits;
  h.con.invalidate(); h.con.refresh(); const b = h.con.buttons.find((q) => q.id.startsWith('sk') && q.enabled); if (!b) return { none: true };
  b.cb(); const c1 = S.save().credits; const spent = c0 - c1, sp1 = prof.sp; h.con.invalidate(); h.con.refresh(); const rb = h.con.buttons.find((q) => q.id === 'respec'); rb.cb(); const c2 = S.save().credits;
  return { spent, sp1, refund: c2 - c1, label: b.id };
});
check('upgrading a skill costs a skill point and chips; respec gives both back', sk2.spent >= 100 && sk2.sp1 === 2 && sk2.refund === sk2.spent, JSON.stringify(sk2));

// ---- hero mastery from defeats
const ms = await ev(() => {
  const S = window.__SV, g = S.game, id = g.hero.id, m0 = S.save().mastery[id], dm0 = g.hero.dmgMul();
  for (let i = 0; i < 25; i++) g.rewardKill('thug', 1, null); const m1 = S.save().mastery[id], dm1 = g.hero.dmgMul();
  return { m0, m1, ratio: +(dm1 / dm0).toFixed(3) };
});
check('25 defeats as a hero raise its mastery, and mastery adds damage', ms.m1 === ms.m0 + 1 && ms.ratio > 1.015, JSON.stringify(ms));

const errs = t.errors.filter((e) => !/ERR_TUNNEL|fonts\.g|GPU stall/.test(e));
check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 4)));
await t.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
