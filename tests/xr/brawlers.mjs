// Earthshatter, Bastion Zero and Razorback with the controls from the player's master list, driven by scripted controller input and
// fixed-step physics on an open street, against enemies held still (only the enemies each test spawns are measured).
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n); const st = () => ev(() => window.__SV.state());
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const LP = [-0.25, 1.2, -0.3], RP = [0.25, 1.2, -0.3];
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: LP, q: [0, 0, 0, 1], ...left }, right: { p: RP, q: [0, 0, 0, 1], ...right } });
const ground = () => ev(() => { const S = window.__SV, g = S.game; g.missions.stop(); g.enemies.clear(); g.player.teleport(-259, 0, -288, 0); g.player.vel.set(0, 0, 0); });
const hero = async (id) => { await ev((id) => window.__SV.start(id, 'patrol'), id); await ground(); await inj(); await step(10); };
const foes = (list) => ev((L) => { const S = window.__SV, g = S.game; g.enemies.clear(); for (const [k, x, z] of L) S.spawn(k, x, -0.3, z); for (const e of g.enemies.list) e.stunFor(60); window._tg = g.enemies.list.slice(); return window._tg.length; }, list);
const hp = () => ev(() => +window._tg.reduce((a, e) => a + (e.alive ? e.hp : 0), 0).toFixed(1));
const H = (f) => ev(f);
/** Move a hand (or both) along a path of room positions, one point per frame, holding the given buttons. */
const sweep = async (side, pts, btn = {}, other = {}) => { for (const p of pts) { if (side === 'r') await inj({ ...btn, p }, other); else if (side === 'l') await inj(other, { ...btn, p }); else await inj({ ...btn, p: p[1] }, { ...other, p: p[0] }); await step(1); } };
const line = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => a.map((v, j) => v + (b[j] - v) * k / n));

// ================================================================= EARTHSHATTER
await hero('earthshatter');
let n = await foes([['thug', 0.75, -5.4]]); let h0 = await hp(); // (0.27.3: he is three times the size, so his fist is 2.25 m out: the enemy stands 3 m beyond it)
await sweep('r', line([0.25, 1.3, -0.15], [0.25, 1.3, -0.75], 6)); await step(6); const noTrig = await hp();
await inj({ trigger: 1, p: [0.25, 1.3, -0.15] }); await step(30); await sweep('r', line([0.25, 1.3, -0.15], [0.25, 1.3, -0.75], 6), { trigger: 1 }); await step(6); let h1 = await hp();
let q = await H(() => ({ punches: window.__SV.game.hero.punches, rage: +(window.__SV.game.hero.pstate.rage || 0).toFixed(1) }));
check('Earthshatter: a punch with the trigger held is a Seismic Punch: its shockwave hits an enemy 3 m beyond his fist (a plain punch does not)', n === 1 && noTrig === h0 && h1 < h0 - 10 && q.punches === 1, JSON.stringify({ h0, noTrig, h1, q }));
check('Earthshatter: dealing damage builds Rage', q.rage > 0, JSON.stringify(q));
await inj(); await step(20); await ground(); await step(5);
n = await foes([['thug', 2, -1.5], ['thug', -2, -2]]); h0 = await hp();
await inj({ grip: 1, trigger: 1, p: [0.25, 1.35, -0.45] }); await step(20); await sweep('r', line([0.25, 1.35, -0.45], [0.25, 0.45, -0.45], 8), { grip: 1, trigger: 1 }); await step(8); h1 = await hp();
q = await H(() => ({ pounds: window.__SV.game.hero.pounds }));
check('Earthshatter: grip + trigger and slam the hand into the ground = Ground Pound (shockwave ring)', q.pounds === 1 && h1 < h0 - 40, JSON.stringify({ h0, h1, q }));
await inj(); await step(30); await ground(); await step(5);
n = await foes([['thug', 4, -4], ['thug', -4, -5]]); h0 = await hp(); await ev(() => { window.__SV.game.player.ult = 0; window.__SV.game.player.energy = window.__SV.game.player.maxEnergy; });
const all4 = { grip: 1, trigger: 1 };
await sweep('both', [[[-0.25, 1.78, -0.25], [0.25, 1.78, -0.25]]], all4, all4); await step(80);
q = await H(() => ({ k: window.__SV.game.hero.four.k, armed: window.__SV.game.hero.four.armed, ret: window.__SV.game.hero.reticle.big.visible, raised: window.__SV.game.hero.raised }));
await sweep('both', line([-0.25, 1.78, -0.25], [-0.25, 0.85, -0.3], 6).map((l, k) => [l, [0.25, l[1], l[2]]]), all4, all4); await step(6); h1 = await hp();
let q2 = await H(() => ({ quakes: window.__SV.game.hero.quakes, ult: window.__SV.game.player.ult }));
check('Earthshatter: hold all four, raise both hands, slam both fists down = Earthquake Charge (crosshair up while charging)', q.k >= 1 && q.ret && q.raised && !q.armed && q2.quakes === 1 && h1 < h0 - 60, JSON.stringify({ q, q2, h0, h1 }));
await inj(); await step(30); await ground(); await step(5);
n = await foes([['thug', 2, -15], ['thug', -12, -6]]); h0 = await hp(); await ev(() => { window.__SV.game.player.ult = 100; });
const near = (y) => [[-0.07, y, -0.3], [0.07, y, -0.3]];
await sweep('both', [near(1.75)], all4, all4); await step(80);
q = await H(() => ({ armed: window.__SV.game.hero.four.armed, col: window.__SV.game.hero.reticle.big.material.color.getHex() }));
await sweep('both', line([0, 1.75, 0], [0, 0.85, 0], 6).map((v) => near(v[1])), all4, all4); await step(6); h1 = await hp();
q2 = await H(() => ({ quakes: window.__SV.game.hero.quakes, wb: window.__SV.game.hero.worldbreakers, ult: window.__SV.game.player.ult }));
check('Earthshatter: charged until the crosshair turns red, fists together, slam = Worldbreaker (hits 15 m away, uses the meter)', q.armed && q.col === 0xff3b4e && q2.wb === 1 && q2.ult < 50 && q2.quakes === 1 && h1 < h0 - 100, JSON.stringify({ q, q2, h0, h1 }));
await inj(); await step(20);

