// 0.28: SEVEN NEW HEROES. Rift Runner, Mystic Warden, Chaos Weaver, Shadowclaw, Chaos Mercenary, Voidfang, Inferno Wraith.
// Their briefs gave the moves and no buttons, so all seven share ONE scheme (say if you want others):
//   TRIGGER                       the first base attack (bolts, a punch, claws, pistols)
//   GRIP (or A for Rift Dash)     the second (a blade in the hand, a shield, a whip, a telekinetic hold)
//   TRIGGER + GRIP on one hand    the charge attack: hold to charge, point, let go
//   Both grips + both triggers until the big crosshair is red (full meter), then thrust both hands forward: the ultimate
// Each ultimate is its named parts played one after another. Every look is the game's own design (heroes/sculpt.js).
// Everything a move does goes through strike(), the projectile pool and fx, so squads see it the way they see the older heroes.
import * as THREE from 'three';
import { KitHero } from './kithero.js';
import { el, handOrigin, aimDir } from './abilities.js';
import { strike, glowMat } from './powers.js';
import { ChargeReticle, FourCharge, handMotion } from './moves.js';
import { HOLD } from './rig.js';
import { clamp } from '../core/util.js';

const UP = new THREE.Vector3(0, 1, 0), HEAD_REST = 0.62;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3();
const lam = (hex) => new THREE.MeshLambertMaterial({ color: hex });
/** A blade for the hand: grip at the hand, the edge running forward and up. len metres; curve > 0 bends it like a cutlass. */
function buildBlade(len, hex, guard, curve = 0, glow = 0) {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(0.012, 0.05, len, 1, 1, 8); geo.translate(0, 0, -len / 2 - 0.06);
  if (curve) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const t = clamp(-p.getZ(i) / len, 0, 1); p.setY(i, p.getY(i) * (1 - 0.55 * t * t) + curve * t * t); } geo.computeVertexNormals(); }
  g.add(new THREE.Mesh(geo, lam(hex))); const gd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.022), lam(guard)); gd.position.z = -0.055; g.add(gd);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.15, 8).rotateX(Math.PI / 2), lam(0x1a1a1e)); hl.position.z = 0.02; g.add(hl);
  if (glow) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, len * 0.92).translate(0, -0.026, -len / 2 - 0.06), glowMat(glow, 0.9)); g.add(e); }
  g.position.set(0, HOLD.y, 0); g.rotation.x = 0.85; g.visible = false; g.userData.len = len + 0.06; return g;
}
function buildPistol(hex, glow) {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.19), lam(hex)); b.position.set(0, 0.03, -0.1); g.add(b);
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.1, 0.04), lam(0x1a1a1e)); h.position.set(0, -0.02, -0.02); h.rotation.x = 0.25; g.add(h);
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), glowMat(glow, 0.9)); m.position.set(0, 0.03, -0.2); g.add(m); g.position.set(0, HOLD.y, 0); g.visible = false; return g;
}

// =================================================================================================================== shared
export class Seven extends KitHero {
  constructor(g, id) {
    super(g, id); const glow = this.pal.glow;
    this.four = new FourCharge(this, 1.0); this.reticle = null; this.hm = [{}, {}]; this.chg = [0, 0]; this.seq = []; this.stack = 0; this.primed = false; this.spend = false; this.lastHitT = -9;
    this.orbs = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), glowMat(glow, 0.55)); m.position.set(0, HOLD.y, -0.12); m.visible = false; this.hands[i].mesh.add(m); return m; });
    this.fireT = [0, 0]; this.n = { ults: 0, charges: 0, a1: 0, a2: 0, primes: 0, bursts: 0 }; this.tips = [null, null]; this.tipPrev = [new THREE.Vector3(), new THREE.Vector3()]; this.tipHas = [false, false];
  }
  get customUlt() { return true; }
  get ultHint() { return 'all 4, then thrust both hands forward'; }
  get K() { return { charge: 1.0, stackMax: 0, stackHold: 4, chargeCost: 14 }; }
  enter() { super.enter(); if (!this.reticle) this.reticle = new ChargeReticle(this.g, this.pal.glow); }
  exit() { super.exit(); if (this.reticle) { this.reticle.dispose(); this.reticle = null; } }
  cleanup() { super.cleanup(); this.seq.length = 0; this.chg[0] = this.chg[1] = 0; for (const o of this.orbs) o.visible = false; this.stack = 0; this.primed = false; this.four.reset(); if (this.reticle) this.reticle.update(false); this.onCleanup && this.onCleanup(); }
  // ---- inputs
  trig(i) { return this.g.input.hands[i].triggerHeld; }
  grip(i) { return this.g.input.hands[i].gripHeld; }
  /** Hand i can act: it is there, you are alive, it is not holding on to the world, and you are not holding all four for the ultimate. */
  free(i) { const g = this.g; return g.rig.hands[i].present && !g.player.dead && !this.four.held && g.player.handFree(i); }
  only(i, what) { return this.free(i) && (what === 't' ? this.trig(i) && !this.grip(i) : this.grip(i) && !this.trig(i)); }
  /** A step in an ultimate: fn runs t seconds from now. */
  at(t, fn) { this.seq.push({ t, fn }); }
  // ---- the passive meter: hits fill it, a full one primes the next attack
  passiveDmg() { return super.passiveDmg() * (this.primed ? this.primeMul() : 1); }
  primeMul() { return 1; }
  gain(n = 1) { const M = this.K.stackMax; if (!M || this.primed) return; this.stack = Math.min(M, this.stack + n); if (this.stack >= M) this.prime(); }
  prime() { if (this.primed) return; this.primed = true; this.primedAt = this.g.time; this.n.primes++; this.g.sfx.play('confirm', null, 0.5, 1.4); this.g.input.pulse(0, 0.6, 80); this.g.input.pulse(1, 0.6, 80); }
  onHit(e, dealt, src) {
    super.onHit(e, dealt, src); this.lastHitT = this.g.time;
    if (this.primed) { if (!this.spend && this.g.time > this.primedAt) { this.spend = true; this.n.bursts++; this.primeBurst(e); } } else if (this.counts(src)) this.gain(1); // (the attack that fills the meter does not also spend it)
  }
  counts() { return true; }
  primeBurst() {}
  /** Damage through the usual path. slot: 1 and 2 base attacks, 3 the charge attack, 0 the ultimate. */
  hit(e, dmg, slot, at, E, knock = null) { return strike(this, e, dmg * this.pow(slot ? { slot } : { ult: true }), at || e.pos, E || el(this.def.basic.el), { knock }); }
  /** Everything within r of p: full damage at the middle, half at the edge, thrown outward. Returns how many were hurt. */
  area(p, r, dmg, slot, E, knock = 10, lift = 4) { let n = 0; const c = p.clone(); this.g.enemies.inRadius(c, r, (e, d) => { if (this.hit(e, dmg * (1 - 0.5 * clamp(d / r, 0, 1)), slot, e.pos, E, knock ? _e.copy(e.pos).sub(c).setY(0).normalize().multiplyScalar(knock).setY(lift).clone() : null) > 0) n++; }); return n; }
  /** Demons (not people, crystals or wrecks) within r of p, nearest first. */
  foes(p, r, max = 99, los = false) { const g = this.g, out = []; for (const e of g.enemies.list) { if (!e.alive || e.passive || e.invulnerable) continue; const d = e.pos.distanceTo(p); if (d > r + (e.radius || 0.6)) continue; if (los && !g.collision.clear(p.x, p.y, p.z, e.pos.x, e.pos.y, e.pos.z)) continue; out.push([d, e]); } return out.sort((a, b) => a[0] - b[0]).slice(0, max).map((q) => q[1]); }
  /** Drag a demon so that it lands at `to` (bosses and brutes are too heavy: they only take the damage). */
  pull(e, to, speed = 16) { if (!e.alive || e.heavy) return false; _e.copy(to).sub(e.pos); const d = _e.length(), t = clamp(d / speed, 0.25, 1.2); e.throwAt(new THREE.Vector3(_e.x / t, _e.y / t + 7.5 * t, _e.z / t), 0); return true; }
  /** A spot gap metres in front of you at chest height. */
  front(gap = 2.2) { const g = this.g; _f.copy(g.rig.headDir).setY(0); if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize(); return new THREE.Vector3().copy(g.player.c).addScaledVector(_f, gap); }
  /** Step through a rift: the head goes to (x, y, z), never under the ground or into a wall. */
  blink(x, y, z, hex = this.pal.glow) {
    const g = this.g, P = g.player, h = g.rig.head, col = g.collision, from = _a.copy(P.c).clone(); const gy = col.groundHeight(x, z, y + 1.5, 0); if (gy > -1e8) y = Math.max(y, gy + HEAD_REST);
    if (col.inside(x, y, z, 0.3)) return false;
    g.fx.flash(from, hex, 2.2, 0.16); g.fx.ring(from, UP, hex, 1.4, 0.25); P.teleportHead(x, y, z); P.vel.set(0, 0, 0); P.invuln = Math.max(P.invuln, 0.25);
    g.fx.flash(P.c, hex, 2.6, 0.18); g.fx.ring(P.c, UP, 0xffffff, 1.6, 0.22); g.fx.flashBeam(from, P.c, 0.05, hex, 0.16); g.sfx.play('whoosh', P.c, 0.8, 1.7); g.input.pulse(0, 0.5, 50); g.input.pulse(1, 0.5, 50); this.n.blinks = (this.n.blinks || 0) + 1; this.onBlink && this.onBlink(); return true;
  }
  /** Appear beside a demon, on the side you came from. */
  blinkTo(e, gap = 1.2) { const g = this.g, P = g.player; _d.copy(P.c).sub(e.pos).setY(0); if (_d.lengthSq() < 1e-4) _d.set(0, 0, 1); _d.normalize(); const r = (e.radius || 0.6) + gap; return this.blink(e.pos.x + _d.x * r, Math.max(e.pos.y - 0.25, 0), e.pos.z + _d.z * r); }
  /** A shot from hand i. */
  shoot(i, kind, speed, dmg, slot, o = {}) { const g = this.g, pos = handOrigin(this, i, _a), d = o.dir || aimDir(this, i, o.cone ?? 5, 80, _b); return g.projectiles.fire({ kind, pos, vel: _c.copy(d).multiplyScalar(speed), dmg: dmg * this.pow({ slot }), hex: o.hex || this.pal.glow, life: o.life || 2, ...o }); }
  /** fx from a callback outside the hero's own frame (a projectile landing): still shown to the squad. */
  shown(fn) { const fx = this.g.fx; fx.scope++; try { fn(); } finally { fx.scope--; } }
  /** A blade held in hand i strikes with its far end: where that is and how fast it is going (combat.js melee). */
  bladeTick(i, mesh, on, dt) {
    mesh.visible = on; if (!on) { this.tips[i] = null; this.tipHas[i] = false; return; }
    this.hands[i].group.updateMatrixWorld(true); const tip = _a.set(0, 0, -mesh.userData.len * 0.8).applyMatrix4(mesh.matrixWorld), prev = this.tipPrev[i], m = this.tips[i] || (this.tips[i] = { p: new THREE.Vector3(), dir: new THREE.Vector3(), sp: 0, r: 0.5 });
    if (this.tipHas[i] && dt > 1e-4) { m.dir.copy(tip).sub(prev).multiplyScalar(1 / dt).sub(this.g.player.vel); m.sp = m.dir.length() / (this.g.rig.size || 1); if (m.sp > 1e-3) m.dir.normalize(); } else m.sp = 0;
    m.p.copy(tip); prev.copy(tip); this.tipHas[i] = true;
  }
  meleePoint(i) { return this.tips[i]; }
  hudMeter() { const M = this.K.stackMax; return M ? { label: this.primed ? this.def.p.n.toUpperCase() + ': READY' : `${this.def.p.n} ${this.stack}/${M}`, frac: this.primed ? 1 : this.stack / M, hex: this.pal.glow } : null; }
  rows(a, b, c) { const P = this.g.player, k = Math.max(this.chg[0], this.chg[1]); return [{ key: a[0], label: a[1], frac: a[2] ?? 1, cost: 0 }, { key: b[0], label: b[1], frac: b[2] ?? 1, cost: 0 }, { key: 'Trig+Grip', label: k > 0 ? (k >= 1 ? c + ': FULL, LET GO' : `${c} ${Math.round(k * 100)}%`) : c, frac: k > 0 ? k : 1, cost: this.K.chargeCost }, { key: 'All 4', label: this.four.armed ? 'THRUST: ' + this.def.u.n.toUpperCase() + '!' : this.def.u.n, frac: Math.min(1, P.ult / 100), cost: 0 }]; }

  tick(dt) {
    super.tick(dt); const g = this.g, P = g.player;
    if (this.spend) { this.spend = false; this.primed = false; this.stack = 0; }
    if (this.stack && !this.primed && g.time - this.lastHitT > this.K.stackHold) this.stack = 0;
    this.four.update(dt, true);
    if (this.four.held && this.four.armed && g.rig.hands[0].present && g.rig.hands[1].present && handMotion(g, 0, this.hm[0]).fwd > 1.5 && handMotion(g, 1, this.hm[1]).fwd > 1.5) this.ultimate();
    for (let k = this.seq.length - 1; k >= 0; k--) { const s = this.seq[k]; s.t -= dt; if (s.t <= 0) { this.seq.splice(k, 1); if (!P.dead) s.fn(); } }
    if (!this.twoHandCharge) this.chargeTick(dt);
    this.fireT[0] -= dt; this.fireT[1] -= dt; this.heroTick(dt);
    if (this.reticle) this.reticle.update(this.four.held, this.four.k, P.ult >= 100, this.four.armed);
  }
  /** TRIGGER + GRIP on one hand: charge. Let either go: release(i, k) with k from 0.2 to 1. */
  chargeTick(dt) {
    const g = this.g, P = g.player;
    for (let i = 0; i < 2; i++) {
      const on = this.free(i) && this.trig(i) && this.grip(i) && !this.noCharge, o = this.orbs[i];
      if (on) { if (this.chg[i] === 0) g.sfx.play('charge', g.rig.hands[i].pos, 0.4, 1.2); this.chg[i] = Math.min(1, this.chg[i] + dt / this.K.charge); if (Math.random() < 0.3) g.input.pulse(i, 0.1 + this.chg[i] * 0.3, 20); }
      else if (this.chg[i] > 0) { const k = this.chg[i]; this.chg[i] = 0; if (k >= 0.2 && !this.four.held && !P.dead) { if (P.energy >= this.K.chargeCost) { P.energy -= this.K.chargeCost; this.n.charges++; g.input.pulse(i, 1, 120); this.release(i, k); } else g.sfx.play('deny', null, 0.3); } }
      o.visible = this.chg[i] > 0; if (o.visible) o.scale.setScalar(0.5 + this.chg[i] * 1.6 + 0.12 * Math.sin(g.time * 30));
    }
  }
  ultimate() { const g = this.g, P = g.player; P.ult = 0; this.four.reset(); this.n.ults++; this.chg[0] = this.chg[1] = 0; g.sfx.play('ult', null, 1); g.fx.flash(P.c, this.pal.glow, 5, 0.3); g.input.pulse(0, 1, 200); g.input.pulse(1, 1, 200); P.invuln = Math.max(P.invuln, 1); this.unleash(); }
  heroTick() {} release() {} unleash() {}
}

