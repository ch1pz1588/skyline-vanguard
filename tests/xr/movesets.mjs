// 0.20, the player's master update: the new parts of the seven movesets (each hero's own suite still covers what was there before).
// Scripted controller input and fixed-step physics on an open street, against enemies held still.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const errs = []; t.page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n);
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const LP = [-0.25, 1.2, -0.3], RP = [0.25, 1.2, -0.3];
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: LP, q: [0, 0, 0, 1], ...left }, right: { p: RP, q: [0, 0, 0, 1], ...right } });
const ground = () => ev(() => { const S = window.__SV, g = S.game; g.missions.stop(); g.enemies.clear(); g.player.teleport(-259, 0, -288, 0); g.player.vel.set(0, 0, 0); g.player.invuln = 1e9; });
const hero = async (id) => { await ev((id) => window.__SV.start(id, 'patrol'), id); await ground(); await inj(); await step(10); };
/** Enemies at [kind, x, z] from the player, held still; they are the ones measured (window._tg, in this order). */
const foes = (list) => ev((L) => { const S = window.__SV, g = S.game; g.enemies.clear(); for (const [k, x, z] of L) S.spawn(k, x, -0.3, z); for (const e of g.enemies.list) { e.stunFor(600); e.maxHp = e.hp = 5000; } window._tg = g.enemies.list.slice(); return window._tg.length; }, list);
const lost = () => ev(() => window._tg.map((e) => +(5000 - (e.alive ? e.hp : 0)).toFixed(1)));
const refill = () => ev(() => { const P = window.__SV.game.player; P.energy = P.maxEnergy; P.hp = P.maxHp; for (const e of window._tg || []) e.hp = 5000; });
const sweep = async (side, pts, btn = {}, other = {}) => { for (const p of pts) { if (side === 'r') await inj({ ...btn, p }, other); else if (side === 'l') await inj(other, { ...btn, p }); else await inj({ ...btn, p: p[1] }, { ...other, p: p[0] }); await step(1); } };
const line = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => a.map((v, j) => v + (b[j] - v) * k / n));
const J = JSON.stringify;