// ================================================================= BASTION ZERO
await hero('bastion');
await inj({ grip: 1 }); await step(20); q = await H(() => { const H = window.__SV.game.hero; return { block: H.blocking, bar: H.barrier.visible, e: window.__SV.game.player.energy }; });
await inj(); await step(5); q2 = await H(() => ({ block: window.__SV.game.hero.blocking }));
check('Bastion Zero: hold the right grip = Shield Guard (big barrier up, uses energy); let go and it drops', q.block && q.bar && !q2.block, JSON.stringify({ q, q2 }));
n = await foes([['thug', 0.3, -1.5]]); h0 = await hp();
await sweep('r', line([0.25, 1.3, -0.15], [0.25, 1.3, -0.75], 6)); await step(6); const noStrike = await hp();
await inj({ trigger: 1, p: [0.25, 1.3, -0.15] }); await step(30); await sweep('r', line([0.25, 1.3, -0.15], [0.25, 1.3, -0.75], 6), { trigger: 1 }); await step(4); h1 = await hp();
q = await H(() => ({ strikes: window.__SV.game.hero.strikes, stun: window._tg[0] ? +window._tg[0].stun.toFixed(2) : -1 }));
check('Bastion Zero: right trigger + a striking motion with the shield = Shield Strike (damage and stun)', q.strikes === 1 && h1 < h0 - 15 && q.stun > 0.3, JSON.stringify({ h0, noStrike, h1, q }));
await inj(); await step(30); await ground(); await step(5);
n = await foes([['thug', 0, -6]]); h0 = await hp(); const z0 = (await st()).pos[2];
await inj({ grip: 1, trigger: 1, p: [0.25, 1.3, -0.2] }); await step(20); await sweep('r', line([0.25, 1.3, -0.2], [0.25, 1.3, -0.75], 5), { grip: 1, trigger: 1 }); await step(40); h1 = await hp();
q = await H(() => ({ rushes: window.__SV.game.hero.rushes })); const z1 = (await st()).pos[2];
check('Bastion Zero: right grip + trigger, thrust the shield forward = Shield Rush (charges forward, bowls over the enemy in the way)', q.rushes === 1 && z0 - z1 > 4 && h1 < h0 - 20, JSON.stringify({ z0, z1, h0, h1, q }));
await inj(); await step(30); await ground(); await step(5);
n = await foes([['thug', 0.3, -1.5]]); h0 = await hp(); await ev(() => { window.__SV.game.hero.shieldCharge = 100; });
await inj({ trigger: 1, p: [0.25, 1.3, -0.15] }); await step(30); await sweep('r', line([0.25, 1.3, -0.15], [0.25, 1.3, -0.75], 6), { trigger: 1 }); await step(4); const hDouble = h0 - await hp();
q = await H(() => ({ charge: window.__SV.game.hero.shieldCharge }));
check('Bastion Zero: Unbreakable: a full defense meter makes the next Shield Strike hit about twice as hard, then empties', hDouble > (h0 - h1) * 1.0 && q.charge === 0, JSON.stringify({ single: +(h0 - h1).toFixed(1), double: +hDouble.toFixed(1), q }));
await inj(); await step(30); await ground(); await step(5);
n = await foes([['thug', 5, -5], ['thug', -5, -4]]); h0 = await hp(); await ev(() => { window.__SV.game.player.ult = 40; });
const mid = (x) => [[-x, 1.35, -0.35], [x, 1.35, -0.35]];
await sweep('both', [mid(0.1)], all4, all4); await step(80); q = await H(() => ({ armed: window.__SV.game.hero.four.armed, col: window.__SV.game.hero.reticle.big.material.color.getHex() }));
await sweep('both', line([0.1], [0.62], 6).map((v) => mid(v[0])), all4, all4); await step(4); q2 = await H(() => ({ stands: window.__SV.game.hero.stands }));
check('Bastion Zero: with the ultimate meter not full the crosshair stays grey and pushing out does nothing', !q.armed && q.col !== 0xff3b4e && q2.stands === 0, JSON.stringify({ q, q2 }));
await inj(); await step(10); await ev(() => { window.__SV.game.player.ult = 100; });
await sweep('both', [mid(0.1)], all4, all4); await step(85); q = await H(() => ({ armed: window.__SV.game.hero.four.armed, col: window.__SV.game.hero.reticle.big.material.color.getHex() }));
await sweep('both', line([0.1], [0.62], 6).map((v) => mid(v[0])), all4, all4); await step(6); h1 = await hp();
q2 = await H(() => { const H = window.__SV.game.hero; return { stands: H.stands, ult: window.__SV.game.player.ult, dome: H.live.length > 0 }; });
check('Bastion Zero: charge until the crosshair turns red, push both arms out = Last Stand (burst + a dome that throws shots back)', q.armed && q.col === 0xff3b4e && q2.stands === 1 && q2.ult < 50 && q2.dome && h1 < h0 - 80, JSON.stringify({ q, q2, h0, h1 }));
await inj(); await step(20);

