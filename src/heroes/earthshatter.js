// EARTHSHATTER - the living quake: an original giant of rock and magma. Moves with Gorilla Tag hands, huge pushes and the leap kit
// (crouch for real + both grips, let go: giant leap). His powers come from his fists, with the controls from the player's master list:
//   Trigger while you punch                              Seismic Punch: the punch sends a shockwave cone ahead of your fist
//   Grip + trigger, slam that hand into the ground       Ground Pound: a shockwave ring where the hand lands
//   Both grips + both triggers, raise both hands, then slam both fists down        Earthquake Charge (stronger the longer you charged)
//   ...charge until the big crosshair turns red (full ultimate meter), bring both fists together and slam down   Worldbreaker
// Passive Unstoppable Rage (PASSIVES.fury): damage you deal and damage you take build rage, up to +50% strength.
// 0.20 (the player's master update; he is GAMMA BREAKER on screen now, the same rock giant):
//   Both triggers (no grips), clap your hands together       Gamma Clap: a pressure wave in a cone ahead, harder the closer they are.
//                                                            With the rage meter full the clap is far stronger and spends the rage
//   The armed all-four slam is now Gamma Overload: the Worldbreaker slam opens it, then for 14 s he is bigger, glows gamma green,
//   takes less damage and hits harder, and harder still the longer he keeps fighting.
import * as THREE from 'three';
import { KitHero } from './kithero.js';
import { el } from './abilities.js';
import { strike, glowMat } from './powers.js';
import { ChargeReticle, FourCharge, handMotion, inCone, groundAt, groundShock, groundCrack, crackTick, clearCracks } from './moves.js';

const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3();
const C = {
  punchSpeed: 2.6, punchFwd: 1.6, punchCd: 0.6, punchDmg: 42, punchRange: 6, punchCone: 32, // Seismic Punch
  poundSpeed: 1.5, poundCd: 2.2, poundCost: 12, poundDmg: 70, poundR: 6, // Ground Pound
  charge: 1.0, slamSpeed: 2.0, raised: -0.08, quakeDmg: 60, quakeDmgK: 90, quakeR: 9, quakeRK: 4, quakeCd: 6, quakeCost: 28, // Earthquake Charge
  together: 0.3, worldDmg: 240, worldR: 22, // Worldbreaker (now the opening slam of Gamma Overload, at overSlam of this damage)
  clapApart: 0.42, clapDist: 0.2, clapSpeed: 1.4, clapCd: 3.5, clapCost: 18, clapDmg: 95, clapRange: 17, clapCone: 36, clapRage: 1.6, // Gamma Clap
  overload: 14, overSlam: 0.6, overDmg: 0.3, overRamp: 0.05, overMax: 0.9, overArmor: 0.2, // Gamma Overload
};
const AURA = new THREE.IcosahedronGeometry(0.1, 1);
const GAMMA = 0x5dff6a, RAD = Math.PI / 180, YUP = new THREE.Vector3(0, 1, 0);

