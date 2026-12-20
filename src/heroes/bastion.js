// BASTION ZERO - the wall that walks: a shield guardian after the player's own drawing. The kite shield rides on your right forearm, and
// its face really blocks: any enemy shot that crosses it bounces back. Controls from the player's master list (the shield hand is the right, as the player asked):
//   Right trigger + a striking motion with the shield       Shield Strike: bash whatever is in front of the shield
//   Hold the right grip                                      Shield Guard: the shield grows a big barrier that reflects shots and soaks hits
//   Right grip + trigger, then thrust the shield forward    Shield Rush: charge forward behind the shield, bowling enemies over
//   Both grips + both triggers until the big crosshair turns red (full ultimate meter), then push both arms outward
//                                                            Last Stand: a defensive energy burst, and a dome that throws shots back
// Passive Unbreakable: blocking attacks builds defensive energy; when it is full your next Shield Strike or Rush hits twice as hard and stuns.
// Also: A throws the shield as a Ricochet Throw (it bounces through up to 5 enemies and comes back); the left hand punches; pushing off with
// the shield arm vaults you higher.
// 0.20 (the player's master update): the bash is Shield Bash, the guard is Shield Block, A is Shield Throw, and the ultimate is
// GOD'S ARSENAL: the Last Stand burst opens it, then for 14 s a lightning hammer is in his left hand:
//   Left trigger + swing the hammer forward or sideways      Thunder Wave: a wide wave of lightning ahead of you
//   Left trigger + slam the hammer onto the ground           Storm Breaker: a ring of lightning rolls outward from where it lands
//   Divine Protection (always on while it runs)              the shield covers more, you take half damage, and every shot it catches
//                                                            goes back as a lightning bolt
import * as THREE from 'three';
import { KitHero } from './kithero.js';
import { buildShield, SHIELD_AT, buildHammer, HOLD } from './rig.js';
import { glowMat, strike } from './powers.js';
import { el } from './abilities.js';
import { ULTS } from './ultimates.js';
import { ChargeReticle, FourCharge, handMotion, handPlace, inCone, groundAt, groundShock } from './moves.js';
import { clamp } from '../core/util.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _o = new THREE.Vector3(), _q = new THREE.Quaternion();
const C = {
  strikeSpeed: 2.6, strikeDir: 1.4, strikeCd: 0.45, strikeDmg: 40, strikeRange: 2.4, strikeCone: 55, // Shield Strike
  guardDrain: 4, // Shield Guard (energy per second)
  rushFwd: 2.4, rushCd: 3, rushCost: 15, rushSpeed: 20, rushTime: 0.38, rushDmg: 45, // Shield Rush
  charge: 1.1, spread: 0.35, outSpeed: 1.2, standDmg: 120, standR: 14, // Last Stand (now the opening burst of God's Arsenal)
  // (0.27.4: the lightning reaches much further: Thunder Wave 14 -> 24 m and wider, Storm Breaker 10 -> 16 m, the opening burst 9 -> 14 m, and the
  // storm itself now strikes: every stormEvery seconds a bolt from the sky hits the nearest demon within stormR that you could see)
  arsenal: 14, waveSpeed: 2.6, waveCd: 0.8, waveDmg: 75, waveRange: 24, waveCone: 56, slamSpeed: 1.5, slamCd: 1.6, slamDmg: 100, slamR: 16, stormR: 30, stormEvery: 1.1, stormDmg: 70, // Thunder Wave, Storm Breaker, the storm
  assistCone: 14, assistMax: 5, steerCone: 10, steerRate: 14, steerRange: 28, // Shield Throw aim assist (0.27.4), in degrees and degrees a second: a small nudge, never a lock
  divine: 0.5, divineR: 1.15, boltMul: 3, boltRange: 60, // Divine Protection
  throwBack: 0.12, throwSpeed: 2, throwFull: 3.4, // Shield Throw (0.24): pull the arm back this far (m), then let go of the grip with the hand moving forward at least this fast (m/s); throwFull = a full-strength throw
};
const LHEX = 0xbfe6ff, HM = 0; // lightning colour; the hammer hand (the one without the shield)

