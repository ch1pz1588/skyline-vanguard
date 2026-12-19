// The superhero comic layer and the second HERO x HERO pass: comic words and the hit combo, superhero landings, the transform title
// card, demons rising out of summoning circles, Elite demons, buying a hero with chips, and treasure chests.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 640, height: 400 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
const ev = (f, a) => t.page.evaluate(f, a);
let fails = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails++; };
await ev(() => { const g = window.__SV.game; g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.3, 1.4, -0.2], q: [0, 0, 0, 1] }, right: { p: [0.3, 1.4, -0.2], q: [0, 0, 0, 1] } }; });
await ev(() => { const S = window.__SV, g = S.game; S.start('earthshatter', 'roam'); S.step(5); g.player.teleport(-259, 0.2, -288, 0); S.step(40); g.enemies.clear(); });
const mk = (k, dx, dy, dz, o) => ev(([k, dx, dy, dz, o]) => { const g = window.__SV.game, h = g.rig.head; const e = g.enemies.spawn(k, h.clone().set(h.x + dx, h.y + dy, h.z + dz), 1, 0, o || { elite: false }); return e ? e.id : 0; }, [k, dx, dy, dz, o]);

// ---- summoning circle
await mk('thug', 1.2, -0.6, -4);
const rise = await ev(() => { const S = window.__SV, g = S.game, e = g.enemies.list.find((q) => q.kind === 'thug'); const a = { riseT: +e.riseT.toFixed(2), scale: +e.body.scale.x.toFixed(2) }; S.step(3); a.scale2 = +e.body.scale.x.toFixed(2); a.y2 = +e.body.position.y.toFixed(2); S.step(60); a.after = +e.body.scale.x.toFixed(2); a.afterY = +e.body.position.y.toFixed(2); a.riseEnd = e.riseT <= 0; return a; });
check('a demon rises out of a summoning circle (small and low at first, full size after half a second)', rise.riseT > 0.4 && rise.scale2 < 0.6 && rise.y2 < -0.5 && rise.riseEnd && rise.after > 0.95 && Math.abs(rise.afterY) < 0.1, JSON.stringify(rise));

// ---- comic words and the combo counter
const cw = await ev(() => {
  const S = window.__SV, g = S.game, e = g.enemies.list.find((q) => q.kind === 'thug'); e.ai = () => {}; const w0 = g.comic.words;
  e.hurt(5, null, 1, {}); S.step(1); const light = g.comic.words - w0; e.hurt(45, null, 1, {}); S.step(1); const heavy = g.comic.words - w0 - light;
  for (let i = 0; i < 3; i++) { e.hp = 9999; e.hurt(2, null, 1, {}); S.step(2); } const combo = g.comic.combo, vis = g.comic.counter.visible; S.step(260); const after = g.comic.combo;
  e.hp = 1; const w1 = g.comic.words; e.hurt(50, null, 1, {}); S.step(2); return { light, heavy, combo, vis, after, ko: g.comic.words - w1 };
});
check('heavy hits pop a comic word (POW!, BAM!...), light ones do not', cw.light === 0 && cw.heavy === 1, JSON.stringify(cw));
check('landing hits in a row shows a combo counter, which runs out after a pause', cw.combo >= 5 && cw.vis && cw.after === 0, JSON.stringify(cw));
check('knocking a demon out pops a comic word too', cw.ko >= 1, JSON.stringify(cw));