// ================================================================= GAMMA BREAKER (the rock giant; id earthshatter)
await hero('earthshatter');
const TR = { trigger: 1 };
const clap = async () => { await sweep('both', [[[-0.32, 1.3, -0.4], [0.32, 1.3, -0.4]]]); await step(6); await sweep('both', [[[-0.32, 1.3, -0.4], [0.32, 1.3, -0.4]]], TR, TR); await step(8); await sweep('both', line([0.32], [0.05], 5).map((v) => [[-v[0], 1.3, -0.4], [v[0], 1.3, -0.4]]), TR, TR); await step(8); await inj(); await step(4); };
await foes([['thug', 0, -3], ['thug', 0, -10], ['thug', 0, 6], ['thug', 9, -2]]); await step(50);
let name = await ev(() => { const H = window.__SV.game.hero; return { name: H.def.name, ult: H.def.u.n, pas: H.def.p.n, rows: H.hudRows().map((r) => r.label) }; });
check('Gamma Breaker: he carries the new names (hero, ultimate, passive) and his three rows read Crushing Fists, Gamma Clap, Pound / Quake', name.name === 'Gamma Breaker' && name.ult === 'Gamma Overload' && name.pas === 'Unstoppable Rage' && name.rows.join('|') === 'Crushing Fists|Gamma Clap|Pound / Quake', J(name));
await clap(); let d = await lost(); let q = await ev(() => { const H = window.__SV.game.hero; return { claps: H.claps, punches: H.punches, last: H.lastClap, cd: +H.clapCd.toFixed(1), rage: +(H.pstate.rage || 0).toFixed(1) }; });
check('Gamma Clap: both triggers and a clap sends a pressure wave ahead: the enemy 3 m in front is hit harder than the one 10 m in front; the ones behind and off to the side are not touched; it is not counted as a punch', q.claps === 1 && q.punches === 0 && d[0] > d[1] * 1.3 && d[1] > 20 && d[2] === 0 && d[3] === 0, J({ d, q }));
check('Gamma Clap: hits build rage, and it has a cooldown (a second clap straight away does nothing)', q.rage > 5 && q.cd > 2.5 && await (async () => { await clap(); return (await ev(() => window.__SV.game.hero.claps)) === 1; })(), J(q));
await ev(() => { const H = window.__SV.game.hero; H.clapCd = 0; H.pstate.rage = 100; H.pstate.t = window.__SV.game.time; }); await refill(); await clap(); const dFull = await lost();
q = await ev(() => { const H = window.__SV.game.hero; return { claps: H.claps, last: H.lastClap, rage: Math.round(H.pstate.rage) }; });
check('Unstoppable Rage: with the meter full the next Gamma Clap is far stronger (over 1.5x on the same enemy, beyond the rage bonus it already had) and spends the rage', q.last.full && dFull[0] > d[0] * 1.5 && q.rage < 60, J({ first: d[0], full: dFull[0], q }));
const noGrip = await (async () => { await ev(() => { window.__SV.game.hero.clapCd = 0; }); const G = { trigger: 1, grip: 1 }; await sweep('both', [[[-0.32, 1.3, -0.4], [0.32, 1.3, -0.4]]]); await step(4); await sweep('both', [[[-0.32, 1.3, -0.4], [0.32, 1.3, -0.4]]], G, G); await step(3); await sweep('both', line([0.32], [0.05], 5).map((v) => [[-v[0], 1.3, -0.4], [v[0], 1.3, -0.4]]), G, G); await step(4); await inj(); await step(30); return ev(() => window.__SV.game.hero.claps); })();
check('Gamma Clap: with the grips held as well (the Earthquake / Overload charge) bringing the hands together is not a clap', noGrip === 2, J({ noGrip }));
// Gamma Overload
await ground(); await foes([['thug', 3, -3], ['thug', 0, -8.2]]); await step(50); await refill();
const pound = async () => { await ev(() => { window.__SV.game.hero.poundCd = 0; window.__SV.game.player.energy = 100; }); await inj({ p: [0.25, 1.75, -0.45] }); await step(10); await inj({ grip: 1, trigger: 1, p: [0.25, 1.75, -0.45] }); await step(10); await sweep('r', line([0.25, 1.75, -0.45], [0.25, 0.45, -0.45], 9), { grip: 1, trigger: 1 }); await step(8); await inj(); await step(20); };
await pound(); const p0 = await lost(); await refill();
const base = await ev(() => { const H = window.__SV.game.hero; H.pstate.rage = 0; return { mul: +H.dmgMul().toFixed(3), scale: H.gloves[0].scale.x, armor: +H.onDamage(100).toFixed(1) }; });
await ev(() => { const g = window.__SV.game, H = g.hero; H.pstate.rage = 0; g.player.ult = 100; H.ultimate(); }); await step(5); const slam = await lost();
let o = await ev(() => { const g = window.__SV.game, H = g.hero; const rage = H.pstate.rage; H.pstate.rage = 0; const r = { t: +H.overloadT.toFixed(1), n: H.overloads, wb: H.worldbreakers, ult: Math.round(g.player.ult), scale: H.gloves[0].scale.x, arms: H.arms.scale, mul: +H.dmgMul().toFixed(3), meter: H.hudMeter(), bonus: +H.overBonus().toFixed(2), armor: +H.onDamage(100).toFixed(1) }; H.pstate.rage = rage; return r; });
check('Gamma Overload: the armed slam (here called directly) opens with the big slam (both enemies hit, meter spent), then runs 14 s: the whole body four times ordinary size (three times is his normal since 0.27.3), +30% damage, 20% less damage taken, and the display shows the seconds left in front of the rage meter in gamma green', o.t > 13.5 && o.n === 1 && o.wb === 1 && o.ult < 20 && slam[0] > 50 && slam[1] > 50 && o.scale === 4 && o.arms === 4 && Math.abs(o.mul / base.mul - 1.3) < 0.02 && Math.abs(o.armor / base.armor - 0.8) < 0.02 && /^OVERLOAD 14s\s+Rage/.test(o.meter.label) && o.meter.hex === 0x5dff6a, J({ base, o, slam }));
await ground(); await foes([['thug', 3, -3], ['thug', 0, -8.2]]); await step(50); await pound(); const p1 = await lost(); // (the slam threw the first two away: two fresh ones at the same spots)
check('Gamma Overload: a Ground Pound reaches further (the enemy 8.2 m away is out of reach normally, and is hit now)', p0[0] > 20 && p0[1] === 0 && p1[1] > 10, J({ p0, p1 }));
// "stronger the longer he fights": keep hitting for 5 s and the bonus has climbed; stand idle and it does not
const b0 = await ev(() => +window.__SV.game.hero.overBonus().toFixed(3));
for (let k = 0; k < 5; k++) { await ev(() => { const H = window.__SV.game.hero; H.pstate.t = window.__SV.game.time; }); await step(36); await ev(() => { const H = window.__SV.game.hero; H.pstate.t = window.__SV.game.time; }); await step(36); }
const b1 = await ev(() => +window.__SV.game.hero.overBonus().toFixed(3)); await ev(() => { window.__SV.game.hero.pstate.t = -99; }); await step(200); const b2 = await ev(() => +window.__SV.game.hero.overBonus().toFixed(3));
check('Gamma Overload: the damage bonus climbs while he keeps fighting (about +5% a second) and stops climbing when he does not', b1 > b0 + 0.15 && b2 <= b1 + 0.11 && b2 <= 0.9, J({ b0, b1, b2 }));
await step(72 * 8); o = await ev(() => { const H = window.__SV.game.hero; return { t: H.overloadT, scale: H.gloves[0].scale.x, bonus: H.overBonus(), buffs: H.buffs.length }; });
check('Gamma Overload: when the 14 s are up he is back to his normal size (3 since 0.27.3) and strength, and nothing is left behind', o.t === 0 && o.scale === 3 && o.bonus === 0 && o.buffs === 0, J(o));

