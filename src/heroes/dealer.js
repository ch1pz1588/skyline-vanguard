// DEALER - the armoured gambler (0.26): the player's own model (assets/dealer.glb): black, deep red and gold, a top hat with a card in
// its band, pink light. Hands and a shared floating body like everyone; no legs. His brief gives the moves but no buttons, so these are
// the simplest free ones (say if you want others):
//   Hold the RIGHT grip                 the staff is in your right hand. Swing it: the whole length of it hits. Every hit is a small pink
//                                       blast. Hits in a row build explosive energy (up to 5: +12% damage each, bigger blasts); a hit that
//                                       lands in rhythm, 0.35 to 0.95 s after the last, is a timed hit: +50% and a bigger blast.
//   Hold the LEFT trigger               a card appears in your left hand and charges (1.4 s to full): more damage and a bigger blast the
//                                       longer you hold. Let go to throw it where the hand points, or flick your wrist and it goes that way.
//                                       It explodes on the first enemy or wall it meets.
//   Both grips + both triggers until    Royal Flush: seven fully charged cards at once in a fan, each one a big blast.
//   the big crosshair is red (full meter), then thrust both hands forward
import * as THREE from 'three';
import { KitHero } from './kithero.js';
import { el } from './abilities.js';
import { strike, glowMat } from './powers.js';
import { ChargeReticle, FourCharge, handMotion } from './moves.js';
import { HOLD } from './rig.js';
import { clamp } from '../core/util.js';
import { cardTexture } from './cardtex.js';

const PINK = 0xff3fb4, HOTP = 0xffd6f0, UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3();
const C = {
  // 0.27.3, Explosive Launch: an end of the staff driven into the ground at slamSpeed or faster goes off and throws you up at slamLaunch m/s
  slamSpeed: 3, slamLaunch: 11.5, slamR: 3.5, slamDmg: 45, slamCd: 1.2,
  // 0.27.4: the launch follows the impact. Harder (up to slamFull m/s) = higher, from 0.85 to 1.3 of slamLaunch. The way the end of the staff was
  // travelling over the ground when it landed is the way you fly: slamSideK m/s for each m/s of that, up to slamSide
  slamFull: 8, slamSideMin: 0.7, slamSideK: 1.7, slamSide: 13,
  staffLen: 2.15, staffSpeed: 2.2, staffDmg: 30, staffAgain: 0.4, blastR: 1.6, blastDmg: 10, stackMax: 5, stackDmg: 0.12, stackHold: 2.5, timeLo: 0.35, timeHi: 0.95, timedMul: 1.5, // Explosive Staff
  cardCharge: 1.4, cardMin: 18, cardMax: 72, cardR0: 1.4, cardR1: 4.2, cardSpeed: 38, cardCost: 6, cardCd: 0.25, flick: 2.2, // Kinetic Cards
  charge: 1.0, flushN: 9, flushStep: 0.085, flushDmg: 130, flushR: 5, pushSpeed: 1.5, // Royal Flush
};
function buildStaff() {
  const g = new THREE.Group(), L = C.staffLen, cyl = (r, len, col, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: col })); m.position.z = z; g.add(m); return m; };
  cyl(0.024, L, 0x17171b, 0); for (const s of [-1, 1]) { cyl(0.034, 0.18, 0xc9a24a, s * (L / 2 - 0.09)); cyl(0.029, 0.07, 0x7a1420, s * 0.27); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), glowMat(PINK, 0.9)); tip.position.z = s * L / 2; g.add(tip); }
  g.name = 'staff'; return g;
}