// =================================================================================================================== 1. RIFT RUNNER
export class RiftRunner extends Seven {
  constructor(g, id) { super(g, id); this.swords = [0, 1].map((i) => { const m = buildBlade(0.62, 0xc8d0e0, 0x8a5cff, 0.07, this.pal.glow); this.hands[i].mesh.add(m); return m; }); this.tp = 0; this.tpT = -9; this.tailT = 1; this.dashCd = 0; this.punchCd = 0; this.n.tail = 0; this.n.punch = 0; this.n.dash = 0; }
  get K() { return { charge: 0.9, stackMax: 0, stackHold: 4, chargeCost: 14, tpNeed: 3 }; }
  primeMul() { return 1.6 + this.mod('unpred'); }
  onBlink() { const g = this.g; if (this.primed) return; if (g.time - this.tpT > 6) this.tp = 0; this.tp++; this.tpT = g.time; if (this.tp >= this.K.tpNeed) { this.tp = 0; this.prime(); } }
  primeBurst(e) { this.g.fx.flash(e.pos, 0xffffff, 2.4, 0.16); this.g.fx.ring(e.pos, UP, this.pal.glow, 2, 0.25); }
  counts() { return false; }
  hudMeter() { return { label: this.primed ? 'UNPREDICTABLE: +60%' : `Unpredictable ${this.tp}/${this.K.tpNeed}`, frac: this.primed ? 1 : this.tp / this.K.tpNeed, hex: this.pal.glow }; }
  hudRows() { return this.rows(['Trig+punch', 'Shadow Punch', 1 - clamp(this.punchCd / 0.7, 0, 1)], ['A', 'Rift Dash', 1 - clamp(this.dashCd / 1.2, 0, 1)], 'Rift Strike'); }
  handPose(i) { return this.swords[i].visible ? 'hold' : this.trig(i) ? 'fist' : super.handPose(i); }
  meleeMul(i) { return this.tips[i] ? 1.5 * (1 + this.mod('s2')) : super.meleeMul(i); }
  onMelee(e, i, sp) { super.onMelee(e, i, sp); if (this.tips[i]) { const m = this.tips[i]; _a.copy(e.pos).addScaledVector(m.dir, -0.5); _b.copy(e.pos).addScaledVector(m.dir, 0.5); this.g.fx.flashBeam(_a, _b, 0.02, this.pal.glow, 0.16); this.n.a2++; } }
  heroTick(dt) {
    const g = this.g, P = g.player, inp = g.input, E = el('void'), R = this.mod('blink'); this.dashCd -= dt; this.punchCd -= dt;
    for (let i = 0; i < 2; i++) {
      this.bladeTick(i, this.swords[i], this.only(i, 'g'), dt);
      // Shadow Punch: a punch with the trigger held, toward a demon: step to it and hit it
      if (this.only(i, 't') && this.punchCd <= 0 && handMotion(g, i, this.hm[i]).sp > 2.6) {
        const dir = _c.copy(g.rig.hands[i].rel).normalize(), e = this.pickEnemy(g.rig.head, dir, 10 + R, 30, true);
        if (e && e.pos.distanceTo(P.c) > 2.2 && this.blinkTo(e, 0.9)) { this.punchCd = 0.7; this.n.punch++; this.n.a1++; this.hit(e, 34, 1, e.pos, E, dir.clone().multiplyScalar(8).setY(3)); g.fx.hitSplash(e.pos, true, this.pal.glow); g.sfx.play('hit', e.pos, 0.9, 0.8); }
      }
    }
    // Rift Dash: A (either hand): step the way you are looking
    if ((inp.right.aDown || inp.left.aDown) && this.dashCd <= 0 && !P.dead) {
      const h = g.rig.head, d = _c.copy(g.rig.headDir).normalize(), want = 8 + R, hit = g.collision.raycast(h.x, h.y, h.z, d.x, d.y, d.z, want + 0.8), go = hit ? Math.max(0, hit.t - 0.8) : want;
      if (go > 1 && this.blink(h.x + d.x * go, h.y + d.y * go, h.z + d.z * go)) { this.dashCd = 1.2; this.n.dash++; P.vel.copy(d).multiplyScalar(4); } else g.sfx.play('deny', null, 0.3);
    }
    // the tail: by itself, the nearest demon you can see within 5 m
    this.tailT -= dt;
    if (this.tailT <= 0) {
      const e = this.foes(P.c, 5, 1, true)[0];
      if (e) { this.tailT = 1.4; this.n.tail++; _a.copy(P.c).addScaledVector(g.rig.headDir, -0.35); _a.y -= 0.25; _b.copy(_a).lerp(e.pos, 0.5); _b.y += 0.9; g.fx.flashBeam(_a, _b, 0.035, this.pal.trim, 0.2); g.fx.flashBeam(_b, e.pos, 0.02, 0xffffff, 0.2); this.hit(e, 20, 2, e.pos, E, null); g.sfx.play('whoosh', e.pos, 0.5, 2.4); this.lastTail = e; }
      else this.tailT = 0.2;
    }
  }
  /** Rift Strike. */
  release(i, k) {
    const g = this.g, o = handOrigin(this, i, new THREE.Vector3()), d = aimDir(this, i, 9, 40, new THREE.Vector3()), R = 12 + 18 * k + this.mod('blink'), e = this.pickEnemy(o, d, R, 14, true); this.lastStrike = { k: +k.toFixed(2), hit: !!e };
    if (e) { if (this.blinkTo(e, 0.9)) { this.hit(e, 60 + 90 * k, 3, e.pos, el('void'), d.clone().multiplyScalar(14).setY(5)); g.fx.explosion(e.pos, 2.2, this.pal.glow); g.fx.ring(e.pos, d, 0xffffff, 2.4, 0.25); g.sfx.play('blast', e.pos, 0.9, 1.2); } return; }
    const h = g.rig.head, go0 = 6 + 8 * k, hit = g.collision.raycast(h.x, h.y, h.z, d.x, d.y, d.z, go0 + 0.8), go = hit ? Math.max(0, hit.t - 0.8) : go0; if (go > 1) this.blink(h.x + d.x * go, h.y + d.y * go, h.z + d.z * go);
  }
  /** Dimensional Chaos: Rift Blitz. */
  unleash() {
    const g = this.g, P = g.player, h = g.rig.head, home = h.clone(), T = this.foes(P.c, 18, 8, false); P.invuln = Math.max(P.invuln, T.length * 0.14 + 0.8); this.lastBlitz = { n: T.length, hits: 0 };
    T.forEach((e, k) => this.at(0.1 + k * 0.14, () => { if (!e.alive) return; this.blinkTo(e, 0.8); if (this.hit(e, 85, 0, e.pos, el('void'), _d.copy(e.pos).sub(P.c).setY(0).normalize().multiplyScalar(9).setY(4).clone()) > 0) this.lastBlitz.hits++; g.fx.hitSplash(e.pos, true, this.pal.glow); g.fx.ring(e.pos, UP, this.pal.trim, 2.2, 0.22); g.sfx.play('hit', e.pos, 1, 0.7); }));
    this.at(0.25 + T.length * 0.14, () => { this.blink(home.x, home.y, home.z, 0xffffff); g.fx.ring(P.c, UP, this.pal.glow, 6, 0.5); g.sfx.play('blast', P.c, 0.8, 1.5); });
  }
}

