// A roster hero built from data (src/data/roster.js): one movement kit, one basic attack, three specials, an ultimate and a passive.
// Specials fire from A, B, X or from hand gestures (core/gestures.js). The hero owns every live power object it creates.
import * as THREE from 'three';
import { Hero } from './base.js';
import { KITS } from './kits.js';
import { BASICS, SPECIALS, SPECIAL_DEFAULTS, SPECIAL_CHECK, ELEM, el, handOrigin, aimDir } from './abilities.js';
import { ULTS, PASSIVES } from './ultimates.js';
import { strike } from './powers.js';
import { GESTURES } from '../core/gestures.js';
import { Save } from '../core/save.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
export const BIND_LABEL = (b) => (b === 'A' || b === 'B' || b === 'X' ? b : b && b.startsWith('g:') ? (GESTURES[b.slice(2)] || b).toUpperCase() : '?');

export class KitHero extends Hero {
  constructor(g, id) {
    super(g, id); const d = this.def;
    this.kit = new (KITS[d.move.kit] || KITS.none)(this, d.move);
    this.basic = new (BASICS[d.basic.t] || BASICS.none)(this, d.basic);
    this.specials = d.s.map((a, i) => ({ ...a, slot: i + 1, key: 's' + (i + 1) }));
    this.ult = { ...d.u, ult: true, slot: 0 };
    this.pimpl = PASSIVES[d.p.t] || null; this.pstate = {};
    this.live = []; this.buffs = []; this.stealthT = 0; this.landing = null; this.dashT = 0; this.dashV = new THREE.Vector3(); this.dashA = null; this.dashHit = null;
    this.zipTo = null; this.zipBeam = null; this.zipHand = 1; this.zipT = 0; this.armorBuff = 0; this.casts = 0;
    this.caster = this.specials.some((a) => (a.b && a.b.startsWith('g:')) || a.g);
  }
  /** Fingers: the basic attack's pose (open palm, fist, pinch...), a web-slinger's sign while a line is out, a spell hand while casting. */
  handPose(i) {
    const p = this.basic.pose(i); if (p) return p; const h = this.g.input.hands[i];
    if (this.kit.lines && this.kit.lines[i] && this.kit.lines[i].on) return this.def.fam === 'swing' && this.def.move.kit === 'swing' ? 'sling' : 'grip';
    if (this.caster && h.gripHeld && !h.triggerHeld && this.g.player.handFree(i)) return 'claw';
    return null;
  }
  get reachBonus() { return this.def.move.kit === 'bounce' ? 0.35 : 0; }
  /** Damage multiplier for an ability: level, gear, the matching skill node, buffs and passive; stealth makes the first hit count double. */
  pow(a) { const k = a && a.slot ? 's' + a.slot : a && a.ult ? 'ult' : 'basic'; return this.dmgMul() * (1 + this.mod(k)) * (this.stealthT > 0 ? 1.6 : 1); }
  kitSpeed() { let k = 1 + this.mod('move'); for (const b of this.buffs) k += b.speed || 0; if (this.pimpl && this.pimpl.speed) k *= this.pimpl.speed(this, this.pstate); return k; }
  buffRate() { let k = 0; for (const b of this.buffs) k += b.rate || 0; return k; }
  passiveDmg() { let k = 1; for (const b of this.buffs) k += b.dmg || 0; if (this.pimpl && this.pimpl.dmg) k *= this.pimpl.dmg(this, this.pstate); return k; }
  meleeMul(i) { return this.basic.meleeMul(i) * (this.pimpl && this.pimpl.melee ? this.pimpl.melee(this, this.pstate) : 1); }
  energyRegen(grounded) { return (grounded ? 16 : 7) * (this.pimpl && this.pimpl.energy ? this.pimpl.energy(this, this.pstate) : 1) * (1 + this.mod('regen')); }
  regenMul() { let k = this.pimpl && this.pimpl.regen ? this.pimpl.regen(this, this.pstate) : 1; for (const b of this.buffs) k += b.regen || 0; return k; }
  locoParams() { return { ...this.kit.loco(), ...(this.def.move.loco || {}) }; }
  /** Optional extra wrist bar for passives with a meter (rage, charge): { label, frac, hex } or null. */
  hudMeter() { return null; }
  get hidden() { return this.stealthT > 0 || !!(this.pimpl && this.pimpl.hidden && this.pimpl.hidden(this, this.pstate)); }
  set hidden(v) {}
  addBuff(b) { this.buffs.push({ ...b, t: b.dur || 8 }); if (b.big) { for (const gl of this.gloves) gl.scale.setScalar(1.6); if (this.arms) this.arms.scale = 1.6; } }