// ================================================================= RAZORBACK
await hero('razorback');
await foes([['thug', 0, -1.3]]); await step(50);
name = await ev(() => { const H = window.__SV.game.hero; return { ult: H.def.u.n, pas: H.def.p.n, rows: H.hudRows().map((r) => r.label) }; });
await ev(() => { const P = window.__SV.game.player; P.hp = P.maxHp * 0.5; window._hp0 = P.hp; });
await inj({ trigger: 1, p: [0.55, 1.35, -0.45] }); await step(20); await sweep('r', line([0.55, 1.35, -0.45], [-0.25, 1.35, -0.55], 6), { trigger: 1 }); await step(4); d = await lost();
q = await ev(() => { const g = window.__SV.game, H = g.hero; return { slashes: H.slashes, gained: +(g.player.hp - window._hp0).toFixed(2), healed: +H.healed.toFixed(2), bank: +H.bank.toFixed(2) }; });
check('Razorback: the names are Triple Slash, Berserker Unleashed and Healing Factor', name.rows[0] === 'Triple Slash' && name.ult === 'Berserker Unleashed' && name.pas === 'Healing Factor', J(name));
check('Healing Factor: a Triple Slash that lands heals him by 7% of the damage it dealt', q.slashes >= 1 && d[0] > 10 && Math.abs(q.healed - d[0] * 0.07) < 0.1 && q.gained >= q.healed && q.healed > 0.5, J({ dealt: d[0], q }));
// the cap: 3000 damage in one go can only give back what is in the bank
q = await ev(() => { const g = window.__SV.game, H = g.hero, P = g.player; P.hp = 10; H.bank = 12; const e = window._tg[0]; const h0 = P.hp; H.onHit(e, 3000); const a = P.hp - h0; H.onHit(e, 3000); const b = P.hp - h0; P.hp = P.maxHp; const full0 = H.healed; H.bank = 12; H.onHit(e, 100); return { a: +a.toFixed(2), b: +b.toFixed(2), atFull: +(H.healed - full0).toFixed(2) }; });
check('Healing Factor is limited: one huge hit gives back 12 health at most, the next gives nothing until the bank refills (8 a second), and at full health nothing is spent', q.a === 12 && q.b === 12 && q.atFull === 0, J(q));
await ev(() => { window.__SV.game.hero.bank = 0; }); await step(72); q = await ev(() => +window.__SV.game.hero.bank.toFixed(1));
check('Healing Factor: the bank refills at 8 a second', Math.abs(q - 8) < 0.4, J({ q }));
// Predator's Pounce ends in a flurry through everyone close by
await inj(); await step(10); await ground(); await foes([['thug', 0.5, -9], ['thug', 1.9, -9.6], ['thug', -0.9, -9.8], ['thug', 9, -2]]); await step(50); await refill();
const gt = { grip: 1, trigger: 1 };
await inj({ ...gt, p: [0.25, 1.35, -0.45] }); await step(15); await sweep('r', line([0.25, 1.35, -0.45], [0.25, 1.35, -0.18], 5), gt); await step(4); await sweep('r', line([0.25, 1.35, -0.18], [0.25, 1.38, -0.8], 4), gt); await step(90); d = await lost();
q = await ev(() => { const H = window.__SV.game.hero; return { pounces: H.pounces, flurryHits: H.flurryHits, flurry: !!H.flurry, mom: H.momentum }; });
check("Predator's Pounce: pull back, thrust: he launches at the enemy 9 m away, and the landing is followed by four slashes that hit all three enemies standing together (not the one 9 m off to the side)", q.pounces === 1 && q.flurryHits >= 9 && !q.flurry && d[0] > 100 && d[1] > 30 && d[2] > 30 && d[3] === 0, J({ d, q }));
// Berserker Unleashed
await inj(); await step(10); await ground(); await foes([['thug', 0, -2]]); await step(50);
const rb0 = await ev(() => { const H = window.__SV.game.hero; H.momentum = 0; return { claw: +H.clawMul().toFixed(2), rate: +H.clawRate().toFixed(2), dmg: +H.onDamage(100).toFixed(1), speed: +H.kitSpeed().toFixed(2), blades: H.blades[0].visible }; });
await ev(() => { const g = window.__SV.game; g.player.ult = 100; g.hero.ultimate(); }); await step(3);
const rb1 = await ev(() => { const H = window.__SV.game.hero; H.momentum = 0; return { t: +H.frenzyT.toFixed(1), claw: +H.clawMul().toFixed(2), rate: +H.clawRate().toFixed(2), dmg: +H.onDamage(100).toFixed(1), speed: +H.kitSpeed().toFixed(2), blades: H.blades[0].visible && H.blades[1].visible, n: H.blades[0].children.length, meter: H.hudMeter().label }; });
check('Berserker Unleashed: 9 s with three glowing blades on each hand, claws 1.6x harder and 1.6x faster, +40% movement, 30% less damage taken', rb1.t > 8.5 && rb1.blades && rb1.n === 3 && !rb0.blades && Math.abs(rb1.claw / rb0.claw - 1.6) < 0.02 && Math.abs(rb0.rate / rb1.rate - 1.6) < 0.02 && Math.abs(rb1.dmg / rb0.dmg - 0.7) < 0.02 && rb1.speed > rb0.speed + 0.35 && /^BERSERKER/.test(rb1.meter), J({ rb0, rb1 }));
await step(72 * 10); q = await ev(() => { const H = window.__SV.game.hero; return { t: H.frenzyT <= 0, blades: H.blades[0].visible, dmg: +H.onDamage(100).toFixed(1) }; });
check('Berserker Unleashed: when it ends the blades go out and he takes full damage again', q.t && !q.blades && q.dmg === rb0.dmg, J(q));