// =================================================================================================================== 2. MYSTIC WARDEN
export class MysticWarden extends Seven {
  constructor(g, id) {
    super(g, id); const glow = this.pal.glow;
    this.shields = [0, 1].map((i) => { const m = new THREE.Group(), d = new THREE.Mesh(new THREE.CircleGeometry(0.46, 28), glowMat(glow, 0.22, THREE.DoubleSide)), r = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 6, 36), glowMat(this.pal.trim, 0.95)), r2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.008, 6, 6), glowMat(glow, 0.9)); m.add(d, r, r2); m.userData.spin = r2; m.position.set(0, HOLD.y, -0.42); m.visible = false; this.hands[i].mesh.add(m); return m; });
    this.portals = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 8, 30), glowMat(this.pal.trim, 0.95)); m.position.set(0, HOLD.y, -0.7); m.visible = false; this.hands[i].mesh.add(m); return m; });
    this.redirT = 1; this.n.blocks = 0; this.n.redirects = 0;
  }
  get K() { return { charge: 1.1, stackMax: 0, stackHold: 4, chargeCost: 18 }; }
  hudMeter() { const cd = 3 - this.mod('redirect'); return { label: this.redirT <= 0 ? 'PORTAL: READY' : 'Portal', frac: 1 - clamp(this.redirT / cd, 0, 1), hex: this.pal.glow }; }
  hudRows() { return this.rows(['Trigger', 'Mystic Bolts'], ['Grip', 'Arcane Shield'], 'Portal Blast'); }
  handPose(i) { return this.shields[i].visible ? 'open' : this.trig(i) ? 'open' : super.handPose(i); }
  heroTick(dt) {
    const g = this.g, P = g.player; this.redirT -= dt;
    for (let i = 0; i < 2; i++) {
      if (this.only(i, 't') && this.fireT[i] <= 0 && P.energy >= 1.2) { this.fireT[i] = 0.2; P.energy -= 1.2; this.n.a1++; this.shoot(i, 'pulse', 46, 12, 1); g.sfx.play('repulsor', g.rig.hands[i].pos, 0.35, 1.6); g.input.pulse(i, 0.3, 25); }
      const sh = this.shields[i], on = this.only(i, 'g') && P.energy > 1, w = g.rig.hands[i]; sh.visible = on; this.portals[i].visible = this.chg[i] > 0; if (this.portals[i].visible) { this.portals[i].scale.setScalar(0.4 + this.chg[i] * 1.1); this.portals[i].rotation.z += dt * 6; }
      if (!on) continue; P.energy -= 4 * dt; sh.scale.setScalar(1 + this.mod('ward')); sh.userData.spin.rotation.z += dt * 2;
      // the disc is a real blocker: an enemy shot that crosses it is gone
      const n = w.dir, c = _a.copy(w.pos).addScaledVector(n, 0.42), r = 0.5 * (1 + this.mod('ward'));
      g.projectiles.near(c, r + 3, 'e', (s) => { const d0 = _b.copy(s.prev).sub(c).dot(n), d1 = _c.copy(s.p).sub(c).dot(n), lead = Math.max(0.3, -s.v.dot(n) / 60); if (!(d0 > -0.05 && d1 < 0.15 + lead && s.v.dot(n) < 0)) return;
        const k = clamp(d0 / Math.max(1e-4, d0 - d1), 0, 1), at = _b.copy(s.prev).lerp(s.p, k), lat = _c.copy(at).sub(c); lat.addScaledVector(n, -lat.dot(n)); if (lat.length() > r) return;
        g.fx.burst(at, this.pal.glow, 10, 4, 0.06, 0.3); g.fx.ring(at, n, this.pal.trim, 0.5, 0.18); g.sfx.play('click', at, 0.9, 0.7); g.input.pulse(i, 0.9, 60); g.projectiles.kill(s); this.n.blocks++; });
    }
    // Master of Dimensions: a shot about to hit you goes into a small portal and comes out at a demon
    if (this.redirT <= 0 && !P.dead) {
      let got = null; g.projectiles.near(P.c, 3.2, 'e', (s) => { if (!got && _a.copy(P.c).sub(s.p).dot(s.v) > 0) got = s; });
      if (got) { const at = got.p.clone(), back = got.v.clone().normalize().negate(), e = this.pickEnemy(at, back, 90, 45, false) || this.foes(P.c, 60, 1)[0], dmg = (got.dmg || 10) * 2.5; g.projectiles.kill(got); this.redirT = Math.max(0.5, 3 - this.mod('redirect')); this.n.redirects++;
        g.fx.ring(at, back, this.pal.trim, 0.7, 0.35); g.fx.ring(at, back, this.pal.glow, 0.45, 0.3); g.fx.flash(at, this.pal.glow, 1.4, 0.15); g.sfx.play('zap', at, 0.7, 1.5);
        if (e) { const o = _b.copy(e.pos).add(_c.set(0, 2.2, 0)); g.fx.ring(o, UP, this.pal.trim, 0.7, 0.35); g.projectiles.fire({ kind: 'pulse', pos: o, vel: _c.copy(e.pos).sub(o).normalize().multiplyScalar(30), dmg: dmg * this.dmgMul(), hex: this.pal.trim, life: 1.5, home: e, homeTurn: 8 }); this.lastRedirect = { to: e.kind, dmg: +dmg.toFixed(0) }; } }
    }
  }
  /** Portal Blast. */
  release(i, k) {
    const g = this.g, d = aimDir(this, i, 4, 60, new THREE.Vector3()), o = handOrigin(this, i, new THREE.Vector3()).addScaledVector(d, 0.7), hitW = g.collision.raycast(o.x, o.y, o.z, d.x, d.y, d.z, 45), len = hitW ? hitW.t : 45, end = o.clone().addScaledVector(d, len), E = el('light'), w = 0.9; let n = 0;
    for (const e of g.enemies.list) { if (!e.alive) continue; const t = clamp(_a.copy(e.pos).sub(o).dot(d), 0, len); if (_b.copy(o).addScaledVector(d, t).distanceTo(e.pos) > w + (e.radius || 0.6)) continue; if (this.hit(e, 70 + 110 * k, 3, e.pos, E, d.clone().multiplyScalar(10).setY(3)) > 0) n++; }
    g.fx.ring(o, d, this.pal.trim, 1.1, 0.4); g.fx.ring(o, d, 0xffffff, 0.7, 0.3); g.fx.flashBeam(o, end, 0.2 + 0.2 * k, this.pal.glow, 0.3); g.fx.flashBeam(o, end, 0.07, 0xffffff, 0.34); g.fx.explosion(end, 2 + 2 * k, this.pal.glow); g.sfx.play('cannon', o, 1, 0.8); g.player.shake = Math.max(g.player.shake, 0.3); this.lastBlast = { k: +k.toFixed(2), n, len: +len.toFixed(1) };
  }
  /** Eye of Eternity: Mystic Vortex, Crimson Bind, Astral Barrage. */
  unleash() {
    const g = this.g, P = g.player, c = this.front(9); const gy = g.collision.groundHeight(c.x, c.z, c.y + 2, 0); c.y = (gy > -1e8 ? gy : c.y - 1) + 1.2; const E = el('light'), R = 16; this.lastUlt = { pulled: 0, bound: 0, shots: 0, at: [c.x, c.y, c.z] };
    for (let k = 0; k < 6; k++) this.at(k * 0.5, () => { g.fx.ring(c, UP, this.pal.glow, R * (1 - k / 8), 0.5); g.fx.ring(c, UP, this.pal.trim, 3, 0.5); g.fx.flash(c, this.pal.glow, 4, 0.3); g.sfx.play('zap', c, 0.6, 0.6 + k * 0.1);
      for (const e of this.foes(c, R)) { this.hit(e, 12, 0, e.pos, E, null); if (e.pos.distanceTo(c) > 1.8 && this.pull(e, c, 14)) this.lastUlt.pulled++; g.fx.flashBeam(e.pos, c, 0.02, this.pal.glow, 0.25); } });
    this.at(3.0, () => { g.fx.ring(c, UP, 0xff2a4a, R * 0.6, 0.6); g.sfx.play('crack', c, 0.9, 0.7); for (const e of this.foes(c, R)) { this.hit(e, 40, 0, e.pos, E, null); e.applyStatus('freeze', 3, 0, g.rig.head); e.stunFor(3); this.lastUlt.bound++; _a.copy(e.pos); _a.y -= (e.feetOff || 0.9) - 0.1; g.fx.ring(_a, UP, 0xff2a4a, 1.3, 2.6); g.fx.flashBeam(c, e.pos, 0.03, 0xff2a4a, 0.5); } });
    for (let k = 0; k < 10; k++) this.at(3.5 + k * 0.1, () => { const T = this.foes(c, R + 6), e = T.length ? T[k % T.length] : null, o = _a.copy(g.rig.head).add(_b.set(Math.cos(k * 2.4) * 1.6, 2 + (k % 3) * 0.4, Math.sin(k * 2.4) * 1.6));
      g.fx.flash(o, this.pal.trim, 1.2, 0.2); g.sfx.play('missile', o, 0.5, 1.4); this.lastUlt.shots++; g.projectiles.fire({ kind: 'porb', pos: o, vel: _c.copy(e ? e.pos : c).sub(o).normalize().multiplyScalar(26), dmg: 45 * this.pow({ ult: true }), hex: this.pal.trim, life: 3, home: e, homeTurn: 9, aoe: 2 }); });
  }
}

