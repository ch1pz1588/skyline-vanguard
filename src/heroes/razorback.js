// RAZORBACK - the feral tusk: an original claw fighter. Crawl kit: your hands stick to any wall or ceiling on touch, so you climb
// anything. Controls from the player's master list:
//   Trigger while you swipe                                       Silver Claw Slash: three claw marks rip through whatever is in front
//   Grip + trigger on one hand, pull it back, then thrust forward  Predator Pounce: launch at the enemy you thrust toward
//   Hold both grips and swipe left, right, left...                 Rending Combo: every alternating swipe hits harder; the fifth rends
//   Both grips + both triggers until the big crosshair turns red (full ultimate meter), cross your arms, then pull them apart
//                                                                  Apex Frenzy: an X of claws bursts out, then faster, harder slashes
// Passive Predator Momentum: claw hits in a row build momentum (up to 10): +6% damage and faster slashes per stack.
// 0.20 (the player's master update): the slash is Triple Slash; the pounce ends in a flurry of slashes through everyone close by;
// Apex Frenzy is Berserker Unleashed (glowing energy claws, faster and harder, quicker on his feet, takes less damage);
// and Healing Factor: the damage he deals heals him a little, with a limit on how much per second.
import * as THREE from 'three';
import { KitHero } from './kithero.js';
import { el } from './abilities.js';
import { strike, glowMat } from './powers.js';
import { ChargeReticle, FourCharge, handMotion, handPlace, inCone, groundAt } from './moves.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3(), _s = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
const BLADE = new THREE.ConeGeometry(0.027, 0.46, 5).rotateX(Math.PI); // (points along the open fingers: -y of the hand model)
const C = {
  slashSpeed: 3.0, slashCd: 0.3, slashDmg: 22, slashRange: 1.8, slashCone: 50, // Silver Claw Slash
  pullBack: 0.12, thrust: 2.8, pounceCd: 2.5, pounceCost: 14, pounceSpeed: 19, pounceRange: 25, pounceDmg: 60, // Predator Pounce
  comboSpeed: 3.0, comboGap: 0.8, comboDmg: 18, comboRange: 1.9, comboCone: 55, // Rending Combo
  charge: 1.1, apart: 0.45, frenzy: 9, burstDmg: 80, burstR: 5, // Apex Frenzy
  momentumMax: 10, momentumDmg: 0.06, momentumRate: 0.05, momentumHold: 2.2, // Predator Momentum
  flurryN: 4, flurryGap: 0.1, flurryDmg: 15, flurryR: 2.6, // the slashes at the end of a pounce
  healK: 0.07, healRate: 8, healBank: 12, frenzyArmor: 0.3, // Healing Factor: 7% of damage dealt, at most healRate health a second (healBank saved up)
};