// ================================================================= BASTION ZERO
await hero('bastion');
await foes([['thug', 0, -5], ['thug', -4, -9], ['thug', 0, 6], ['thug', 6.5, 0.5]]); await step(50);
name = await ev(() => { const H = window.__SV.game.hero; return { ult: H.def.u.n, rows: H.hudRows().map((r) => r.label), a: H.specials[0].n, ham: H.hammer.visible }; });
check("Bastion Zero: the names are Shield Bash, Shield Block, Shield Throw and God's Arsenal; no hammer before the ultimate", name.rows[0] === 'Shield Bash' && name.rows[1] === 'Shield Block' && name.a === 'Shield Throw' && name.ult === "God's Arsenal" && !name.ham, J(name));
// no hammer moves before the ultimate
await inj({}, { p: [-0.25, 1.3, -0.15] }); await step(10); await sweep('l', line([-0.25, 1.3, -0.15], [-0.25, 1.3, -0.8], 5), { trigger: 1 }); await step(6); await inj(); await step(10);
const pre = await ev(() => { const H = window.__SV.game.hero; return { waves: H.waves, slams: H.slams }; }); await refill();
const dmg0 = await ev(() => +window.__SV.game.hero.onDamage(100).toFixed(1));
await ev(() => { const g = window.__SV.game; g.player.ult = 100; g.hero.ultimate(); }); await step(4); await refill();
let a = await ev(() => { const g = window.__SV.game, H = g.hero; const f = H.inFortress; H.inFortress = 0; const r = { t: +H.arsenalT.toFixed(1), ham: H.hammer.visible, parent: H.hammer.parent === H.hands[0].mesh, stands: H.stands, rows: H.hudRows().map((r) => r.label), dmg: +H.onDamage(100).toFixed(1), meter: H.hudMeter().label }; H.inFortress = f; return r; });
check("God's Arsenal: the armed gesture (here called directly) runs 14 s with a hammer in the left hand; the rows change to Thunder Wave, Storm Breaker, Divine Protection; and he takes half damage", pre.waves === 0 && pre.slams === 0 && a.t > 13.5 && a.ham && a.parent && a.stands === 1 && a.rows.join('|') === 'Thunder Wave|Storm Breaker|DIVINE PROTECTION' && Math.abs(a.dmg / dmg0 - 0.5) < 0.02 && /^ARSENAL 14s/.test(a.meter), J({ pre, a, dmg0 }));
await inj({}, { p: [-0.25, 1.3, -0.15] }); await step(30); await sweep('l', line([-0.25, 1.3, -0.15], [-0.25, 1.3, -0.8], 5), { trigger: 1 }); await step(6); await inj(); await step(6); d = await lost();
q = await ev(() => { const H = window.__SV.game.hero; return { waves: H.waves, slams: H.slams, last: H.lastWave }; });
check('Thunder Wave: left trigger + swing the hammer: a wide wave of lightning ahead: the enemy 5 m in front and the one 10 m ahead and to the left are hit (the nearer one harder); the ones behind and to the side are not', q.waves === 1 && q.slams === 0 && d[0] > 40 && d[1] > 20 && d[0] > d[1] && d[2] === 0 && d[3] === 0, J({ d, q }));
await refill(); await step(72);
await inj({}, { p: [-0.25, 1.7, -0.45] }); await step(10); await inj({}, { trigger: 1, p: [-0.25, 1.7, -0.45] }); await step(10); await sweep('l', line([-0.25, 1.7, -0.45], [-0.25, 0.45, -0.45], 9), { trigger: 1 }); await step(8); await inj(); await step(6); d = await lost();
q = await ev(() => { const H = window.__SV.game.hero; return { waves: H.waves, slams: H.slams }; });
check('Storm Breaker: left trigger + slam the hammer on the ground: a ring of lightning hits enemies on every side within 10 m (in front, behind and to the side), and it is not also counted as a Thunder Wave', q.slams === 1 && q.waves === 1 && d[0] > 30 && d[2] > 30 && d[3] > 30, J({ d, q }));
// Divine Protection: a shot at the shield comes back as a bolt (once the 4 s opening dome, which throws everything back itself, is gone)
await inj(); await step(72 * 3); const dome = await ev(() => window.__SV.game.hero.live.length); await ground(); await foes([['thug', 0, -5], ['thug', -4, -9], ['thug', 0, 6], ['thug', 6.5, 0.5]]); await step(50); // (standing still again, enemies back in place)
q = await ev(() => { const S = window.__SV, g = S.game, H = g.hero, T = S.THREE || null; H.stormT = 99; H.shieldMesh.updateMatrixWorld(true); const c = H.shieldMesh.getWorldPosition(g.player.c.clone()); const qn = H.shieldMesh.getWorldQuaternion(g.rig.hands[0].quat.clone()); const n = c.clone().set(-1, 0, 0).applyQuaternion(qn);
  const pos = c.clone().addScaledVector(n, 3), vel = n.clone().multiplyScalar(-24); const hp0 = window._tg.map((e) => e.hp); const sh = g.projectiles.fire({ kind: 'ebolt', pos, vel, dmg: 10, life: 3 }); const log = []; for (let k = 0; k < 25; k++) { S.step(1); if (k < 11) log.push([sh.on, +sh.p.clone().sub(c).dot(n).toFixed(2), +sh.p.y.toFixed(2)]); } window._dbg = { log, ars: H.arsenalT, inHand: H.basic.inHand, state: H.basic.state, c: c.toArray().map((v) => +v.toFixed(2)), n: n.toArray().map((v) => +v.toFixed(2)), pc: g.player.c.toArray().map((v) => +v.toFixed(2)) };
  let live = 0; g.projectiles.near(c, 50, 'e', () => live++); g.projectiles.near(c, 50, 'p', () => live++); return { bolts: H.boltsBack, live, hurt: window._tg.map((e, i) => +(hp0[i] - e.hp).toFixed(1)), charge: Math.round(H.shieldCharge) }; });