// =================================================================================================================== 3. CHAOS WEAVER
export class ChaosWeaver extends Seven {
  constructor(g, id) { super(g, id); this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), glowMat(this.pal.glow, 0.7)); this.ball.visible = false; g.scene.add(this.ball); this.surge = 0; this.tk = [null, null]; this.held = [null, null]; this.n.grips = 0; this.n.throws = 0; this.n.surges = 0; }
  get twoHandCharge() { return true; }
  get K() { return { charge: 2.0, stackMax: 8, stackHold: 4, chargeCost: 20 }; }
  primeMul() { return 1.5; }
  primeBurst(e) { const g = this.g, r = 3 + this.mod('unstable'), p = e.pos.clone(); this.shown(() => { g.fx.explosion(p, r, this.pal.glow); g.fx.ring(p, UP, 0xffffff, r, 0.3); }); g.sfx.play('explosion', p, 0.7, 1.3); this.area(p, r, 40, 1, el('chaos'), 7, 3); }
  dispose() { super.dispose(); this.g.scene.remove(this.ball); }
  onCleanup() { this.ball.visible = false; this.surge = 0; for (let i = 0; i < 2; i++) this.drop(i, false); }
  hudRows() { const r = this.rows(['Trigger', 'Crimson Bolts'], ['Grip', this.tk[0] || this.tk[1] ? 'HOLDING: SWING, LET GO' : 'Telekinetic Grip'], 'Chaos Surge'); r[2] = { key: '2 Trig', label: this.surge > 0 ? (this.surge >= 1 ? 'CHAOS SURGE: FULL' : `Chaos Surge ${Math.round(this.surge * 100)}%`) : 'Chaos Surge', frac: this.surge > 0 ? this.surge : 1, cost: this.K.chargeCost }; return r; }
  handPose(i) { return this.tk[i] ? 'claw' : this.trig(i) ? 'open' : super.handPose(i); }
  drop(i, thrown, v) {
    const t = this.tk[i], g = this.g; if (!t) return; this.tk[i] = null; this.held[i] = null;
    if (t.mesh) { g.destruct.toss(t.mesh, t.mesh.position, thrown ? v : _a.set(0, 0, 0), (p, I) => { this.shown(() => {}); this.area(p, I.blast, I.dmg * (1 + this.mod('grip')) * 0.5, 2, el('chaos'), 10, 6); }); }
    else if (t.e && t.e.alive) t.e.throwAt(thrown ? v.clone() : new THREE.Vector3(0, 1, 0), thrown ? 45 * (1 + this.mod('grip')) * this.pow({ slot: 2 }) : 0);
    if (thrown) { this.n.throws++; g.sfx.play('whoosh', g.rig.hands[i].pos, 0.9, 0.7); g.input.pulse(i, 0.9, 90); }
  }
  heroTick(dt) {
    const g = this.g, P = g.player, sz = g.rig.size || 1, L = g.rig.hands[0], R = g.rig.hands[1], both = this.free(0) && this.free(1) && this.trig(0) && this.trig(1) && !this.grip(0) && !this.grip(1), near = L.present && R.present && L.pos.distanceTo(R.pos) < (this.surge > 0 ? 0.75 : 0.42) * sz;
    // Chaos Surge: both triggers with the hands together: a ball grows between them; let go and it flies
    if (both && near) { if (this.surge === 0) g.sfx.play('charge', L.pos, 0.5, 0.9); this.surge = Math.min(1, this.surge + dt / this.K.charge); this.ball.visible = true; this.ball.position.copy(L.pos).lerp(R.pos, 0.5).addScaledVector(g.rig.headDir, 0.12); this.ball.scale.setScalar(0.6 + this.surge * 2.6 + 0.1 * Math.sin(g.time * 26)); if (Math.random() < 0.3) { g.input.pulse(0, 0.1 + this.surge * 0.3, 20); g.input.pulse(1, 0.1 + this.surge * 0.3, 20); } }
    else if (this.surge > 0) { const k = this.surge; this.surge = 0; this.ball.visible = false; if (k >= 0.15 && !this.four.held && !P.dead && P.energy >= this.K.chargeCost) { P.energy -= this.K.chargeCost; this.fireSurge(k); } }
    for (let i = 0; i < 2; i++) {
      const w = g.rig.hands[i];
      if (this.only(i, 't') && !(both && near) && this.surge === 0 && this.fireT[i] <= 0 && P.energy >= 1) { this.fireT[i] = 1 / 6; P.energy -= 1; this.n.a1++; this.shoot(i, 'porb', 44, 11, 1, { tag: 'bolt' }); g.sfx.play('zap', w.pos, 0.3, 1.8); g.input.pulse(i, 0.3, 25); }
      // Telekinetic Grip: point and hold the grip: it lifts and follows the hand; swing and let go to throw
      const t = this.tk[i], on = this.only(i, 'g') && P.energy > 1;
      if (!t && on && g.input.hands[i].gripDown) {
        const o = handOrigin(this, i, _a), d = aimDir(this, i, 8, 20, _b), e = this.pickEnemy(o, d, 20, 10, true, (q) => !q.heavy);
        if (e) { this.tk[i] = { e, dist: clamp(e.pos.distanceTo(o), 4, 12), t: 0, next: 0 }; this.n.grips++; g.sfx.play('grapple', e.pos, 0.6, 0.7); g.input.pulse(i, 0.8, 80); }
        else { const D = g.destruct; let best = null, bd = 2.2; if (D && D.cars) for (const rec of D.cars) { if (rec.dead || D.isSafe(rec)) continue; _c.set(rec.d.x, 1, rec.d.z).sub(o); const al = _c.dot(d); if (al < 2 || al > 20) continue; const off = _c.addScaledVector(d, -al).length(); if (off < bd) { bd = off; best = rec; } }
          if (best && g.collision.clear(o.x, o.y, o.z, best.d.x, 2.2, best.d.z)) { const m = D.take({ type: 'car', rec: best }, true, i); g.scene.add(m); m.position.set(best.d.x, 1, best.d.z); this.tk[i] = { mesh: m, dist: clamp(m.position.distanceTo(o), 6, 12), t: 0, next: 0 }; this.held[i] = m; this.n.grips++; g.sfx.play('grapple', m.position, 0.7, 0.5); g.input.pulse(i, 1, 110); } }
      } else if (t) {
        t.t += dt; P.energy -= 6 * dt; const tgt = _a.copy(w.pos).addScaledVector(w.dir, t.dist); tgt.y = Math.max(tgt.y, 1.6); const gone = t.e && !t.e.alive;
        if (t.mesh) { t.mesh.position.lerp(tgt, 1 - Math.exp(-6 * dt)); t.mesh.rotation.y += dt * 0.8; }
        else if (!gone) { t.next -= dt; if (t.next <= 0) { t.next = 0.2; t.e.throwAt(_b.copy(tgt).sub(t.e.pos).multiplyScalar(4).clampLength(0, 30).add(_c.set(0, 1.5, 0)).clone(), 0); } if (Math.random() < 0.5) g.fx.sparkAt(t.e.pos.x, t.e.pos.y, t.e.pos.z, 0, 1.5, 0, this.pal.glow, 0.08, 0.4, -1, 1); }
        if (g.time % 0.1 < dt) g.fx.flashBeam(w.pos, t.mesh ? t.mesh.position : t.e.pos, 0.012, this.pal.glow, 0.12);
        if (!on || gone || t.t > 5) { const sp = w.rel.length(), v = _d.copy(sp > 1.2 * sz ? w.rel : w.dir).normalize().multiplyScalar(clamp(10 + sp * 5 / sz, 12, 40)); this.drop(i, !gone, v.clone()); }
      }
    }
  }
  fireSurge(k) {
    const g = this.g, L = g.rig.hands[0], R = g.rig.hands[1], o = _a.copy(L.pos).lerp(R.pos, 0.5).addScaledVector(g.rig.headDir, 0.25).clone(), d = _b.copy(L.dir).add(R.dir).normalize().clone(), r = 2.5 + 4.5 * k, dmg = 60 + 120 * k; this.n.surges++; this.n.charges++; this.lastSurge = { k: +k.toFixed(2), r: +r.toFixed(1), n: -1 };
    g.sfx.play('cannon', o, 0.9, 0.7); g.fx.flash(o, this.pal.glow, 3, 0.2); g.input.pulse(0, 1, 120); g.input.pulse(1, 1, 120);
    g.projectiles.fire({ kind: 'porb', pos: o, vel: d.multiplyScalar(30), dmg: 0, hex: this.pal.glow, life: 3, scale: 1.5 + 2.5 * k, onHit: (e, p) => { const at = p.clone(); this.shown(() => { g.fx.explosion(at, r, this.pal.glow); g.fx.ring(at, UP, 0xffffff, r, 0.35); g.fx.ring(at, UP, this.pal.glow, r * 0.6, 0.3); }); g.sfx.play('explosion', at, 1, 0.9); this.lastSurge.n = this.area(at, r, dmg, 3, el('chaos'), 12, 6); this.lastSurge.at = [at.x, at.y, at.z]; } });
  }
  /** Reality Collapse: Chaos Storm, Telekinetic Prison, Reality Break. */
  unleash() {
    const g = this.g, P = g.player, E = el('chaos'); this.lastUlt = { storm: 0, held: 0, broke: 0 };
    this.at(0, () => { const c = P.c.clone(); g.fx.explosion(c, 13, this.pal.glow); g.fx.ring(c, UP, this.pal.glow, 13, 0.5); g.fx.ring(c, UP, 0xffffff, 8, 0.4); g.sfx.play('explosion', c, 1.2, 0.6); P.shake = Math.max(P.shake, 0.6); this.lastUlt.storm = this.area(c, 13, 110, 0, E, 12, 6); });
    this.at(0.6, () => { g.sfx.play('grapple', P.c, 0.9, 0.5); for (const e of this.foes(P.c, 16)) { e.applyStatus('lift', 2.6, 0, g.rig.head); e.stunFor(2.6); this.lastUlt.held++; g.fx.flashBeam(P.c, e.pos, 0.025, this.pal.glow, 0.5); _a.copy(e.pos); _a.y -= 0.6; g.fx.ring(_a, UP, this.pal.glow, 1.2, 2.4); } });
    this.at(3.2, () => { const c = P.c.clone(); g.fx.ring(c, UP, 0xffffff, 18, 0.5); g.fx.ring(c, UP, this.pal.glow, 18, 0.7); g.fx.flash(c, this.pal.glow, 7, 0.3); g.sfx.play('blast', c, 1.2, 0.6); P.shake = Math.max(P.shake, 0.7);
      for (const e of this.foes(c, 18)) { const away = _d.copy(e.pos).sub(c).setY(0).normalize(); if (this.hit(e, 120, 0, e.pos, E, away.clone().multiplyScalar(14).setY(6)) > 0) this.lastUlt.broke++; if (e.alive && !e.heavy) e.throwAt(away.clone().multiplyScalar(22).setY(8), 30 * this.pow({ ult: true })); } });
  }
}