export class Earthshatter extends KitHero {
  constructor(g, id) {
    super(g, id); this.punchCd = [0, 0]; this.poundCd = 0; this.quakeCd = 0; this.four = new FourCharge(this, C.charge); this.raised = false; this.reticle = null;
    this.wasTouch = [false, false]; this.m = {}; this.noLeapT = 0; this.punches = 0; this.pounds = 0; this.quakes = 0; this.worldbreakers = 0; this.waves = [];
    this.auras = [0, 1].map((i) => { const m = new THREE.Mesh(AURA, glowMat(GAMMA, 0.22)); m.position.set(0, -0.05, 0); m.visible = false; m.renderOrder = 18; this.hands[i].mesh.add(m); return m; }); // Gamma Overload: a green glow round each fist
    this.clapCd = 0; this.clapArmed = false; this.closing = false; this.claps = 0; this.lastClap = null; this.overloadT = 0; this.overFight = 0; this.overloads = 0;
  }
  get customUlt() { return true; } // Worldbreaker is the all-four gesture (tick), not hold-Y
  get ultHint() { return 'all 4, fists together, slam'; }
  /** 0.27: he is a size bigger than every other hero (hands, arms, the body other players see, and the spheres enemy shots are tested
   *  against), and bigger again while Gamma Overload runs. He is back to his usual size the moment it ends.
   *  0.27.3: three times the size of every other hero (it was 1.2), and four times in Overload (the same step up as before: a third bigger). This one
   *  number drives everything: the player's own tracked body (game.js sizeTick), his hands and arms, his hit spheres and what others see. */
  bodySize() { return this.overloadT > 0 ? 4 : 3; }
  enter() { super.enter(); if (!this.reticle) this.reticle = new ChargeReticle(this.g, this.pal.glow); }
  exit() { super.exit(); if (this.reticle) { this.reticle.dispose(); this.reticle = null; } }
  /** The rage meter (always on his display), with the seconds of Gamma Overload left in front of it while that runs. */
  hudMeter() { const r = this.pstate.rage || 0, o = this.overloadT > 0 ? `OVERLOAD ${Math.ceil(this.overloadT)}s  ` : ''; return { label: o + (r > 95 ? 'MAX RAGE' : `Rage ${Math.round(r)}%`), frac: r / 100, hex: this.overloadT > 0 ? GAMMA : 0x58f02a }; }
  /** 0.27: a flier he hits is knocked out of the air: thrown downward and unable to fly for t seconds (a stunned flier falls). */
  ground(e, t) { if (!e.alive || e.kind !== 'drone') return; e.vel.y = Math.min(e.vel.y, -14); e.stunFor(t); this.groundings = (this.groundings || 0) + 1; }
  get over() { return this.overloadT > 0; }
  /** Bit 32: Gamma Overload is running (other players see him bigger). */
  propBits() { return this.over ? 32 : 0; }
  get fxHex() { return this.over ? GAMMA : this.pal.glow; }
  hudRows() {
    const pc = Math.max(this.punchCd[0], this.punchCd[1]);
    return [
      { key: 'Trig+punch', label: 'Crushing Fists', frac: 1 - Math.max(0, pc) / C.punchCd, cost: 0 },
      { key: '2 trig+clap', label: (this.pstate.rage || 0) >= 99.5 ? 'GAMMA CLAP (RAGE)' : 'Gamma Clap', frac: 1 - Math.max(0, this.clapCd) / C.clapCd, cost: C.clapCost },
      { key: 'All 4', label: this.four.armed ? 'GAMMA OVERLOAD!' : 'Pound / Quake', frac: Math.min(this.quakeCd > 0 ? 1 - this.quakeCd / C.quakeCd : 1, 1 - Math.max(0, this.poundCd) / C.poundCd), cost: C.quakeCost },
    ];
  }
  handPose(i) { const h = this.g.input.hands[i]; return h.triggerHeld || h.gripHeld ? 'fist' : super.handPose(i); }
  meleeMul(i) { return (this.def.basic.melee || 2) * (this.g.input.hands[i].triggerHeld ? 1.35 : 1) * (this.pimpl && this.pimpl.melee ? this.pimpl.melee(this, this.pstate) : 1); }
  tick(dt) {
    super.tick(dt); const g = this.g, P = g.player; this.poundCd -= dt; this.quakeCd -= dt; this.clapCd -= dt; crackTick(dt); this.overloadTick(dt);
    { const s = this.bodySize(); for (const gl of this.gloves) gl.scale.setScalar(s); if (this.arms) this.arms.scale = s; }
    this.four.update(dt, false); const all4 = this.four.held; // (no warning: the same charge also powers the Earthquake)
    if (all4) { this.quakeGesture(); this.clapArmed = false; this.closing = false; } else { this.raised = false; this.clapGesture(); }
    for (let i = 0; i < 2; i++) { this.punchCd[i] -= dt; if (!all4) { this.seismic(i); this.pound(i); } this.wasTouch[i] = !!(P.contacts[i] && P.contacts[i].touch); }
    if (this.reticle) this.reticle.update(all4, this.four.k, P.ult >= 100, this.four.armed);
    for (let k = this.waves.length - 1; k >= 0; k--) { const w = this.waves[k]; w.t -= dt; if (w.t <= 0) { g.fx.ring(w.c, w.n || YUP, w.hex, w.r, w.n ? 0.35 : 0.6); if (!w.n) g.sfx.play('stomp', w.c, 0.7, 0.6); this.waves.splice(k, 1); } }
    const r = this.pstate.rage || 0; // magma sparks off your fists as rage builds
    if (r > 30 && Math.random() < r / 300) for (let i = 0; i < 2; i++) { const w = g.rig.hands[i]; if (w.present) g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (Math.random() - 0.5) * 1.5, Math.random() * 2, (Math.random() - 0.5) * 1.5, this.over ? GAMMA : 0x6dff3c, 0.06, 0.4, -2, 1); }
  }
  /** Gamma Overload running: the damage bonus climbs while he keeps fighting (a hit dealt or taken in the last 2 s counts as fighting). */
  overloadTick(dt) {
    for (const a of this.auras) { a.visible = this.overloadT > 0; if (a.visible) a.scale.setScalar(1 + 0.12 * Math.sin(this.g.time * 9)); }
    if (this.overloadT <= 0) return; const g = this.g; this.overloadT -= dt; if (g.time - (this.pstate.t || -9) < 2) this.overFight += dt;
    const b = this.buffs.find((x) => x.overload); if (b) b.dmg = Math.min(C.overMax, C.overDmg + C.overRamp * this.overFight);
    if (this.overloadT <= 0) { this.overloadT = 0; g.hud && g.hud.toast('Overload fades', GAMMA, 1); g.sfx.play('deny', null, 0.25, 0.6); }
  }
  /** How much harder he hits from Gamma Overload right now (0 when it is not running). */
  overBonus() { const b = this.buffs.find((x) => x.overload); return b ? b.dmg : 0; }
  /** Gamma Clap: both triggers held (no grips), hands apart, then brought together fast. */
  clapGesture() {
    const g = this.g, P = g.player, inp = g.input, L = g.rig.hands[0], R = g.rig.hands[1]; this.closing = false;
    if (!L.present || !R.present || P.dead || !inp.hands[0].triggerHeld || !inp.hands[1].triggerHeld || inp.hands[0].gripHeld || inp.hands[1].gripHeld) { this.clapArmed = false; return; }
    const sz = g.rig.size || 1, d = L.pos.distanceTo(R.pos) / sz, close = _a.copy(R.rel).sub(L.rel).dot(_c.copy(L.pos).sub(R.pos).normalize()) / sz; // (close: how fast the hands are coming together)
    if (d > C.clapApart) this.clapArmed = true;
    this.closing = this.clapArmed && close > 0.8 && d < 0.6; // (a clap in the making: the punch check stands down)
    if (this.clapArmed && d < C.clapDist && close > C.clapSpeed && this.clapCd <= 0 && P.energy >= C.clapCost) this.gammaClap();
  }
  /** The clap: a pressure wave in a cone ahead of you. The closer an enemy is, the harder it is hit and thrown. A full rage meter makes it far stronger and is spent. */
  gammaClap() {
    const g = this.g, P = g.player, L = g.rig.hands[0], R = g.rig.hands[1]; this.clapCd = C.clapCd; this.clapArmed = false; this.closing = true; P.energy -= C.clapCost; // (closing stays up for this frame so the clap is not also read as a punch)
    const full = (this.pstate.rage || 0) >= 99.5, mul = full ? C.clapRage : 1, range = C.clapRange + (full ? 4 : 0), hex = this.fxHex, E = el('force');
    const o = _o.copy(L.pos).add(R.pos).multiplyScalar(0.5), dir = _d.copy(g.rig.headDir); dir.y *= 0.5; dir.normalize(); const pw = C.clapDmg * mul * this.pow({ slot: 3 }); let n = 0, best = 0;
    inCone(g, o, dir, range, C.clapCone, (e, d) => { const f = 1 - 0.6 * Math.min(1, d / range), dealt = strike(this, e, pw * f, e.pos, E, { knock: _a.copy(dir).multiplyScalar((18 - 9 * Math.min(1, d / range)) * (this.over ? 1.4 : 1)).setY(5) }); if (e.alive) e.stunFor(full ? 1.2 : 0.5); this.ground(e, 3.5); n++; best = Math.max(best, dealt); });
    if (full) this.pstate.rage = 30; // (spent after the wave has hit, so the wave itself carries the full-rage strength)
    for (const q of [0.5, 1.8, 3.6, 6, 9, 12.5, 16, 20]) if (q < range) this.waves.push({ c: o.clone().addScaledVector(dir, q), n: dir.clone(), r: 0.7 + q * Math.tan(C.clapCone * RAD) * 0.85, t: q / 45, hex: q > 5 ? 0xffffff : hex });
    g.fx.flash(o, hex, full ? 3 : 1.8, 0.14); g.fx.burst(o, 0xffffff, 18, 9, 0.07, 0.3); g.sfx.play('stomp', o, 1, 1.9); g.sfx.play('whoosh', o, 0.9, 0.6);
    P.shake = Math.max(P.shake, full ? 0.9 : 0.5); g.input.pulse(0, 1, 140); g.input.pulse(1, 1, 140); if (full) g.hud && g.hud.toast('RAGE CLAP', 0x58f02a, 1);
    this.claps++; this.lastClap = { n, best: +best.toFixed(1), full, range };
  }
  /** Seismic Punch: punch with the trigger held and a shockwave cone rolls ahead of your fist. */
  seismic(i) {
    const g = this.g, w = g.rig.hands[i], h = g.input.hands[i]; if (!w.present || !h.triggerHeld || this.punchCd[i] > 0 || !g.player.handFree(i) || this.closing) return;
    const m = handMotion(g, i, this.m); if (m.sp < C.punchSpeed || m.fwd < C.punchFwd) return; // a punch: fast, and forward
    this.punchCd[i] = C.punchCd; const dir = _d.copy(w.rel).normalize(); dir.y *= 0.5; dir.normalize(); const o = _o.copy(w.pos), hex = this.fxHex, E = el('earth'), kn = this.over ? 19 : 13;
    inCone(g, o, dir, C.punchRange, C.punchCone, (e, d) => { const f = 1 - 0.45 * Math.min(1, d / C.punchRange); strike(this, e, C.punchDmg * f * this.pow({ slot: 1 }), e.pos, E, { knock: _a.copy(dir).multiplyScalar(kn).setY(4) }); if (e.alive) e.stunFor(0.6); this.ground(e, 2); });
    for (const k of [0.8, 2.2, 3.8]) g.fx.ring(_c.copy(o).addScaledVector(dir, k), dir, k > 3 ? 0xffffff : hex, 0.5 + k * 0.35, 0.3);
    g.fx.burst(_c.copy(o).addScaledVector(dir, 1.2), 0xa89c8c, 16, 8, 0.1, 0.45); g.fx.flash(o, hex, 1.2, 0.1);
    g.sfx.play('stomp', o, 0.9, 1.1); g.input.pulse(i, 1, 90); g.player.shake = Math.max(g.player.shake, 0.35); this.punches++;
  }
  /** Ground Pound: grip + trigger and slam that hand down onto the ground: a shockwave ring where it lands. */
  pound(i) {
    const g = this.g, P = g.player, h = g.input.hands[i], c = P.contacts[i]; if (!h.gripHeld || !h.triggerHeld || this.poundCd > 0 || !c) return;
    if (!c.touch || this.wasTouch[i] || c.n.y < 0.55) return; // the moment the hand lands on the ground...
    const w = g.rig.hands[i]; if (-w.rel.y < C.poundSpeed || P.energy < C.poundCost) return; // ...coming down hard
    this.poundCd = C.poundCd; P.energy -= C.poundCost; const at = groundAt(g, P.lastHand[i], _o);
    const big = this.over ? 1.45 : 1; // (in Gamma Overload a pound reaches further, throws harder and a second wave rolls out after it)
    groundShock(this, at, C.poundR * big, C.poundDmg * this.pow({ slot: 2 }), { el: el('earth'), up: 9, out: 6 * big, stun: 0.5, chunks: 4, hex: this.fxHex }); groundCrack(g, at, 1.7 * big);
    if (this.over) this.waves.push({ c: at.clone(), r: C.poundR * 2, t: 0.18, hex: GAMMA });
    P.shake = Math.max(P.shake, 0.6); g.input.pulse(i, 1, 140); this.pounds++;
  }
  /** All four held: raise both hands, then slam both fists down = Earthquake; armed (red) with your fists together = Worldbreaker. */
  quakeGesture() {
    const g = this.g, P = g.player, rig = g.rig, L = rig.hands[0], R = rig.hands[1]; if (!L.present || !R.present) return;
    if (L.pos.y > rig.head.y + C.raised && R.pos.y > rig.head.y + C.raised) this.raised = true;
    if (!(-L.rel.y > C.slamSpeed && -R.rel.y > C.slamSpeed)) return; // both fists coming down hard
    if (this.four.armed && L.pos.distanceTo(R.pos) / (g.rig.size || 1) < C.together) { this.worldbreaker(); return; }
    if (this.raised && this.quakeCd <= 0 && P.energy >= C.quakeCost) this.earthquake(this.four.k);
  }
  earthquake(k) {
    const g = this.g, P = g.player; this.quakeCd = C.quakeCd; P.energy -= C.quakeCost; this.raised = false; this.four.k = 0; this.noLeapT = g.time + 0.8;
    const c = groundAt(g, P.c, _o), r = C.quakeR + C.quakeRK * k;
    groundShock(this, c, r, (C.quakeDmg + C.quakeDmgK * k) * this.pow({ slot: 3 }), { el: el('earth'), up: 8 + 4 * k, out: 9, stun: 0.8, chunks: 8, vol: 1.2, pitch: 0.7 });
    groundCrack(g, c, r * 0.4); this.waves.push({ c: c.clone(), r: r * 1.3, t: 0.25, hex: this.pal.glow });
    P.shake = Math.max(P.shake, 1); g.input.pulse(0, 1, 200); g.input.pulse(1, 1, 200); g.hud && g.hud.toast('EARTHQUAKE', 0x9dff5a, 1); this.quakes++;
  }
  /** (Tools and tests call this directly; in play Worldbreaker is the armed all-four gesture.) */
  ultimate() { this.worldbreaker(); }
  worldbreaker() {
    const g = this.g, P = g.player; P.ult = 0; this.four.reset(); this.raised = false; this.noLeapT = g.time + 1; P.invuln = Math.max(P.invuln, 1);
    const c = groundAt(g, P.c, _o), R = C.worldR;
    groundShock(this, c, R, C.worldDmg * C.overSlam * this.pow(this.ult), { el: el('earth'), up: 14, out: 16, stun: 1.5, chunks: 14, vol: 1.5, pitch: 0.55, hex: GAMMA });
    // ...and the slam opens Gamma Overload: bigger hands and arms (the game's 'big' buff), gamma green, less damage taken, more dealt (climbing: overloadTick)
    this.overloadT = C.overload; this.overFight = 0; this.buffs = this.buffs.filter((b) => !b.overload); this.addBuff({ overload: true, big: true, dur: this.overloadT, dmg: C.overDmg, armor: C.overArmor, hex: GAMMA }); this.overloads++;
    groundCrack(g, c, 6); for (const [t, f] of [[0.2, 0.55], [0.4, 0.8], [0.6, 1.1]]) this.waves.push({ c: c.clone(), r: R * f, t, hex: f > 1 ? 0xffffff : GAMMA });
    g.fx.flash(_a.copy(c).setY(c.y + 0.5), GAMMA, 5, 0.3); g.slowmo && g.slowmo(0.5, 0.4); P.shake = Math.max(P.shake, 1.6);
    g.sfx.play('ult', null, 1); g.input.pulse(0, 1, 300); g.input.pulse(1, 1, 300); g.hud && g.hud.toast('GAMMA OVERLOAD', GAMMA, 1.4); this.worldbreakers++;
  }
  landingBlast(L, a) { super.landingBlast(L, a); if (L.huge) { const g = this.g; g.fx.flash(g.player.c, 0x9dff5a, 4, 0.3); g.player.shake = Math.max(g.player.shake, 1.4); g.input.pulse(0, 1, 300); g.input.pulse(1, 1, 300); } }
  cleanup() { super.cleanup(); this.four.reset(); this.raised = false; this.waves.length = 0; this.overloadT = 0; for (const a of this.auras) a.visible = false; this.clapArmed = false; this.closing = false; clearCracks(); if (this.reticle) this.reticle.update(false); }
}