check('Divine Protection: an enemy shot that reaches the shield (no grip held) is swallowed and goes back as a lightning bolt that hurts one enemy for three times the shot or more; no projectile is left flying', dome === 0 && q.bolts === 1 && q.live === 0 && q.hurt.filter((x) => x >= 30).length === 1, J({ dome, q, dbg: await ev(() => window._dbg) }));
await step(72 * 9); a = await ev(() => { const H = window.__SV.game.hero; return { t: H.arsenalT, ham: H.hammer.visible, rows: H.hudRows().map((r) => r.label)[0], dmg: +H.onDamage(100).toFixed(1) }; });
check("God's Arsenal: after 14 s the hammer is gone, the rows are back, and damage taken is back to normal", a.t === 0 && !a.ham && a.rows === 'Shield Bash' && a.dmg === dmg0, J({ a, dmg0 }));

// ================================================================= TEMPEST FORGE
await hero('tempestforge');
await foes([['thug', 0, -4.5], ['thug', 17, 0]]); await step(50);
name = await ev(() => { const H = window.__SV.game.hero; return { ult: H.def.u.n, rows: H.hudRows().map((r) => r.label) }; });
await ev(() => { const g = window.__SV.game, H = g.hero; g.player.ult = 100; H.ultimate(); window.__SV.step(3); g.player.teleport(-259, 0, -288, 0); g.player.vel.set(0, 0, 0); H.slamImpact(1); window.__SV.step(5); });
const blast = await lost(); q = await ev(() => { const H = window.__SV.game.hero; return { fields: H.fields, live: H.live.filter((l) => l.ragnarok).length, slam: !!H.slam }; });
// (the blast threw the near enemy clear: stand it back inside the field, 3 m from the middle, to measure the field alone)
const put = () => ev(() => { const g = window.__SV.game, e = window._tg[0]; e.pos.set(g.player.c.x, e.pos.y, g.player.c.z - 3); e.vel && e.vel.set(0, 0, 0); });
await step(90); await put(); await step(20); await put(); const fA = await lost(); await step(144); const fB = await lost(); await step(72 * 3.5); const fC = await lost(); await step(72); const fD = await lost();
const fl = await ev(() => window.__SV.game.hero.live.filter((l) => l.ragnarok).length);
check('Tempest Forge: the names on screen are Mjolnir, Stormbreaker and Ragnarok', name.ult === 'Ragnarok' && /Mjolnir/.test(name.rows[0]) && name.rows[1] === 'Stormbreaker' && name.rows[2] === 'Ragnarok', J(name));
check('Ragnarok: the landing blast hits the enemy 4.5 m away hard (not the one 17 m away) and leaves one lightning field on the ground', blast[0] > 100 && blast[1] === 0 && q.fields === 1 && q.live === 1 && !q.slam, J({ blast, q }));
check('Ragnarok: an enemy standing in the field keeps taking lightning damage (over 40 in 2 s); the one outside takes none', fB[0] - fA[0] > 40 && fB[1] === 0, J({ in2s: +(fB[0] - fA[0]).toFixed(1), far: fB[1] }));
check('Ragnarok: the field is gone after 5 s: no more damage, nothing left behind', fl === 0 && fD[0] === fC[0], J({ fl, last: +(fD[0] - fC[0]).toFixed(1) }));