// =================================================================================================================== 4. SHADOWCLAW
export class Shadowclaw extends Seven {
  constructor(g, id) { super(g, id); this.store = 0; this.guard = 0; this.guardCd = 0; this.soaked = 0; this.pounce = null; this.predT = 0; this.n.counters = 0; this.n.pounces = 0; }
  get K() { return { charge: 0.9, stackMax: 0, stackHold: 4, chargeCost: 12 }; }
  counts() { return false; }
  /** Stored kinetic energy makes a special up to twice as strong, and is spent. */
  kin() { const k = 1 + this.store / 100; this.usedStore = this.store; this.store = 0; return k; }
  hudMeter() { return { label: this.predT > 0 ? `PREDATOR MODE ${Math.ceil(this.predT)}s` : `Kinetic energy ${Math.round(this.store)}`, frac: this.predT > 0 ? 1 : this.store / 100, hex: this.pal.glow }; }
  hudRows() { return this.rows(['Trig+swipe', 'Kinetic Claws'], ['Cross grips', this.guard > 0 ? 'GUARDING: UNCROSS!' : 'Kinetic Counter', this.guard > 0 ? 1 - this.guard / 2.5 : 1 - clamp(this.guardCd / 3, 0, 1)], 'Pounce Strike'); }
  speedMul() { return super.speedMul() * (this.predT > 0 ? 1.35 : 1); }
  meleeMul(i) { return super.meleeMul(i) * (1 + this.mod('s1')) * (this.predT > 0 ? 1.5 : 1); }
  meleeCdMul() { return this.predT > 0 ? 0.6 : 0.85; }
  onMelee(e, i, sp) { super.onMelee(e, i, sp); this.n.a1++; }
  onDamage(d, src) { d = super.onDamage(d, src); if (this.guard > 0) { this.soaked += d * 0.7; d *= 0.3; this.g.fx.flash(this.g.player.c, this.pal.glow, 1.6, 0.12); } this.store = Math.min(100, this.store + d * (0.3 + this.mod('absorb'))); return d; }
  get noCharge() { return this.guard > 0; }
  heroTick(dt) {
    const g = this.g, P = g.player, rig = g.rig, sz = rig.size || 1; this.guardCd -= dt; if (this.predT > 0) { this.predT -= dt; if (Math.random() < 0.4) g.fx.sparkAt(P.c.x + (Math.random() - 0.5), P.c.y + (Math.random() - 0.5), P.c.z + (Math.random() - 0.5), 0, 1, 0, this.pal.glow, 0.06, 0.4, -1, 1); }
    // Kinetic Counter: both grips, wrists crossed. Uncross (or let go) for the burst
    _a.copy(rig.headDir).setY(0).normalize(); _b.crossVectors(_a, UP); const sideL = _c.copy(rig.hands[0].pos).sub(rig.head).dot(_b), sideR = _c.copy(rig.hands[1].pos).sub(rig.head).dot(_b);
    const crossed = rig.hands[0].present && rig.hands[1].present && this.grip(0) && this.grip(1) && !this.trig(0) && !this.trig(1) && !this.four.held && sideL > sideR + 0.04 * sz && !P.dead;
    if (crossed && this.guard === 0 && this.guardCd <= 0) { this.guard = 1e-3; this.soaked = 0; g.sfx.play('clank', P.c, 0.7, 1.2); g.input.pulse(0, 0.7, 70); g.input.pulse(1, 0.7, 70); }
    else if (this.guard > 0) { this.guard += dt; if (!crossed || this.guard > 2.5) this.counter(); }
    // a pounce in flight: the first demon you reach takes it
    if (this.pounce) { const Q = this.pounce; Q.t -= dt; g.fx.trail(P.c, this.pal.glow, 0.3, 0.25); const e = this.foes(P.c, 1.9 * sz, 1)[0];
      if (e) { this.hit(e, Q.dmg, 3, e.pos, el('force'), Q.dir.clone().multiplyScalar(16).setY(5)); g.fx.hitSplash(e.pos, true, this.pal.glow); for (let k = -1; k <= 1; k++) { _a.copy(e.pos).addScaledVector(UP, k * 0.12 + 0.5).addScaledVector(Q.dir, -0.3); _b.copy(_a).addScaledVector(UP, -1).addScaledVector(Q.dir, 0.6); g.fx.flashBeam(_a, _b, 0.018, this.pal.glow, 0.2); } g.sfx.play('hit', e.pos, 1, 0.7); P.vel.multiplyScalar(0.2); this.lastPounce.hit = e.kind; this.pounce = null; }
      else if (Q.t <= 0 || (P.grounded && Q.t < 0.6)) this.pounce = null; }
  }
  counter() { const g = this.g, P = g.player, t = this.guard, k = this.kin(), dmg = Math.min(190, 30 + this.soaked * 1.2) * k; this.guard = 0; this.guardCd = 3; if (t < 0.12) return; this.n.counters++; const c = P.c.clone();
    g.fx.ring(c, UP, this.pal.glow, 5, 0.3); g.fx.ring(c, UP, 0xffffff, 3, 0.22); g.fx.flash(c, this.pal.glow, 4, 0.2); g.fx.burst(c, this.pal.glow, 20, 8, 0.07, 0.4); g.sfx.play('blast', c, 0.9, 1.3); g.input.pulse(0, 1, 110); g.input.pulse(1, 1, 110); this.lastCounter = { soaked: +this.soaked.toFixed(1), dmg: +dmg.toFixed(0), n: this.area(c, 5, dmg, 2, el('force'), 12, 4) }; }
  /** Pounce Strike. */
  release(i, k) { const g = this.g, P = g.player, d = g.rig.hands[i].dir.clone(); if (d.y < 0.12) { d.y = 0.12; d.normalize(); } const kk = this.kin(); P.vel.copy(d).multiplyScalar(15 + 11 * k); this.pounce = { t: 1.0, dir: d, dmg: (55 + 85 * k) * kk }; this.n.pounces++; this.lastPounce = { k: +k.toFixed(2), kin: +kk.toFixed(2), hit: null }; g.sfx.play('whoosh', P.c, 1, 0.8); g.fx.ring(P.c, d, this.pal.glow, 1.6, 0.25); }
  /** Panther's Wrath: Shadow Rush, Kinetic Explosion, Predator Mode. */
  unleash() {
    const g = this.g, P = g.player, T = this.foes(P.c, 16, 6), E = el('force'); P.invuln = Math.max(P.invuln, T.length * 0.16 + 1); this.lastUlt = { rush: 0, boom: 0, store: Math.round(this.store) };
    T.forEach((e, k) => this.at(0.1 + k * 0.16, () => { if (!e.alive) return; this.blinkTo(e, 0.8); if (this.hit(e, 60, 0, e.pos, E, null) > 0) this.lastUlt.rush++; for (let q = -1; q <= 1; q++) { _a.copy(e.pos).add(_b.set(q * 0.12, 0.6, 0)); _c.copy(e.pos).add(_b.set(q * 0.12 + 0.3, -0.5, 0)); g.fx.flashBeam(_a, _c, 0.018, this.pal.glow, 0.2); } g.sfx.play('hit', e.pos, 0.9, 1.1); }));
    const t1 = 0.35 + T.length * 0.16;
    this.at(t1, () => { const c = P.c.clone(), dmg = 90 + this.store * 1.2; this.store = 0; g.fx.explosion(c, 9, this.pal.glow); g.fx.ring(c, UP, this.pal.glow, 9, 0.45); g.fx.ring(c, UP, 0xffffff, 5, 0.3); g.sfx.play('explosion', c, 1.1, 0.8); P.shake = Math.max(P.shake, 0.6); this.lastUlt.boom = this.area(c, 9, dmg, 0, E, 14, 5); });
    this.at(t1 + 0.3, () => { this.predT = 10 + this.mod('predator'); g.sfx.play('roar', P.c, 0.8, 1.5); g.fx.flash(P.c, this.pal.glow, 3, 0.3); });
  }
  onCleanup() { this.guard = 0; this.pounce = null; this.predT = 0; this.store = 0; }
}