  enter() { super.enter(); this.pstate = {}; if (this.pimpl && this.pimpl.init) this.pimpl.init(this, this.pstate); }
  cleanup() {
    this.kit.cleanup(); this.basic.cleanup(); for (const l of this.live) l.end(); this.live.length = 0; this.buffs.length = 0; this.stealthT = 0; this.landing = null; this.dashT = 0;
    if (this.zipBeam) { this.zipBeam.release(); this.zipBeam = null; } this.zipTo = null; this.armorBuff = 0; for (const gl of this.gloves) gl.scale.setScalar(1); if (this.arms) this.arms.scale = 1;
  }

  hudRows() { return this.specials.map((a) => ({ key: BIND_LABEL(a.b), label: a.n, frac: this.cdFrac(a.key), cost: a.cost ?? (SPECIAL_DEFAULTS[a.t] || [8, 25])[1] })); }

  tick(dt) {
    const g = this.g, P = g.player;
    this.kit.tick(dt); this.basic.tick(dt);
    for (const a of this.specials) if (this.triggered(a)) this.cast(a);
    for (let i = this.live.length - 1; i >= 0; i--) { const l = this.live[i]; let keep = false; try { keep = l.update(dt); } catch (e) { g.reportError && g.reportError(e); } if (!keep) { l.end(); this.live.splice(i, 1); } }
    for (let i = this.buffs.length - 1; i >= 0; i--) { const b = this.buffs[i]; b.t -= dt; if (Math.random() < 0.5) g.fx.sparkAt(P.c.x + (Math.random() - 0.5) * 0.8, P.c.y + (Math.random() - 0.5) * 1.2, P.c.z + (Math.random() - 0.5) * 0.8, 0, 1.2, 0, b.hex || this.pal.glow, 0.07, 0.4, -1, 1); if (b.t <= 0) { this.buffs.splice(i, 1); if (b.big) { for (const gl of this.gloves) gl.scale.setScalar(1); if (this.arms) this.arms.scale = 1; } } }
    if (this.stealthT > 0) { this.stealthT -= dt; for (const gl of this.gloves) gl.visible = gl.visible && Math.sin(g.time * 30) > -0.2; }
    if (this.zipTo) { const w = g.rig.hands[this.zipHand]; this.zipT += dt; if (w.present && this.zipBeam) this.zipBeam.set(w.pos, this.zipTo, 0.012, this.pal.glow, 0.9); if (P.c.distanceTo(this.zipTo) < 1.6 || this.zipT > 2.5) { P.vel.multiplyScalar(0.4); P.vel.y = Math.max(P.vel.y, 3); this.zipTo = null; if (this.zipBeam) { this.zipBeam.release(); this.zipBeam = null; } } }
    if (this.pimpl && this.pimpl.tick) this.pimpl.tick(this, this.pstate, dt);
  }
  triggered(a) {
    const inp = this.g.input, b = a.b; a._via = b;
    if ((b === 'A' && inp.right.aDown) || (b === 'B' && inp.right.bDown) || (b === 'X' && inp.left.aDown)) return true;
    if (b && b.startsWith('g:') && this.g.gestures.has(b.slice(2))) return true;
    if (a.g && this.g.gestures.has(a.g)) { a._via = 'g:' + a.g; return true; } // optional gesture alternative to the button
    return false;
  }
  /** Cast a special (also used by the automated tests, which pass force = true to skip cooldown and energy). */
  cast(a, force = false) {
    const [dcd, dcost] = SPECIAL_DEFAULTS[a.t] || [8, 25];
    if (!force && SPECIAL_CHECK[a.t] && !SPECIAL_CHECK[a.t](this, a)) { this.g.sfx.play('deny', null, 0.3); return null; }
    if (!force && !this.tryUse(a.key, a.cd ?? dcd, a.cost ?? dcost)) return null;
    const ctx = this.ctxFor(a); const fn = SPECIALS[a.t]; if (!fn) return null;
    const obj = fn(this, a, ctx); if (obj) this.live.push(obj); this.casts++; Save.bump('powers');
    this.g.input.pulse(ctx.hand >= 0 ? ctx.hand : 1, 0.6, 60); return obj;
  }
  ctxFor(a) {
    const g = this.g, rig = g.rig; let hand = a.b === 'X' ? 0 : 1, two = false;
    const via = a._via || a.b; if (via && via.startsWith('g:')) { const e = g.gestures.has(via.slice(2)); if (e) { hand = e.hand; two = e.hand < 0; } }
    if (a.hand !== undefined && !two) hand = a.hand;
    if (two || !rig.hands[hand].present) { const o = _a.copy(rig.head).addScaledVector(rig.headDir, 0.4); o.y -= 0.25; return { hand: -1, o: o.clone(), d: rig.headDir.clone() }; }
    return { hand, o: handOrigin(this, hand, new THREE.Vector3()), d: aimDir(this, hand, 7, 90, new THREE.Vector3()) };
  }
  ultimate() { const fn = ULTS[this.ult.t] || ULTS.cataclysm; const obj = fn(this, this.ult); if (obj) this.live.push(obj); this.g.sfx.play('ult', null, 1); this.g.fx.flash(this.g.player.c, el(this.ult.el).hex, 4, 0.3); }
  /** Sound + flash when a power fires. */
  cue(a, o) { const E = el(a.el); this.g.sfx.play(a.sfx || E.sfx || 'zap', o, 0.7); this.g.fx.flash(o, E.hex, 0.8, 0.12); }