export class Razorback extends KitHero {
  /** 0.27.3: his fingers hook instead of closing into a fist when a grip or trigger is held, so the long claws stay out in front of the hand and never
   *  fold into his palm or wrist. */
  handPose(i) { const h = this.g.input.hands[i]; return h.gripHeld || h.triggerHeld ? 'claw' : null; }
  constructor(g, id) {
    super(g, id); this.slashCd = [0, 0]; this.pounceCd = 0; this.ref = [null, null]; this.pounce = null; this.combo = 0; this.comboT = 0; this.lastSide = -1; this.comboCd = [0, 0];
    this.momentum = 0; this.momT = 0; this.four = new FourCharge(this, C.charge); this.crossed = false; this.frenzyT = 0; this.reticle = null; this.m = {}; this.place = [{}, {}];
    this.slashes = 0; this.pounces = 0; this.rends = 0; this.frenzies = 0; this.flurry = null; this.flurryHits = 0; this.bank = C.healBank; this.healed = 0; this.blades = [];
    // Berserker Unleashed: his three claws blaze. A long hooked blade of red light runs out from each claw (0.27: they follow the three
    // claws now, one from each of the three clawed fingertips, bent the way the claws bend), shown only while it runs
    for (let i = 0; i < 2; i++) { const grp = new THREE.Group(), s = i === 0 ? -1 : 1; grp.visible = false; for (let k = -1; k <= 1; k++) { const m = new THREE.Mesh(BLADE, glowMat(k ? 0xff4b3a : 0xffb0a0, 0.9)); m.position.set(-s * 0.035, -0.3, -0.0085 + k * 0.03); m.rotation.x = -k * 0.12; m.rotation.z = s * 0.28; grp.add(m); } this.hands[i].mesh.add(grp); this.blades.push(grp); }
  }
  get customUlt() { return true; } // Apex Frenzy is the all-four gesture (tick), not hold-Y
  get ultHint() { return 'all 4, cross arms, pull apart'; }
  enter() { super.enter(); if (!this.reticle) this.reticle = new ChargeReticle(this.g, this.pal.glow); }
  exit() { super.exit(); if (this.reticle) { this.reticle.dispose(); this.reticle = null; } }
  hudMeter() { if (this.frenzyT > 0) return { label: `BERSERKER ${Math.ceil(this.frenzyT)}s`, frac: this.frenzyT / C.frenzy, hex: 0xff4b3a }; return { label: this.momentum >= C.momentumMax ? 'MAX MOMENTUM' : `Momentum ${this.momentum}/${C.momentumMax}`, frac: this.momentum / C.momentumMax, hex: 0xff8a6b }; }
  hudRows() {
    return [
      { key: 'Trig+swipe', label: 'Triple Slash', frac: 1 - Math.max(0, Math.max(this.slashCd[0], this.slashCd[1])) / C.slashCd, cost: 0 },
      { key: 'Grip+Trig', label: 'Predator Pounce', frac: 1 - Math.max(0, this.pounceCd) / C.pounceCd, cost: C.pounceCost },
      { key: 'Both grips', label: this.combo ? `Rending x${this.combo}` : 'Rending Combo', frac: 1, cost: 0 },
    ];
  }
  /** Predator Momentum and Apex Frenzy make every claw faster and harder. */
  clawMul() { return (1 + this.momentum * C.momentumDmg) * (this.frenzyT > 0 ? 1.6 : 1); }
  clawRate() { return 1 / ((1 + this.momentum * C.momentumRate) * (this.frenzyT > 0 ? 1.6 : 1)); }
  meleeMul(i) { return super.meleeMul(i) * this.clawMul(); }
  /** A claw landed (from any of the attacks below or a plain swipe through an enemy): momentum builds. */
  clawHit() { this.momentum = Math.min(C.momentumMax, this.momentum + 1); this.momT = C.momentumHold; }
  onMelee(e, i, sp) { super.onMelee && super.onMelee(e, i, sp); this.clawHit(); }
  /** Healing Factor: damage he deals comes back as a little health. A bank that refills at healRate a second caps it, so a crowd cannot make him unkillable. */
  onHit(e, dealt, src) { super.onHit(e, dealt, src); const P = this.g.player; if (P.dead || P.hp >= P.maxHp) return; const h = Math.min(dealt * C.healK * (1 + this.mod('heal')), this.bank, P.maxHp - P.hp); if (h > 0) { this.bank -= h; P.heal(h); this.healed += h; } }
  tick(dt) {
    super.tick(dt); const g = this.g, P = g.player, inp = g.input; this.pounceCd -= dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    this.momT -= dt; if (this.momT <= 0 && this.momentum > 0) { this.momentum--; this.momT = 0.6; }
    this.bank = Math.min(C.healBank, this.bank + C.healRate * dt); for (const b of this.blades) b.visible = this.frenzyT > 0; if (this.flurry) this.flurryTick(dt);
    if (this.frenzyT > 0) { this.frenzyT -= dt; if (Math.random() < 0.4) for (let i = 0; i < 2; i++) { const w = g.rig.hands[i]; if (w.present) g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (Math.random() - 0.5), Math.random(), (Math.random() - 0.5), 0xff4b3a, 0.05, 0.3, 0, 1); } }
    this.four.update(dt, true); const all4 = this.four.held;
    if (all4) this.frenzyGesture(); else this.crossed = false;
    const L = inp.hands[0], R = inp.hands[1], bothGrips = L.gripHeld && R.gripHeld;
    for (let i = 0; i < 2; i++) {
      this.slashCd[i] -= dt; this.comboCd[i] -= dt; if (all4 || !g.rig.hands[i].present || !P.handFree(i) || P.dead) { this.ref[i] = null; continue; }
      const h = inp.hands[i];
      if (bothGrips) this.rend(i);
      else if (h.gripHeld && h.triggerHeld) this.pounceGesture(i);
      else if (h.triggerHeld) { this.ref[i] = null; this.slash(i); }
      else this.ref[i] = null;
    }
    if (this.pounce) this.pounceTick(dt);
    if (this.reticle) this.reticle.update(all4, this.four.k, P.ult >= 100, this.four.armed);
  }
  /** Three claw marks across an enemy along the swipe. */
  marks(p, dir, big = false) {
    const g = this.g; _c.crossVectors(dir, Y); if (_c.lengthSq() < 1e-4) _c.set(1, 0, 0); _c.normalize();
    for (let k = -1; k <= 1; k++) { _a.copy(p).addScaledVector(_c, k * (big ? 0.24 : 0.14)).addScaledVector(dir, big ? -0.9 : -0.55); _b.copy(_a).addScaledVector(dir, big ? 1.8 : 1.1); g.fx.flashBeam(_a, _b, big ? 0.034 : 0.022, k ? 0xe8ecf2 : this.pal.glow, 0.2); }
  }
  /** Claws through everything in a cone in front of the hand; returns how many were hit. */
  clawCone(i, dir, range, cone, dmg, big = false) {
    const g = this.g, o = _o.copy(g.rig.hands[i].pos), E = el('force'); let n = 0;
    inCone(g, o, dir, range, cone, (e) => { strike(this, e, dmg * this.clawMul(), e.pos, E, { knock: _s.copy(dir).multiplyScalar(big ? 10 : 5).setY(big ? 4 : 1.5) }); this.marks(e.pos, dir, big); this.clawHit(); n++; });
    return n;
  }
  /** Silver Claw Slash: trigger held and swipe fast. */
  slash(i) {
    const g = this.g, w = g.rig.hands[i]; if (this.slashCd[i] > 0) return; const m = handMotion(g, i, this.m); if (m.sp < C.slashSpeed) return;
    this.slashCd[i] = C.slashCd * this.clawRate(); const dir = _d.copy(w.rel).normalize(); const n = this.clawCone(i, dir, C.slashRange, C.slashCone, C.slashDmg * this.pow({ slot: 1 }));
    if (!n) this.marks(_a.copy(w.pos).addScaledVector(dir, 0.5), dir); // (a swipe at the air still leaves a streak)
    g.sfx.play('whoosh', w.pos, 0.55, 2 + Math.random() * 0.3); g.input.pulse(i, n ? 0.9 : 0.3, 50); this.slashes++;
  }
  /** Predator Pounce: grip + trigger, pull the hand back toward you, then thrust it forward fast. */
  pounceGesture(i) {
    const g = this.g, P = g.player, pl = handPlace(g, i, this.place[i]); if (this.ref[i] === null) this.ref[i] = pl.fwd; this.ref[i] = Math.max(this.ref[i], pl.fwd);
    if (!this.pulled) this.pulled = [false, false]; if (this.ref[i] - pl.fwd > C.pullBack) this.pulled[i] = true; // pulled back far enough
    if (!this.pulled[i] || this.pounceCd > 0 || P.energy < C.pounceCost) return;
    const m = handMotion(g, i, this.m); if (m.fwd < C.thrust) return;
    this.pulled[i] = false; this.ref[i] = null; this.startPounce(i);
  }
  startPounce(i) {
    const g = this.g, P = g.player, w = g.rig.hands[i]; this.pounceCd = C.pounceCd / (1 + 0.1 * this.mod('leap')); P.energy -= C.pounceCost;
    const dir = _d.copy(w.rel).normalize(); const e = this.pickEnemy(g.rig.head, _a.copy(dir).lerp(g.rig.headDir, 0.4).normalize(), C.pounceRange + 4 * this.mod('leap'), 25, false);
    this.pounce = { e, t: 0, dir: dir.clone(), hit: false, hand: i };
    P.clearContacts(); g.sfx.play('roar', null, 0.35, 1.5); g.sfx.play('whoosh', null, 0.9, 1.1); g.fx.ring(P.c, dir, this.pal.glow, 1.2, 0.25); g.input.pulse(i, 1, 90); this.pounces++;
  }
  pounceTick(dt) {
    const g = this.g, P = g.player, Q = this.pounce; Q.t += dt;
    if ((!Q.e || !Q.e.alive) && !Q.hit && Q.t > 0.08) Q.e = g.enemies.nearest(P.c, 1.6) || Q.e; // (a leap with no target still catches whoever it lands on)
    if (Q.e && Q.e.alive && !Q.hit && P.c.distanceTo(Q.e.pos) < 1.6) {
      Q.hit = true; const dir = _d.copy(Q.e.pos).sub(P.c).normalize(); strike(this, Q.e, C.pounceDmg * this.clawMul() * this.pow({ slot: 2 }), Q.e.pos, el('force'), { knock: _a.copy(dir).multiplyScalar(8).setY(3) });
      if (Q.e.alive) Q.e.stunFor(1); this.marks(Q.e.pos, dir, true); this.clawHit(); g.sfx.play('hit', Q.e.pos, 1, 0.8); g.input.pulse(Q.hand, 1, 120); P.vel.multiplyScalar(0.3);
    }
    if (Q.hit) this.flurry = { n: C.flurryN, t: C.flurryGap, hand: Q.hand }; // ...and the pounce ends in a series of slashes
    if (Q.t > 0.9 || Q.hit) this.pounce = null;
  }
  /** The slashes after a pounce lands: each one rips through every enemy close to you, hands alternating. */
  flurryTick(dt) {
    const g = this.g, P = g.player, F = this.flurry; F.t -= dt; if (F.t > 0) return; F.t = C.flurryGap; F.n--; const hand = (F.hand + F.n) % 2, E = el('force'); let n = 0;
    g.enemies.inRadius(P.c, C.flurryR, (e) => { const dir = _d.copy(e.pos).sub(P.c).setY(0); if (dir.lengthSq() < 1e-4) dir.copy(g.rig.headDir).setY(0); dir.normalize(); strike(this, e, C.flurryDmg * this.clawMul() * this.pow({ slot: 2 }), e.pos, E, { knock: _s.copy(dir).multiplyScalar(2).setY(1) }); this.marks(e.pos, _b.set(dir.z, (F.n % 2 ? 0.5 : -0.5), -dir.x).normalize()); this.clawHit(); n++; });
    this.flurryHits += n; g.sfx.play('whoosh', P.c, 0.6, 2.2 + F.n * 0.1); g.input.pulse(hand, n ? 0.9 : 0.3, 40); if (F.n <= 0) this.flurry = null;
  }
  /** Rending Combo: both grips held; swipe one hand, then the other... each alternating swipe hits harder, the fifth rends. */
  rend(i) {
    const g = this.g, w = g.rig.hands[i]; if (this.comboCd[i] > 0) return; const m = handMotion(g, i, this.m); if (m.sp < C.comboSpeed) return;
    if (this.combo > 0 && i === this.lastSide) return; // it has to alternate
    this.comboCd[i] = 0.18 * this.clawRate(); this.combo = this.combo >= 5 ? 1 : this.combo + 1; this.comboT = C.comboGap; this.lastSide = i;
    const fin = this.combo === 5, dir = _d.copy(w.rel).normalize();
    const n = this.clawCone(i, dir, C.comboRange, C.comboCone, C.comboDmg * (1 + 0.25 * (this.combo - 1)) * (fin ? 2 : 1) * this.pow({ slot: 3 }), fin);
    if (fin) { g.enemies.inRadius(_o.copy(w.pos).addScaledVector(dir, 1), 1.6, (e) => e.applyStatus('weak', 3, 0.3)); g.fx.flash(_o, this.pal.glow, 1.4, 0.12); g.sfx.play('roar', null, 0.3, 1.8); this.rends++; }
    if (!n) this.marks(_a.copy(w.pos).addScaledVector(dir, 0.5), dir);
    g.sfx.play('whoosh', w.pos, 0.6, 1.8 + this.combo * 0.1); g.input.pulse(i, 0.5 + this.combo * 0.1, 50);
  }
  /** All four held: when the crosshair is red, cross your arms (left hand right of the right hand), then pull them apart fast. */
  frenzyGesture() {
    const g = this.g, rig = g.rig, L = rig.hands[0], R = rig.hands[1]; if (!L.present || !R.present || !this.four.armed) { this.crossed = false; return; }
    const pl = handPlace(g, 0, this.place[0]).side, pr = handPlace(g, 1, this.place[1]).side;
    if (pl - pr > 0.04) this.crossed = true; // the left hand is past the right: arms crossed
    if (this.crossed && pr - pl > C.apart && handMotion(g, 0, this.m).out > 1 && handMotion(g, 1, {}).out > 1) this.apexFrenzy();
  }
  /** (Tools and tests call this directly; in play Apex Frenzy is the armed all-four gesture.) */
  ultimate() { this.apexFrenzy(); }
  apexFrenzy() {
    const g = this.g, P = g.player; P.ult = 0; this.four.reset(); this.crossed = false; this.frenzyT = C.frenzy + this.mod('frenzy');
    this.buffs = this.buffs.filter((b) => !b.frenzy); this.addBuff({ frenzy: true, dur: this.frenzyT, speed: 0.4, armor: C.frenzyArmor, hex: 0xff4b3a });
    const c = _c.copy(P.c), E = el('force'); g.enemies.inRadius(c, C.burstR, (e) => { strike(this, e, C.burstDmg * this.pow(this.ult), e.pos, E, { knock: _a.copy(e.pos).sub(c).setY(0).normalize().multiplyScalar(10).setY(4) }); this.marks(e.pos, _b.copy(e.pos).sub(c).normalize(), true); });
    for (const s of [-1, 1]) { const a = _a.copy(g.rig.headRight).multiplyScalar(s).add(Y).normalize(); g.fx.flashBeam(_b.copy(c).addScaledVector(a, -1.6), _d.copy(c).addScaledVector(a, 1.6).addScaledVector(g.rig.headDir, 1.2), 0.05, 0xff4b3a, 0.4); } // an X of claws
    g.fx.ring(groundAt(g, c, _o).setY(_o.y + 0.08), Y, 0xff4b3a, C.burstR, 0.4); g.fx.flash(c, 0xff4b3a, 3, 0.3); g.sfx.play('roar', null, 0.9, 1.2); g.sfx.play('ult', null, 0.9);
    g.input.pulse(0, 1, 250); g.input.pulse(1, 1, 250); P.shake = Math.max(P.shake, 0.5); g.hud && g.hud.toast('BERSERKER UNLEASHED', 0xff4b3a, 1.4); this.frenzies++;
  }
  physics(h) {
    super.physics(h); const Q = this.pounce; if (!Q) return; const P = this.g.player; P.walkEnabled = false; P.maxSpeed = Math.max(P.maxSpeed, C.pounceSpeed + 5);
    if (Q.e && Q.e.alive && !Q.hit) { _a.copy(Q.e.pos).sub(P.c); const d = _a.length(); if (d > 0.01) P.vel.copy(_a.multiplyScalar(C.pounceSpeed / d)); }
    else if (Q.t < 0.05) { P.vel.copy(Q.dir).multiplyScalar(C.pounceSpeed); P.vel.y = Math.max(P.vel.y, Q.dir.y * C.pounceSpeed + 3); } // nothing to pounce on: leap the way you thrust
  }
  cleanup() { super.cleanup(); this.four.reset(); this.crossed = false; this.pounce = null; this.flurry = null; this.frenzyT = 0; this.combo = 0; this.momentum = 0; for (const b of this.blades) b.visible = false; this.ref = [null, null]; if (this.reticle) this.reticle.update(false); }
}