const SH = 1; // the shield arm: 1 = right (0 = left)
export class Bastion extends KitHero {
  constructor(g, id) {
    super(g, id); this.shieldMesh = buildShield(this.spec); this.shieldMesh.position.set(-SHIELD_AT.x, SHIELD_AT.y, 0); this.shieldMesh.rotation.y = Math.PI; this.hands[SH].mesh.add(this.shieldMesh); // on the right arm, as the player asked
    this.barrier = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.01, 6), glowMat(this.pal.glow, 0.28, THREE.DoubleSide)); this.barrier.rotation.z = Math.PI / 2; this.barrier.visible = false; this.barrier.renderOrder = 19; this.shieldMesh.add(this.barrier);
    this.shieldCharge = 0; this.lastPlant = -9; this.blocking = false; this.inFortress = 0; this.basic.noTrigger = true; // (the shield hand's trigger is Shield Strike / Rush now)
    this.strikeCd = 0; this.rushCd = 0; this.rushT = 0; this.rushDir = new THREE.Vector3(); this.rushHit = new Set(); this.four = new FourCharge(this, C.charge); this.spread0 = 0; this.reticle = null; this.m = {};
    this.strikes = 0; this.rushes = 0; this.stands = 0;
    this.hammer = buildHammer(this.spec); this.hammer.position.set(-HOLD.x, HOLD.y, 0); this.hammer.visible = false; this.hands[HM].mesh.add(this.hammer); // God's Arsenal: there only while it runs
    this.cock = null; this.pl = {}; this.m3 = {}; this.throws = 0; this.lastThrow = null;
    this.arsenalT = 0; this.waveCd = 0; this.slamCd = 0; this.hamTouch = false; this.m2 = {}; this.waves = 0; this.slams = 0; this.boltsBack = 0;
  }
  get customUlt() { return true; } // Last Stand is the all-four gesture (tick), not hold-Y
  get ultHint() { return 'all 4, then arms out'; }
  enter() { super.enter(); if (!this.reticle) this.reticle = new ChargeReticle(this.g, this.pal.glow); }
  exit() { super.exit(); if (this.reticle) { this.reticle.dispose(); this.reticle = null; } }
  propMesh() { return buildShield(this.spec); }
  setPropHeld(hand, v) { if (hand === SH) this.shieldMesh.visible = v; }
  dispose() { super.dispose(); this.shieldMesh.geometry.dispose(); this.hammer.geometry.dispose(); }
  /** Unbreakable: a full meter doubles the next Shield Strike, Rush or Ricochet Throw (and stuns longer). */
  consumeShieldCharge() { if (this.shieldCharge >= 100) { this.shieldCharge = 0; this.g.sfx.play('confirm', null, 0.6, 1.3); return 2; } return 1; }
  blocked(d) {
    const was = this.shieldCharge >= 100; this.shieldCharge = Math.min(100, this.shieldCharge + d * 2.2);
    if (!was && this.shieldCharge >= 100) { this.g.sfx.play('charge', null, 0.6, 1.2); this.g.input.pulse(SH, 1, 100); this.g.player.addUlt(15); this.g.hud && this.g.hud.toast('UNBREAKABLE: next strike hits double', this.pal.glow, 1.4); }
  }
  hudMeter() { const a = this.arsenalT > 0 ? `ARSENAL ${Math.ceil(this.arsenalT)}s  ` : ''; return { label: a + (this.shieldCharge >= 100 ? 'UNBREAKABLE' : `Defense ${Math.round(this.shieldCharge)}%`), frac: this.shieldCharge / 100, hex: this.pal.glow }; }
  hudRows() {
    if (this.arsenalT > 0) return [
      { key: 'L trig+swing', label: 'Thunder Wave', frac: 1 - Math.max(0, this.waveCd) / C.waveCd, cost: 0 },
      { key: 'L trig+slam', label: 'Storm Breaker', frac: 1 - Math.max(0, this.slamCd) / C.slamCd, cost: 0 },
      { key: 'Shield', label: 'DIVINE PROTECTION', frac: this.arsenalT / C.arsenal, cost: 0 },
    ];
    return [
      { key: 'R trig+bash', label: 'Shield Bash', frac: 1 - Math.max(0, this.strikeCd) / C.strikeCd, cost: 0 },
      { key: 'R grip', label: this.blocking ? 'BLOCKING' : 'Shield Block', frac: this.g.player.energy / this.g.player.maxEnergy, cost: 0 },
      { key: 'R grip+trig', label: 'Shield Rush', frac: 1 - Math.max(0, this.rushCd) / C.rushCd, cost: C.rushCost },
    ];
  }
  handPose(i) { return i === SH && this.basic.inHand ? 'fist' : i === HM && this.arsenalT > 0 ? 'grip' : super.handPose(i); }
  tick(dt) {
    super.tick(dt); const g = this.g, P = g.player, inp = g.input, L = inp.hands[SH]; this.strikeCd -= dt; this.rushCd -= dt;
    if (P.contacts && P.contacts[SH] && P.contacts[SH].glued) this.lastPlant = g.time;
    this.four.update(dt, true); const all4 = this.four.held, shield = this.basic.inHand && g.rig.hands[SH].present && !P.dead;
    if (all4) this.standGesture(); else this.spread0 = 0;
    // Shield Guard: hold the shield hand's grip (and not a Rush thrust) and the barrier is up while you have energy
    this.blocking = shield && !all4 && (this.rushT > 0 || (L.gripHeld && !L.triggerHeld && P.energy > 0.5));
    if (this.blocking && this.rushT <= 0) P.energy = Math.max(0, P.energy - C.guardDrain * (1 - this.mod('s3')) * dt);
    if (shield && !all4 && this.rushT <= 0) { this.shieldStrike(); this.shieldRush(); }
    this.throwGesture(all4);
    if (this.rushT > 0) this.rushTick(dt);
    if (this.arsenalT > 0) this.arsenalTick(dt, all4);
    if (this.reticle) this.reticle.update(all4, this.four.k, P.ult >= 100, this.four.armed);
    this.barrier.visible = this.blocking && this.shieldMesh.visible; if (this.barrier.visible) this.barrier.scale.set(0.85, 1, 0.85);
    if (this.shieldCharge >= 100 && Math.random() < 0.3 && this.shieldMesh.visible) { this.shieldMesh.getWorldPosition(_c); g.fx.sparkAt(_c.x, _c.y, _c.z, (Math.random() - 0.5), Math.random(), (Math.random() - 0.5), this.pal.glow, 0.05, 0.3, 0, 1); }
    if (!shield) return;
    // the shield face is a real blocker: any enemy shot that crosses it bounces back
    this.shieldMesh.updateMatrixWorld(true); const c = this.shieldMesh.getWorldPosition(_c); const n = _n.set(-1, 0, 0).applyQuaternion(this.shieldMesh.getWorldQuaternion(_q)); const div = this.arsenalT > 0, r = div ? C.divineR : this.blocking ? 0.85 : SHIELD_AT.r + 0.08;
    g.projectiles.near(c, r + 3, 'e', (s) => {
      // (0.20: the shield catches a shot up to a frame's flight ahead of its face, at least 0.3 m. Before, with the shield held close to the chest, the shot reached your body's own hit sphere first and the block never happened)
      const d0 = _a.copy(s.prev).sub(c).dot(n), d1 = _b.copy(s.p).sub(c).dot(n), lead = Math.max(0.3, -s.v.dot(n) / 60); if (!(d0 > -0.05 && d1 < 0.15 + lead && s.v.dot(n) < 0)) return;
      const k = clamp(d0 / Math.max(1e-4, d0 - d1), 0, 1); _a.copy(s.prev).lerp(s.p, k); const lat = _b.copy(_a).sub(c); lat.addScaledVector(n, -lat.dot(n)); if (lat.length() > r) return;
      _d.copy(s.v).addScaledVector(n, -2 * s.v.dot(n)).multiplyScalar(this.blocking ? 1.3 : 1); this.blocked(s.dmg || 8);
      if (div) this.boltBack(s, _a, _d); else g.projectiles.reflect(s, _d, this.blocking ? 2 : 1.2);
      g.fx.burst(_a, this.pal.glow, 10, 4, 0.06, 0.3); g.sfx.play('click', _a, 0.9, 0.6); g.input.pulse(SH, 0.9, 60);
    });
  }
  /** Divine Protection: a shot the shield caught is swallowed and goes back as a lightning bolt, at whoever stands along the bounce (else the nearest enemy). */
  boltBack(s, at, dir) {
    const g = this.g, dmg = (s.dmg || 8) * C.boltMul * this.pow(this.ult); g.projectiles.kill(s);
    const e = this.pickEnemy(at, _b.copy(dir).normalize(), C.boltRange, 35, false) || g.enemies.nearest(at, C.boltRange);
    if (e) { g.fx.bolt(at, e.pos, { r: 0.035, hex: LHEX, jag: 0.16, seg: 10, branches: 1, life: 0.3 }); strike(this, e, dmg, e.pos, el('lightning')); g.fx.flash(e.pos, LHEX, 1.6, 0.15); }
    else g.fx.bolt(at, _c.copy(at).addScaledVector(_b, 12), { r: 0.03, hex: LHEX, jag: 0.2, seg: 8, life: 0.25 });
    g.sfx.play('zap', at, 0.8, 1.3); this.boltsBack++;
  }
  /** God's Arsenal running: the hammer hand's trigger turns a swing into Thunder Wave and a slam on the ground into Storm Breaker. */
  arsenalTick(dt, all4) {
    const g = this.g, P = g.player; this.arsenalT -= dt; this.waveCd -= dt; this.slamCd -= dt; this.stormT = (this.stormT ?? 0.6) - dt;
    if (this.stormT <= 0 && this.arsenalT > 0) { const SR = C.stormR + 4 * this.mod('storm'); this.stormT = C.stormEvery / (1 + 0.12 * this.mod('storm')); let best = null, bd = SR; // the storm strikes the nearest demon in reach that no wall hides
      g.enemies.inRadius(P.c, SR, (e, d) => { if (!e.passive && d < bd && g.collision.clear(g.rig.head.x, g.rig.head.y, g.rig.head.z, e.pos.x, e.pos.y, e.pos.z)) { best = e; bd = d; } }, false);
      if (best) { const at = best.pos.clone(); g.fx.bolt(_c.copy(at).setY(at.y + 34), at, { r: 0.07, hex: 0xffffff, jag: 0.45, seg: 12, branches: 2, life: 0.3 }); g.fx.bolt(_c.copy(at).setY(at.y + 34), at, { r: 0.16, hex: LHEX, jag: 0.45, seg: 12, life: 0.22, alpha: 0.5 }); g.fx.flash(at, 0xffffff, 3.2, 0.14); g.fx.ring(_c.copy(at).setY(at.y - best.radius * 0.8), _a.set(0, 1, 0), LHEX, 3, 0.35);
        g.sfx.play('thunder', at, 0.7, 1.25); strike(this, best, C.stormDmg * this.pow(this.ult), at, el('lightning'), { knock: _a.set(0, 4, 0) }); if (best.alive) best.stunFor(0.5); this.storms = (this.storms || 0) + 1; } }
    if (this.arsenalT <= 0) { this.arsenalT = 0; this.hammer.visible = false; g.hud && g.hud.toast('The arsenal fades', this.pal.glow, 1); g.sfx.play('deny', null, 0.25, 0.6); return; }
    const h = g.input.hands[HM], w = g.rig.hands[HM], c = P.contacts && P.contacts[HM], touch = !!(c && c.touch); this.hammer.visible = w.present;
    if (w.present && h.triggerHeld && !all4 && !P.dead) {
      const m = handMotion(g, HM, this.m2), down = -w.rel.y;
      if (touch && !this.hamTouch && c.n.y > 0.55 && down > C.slamSpeed && this.slamCd <= 0) this.stormBreaker();
      else if (!touch && this.waveCd <= 0 && m.sp > C.waveSpeed && down < m.sp * 0.6 && (m.fwd > 1.4 || Math.abs(m.out) > 1.4)) this.thunderWave();
    }
    this.hamTouch = touch;
    if (Math.random() < 0.25 && w.present) { this.hammer.getWorldPosition(_c); g.fx.bolt(_c, _a.copy(_c).add(_b.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.5)), { r: 0.01, hex: LHEX, jag: 0.3, seg: 4, life: 0.1 }); }
  }
  /** Thunder Wave: a wide wave of lightning ahead of you, strongest up close. */
  thunderWave() {
    const g = this.g, w = g.rig.hands[HM]; this.waveCd = C.waveCd; const o = _o.copy(w.pos), dir = _d.copy(g.rig.headDir); dir.y *= 0.4; dir.normalize(); const E = el('lightning'), pw = C.waveDmg * this.pow(this.ult); let n = 0;
    inCone(g, o, dir, C.waveRange, C.waveCone, (e, d) => { strike(this, e, pw * (1 - 0.4 * Math.min(1, d / C.waveRange)), e.pos, E, { knock: _a.copy(dir).multiplyScalar(11).setY(4) }); if (e.alive) e.stunFor(0.6); g.fx.bolt(o, e.pos, { r: 0.03, hex: LHEX, jag: 0.15, seg: 9, branches: 1, life: 0.25 }); n++; });
    _n.set(-dir.z, 0, dir.x); for (let k = -2; k <= 2; k++) g.fx.bolt(o, _c.copy(o).addScaledVector(dir, C.waveRange * 0.8).addScaledVector(_n, k * C.waveRange * 0.42), { r: 0.022, hex: k ? LHEX : 0xffffff, jag: 0.2, seg: 10, life: 0.22 });
    for (const q of [1.5, 4, 7.5, 12, 17]) g.fx.ring(_c.copy(o).addScaledVector(dir, q), dir, q > 10 ? 0xffffff : LHEX, 1 + q * 0.7, 0.3 + q * 0.012);
    g.fx.flash(o, LHEX, 2, 0.12); g.sfx.play('thunder', o, 0.8, 1.3); g.sfx.play('zap', o, 0.8, 0.8); g.input.pulse(HM, 1, 110); g.player.shake = Math.max(g.player.shake, 0.4); this.waves++; this.lastWave = n;
  }
  /** Storm Breaker: slam the hammer onto the ground and a ring of lightning rolls outward from it. */
  stormBreaker() {
    const g = this.g, P = g.player; this.slamCd = C.slamCd; const at = groundAt(g, P.lastHand[HM], _o).clone();
    groundShock(this, at, C.slamR, C.slamDmg * this.pow(this.ult), { el: el('lightning'), up: 8, out: 13, stun: 1, chunks: 5, hex: LHEX, dust: 0xcfe6ff });
    g.fx.bolt(_c.copy(at).setY(at.y + 30), at, { r: 0.06, hex: 0xffffff, jag: 0.5, seg: 12, branches: 2, life: 0.3 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.random() * 0.3; g.fx.bolt(_c.copy(at).setY(at.y + 0.25), _a.set(at.x + Math.cos(a) * C.slamR, at.y + 0.25, at.z + Math.sin(a) * C.slamR), { r: 0.025, hex: LHEX, jag: 0.25, seg: 9, life: 0.3 }); }
    g.fx.ring(_c.copy(at).setY(at.y + 0.1), _a.set(0, 1, 0), 0xffffff, C.slamR * 1.3, 0.55); g.fx.ring(_c, _a, LHEX, C.slamR, 0.4); g.fx.flash(at, 0xffffff, 6, 0.2);
    g.enemies.inRadius(at, C.slamR, (e) => { if (!e.passive) g.fx.bolt(_c.copy(e.pos).setY(e.pos.y + 26), e.pos, { r: 0.04, hex: 0xffffff, jag: 0.4, seg: 10, branches: 1, life: 0.28 }); }, false);
    g.sfx.play('thunder', at, 1, 0.9); g.input.pulse(HM, 1, 160); P.shake = Math.max(P.shake, 0.8); this.slams++;
  }
  /**
   * Shield Throw (0.24, in place of the A button): hold the shield hand's grip (which is also Shield Block), pull your arm back, swing it
   * forward and let go of the grip. The shield flies the way your hand was moving, faster for a faster swing, bounces through up to five
   * enemies and comes back. Letting go without having pulled back, or with a slow hand, just lowers the block.
   */
  throwGesture(all4) {
    const g = this.g, h = g.input.hands[SH], w = g.rig.hands[SH]; if (!w.present || all4 || g.player.dead) { this.cock = null; return; }
    if (h.gripHeld && !h.triggerHeld && this.basic.inHand && this.rushT <= 0) {
      const f = handPlace(g, SH, this.pl).fwd, K = this.cock || (this.cock = { max: f, back: false, v: new THREE.Vector3(), sp: 0 }); K.max = Math.max(K.max, f); if (K.max - f > C.throwBack) K.back = true;
      const m = handMotion(g, SH, this.m3); K.sp = Math.max(K.sp * 0.8, m.fwd > 0.5 ? m.sp : 0); if (m.fwd > 0.5 && m.sp > 1) K.v.copy(w.rel); // (the best forward speed of the last few frames: the hand is often already slowing as the finger lets go)
      return;
    }
    const K = this.cock; this.cock = null; if (!K || !K.back || h.gripHeld || h.triggerHeld || K.sp < C.throwSpeed || !this.basic.inHand) return;
    const a = this.specials[0]; if (!this.tryUse(a.key, a.cd ?? 7, a.cost ?? 20)) return;
    const power = clamp(K.sp / C.throwFull, 0.75, 1.4); this.blocking = false;
    this.nudge(K.v);
    if (this.basic.launch({ dir: K.v, noAim: true, steer: { cone: C.steerCone, rate: C.steerRate * Math.PI / 180, range: C.steerRange }, bounces: (a.bounces || 5) + this.mod('bounces'), dmg: a.dmg, mul: this.consumeShieldCharge(), power })) { this.throws++; this.lastThrow = { sp: +K.sp.toFixed(2), power: +power.toFixed(2), dir: K.v.clone().normalize().toArray().map((x) => +x.toFixed(2)) }; }
  }
  /** 0.27.4, a little help with the throw: if a demon is within assistCone degrees of the way the hand was going, the throw is turned toward it by
   *  at most assistMax degrees. The arm still decides where it goes; a throw that is well off still misses. */
  nudge(v) {
    const g = this.g, sp = v.length(); if (sp < 1e-3) return; const d = _d.copy(v).multiplyScalar(1 / sp), e = this.pickEnemy(g.rig.hands[SH].pos, d, 60, C.assistCone, false); this.lastNudge = 0; if (!e) return;
    const to = _a.copy(e.pos).sub(g.rig.hands[SH].pos).normalize(), ang = Math.acos(clamp(d.dot(to), -1, 1)); if (ang < 1e-4) return;
    const t = Math.min(1, (C.assistMax * Math.PI / 180) / ang); d.lerp(to, t).normalize(); v.copy(d).multiplyScalar(sp); this.lastNudge = +(Math.min(ang, C.assistMax * Math.PI / 180) * 180 / Math.PI).toFixed(1); this.nudges = (this.nudges || 0) + 1;
  }
  /** Where the shield face is and which way it faces (out of the forearm). */
  shieldAt(out) { this.shieldMesh.updateMatrixWorld(true); return this.shieldMesh.getWorldPosition(out); }
  /** Shield Strike: the shield hand's trigger (no grip) and swing the shield out or forward fast: bash everything in front of it. */
  shieldStrike() {
    const g = this.g, h = g.input.hands[SH], w = g.rig.hands[SH]; if (!h.triggerHeld || h.gripHeld || this.strikeCd > 0) return;
    const m = handMotion(g, SH, this.m); if (m.sp < C.strikeSpeed || (m.fwd < C.strikeDir && m.out < C.strikeDir)) return;
    this.strikeCd = C.strikeCd; const dir = _d.copy(w.rel).normalize(), o = this.shieldAt(_o), mul = this.consumeShieldCharge(), E = el('force'); let hits = 0;
    inCone(g, o, dir, C.strikeRange, C.strikeCone, (e) => { strike(this, e, C.strikeDmg * mul * this.pow({ slot: 1 }), e.pos, E, { knock: _a.copy(dir).multiplyScalar(12).setY(3) }); if (e.alive) e.stunFor(mul > 1 ? 1.6 : 0.8); hits++; });
    g.fx.ring(_c.copy(o).addScaledVector(dir, 0.4), dir, this.pal.glow, 1.3, 0.25); g.fx.burst(o, this.pal.glow, hits ? 16 : 6, 5, 0.06, 0.3);
    g.sfx.play(hits ? 'stomp' : 'whoosh', o, hits ? 0.8 : 0.5, 1.4); g.input.pulse(SH, hits ? 1 : 0.4, 80); this.strikes++;
  }
  /** Shield Rush: the shield hand: grip + trigger and thrust the shield forward: you charge behind it. */
  shieldRush() {
    const g = this.g, P = g.player, h = g.input.hands[SH], w = g.rig.hands[SH]; if (!h.triggerHeld || !h.gripHeld || this.rushCd > 0 || P.energy < C.rushCost) return;
    const m = handMotion(g, SH, this.m); if (m.fwd < C.rushFwd) return;
    this.rushCd = C.rushCd; P.energy -= C.rushCost; this.rushT = C.rushTime; this.rushHit.clear(); this.rushMul = this.consumeShieldCharge();
    this.rushDir.copy(w.rel).setY(0); if (this.rushDir.lengthSq() < 1e-4) this.rushDir.copy(g.rig.headDir).setY(0); this.rushDir.normalize();
    P.clearContacts(); g.sfx.play('whoosh', null, 0.9, 0.8); g.fx.ring(this.shieldAt(_o), this.rushDir, this.pal.glow, 1.4, 0.3); g.input.pulse(SH, 1, 120); this.rushes++;
  }
  rushTick(dt) {
    const g = this.g, P = g.player; this.rushT -= dt; const o = this.shieldAt(_o), E = el('force');
    const hit = (e) => { if (this.rushHit.has(e)) return; this.rushHit.add(e); strike(this, e, C.rushDmg * this.rushMul * this.pow({ slot: 2 }), e.pos, E, { knock: _a.copy(this.rushDir).multiplyScalar(16).setY(5) }); if (e.alive) e.stunFor(this.rushMul > 1 ? 2 : 1); g.fx.burst(e.pos, this.pal.glow, 14, 5, 0.07, 0.3); g.sfx.play('stomp', e.pos, 0.8, 1.2); g.input.pulse(SH, 1, 90); };
    g.enemies.inRadius(o, 1.1, hit); g.enemies.inRadius(P.c, 0.9, hit);
    if (Math.random() < 0.5) g.fx.sparkAt(o.x, o.y, o.z, -this.rushDir.x * 3, Math.random(), -this.rushDir.z * 3, this.pal.glow, 0.06, 0.25, 0, 1);
  }
  /** All four held: when the crosshair is red, push both arms outward (hands apart, fast) to release Last Stand. */
  standGesture() {
    const g = this.g, rig = g.rig, L = rig.hands[0], R = rig.hands[1]; if (!L.present || !R.present || !this.four.armed) { this.spread0 = 0; return; }
    const d = L.pos.distanceTo(R.pos); if (!this.spread0) this.spread0 = d; this.spread0 = Math.min(this.spread0, d); // (bringing them in first is fine)
    const out0 = handMotion(g, SH, this.m).out, out1 = handMotion(g, 1, this.m).out;
    if (d - this.spread0 > C.spread && out0 > C.outSpeed && out1 > C.outSpeed) this.lastStand();
  }
  /** (Tools and tests call this directly; in play Last Stand is the armed all-four gesture.) */
  ultimate() { this.lastStand(); }
  lastStand() {
    const g = this.g, P = g.player; P.ult = 0; this.four.reset(); this.spread0 = 0; P.invuln = Math.max(P.invuln, 1); P.heal(P.maxHp * 0.25);
    const c = groundAt(g, P.c, _o); groundShock(this, c, C.standR, C.standDmg * this.pow(this.ult), { el: el('force'), out: 15, up: 6, stun: 1.2, chunks: 4, dust: 0xbfe8d8, pitch: 0.9 });
    g.fx.flash(P.c, this.pal.glow, 4, 0.35); g.fx.burst(P.c, this.pal.glow, 40, 9, 0.09, 0.6);
    this.live.push(ULTS.fortress(this, { dur: 4, radius: 8 })); // the dome that throws enemy shots back (and shields you inside it). 0.20: 4 s (was 8), the opening of God's Arsenal; after it Divine Protection is your cover
    g.sfx.play('ult', null, 1); g.input.pulse(0, 1, 250); g.input.pulse(1, 1, 250); P.shake = Math.max(P.shake, 0.6); this.stands++;
    this.arsenalT = C.arsenal + this.mod('arsenal'); this.waveCd = 0.3; this.slamCd = 0.3; this.hammer.visible = true; g.fx.bolt(_a.copy(P.c).setY(P.c.y + 30), g.rig.hands[HM].pos, { r: 0.05, hex: 0xffffff, jag: 0.5, seg: 12, branches: 2, life: 0.35 }); g.sfx.play('thunder', null, 0.9, 1.1); // the hammer arrives on a bolt
    g.hud && g.hud.toast("GOD'S ARSENAL", this.pal.glow, 1.6);
  }
  onDamage(d, src) { d = super.onDamage(d, src); if (this.arsenalT > 0) d *= C.divine; if (this.inFortress) d *= 1 - this.inFortress; if (this.blocking) { this.blocked(d * 0.75); d *= 0.25; } return d; }
  physics(h) {
    super.physics(h); if (this.rushT <= 0) return; const P = this.g.player; P.walkEnabled = false; P.maxSpeed = Math.max(P.maxSpeed, C.rushSpeed + 5);
    P.vel.x = this.rushDir.x * C.rushSpeed; P.vel.z = this.rushDir.z * C.rushSpeed; P.vel.y = Math.max(P.vel.y, 1);
  }
  /** Shield vault: a push that left the ground through the shield arm launches you higher. */
  onLaunch(v) { super.onLaunch(v); const g = this.g, P = g.player; if (g.time - this.lastPlant < 0.2 && v > 4) { P.vel.multiplyScalar(1.3); P.vel.y += 2.5; g.sfx.play('click', P.c, 0.7, 0.5); g.fx.ring(P.c, _a.set(0, 1, 0), this.pal.glow, 1.4, 0.3); } }
  cleanup() { super.cleanup(); this.blocking = false; this.rushT = 0; this.arsenalT = 0; this.hammer.visible = false; this.four.reset(); this.spread0 = 0; this.shieldMesh.visible = true; this.barrier.visible = false; if (this.reticle) this.reticle.update(false); }
}