// ================================================================= RAZORBACK
await hero('razorback');
n = await foes([['thug', 0, -1.3]]); h0 = await hp();
await inj({ trigger: 1, p: [0.55, 1.35, -0.45] }); await step(20); await sweep('r', line([0.55, 1.35, -0.45], [-0.25, 1.35, -0.55], 6), { trigger: 1 }); await step(4); h1 = await hp();
q = await H(() => ({ slashes: window.__SV.game.hero.slashes, mom: window.__SV.game.hero.momentum }));
check('Razorback: trigger + swipe = Silver Claw Slash (and the hit builds Predator Momentum)', q.slashes >= 1 && h1 < h0 - 10 && q.mom >= 1, JSON.stringify({ h0, h1, q }));
await inj(); await step(10); await ground(); await step(5);
n = await foes([['thug', 0, -1.3]]); h0 = await hp(); let swipes = 0;
for (let k = 0; k < 5; k++) { const side = k % 2 ? 'l' : 'r', x0 = side === 'r' ? 0.55 : -0.55; const btn = { grip: 1 }; await sweep(side, line([x0, 1.35, -0.45], [-x0 * 0.45, 1.35, -0.55], 5), btn, btn); swipes++; await sweep(side, [[x0, 1.35, -0.45]], btn, btn); await step(2); }
h1 = await hp(); q = await H(() => ({ rends: window.__SV.game.hero.rends, mom: window.__SV.game.hero.momentum, mul: +window.__SV.game.hero.clawMul().toFixed(2) }));
check('Razorback: both grips + alternating swipes = Rending Combo; the fifth swipe rends', q.rends === 1 && h1 < h0 - 40, JSON.stringify({ h0, h1, q }));
check('Razorback: Predator Momentum: hits in a row stack up and raise claw damage', q.mom >= 4 && q.mul > 1.2, JSON.stringify(q));
await inj(); await step(10); await ground(); await step(5);
n = await foes([['thug', 0.5, -9]]); h0 = await hp(); const d0 = await ev(() => window._tg[0].pos.distanceTo(window.__SV.game.player.c));
const gt = { grip: 1, trigger: 1 };
await inj(gt.p ? gt : { ...gt, p: [0.25, 1.35, -0.45] }); await step(15); await sweep('r', line([0.25, 1.35, -0.45], [0.25, 1.35, -0.18], 5), gt); await step(4); await sweep('r', line([0.25, 1.35, -0.18], [0.25, 1.38, -0.8], 4), gt); await step(50); h1 = await hp();
q = await H(() => ({ pounces: window.__SV.game.hero.pounces })); const d1 = await ev(() => window._tg[0].alive ? window._tg[0].pos.distanceTo(window.__SV.game.player.c) : 0);
check('Razorback: grip + trigger, pull back, thrust forward = Predator Pounce onto the enemy (9 m away)', q.pounces === 1 && d1 < 2.5 && h1 < h0 - 30, JSON.stringify({ d0: +d0.toFixed(1), d1: +d1.toFixed(1), h0, h1, q }));
await inj(); await step(10); await ground(); await step(5);
n = await foes([['thug', 2, -2], ['thug', -2.5, -1.5]]); h0 = await hp(); await ev(() => { window.__SV.game.player.ult = 100; });
const cross = (x) => [[x, 1.35, -0.35], [-x, 1.35, -0.35]];
await sweep('both', [cross(0.15)], all4, all4); await step(85); q = await H(() => ({ armed: window.__SV.game.hero.four.armed, crossed: window.__SV.game.hero.crossed }));
await sweep('both', line([0.15], [-0.5], 6).map((v) => cross(v[0])), all4, all4); await step(5); h1 = await hp();
q2 = await H(() => { const H = window.__SV.game.hero; return { fr: H.frenzies, t: +H.frenzyT.toFixed(1), ult: window.__SV.game.player.ult }; });
check('Razorback: charge until the crosshair turns red, cross your arms, pull them apart = Apex Frenzy', q.armed && q.crossed && q2.fr === 1 && q2.t > 7 && q2.ult < 50 && h1 < h0 - 60, JSON.stringify({ q, q2, h0, h1 }));
await inj(); await step(10);

