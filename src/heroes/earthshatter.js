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
import { clamp } from '../core/util.js';
import * as THREE from 'three';
import { KitHero } from './kithero.js';
import { el } from './abilities.js';
import { strike, glowMat } from './powers.js';
import { ChargeReticle, FourCharge, handMotion, inCone, groundAt, groundShock, groundCrack, crackTick, clearCracks } from './moves.js';

const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3();
const C = {
  punchSpeed: 2.6, punchFwd: 1.6, punchCd: 0.6, punchDmg: 42, punchRange: 6, punchCone: 32, // Seismic Punch
  poundSpeed: 1.5, poundCd: 2.2, poundCost: 12, poundDmg: 70, poundR: 6, // Ground Pound
  charge: 1.0, slamSpeed: 2.0, raised: -0.08, quakeDmg: 95, quakeDmgK: 135, quakeR: 15, quakeRK: 6, quakeCd: 6, quakeCost: 28,
  // 0.27.4: the quake is bigger (it was 9 to 13 m and 60 to 150 damage) and grows with the height he fell before it: nothing extra under fallMin
  // metres, up to fallR more radius and fallDmg more damage (as fractions) at fallMax metres or more. Slam in the air and it goes off when he lands
  fallMin: 5, fallMax: 45, fallR: 0.9, fallDmg: 1.2, fallWindow: 1.2,
  // 0.27.4, picking up and throwing: a grip alone (no trigger) with the hand within grabReach (of his own metres) of a car or a piece of rubble picks it
  // up; letting go throws it the way the hand is moving, at tossK times the hand's speed (between tossLo and tossHi m/s); slower than tossMin just drops it
  grabReach: 0.75, tossMin: 2.5, tossK: 1.5, tossLo: 9, tossHi: 44, // Earthquake Charge
  together: 0.3, worldDmg: 240, worldR: 22, // Worldbreaker (now the opening slam of Gamma Overload, at overSlam of this damage)
  clapApart: 0.42, clapDist: 0.2, clapSpeed: 1.4, clapCd: 3.5, clapCost: 18, clapDmg: 95, clapRange: 17, clapCone: 36, clapRage: 1.6, // Gamma Clap
  overload: 14, overSlam: 0.6, overDmg: 0.3, overRamp: 0.05, overMax: 0.9, overArmor: 0.2, // Gamma Overload
};
const AURA = new THREE.IcosahedronGeometry(0.1, 1);
const GAMMA = 0x5dff6a, RAD = Math.PI / 180, YUP = new THREE.Vector3(0, 1, 0);

