// Hero abilities with scripted controller input and fixed-step physics: Tempest Forge's Thunderlord kit (hammer in either hand, holding its
// trigger twirls it, then let go = throw (it stays out until a grip summons it), punch = flight, raise = Lightning Slam; ram; Transformation), Threadrunner's Webrunner kit (grip = Web Shot and marks,
// trigger = Web Swing, grip on a line = pull or zip, both grips = Web Slam), Bastion's Ricochet Throw, and Titan loot.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n); const st = () => ev(() => window.__SV.state());
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: [-0.25, 1.2, -0.3], q: [0, 0, 0, 1], ...left }, right: { p: [0.25, 1.2, -0.3], q: [0, 0, 0, 1], ...right } });
// (Aetherion's controls have their own suite: aetherion.mjs)
let s;
// ---- Tempest Forge (the Thunderlord kit, from the player's recording of 18 Dec): grip = the hammer appears in / flies to that hand; let go = it leaves your hand
// the way your arm was moving (drop or throw) and lies where it lands; grip and hold = it flies back; a grip click = it flies past. Hold its trigger (or A / X) = twirl;
// then let go = a hard throw, punch = fly, raise = slam
const TF = () => ev(() => { const g = window.__SV.game, H = g.hero, B = H.basic; return { hand: B.hand, wielded: B.wielded, state: B.state, vis: H.held.visible, inHandMesh: H.held.parent === H.hands[B.hand].mesh, flying: H.flying, whirl: H.whirling(), trail: !!(B.trail && B.trail.busy), far: +B.p.distanceTo(g.rig.head).toFixed(1), dead: g.player.dead, hp: Math.round(g.player.hp), en: g.enemies.list.filter((e) => e.alive).length, rams: H.rams, slam: !!H.slam, formT: +H.formT.toFixed(2), ult: g.player.ult }; });
const sky = () => ev(() => { const g = window.__SV.game; g.player.teleport(0, 170, 30, Math.PI); g.player.vel.set(0, 0, 0); g.player.invuln = 1e9; });
const ground = () => ev(() => { const S = window.__SV, g = S.game; g.missions.stop(); g.enemies.clear(); g.player.teleport(-259, 0, -288, 0); g.player.vel.set(0, 0, 0); g.player.invuln = 1e9; }); // (roaming demons must not end a long test early)
const R0 = [0.25, 1.2, -0.3], L0 = [-0.25, 1.2, -0.3];
/** Squeeze a grip and keep it until the hammer is in that hand (it may have to fly there). */
const hold = async (side = 1, extra = {}) => { const o = side ? [{ grip: 1, ...extra }, {}] : [{}, { grip: 1, ...extra }]; await inj(...o); for (let k = 0; k < 80; k++) { await step(4); const q = await TF(); if (q.wielded && q.hand === side) break; } };
const HB = () => ev(() => { const g = window.__SV.game, B = g.hero.basic, h = g.rig.head; return { state: B.state, wielded: B.wielded, flat: +Math.hypot(B.p.x - h.x, B.p.z - h.z).toFixed(2), ahead: +(h.z - B.p.z).toFixed(2), y: +(B.p.y - g.collision.groundHeight(B.p.x, B.p.z, B.p.y + 1)).toFixed(2), drops: B.drops, throws: B.throws || 0, passes: B.passes, soft: B.softLands || 0, lands: B.lands || 0, vis: !!(B.mesh && B.mesh.visible && B.mesh.parent), up: B.mesh ? +Math.abs(new h.constructor(0, 0, 1).applyQuaternion(B.mesh.quaternion).y).toFixed(2) : -1 }; });
/** Press A (right) or X (left) once while gripping. */
const whirl = async (side = 1) => { const o = (x) => (side ? [x, {}] : [{}, x]); await inj(...o({ grip: 1, a: true })); await step(1); await inj(...o({ grip: 1 })); await step(26); }; // (26 steps: the hammer has to spin up before it can be flung or pull you off)
/** A punch straight ahead with the hammer hand (grip held). */
const punch = async (side = 1, y = 1.45) => { const x = side ? 0.3 : -0.3, o = (v) => (side ? [v, {}] : [{}, v]); for (let k = 0; k < 8; k++) { await inj(...o({ grip: 1, p: [x, y, -0.3 - k * 0.07] })); await step(1); } };
await ev(() => window.__SV.start('tempestforge', 'patrol')); await inj(); await step(3); await ground(); await inj(); await step(20);
let tf = await TF(); await inj({ trigger: 1 }, { trigger: 1 }); await step(10); const noHam = await TF(); await inj(); await step(3);
check('Tempest Forge: there is no hammer until a grip summons it, and a trigger without the hammer does nothing', tf.state === 'hand' && !tf.wielded && !tf.vis && !noHam.wielded && !noHam.whirl && !noHam.vis, JSON.stringify({ tf, noHam }));
await inj({ grip: 1 }); await step(3); tf = await TF(); check('Tempest Forge: squeezing the right grip makes the hammer appear in the right hand', tf.hand === 1 && tf.wielded && tf.vis && tf.inHandMesh, JSON.stringify(tf));
// let go with a still hand: it drops at your feet and lies there
await step(30); await inj(); await step(2); const dr0 = await HB(); await step(80); const dr1 = await HB();
check('Tempest Forge: letting go of the grip drops the hammer: it falls to the floor at your feet and lies there on its side (it does not vanish)', dr0.state === 'out' && dr0.vis && dr1.state === 'rest' && dr1.vis && dr1.flat < 1.6 && dr1.y < 0.4 && dr1.drops === 1 && dr1.soft === 1 && dr1.up < 0.3, JSON.stringify({ dr0, dr1 }));
await inj({ trigger: 1 }); await step(20); const dr2 = await HB(); await inj(); await step(2);
check('Tempest Forge: the trigger does not call it back', dr2.state === 'rest', JSON.stringify(dr2));
// squeeze and HOLD: it flies into the hand
await inj({ grip: 1 }); await step(2); const cb0 = await HB(); await step(60); const cb1 = await HB(); tf = await TF();
check('Tempest Forge: squeezing a grip and holding it brings the hammer back into that hand (from your feet it is there at once; from far away it flies: below)', cb1.state === 'hand' && cb1.wielded && tf.vis && tf.inHandMesh && tf.hand === 1, JSON.stringify({ cb0, cb1 }));
// throw it by hand: swing the arm forward and let go mid-swing (no trigger, no twirl)
await inj({ grip: 1, p: [0.3, 1.5, 0.1] }); await step(30); for (let k = 1; k <= 7; k++) { await inj({ grip: 1, p: [0.3, 1.5 + k * 0.01, 0.1 - k * 0.09] }); await step(1); } await inj({ p: [0.3, 1.58, -0.62] }); await step(1); const ht0 = await HB(); await inj({ p: [0.3, 1.5, -0.7] }); await step(140); const ht1 = await HB();
check('Tempest Forge: swinging your arm and letting go of the grip throws the hammer the way your arm was moving; it lands and lies there', ht0.state === 'out' && ht0.throws === 1 && ht1.state === 'rest' && ht1.ahead > 3.5 && ht1.ahead < 40 && ht1.y < 0.4, JSON.stringify({ ht0, ht1 }));
// only CLICK the grip: it comes toward you, nothing catches it, it flies on and falls
await inj({ grip: 1 }); await step(8); await inj(); await step(2); const ck0 = await HB(); await step(160); const ck1 = await HB();
check('Tempest Forge: only clicking the grip sends the hammer flying toward you, but nothing catches it: it flies on and falls', ck0.state === 'out' && ck0.passes === 1 && ck1.state === 'rest' && !ck1.wielded && ck1.ahead < ht1.ahead - 0.5, JSON.stringify({ ck0, ck1, was: ht1.ahead }));
// a hand throw hurts what it hits; a hammer you just drop hurts nobody
await hold(1); await ev(() => { const S = window.__SV, g = S.game; g.enemies.clear(); S.spawn('thug', 0.3, -0.3, -4.5); S.spawn('thug', 0.3, -0.6, -0.9); for (const e of g.enemies.list) { e.stunFor(60); } window._tg = g.enemies.list.slice(); }); await step(50);
const eh = () => ev(() => window._tg.map((e) => Math.round(e.alive ? e.hp : 0)));
await ev(() => { const g = window.__SV.game, V = g.rig.head.constructor, e = window._tg[1], hp = g.hero.headPos(1, new V()); e.pos.set(hp.x, g.collision.groundHeight(hp.x, hp.z, hp.y) + 0.5, hp.z); e.vel.set(0, 0, 0); }); const eh0 = await eh(); await inj(); await step(90); const eh1 = await eh();
await ev(() => { const g = window.__SV.game, e = window._tg[1]; e.pos.x += 30; }); await hold(1, { p: [0.3, 1.5, 0.1] }); await step(20); for (let k = 1; k <= 7; k++) { await inj({ grip: 1, p: [0.3, 1.5, 0.1 - k * 0.09] }); await step(1); } await inj({ p: [0.3, 1.5, -0.62] }); await step(120); const eh2 = await eh();
check('Tempest Forge: a hammer you just drop hurts nobody; one thrown by hand hurts the enemy it hits', eh1[1] === eh0[1] && eh2[0] < eh0[0] - 8, JSON.stringify({ eh0, eh1, eh2 }));
await ev(() => window.__SV.game.enemies.clear()); await inj(); await step(5);
// holding the trigger twirls the hammer; letting go of the grip then throws it hard; it stays out until a grip summons it
await hold(1); await inj({ grip: 1, trigger: 1 }); await step(300); tf = await TF(); const longTwirl = tf.whirl && tf.wielded;
await inj({ grip: 1 }); await step(40); tf = await TF();
check('Tempest Forge: holding the trigger twirls the hammer for as long as you hold it; letting go of the trigger stops it (still in your hand)', longTwirl && !tf.whirl && tf.wielded && tf.state === 'hand', JSON.stringify({ longTwirl, tf }));
// the throw (the player's recordings of 18 Dec): "charge it up" by holding the trigger; only clicking it is not enough ("it won't go fling")
await inj({ grip: 1, trigger: 1 }); await step(6); await inj(); await step(3); const clk = await HB(); await step(120); const clk1 = await HB();
check('Tempest Forge: only clicking the trigger does not spin the hammer up: letting go of the grip then just drops it', clk.state === 'out' && clk1.state === 'rest' && clk1.flat < 2.2 && (clk1.throws || 0) === (clk.throws || 0), JSON.stringify({ clk, clk1 }));
await hold(1); await step(20); const thr0 = (await HB()).throws;
await inj({ grip: 1, trigger: 1 }); await step(36); await inj(); await step(3); tf = await TF(); const thrown = tf.state === 'out' && !tf.vis && !tf.whirl && (await HB()).throws === thr0 + 1;
check('Tempest Forge: holding the trigger until it has spun up, then letting go of the grip, flings the hammer (with your arm still)', thrown, JSON.stringify(tf));
await step(400); tf = await TF(); const rest = tf.state === 'rest' && tf.far > 4 && !tf.wielded; await inj({ trigger: 1 }); await step(20); const stillOut = (await TF()).state;
check('Tempest Forge: a thrown hammer does not come back on its own: it stays where it landed (the trigger does not call it either)', rest && stillOut === 'rest', JSON.stringify({ tf, stillOut }));
await inj({ grip: 1 }); await step(2); const back = await TF(); await step(240); tf = await TF();
check('Tempest Forge: squeezing a grip summons it into that hand (lightning pulls it home)', back.state === 'back' && back.trail && tf.wielded && tf.hand === 1 && tf.vis && tf.state === 'hand', JSON.stringify({ back, tf }));
// call it back in mid-air, before it has landed
await inj({ grip: 1, trigger: 1 }); await step(36); await inj(); await step(6); const air0 = await HB(); await inj({ grip: 1 }); await step(2); const air1 = await HB(); await step(120); const air2 = await HB();
check('Tempest Forge: a grip calls the thrown hammer back in mid-air, before it has landed', air0.state === 'out' && air1.state === 'back' && air2.state === 'hand' && air2.wielded && air2.lands === air0.lands, JSON.stringify({ air0, air1, air2 }));
// throw it at an enemy, call it back through him: he is hit twice, and the way back does throw damage. Set it down beyond him and call it back: swing damage
const tough = async () => { await ev(() => { const S = window.__SV, g = S.game; g.enemies.clear(); S.spawn('brute', 0.28, 0.55, -5); for (const e of g.enemies.list) { e.stunFor(90); e.hp = e.maxHp = 5000; } window._tg = g.enemies.list.slice(); }); await step(50); await ev(() => { const g = window.__SV.game, e = window._tg[0], V = g.rig.head.constructor, hp = g.hero.headPos(1, new V()); e.pos.set(hp.x, hp.y - 0.4, hp.z - 5); e.vel.set(0, 0, 0); e.ai = function () {}; }); };
const bHp = () => ev(() => Math.round(window._tg[0].hp)); const noCharge = () => ev(() => { const p = window.__SV.game.hero.pstate; p.n = 0; p.full = false; }); // (Lightning Charges would make later hits stronger: measure without them)
await ground(); await hold(1, { p: [0.28, 1.5, -0.3] }); await step(30); await tough(); await ev(() => { const g = window.__SV.game, e = window._tg[0], V = g.rig.head.constructor, hp = g.hero.headPos(1, new V()); e.pos.set(hp.x, hp.y - 0.4, hp.z - 5); });
const h0 = await bHp(); await inj({ grip: 1, trigger: 1, p: [0.28, 1.5, -0.3] }); await step(36); await ev(() => { const g = window.__SV.game, e = window._tg[0], V = g.rig.head.constructor, hp = g.hero.headPos(1, new V()), d = g.rig.hands[1].dir; e.pos.set(hp.x + d.x * 5, hp.y + d.y * 5 - 0.4, hp.z + d.z * 5); }); await noCharge(); await inj({ p: [0.28, 1.5, -0.3] }); await step(60); const h1 = await bHp(), outSt = await HB();
await noCharge(); await inj({ grip: 1, p: [0.28, 1.5, -0.3] }); await step(120); const h2 = await bHp(), bk = await HB();
// now carry it past him by hand: put the hammer on the ground beyond the brute, then call it back through him
await inj(); await step(3); await ev(() => { const g = window.__SV.game, B = g.hero.basic, e = window._tg[0], h = g.rig.head; const dx = e.pos.x - h.x, dz = e.pos.z - h.z, l = Math.hypot(dx, dz); B.p.set(e.pos.x + dx / l * 4, e.pos.y + 0.3, e.pos.z + dz / l * 4); B.v.set(0, 0, 0); if (B.mesh) B.mesh.position.copy(B.p); }); await step(60); const h3 = await bHp(), down = await HB();
await noCharge(); await inj({ grip: 1, p: [0.28, 1.5, -0.3] }); await step(160); const h4 = await bHp(), bk2 = await HB();
const outD = h0 - h1, backD = h1 - h2, setD = h3 - h4;
check('Tempest Forge: a hammer thrown into an enemy and called back through him hits him twice, and the way back does the same throw damage', outD > 40 && backD > 40 && Math.abs(backD - outD) <= outD * 0.25 && bk.state === 'hand', JSON.stringify({ h0, h1, h2, outD, backD, outSt: outSt.state, bk: bk.state }));
check('Tempest Forge: a hammer that was only set down does swing damage on its way back (less than a charged throw)', down.state === 'rest' && h2 - h3 < 12 && setD > 15 && setD < backD * 0.8 && bk2.state === 'hand', JSON.stringify({ h2, h3, h4, setD, backD, down: down.state, bk2: bk2.state }));
await ev(() => window.__SV.game.enemies.clear());
// thrown at nothing (up into the sky): at some point it is simply gone, and the next grip makes it appear in the hand again
await hold(1, { p: [0.28, 1.5, -0.3], q: [Math.sin(Math.PI / 5), 0, 0, Math.cos(Math.PI / 5)] }); await step(20); await inj({ grip: 1, trigger: 1, p: [0.28, 1.5, -0.3], q: [Math.sin(Math.PI / 5), 0, 0, Math.cos(Math.PI / 5)] }); await step(36); await inj({ p: [0.28, 1.5, -0.3] }); await step(20); const sky0 = await HB(); await step(360); const sky1 = await ev(() => { const B = window.__SV.game.hero.basic; return { state: B.state, wield: B.wield, summoned: B.summoned, gone: B.gone || 0, vis: !!(B.mesh && B.mesh.visible && B.mesh.parent) }; });
await inj({ grip: 1 }); await step(3); const sky2 = await TF();
check('Tempest Forge: a hammer thrown at nothing flies off and is gone; the next grip makes it appear in your hand', sky0.state === 'out' && sky1.gone === 1 && !sky1.vis && !sky1.summoned && sky2.wielded && sky2.vis && sky2.state === 'hand', JSON.stringify({ sky0: sky0.state, sky1, sky2: sky2.state }));
await inj({ grip: 1 }); await step(20);
await whirl(1); tf = await TF(); const aWhirl = tf.whirl && tf.wielded; await inj(); await step(3); const out2 = (await TF()).state; await step(200); await inj({}, { grip: 1 }); await step(240); tf = await TF();
check('Tempest Forge: A twirls it for a moment too, and the left grip summons a thrown hammer into the left hand', aWhirl && out2 === 'out' && tf.hand === 0 && tf.wielded && tf.inHandMesh, JSON.stringify({ aWhirl, out2, tf }));
await inj({}, { grip: 1, trigger: 1 }); await step(10); tf = await TF(); const lTwirl = tf.whirl && tf.hand === 0; await inj(); await step(3); const lOut = (await TF()).state === 'out'; await step(60); await inj({}, { grip: 1 }); await step(240); const lb = await TF();
check('Tempest Forge: the left trigger twirls it in the left hand, and a left-hand throw can be summoned back', lTwirl && lOut && lb.state === 'hand' && lb.hand === 0 && lb.wielded, JSON.stringify({ lTwirl, lOut, lb }));
await inj(); await step(5); await hold(1); await whirl(1); await step(175); tf = await TF(); check('Tempest Forge: an A twirl dies down after about 2 seconds (the hammer stays in your hand)', !tf.whirl && tf.wielded, JSON.stringify(tf));
// ---- the hammer's weight: its head trails your hand, a flick barely moves it, it spins up, thuds on the ground, and hits like it means it
const HF = () => ev(() => { const g = window.__SV.game, h = g.hero, V = g.rig.head.constructor, pv = h.pivotOff(1, new V()), a = h.headOff0(1, new V()).sub(pv).normalize(), b = h.headOff(1, new V()).sub(pv).normalize(); return { lag: Math.acos(Math.min(1, a.dot(b))) * 180 / Math.PI, dx: b.x - a.x, sp: h.hw[1].length(), tw: h.twirlW, thuds: h.thuds, hard: h.hardHits, state: h.basic.state, bsp: h.basic.v.length(), wielded: h.basic.wielded }; });
await ground(); await inj({ grip: 1, p: [0.3, 1.45, -0.3] }); await step(40); const rest0 = await HF();
let trail = 0, swingSp = 0; for (let k = 0; k < 12; k++) { await inj({ grip: 1, p: [0.3 - (k + 1) * 4 / 72, 1.45, -0.3] }); await step(1); const h = await HF(); trail = Math.max(trail, h.lag); swingSp = Math.max(swingSp, h.sp); }
let over = false; for (let k = 0; k < 14; k++) { await step(1); if ((await HF()).dx < -0.02) over = true; } await step(30); const settled = await HF();
check('Tempest Forge: the hammer head trails behind a swing, swings on a little past when you stop, then settles', rest0.lag < 3 && trail > 12 && trail < 50 && over && settled.lag < 3 && settled.sp < 0.2, JSON.stringify({ rest: +rest0.lag.toFixed(1), trail: +trail.toFixed(1), over, settled: +settled.lag.toFixed(1) }));
await inj({ grip: 1, p: [0.3, 1.45, -0.3] }); await step(30); let flick = 0; for (let k = 0; k < 2; k++) { await inj({ grip: 1, p: [0.3 - (k + 1) * 4 / 72, 1.45, -0.3] }); await step(1); flick = Math.max(flick, (await HF()).sp); } for (let k = 0; k < 6; k++) { await step(1); flick = Math.max(flick, (await HF()).sp); }
check('Tempest Forge: a flick of the wrist barely moves the heavy head (too slow to hit); a real swing gets it up to speed', flick < 2 && swingSp > 3.8, JSON.stringify({ flick: +flick.toFixed(2), swing: +swingSp.toFixed(2) }));
// the regular swing (the player's recording of 18 Dec): just swing it, nothing pressed but the grip, and a lightning trail follows the head
const TR = () => ev(() => { const h = window.__SV.game.hero, V = window.__SV.game.rig.head.constructor, t = h.swing, hp = h.headPos(1, new V()); return { n: t.count, vis: t.mesh.visible, made: t.made, gap: t.count ? +Math.hypot(t.pos[3] - hp.x, t.pos[4] - hp.y, t.pos[5] - hp.z).toFixed(2) : -1 }; });
await inj({ grip: 1, p: [0.3, 1.45, -0.3] }); await step(40); const tr0 = await TR(); let trMax = 0, trGap = 9;
for (let k = 0; k < 12; k++) { await inj({ grip: 1, p: [0.3 - (k + 1) * 6 / 72, 1.45, -0.3] }); await step(1); const q = await TR(); if (q.n > trMax) { trMax = q.n; trGap = q.gap; } } await step(40); const tr1 = await TR();
await inj(); await step(3); const tr2 = await TR(); await hold(1, { p: [0.3, 1.45, -0.3] }); await step(30);
check('Tempest Forge: swinging the hammer (only the grip held) leaves a lightning trail that follows the head; it runs out when the swing stops, and there is none while the hammer is still or out of your hand', !tr0.vis && tr0.n === 0 && trMax >= 5 && trGap < 0.05 && !tr1.vis && tr1.n === 0 && !tr2.vis, JSON.stringify({ tr0, trMax, trGap, tr1, tr2 }));
await inj({ grip: 1 }); await step(30); await inj({ grip: 1, trigger: 1 }); await step(4); const tw0 = (await HF()).tw; await step(70); const tw1 = (await HF()).tw; await inj({ grip: 1 }); await step(50); const tw2 = (await HF()).tw;
check('Tempest Forge: the twirl takes a moment to get up to speed, and winds down when you let go of the trigger', tw0 < 8 && tw1 > 21 && tw2 < 1, JSON.stringify({ tw0: +tw0.toFixed(1), tw1: +tw1.toFixed(1), tw2: +tw2.toFixed(1) }));
const qdn = [Math.sin(-1.1), 0, 0, Math.cos(-1.1)]; await inj({ grip: 1, p: [0.3, 2.0, -0.3], q: qdn }); await step(30); const thA = (await HF()).thuds; for (let k = 0; k < 16; k++) { await inj({ grip: 1, p: [0.3, 2.0 - (k + 1) * 5 / 72, -0.3], q: qdn }); await step(1); } const thB = (await HF()).thuds;
check('Tempest Forge: bringing the hammer head down on the ground lands with a thud', thB === thA + 1, JSON.stringify({ thA, thB }));
await inj({ grip: 1, p: [0.3, 1.45, -0.3] }); await step(30);
await ev(() => { const S = window.__SV, g = S.game; g.enemies.clear(); window._hb = g.enemies.spawn('thug', g.rig.head.clone().setY(0.6), 1, 0, { elite: false }); }); await step(45); // (a demon cannot be knocked about until it has risen out of its summoning circle)
const blow = await ev(() => { const g = window.__SV.game, h = g.hero, V = g.rig.head.constructor, e = window._hb; e.pos.copy(h.headPos(1, new V())).add(new V(-1.3, -0.2, 0)); e.vel.set(0, 0, 0); return { hp: e.hp, x: e.pos.x, hard: h.hardHits }; });
for (let k = 0; k < 12; k++) { await inj({ grip: 1, p: [0.3 - (k + 1) * 6.5 / 72, 1.45, -0.3] }); await step(1); } const blowSlow = await ev(() => window.__SV.game.slowScale); await step(25);
const blowAfter = await ev(() => { const e = window._hb, h = window.__SV.game.hero; return { hp: e.hp, x: e.pos.x, alive: e.alive, hard: h.hardHits }; });
check('Tempest Forge: a full swing into a demon hits hard (the world flinches for a moment) and sends it flying', blowAfter.hard === blow.hard + 1 && blowAfter.hp < blow.hp - 25 && (blowAfter.x < blow.x - 1.5 || !blowAfter.alive), JSON.stringify({ blow, blowAfter, blowSlow }));
await inj(); await step(10); await ev(() => window.__SV.game.enemies.clear()); await hold(1, { p: [0.3, 1.5, -0.3] }); await step(20); await inj({ grip: 1, trigger: 1, p: [0.3, 1.5, -0.3] }); await step(30); await inj({ p: [0.3, 1.5, -0.3] }); await step(2); const hv_out0 = await HF(); await step(150); const hv_landed = await HF();
await inj({ grip: 1, p: [0.3, 1.5, -0.3] }); await step(4); const hv_s1 = await HF(); await step(20); const hv_s2 = await HF(); await step(120); const hv_home = await HF();
check('Tempest Forge: a thrown hammer is slower through the air; summoned, it tears loose slowly and then comes fast', hv_out0.state === 'out' && hv_out0.bsp < 33 && hv_landed.state === 'rest' && hv_s1.state === 'back' && hv_s1.bsp < 10 && hv_s2.bsp > 35 && hv_home.state === 'hand' && hv_home.wielded, JSON.stringify({ out: +hv_out0.bsp.toFixed(1), hv_landed: hv_landed.state, hv_s1: +hv_s1.bsp.toFixed(1), hv_s2: +hv_s2.bsp.toFixed(1), hv_home: hv_home.state }));
await inj(); await step(10);
// flight: twirl, then punch
await sky(); await hold(1); await sky(); await punch(1); await step(10); tf = await TF(); check('Tempest Forge: a punch without twirling first does not start flight', !tf.flying, JSON.stringify(tf));
await inj({ grip: 1 }); await step(20); await sky(); let flew = false; for (let k = 0; k < 30; k++) { await inj({ grip: 1, p: k % 2 ? [0.3, 1.45, -0.78] : [0.3, 1.05, -0.5] }); await step(2); const q = await TF(); if (q.flying || q.whirl) flew = true; }
tf = await TF(); check('Tempest Forge: shaking or swinging the hammer does not twirl it, start flight or throw it', !flew && tf.wielded, JSON.stringify({ flew, tf }));
await inj({ grip: 1 }); await step(20); await sky(); await whirl(1); await punch(1); await inj({ grip: 1, p: [0.3, 1.45, -0.8] }); await step(100); s = await st(); tf = await TF();
check('Tempest Forge: twirl (A), then punch = flight the way you punch', tf.flying && s.speed > 12 && s.pos[2] > 45 && s.pos[1] > 160, JSON.stringify({ flying: tf.flying, speed: s.speed, pos: s.pos }));
check('0.27: Tempest Forge flies faster: 31 m/s with the arm right out (it was 25)', s.speed > 29 && s.speed < 33, JSON.stringify({ speed: s.speed }));
// the flight, as the player's recording of 18 Dec shows it: "charge it up just like the throw", then make the throw and do not let go: "you follow the hammer"
await inj({ grip: 1 }); await step(20); await sky(); await inj({ grip: 1, trigger: 1 }); await step(5); for (let k = 0; k < 8; k++) { await inj({ grip: 1, trigger: 1, p: [0.3, 1.45, -0.3 - k * 0.07] }); await step(1); } await inj({ grip: 1, trigger: 1, p: [0.3, 1.45, -0.8] }); await step(30); const early = (await TF()).flying;
await inj({ grip: 1 }); await step(20); await sky(); const shd0 = await ev(() => window.__SV.game.hero.shards.made);
await inj({ grip: 1, trigger: 1 }); await step(30); for (let k = 0; k < 8; k++) { await inj({ grip: 1, trigger: 1, p: [0.3, 1.45, -0.3 - k * 0.07] }); await step(1); } const shd1 = await ev(() => window.__SV.game.hero.shards.made); await inj({ grip: 1, trigger: 1, p: [0.3, 1.45, -0.8] }); await step(100); s = await st(); tf = await TF();
const lead = await ev(() => { const g = window.__SV.game, H = g.hero, V = g.rig.head.constructor, w = g.rig.hands[1], hp = H.headPos(1, new V()), ax = hp.sub(w.pos).normalize(); return { dot: +ax.dot(H.thrust).toFixed(2), made: H.shards.made, live: H.shards.live }; });
check('Tempest Forge: a click of the trigger and a throw motion does not take off: the hammer has to be spun up first, as for the throw', !early, 'flying: ' + early);
check('Tempest Forge: spin it up (hold the trigger), make the throw without letting go of the grip = flight', tf.flying && s.speed > 12 && s.pos[1] > 160, JSON.stringify({ flying: tf.flying, speed: s.speed, pos: s.pos }));
check('Tempest Forge: in flight the hammer leads (its head points the way you fly), a star of blue shards bursts round it at take-off and more flash past as you go', lead.dot > 0.85 && shd1 - shd0 >= 8 && lead.made > shd1 + 5, JSON.stringify({ lead, shd0, shd1 }));
await inj({ p: [0.3, 1.45, -0.8] }); await step(6); const drop = await HB(), fell = await TF(); await step(60); const sFall = await st();
check('Tempest Forge: letting go of the grip in flight ends it: the hammer leaves your hand and you fall', !fell.flying && !fell.wielded && drop.state === 'out' && sFall.vel[1] < -3, JSON.stringify({ flying: fell.flying, state: drop.state, vy: sFall.vel[1] }));
await sky(); await hold(1); await sky(); await inj({ grip: 1, trigger: 1 }); await step(30); for (let k = 0; k < 8; k++) { await inj({ grip: 1, trigger: 1, p: [0.3, 1.45, -0.3 - k * 0.07] }); await step(1); } await inj({ grip: 1, p: [0.3, 1.45, -0.8] }); await step(40);
await ev(() => { window.__SV.game.player.energy = 0.5; }); await step(10); const dry = await TF(); await ev(() => { const P = window.__SV.game.player; P.energy = P.maxEnergy; }); await sky(); await whirl(1); await punch(1); await inj({ grip: 1, p: [0.3, 1.45, -0.8] }); await step(40); tf = await TF();
check('Tempest Forge: running out of energy in flight drops you out of it', !dry.flying && dry.wielded && tf.flying, JSON.stringify({ dry: dry.flying, again: tf.flying }));
await inj({ grip: 1 }); await step(20); tf = await TF(); check('Tempest Forge: bringing the arm in lands you', !tf.flying && tf.wielded, JSON.stringify(tf));
await inj(); await step(5); await sky(); await hold(0); await sky(); await whirl(0); await punch(0); await inj({}, { grip: 1, p: [-0.3, 1.45, -0.8] }); await step(100); s = await st(); tf = await TF();
check('Tempest Forge: flight works from the left hand too (X, then punch)', tf.flying && s.speed > 12 && s.pos[1] > 160 && tf.hand === 0, JSON.stringify({ flying: tf.flying, speed: s.speed, pos: s.pos }));
await inj({}, { grip: 1 }); await step(20); await inj(); await step(5); await sky(); await hold(1); await sky(); let circ = false;
for (let k = 0; k < 110 && !circ; k++) { const a = k / 72 * Math.PI * 2 * 1.5; await inj({ grip: 1, p: [0.3 + Math.cos(a) * 0.22, 1.45 + Math.sin(a) * 0.22, -0.3] }); await step(1); if (k % 6 === 5) circ = (await TF()).whirl; }
check('Tempest Forge: you never have to twirl it by hand: swinging it round in a circle does nothing special', !circ && (await TF()).wielded, JSON.stringify(await TF()));
// hammer swing vs a bare-handed punch, same motion, against a held-still enemy
const thug = () => ev(() => { const S = window.__SV, g = S.game; g.enemies.clear(); S.spawn('thug', 0.25, -0.3, -1.25); const e = g.enemies.list[0]; e.stunFor(30); return e.hp; });
const swing = async (grip) => { if (grip) await hold(1, { p: [0.25, 1.3, -0.1] }); await inj({ grip, p: [0.25, 1.3, -0.1] }); await step(30); for (let k = 1; k <= 8; k++) { await inj({ grip, p: [0.25, 1.3, -0.1 - k * 0.09] }); await step(1); } await inj({ grip, p: [0.25, 1.3, -0.82] }); await step(4); return ev(() => { const e = window.__SV.game.enemies.list[0]; return e ? e.hp : 0; }); };
await inj(); await step(200); await ground(); await inj(); await step(10); let th0 = await thug(); const fist = th0 - await swing(0); th0 = await thug(); const ham = th0 - await swing(1);
check('Tempest Forge: a hammer swing hits much harder than a bare fist', fist > 0 && ham > fist * 1.3, JSON.stringify({ fist: +fist.toFixed(1), hammer: +ham.toFixed(1) }));
// ram: fly hammer-first through enemies
await inj(); await step(3); await ground(); await inj(); await step(5);
const tgHp = () => ev(() => window._tg.reduce((a, e) => a + (e.alive ? e.hp : 0), 0));
await ev(() => { const S = window.__SV, g = S.game; S.spawn('thug', 0.4, -0.3, -9); S.spawn('thug', -0.4, -0.3, -14); for (const e of g.enemies.list) e.stunFor(30); window._tg = g.enemies.list.slice(); });
const rh0 = await tgHp(); await hold(1); await whirl(1); await punch(1, 1.38); await inj({ grip: 1, p: [0.25, 1.38, -0.8] }); await step(100);
tf = await TF(); const rh1 = await tgHp();
check('Tempest Forge: flying hammer-first into enemies rams them', tf.rams >= 1 && rh1 < rh0 - 20, JSON.stringify({ rams: tf.rams, rh0, rh1: +rh1.toFixed(1) }));
// Lightning Slam: whirl (A) and raise the hammer all the way up with a full meter -> shoot up, target ring, swing down, crater
const UP = [Math.sin(Math.PI / 4), 0, 0, Math.cos(Math.PI / 4)], raised = { grip: 1, p: [0.2, 1.85, -0.1], q: UP };
await inj(); await step(3); await ground(); await inj(); await step(5); await hold(1); // (call the hammer home before anyone stands in its way)
await ev(() => { const S = window.__SV, g = S.game; S.spawn('thug', 1, -0.3, -7); S.spawn('thug', -1.5, -0.3, -8); S.spawn('thug', 0, -0.3, -9); for (const e of g.enemies.list) e.stunFor(30); window._tg = g.enemies.list.slice(); g.player.ult = 0; });
await whirl(1); await inj(raised); await step(40); tf = await TF(); check('Tempest Forge: raising the whirling hammer does nothing until the ultimate meter is full', !tf.slam && tf.formT === 0, JSON.stringify(tf));
await inj({ grip: 1 }); await step(200); await ev(() => { window.__SV.game.player.ult = 100; }); await inj(raised); await step(60); tf = await TF();
check('Tempest Forge: raising the hammer without whirling it first does nothing', !tf.slam && tf.ult === 100, JSON.stringify(tf));
await inj({ grip: 1 }); await step(5); const y0 = (await st()).pos[1]; const sh0 = await tgHp();
await whirl(1); await inj(raised); await step(15); const ultUsed = await ev(() => window.__SV.game.player.ult);
let maxY = y0, ring = false, top = false; for (let k = 0; k < 24; k++) { await step(5); const q = await ev(() => { const g = window.__SV.game, H = g.hero; return { y: g.rig.head.y, ring: !!(H.tgt && H.tgt.grp.parent), slam: !!H.slam, top: !!(H.slam && H.slam.top) }; }); maxY = Math.max(maxY, q.y); if (q.ring) ring = true; if (q.top) { top = true; break; } }
for (let k = 0; k < 8; k++) { await inj({ grip: 1, p: [0.2, 1.85 - k * 0.09, -0.25] }); await step(1); } const dived = await ev(() => !!(window.__SV.game.hero.slam && window.__SV.game.hero.slam.down)); await inj({ grip: 1 }); await step(200);
const sl = await ev(() => { const g = window.__SV.game, H = g.hero; return { slam: !!H.slam, crack: H.crackT > 0, hp: +window._tg.reduce((a, e) => a + (e.alive ? e.hp : 0), 0).toFixed(1) }; });
check('Tempest Forge: Lightning Slam (A, then raise the hammer): you shoot up, a ring marks the landing, you hang at the top', ultUsed < 1 && maxY > y0 + 3 && ring && top, JSON.stringify({ ultUsed, y0, maxY: +maxY.toFixed(2), ring, top }));
check('Tempest Forge: ...and swinging the hammer down crashes you onto it and damages everything around', dived && !sl.slam && sl.crack && sl.hp < sh0 - 150, JSON.stringify({ dived, sl, sh0 }));
// Transformation: both grips and both triggers, hands together, with a full meter -> storm form: 2.5x damage, sky bolts, a second hammer
await inj(); await step(5); await ground(); await inj(); await step(5); const base = await ev(() => window.__SV.game.hero.dmgMul());
await ev(() => { const S = window.__SV, g = S.game; S.spawn('thug', 3, -0.3, -10); for (const e of g.enemies.list) e.stunFor(30); window._tg = g.enemies.list.slice(); g.player.ult = 100; }); const fh0 = await tgHp();
await inj({ grip: 1, trigger: 1 }, { grip: 1, trigger: 1 }); await step(40); tf = await TF(); check('Tempest Forge: all four inputs with your hands apart do not transform', tf.formT === 0 && tf.ult === 100, JSON.stringify(tf));
await inj(); await step(5); await inj({ grip: 1, trigger: 1, p: [0.07, 1.2, -0.3] }, { grip: 1, trigger: 1, p: [-0.07, 1.2, -0.3] }); await step(36); tf = await TF(); const two = await ev(() => { const H = window.__SV.game.hero; return H.held.visible && H.held2.visible; });
await inj({ grip: 1 }, { grip: 1 }); const boosted = await ev(() => window.__SV.game.hero.dmgMul()); await step(150); const fh1 = await tgHp(); const kept = (await TF()).state;
await ev(() => { window.__SV.game.hero.formT = 0.05; }); await step(6); const fEnd = await ev(() => ({ formT: window.__SV.game.hero.formT, dmg: window.__SV.game.hero.dmgMul() }));
check('Tempest Forge: both grips + both triggers with hands together transform (storm form): a hammer in each hand, over 2.5x damage, lightning from the sky, and it wears off', tf.formT > 15 && tf.ult === 0 && two && kept === 'hand' && boosted > base * 2.4 && fh1 < fh0 && fEnd.formT === 0 && fEnd.dmg < base * 1.2, JSON.stringify({ tf, two, kept, base: +base.toFixed(2), boosted: +boosted.toFixed(2), fh0, fh1: +fh1.toFixed(1), fEnd }));
await inj(); await step(3);
// ---- Bastion: A throws the shield (Ricochet Throw), it comes back to the arm (his new controls: brawlers.mjs)
await ev(() => window.__SV.start('bastion', 'patrol')); await inj(); await step(3); await ev(() => { window.__SV.game.player.teleport(0, 170, 30, Math.PI); });
await inj({ a: true }); await step(2); await inj(); await step(4); const aDoes = await ev(() => !window.__SV.game.hero.basic.inHand); // (0.24: A no longer throws; the throw is the arm motion)
for (const z of [-0.3, -0.25, -0.2, -0.15, -0.1, -0.08]) { await inj({ grip: 1, p: [0.3, 1.3, z] }); await step(1); } for (const z of [-0.2, -0.35, -0.5, -0.65, -0.8]) { await inj({ grip: 1, p: [0.3, 1.3, z] }); await step(1); } await inj({ p: [0.3, 1.3, -0.8] }); await step(3); const sOut = await ev(() => !window.__SV.game.hero.basic.inHand && !window.__SV.game.hero.shieldMesh.visible); await step(300); const sBack = await ev(() => window.__SV.game.hero.basic.inHand && window.__SV.game.hero.shieldMesh.visible);
check('Bastion: the A button does not throw the shield any more; grip, pull back, swing forward and let go throws it, and it returns to the arm', !aDoes && sOut && sBack, JSON.stringify({ aDoes, sOut, sBack }));
// ---- Threadrunner (the Webrunner kit): grip = Web Shot (marks), trigger = Web Swing, grip on a line = pull / zip, both grips = Web Slam
const W = await ev(() => { try {
  const S = window.__SV, g = S.game, out = {}; S.start('threadrunner', 'patrol'); g.missions.stop(); S.step(5); g.player.teleport(-259, 0.2, -288, 0); S.step(30); g.enemies.clear();
  const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
  const I = (r = {}, l = {}) => { g.input.inject = { head, left: Object.assign({ p: [-0.3, 1.2, -0.3], q: [0, 0, 0, 1] }, l), right: Object.assign({ p: [0.3, 1.3, -0.35], q: [0, 0, 0, 1] }, r) }; };
  I(); S.step(2); const h = g.rig.head, H = g.hero; const e = g.enemies.spawn('thug', h.clone().set(h.x + 0.3, h.y - 0.3, h.z - 9), 1, 0, { elite: false }); e.ai = () => {}; e.maxHp = e.hp = 5000; S.step(45);
  const aimQ = (i, t = e) => { const w = g.rig.hands[i]; const d = t.pos.clone().sub(w.pos).normalize(); const q = new w.quat.constructor().setFromUnitVectors(new t.pos.constructor(0, 0, -1), d); return [q.x, q.y, q.z, q.w]; };
  const R = (x) => Object.assign({ p: [0.3, 1.3, -0.35], q: aimQ(1) }, x), L = (x) => Object.assign({ p: [-0.3, 1.3, -0.35], q: aimQ(0) }, x);
  const away = [0, Math.sin(0.45), 0, Math.cos(0.45)]; // (the left hand points 50 degrees off to the left)
  I(R({}), { q: away }); S.step(3); out.cross = { vis: !!(H.ui && H.ui[0].visible && H.ui[1].visible), onEnemy: H.aim[1].enemy === e, red: H.ui[1].material.color.getHex() === 0xff5a6e, leftFree: H.aim[0].enemy !== e && H.ui[0].material.color.getHex() === 0xffffff };
  const en0 = g.player.energy; I(R({ grip: 1 })); S.step(60); const en1 = g.player.energy; I(R({})); S.step(15); out.shot = { shots: H.shots, marks: H.marks.get(e) ? H.marks.get(e).n : 0, wrap: !!(H.marks.get(e) && H.marks.get(e).wrap.parent), charge: Math.round(H.charge), line: H.lines[1].on, hurt: e.hp < 5000, energy: en1 < en0 };
  I(R({ trigger: 1 })); S.step(30); out.tether = { on: H.lines[1].on && H.lines[1].attached, enemy: H.lines[1].enemy === e, zip: !!H.zip }; const shots1 = H.shots, hp0 = e.hp, d0 = g.player.c.distanceTo(e.pos);
  I(R({ trigger: 1, grip: 1 })); S.step(2); const started = !!H.zip; S.step(60); out.zip = { started, zips: H.zips, detonated: H.detonated, dmg: Math.round(hp0 - e.hp), noShots: H.shots === shots1, closer: +(d0 - g.player.c.distanceTo(e.pos)).toFixed(1), marksLeft: H.marks.has(e), charge: H.charge };
  I(R({})); S.step(20);
  g.player.teleport(-259, 0.2, -288, 0); S.step(20); const up = [Math.sin(0.5), 0, 0, Math.cos(0.5)];
  I({ p: [0.3, 1.3, -0.35], q: up, trigger: 1 }); S.step(40); const Ln = H.lines[1]; const len0 = Ln.len; out.swing = { line: Ln.on && Ln.attached && !Ln.enemy, shots: H.shots === shots1 };
  I({ p: [0.3, 1.3, -0.35], q: up, trigger: 1, grip: 1 }); S.step(30); out.swing.reeled = +(len0 - Ln.len).toFixed(1); out.swing.swinging = H.swinging; out.swing.noShots = H.shots === shots1; I(); S.step(3); out.swing.letGo = !H.lines[1].on; S.step(30);
  g.player.teleport(-259, 0.2, -288, 0); g.player.vel.set(0, 0, 0); S.step(40); e.pos.set(g.rig.head.x + 0.3, e.pos.y, g.rig.head.z - 8); e.hp = 5000; S.step(5);
  g.player.ult = 0; I(R({ grip: 1 }), L({ grip: 1 })); S.step(3); out.needsMeter = !H.wslam; I(R({}), L({})); S.step(5);
  g.player.ult = 100; I(R({ grip: 1 }), L({})); S.step(2); const one = !!H.wslam; I(R({ grip: 1 }), L({ grip: 1 })); S.step(3); out.slam = { oneGrip: one, on: !!H.wslam, max: H.wslam && H.wslam.max, ult: g.player.ult }; const y0 = e.pos.y;
  I(R({}), L({})); S.step(3); out.slam.locked = !!H.wslam; const n0 = H.slams;
  for (let rep = 0; rep < 5; rep++) {
    for (let k = 0; k < 20; k++) { I({ p: [0.3, 1.3 + k * 0.03, -0.35] }, { p: [-0.3, 1.3 + k * 0.03, -0.35] }); S.step(1); } S.step(25); if (rep === 0) out.slam.lifted = +(e.pos.y - y0).toFixed(2);
    for (let k = 0; k < 6; k++) { I({ p: [0.3, 1.9 - k * 0.12, -0.35] }, { p: [-0.3, 1.9 - k * 0.12, -0.35] }); S.step(1); } S.step(8); if (rep === 0) out.slam.first = H.slams - n0;
  }
  out.slam.slams = H.slams - n0; out.slam.ended = !H.wslam; out.slam.dmg = Math.round(5000 - e.hp);
  g.enemies.clear(); const b = g.enemies.spawn('brute', g.rig.head.clone().set(g.rig.head.x, g.rig.head.y - 0.3, g.rig.head.z - 8), 1, 0, { elite: false }); b.ai = () => {}; S.step(30);
  g.player.ult = 100; I({ q: aimQ(1, b), grip: 1 }, { grip: 1 }); S.step(3); out.bossMax = H.wslam ? H.wslam.max : null; H.endSlam(); g.enemies.clear(); I(); S.step(3);
  return out; } catch (err) { return { err: String(err.stack).slice(0, 600) }; }
});
if (W.err) check('Threadrunner: the Webrunner kit runs', false, W.err); else {
  check('Threadrunner: each hand has its own crosshair; it turns red on an enemy', W.cross.vis && W.cross.onEnemy && W.cross.red && W.cross.leftFree, JSON.stringify(W.cross));
  check('Threadrunner: Web Shot: holding the grip fires webs at the crosshair; hits hurt, wrap the enemy in up to 3 web marks and fill the Combo charge', W.shot.shots >= 3 && W.shot.marks === 3 && W.shot.wrap && W.shot.charge > 20 && !W.shot.line && W.shot.hurt, JSON.stringify(W.shot));
  check('Threadrunner: Web Swing: the trigger on an enemy sticks a web line to it (and does not zip by itself)', W.tether.on && W.tether.enemy && !W.tether.zip, JSON.stringify(W.tether));
  check('Threadrunner: gripping that line zips you into the enemy: a kick, and its web marks go off (no web shots while a line is out)', W.zip.started && W.zip.zips === 1 && W.zip.detonated === 3 && W.zip.dmg > 100 && W.zip.noShots && W.zip.closer > 2 && !W.zip.marksLeft && W.zip.charge === 0, JSON.stringify(W.zip));
  check('Threadrunner: the trigger on a building is a web line to swing on; gripping it reels you in; letting go of the trigger lets go', W.swing.line && W.swing.reeled > 1 && W.swing.swinging && W.swing.noShots && W.swing.letGo, JSON.stringify(W.swing));
  check('Threadrunner: Web Slam needs a full meter and the grip on both controllers (one is just a Web Shot)', W.needsMeter && !W.slam.oneGrip && W.slam.on && W.slam.max === 5 && W.slam.ult === 0, JSON.stringify({ needsMeter: W.needsMeter, slam: W.slam }));
  check('Threadrunner: Web Slam locks you in: arms up lifts the enemy, arms down slams it, five times, then it ends', W.slam.locked && W.slam.lifted > 2.5 && W.slam.first === 1 && W.slam.slams === 5 && W.slam.ended && W.slam.dmg > 300, JSON.stringify(W.slam));
  check('Threadrunner: a boss can be slammed three times', W.bossMax === 3, String(W.bossMax));
}
// ---- Titan victory drops epic loot (heroes unlock only by finding their spirits)
await ev(() => window.__SV.start('aetherion', 'titan')); await step(3); const before = await ev(() => JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')));
await ev(() => window.__SV.game.missions.complete(true)); const after = await ev(() => JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')));
check('Titan complete(): epic loot added', after.items.length === before.items.length + 1 && after.items[after.items.length - 1].rarity >= 2, JSON.stringify({ item: after.items[after.items.length - 1] }));
const errs = t.errors.map((e) => e.split('\n')[0]).concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall/.test(l))); check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 5)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
