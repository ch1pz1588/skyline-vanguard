// 0.26: Dealer, the eighth hero: selectable, his model, the Explosive Staff, Kinetic Cards and Royal Flush, with scripted controllers.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n); const J = JSON.stringify;
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, LP = [-0.25, 1.3, -0.35], RP = [0.25, 1.3, -0.35];
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: LP, q: [0, 0, 0, 1], ...left }, right: { p: RP, q: [0, 0, 0, 1], ...right } });
const reset = () => ev(() => { const S = window.__SV, g = S.game; g.missions.stop(); g.enemies.clear(); g.projectiles.clearAll && g.projectiles.clearAll(); g.player.teleport(-259, 0, -288, 0); g.player.vel.set(0, 0, 0); g.player.invuln = 1e9; g.player.energy = g.player.maxEnergy; });
const foe = (list) => ev((L) => { const S = window.__SV, g = S.game, V = g.player.c.constructor; g.enemies.clear(); for (const [x, y, z] of L) { const e = g.enemies.spawn('thug', new V(x, y, z), 1); e.ai = () => {}; e.stunFor(600); e.maxHp = e.hp = 5000; } window._tg = g.enemies.list.slice(); S.step(2); }, list);
const lost = () => ev(() => window._tg.map((e) => Math.round(5000 - e.hp)));
await ev(() => { const S = window.__SV, g = S.game; g.settings.set('unlockAll', true); S.start('dealer', 'patrol'); }); await reset(); await inj(); await step(10);
const who = await ev(async () => { const S = window.__SV, g = S.game, H = g.hero; await S.modelsReady(); S.hub('dealer'); g.hub.tab = 'Collection'; g.hub.con.invalidate(); S.step(5); const hubHero = g.hero.id; S.start('dealer', 'patrol');
  return { id: g.hero.id, cls: g.hero.constructor.name, name: g.hero.def.name, hubHero, model: !!(g.hero.arms), rows: g.hero.hudRows().map((r) => r.label), ult: g.hero.ultHint, meter: g.hero.hudMeter().label, pal: g.hero.def.palettes.length, glow: g.hero.pal.glow }; });