// ================================================================= REDLINE
await hero('redline');
const EAR = [0.18, 1.58, -0.02];
await foes([['thug', 0, -14]]); await step(50);
name = await ev(() => { const H = window.__SV.game.hero; return H.hudRows().map((r) => r.label); });
check('Redline: the rows read Optic Blast, Optic Barrage and the visor pull', name[0] === 'Optic Blast' && name[1] === 'Optic Barrage' && /visor/.test(name[2]), J(name));
await inj({ p: EAR }); await step(10); const g0 = await ev(() => { const P = window.__SV.game.player; return [P.c.z, P.c.y]; });
await inj({ p: EAR, grip: 1, trigger: 1 }); await step(72); const g1 = await ev(() => { const g = window.__SV.game, P = g.player; return { z: P.c.z, y: P.c.y, beaming: g.hero.beaming, jet: !!g.hero.jetting, vz: +P.vel.z.toFixed(2) }; });
await inj({ p: EAR }); await step(40); d = await lost();
check('Optic Barrage: firing it on the ground slides you backward (between 0.4 and 4 m in a second) without lifting you off the ground, while the beam burns the enemy ahead', g1.beaming && !g1.jet && g1.z - g0[0] > 0.4 && g1.z - g0[0] < 4 && Math.abs(g1.y - g0[1]) < 0.3 && d[0] > 20, J({ slid: +(g1.z - g0[0]).toFixed(2), g1, d }));
await inj(); await step(20); await ground(); await foes([['thug', 0, -10]]); await step(50);
await ev(() => { const g = window.__SV.game; g.player.ult = 100; g.hero.unleash(1); }); await step(2);
const hold1s = () => ev(() => { const S = window.__SV, g = S.game, e = window._tg[0], h0 = e.hp; for (let k = 0; k < 72; k++) { e.pos.set(g.player.c.x, e.pos.y, g.player.c.z - 10); e.vel && e.vel.set(0, 0, 0); S.step(1); } return +(h0 - e.hp).toFixed(0); });
const s1 = await hold1s(), s2 = await hold1s(), s3 = await hold1s(); const ramp = await ev(() => +window.__SV.game.hero.rampK.toFixed(2));
check('Optic Overload: the longer an enemy stays in the beam the more it takes: the third second in the beam does over 1.5x the damage of the first', s1 > 100 && s2 > s1 && s3 > s1 * 1.5 && ramp > 1.4 && ramp <= 2, J({ s1, s2, s3, ramp }));
// (an enemy on its feet for this one: a stunned thug does not slide, and enemies in play are not stunned. Left alone it would walk TOWARD you)
const kb = await ev(() => { const S = window.__SV, g = S.game, e = window._tg[0]; e.pos.set(g.player.c.x, e.pos.y, g.player.c.z - 10); e.vel && e.vel.set(0, 0, 0); e.stun = 0; S.step(36); const d = +(g.player.c.z - e.pos.z).toFixed(1); e.stunFor(600); return d; });
check('Optic Overload: the beam shoves enemies back hard (one walking at you from 10 m is over 11.5 m away after half a second in it)', kb > 11.5, J({ kb }));
await ev(() => window.__SV.game.hero.endUnleash(true)); await inj(); await step(10);

// ================================================================= AETHERION
await hero('aetherion');
name = await ev(() => window.__SV.game.hero.hudRows().map((r) => r.label));
check('Aetherion: the rows read Repulsor Flight, Hover and Missile Barrage', name[0] === 'Repulsor Flight' && name[1] === 'Hover' && name[2] === 'Missile Barrage', J(name));
const boltDmg = () => ev(() => { const s = window.__SV.game.projectiles.pool.find((s) => s.on && /^cannon/.test(s.tag || '')); return s ? +s.dmg.toFixed(2) : 0; });
const shotsN = () => ev(() => window.__SV.game.hero.shots || 0);
await inj({ trigger: 1 }); const a0 = await shotsN(); await step(216); const a1 = await shotsN(); const dG = await boltDmg(); await inj(); await step(30);
await ev(() => { const P = window.__SV.game.player; P.energy = P.maxEnergy; }); await inj({ grip: 1, trigger: 1 }); await step(45); await inj({ grip: 1 }); await step(50);
const up = await ev(() => { const g = window.__SV.game; return { hover: g.hero.hovering, y: +g.player.c.y.toFixed(1), boosts: g.hero.boosts, dashes: g.hero.dashes }; });
await inj({ grip: 1 }, { trigger: 1 }); const a2 = await shotsN(); await step(216); const a3 = await shotsN(); const dA = await boltDmg(); await inj({ grip: 1 }); await step(10);
check('Repulsor Blasts (3 s of fire each): in the air they fire about 30% faster (and three bolts at a time, as before) and each bolt hits 15% harder', up.hover && a1 - a0 >= 16 && a1 - a0 <= 18 && (a3 - a2) / 3 >= (a1 - a0) * 1.24 && (a3 - a2) / 3 <= (a1 - a0) * 1.4 && Math.abs(dA / dG - 1.15) < 0.01, J({ ground: a1 - a0, air: (a3 - a2) / 3, dG, dA, up }));
await ev(() => { const P = window.__SV.game.player; P.energy = P.maxEnergy; }); await inj({ grip: 1, trigger: 1 }); await step(40);
const dash = await ev(() => { const g = window.__SV.game, P = g.player; return { dashes: g.hero.dashes, boosts: g.hero.boosts, vz: +P.vel.z.toFixed(1), vy: +P.vel.y.toFixed(1), y: +P.c.y.toFixed(1) }; });
check('Repulsor Flight: a boost while already in the air throws you forward the way you look (over 10 m/s), not further up', dash.dashes === 1 && dash.boosts === 2 && dash.vz < -10 && dash.vy < 6, J({ up, dash }));
await inj(); const land = await ev(() => { const S = window.__SV, g = S.game; let n = 0; while (!(g.player.grounded || g.player.planted) && n < 600) { S.step(1); n++; } S.step(3); return { steps: n, landings: g.hero.landings, flew: g.hero.flew }; });
await ground(); await foes([['thug', 2, -1.5], ['thug', 9, 0]]); await step(50); const lb = await ev(() => { const g = window.__SV.game, H = g.hero; H.flew = true; H.onImpact(8, 1); const a = H.landings; H.onImpact(8, 1); return { a, b: H.landings }; }); d = await lost();
check('Repulsor Flight: coming down after a flight makes one small shockwave where you land: it hurts the enemy 2.5 m away, not the one 9 m away, and only happens once per flight', land.landings === 1 && !land.flew && lb.a === 2 && lb.b === 2 && d[0] > 10 && d[0] < 60 && d[1] === 0, J({ land, lb, d }));