const _o2 = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();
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
    super.tick(dt); const g = this.g, P = g.player; this.poundCd -= dt; this.quakeCd -= dt; this.clapCd -= dt; crackTick(dt); this.overloadTick(dt); this.fallTick(); this.carryTick(dt);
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
    if (!(this.raised && this.quakeCd <= 0 && P.energy >= C.quakeCost)) return;
    const air = !(P.grounded || P.planted) && P.c.y - groundAt(g, P.c, _o).y > 4 * (rig.size || 1); // well off the ground: it waits for the landing
    if (air) { if (this.pendingQuake == null) { this.pendingQuake = this.four.k; this.raised = false; g.hud && g.hud.toast('QUAKE ON LANDING', 0x9dff5a, 0.8); g.sfx.play('charge', null, 0.5, 0.7); } } else this.earthquake(this.four.k);
  }
  /** 0.27.4: pick up a car or a piece of rubble with a grip, carry it in that hand, let go to throw it. */
  carryTick(dt) {
    const g = this.g, P = g.player, D = g.destruct, sz = g.rig.size || 1; if (!D) return; const held = this.held || (this.held = [null, null]), was = this.gripWas || (this.gripWas = [false, false]);
    for (let i = 0; i < 2; i++) {
      const h = g.input.hands[i], w = g.rig.hands[i], grip = w.present && h.gripHeld && !P.dead, m = held[i];
      if (m) {
        const I = m.userData.info; m.position.copy(w.pos).addScaledVector(w.dir, I.r * 1.15 + 0.2 * sz).addScaledVector(w.up, I.kind === 'car' ? 0.3 : 0.1); m.quaternion.copy(w.quat); // (out in front of the fist, so it does not fill his view)
        if (!grip) { held[i] = null; const sp = w.rel.length(), v = _o2.copy(w.rel); if (sp > C.tossMin * sz * 0.5) v.multiplyScalar(clamp(sp * C.tossK, C.tossLo, C.tossHi) / sp).add(P.vel); else v.set(0, 0, 0).add(P.vel);
          D.toss(m, m.position, v, (p, info) => this.tossHit(p, info)); this.tosses = (this.tosses || 0) + 1; this.lastToss = { sp: +v.length().toFixed(1), kind: I.kind }; g.sfx.play('whoosh', w.pos, 0.9, 0.6); g.input.pulse(i, 0.8, 90); }
      } else if (grip && !was[i] && !h.triggerHeld && !this.four.held) {
        const b = D.grabbable(w.pos, C.grabReach * sz, g.rig.head);
        if (b) { const mesh = D.take(b, true, i); g.scene.add(mesh); held[i] = mesh; this.grabs = (this.grabs || 0) + 1; g.sfx.play('stomp', w.pos, 0.6, 1.3); g.input.pulse(i, 1, 120); g.hud && g.hud.toast(b.type === 'car' ? 'GOT A CAR' : 'GOT A ROCK', 0x9dff5a, 0.7); }
        else this.grabFoe(i);
      }
      this.foeTick(i, grip, dt); was[i] = grip;
    }
  }
  // ---- 0.28: he can pick demons up. His hand has to be ON the demon (within his reach of it, with a clear line from his head), bosses and brutes
  // are too heavy, and what he holds is let go when he opens his hand, when it dies, or after 5 seconds. Swing and let go to throw it.
  grabFoe(i) {
    const g = this.g, w = g.rig.hands[i], sz = g.rig.size || 1, h = g.rig.head; let best = null, bd = C.grabReach * sz * 0.8; this.foes = this.foes || [null, null];
    g.enemies.inRadius(w.pos, bd, (e, d) => { if (e.passive || e.heavy || !e.alive || e === this.foes[1 - i] || d >= bd) return; if (!g.collision.clear(h.x, h.y, h.z, e.pos.x, e.pos.y, e.pos.z)) { this.blockedFoe = (this.blockedFoe || 0) + 1; return; } best = e; bd = d; }, false);
    if (!best) return false; this.foes[i] = best; this.foeT = this.foeT || [0, 0]; this.foeT[i] = 0; this.foeGrabs = (this.foeGrabs || 0) + 1; g.sfx.play('stomp', w.pos, 0.6, 1.5); g.input.pulse(i, 1, 120); g.hud && g.hud.toast('GOT ONE', 0x9dff5a, 0.7); return true;
  }
  foeTick(i, grip, dt) {
    const g = this.g, P = g.player, e = this.foes && this.foes[i]; if (!e) return; const w = g.rig.hands[i], sz = g.rig.size || 1; this.foeT[i] += dt;
    const tgt = _o2.copy(w.pos).addScaledVector(w.dir, (e.radius || 0.6) + 0.35 * sz);
    if (!e.alive || !grip || this.foeT[i] > 5 || P.dead) { this.foes[i] = null; if (!e.alive) return;
      const sp = w.rel.length(), v = _t1.copy(w.rel); if (sp > C.tossMin * sz * 0.5) v.multiplyScalar(clamp(sp * C.tossK, C.tossLo, C.tossHi) / sp).add(P.vel); else v.set(0, 2, 0);
      e.throwAt(v.clone(), sp > C.tossMin * sz * 0.5 ? 70 * this.pow({ slot: 0 }) * (1 + this.mod('toss')) : 0); this.foeTosses = (this.foeTosses || 0) + 1; this.lastFoeToss = { sp: +v.length().toFixed(1), kind: e.kind }; g.sfx.play('whoosh', w.pos, 0.9, 0.6); g.input.pulse(i, 0.8, 90); return; }
    // it is carried by throwing it at the hand again and again (the same message the squad leader's game already understands)
    if ((this.foeT[i] * 6 | 0) !== ((this.foeT[i] - dt) * 6 | 0) || this.foeT[i] <= dt) e.throwAt(_t1.copy(tgt).sub(e.pos).multiplyScalar(6).clampLength(0, 40).add(_t2.set(0, 1.2, 0)).clone(), 0);
  }
  /** 0.28: his jumps carry. Off the ground with some speed, he keeps 30% more of his ground speed and gets a push the way he is looking. */
  onLaunch(v) { super.onLaunch(v); const g = this.g, P = g.player; if (!(v > 3 && P.vel.y > 1)) return; const f = _o2.copy(g.rig.headDir).setY(0); if (f.lengthSq() < 1e-4) return; f.normalize(); const hs = Math.hypot(P.vel.x, P.vel.z), along = P.vel.x * f.x + P.vel.z * f.z; if (hs > 1 && along < 0.3 * hs) return; P.vel.x = P.vel.x * 1.3 + f.x * 2.5; P.vel.z = P.vel.z * 1.3 + f.z * 2.5; this.carried = (this.carried || 0) + 1; }
  /** Where a thrown car or rock landed: everything near it is hit (cars and buildings included). */
  tossHit(p, I) { const g = this.g, E = el('earth'), R = I.blast; this.tossHits = 0; g.enemies.inRadius(p, R, (e, d) => { if (strike(this, e, I.dmg * (1 + this.mod('toss')) * this.pow({ slot: 0 }) * (1 - 0.5 * d / R), p, E, { knock: _o2.copy(e.pos).sub(p).setY(0).normalize().multiplyScalar(10).setY(6) }) > 0) this.tossHits++; if (e.alive && !e.passive) e.stunFor(0.6); }); this.lastTossHit = { n: this.tossHits, x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1) }; }
  dropAll() { if (this.foes) this.foes[0] = this.foes[1] = null; const D = this.g.destruct; if (!this.held || !D) return; for (let i = 0; i < 2; i++) if (this.held[i]) { D.toss(this.held[i], this.held[i].position, _o2.set(0, 0, 0)); this.held[i] = null; } }
  /** How far he has fallen: the highest point since he last stood on something, less where he landed. */
  fallTick() {
    const g = this.g, P = g.player, down = P.grounded || P.planted;
    if (!down) { this.peakY = Math.max(this.peakY ?? P.c.y, P.c.y); return; }
    if (this.peakY != null) { this.lastFall = Math.max(0, this.peakY - P.c.y); this.lastFallT = g.time; this.peakY = null; if (this.pendingQuake != null) { const k = this.pendingQuake; this.pendingQuake = null; if (this.quakeCd <= 0 && P.energy >= C.quakeCost) this.earthquake(k); } }
  }
  earthquake(k) {
    const g = this.g, P = g.player; this.quakeCd = C.quakeCd; P.energy -= C.quakeCost; this.raised = false; this.four.k = 0; this.noLeapT = g.time + 0.8;
    const fall = g.time - (this.lastFallT ?? -9) < C.fallWindow ? this.lastFall || 0 : 0, k2 = clamp((fall - C.fallMin) / (C.fallMax - C.fallMin), 0, 1); this.lastFallT = -9;
    const c = groundAt(g, P.c, _o), fk = k2 * (1 + this.mod('fall')), r = (C.quakeR + C.quakeRK * k) * (1 + C.fallR * fk), dmg = (C.quakeDmg + C.quakeDmgK * k) * (1 + C.fallDmg * fk) * this.pow({ slot: 3 }); this.lastQuake = { r: +r.toFixed(1), dmg: +dmg.toFixed(0), fall: +fall.toFixed(1), k2: +k2.toFixed(2) };
    groundShock(this, c, r, dmg, { el: el('earth'), up: 8 + 4 * k + 6 * k2, out: 9 + 8 * k2, stun: 0.8 + 0.8 * k2, chunks: 8 + Math.round(10 * k2), vol: 1.2, pitch: 0.7 - 0.2 * k2 });
    if (k2 > 0.05) { g.fx.ring(_o2.copy(c).setY(c.y + 0.15), _up, 0xffffff, r, 0.6); g.fx.ring(_o2, _up, this.pal.glow, r * 0.66, 0.45); g.fx.flash(c, this.pal.glow, 4 + 8 * k2, 0.25); g.hud && g.hud.toast(`${Math.round(fall)} m FALL`, 0xffffff, 1); }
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
    this.overloadT = C.overload + this.mod('overload'); this.overFight = 0; this.buffs = this.buffs.filter((b) => !b.overload); this.addBuff({ overload: true, big: true, dur: this.overloadT, dmg: C.overDmg, armor: C.overArmor, hex: GAMMA }); this.overloads++;
    groundCrack(g, c, 6); for (const [t, f] of [[0.2, 0.55], [0.4, 0.8], [0.6, 1.1]]) this.waves.push({ c: c.clone(), r: R * f, t, hex: f > 1 ? 0xffffff : GAMMA });
    g.fx.flash(_a.copy(c).setY(c.y + 0.5), GAMMA, 5, 0.3); g.slowmo && g.slowmo(0.5, 0.4); P.shake = Math.max(P.shake, 1.6);
    g.sfx.play('ult', null, 1); g.input.pulse(0, 1, 300); g.input.pulse(1, 1, 300); g.hud && g.hud.toast('GAMMA OVERLOAD', GAMMA, 1.4); this.worldbreakers++;
  }
  landingBlast(L, a) { super.landingBlast(L, a); if (L.huge) { const g = this.g; g.fx.flash(g.player.c, 0x9dff5a, 4, 0.3); g.player.shake = Math.max(g.player.shake, 1.4); g.input.pulse(0, 1, 300); g.input.pulse(1, 1, 300); } }
  cleanup() { super.cleanup(); this.dropAll(); this.pendingQuake = null; this.peakY = null; this.four.reset(); this.raised = false; this.waves.length = 0; this.overloadT = 0; for (const a of this.auras) a.visible = false; this.clapArmed = false; this.closing = false; clearCracks(); if (this.reticle) this.reticle.update(false); }
}