check('Dealer is in the game: he can be chosen at the HQ console and started as a hero, with his own class, three moves, a meter for explosive energy and pink as his colour', who.id === 'dealer' && who.hubHero === 'dealer' && who.name === 'Dealer' && who.rows.join('|') === 'Explosive Staff|Kinetic Cards|Royal Flush' && /Explosive energy 0\/5/.test(who.meter) && who.glow === 0xff3fb4, J(who));
await reset(); await inj(); await step(10);
// ---- the staff: only while the right grip is held; the whole length hits
const s0 = await ev(() => window.__SV.game.hero.staff.visible); await inj({ grip: 1 }); await step(8);
const tip = await ev(() => { const g = window.__SV.game, H = g.hero; H.hands[1].group.updateMatrixWorld(true); const M = H.hands[1].mesh.matrixWorld, V = g.player.c.constructor; const a = new V(-0.008, -0.012, -0.75).applyMatrix4(M), b = new V(-0.008, -0.012, 0.75).applyMatrix4(M); return { vis: H.staff.visible, len: +a.distanceTo(b).toFixed(2), b: b.toArray(), pose: H.handPose(1), hand: g.rig.hands[1].pos.toArray() }; });
check('holding the right grip puts the staff in his right hand (1.5 m long, hand closed round it); without the grip there is none', !s0 && tip.vis && Math.abs(tip.len - 1.5) < 0.05 && tip.pose === 'hold', J({ s0, vis: tip.vis, len: tip.len, pose: tip.pose }));
// an enemy just beyond the far tip of the staff, 0.45 m along the swing; a second enemy 1.2 m further on (inside the blast, outside the staff)
const swing = [0, 0, -1]; await foe([[tip.b[0], tip.b[1], tip.b[2] - 0.55], [tip.b[0] + 1.3, tip.b[1], tip.b[2] - 0.75]]);
// (the whole swing in one call, so no frame of the page's own slips in between: 0.54 m forward in 6 frames, then slowly back; wait = frames to stand still first)
const doSwing = (wait = 0) => ev(([RP, wait]) => { const S = window.__SV, g = S.game, set = (z) => { g.input.inject.right = { p: [RP[0], RP[1], z], q: [0, 0, 0, 1], grip: 1 }; }; set(RP[2]); S.step(wait); for (let k = 1; k <= 6; k++) { set(RP[2] - k * 0.09); S.step(1); } S.step(2); for (let k = 26; k >= 0; k--) { set(RP[2] - k * 0.02); S.step(1); } }, [RP, wait]);
await doSwing(); const h1 = await lost(); const st1 = await ev(() => { const H = window.__SV.game.hero; return { hits: H.staffHits, swings: H.swings, stacks: H.stacks, last: H.lastStaff, meter: H.hudMeter().label }; });
check('swinging the staff into an enemy hits it with the far end of the staff (well beyond the hand), also hurts the enemy standing beside it, and the one swing builds one point of explosive energy however many it passed through', st1.swings === 1 && h1[0] > 20 && h1[1] > 3 && st1.stacks === 1 && !st1.last.timed, J({ h1, st1 }));
await doSwing(8); const h2 = await lost(); const st2 = await ev(() => { const H = window.__SV.game.hero; return { hits: H.staffHits, swings: H.swings, stacks: H.stacks, last: H.lastStaff, timed: H.timedHits }; });
check('a second hit landing in rhythm (about half a second later) is a timed hit: with the explosive energy it does over 1.3x the first swing in total, and its blast is bigger', st2.swings === 2 && st2.last.timed && st2.timed === 1 && (h2[0] - h1[0]) > h1[0] * 1.3 && st2.last.R > st1.last.R * 1.3 && st2.stacks === 2, J({ first: h1[0], second: h2[0] - h1[0], st2 }));
await inj(); await step(72 * 3); const st3 = await ev(() => ({ stacks: window.__SV.game.hero.stacks, staff: window.__SV.game.hero.staff.visible }));
check('the explosive energy fades after 2.5 s without a hit, and letting go of the grip puts the staff away', st3.stacks === 0 && !st3.staff, J(st3));
// ---- cards
const hl = await ev(() => window.__SV.game.rig.hands[0].pos.toArray()); await foe([[hl[0], hl[1], hl[2] - 10], [hl[0] + 3, hl[1], hl[2] - 10]]);
await inj({}, { trigger: 1 }); await step(9); const c0 = await ev(() => { const H = window.__SV.game.hero; return { card: H.card && +H.card.k.toFixed(2), mesh: H.cardMesh.visible, pose: H.handPose(0), row: H.hudRows()[1].label }; });
await inj(); await step(45); const d1 = await lost(); const b1 = await ev(() => { const H = window.__SV.game.hero; return { cards: H.cards, blasts: H.blasts, last: H.lastBlast, mesh: H.cardMesh.visible }; });
check('holding the left trigger puts a card in his left hand and charges it; letting go throws it where the hand points and it explodes on the enemy it hits (a quick card: small blast, the enemy 3 m to the side untouched)', c0.mesh && c0.card > 0.05 && c0.card < 0.2 && c0.pose === 'pinch' && /Card \d+%/.test(c0.row) && b1.cards === 1 && b1.blasts === 1 && b1.last.onEnemy && b1.last.R < 2 && d1[0] > 10 && d1[1] === 0 && !b1.mesh, J({ c0, b1, d1 }));
await ev(() => { for (const e of window._tg) e.hp = 5000; }); await inj({}, { trigger: 1 }); await step(110); const cF = await ev(() => { const H = window.__SV.game.hero; return { k: H.card.k, full: H.card.full, row: H.hudRows()[1].label }; });
await inj(); await step(45); const d2 = await lost(); const b2 = await ev(() => window.__SV.game.hero.lastBlast);
check('a card held for 1.4 s is fully charged: it does over 2.5x the damage of the quick one, its blast is 4.2 m wide and the enemy 3 m to the side is caught in it', cF.k === 1 && cF.full && /FULL/.test(cF.row) && d2[0] > d1[0] * 2.5 && b2.R === 4.2 && d2[1] > 5 && b2.splash >= 1, J({ cF, d1: d1[0], d2, b2 }));
await foe([]); await inj({}, { q: [-0.5, 0, 0, 0.866] }); await step(5); await inj({}, { q: [-0.5, 0, 0, 0.866], trigger: 1 }); await step(20); await inj({}, { q: [-0.5, 0, 0, 0.866] }); await step(40);
const bw = await ev(() => { const g = window.__SV.game, H = g.hero; let live = 0; g.projectiles.near(g.rig.head, 300, 'p', () => live++); return { blasts: H.blasts, last: H.lastBlast, live }; });
check('a card thrown at the ground explodes there too (no enemy needed), and nothing is left flying', bw.blasts === 3 && !bw.last.onEnemy && bw.live === 0, J(bw));
// ---- Royal Flush
const hd = await ev(() => window.__SV.game.rig.head.toArray()); await foe([[hd[0], hd[1] - 0.2, hd[2] - 8], [hd[0] - 2.6, hd[1] - 0.2, hd[2] - 7.5], [hd[0] + 2.6, hd[1] - 0.2, hd[2] - 7.5], [hd[0], hd[1], hd[2] + 8]]); await inj(); await step(5);
const all4 = { grip: 1, trigger: 1 };
await ev(() => { window.__SV.game.player.ult = 40; }); await inj(all4, all4); await step(90); for (let k = 1; k <= 5; k++) { await inj({ ...all4, p: [RP[0], RP[1], RP[2] - k * 0.08] }, { ...all4, p: [LP[0], LP[1], LP[2] - k * 0.08] }); await step(1); } await step(3);
const f0 = await ev(() => ({ flushes: window.__SV.game.hero.flushes, armed: window.__SV.game.hero.four.armed })); await inj(); await step(20);
await ev(() => { window.__SV.game.player.ult = 100; }); await inj(all4, all4); await step(90); const armed = await ev(() => ({ armed: window.__SV.game.hero.four.armed, row: window.__SV.game.hero.hudRows()[2].label, card: !!window.__SV.game.hero.card, staff: window.__SV.game.hero.staff.visible }));
for (let k = 1; k <= 5; k++) { await inj({ ...all4, p: [RP[0], RP[1], RP[2] - k * 0.08] }, { ...all4, p: [LP[0], LP[1], LP[2] - k * 0.08] }); await step(1); }
const f1 = await ev(() => { const g = window.__SV.game, H = g.hero; let cards = 0; g.projectiles.near(g.rig.head, 300, 'p', (s) => { if (s.tag === 'card') cards++; }); return { flushes: H.flushes, cards, ult: Math.round(g.player.ult) }; }); await inj(); await step(60); const df = await lost();
check('Royal Flush: with the meter not full the all-four thrust does nothing; full, the crosshair arms (no card or staff out meanwhile) and thrusting both hands forward throws seven cards at once in a fan and spends the meter', f0.flushes === 0 && !f0.armed && armed.armed && /ROYAL FLUSH/.test(armed.row) && !armed.card && !armed.staff && f1.flushes === 1 && f1.cards === 7 && f1.ult < 30, J({ f0, armed, f1 }));
check('Royal Flush: the three enemies spread across the fan 8 m ahead are each hit hard (direct hits over 100, or caught by the blasts), and the one behind you is not touched', df[0] > 100 && df[1] > 40 && df[2] > 40 && df[3] === 0, J(df));
const cl = await ev(() => { const S = window.__SV, g = S.game, n0 = g.scene.children.length; S.start('tempestforge', 'patrol'); S.step(5); S.start('dealer', 'patrol'); S.step(5); S.start('dealer', 'patrol'); S.step(5); return { grow: g.scene.children.length - n0, id: g.hero.id }; });
check('switching away from Dealer and back leaves nothing of his behind in the scene', cl.grow <= 0 && cl.id === 'dealer', J(cl));
check('no page errors', t.errors.length === 0, J(t.errors.slice(0, 3)));
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