// ================================================================= THREADRUNNER
await hero('threadrunner');
await foes([['thug', 0.3, -9]]); await step(50);
name = await ev(() => { const H = window.__SV.game.hero; return { rows: H.hudRows().map((r) => r.label), ult: H.def.u ? H.def.u.n : null }; });
const aim = (i, k = 0) => ev(([i, k]) => { const g = window.__SV.game, w = g.rig.hands[i], t = window._tg[k]; const dd = t.pos.clone().sub(w.pos).normalize(); const q = new w.quat.constructor().setFromUnitVectors(new t.pos.constructor(0, 0, -1), dd); return [q.x, q.y, q.z, q.w]; }, [i, k]);
const upQ = [Math.sin(0.6), 0, 0, Math.cos(0.6)];
await inj({ p: [0.3, 1.3, -0.35] }, { p: [-0.3, 1.3, -0.35], q: upQ }); await step(3); let qr = await aim(1);
await inj({ p: [0.3, 1.3, -0.35], q: qr, grip: 1 }, { p: [-0.3, 1.3, -0.35], q: upQ });
const slows = await ev(() => { const S = window.__SV, H = S.game.hero, e = window._tg[0], out = {}; for (let k = 0; k < 140; k++) { S.step(1); const m = H.marks.get(e); if (m && out[m.n] === undefined) out[m.n] = +e.st.slowK.toFixed(2); } return out; });
await inj(); await step(10);
check("Threadrunner: the rows read Web Shooters, Web Traversal and Spider's Domain", name.rows[0] === 'Web Shooters' && /^Web Traversal/.test(name.rows[1]) && name.rows[2] === "Spider's Domain", J(name));
check('Web Shooters: hits in a row slow the enemy a little more each time: 20%, then 35%, then 50% at three web marks', slows[1] === 0.2 && slows[2] === 0.35 && slows[3] === 0.5, J(slows));
// chain zips
await ground(); await foes([['thug', 0, -8], ['thug', 6, -8]]); await step(50);
const zip = (k) => ev((k) => { const S = window.__SV, g = S.game, H = g.hero, e = window._tg[k]; for (const [q] of H.marks) H.unmark(q); H.charge = 0; const h0 = e.hp; H.zipTo(e, 1); let n = 0; while (H.zip && n < 150) { S.step(1); n++; } return { dmg: +(h0 - e.hp).toFixed(1), ...H.lastZip, chainNow: H.chain }; }, k);
const z1 = await zip(0), z2 = await zip(1), z3 = await zip(0); await step(72 * 3); const z4 = await zip(1);
check('Web Traversal: zips in a row chain: the second lands 25% harder than the first, the third 50%; after a 3 s pause the chain starts over', z1.chain === 0 && z2.chain === 1 && z3.chain === 2 && z4.chain === 0 && Math.abs(z2.dmg / z1.dmg - 1.25) < 0.03 && Math.abs(z3.dmg / z1.dmg - 1.5) < 0.03 && Math.abs(z4.dmg / z1.dmg - 1) < 0.03, J({ z1, z2, z3, z4 }));
// Spider's Domain
await ground(); await foes([['thug', 0, -5], ['thug', 8, -8], ['thug', 0, -25]]); await step(50);
let dm = await ev(() => { const S = window.__SV, g = S.game, H = g.hero; for (const [q] of H.marks) H.unmark(q); g.player.ult = 100; H.domainStart(null); S.step(2); const T = window._tg;
  return { domains: H.domains, n: H.lastDomain, ult: g.player.ult, t: +H.domainT.toFixed(1), slam: !!H.wslam, trapped: T.map((e) => H.isTrapped(e)), stun: T.map((e) => +e.stun.toFixed(1)), marks: T.map((e) => (H.marks.get(e) || { n: 0 }).n), slow: T.map((e) => e.st.slowK), hurt: T.map((e) => +(5000 - e.hp).toFixed(0)), row: H.hudRows()[2].label }; });