  physics(h) {
    const P = this.g.player; this.kit.physics(h);
    if (this.dashT > 0) { this.dashT -= h; P.vel.copy(this.dashV); P.gravityScale = 0; P.walkEnabled = false; this.g.fx.trail(P.c, el(this.dashA.el).hex, 0.4, 0.3);
      if (this.dashA.dmg) this.g.enemies.inRadius(P.c, 1.6, (e) => { if (this.dashHit.has(e)) return; this.dashHit.add(e); strike(this, e, this.dashA.dmg * this.pow(this.dashA), e.pos, el(this.dashA.el), { knock: _a.copy(this.dashV).normalize().multiplyScalar(10 * (this.dashA.knockMul || 1)).setY(this.dashA.knockMul ? 4 : 0) }); if (this.dashA.stun) e.stunFor(this.dashA.stun); this.g.sfx.play('hit', e.pos, 0.8); });
      if (this.dashT <= 0) P.vel.multiplyScalar(0.35); }
    if (this.zipTo && this.zipT > 0.05) { _a.copy(this.zipTo).sub(P.c); const d = _a.length(); if (d > 0.01) { P.vel.lerp(_a.multiplyScalar(36 / d), 1 - Math.exp(-9 * h)); } P.gravityScale = 0; P.walkEnabled = false; }
    if (this.pimpl && this.pimpl.physics) this.pimpl.physics(this, this.pstate, h);
  }
  constrain(h) { this.kit.constrain(h); }
  onImpact(v, ny) {
    if (this.landing && ny > 0.5) { const L = this.landing; this.landing = null; this.landingBlast(L, L.a || { slot: 0 }); }
    this.kit.onImpact(v, ny); if (this.pimpl && this.pimpl.impact) this.pimpl.impact(this, this.pstate, v, ny);
  }
  onLaunch(v) { this.kit.onLaunch(v); if (this.pimpl && this.pimpl.launch) this.pimpl.launch(this, this.pstate, v); }
  /** Shockwave where you land (leaps, slams, rampage). */
  landingBlast(L, a) {
    this.blastT = this.g.time; // (so the generic superhero landing does not stack on top of this one)
    const g = this.g, P = g.player, c = _b.set(P.c.x, P.floorY + 0.3, P.c.z), E = el(L.el), r = L.radius || 6;
    g.fx.ring(c, Y, E.hex, r, 0.45); g.fx.burst(c, E.hex, 26, r * 1.4, 0.1, 0.5); g.fx.debrisAt(c, 0x777788, 8, 6); g.sfx.play('stomp', c, 1.1); P.shake = Math.max(P.shake, 0.6); g.input.pulse(0, 1, 120); g.input.pulse(1, 1, 120);
    g.enemies.inRadius(c, r, (e) => strike(this, e, (L.dmg || 50) * this.pow(a), c, E, { knock: _a.copy(e.pos).sub(c).setY(1.5).normalize().multiplyScalar(12) }));
  }
  onHit(e, dealt, src) { super.onHit(e, dealt, src); if (this.pimpl && this.pimpl.hit) this.pimpl.hit(this, this.pstate, e, dealt); if (this.stealthT > 0) this.stealthT = 0; }
  onMelee(e, i, sp) { if (this.basic.onMelee) this.basic.onMelee(e, i, sp); }
  onDamage(d, src) {
    let k = 1 - (this.armorBuff || 0); for (const b of this.buffs) k -= b.armor || 0; d *= Math.max(0.2, k);
    if (this.pimpl && this.pimpl.hurt) d = this.pimpl.hurt(this, this.pstate, d, src); return d;
  }
  onLethal() { return !!(this.pimpl && this.pimpl.lethal && this.pimpl.lethal(this, this.pstate)); }
}