// =================================================================================================================== 5. CHAOS MERCENARY
export class ChaosMerc extends Seven {
  constructor(g, id) { super(g, id); this.katanas = [0, 1].map((i) => { const m = buildBlade(0.78, 0xdfe4ea, 0xe0a81e, 0.03); this.hands[i].mesh.add(m); return m; }); this.pistols = [0, 1].map((i) => { const m = buildPistol(0x2a2c30, this.pal.glow); this.hands[i].mesh.add(m); return m; });
    this.bombs = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), lam(0x26282c)); const f = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), glowMat(0xff5a2a, 0.95)); f.position.y = 0.085; m.add(f); m.position.set(0, HOLD.y + 0.02, -0.1); m.visible = false; this.hands[i].mesh.add(m); return m; }); this.burst = [0, 0]; this.pause = [0, 0]; this.n.shots = 0; this.n.bombs = 0; }
  get K() { return { charge: 1.1, stackMax: 0, stackHold: 4, chargeCost: 16 }; }
  counts() { return false; }
  hudMeter() { const P = this.g.player; return { label: this.g.time - P.lastHit > 4 ? 'Healing fast' : 'Healing', frac: P.hp / P.maxHp, hex: 0x7dffa0 }; }
  hudRows() { return this.rows(['Trigger', 'Quick Draw'], ['Grip+swing', 'Dual Katanas'], 'Explosive Surprise'); }
  handPose(i) { return this.katanas[i].visible || this.pistols[i].visible || this.bombs[i].visible ? 'hold' : super.handPose(i); }
  meleeMul(i) { return this.tips[i] ? 1.6 * (1 + this.mod('s2')) : super.meleeMul(i); }
  onMelee(e, i, sp) { super.onMelee(e, i, sp); if (this.tips[i]) { const m = this.tips[i]; _a.copy(e.pos).addScaledVector(m.dir, -0.55); _b.copy(e.pos).addScaledVector(m.dir, 0.55); this.g.fx.flashBeam(_a, _b, 0.02, 0xffffff, 0.14); this.n.a2++; } }
  heroTick(dt) {
    const g = this.g, P = g.player;
    // Regenerative Healing: slow all the time, faster once you have not been hit for a while
    if (!P.dead && P.hp < P.maxHp) { const r = (g.time - P.lastHit > 4 ? 0.02 : 0.006) * (1 + this.mod('heal')); P.heal(P.maxHp * r * dt); this.healed = (this.healed || 0) + P.maxHp * r * dt; }
    for (let i = 0; i < 2; i++) {
      this.bladeTick(i, this.katanas[i], this.only(i, 'g'), dt); this.bombs[i].visible = this.chg[i] > 0; if (this.bombs[i].visible) this.bombs[i].scale.setScalar(0.7 + this.chg[i] * 0.9); this.orbs[i].visible = false;
      const draw = this.only(i, 't'); this.pistols[i].visible = draw; this.pause[i] -= dt;
      if (draw && this.fireT[i] <= 0 && this.pause[i] <= 0 && P.energy >= 0.8) { const N = 3 + this.mod('mag'); this.fireT[i] = 0.07; P.energy -= 0.8; this.n.shots++; this.n.a1++; this.shoot(i, 'bolt', 72, 9, 1, { cone: 4 }); g.sfx.play('shot', g.rig.hands[i].pos, 0.4, 1.5 + Math.random() * 0.2); g.input.pulse(i, 0.5, 20); if (++this.burst[i] >= N) { this.burst[i] = 0; this.pause[i] = 0.4; } }
      if (!draw) this.burst[i] = 0;
    }
  }
  /** Explosive Surprise: thrown the way the hand is moving (or pointing, if it is still). */
  release(i, k) {
    const g = this.g, P = g.player, w = g.rig.hands[i], sz = g.rig.size || 1, sp = w.rel.length() / sz, v = sp > 1.5 ? _a.copy(w.rel).normalize().multiplyScalar(clamp(sp * 3.2, 9, 30)).add(P.vel) : _a.copy(w.dir).multiplyScalar(13 + 7 * k).add(_b.set(0, 3, 0)), r = 3 + 3 * k, dmg = 70 + 110 * k, o = handOrigin(this, i, new THREE.Vector3()); this.n.bombs++; this.lastBomb = { k: +k.toFixed(2), r: +r.toFixed(1), n: -1 };
    g.sfx.play('whoosh', o, 0.8, 0.9);
    g.projectiles.fire({ kind: 'porb', pos: o, vel: v.clone(), dmg: 0, hex: 0xff7a2a, life: 5, grav: 14, scale: 0.8 + 0.6 * k, onHit: (e, p) => { const at = p.clone(); this.shown(() => { g.fx.explosion(at, r, 0xffa040); g.fx.ring(at, UP, 0xffffff, r, 0.3); g.fx.debrisAt(at, 0x444450, 8, 7, Math.max(0, at.y - 0.6)); }); g.sfx.play('explosion', at, 1.1, 0.9); if (at.distanceTo(g.rig.head) < 30) P.shake = Math.max(P.shake, 0.4); this.lastBomb.n = this.area(at, r, dmg, 3, el('fire'), 13, 6); this.lastBomb.at = [at.x, at.y, at.z]; } });
  }
  /** Maximum Mayhem: Blade Frenzy, Bullet Storm, Unpredictable Escape. */
  unleash() {
    const g = this.g, P = g.player; this.lastUlt = { frenzy: 0, shots: 0, escaped: false, stab: 0 }; P.invuln = Math.max(P.invuln, 3.8);
    for (let k = 0; k < 10; k++) this.at(k * 0.2, () => { const c = P.c.clone(), a = k * 1.3; this.lastUlt.frenzy += this.area(c, 4.5, 22, 0, el('force'), 4, 1); for (let q = 0; q < 2; q++) { const b = a + q * Math.PI; _a.copy(c).add(_b.set(Math.cos(b) * 0.6, 0.1, Math.sin(b) * 0.6)); _c.copy(c).add(_b.set(Math.cos(b + 1.1) * 4.5, -0.1, Math.sin(b + 1.1) * 4.5)); g.fx.flashBeam(_a, _c, 0.03, 0xffffff, 0.16); } g.fx.ring(c, UP, 0xffffff, 4.5, 0.2); g.sfx.play('whoosh', c, 0.7, 1.8 + (k % 3) * 0.2); });
    for (let wv = 0; wv < 2; wv++) this.at(2.1 + wv * 0.3, () => { const c = P.c.clone(); g.sfx.play('shot', c, 0.9, 0.9); g.fx.flash(c, this.pal.glow, 3, 0.15);
      for (let k = 0; k < 16; k++) { const a = (k + wv * 0.5) / 16 * 6.2832; g.projectiles.fire({ kind: 'bolt', pos: c, vel: _a.set(Math.cos(a), 0.02, Math.sin(a)).multiplyScalar(60), dmg: 26 * this.pow({ ult: true }), hex: this.pal.glow, life: 0.6 }); this.lastUlt.shots++; }
      for (const e of this.foes(c, 22, 10, true)) { g.projectiles.fire({ kind: 'bolt', pos: c, vel: _a.copy(e.pos).sub(c).normalize().multiplyScalar(70), dmg: 30 * this.pow({ ult: true }), hex: 0xffffff, life: 0.8 }); this.lastUlt.shots++; } });
    this.at(3.0, () => { const c = P.c.clone(); for (let k = 0; k < 10; k++) g.fx.puff(c.x + (Math.random() - 0.5) * 2, c.y + (Math.random() - 0.3) * 1.6, c.z + (Math.random() - 0.5) * 2, 0, 0.8, 0, 0x8a8f98, 1.4, 1.6, 2.4, 0.7); g.sfx.play('smoke', c, 0.9); this.stealthT = 1.2;
      const e = this.foes(c, 25, 99).sort((a, b) => b.hp - a.hp)[0]; if (!e) return;
      this.at(0.6, () => { if (!e.alive) return; _d.copy(e.pos).sub(P.c).setY(0); if (_d.lengthSq() < 1e-4) _d.set(0, 0, -1); _d.normalize(); const r = (e.radius || 0.6) + 1.1; if (this.blink(e.pos.x + _d.x * r, Math.max(e.pos.y - 0.25, 0), e.pos.z + _d.z * r, 0xc8ccd4)) { this.lastUlt.escaped = true; for (let k = 0; k < 6; k++) g.fx.puff(P.c.x + (Math.random() - 0.5), P.c.y + (Math.random() - 0.5), P.c.z + (Math.random() - 0.5), 0, 0.6, 0, 0x8a8f98, 1, 1.2, 2, 0.6); this.lastUlt.stab = Math.round(this.hit(e, 150, 0, e.pos, el('force'), _d.clone().multiplyScalar(-10).setY(4))); g.fx.hitSplash(e.pos, true, 0xffffff); g.sfx.play('hit', e.pos, 1, 0.6); } }); });
  }
}