export class Dealer extends KitHero {
  constructor(g, id) {
    super(g, id);
    this.staff = buildStaff(); this.staff.position.set(HOLD.x, HOLD.y, 0); this.staff.visible = false; this.hands[1].mesh.add(this.staff);
    // (0.27: a card can be charged in either hand, so there is one card to show in each)
    this.cardMeshes = [0, 1].map((i) => { const m = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.093), new THREE.MeshBasicMaterial({ map: cardTexture(), side: THREE.DoubleSide })), glow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), glowMat(PINK, 0.35)); m.add(face, glow); m.userData.glow = glow; m.position.set(i ? HOLD.x : -HOLD.x, HOLD.y - 0.075, 0.02); m.rotation.y = Math.PI / 2; m.visible = false; this.hands[i].mesh.add(m); return m; });
    this.held = [null, null]; this.cardCds = [0, 0];
    this.four = new FourCharge(this, C.charge); this.reticle = null; this.m = {}; this.m2 = {}; this.hitAt = new Map(); this.tipPrev = [new THREE.Vector3(), new THREE.Vector3()]; this.tipUp = [true, true]; this.tipHas = false; this.slamCd = 0; this.slams = 0; this.stacks = 0; this.lastHit = -9; this.all4 = false;
    this.staffHits = 0; this.timedHits = 0; this.cards = 0; this.blasts = 0; this.flushes = 0; this.lastBlast = null; this.lastStaff = null;
  }
  get customUlt() { return true; } // Royal Flush is the all-four gesture (tick), not hold-Y
  get ultHint() { return 'all 4, then thrust both hands forward'; }
  enter() { super.enter(); if (!this.reticle) this.reticle = new ChargeReticle(this.g, PINK); }
  exit() { super.exit(); if (this.reticle) { this.reticle.dispose(); this.reticle = null; } }
  hudMeter() { return { label: this.stacks >= C.stackMax ? 'EXPLOSIVE: MAX' : `Explosive energy ${this.stacks}/${C.stackMax}`, frac: this.stacks / C.stackMax, hex: PINK }; }
  hudRows() {
    return [
      { key: 'R grip+swing', label: 'Explosive Staff', frac: 1, cost: 0 },
      { key: 'Trigger', label: this.card ? (this.card.k >= 1 ? 'CARD: FULL, LET GO' : `Card ${Math.round(this.card.k * 100)}%`) : 'Kinetic Cards', frac: this.card ? this.card.k : 1 - Math.max(0, Math.min(this.cardCds[0], this.cardCds[1])) / C.cardCd, cost: C.cardCost },
      { key: 'All 4', label: this.four.armed ? 'THRUST: ROYAL FLUSH!' : 'Royal Flush', frac: Math.min(1, this.g.player.ult / 100), cost: 0 },
    ];
  }
  /** The card being charged (the fuller one when both hands hold one), for the display. */
  get card() { const a = this.held[0], b = this.held[1]; return a && b ? (a.k >= b.k ? a : b) : a || b; }
  get cardMesh() { return this.cardMeshes[0]; }
  handPose(i) { return i === 1 && this.staff.visible ? 'hold' : this.held[i] ? 'pinch' : super.handPose(i); }
  tick(dt) {
    super.tick(dt); const g = this.g, P = g.player;
    this.four.update(dt, true); this.all4 = this.four.held; if (this.all4 && this.four.armed) this.flushGesture();
    if (this.stacks && g.time - this.lastHit > C.stackHold) this.stacks = 0;
    this.staffTick(dt); this.cardTick(0, dt); this.cardTick(1, dt);
    if (this.reticle) this.reticle.update(this.all4, this.four.k, P.ult >= 100, this.four.armed);
  }
  // ---- Explosive Staff ---------------------------------------------------------------------------------------------
  staffTick(dt = 1 / 72) {
    const g = this.g, P = g.player, h = g.input.hands[1], w = g.rig.hands[1], on = w.present && h.gripHeld && !this.all4 && !P.dead && P.handFree(1); this.staff.visible = on; this.slamCd -= dt; if (!on) { this.tipHas = false; return; }
    const m = handMotion(g, 1, this.m);
    const M = this.hands[1].mesh; this.hands[1].group.updateMatrixWorld(true); const a = _a.set(HOLD.x, HOLD.y, -C.staffLen / 2).applyMatrix4(M.matrixWorld), b = _b.set(HOLD.x, HOLD.y, C.staffLen / 2).applyMatrix4(M.matrixWorld);
    // Explosive Launch: an end of the staff that comes DOWN onto a floor (the street, a roof, a car) fast enough. It must lift clear again before the
    // next one, there is a cooldown, and a swing that has just hit an enemy does not count
    for (let k = 0; k < 2; k++) {
      const tip = k ? b : a, prev = this.tipPrev[k], gy = g.collision.groundHeight(tip.x, tip.z, tip.y + 0.6), up = tip.y - gy, vy = this.tipHas && dt > 1e-4 ? (prev.y - tip.y) / dt : 0, hx = this.tipHas && dt > 1e-4 ? (tip.x - prev.x) / dt - P.vel.x : 0, hz = this.tipHas && dt > 1e-4 ? (tip.z - prev.z) / dt - P.vel.z : 0; prev.copy(tip);
      if (up > 0.3) this.tipUp[k] = true;
      if (gy > -1e8 && up < 0.08 && vy >= C.slamSpeed && this.tipUp[k] && this.slamCd <= 0 && g.time - this.lastHit > 0.15) { this.tipUp[k] = false; this.groundSlam(new THREE.Vector3(tip.x, gy, tip.z), vy, hx, hz); }
    }
    this.tipHas = true; if (m.sp < C.staffSpeed) return;
    for (const e of g.enemies.list) {
      if (!e.alive || g.time - (this.hitAt.get(e) || -9) < C.staffAgain) continue;
      // the nearest point of the staff to the enemy
      const ab = _c.copy(b).sub(a), t = clamp(_d.copy(e.pos).sub(a).dot(ab) / ab.lengthSq(), 0, 1), p = _o.copy(a).addScaledVector(ab, t); if (p.distanceTo(e.pos) > (e.radius || 0.6) + 0.25) continue;
      this.hitAt.set(e, g.time); this.staffHit(e, p.clone(), m.sp, _d.copy(w.rel).normalize().clone());
    }
    if (this.hitAt.size > 40) for (const [e] of this.hitAt) if (!e.alive) this.hitAt.delete(e);
  }
  /** Explosive Launch (0.27.3): the end of the staff has been driven into the ground at p. A burst of kinetic energy out of the ground hurts and
   *  throws back the demons within 3.5 m and throws Dealer straight up, always at the same speed (enough for about 6.5 m of height). */
  groundSlam(p, vy, hx = 0, hz = 0) {
    const g = this.g, P = g.player, E = el('force'), up = new THREE.Vector3(0, 1, 0); this.slamCd = C.slamCd; this.slams++; this.lastSlam = { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), vy: +vy.toFixed(1) };
    g.enemies.inRadius(p, C.slamR, (e, d) => { strike(this, e, C.slamDmg * this.pow({ slot: 1 }) * (1 - 0.5 * d / C.slamR), e.pos, E, { knock: _c.copy(e.pos).sub(p).setY(0).normalize().multiplyScalar(7).setY(5) }); });
    g.fx.flash(p, HOTP, 3, 0.12); g.fx.flash(p, PINK, 5, 0.22); g.fx.ring(p, up, PINK, C.slamR, 0.4); g.fx.ring(p, up, 0xffffff, C.slamR * 0.55, 0.28); g.fx.burst(p, PINK, 22, 9, 0.08, 0.5); g.fx.debrisRing(p, 0x3a3a44, 10, 0.5, 6, 0, g.rig.head);
    for (let i = 0; i < 6; i++) { const a2 = i / 6 * 6.283; g.fx.puff(p.x + Math.cos(a2) * 0.6, p.y + 0.2, p.z + Math.sin(a2) * 0.6, Math.cos(a2) * 2.5, 1.2, Math.sin(a2) * 2.5, 0xff8ad0, 0.8, 1.6, 2.2, 0.45); }
    g.sfx.play('explosion', p, 0.9, 1.35); g.sfx.play('blast', p, 0.9, 0.7); g.input.pulse(1, 1, 160); g.input.pulse(0, 0.5, 90); P.shake = Math.max(P.shake, 0.45);
    const k = clamp((vy - C.slamSpeed) / (C.slamFull - C.slamSpeed), 0, 1), hs = Math.hypot(hx, hz), side = hs > C.slamSideMin ? Math.min(C.slamSide, hs * C.slamSideK) : 0;
    const lm = 1 + this.mod('launch'); P.vel.y = C.slamLaunch * (0.85 + 0.45 * k) * lm; if (side) { hx *= lm; hz *= lm; P.vel.x += hx / hs * side; P.vel.z += hz / hs * side; } P.grounded = false; P.airTime = Math.max(P.airTime, 0.05);
    this.lastSlam.up = +P.vel.y.toFixed(1); this.lastSlam.side = +side.toFixed(1); this.lastSlam.dir = side ? [+(hx / hs).toFixed(2), +(hz / hs).toFixed(2)] : null;
  }
  staffHit(e, p, sp, dir) {
    // (one swing can pass through several enemies: they are all the same hit for the rhythm and for the explosive energy)
    const g = this.g, gap = g.time - this.lastHit, same = gap < 0.25, timed = same ? this.swingTimed : gap >= C.timeLo && gap <= C.timeHi, E = el('force'); if (!same) { this.swingTimed = timed; this.swingStacks = this.stacks; }
    const stacks0 = this.stacks; if (same) this.stacks = this.swingStacks;
    const mul = (1 + C.stackDmg * this.stacks) * (timed ? C.timedMul : 1) * clamp(sp / 3, 0.8, 1.4), R = C.blastR * (1 + 0.12 * this.stacks) * (timed ? 1.4 : 1);
    const dealt = strike(this, e, C.staffDmg * mul * this.pow({ slot: 1 }), p, E, { knock: _c.copy(dir).multiplyScalar(6 + this.stacks).setY(2.5) });
    g.enemies.inRadius(p, R, (q) => { if (q !== e) strike(this, q, C.blastDmg * mul * this.pow({ slot: 1 }), q.pos, E, { knock: _c.copy(q.pos).sub(p).setY(0).normalize().multiplyScalar(4).setY(2) }); });
    _c.copy(g.rig.head).sub(p).normalize(); g.fx.flash(p, HOTP, timed ? 2.4 : 1.5, 0.1); g.fx.flash(p, PINK, timed ? 3.4 : 2.2, 0.16); g.fx.ring(p, _c, PINK, R, 0.25); g.fx.burst(p, PINK, 10 + this.stacks * 3, 6, 0.07, 0.35);
    g.sfx.play('blast', p, 0.7, 1 + this.stacks * 0.08); g.sfx.play('hit', p, 0.8, timed ? 0.7 : 1); g.input.pulse(1, timed ? 1 : 0.8, timed ? 110 : 70); if (timed && !same) { g.comic && g.comic.word(p, 'PERFECT!', 1, 0); g.player.shake = Math.max(g.player.shake, 0.3); }
    this.lastStaff = { dealt: +dealt.toFixed(1), timed, stacks: this.stacks, R: +R.toFixed(2), same }; if (same) this.stacks = stacks0; else { this.stacks = Math.min(C.stackMax, this.stacks + 1); this.lastHit = g.time; this.swings = (this.swings || 0) + 1; if (timed) this.timedHits++; } this.staffHits++;
  }
  // ---- Kinetic Cards ---------------------------------------------------------------------------------------------
  /** Hand i: hold its trigger (with its grip open: the right grip is the staff) to charge a card there; let go to throw it. Both hands can hold one at once. */
  cardTick(i, dt) {
    const g = this.g, P = g.player, h = g.input.hands[i], w = g.rig.hands[i], mesh = this.cardMeshes[i]; this.cardCds[i] -= dt; let K = this.held[i];
    if (!K) { if (w.present && h.triggerHeld && !h.gripHeld && !this.all4 && !P.dead && P.handFree(i) && this.cardCds[i] <= 0 && P.energy >= C.cardCost) { this.held[i] = { k: 0, full: false }; mesh.visible = true; g.sfx.play('charge', w.pos, 0.3, 1.5); } return; }
    if (this.all4 || !w.present || P.dead || h.gripHeld) { this.held[i] = null; mesh.visible = false; return; } // (taken into the Royal Flush charge, the staff taken up, or lost: no throw)
    const glow = mesh.userData.glow;
    if (h.triggerHeld) {
      K.k = Math.min(1, K.k + dt / C.cardCharge * (1 + this.mod('quick'))); glow.scale.setScalar(0.5 + K.k * 1.3 + (K.full ? Math.sin(g.time * 30) * 0.12 : 0)); glow.material.opacity = 0.2 + K.k * 0.5; g.input.pulse(i, 0.08 + K.k * 0.25, 20);
      if (Math.random() < K.k * 0.5) g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (Math.random() - 0.5) * 1.2, Math.random() * 1.2, (Math.random() - 0.5) * 1.2, PINK, 0.04 + K.k * 0.03, 0.3, 0, 1);
      if (K.k >= 1 && !K.full) { K.full = true; g.sfx.play('confirm', w.pos, 0.5, 1.5); g.input.pulse(i, 0.9, 80); g.fx.flash(w.pos, PINK, 0.9, 0.12); }
      return;
    }
    // let go: it flies where the hand points, or the way a flicked hand was moving
    const m = handMotion(g, i, i ? this.m : this.m2), dir = _d.copy(w.dir); if (m.sp > C.flick) dir.lerp(_c.copy(w.rel).normalize(), 0.7).normalize();
    const tg = this.pickEnemy(w.pos, dir, 70, 4); if (tg) dir.lerp(_c.copy(tg.pos).sub(w.pos).normalize(), 0.5).normalize();
    P.energy -= C.cardCost; this.cardCds[i] = C.cardCd; this.held[i] = null; mesh.visible = false; this.fireCard(_o.copy(w.pos).addScaledVector(dir, 0.15), dir, K.k, false); this.cards++; this.lastHand = i; g.sfx.play('whoosh', w.pos, 0.6, 1.8); g.input.pulse(i, 0.6, 50);
  }
  fireCard(o, dir, k, flush) {
    const g = this.g, dmg = (flush ? C.flushDmg : C.cardMin + (C.cardMax - C.cardMin) * k) * this.pow(flush ? this.ult : { slot: 2 }), R = flush ? C.flushR : C.cardR0 + (C.cardR1 - C.cardR0) * k;
    g.projectiles.fire({ kind: 'card', pos: o, vel: _c.copy(dir).multiplyScalar(C.cardSpeed), dmg, life: 2.2, hex: flush ? 0xffe27a : k >= 0.98 ? 0xffb8e6 : PINK, knock: 3 + 5 * k, scale: flush ? 2.1 : 0.8 + k, tag: flush ? 'flush' : 'card', look: flush ? 2 : k >= 0.98 ? 1 : 0, onHit: (e, p) => this.cardBlast(p.clone(), e, dmg, R, k) });
    g.fx.flashBeam(o, _b.copy(o).addScaledVector(dir, 1.2 + k * 2), 0.012 + k * 0.012, flush ? 0xffe27a : PINK, 0.12); g.fx.flash(o, flush ? 0xffe27a : PINK, 0.5 + k * 0.6, 0.08);
  }
  /** A card went off at p (on enemy e, or on a wall when e is null): the blast hits everyone else within R, less the further out they are. */
  cardBlast(p, e, dmg, R, k) {
    const g = this.g, E = el('force'); let n = 0;
    g.enemies.inRadius(p, R, (q, d) => { if (q === e) return; n++; strike(this, q, dmg * 0.55 * (1 - 0.5 * Math.min(1, d / R)), q.pos, E, { knock: _c.copy(q.pos).sub(p).setY(0).normalize().multiplyScalar(4 + 7 * k).setY(3) }); });
    _c.copy(g.rig.head).sub(p).normalize(); g.fx.flash(p, HOTP, 1.2 + k * 2.2, 0.1); g.fx.flash(p, PINK, 2 + k * 3.5, 0.2); g.fx.ring(p, _c, PINK, R, 0.3); g.fx.ring(p, UP, HOTP, R * 0.6, 0.22); g.fx.burst(p, PINK, 12 + Math.round(k * 22), 5 + k * 6, 0.07, 0.45);
    if (k > 0.6) g.fx.explosion(p, R * 0.8, PINK); g.sfx.play(k > 0.6 ? 'explosion' : 'blast', p, 0.5 + k * 0.4, 1.3 - k * 0.3); if (k > 0.6 && p.distanceTo(g.rig.head) < 14) g.player.shake = Math.max(g.player.shake, 0.3);
    this.blasts++; this.lastBlast = { R: +R.toFixed(2), k: +k.toFixed(2), splash: n, onEnemy: !!e };
  }
  // ---- Royal Flush ---------------------------------------------------------------------------------------------
  flushGesture() { const g = this.g; if (!g.rig.hands[0].present || !g.rig.hands[1].present) return; if (handMotion(g, 0, this.m2).fwd > C.pushSpeed && handMotion(g, 1, this.m).fwd > C.pushSpeed) this.royalFlush(); }
  /** (Tools and tests call this directly; in play Royal Flush is the armed all-four thrust.) */
  ultimate() { this.royalFlush(); }
  royalFlush() {
    const g = this.g, P = g.player, rig = g.rig; P.ult = 0; this.four.reset(); this.held = [null, null]; for (const m of this.cardMeshes) m.visible = false; this.cardCds = [0.5, 0.5]; // (no ordinary card slips out with the Flush)
    const o = _a.copy(rig.head).addScaledVector(rig.headDir, 0.45); o.y -= 0.15; const base = rig.headDir.clone(), n = C.flushN + this.mod('flush');
    for (let k = 0; k < n; k++) this.fireCard(_o.copy(o), _d.copy(base).applyAxisAngle(UP, (k - (n - 1) / 2) * C.flushStep).normalize(), 1, true);
    g.fx.flash(o, HOTP, 3, 0.15); g.fx.flash(o, PINK, 6, 0.3); g.fx.ring(o, base, PINK, 5, 0.45); g.fx.ring(o, base, HOTP, 2.5, 0.3); g.fx.burst(o, PINK, 40, 10, 0.09, 0.6); g.fx.burst(o, 0xffe27a, 30, 14, 0.08, 0.5); g.fx.ring(o, base, 0xffe27a, 8, 0.6); g.sfx.play('explosion', null, 0.6, 1.4);
    g.sfx.play('ult', null, 0.9); g.sfx.play('whoosh', null, 0.9, 1.4); g.slowmo && g.slowmo(0.3, 0.2); P.shake = Math.max(P.shake, 0.7); g.input.pulse(0, 1, 250); g.input.pulse(1, 1, 250); g.hud && g.hud.toast('ROYAL FLUSH', PINK, 1.6); this.flushes++;
  }
  cleanup() { super.cleanup(); this.four.reset(); this.held = [null, null]; for (const m of this.cardMeshes) m.visible = false; this.staff.visible = false; this.stacks = 0; this.hitAt.clear(); if (this.reticle) this.reticle.update(false); }
}