check("Spider's Domain: with the meter full, webs go out in every direction: the enemies 5 m and 11 m away are trapped (held still for about 4 s, three web marks each, slowed), the one 25 m away is not; the meter is spent and the row counts down", dm.domains === 1 && dm.n === 2 && dm.ult === 0 && dm.t > 7.5 && !dm.slam && dm.trapped.join() === 'true,true,false' && dm.stun[0] > 3.5 && dm.stun[1] > 3.5 && dm.marks.join() === '3,3,0' && dm.slow[0] === 0.5 && dm.hurt[0] > 10 && dm.hurt[2] === 0 && /^DOMAIN 8s/.test(dm.row), J(dm));
const zd = await ev(() => { const S = window.__SV, g = S.game, H = g.hero, e = window._tg[0]; H.charge = 0; H.chain = 0; H.comboT = 0; H.zipTo(e, 1); let n = 0; while (H.zip && n < 150) { S.step(1); n++; } return H.lastZip; });
check("Spider's Domain: a zip into a trapped enemy does double damage", zd && zd.dom === 2 && zd.bonus >= 2, J(zd));
await inj(); await step(30); const q1 = await aim(1, 1), q0 = await aim(0, 1);
await ev(() => { window.__SV.game.player.ult = 40; }); await inj({ p: [0.3, 1.3, -0.35], q: q1 }, { p: [-0.3, 1.3, -0.35], q: q0 }); await step(3); await inj({ p: [0.3, 1.3, -0.35], q: q1, grip: 1 }, { p: [-0.3, 1.3, -0.35], q: q0, grip: 1 }); await step(3);
const fs = await ev(() => { const g = window.__SV.game, H = g.hero; const r = { slam: !!H.wslam, on: H.wslam && H.wslam.enemy === window._tg[1], ult: Math.round(g.player.ult), used: H.domSlam }; H.endSlam(); return r; });
await inj(); await step(5); await inj({ p: [0.3, 1.3, -0.35], q: q1, grip: 1 }, { p: [-0.3, 1.3, -0.35], q: q0, grip: 1 }); await step(3); const fs2 = await ev(() => !!window.__SV.game.hero.wslam); await inj(); await step(5);
check("Spider's Domain: during it, both grips on a trapped enemy starts one Web Slam without spending the meter; a second try in the same Domain does nothing", fs.slam && fs.on && fs.ult >= 40 && fs.used && !fs2, J({ fs, fs2 }));
await step(72 * 8); dm = await ev(() => { const H = window.__SV.game.hero; return { t: H.domainT, trapped: H.trapped.size, row: H.hudRows()[2].label }; });
check("Spider's Domain: after 8 s it is over: nothing is trapped and the row is back", dm.t === 0 && dm.trapped === 0 && dm.row === "Spider's Domain", J(dm));
// the real input: both grips with a full meter. Aimed at nothing: the Domain alone. Aimed at an enemy: the Domain and the Web Slam on it, as before
await ground(); await foes([['thug', 0.3, -9]]); await step(50); await ev(() => { window.__SV.game.player.ult = 100; });
await inj({ p: [0.3, 1.3, -0.35], q: upQ }, { p: [-0.3, 1.3, -0.35], q: upQ }); await step(3); await inj({ p: [0.3, 1.3, -0.35], q: upQ, grip: 1 }, { p: [-0.3, 1.3, -0.35], q: upQ, grip: 1 }); await step(3);
const gi = await ev(() => { const g = window.__SV.game, H = g.hero; return { domains: H.domains, slam: !!H.wslam, ult: g.player.ult, trapped: H.isTrapped(window._tg[0]) }; });
await inj(); await step(5); await ev(() => { const g = window.__SV.game; g.hero.domainT = 0; g.hero.trapped.clear(); g.player.ult = 100; }); qr = await aim(1); const ql = await aim(0);
await inj({ p: [0.3, 1.3, -0.35], q: qr }, { p: [-0.3, 1.3, -0.35], q: ql }); await step(3); await inj({ p: [0.3, 1.3, -0.35], q: qr, grip: 1 }, { p: [-0.3, 1.3, -0.35], q: ql, grip: 1 }); await step(3);
const gi2 = await ev(() => { const g = window.__SV.game, H = g.hero; const r = { domains: H.domains, slam: !!H.wslam, ult: g.player.ult }; H.endSlam(); return r; });
check("Spider's Domain from the controllers: both grips with a full meter while aiming at nothing starts the Domain alone (the enemy 9 m away is trapped); aiming at an enemy starts the Domain and the Web Slam on it", gi.domains === 2 && !gi.slam && gi.ult === 0 && gi.trapped && gi2.domains === 3 && gi2.slam && gi2.ult === 0, J({ gi, gi2 }));
await inj(); await step(5);

check('no page errors through all of it', errs.length === 0, J(errs.slice(0, 3)));
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