// =================================================================================================================== 6. VOIDFANG
export class Voidfang extends Seven {
  constructor(g, id) { super(g, id); this.whipCd = [0, 0]; this.monsterT = 0; this.n.whips = 0; this.n.grabs = 0; }
  get K() { return { charge: 1.3, stackMax: 5, stackHold: 4, chargeCost: 16 }; }
  bodySize() { return this.monsterT > 0 ? 1.6 : 1; }
  passiveDmg() { return super.passiveDmg() * (this.monsterT > 0 ? 1.4 : 1); }
  reachMul() { return (this.primed ? 1.6 : 1) * (this.monsterT > 0 ? 1.25 : 1); }
  knockMul() { return (this.primed ? 2.2 : 1) * (this.monsterT > 0 ? 1.4 : 1); }
  meleeKnock() { return this.knockMul(); }
  meleeCdMul() { return 1.5; }
  meleeMul(i) { return super.meleeMul(i) * (1 + this.mod('s1')); }
  onMelee(e, i, sp) { super.onMelee(e, i, sp); this.n.a1++; }
  primeBurst(e) { this.g.fx.ring(e.pos, UP, this.pal.glow, 2.4, 0.25); this.g.fx.flash(e.pos, this.pal.glow, 2, 0.15); }
  hudMeter() { return this.monsterT > 0 ? { label: `MONSTER FORM ${Math.ceil(this.monsterT)}s`, frac: 1, hex: this.pal.glow } : super.hudMeter(); }
  hudRows() { return this.rows(['Trig+swipe', 'Symbiote Claws'], ['Grip+crack', 'Tendril Whip', 1 - clamp(Math.min(this.whipCd[0], this.whipCd[1]) / 0.8, 0, 1)], 'Tendril Launch'); }
  heroTick(dt) {
    const g = this.g, P = g.player, s = g.rig.size || 1; for (const gl of this.gloves) gl.scale.setScalar(s); if (this.arms) this.arms.scale = s; // (his hands and arms grow with him)
    if (this.monsterT > 0) { this.monsterT -= dt; if (Math.random() < 0.3) g.fx.sparkAt(P.c.x + (Math.random() - 0.5) * 1.6, P.c.y + (Math.random() - 0.5) * 1.6, P.c.z + (Math.random() - 0.5) * 1.6, 0, 1.4, 0, this.pal.glow, 0.08, 0.5, -1, 1); }
    for (let i = 0; i < 2; i++) { this.whipCd[i] -= dt; const w = g.rig.hands[i];
      // Tendril Whip: grip held, crack the hand: everything along the lash is hit
      if (this.only(i, 'g') && this.whipCd[i] <= 0 && handMotion(g, i, this.hm[i]).sp > 3) { this.whipCd[i] = 0.8; this.n.whips++; this.n.a2++; const d = _c.copy(w.rel).normalize().clone(), len = (8 + this.mod('reach')) * this.reachMul(), o = w.pos.clone(), end = o.clone().addScaledVector(d, len), kn = 9 * this.knockMul(); let n = 0;
        for (const e of g.enemies.list) { if (!e.alive) continue; const t = clamp(_a.copy(e.pos).sub(o).dot(d), 0, len); if (_b.copy(o).addScaledVector(d, t).distanceTo(e.pos) > 1.1 * s + (e.radius || 0.6)) continue; if (this.hit(e, 34, 2, e.pos, el('force'), d.clone().multiplyScalar(kn).setY(3)) > 0) n++; }
        _a.copy(o).lerp(end, 0.5).addScaledVector(UP, 0.5); g.fx.flashBeam(o, _a, 0.06, this.pal.glow, 0.2); g.fx.flashBeam(_a, end, 0.03, this.pal.glow, 0.24); g.fx.flash(end, this.pal.glow, 1.2, 0.12); g.sfx.play('whoosh', o, 0.9, 0.7); g.sfx.play('crack', end, 0.5, 1.6); g.input.pulse(i, 0.8, 70); this.lastWhip = { len: +len.toFixed(1), n }; }
    }
  }
  /** Tendril Launch: seize up to five in front of you and drag them in. */
  release(i, k) {
    const g = this.g, o = handOrigin(this, i, new THREE.Vector3()), d = aimDir(this, i, 6, 40, new THREE.Vector3()), R = (14 + 8 * k + this.mod('reach')) * this.reachMul(), cosA = Math.cos(22 * Math.PI / 180), to = this.front(2.4), T = []; this.n.grabs++;
    for (const e of this.foes(o, R, 99, true)) { if (_a.copy(e.pos).sub(o).normalize().dot(d) < cosA) continue; T.push(e); if (T.length >= 5) break; }
    let pulled = 0; T.forEach((e, q) => { _a.copy(o).lerp(e.pos, 0.5); _a.y += 0.6 + q * 0.15; g.fx.flashBeam(o, _a, 0.05, this.pal.glow, 0.3); g.fx.flashBeam(_a, e.pos, 0.035, this.pal.glow, 0.34); this.hit(e, 30 + 40 * k, 3, e.pos, el('force'), null); if (this.pull(e, _b.copy(to).add(_c.set((q - (T.length - 1) / 2) * 0.9, 0, 0)), 18)) pulled++; });
    if (!T.length) { const end = o.clone().addScaledVector(d, R); g.fx.flashBeam(o, end, 0.04, this.pal.glow, 0.25); }
    g.sfx.play('grapple', o, 1, 0.6); g.sfx.play('whoosh', o, 0.8, 0.6); this.lastLaunch = { k: +k.toFixed(2), n: T.length, pulled, reach: +R.toFixed(1) };
  }
  /** Symbiote Unleashed: Tendril Storm, Devouring Grip, Monster Form. */
  unleash() {
    const g = this.g, P = g.player, E = el('force'); this.lastUlt = { storm: 0, grip: null, form: false }; P.invuln = Math.max(P.invuln, 3);
    for (let k = 0; k < 8; k++) this.at(k * 0.3, () => { const c = P.c.clone(), back = _a.copy(c).addScaledVector(g.rig.headDir, -0.3).add(_b.set(0, 0.4, 0)).clone(); g.sfx.play('whoosh', c, 0.6, 0.8 + (k % 3) * 0.2); g.fx.ring(c, UP, this.pal.glow, 10, 0.28);
      const T = this.foes(c, 10); for (const e of T) { if (this.hit(e, 24, 0, e.pos, E, _d.copy(e.pos).sub(c).setY(0).normalize().multiplyScalar(3).setY(1.5).clone()) > 0) this.lastUlt.storm++; _c.copy(back).lerp(e.pos, 0.5); _c.y += 1.2; g.fx.flashBeam(back, _c, 0.04, this.pal.glow, 0.2); g.fx.flashBeam(_c, e.pos, 0.025, this.pal.glow, 0.22); }
      if (!T.length) for (let q = 0; q < 4; q++) { const a = k + q * 1.57; g.fx.flashBeam(back, _c.copy(c).add(_b.set(Math.cos(a) * 8, 1.5, Math.sin(a) * 8)), 0.03, this.pal.glow, 0.2); } });
    this.at(2.6, () => { const e = this.foes(P.c, 25, 99, true).sort((a, b) => b.hp - a.hp)[0]; if (!e) return; this.lastUlt.grip = e.kind; g.fx.flashBeam(P.c, e.pos, 0.09, this.pal.glow, 0.5); g.sfx.play('grapple', P.c, 1, 0.4); this.pull(e, this.front(2.6), 26);
      this.at(0.55, () => { if (!e.alive) return; const away = _d.copy(g.rig.headDir).setY(0).normalize().clone(); this.lastUlt.slam = Math.round(this.hit(e, 180, 0, e.pos, E, away.clone().multiplyScalar(16).setY(7))); if (e.alive && !e.heavy) e.throwAt(away.multiplyScalar(24).setY(9), 40 * this.pow({ ult: true })); g.fx.explosion(e.pos, 3.5, this.pal.glow); g.fx.ring(e.pos, UP, 0xffffff, 4, 0.3); g.sfx.play('stomp', e.pos, 1.2, 0.6); P.shake = Math.max(P.shake, 0.6); }); });
    this.at(3.4, () => { this.monsterT = 12 + this.mod('monster'); this.lastUlt.form = true; g.sfx.play('roar', P.c, 1, 0.6); g.sfx.play('transform', P.c, 0.7, 0.7); g.fx.flash(P.c, this.pal.glow, 6, 0.4); g.fx.ring(P.c, UP, this.pal.glow, 7, 0.5); });
  }
  onCleanup() { this.monsterT = 0; for (const gl of this.gloves) gl.scale.setScalar(1); if (this.arms) this.arms.scale = 1; }
}