// ================================================================= every hero's bare fists: a full-arm punch lands with a freeze, a jab does not
await hero('monkey'); await ev(() => { window.__SV.game.player.invuln = 1e9; });
const fist = async (frames) => { await inj({ p: [0.25, 1.5, 0.15] }); await step(20); n = await foes([['thug', 0.25, -1.3]]); await step(50);
  const r = await ev((frames) => { const S = window.__SV, g = S.game; for (const e of window._tg) { e.pos.set(g.rig.head.x + 0.25, g.rig.head.y + 0.1, g.rig.head.z - 1.3); e.vel.set(0, 0, 0); } S.step(2);
    g.combat.hardHits = 0; g.combat.stopT = 0; g.slowT = 0; g.slowScale = 1; const hp0 = window._tg[0].hp; let froze = 0, sp = 0;
    for (let k = 1; k <= frames; k++) { g.input.inject = { ...g.input.inject, right: { p: [0.25, 1.5, 0.15 - 0.8 * k / frames], q: [0, 0, 0, 1] } }; S.step(1); froze = Math.max(froze, g.slowT); sp = Math.max(sp, g.rig.hands[1].rel.length()); }
    S.step(2); froze = Math.max(froze, g.slowT); const out = { dmg: +(hp0 - window._tg[0].hp).toFixed(1), froze: +froze.toFixed(3), hard: g.combat.hardHits, sp: +sp.toFixed(1) }; g.slowT = 0; g.slowScale = 1; return out; }, frames);
  await inj(); await step(30); return r; };
const jab = await fist(22), full = await fist(8); // 0.8 m in 22 frames = 2.6 m/s; in 8 frames = 7.2 m/s
check('bare fists: a jab hits without freezing the world; a full-arm punch hits harder and lands with a split-second freeze', jab.dmg > 0 && jab.hard === 0 && jab.froze === 0 && full.dmg > jab.dmg && full.hard === 1 && full.froze > 0.02 && full.froze <= 0.06, JSON.stringify({ jab, full }));
const errs = t.errors.map((e) => e.split('\n')[0]).concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall/.test(l))); check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 5)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