// ---- superhero landing
await ev(() => { const g = window.__SV.game; g.enemies.clear(); });
await mk('thug', 1.4, -0.6, -1.8); await mk('thug', -1.8, -0.6, -1.2); await mk('thug', 9, -0.6, -9);
const land = await ev(() => {
  const S = window.__SV, g = S.game; S.step(50); for (const e of g.enemies.list) e.ai = () => {}; const hp0 = g.enemies.list.map((e) => e.hp), L0 = S.stats().landings || 0;
  g.player.teleport(-259, 18, -288, 0); for (let i = 0; i < 240; i++) { S.step(1); if (g.player.grounded || g.player.planted) break; } S.step(2);
  const near = g.enemies.list.slice(0, 2).map((e, i) => Math.round(hp0[i] - e.hp)), far = Math.round(hp0[2] - g.enemies.list[2].hp);
  // a small hop does nothing
  const L1 = S.stats().landings || 0; g.player.teleport(-259, 1.5, -288, 0); for (let i = 0; i < 120; i++) { S.step(1); if (g.player.grounded || g.player.planted) break; } S.step(2);
  return { count: L1 - L0, near, far, hop: (S.stats().landings || 0) - L1 };
});
check('dropping from a height makes a superhero landing that hurts and throws nearby demons', land.count === 1 && land.near.every((d) => d > 15) && land.far === 0, JSON.stringify(land));
check('an ordinary small drop is not a superhero landing', land.hop === 0, JSON.stringify(land));

// ---- transform title card
const card = await ev(() => { const S = window.__SV, g = S.game; g.transform('aetherion', { instant: true }); S.step(5); const on = !!(g.comic.cardS && g.comic.cardS.visible); S.step(150); return { on, off: !g.comic.cardS.visible }; });
check('transforming shows the hero\'s comic title card, which then flies away', card.on && card.off, JSON.stringify(card));

// ---- elite demons
await ev(() => { const g = window.__SV.game; g.enemies.clear(); });
await mk('thug', 1, -0.6, -5, { elite: false }); await mk('thug', -1, -0.6 + 0.0, -5, { elite: true }); await mk('brute', 3, -0.3, -9, { elite: true });
const el = await ev(() => {
  const S = window.__SV, g = S.game; S.step(50); const [n, e, b] = g.enemies.list; const out = { hp: [n.maxHp, e.maxHp], crown: !!e.crown, scale: +e.group.scale.x.toFixed(2), brute: +b.group.scale.y.toFixed(2) };
  const c0 = S.save().credits; e.hurt(99999, null, 1, {}); S.step(2); out.chips = S.save().credits - c0; out.stat = S.stats().elites;
  // normal spawns can be elite now and then (in tests only when asked)
  S.elites(true); let elites = 0; for (let i = 0; i < 200; i++) { const q = g.enemies.spawn('drone', g.rig.head.clone().setY(g.rig.head.y + 30), 1); if (q.elite) elites++; g.enemies.remove(q); } S.elites(false); out.rate = elites;
  return out;
});
check('Elite demons: crowned, bigger, 2.5x health, three times the chips', el.crown && el.scale > 1.15 && el.brute > 1.15 && Math.abs(el.hp[1] / el.hp[0] - 2.5) < 0.01 && el.chips === 42 && el.stat === 1, JSON.stringify(el));
check('about one demon in twelve turns up Elite', el.rate >= 5 && el.rate <= 35, JSON.stringify(el.rate));

// ---- buying a hero with chips (when heroes are not all unlocked)
const buy = await ev(() => {
  const S = window.__SV, g = S.game; g.settings.set('unlockAll', false); g.goHub(); S.step(10); const h = g.hub; h.tab = 'Collection'; h.heroSel = 'tempestforge';
  const click = (id) => { h.con.invalidate(); h.con.refresh(); const b = h.con.buttons.find((q) => q.id === id); if (!b) return 'none'; if (!b.enabled) return 'disabled'; b.cb(); return 'ok'; };
  const before = click('buyhero'); h.code = 'VANGUARD10K'; h.tab = 'Codes'; click('kgo'); h.tab = 'Collection'; h.heroSel = 'tempestforge';
  const c0 = S.save().credits; const a = click('buyhero'); const c1 = S.save().credits; const ok = g.transform('tempestforge', { instant: true }); g.settings.set('unlockAll', true);
  return { before, a, paid: c0 - c1, ok };
});
check('a locked hero can be unlocked with chips (Tempest Forge: 9,000) once you have enough', buy.before === 'disabled' && buy.a === 'ok' && buy.paid === 9000 && buy.ok, JSON.stringify(buy));