// =================================================================================================================== 7. INFERNO WRAITH
export class InfernoWraith extends Seven {
  constructor(g, id) { super(g, id); this.punchCd = 0; this.whipCd = [0, 0]; this.n.punch = 0; this.n.whips = 0; this.n.chains = 0; }
  get K() { return { charge: 1.2, stackMax: 6, stackHold: 4, chargeCost: 16 }; }
  primeBurst(e) { const g = this.g, p = e.pos.clone(), r = 4; this.shown(() => { g.fx.explosion(p, r, 0xff7a1e); g.fx.ring(p, UP, 0xffd24a, r, 0.3); }); g.sfx.play('cannon', p, 0.7, 0.8); this.area(p, r, 45 * (1 + this.mod('burnx')), 1, el('fire'), 6, 3); }
  hudRows() { return this.rows(['Trig+punch', 'Hellfire Punch', 1 - clamp(this.punchCd / 0.9, 0, 1)], ['Grip+crack', 'Chain Whip', 1 - clamp(Math.min(this.whipCd[0], this.whipCd[1]) / 0.8, 0, 1)], 'Infernal Chain'); }
  handPose(i) { return this.trig(i) && !this.grip(i) ? 'fist' : super.handPose(i); }
  /** A chain drawn as links of fire from a to b. */
  chain(a, b, life = 0.3) { const fx = this.g.fx; _e.copy(a).lerp(b, 0.5); _e.y += Math.min(1.2, a.distanceTo(b) * 0.08); fx.flashBeam(a, _e, 0.035, 0xff7a1e, life); fx.flashBeam(_e, b, 0.035, 0xff7a1e, life); fx.flashBeam(a, b, 0.012, 0xffe0a0, life * 0.8); }
  heroTick(dt) {
    const g = this.g, E = el('fire'), s = g.rig.size || 1; this.punchCd -= dt;
    for (let i = 0; i < 2; i++) { this.whipCd[i] -= dt; const w = g.rig.hands[i], m = this.free(i) ? handMotion(g, i, this.hm[i]) : null; if (!m) continue;
      // Hellfire Punch: a punch with the trigger held: a wave of fire rolls out ahead of the fist
      if (this.only(i, 't') && this.punchCd <= 0 && m.sp > 2.8) { this.punchCd = 0.9; this.n.punch++; this.n.a1++; const d = _c.copy(w.rel).normalize().clone(), o = w.pos.clone(), cosA = Math.cos(22 * Math.PI / 180); let n = 0;
        for (const e of this.foes(o, 10)) { _a.copy(e.pos).sub(o); const dist = _a.length(); if (dist > 1.2 && _a.multiplyScalar(1 / dist).dot(d) < cosA) continue; if (this.hit(e, 32, 1, e.pos, E, d.clone().multiplyScalar(8).setY(3)) > 0) n++; }
        for (let k = 1; k <= 4; k++) { _a.copy(o).addScaledVector(d, k * 2.4); g.fx.ring(_a, d, k % 2 ? 0xff7a1e : 0xffd24a, 0.8 + k * 0.7, 0.2 + k * 0.06); g.fx.flash(_a, 0xff7a1e, 1.6 + k * 0.4, 0.14 + k * 0.03); } g.sfx.play('cannon', o, 0.9, 0.9); g.input.pulse(i, 1, 90); this.lastPunch = { n }; }
      // Chain Whip: grip held, crack the hand: a burning chain sweeps the ground in front of you
      if (this.only(i, 'g') && this.whipCd[i] <= 0 && m.sp > 3) { this.whipCd[i] = 0.8; this.n.whips++; this.n.a2++; const d = _c.copy(w.rel).setY(w.rel.y * 0.3).normalize().clone(), len = 7 + this.mod('chain'), o = w.pos.clone(), cosA = Math.cos(50 * Math.PI / 180); let n = 0;
        for (const e of this.foes(o, len)) { if (_a.copy(e.pos).sub(o).normalize().dot(d) < cosA) continue; if (this.hit(e, 28, 2, e.pos, E, d.clone().multiplyScalar(6).setY(2.5)) > 0) n++; }
        for (let k = -1; k <= 1; k++) { _b.copy(d).applyAxisAngle(UP, k * 0.6); this.chain(o, _a.copy(o).addScaledVector(_b, len), 0.2); } g.fx.ring(_a.copy(o).addScaledVector(d, len * 0.6), UP, 0xff7a1e, len * 0.5, 0.25); g.sfx.play('whoosh', o, 0.9, 0.8); g.sfx.play('clank', o, 0.5, 1.4); g.input.pulse(i, 0.8, 70); this.lastWhip = { n, len }; }
    }
  }
  /** Infernal Chain. */
  release(i, k) {
    const g = this.g, o = handOrigin(this, i, new THREE.Vector3()), d = aimDir(this, i, 8, 40, new THREE.Vector3()), R = 14 + 16 * k + this.mod('chain'), e = this.pickEnemy(o, d, R, 10, true); this.n.chains++; this.lastChain = { k: +k.toFixed(2), reach: +R.toFixed(1), hit: e ? e.kind : null, pulled: false };
    g.sfx.play('clank', o, 0.9, 0.8); g.sfx.play('whoosh', o, 0.8, 0.7);
    if (!e) { this.chain(o, _a.copy(o).addScaledVector(d, R), 0.25); return; }
    this.chain(o, e.pos, 0.45); this.hit(e, 40 + 50 * k, 3, e.pos, el('fire'), null); g.fx.flash(e.pos, 0xff7a1e, 2.4, 0.2); this.lastChain.pulled = this.pull(e, this.front(2.2), 14 + 14 * k);
  }
  /** Judgment of the Damned: Hellfire Eruption, Chain Judgment, Flame Reaper. */
  unleash() {
    const g = this.g, P = g.player, E = el('fire'); this.lastUlt = { erupt: 0, chained: 0, reaped: 0 }; P.invuln = Math.max(P.invuln, 2.5);
    this.at(0, () => { const c = P.c.clone(); c.y = Math.max(0.2, P.floorY + 0.2 || c.y - 0.5); g.fx.explosion(c, 14, 0xff7a1e); for (let k = 0; k < 3; k++) this.at(k * 0.15, () => g.fx.ring(c, UP, k % 2 ? 0xffd24a : 0xff5a1e, 14 * (0.5 + k * 0.25), 0.5)); g.fx.debrisRing(c, 0x3a2a22, 14, 2, 9, 0, g.rig.head); g.sfx.play('explosion', c, 1.3, 0.6); g.sfx.play('stomp', c, 1.2, 0.6); P.shake = Math.max(P.shake, 0.8); this.lastUlt.erupt = this.area(P.c, 14, 130, 0, E, 6, 6); });
    this.at(1.0, () => { const c = P.c.clone(), T = this.foes(c, 18); g.sfx.play('clank', c, 1, 0.6); T.forEach((e, k) => { this.chain(c, e.pos, 0.6); this.hit(e, 40, 0, e.pos, E, null); const a = k / Math.max(1, T.length) * 6.2832; if (this.pull(e, _a.copy(c).add(_b.set(Math.cos(a) * 3, 0, Math.sin(a) * 3)), 16)) this.lastUlt.chained++; }); });
    for (let k = 0; k < 12; k++) this.at(1.9 + k * 0.25, () => { const c = P.c.clone(), a = k * 0.9; for (let q = 0; q < 2; q++) { const b = a + q * Math.PI; this.chain(_a.copy(c).add(_b.set(Math.cos(b) * 0.5, 0.2, Math.sin(b) * 0.5)).clone(), _c.copy(c).add(_b.set(Math.cos(b) * 6, -0.2, Math.sin(b) * 6)).clone(), 0.22); }
      g.fx.ring(c, UP, 0xff7a1e, 6, 0.22); g.sfx.play('whoosh', c, 0.6, 1 + (k % 4) * 0.15); this.lastUlt.reaped += this.area(c, 6, 20, 0, E, 1.5, 0.5); });
  }
}
export const SEVEN = { riftrunner: RiftRunner, mysticwarden: MysticWarden, chaosweaver: ChaosWeaver, shadowclaw: Shadowclaw, chaosmerc: ChaosMerc, voidfang: Voidfang, infernowraith: InfernoWraith };