// ---- treasure chests
const ch = await ev(() => {
  const S = window.__SV, g = S.game; S.crystals(true); const s = g.chests.sites.find((q) => q.where === 'city'); g.player.teleport(s.x, s.y - 0.2, s.z + 2.5, 0); S.step(40);
  const out = { total: g.chests.total, kinds: g.chests.sites.reduce((m, q) => (m[q.where] = (m[q.where] || 0) + 1, m), {}), spawned: !!s.e, open0: s.e && s.e.open }; const c0 = S.save().credits;
  // reach out and touch it
  const p = s.e.pos, inv = g.rig.group.worldToLocal(p.clone()); g.input.inject.right = { p: [inv.x, inv.y + 0.05, inv.z], q: [0, 0, 0, 1] }; S.step(30);
  out.open1 = s.e.open; out.chips = S.save().credits - c0; out.found = g.chests.found(); const lockOn = g.hero.pickEnemy(g.rig.head.clone(), p.clone().sub(g.rig.head).normalize(), 30, 40, false); out.lock = lockOn ? lockOn.kind : null;
  g.input.inject.right = { p: [0.3, 1.4, -0.2], q: [0, 0, 0, 1] }; S.step(5); const c1 = S.save().credits; s.e.hurt(50, null, 1, {}); S.step(5); out.twice = S.save().credits - c1; S.crystals(false); return out;
});
check('18 treasure chests are hidden on sidewalks and rooftops (the map is just the city since 0.17)', ch.total === 18 && ch.kinds.city === 10 && ch.kinds.roof === 8 && !ch.kinds.region, JSON.stringify(ch.kinds));
check('touching a chest opens it: chips burst out, and it counts on the map', ch.spawned && !ch.open0 && ch.open1 && ch.chips === 150 && ch.found === 1, JSON.stringify(ch));
check('an opened chest stays open and pays only once; chests are never lock-on targets', ch.twice === 0 && ch.lock === null, JSON.stringify(ch));

// ---- comic captions and cards ----
const cap = await ev(() => { const S = window.__SV, g = S.game, out = {}; S.start('threadrunner', 'patrol'); g.missions.stop(); g.enemies.clear(); g.player.teleport(-30, 1, 60, 0); S.step(40);
  const n0 = g.comic.captions || 0; g.player.teleport(700, g.world.h(700, 0) + 2, 0, 0); S.step(20); out.cap = { n: (g.comic.captions || 0) - n0, text: g.comic.lastCaption, shown: !!(g.comic.cap && g.comic.cap.visible) };
  S.step(360); out.cap.gone = !(g.comic.cap && g.comic.cap.visible); g.player.teleport(-30, 1, 60, 0); S.step(20); out.back = g.comic.lastCaption;
  const c0 = g.comic.cards || 0; g.reward(1e6, 0, null); out.level = { n: (g.comic.cards || 0) - c0, word: g.comic.lastCard, card: !!(g.comic.cardS && g.comic.cardS.visible) }; S.step(10);
  return out; });
check('there are no other regions to walk into since 0.17, so no "MEANWHILE, IN ..." caption appears', cap.cap.n === 0 && !cap.cap.shown, JSON.stringify(cap));
check('levelling up bursts a comic card onto the screen', cap.level.n === 1 && /^LEVEL \d+!$/.test(cap.level.word) && cap.level.card, JSON.stringify(cap.level));
const cards = await ev(() => { const S = window.__SV, g = S.game, out = {}; S.start('threadrunner', 'patrol'); S.step(5); g.missions.complete(); out.done = g.comic.lastCard; S.step(5);
  S.start('threadrunner', 'titan'); S.step(5); g.missions.complete(true); out.boss = g.comic.lastCard; S.step(5); return out; });
check('finishing a mission shows MISSION COMPLETE!, and beating the boss shows BOSS DEFEATED!', cards.done === 'MISSION COMPLETE!' && cards.boss === 'BOSS DEFEATED!', JSON.stringify(cards));

const errs = t.errors.filter((e) => !/ERR_TUNNEL|fonts\.g|GPU stall/.test(e));
check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 4)));
await t.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
