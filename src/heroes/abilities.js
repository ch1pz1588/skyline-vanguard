// The hero ability library. Every roster hero is assembled from these: one BASIC attack (triggers / fists), three SPECIALS
// (A, B, X or hand gestures) and an ultimate (ultimates.js). An ability entry in the roster data looks like
//   { n: 'Frost Lance', t: 'bolt', b: 'A', el: 'ice', dmg: 45, kind: 'shard', pierce: 2 }
// t = type (a function below), b = binding, el = element (colour + status effect), the rest are that type's numbers.
// All damage scales with the hero's level, gear and skills through H.pow(a).
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { Shield, Bubble, Portals, Ally, Decoy, Trap, Orbit, Field, Vortex, Boomerang, Grab, Channel, Wave, Strikes, strike, glowMat, GEO } from './powers.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const _rm = new THREE.Matrix4(), _rx = new THREE.Vector3(), _ry = new THREE.Vector3(), _rz = new THREE.Vector3();
/** Orientation of a hand's pointing ray (-Z = where it points, +Y = top of the hand): for blades and weapons held in the fist. */
export function rayQuat(w, out) { _rz.copy(w.dir).negate(); _rx.crossVectors(w.up, _rz); if (_rx.lengthSq() < 1e-6) _rx.set(1, 0, 0); _rx.normalize(); _ry.crossVectors(_rz, _rx); _rm.makeBasis(_rx, _ry, _rz); return out.setFromRotationMatrix(_rm); }

/** Elements: colour, the status they inflict (see Enemy.applyStatus), its power and duration, and a sound. */
export const ELEM = {
  fire: { hex: 0xff7a2a, st: 'burn', p: 9, d: 3, sfx: 'cannon', name: 'burns' }, ice: { hex: 0x9fe8ff, st: 'slow', p: 0.55, d: 3, sfx: 'crack', name: 'chills' },
  frost: { hex: 0xd8f8ff, st: 'freeze', p: 0, d: 1.8, sfx: 'crack', name: 'freezes' }, storm: { hex: 0xfff27a, st: 'shock', p: 6, d: 3, sfx: 'zap', name: 'shocks' },
  poison: { hex: 0x8dff5a, st: 'poison', p: 8, d: 4, sfx: 'smoke', name: 'poisons' }, void: { hex: 0x9b6bff, st: 'weak', p: 0.35, d: 4, sfx: 'zap', name: 'weakens' },
  light: { hex: 0xfff4c2, st: 'mark', p: 0.25, d: 4, sfx: 'repulsor', name: 'marks' }, lightning: { hex: 0xa8dcff, st: 'shock', p: 6, d: 2.5, sfx: 'zap', name: 'shocks' }, force: { hex: 0x8fd0ff, st: null, sfx: 'repulsor', name: '' },
  earth: { hex: 0xd0a070, st: 'slow', p: 0.35, d: 2, sfx: 'stomp', name: 'staggers' }, water: { hex: 0x4ab8ff, st: 'slow', p: 0.35, d: 2.5, sfx: 'whoosh', name: 'soaks' },
  psychic: { hex: 0xff6bd6, st: 'fear', p: 0, d: 2.2, sfx: 'zap', name: 'terrifies' }, gravity: { hex: 0x8a7bff, st: 'lift', p: 0, d: 2, sfx: 'zap', name: 'lifts' },
  magnet: { hex: 0xff9a4a, st: 'slow', p: 0.45, d: 2, sfx: 'zap', name: 'drags' }, blood: { hex: 0xff3a5a, st: 'weak', p: 0.25, d: 3, sfx: 'hit', name: 'saps' },
  wind: { hex: 0xe0f6ff, st: null, sfx: 'whoosh', name: '' }, plant: { hex: 0x62e870, st: 'slow', p: 0.5, d: 3, sfx: 'whoosh', name: 'roots' },
  sound: { hex: 0xffc8f0, st: 'weak', p: 0.3, d: 2.5, sfx: 'zap', name: 'deafens' }, cosmic: { hex: 0xc39bff, st: 'mark', p: 0.2, d: 3, sfx: 'zap', name: 'marks' },
  shadow: { hex: 0x7b6bd8, st: 'fear', p: 0, d: 1.6, sfx: 'smoke', name: 'scares' }, chaos: { hex: 0xff4fd8, st: 'shock', p: 5, d: 3, sfx: 'zap', name: 'scrambles' },
  sun: { hex: 0xffd24a, st: 'burn', p: 7, d: 2.5, sfx: 'cannon', name: 'scorches' }, metal: { hex: 0xcfd6e6, st: null, sfx: 'hit', name: '' },
};
export const el = (k) => ELEM[k] || ELEM.force;

// ------------------------------------------------------------------------------------------------ aiming helpers
/** Hand ray origin (a little in front of the palm). */
export function handOrigin(H, i, out = new THREE.Vector3()) { const w = H.g.rig.hands[i]; return out.copy(w.rpos).addScaledVector(w.dir, 0.15); }
/** Hand ray direction nudged toward an enemy near the aim line (when aim assist is on). */
export function aimDir(H, i, cone = 7, range = 90, out = new THREE.Vector3()) {
  const g = H.g, w = g.rig.hands[i]; out.copy(w.dir);
  if (g.settingsAim()) { const e = H.pickEnemy(w.rpos, w.dir, range, cone, false); if (e) { _a.copy(e.pos).sub(w.rpos).normalize(); out.lerp(_a, 0.65).normalize(); } }
  return out;
}
/** A throw direction nudged toward an enemy close to it (when aim assist is on), like a flung weapon homing a little. */
export function throwAim(H, o, d, cone = 12, range = 70) {
  const g = H.g; if (g.settingsAim()) { const e = H.pickEnemy(o, d, range, cone, false); if (e) { _a.copy(e.pos).sub(o).normalize(); d.lerp(_a, 0.6).normalize(); } }
  return d;
}
/** Where a ray from o along d meets a wall/ground (or the max range). */
export function aimPoint(H, o, d, range = 60, out = new THREE.Vector3()) {
  const g = H.g; const wh = g.collision.raycast(o.x, o.y, o.z, d.x, d.y, d.z, range); const eh = g.enemies.rayHit(o.x, o.y, o.z, d.x, d.y, d.z, wh ? wh.t : range, 0.4);
  const t = eh ? eh.t : wh ? wh.t : range; return out.copy(o).addScaledVector(d, t);
}
/** Ground point under p (roof or street). */
export function groundUnder(H, p, out = new THREE.Vector3()) { const gy = H.g.collision.groundHeight(p.x, p.z, p.y + 0.5, 0); return out.set(p.x, gy, p.z); }
function inCone(o, d, p, range, deg) { _a.copy(p).sub(o); const l = _a.length(); if (l > range || l < 0.01) return false; return _a.dot(d) / l > Math.cos(deg * Math.PI / 180); }
function fireProj(H, a, o, d, o2 = {}) {
  const E = el(a.el); const g = H.g;
  return g.projectiles.fire({ kind: o2.kind || a.kind || 'porb', pos: o, vel: _c.copy(d).multiplyScalar(o2.speed || a.speed || 70), dmg: (o2.dmg ?? a.dmg ?? 30) * H.pow(a), life: a.life || 2.2, aoe: o2.aoe ?? a.aoe ?? 0, hex: a.hex || E.hex,
    pierce: a.pierce || 0, grav: a.grav || 0, scale: o2.scale || a.scale || 1, knock: a.knock ?? 3, home: o2.home || null, homeTurn: a.home || 0,
    onHit: E.st || a.onHit ? (e, p) => { if (e && E.st) strike(H, e, 0, p, E, { stMul: o2.stMul || 1 }); if (a.onHit) a.onHit(H, e, p); } : null });
}

// ------------------------------------------------------------------------------------------------ basic attacks
// Each basic attack reads the triggers of hands the movement kit is not using (kit.usesTrigger(i)).
class Basic { constructor(H, b) { this.H = H; this.b = b; this.g = H.g; this.E = el(b.el); this.hex = b.hex || this.E.hex; } free(i) { return !this.H.kit.usesTrigger(i) && this.g.rig.hands[i].present; } tick() {} cleanup() {} meleeMul() { return this.b.melee || 1; }
  /** Finger pose for hand i while this attack is in use (see rig.js POSES), or null. */
  pose() { return null; }
  trig(i) { return this.free(i) && this.g.input.hands[i].triggerHeld; } }
/** Energy shots from each palm while the trigger is held. */
class Palm extends Basic {
  constructor(H, b) { super(H, b); this.t = [0, 0]; }
  pose(i) { return this.trig(i) ? 'open' : null; }
  tick(dt) { const g = this.g, P = g.player, b = this.b; for (let i = 0; i < 2; i++) { this.t[i] -= dt; if (!this.free(i)) continue; const h = g.input.hands[i];
    if (h.triggerHeld && this.t[i] <= 0 && P.energy >= (b.cost ?? 0.6)) { this.t[i] = 1 / (b.rate || 6) / (1 + this.H.buffRate()); P.energy -= b.cost ?? 0.6; const o = handOrigin(this.H, i, _b), d = aimDir(this.H, i, 5, 80, _d);
      fireProj(this.H, { ...b, el: b.el, kind: b.kind || 'bolt' }, o, d, { stMul: 0.35 }); g.sfx.play(b.sfx || 'repulsor', o, 0.3, b.pitch || 1); g.fx.flash(o, this.hex, 0.4, 0.05); g.input.pulse(i, 0.15, 25); } } }
}
/** Hold the trigger to grow an orb in your hand; let go to hurl it (bigger = harder, full charge explodes). */
class OrbBasic extends Basic {
  constructor(H, b) { super(H, b); this.c = [0, 0]; }
  pose(i) { return this.c[i] > 0 ? 'claw' : null; }
  tick(dt) { const g = this.g, b = this.b; for (let i = 0; i < 2; i++) { if (!this.free(i)) { this.c[i] = 0; continue; } const h = g.input.hands[i], w = g.rig.hands[i];
    if (h.triggerHeld) { this.c[i] = Math.min(1, this.c[i] + dt / (b.charge || 0.7)); const p = handOrigin(this.H, i, _b); g.fx.flash(p, this.hex, 0.15 + this.c[i] * 0.5, 0.05); if (this.c[i] >= 1 && Math.random() < 0.3) g.input.pulse(i, 0.3, 20); }
    else if (h.triggerUp && this.c[i] > 0.08) { const k = this.c[i]; this.c[i] = 0; const o = handOrigin(this.H, i, _b); const sp = w.rel.length(); const d = sp > 3 ? _d.copy(w.rel).normalize().lerp(w.dir, 0.4).normalize() : aimDir(this.H, i, 6, 80, _d);
      fireProj(this.H, b, o, d, { dmg: (b.dmg || 30) * (0.4 + k), speed: (b.speed || 45) * (0.7 + k * 0.5), scale: 0.6 + k * 1.2, aoe: k >= 1 ? b.aoe || 3.5 : 0 }); g.sfx.play(this.E.sfx || 'shot', o, 0.5); g.input.pulse(i, 0.4 + k * 0.4, 50); }
    else if (!h.triggerHeld) this.c[i] = 0; } }
}
const THROW_KIND = { card: 'blade', star: 'blade', disc: 'blade', knife: 'shard', spear: 'arrow', bomb: 'porb', rock: 'porb', orb: 'porb', axe: 'blade', feather: 'shard' };
/** Squeeze the trigger to hold a weapon, let go mid-swing to throw it. The throw follows your real hand. */
class Thrown extends Basic {
  constructor(H, b) { super(H, b); this.held = [null, null]; this.cool = [0, 0]; }
  pose(i) { return this.held[i] ? 'grip' : null; }
  tick(dt) { const g = this.g, b = this.b; for (let i = 0; i < 2; i++) { this.cool[i] -= dt; if (!this.free(i)) { this.drop(i); continue; } const h = g.input.hands[i], w = g.rig.hands[i];
    if (h.triggerDown && this.cool[i] <= 0 && !this.held[i]) { const m = new THREE.Mesh(b.item === 'bomb' || b.item === 'rock' || b.item === 'orb' ? GEO.orb : GEO.blade, glowMat(this.hex, 0.95)); if (m.geometry === GEO.orb) m.scale.setScalar(0.09); else m.scale.set(0.45, 1, 0.8); g.scene.add(m); this.held[i] = m; }
    if (this.held[i]) { const m = this.held[i]; m.position.copy(w.pos).addScaledVector(w.dir, 0.08); rayQuat(w, m.quaternion);
      if (h.triggerUp) { this.drop(i); this.cool[i] = b.cool || 0.22; const sp = w.rel.length(); const o = _b.copy(w.pos).addScaledVector(w.dir, 0.1);
        let d, speed; if (sp > 2.2) { d = _d.copy(w.rel).normalize(); if (g.settingsAim()) { const e = this.H.pickEnemy(o, d, 70, 12, false); if (e) { _a.copy(e.pos).sub(o).normalize(); d.lerp(_a, 0.6).normalize(); } } speed = clamp(sp * 6, 22, b.speed || 60); }
        else { d = aimDir(this.H, i, 8, 60, _d); speed = 16; }
        const n = b.count || 1; for (let k = 0; k < n; k++) { const dd = _a.copy(d); if (n > 1) { dd.applyAxisAngle(Y, (k - (n - 1) / 2) * 0.09); } fireProj(this.H, { ...b, kind: THROW_KIND[b.item] || 'blade', grav: b.grav ?? (b.item === 'bomb' || b.item === 'rock' ? 9 : 0) }, o, dd, { speed }); }
        g.sfx.play('whoosh', o, 0.5, 1.4); g.input.pulse(i, 0.4, 40); } } } }
  drop(i) { if (this.held[i]) { this.held[i].parent && this.held[i].parent.remove(this.held[i]); this.held[i] = null; } }
  cleanup() { this.drop(0); this.drop(1); }
}
/** A real bow: left trigger holds it, right trigger near the left hand nocks, pull back and let go. */
class Bow extends Basic {
  constructor(H, b) { super(H, b); this.drawing = false; this.bow = null; this.str = null; }
  pose(i) { return i === 0 ? (this.bow ? 'grip' : null) : (this.drawing ? 'pinch' : this.bow && this.g.rig.hands[1].pos.distanceTo(this.g.rig.hands[0].pos) < 0.3 ? 'pinch' : null); }
  tick(dt) { const g = this.g, b = this.b, inp = g.input, L = g.rig.hands[0], R = g.rig.hands[1];
    const holding = this.free(0) && inp.left.triggerHeld;
    if (holding && !this.bow) { this.bow = new THREE.Mesh(GEO.ring, glowMat(this.hex, 0.95)); this.bow.scale.set(0.42, 0.42, 0.42); g.scene.add(this.bow); this.str = g.fx.beam(); }
    if (!holding) { this.drop(); return; }
    this.bow.position.copy(L.pos).addScaledVector(L.dir, 0.05); _q.setFromUnitVectors(Z, L.dir); this.bow.quaternion.copy(_q); this.bow.rotateY(Math.PI / 2); this.bow.scale.set(0.42, 0.42, 0.42);
    const near = R.present && R.pos.distanceTo(L.pos) < 0.3;
    if (!this.drawing && near && inp.right.triggerDown && this.free(1)) { this.drawing = true; g.sfx.play('click', null, 0.5); }
    if (this.drawing) { const draw = clamp((R.pos.distanceTo(L.pos) - 0.1) / 0.6, 0, 1); this.str.set(L.pos, R.pos, 0.006, this.hex, 0.9); if (Math.random() < 0.3) inp.pulse(1, 0.1 + draw * 0.4, 20);
      if (!inp.right.triggerHeld) { this.drawing = false; if (draw > 0.12) { const d = _d.copy(L.pos).sub(R.pos).normalize(); if (g.settingsAim()) { const e = this.H.pickEnemy(L.pos, d, 90, 4, false); if (e) { _a.copy(e.pos).sub(L.pos).normalize(); d.lerp(_a, 0.5).normalize(); } }
        const n = b.count || 1; for (let k = 0; k < n; k++) fireProj(this.H, { ...b, kind: 'arrow' }, _b.copy(L.pos).addScaledVector(d, 0.2), _a.copy(d).applyAxisAngle(Y, (k - (n - 1) / 2) * 0.05), { speed: 35 + draw * 95, dmg: (b.dmg || 50) * (0.3 + draw * 0.9) });
        g.sfx.play('web', L.pos, 0.6, 0.7); inp.pulse(0, 0.6, 60); inp.pulse(1, 0.6, 60); } } }
    else this.str.set(L.pos, L.pos, 0, 0, 0); }
  drop() { if (this.bow) { this.bow.parent && this.bow.parent.remove(this.bow); this.bow = null; } if (this.str) { this.str.release(); this.str = null; } this.drawing = false; }
  cleanup() { this.drop(); }
}
/** Bare fists, much harder. Hold a trigger to charge a power punch that releases a shockwave on impact. */
class Fists extends Basic {
  constructor(H, b) { super(H, b); this.c = [0, 0]; }
  pose(i) { const h = this.g.input.hands[i]; return this.free(i) && (h.triggerHeld || h.gripHeld) ? 'fist' : null; }
  meleeMul(i) { return (this.b.melee || 1.6) * (this.c[i] >= 1 ? 1.8 : 1); }
  tick(dt) { const g = this.g; for (const i of (this.fistHands || [0, 1])) { const h = g.input.hands[i]; if (this.free(i) && h.triggerHeld) { this.c[i] = Math.min(1, this.c[i] + dt / 0.6); if (this.c[i] >= 1) { const w = g.rig.hands[i]; if (Math.random() < 0.5) g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (Math.random() - 0.5), Math.random(), (Math.random() - 0.5), this.hex, 0.06, 0.25, 0, 2); } } else this.c[i] = 0; } }
  onMelee(e, i) { if (this.c[i] < 1) return; this.c[i] = 0; const H = this.H, g = this.g, w = g.rig.hands[i]; const d = _d.copy(w.rel).normalize();
    g.fx.ring(w.pos, d, this.hex, 4, 0.3); g.sfx.play('stomp', w.pos, 0.9); g.player.shake = Math.max(g.player.shake, 0.4);
    g.enemies.inRadius(_a.copy(w.pos).addScaledVector(d, 2.5), 3.5, (o) => strike(H, o, (this.b.dmg || 40) * H.pow(this.b), w.pos, this.E, { knock: _b.copy(d).multiplyScalar(14).setY(4) })); }
}
/** Energy blades or claws grow from your hands while the trigger is held. Slash through enemies. */
class Blade extends Basic {
  constructor(H, b) { super(H, b); this.m = [null, null]; this.cool = [new Map(), new Map()]; }
  pose(i) { return this.m[i] ? 'fist' : null; }
  tick(dt) { const g = this.g, b = this.b, len = b.len || 0.8; for (let i = 0; i < 2; i++) { const on = this.free(i) && g.input.hands[i].triggerHeld; const w = g.rig.hands[i];
    if (on && !this.m[i]) { this.m[i] = new THREE.Mesh(GEO.stick, glowMat(this.hex, 0.95)); g.scene.add(this.m[i]); g.sfx.play('zap', w.pos, 0.3, 1.6); }
    if (!on) { if (this.m[i]) { this.m[i].parent.remove(this.m[i]); this.m[i] = null; } continue; }
    const m = this.m[i]; m.scale.set(b.claws ? 3 : 1.2, b.claws ? 0.5 : 1.2, len); m.position.copy(w.pos).addScaledVector(w.dir, len / 2 + 0.06); rayQuat(w, m.quaternion);
    const sp = w.rel.length(); if (sp < 2.2) continue; if (Math.random() < 0.5) g.fx.trail(_a.copy(w.pos).addScaledVector(w.dir, len), this.hex, 0.1, 0.15);
    for (let k = 1; k <= 3; k++) { const p = _b.copy(w.pos).addScaledVector(w.dir, len * k / 3); g.enemies.inRadius(p, 0.3, (e) => { const t = this.cool[i].get(e) || 0; if (g.time < t) return; this.cool[i].set(e, g.time + 0.3);
      strike(this.H, e, (b.dmg || 14) * this.H.pow(b) * clamp(sp / 4, 0.6, 2.2), p, this.E, { knock: _d.copy(w.rel).normalize().multiplyScalar(5), stMul: 0.5 }); g.sfx.play('hit', p, 0.6, 1.3); g.input.pulse(i, 0.7, 50); }); } } }
  cleanup() { for (const m of this.m) if (m && m.parent) m.parent.remove(m); }
}
/** Hold the trigger and crack your hand like a whip: hits everything along the lash in front of you. */
class Whip extends Basic {
  constructor(H, b) { super(H, b); this.cool = [0, 0]; }
  pose(i) { return this.trig(i) ? 'grip' : null; }
  tick(dt) { const g = this.g, b = this.b; for (let i = 0; i < 2; i++) { this.cool[i] -= dt; if (!this.free(i) || !g.input.hands[i].triggerHeld || this.cool[i] > 0) continue; const w = g.rig.hands[i], sp = w.rel.length(); if (sp < 3.2) continue;
    this.cool[i] = 0.4; const d = _d.copy(w.rel).normalize().lerp(w.dir, 0.5).normalize(), range = b.range || 6; const end = _a.copy(w.pos).addScaledVector(d, range);
    g.fx.flashBeam(w.pos, end, 0.02, this.hex, 0.2); g.fx.burst(end, this.hex, 8, 3, 0.05, 0.25); g.sfx.play('crack', end, 0.7, 1.2); g.input.pulse(i, 0.5, 40);
    for (const e of g.enemies.list) if (e.alive && inCone(w.pos, d, e.pos, range + e.radius, 18)) strike(this.H, e, (b.dmg || 22) * this.H.pow(b), e.pos, this.E, { knock: _b.copy(w.pos).sub(e.pos).normalize().multiplyScalar(b.pull ? 6 : -4) }); } }
}
/** A steady beam from the hand while the trigger is held (drains energy). */
class BeamBasic extends Basic {
  constructor(H, b) { super(H, b); this.ch = [null, null]; }
  pose(i) { return this.ch[i] ? 'spread' : null; }
  tick(dt) { const g = this.g, P = g.player, b = this.b; for (let i = 0; i < 2; i++) { const on = this.free(i) && g.input.hands[i].triggerHeld && P.energy > 1;
    if (on && !this.ch[i]) this.ch[i] = new Channel(this.H, { ...b, dur: 999, dps: b.dps || 45, width: b.width || 0.08, hex: this.hex, el: this.E }, 'hand', i);
    if (!on && this.ch[i]) { this.ch[i].end(); this.ch[i] = null; }
    if (this.ch[i]) { P.energy -= (b.cost || 9) * dt; this.ch[i].update(dt); } } }
  cleanup() { for (const c of this.ch) if (c) c.end(); }
}
/** A cone of flame / frost / sand / sound from the palm while the trigger is held. */
class Spray extends Basic {
  constructor(H, b) { super(H, b); this.t = [0, 0]; }
  pose(i) { return this.trig(i) ? 'open' : null; }
  tick(dt) { const g = this.g, P = g.player, b = this.b, range = b.range || 7; for (let i = 0; i < 2; i++) { this.t[i] -= dt; if (!this.free(i) || !g.input.hands[i].triggerHeld || P.energy < 1) continue; const w = g.rig.hands[i]; P.energy -= (b.cost || 8) * dt;
    for (let k = 0; k < 3; k++) { const s = 0.25; g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (w.dir.x + (Math.random() - 0.5) * s) * range * 2, (w.dir.y + (Math.random() - 0.5) * s) * range * 2, (w.dir.z + (Math.random() - 0.5) * s) * range * 2, this.hex, 0.14, 0.45, -1, 1.5); }
    if (this.t[i] <= 0) { this.t[i] = 0.15; g.input.pulse(i, 0.2, 30); for (const e of g.enemies.list) if (e.alive && inCone(w.pos, w.dir, e.pos, range + e.radius, b.angle || 22)) strike(this.H, e, (b.dps || 40) * 0.15 * this.H.pow(b), e.pos, this.E, { stMul: 0.4 }); } } }
}
// ------------------------------------------------------------------------------------------------ signature weapons
/** A thrown weapon that always comes home: out along your aim (your swing adds speed), back to the hand that threw it. */
class Returning extends Basic {
  constructor(H, b, hand) { super(H, b); this.hand = hand; this.state = 'hand'; this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.d = 0; this.t = 0; this.hit = new Set(); this.mesh = null; this.spin = 0; this.bounces = 0; this.mul = 1; }
  get inHand() { return this.state === 'hand'; }
  launch(o = {}) {
    const g = this.g, H = this.H, w = g.rig.hands[this.hand]; if (!this.inHand || !w.present) return false;
    if (o.from) this.p.copy(o.from); else this.p.copy(w.pos).addScaledVector(w.dir, 0.3);
    const d = o.dir ? (o.noAim ? _d.copy(o.dir).normalize() : throwAim(H, this.p, _d.copy(o.dir).normalize())) : aimDir(H, this.hand, 9, this.b.range || 34, _d); this.steer = o.steer || null; // o.dir: the way a flung hand was moving
    this.v.copy(d).multiplyScalar(this.b.speed || 36); if (!o.dir) this.v.addScaledVector(w.rel, 0.4); if (o.power) this.v.multiplyScalar(o.power); this.state = 'out'; this.d = 0; this.t = 0; this.hit.clear();
    this.bounces = o.bounces || 0; this.mul = o.mul || 1; this.dmg = o.dmg || this.b.dmg || 34;
    if (!this.mesh && H.propMesh) this.mesh = H.propMesh(this.hand); if (this.mesh) { g.scene.add(this.mesh); this.mesh.visible = true; this.mesh.position.copy(this.p); }
    H.setPropHeld && H.setPropHeld(this.hand, false); g.sfx.play('whoosh', w.pos, 0.8, 0.8); g.input.pulse(this.hand, 0.7, 70); return true;
  }
  turn() { if (this.state !== 'out') return; this.state = 'back'; this.hit.clear(); }
  fly(dt) {
    const g = this.g, H = this.H, w = g.rig.hands[this.hand]; this.t += dt; const sp = this.b.speed || 36;
    if (this.state === 'back') { const target = this.returnTarget(_c); _a.copy(target).sub(this.p); const dd = _a.length();
      if (dd < 0.45 || this.t > 6) { this.catch(); return; } this.v.copy(_a).multiplyScalar(Math.min(sp * 1.4, Math.max(dd * 6, sp)) / dd); }
    else if (this.d > (this.b.range || 34) || this.t > 2.4) this.turn();
    if (this.state === 'out' && this.steer) { // 0.27.4: a thrown shield bends a little toward a demon almost dead ahead of it (a few degrees a second: no lock)
      const S = this.steer, sp2 = this.v.length(), dir = _a.copy(this.v).multiplyScalar(1 / (sp2 || 1)), e = H.pickEnemy(this.p, dir, S.range, S.cone, false, (q) => !this.hit.has(q));
      if (e) { const to = _b.copy(e.pos).sub(this.p).normalize(), ang = Math.acos(Math.max(-1, Math.min(1, dir.dot(to)))); if (ang > 1e-4) { dir.lerp(to, Math.min(1, S.rate * dt / ang)).normalize(); this.v.copy(dir).multiplyScalar(sp2); this.steered = (this.steered || 0) + Math.min(ang, S.rate * dt); } } }
    const step = this.v.length() * dt; _a.copy(this.v).normalize();
    const wh = this.state === 'out' ? g.collision.raycast(this.p.x, this.p.y, this.p.z, _a.x, _a.y, _a.z, step + 0.15) : null;
    if (wh) { g.fx.burst(_b.set(wh.x, wh.y, wh.z), this.hex, 10, 4, 0.06, 0.3); g.sfx.play('stomp', _b, 0.5, 1.5); if (!this.ricochet()) this.turn(); }
    this.p.addScaledVector(this.v, dt); this.d += step;
    if (this.mesh) { this.mesh.position.copy(this.p); this.spin += dt * 16; this.orient(_a); }
    if (Math.random() < 0.7) g.fx.sparkAt(this.p.x, this.p.y, this.p.z, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, this.hex, 0.08, 0.25, 0, 1);
    g.enemies.inRadius(this.p, 0.75, (e) => { if (this.hit.has(e)) return; this.hit.add(e); this.onStrike(e); if (this.state === 'out' && !this.ricochet()) this.onOut(e); });
  }
  orient(dir) { _q.setFromUnitVectors(Z, dir); this.mesh.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(_X, this.spin)); }
  /** Where it flies home to: the throwing hand (your head if that controller is missing). */
  returnTarget(out) { const w = this.g.rig.hands[this.hand]; return out.copy(w.present ? w.pos : this.g.rig.head); }
  /** Bounce to the nearest enemy not hit yet (ricochet throws); false when there is none or no bounces left. */
  ricochet() { if (this.bounces <= 0) return false; const g = this.g; let best = null, bd = 18; for (const e of g.enemies.list) { if (!e.alive || e.passive || this.hit.has(e)) continue; const d = e.pos.distanceTo(this.p); if (d < bd && g.collision.clear(this.p.x, this.p.y, this.p.z, e.pos.x, e.pos.y, e.pos.z)) { bd = d; best = e; } }
    if (!best) return false; this.bounces--; this.v.copy(best.pos).sub(this.p).normalize().multiplyScalar((this.b.speed || 36) * 1.1); this.d = 0; this.t = Math.min(this.t, 1); g.sfx.play('click', this.p, 0.7, 1.6); return true; }
  onStrike(e) { const g = this.g, H = this.H; strike(H, e, this.dmg * this.mul * H.pow(this.b), this.p, this.E, { knock: _b.copy(this.v).normalize().multiplyScalar(9).setY(3) }); if (this.mul > 1) e.stunFor(1.6); g.sfx.play('hit', this.p, 0.9); g.fx.burst(e.pos, this.hex, 12, 5, 0.07, 0.35); g.input.pulse(this.hand, 0.5, 50); }
  onOut() {}
  catch() { const g = this.g, H = this.H, w = g.rig.hands[this.hand]; this.state = 'hand'; if (this.mesh) { this.mesh.visible = false; this.mesh.parent && this.mesh.parent.remove(this.mesh); }
    H.setPropHeld && H.setPropHeld(this.hand, true); g.sfx.play('stomp', w.pos, 0.6, 1.7); g.input.pulse(this.hand, 1, 90); g.fx.burst(w.pos, this.hex, 10, 2, 0.05, 0.25); }
  cleanup() { if (this.mesh && this.mesh.parent) this.mesh.parent.remove(this.mesh); if (!this.inHand) { this.state = 'hand'; this.H.setPropHeld && this.H.setPropHeld(this.hand, true); } }
}
/**
 * Tempest Forge's hammer (the Thunderlord kit), as the player's HERO x HERO recording of 18 Dec shows it. Everything is on the GRIP:
 *   - Squeeze a grip: the hammer appears in that hand (the first time), or flies to it from wherever it lies.
 *   - Let go of the grip: the hammer leaves your hand the way your arm was moving. A still hand drops it at your feet; a swinging arm
 *     throws it. It does not vanish and does not come back by itself: it lies where it lands (a thin beam of light marks it).
 *   - Squeeze a grip again and HOLD it: the hammer flies into that hand. Only click the grip and it starts toward you, then just flies
 *     on and falls, because nothing caught it.
 *   - A trigger without the hammer does nothing.
 * THE THROW (the player's three recordings of 18 Dec, 12:47, 12:52 and 15:18):
 *   - Hold that hand's trigger and the hammer spins up ("charge it up"). Only click the trigger and it does not get going.
 *   - Let go of the grip while it is spun up and it flies off hard; you do not have to move your arm. Let go when it is not spun up and
 *     it just drops ("it won't go fling").
 *   - It lies where it lands for as long as you like. Thrown at nothing, it flies off and at some point it is simply gone (the next grip
 *     makes it appear in your hand again).
 *   - A grip calls it back at any moment, even in mid-air. It hits what is in its way coming back too: an enemy it hit on the way out is
 *     hit a second time. After a charged throw the way back does throw damage; after a drop or a throw by hand it does swing damage.
 * Swing it into enemies (the head does the hitting: H.meleePoint). A / X: a 2-second twirl. A full Lightning Charge makes the next
 * hammer hit chain to three more enemies. (While it twirls you can also punch to fly, or raise it for the ultimate: tempestforge.js.)
 */
const THROW_MIN = 2.0; // hammer-head speed (m/s) above which a throw follows your swing (slower: it flies where the hammer points)
const THROW = { mul: 1.9, swing: 46, gone: 70, life: 5 }; // a charged throw hits this many times harder than the hammer's base; what the way back does after a drop or a hand throw; how far (m) or long (s) it flies at nothing before it is gone
const FREE = { gain: 1.6, max: 28, grav: 11, hurt: 4.5, hard: 8, bounce: 0.28 }; // a hammer let go by hand: arm speed gain, top speed, gravity, the speed at which it hurts, a hard landing, how much a wall gives back
class Hammer extends Returning {
  constructor(H, b) { super(H, b, 1); this.wield = false; this.trail = null; this.trailTag = {}; this.free = false; this.summoned = false; this.drops = 0; this.passes = 0; }
  /** In your hand right now (not lying somewhere, not in the air, and summoned at least once). */
  get wielded() { return this.inHand && this.wield; }
  pose(i) { return i === this.hand && this.wielded ? 'hold' : null; }
  meleeMul(i) { return i === this.hand && this.wielded ? (this.b.melee || 1.6) * (1 + this.H.mod('s1')) : 1; }
  /** Hand i can take the hammer: tracked, alive, not hanging from a bar or holding a spirit. */
  canWield(i) { const g = this.g, P = g.player; return g.rig.hands[i].present && !P.dead && !(P.hooked && P.hooked(i)) && !(g.spirits && g.spirits.holding && g.spirits.holding(i)); }
  tick(dt) {
    const g = this.g, inp = g.input;
    if (this.inHand) {
      // a fresh grip makes the hammer appear (the first time) or takes it out of the other hand; then the hand holding it must keep gripping
      for (let i = 0; i < 2; i++) if (inp.hands[i].gripDown && !(this.wield && i === this.hand) && this.canWield(i)) { this.take(i); break; }
      if (this.wield) {
        const i = this.hand, H = this.H; if (inp.hands[i].aDown && H.whirl) H.whirl(i); // A / X: the hammer whirls
        if (!inp.hands[i].gripHeld) { if (H.charged ? H.charged() : H.whirling && H.whirling()) this.throwNow(); else this.letGo(); } else if (!this.canWield(i)) this.letGo(); // spun up: it is flung. Not spun up: it drops, or goes the way your arm threw it
      }
      return;
    }
    // out of your hands: it stays out until you squeeze a grip, which calls it to that hand. Let that grip go before it arrives and nothing catches it
    for (let i = 0; i < 2; i++) if (inp.hands[i].gripDown && this.canWield(i)) { this.summon(i); break; }
    if (this.state === 'back' && !(g.rig.hands[this.hand].present && inp.hands[this.hand].gripHeld && this.canWield(this.hand))) this.miss();
    this.fly(dt);
    if (this.inHand) return; // caught this frame
    const w = g.rig.hands[this.hand], hex = this.H.lhex ? this.H.lhex() : this.hex;
    if (this.state === 'back' && w.present) this.trail = g.fx.keepBolt(this.trail, this.trailTag, w.pos, this.p, { r: 0.026, hex, jag: 0.06, seg: 16, branches: 2 }); // lightning pulls it home
    else this.trail = g.fx.dropBolt(this.trail, this.trailTag);
  }
  /** Squeeze a grip while the hammer is out: it flies to that hand from wherever it is. */
  summon(i) {
    const g = this.g; this.hand = i; if (this.state !== 'back') { this.state = 'back'; this.hit.clear(); this.t = 0; this.summons = (this.summons || 0) + 1; // (hit.clear: whoever it hit on the way out can be hit again on the way back)
      if (this.sent !== 'throw') this.dmg = THROW.swing * (1 + this.H.mod('s2')); } // after a drop or a throw by hand the way back does swing damage; after a charged throw it keeps its throw damage
    g.sfx.play('zap', this.p, 0.6, 1.3); g.sfx.play('whoosh', g.rig.hands[i].pos, 0.4, 1.5); g.input.pulse(i, 0.5, 50); g.fx.flash(this.p, this.H.lhex ? this.H.lhex() : this.hex, 1.6, 0.15);
  }
  /** It flew off at nothing: it is gone. The next grip makes it appear in your hand, as the first one did. */
  vanish() {
    const g = this.g, hex = this.H.lhex ? this.H.lhex() : this.hex; g.fx.flash(this.p, hex, 1.4, 0.2); g.fx.burst(this.p, hex, 10, 3, 0.06, 0.3); g.sfx.play('zap', this.p, 0.3, 1.6);
    if (this.mesh) { this.mesh.visible = false; this.mesh.parent && this.mesh.parent.remove(this.mesh); } this.trail = g.fx.dropBolt(this.trail, this.trailTag);
    this.state = 'hand'; this.wield = false; this.free = false; this.spent = false; this.summoned = false; this.v.set(0, 0, 0); this.gone = (this.gone || 0) + 1;
  }
  /** You clicked the grip and let go: the hammer was on its way, nothing caught it, so it flies on and falls. */
  miss() { const s = this.v.length(); if (s > FREE.max) this.v.multiplyScalar(FREE.max / s); this.wallHits = 0; this.tumble = (this.tumble || new THREE.Vector3()).copy(s > 0.5 ? this.v : this.g.rig.headDir).normalize(); this.state = 'out'; this.free = true; this.spent = false; this.hit.clear(); this.d = 0; this.t = 0; this.dmg = (this.b.dmg || 36) * 0.5; this.passes++; this.trail = this.g.fx.dropBolt(this.trail, this.trailTag); }
  /** The thrown hammer: out along the throw (straight at first, then it drops), resting where it lands, or home when summoned. */
  fly(dt) {
    const g = this.g, sp = this.b.speed || 36, hex = this.H.lhex ? this.H.lhex() : this.hex; this.t += dt;
    if (this.state === 'rest') { this.restFx(dt, hex); return; }
    if (this.state === 'back') {
      const target = this.returnTarget(_c); _a.copy(target).sub(this.p); const dd = _a.length();
      if (dd < 0.45 || this.t > 6) { this.catch(); return; } this.v.copy(_a).multiplyScalar(Math.min(Math.max(sp * 1.6, dd * 3.5), 6 + this.t * this.t * 420) / dd); // it tears itself loose slowly, then comes faster and faster: home within a moment from anywhere
    } else { this.v.y -= (this.free ? FREE.grav : this.spent ? 30 : 6.5) * dt; // let go by hand: plain heavy falling. A charged throw: a long heavy arc (and straight down once it is spent)
      if (this.free ? this.t > 9 : (this.d > THROW.gone || this.t > THROW.life)) { this.vanish(); return; } } // thrown at nothing: at some point it is simply gone
    const step = this.v.length() * dt; _a.copy(this.v).normalize();
    if (this.state === 'out') {
      const wh = g.collision.raycast(this.p.x, this.p.y, this.p.z, _a.x, _a.y, _a.z, step + 0.15);
      if (wh && this.free && wh.ny < 0.5 && this.wallHits < 4) { // a hand-thrown hammer does not stick in a wall: it knocks against it and falls
        const vn = this.v.x * wh.nx + this.v.y * wh.ny + this.v.z * wh.nz, sp0 = this.v.length(); this.v.x -= (1 + FREE.bounce) * vn * wh.nx; this.v.y -= (1 + FREE.bounce) * vn * wh.ny; this.v.z -= (1 + FREE.bounce) * vn * wh.nz; this.v.multiplyScalar(0.55); this.wallHits++;
        this.p.set(wh.x + wh.nx * 0.2, wh.y + wh.ny * 0.2, wh.z + wh.nz * 0.2); g.sfx.play('clank', this.p, Math.min(0.9, 0.2 + sp0 * 0.05), 0.6); g.fx.burst(this.p, 0x8a8478, 8, 3, 0.06, 0.4); if (this.mesh) this.mesh.position.copy(this.p); return; }
      if (wh) { this.land(_b.set(wh.x, wh.y, wh.z), _d.set(wh.nx, wh.ny, wh.nz), hex); return; }
      if (this.t > 7 || this.p.y < -140) { this.land(this.p, _d.set(0, 1, 0), hex); return; } // (never lost: it stops where it is)
    }
    this.p.addScaledVector(this.v, dt); this.d += step;
    if (this.mesh) { this.mesh.position.copy(this.p); this.spin += dt * (this.state === 'back' ? 20 : this.free ? Math.min(9, 1.5 + this.v.length() * 0.5) : 9); if (this.free && this.state === 'out' && this.tumble) this.orient(this.tumble); else this.orient(_a); } // (a slow, heavy tumble on the way out; one let go by hand turns end over end about the way it left)
    if (Math.random() < 0.7) g.fx.sparkAt(this.p.x, this.p.y, this.p.z, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, hex, 0.08, 0.25, 0, 1);
    if (this.free && this.state === 'out' && this.v.length() < FREE.hurt) return; // a dropped hammer hurts nobody
    g.enemies.inRadius(this.p, 0.75, (e) => { if (this.hit.has(e)) return; this.hit.add(e); this.onStrike(e); if (this.state === 'out') this.onOut(e); });
  }
  /** It hit a wall or the ground: it stays there until it is summoned. A twirled throw lands head first with a shock; a hammer let go by hand lies flat, and only a hard throw shakes the ground. */
  land(at, n, hex) {
    const g = this.g, sp = this.v.length(), free = this.free, soft = free && sp < FREE.hard; this.state = 'rest'; this.restT = 0; this.lands = (this.lands || 0) + 1; this.landSpeed = sp; this.softLands = (this.softLands || 0) + (soft ? 1 : 0);
    if (free) { // lying on its side: the head on the ground, the handle along the way it was going
      _a.copy(this.v).setY(0); if (_a.lengthSq() < 0.04 && this.tumble) _a.copy(this.tumble).setY(0); if (_a.lengthSq() < 1e-4) _a.set(1, 0, 0); _a.normalize(); this.p.copy(at).addScaledVector(n, 0.15);
      if (this.mesh) { this.mesh.position.copy(this.p); this.mesh.quaternion.setFromUnitVectors(Z, _a); }
    } else { this.p.copy(at).addScaledVector(n, 0.16); if (this.mesh) { this.mesh.position.copy(this.p); this.mesh.quaternion.setFromUnitVectors(Z, _a.copy(n).multiplyScalar(1)); } } // head against the surface, handle sticking out
    this.v.set(0, 0, 0); this.free = false;
    const near = Math.max(0, 1 - this.p.distanceTo(g.rig.head) / 14);
    if (soft) { // dropped, or tossed gently: a heavy clunk, a little grit, nothing more
      const k = Math.min(1, 0.35 + sp / FREE.hard * 0.65); g.sfx.play('clank', this.p, 0.75 * k, 0.5); g.sfx.play('land', this.p, 0.9 * k, 0.7); g.fx.burst(this.p, 0x8a8478, 8, 2.5, 0.07, 0.45); g.fx.ring(_a.copy(this.p).addScaledVector(n, -0.12), n, 0xffffff, 0.7, 0.2);
      if (near > 0) { g.input.pulse(0, near * 0.6 * k, 70); g.input.pulse(1, near * 0.6 * k, 70); } return; }
    g.fx.burst(this.p, hex, 16, 5, 0.07, 0.35); g.fx.burst(this.p, 0x8a8478, 22, 6.5, 0.09, 0.6); g.fx.flash(this.p, hex, 2.6, 0.18); g.fx.ring(_a.copy(this.p).addScaledVector(n, -0.12), n, hex, 2.6, 0.4); g.fx.ring(_a, n, 0xffffff, 1.3, 0.22); // sparks, grit, a shock ring
    g.sfx.play('stomp', this.p, 1, 0.8); g.sfx.play('clank', this.p, 0.8, 0.5); g.sfx.play('zap', this.p, 0.4, 1);
    if (near > 0) { g.input.pulse(0, near, 120); g.input.pulse(1, near, 120); } // you feel it land through the ground
    g.enemies.inRadius(this.p, 2.8, (e) => { if (this.hit.has(e)) return; this.hit.add(e); strike(this.H, e, this.dmg * 0.6 * this.H.pow(this.b), this.p, this.E, { knock: _b.copy(e.pos).sub(this.p).setY(0).normalize().multiplyScalar(8).setY(4.5) }); }); // a shock where it lands
  }
  /** Waiting to be summoned: it crackles now and then, and a thin beam of light stands over it so you can find it. */
  restFx(dt, hex) {
    const g = this.g; this.restT += dt; this.beamT = (this.beamT || 0) - dt;
    if (this.beamT <= 0 && this.p.distanceTo(g.rig.head) > 6) { this.beamT = 0.1; const far = this.p.distanceTo(g.rig.head), r = Math.min(0.9, Math.max(0.05, far * 0.006)); // (as wide from far away as from close by; none when it lies near you, where you can see it)
      g.fx.flashBeam(this.p, _a.copy(this.p).setY(this.p.y + Math.min(60, 12 + far * 0.5)), r, hex, 0.16); g.fx.flashBeam(this.p, _a.copy(this.p).setY(this.p.y + Math.min(60, 12 + far * 0.5)), r * 0.4, 0xffffff, 0.16); }
    this.pingT = (this.pingT || 0) - dt; if (this.pingT <= 0 && this.p.distanceTo(g.rig.head) > 3) { this.pingT = 0.7; g.fx.ring(_a.copy(this.p).setY(this.p.y - 0.1), Y, hex, 1.2 + Math.min(4, this.p.distanceTo(g.rig.head) * 0.06), 0.6); } // a ring pulsing out from it on the ground
    if (Math.random() < dt * 5) g.fx.bolt(this.p, _a.copy(this.p).add(_b.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(0.8)), { r: 0.012, hex, jag: 0.3, seg: 4, branches: 0, life: 0.08 });
  }
  /** Grip: the hammer jumps into hand i. */
  take(i) {
    const g = this.g, was = this.hand, w = g.rig.hands[i]; this.hand = i; this.wield = true; this.summoned = true; this.H.wieldIn && this.H.wieldIn(i, was);
    g.sfx.play('zap', w.pos, 0.35, 1.6); g.sfx.play('clank', w.pos, 0.45, 0.55); g.input.pulse(i, 0.8, 90); g.fx.burst(w.pos, this.H.lhex ? this.H.lhex() : this.hex, 8, 2, 0.05, 0.25);
    this.H.heftDrop && this.H.heftDrop(i); // its weight drops into your hand
  }
  /** The grip opened: the hammer leaves your hand the way your arm was moving. A still hand drops it; a swinging arm throws it. */
  letGo() {
    const g = this.g, H = this.H, i = this.hand, w = g.rig.hands[i]; this.wield = false; H.whirlEnd && H.whirlEnd();
    const v = H.headVel ? H.headVel(i, _c) : _c.copy(w.rel), arm = v.length(); v.multiplyScalar(FREE.gain); if (v.length() > FREE.max) v.setLength(FREE.max); v.add(g.player.vel);
    this.p.copy(H.headPos ? H.headPos(i, _b) : w.pos); this.v.copy(v); this.state = 'out'; this.free = true; this.spent = false; this.sent = 'hand'; this.wallHits = 0; this.d = 0; this.t = 0; this.hit.clear(); this.bounces = 0; this.mul = 1; this.dmg = (this.b.dmg || 36) * Math.min(1, arm / 9) * (1 + H.mod('s2'));
    this.tumble = (this.tumble || new THREE.Vector3()).copy(arm > 0.8 ? v : (w.dir || g.rig.headDir)).normalize(); this.spin = 0;
    if (!this.mesh && H.propMesh) this.mesh = H.propMesh(i); if (this.mesh) { g.scene.add(this.mesh); this.mesh.visible = true; this.mesh.position.copy(this.p); this.mesh.quaternion.copy(w.quat); }
    H.setPropHeld && H.setPropHeld(i, false);
    if (arm > THROW_MIN) { this.throws = (this.throws || 0) + 1; g.sfx.play('whoosh', w.pos, Math.min(0.9, 0.3 + arm * 0.07), 0.6); g.input.pulse(i, Math.min(1, 0.4 + arm * 0.07), 90); } else { this.drops++; g.sfx.play('click', w.pos, 0.3, 0.7); g.input.pulse(i, 0.25, 30); }
  }
  /** Letting go of a twirling hammer: it flies, along your throw if your hand is moving, otherwise where it points. It stays out
   *  until you summon it with a grip. */
  throwNow() {
    const g = this.g, H = this.H, i = this.hand, w = g.rig.hands[i]; this.wield = false; H.whirlEnd && H.whirlEnd();
    const v = H.headVel ? H.headVel(i, _c) : _c.copy(w.rel), sp = v.length(); if (sp < THROW_MIN || v.y < -0.8 * sp) v.copy(w.dir || g.rig.headDir);
    this.free = false; this.spent = false; this.sent = 'throw'; this.launch({ dir: v, from: H.headPos ? H.headPos(i, _b) : null, dmg: (this.b.dmg || 36) * THROW.mul * (1 + H.mod('s2')) }); g.input.pulse(i, 1, 110); g.sfx.play('whoosh', w.pos, 0.9, 0.5); this.throws = (this.throws || 0) + 1; // a deep whoosh and a hard kick as it leaves
  }
  /** Home (when summoned) is the hand whose grip called it. */
  returnTarget(out) { const g = this.g, w = g.rig.hands[this.hand]; return out.copy(w.present ? w.pos : g.rig.head); }
  catch() {
    const g = this.g, H = this.H, i = this.hand, w = g.rig.hands[i], inHandNow = w.present && g.input.hands[i].gripHeld && this.canWield(i);
    if (!inHandNow) { this.miss(); return; } // (nothing there to catch it)
    this.state = 'hand'; this.free = false; if (this.mesh) { this.mesh.visible = false; this.mesh.parent && this.mesh.parent.remove(this.mesh); } this.trail = g.fx.dropBolt(this.trail, this.trailTag);
    if (inHandNow) { this.wield = true; H.wieldIn && H.wieldIn(i); g.sfx.play('stomp', w.pos, 0.9, 1.25); g.sfx.play('clank', w.pos, 0.6, 0.6); g.input.pulse(i, 1, 160); g.fx.burst(w.pos, H.lhex ? H.lhex() : this.hex, 12, 2.4, 0.05, 0.25); g.fx.ring(w.pos, _a.copy(this.v).normalize(), H.lhex ? H.lhex() : this.hex, 0.7, 0.2);
      H.heftKick && H.heftKick(i, this.v, 0.16); } // it slams into your palm and carries your hand back

  }
  onStrike(e) { super.onStrike(e); const H = this.H; H.hammerHit && H.hammerHit(e, 'throw'); if (H.consumeFullCharge && H.consumeFullCharge()) this.chain(e); }
  /** A swing landed (combat.melee): lightning on the enemy, and a full charge chains. */
  onMelee(e, i, sp) { if (i !== this.hand || !this.wielded) return; const H = this.H; strike(H, e, 0, e.pos, this.E); H.hammerHit && H.hammerHit(e, 'swing', sp, i); if (H.consumeFullCharge && H.consumeFullCharge()) this.chain(e); }
  onOut() { if (this.hit.size >= 3) { this.v.multiplyScalar(0.3); this.spent = true; } } // after three enemies it is spent and drops
  chain(from) {
    const g = this.g, H = this.H, hex = H.lhex ? H.lhex() : this.hex; let src = from; const done = new Set([from]);
    for (let k = 0; k < 3; k++) {
      let best = null, bd = 15; for (const e of g.enemies.list) { if (!e.alive || done.has(e)) continue; const d = e.pos.distanceTo(src.pos); if (d < bd) { bd = d; best = e; } }
      if (!best) break; done.add(best); g.fx.bolt(src.pos, best.pos, { r: 0.03, hex, jag: 0.12, seg: 9, branches: 1, life: 0.3 }); strike(H, best, (this.b.dmg || 36) * 0.9 * H.pow(this.b), best.pos, this.E); src = best;
    }
    g.sfx.play('zap', from.pos, 1, 0.8);
  }
  cleanup() { super.cleanup(); this.trail = this.g.fx.dropBolt(this.trail, this.trailTag); this.wield = false; this.free = false; this.summoned = false; }
}
/** Bastion: the shield is on the right arm (its trigger throws it when that is enabled); the left hand punches like Fists. */
class ShieldThrow extends Returning {
  constructor(H, b) { super(H, b, 1); this.fists = new Fists(H, { ...b, melee: b.melee || 1.4 }); this.fists.fistHands = [0]; }
  pose(i) { return i === 0 ? this.fists.pose(0) : null; }
  meleeMul(i) { return i === 0 ? this.fists.meleeMul(0) : 1.2; }
  onMelee(e, i, sp) { if (i === 0) this.fists.onMelee(e, i, sp); }
  tick(dt) { this.fists.tick(dt); const g = this.g, h = g.input.hands[1]; if (h.triggerDown && !this.noTrigger && !g.player.dead && this.free(1)) { if (this.inHand) this.launch({ mul: this.H.consumeShieldCharge ? this.H.consumeShieldCharge() : 1 }); else this.turn(); } if (!this.inHand) this.fly(dt); }
  orient(dir) { _q.setFromUnitVectors(_X, dir); this.mesh.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(_X, this.spin)); }
  onOut() { this.turn(); }
}
/** Razorback: bone talons. Swipe through enemies; fast swipes cut deeper and leave three claw streaks. */
class Talons extends Basic {
  pose(i) { return this.g.input.hands[i].gripHeld ? null : 'claw'; }
  meleeMul() { return (this.b.melee || 1.45) * (1 + this.H.buffRate() * 0.6); }
  onMelee(e, i, sp) { const g = this.g, w = g.rig.hands[i]; _d.copy(w.rel).normalize(); _c.crossVectors(_d, Y); if (_c.lengthSq() < 1e-4) _c.set(1, 0, 0); _c.normalize();
    for (let k = -1; k <= 1; k++) { _a.copy(e.pos).addScaledVector(_c, k * 0.09).addScaledVector(_d, -0.45); _b.copy(_a).addScaledVector(_d, 0.9); g.fx.flashBeam(_a, _b, 0.014, k ? 0xffffff : this.H.pal.glow, 0.18); }
    g.sfx.play('whoosh', w.pos, 0.5, 2.1 + Math.random() * 0.3); if (sp > 6) e.applyStatus('weak', 2, 0.2); }
}
export const BASICS = { palm: Palm, orb: OrbBasic, thrown: Thrown, bow: Bow, fists: Fists, blade: Blade, whip: Whip, beam: BeamBasic, spray: Spray, none: Basic, hammer: Hammer, shieldthrow: ShieldThrow, talons: Talons };
export const BASIC_TEXT = {
  palm: 'Triggers: blasts from your palms', orb: 'Hold a trigger to grow an orb, let go to hurl it', thrown: 'Squeeze to hold a weapon, let go mid-swing to throw',
  hammer: 'Hold either grip: the hammer is in that hand. Swing it; let go mid-swing to throw it (it flies back; squeeze a grip to call it now)', shieldthrow: 'Left trigger: throw the shield, it flies back; right hand punches', talons: 'Swipe through enemies with your talons',
  bow: 'Left trigger: bow. Right trigger at the bow, pull back, let go', fists: 'Punch hard. Hold a trigger to charge a shockwave punch', blade: 'Hold a trigger: blades from your hands, slash',
  whip: 'Hold a trigger and crack your hand like a whip', beam: 'Hold a trigger: steady beam from the palm', spray: 'Hold a trigger: cone of energy from the palm', none: 'Punch',
};

// ------------------------------------------------------------------------------------------------ specials
// SPECIALS[t](H, a, ctx) -> live object or null. ctx: { hand, o: origin, d: aim direction }.
const live = (u, end) => ({ update: u, end: end || (() => {}) });
/** A spinning banana with gravity, then a peel on the ground for a few seconds. */
class Banana {
  constructor(H, a, c) { const g = H.g; this.H = H; this.a = a; this.p = c.o.clone(); this.v = c.d.clone().multiplyScalar(17).add(_a.set(0, 3.5, 0)); this.t = 0; this.peel = 0; this.m = bananaMesh(); g.scene.add(this.m); this.m.position.copy(this.p); g.sfx.play('whoosh', this.p, 0.5, 1.6); }
  update(dt) {
    const g = this.g || this.H.g, H = this.H; this.t += dt;
    if (this.peel > 0) { this.peel -= dt; g.enemies.inRadius(this.p, 0.9, (e) => { if (!e.heavy && !(e.st && e.st.slipT > g.time)) { e.st = e.st || {}; e.st.slipT = g.time + 3; e.stunFor(1.8); e.vel.y = 4; g.sfx.play('bounce', e.pos, 0.6, 1.4); } }); return this.peel > 0; }
    this.v.y -= 15 * dt; const step = this.v.length() * dt; _b.copy(this.v).normalize(); const wh = g.collision.raycast(this.p.x, this.p.y, this.p.z, _b.x, _b.y, _b.z, step + 0.05);
    if (wh || this.t > 4) { if (wh) this.p.set(wh.x, wh.y + 0.03, wh.z); this.peel = 6; this.m.rotation.set(0, Math.random() * 6, 0); this.m.position.copy(this.p); this.m.scale.set(1.3, 0.35, 1.3); g.sfx.play('bounce', this.p, 0.4, 0.8); return true; }
    this.p.addScaledVector(this.v, dt); this.m.position.copy(this.p); this.m.rotation.x += dt * 12; this.m.rotation.z += dt * 7;
    let hitE = null; g.enemies.inRadius(this.p, 0.6, (e) => { hitE = hitE || e; });
    if (hitE) { strike(H, hitE, (this.a.dmg || 16) * H.pow(this.a), this.p, null); if (!hitE.heavy) { hitE.stunFor(1.5); hitE.vel.y = 5; } g.sfx.play('bounce', this.p, 0.7, 1.3); g.fx.burst(this.p, 0xffe14a, 10, 3, 0.06, 0.3); return false; }
    return true;
  }
  end() { this.m.parent && this.m.parent.remove(this.m); }
}
let BANANA_GEO = null;
function bananaMesh() {
  if (!BANANA_GEO) { const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.1, 0, 0), new THREE.Vector3(0, -0.06, 0), new THREE.Vector3(0.1, 0, 0)); BANANA_GEO = new THREE.TubeGeometry(curve, 10, 0.028, 8, false); }
  const m = new THREE.Mesh(BANANA_GEO, new THREE.MeshLambertMaterial({ color: 0xffd93a, emissive: 0x332200 })); m.frustumCulled = false; return m;
}
export const SPECIALS = {
  bolt(H, a, c) { const n = a.count || 1, spr = (a.spread || 8) * Math.PI / 180; for (let k = 0; k < n; k++) { const d = _b.copy(c.d); if (n > 1) d.applyAxisAngle(Y, (k - (n - 1) / 2) * spr); const tgt = a.home ? H.pickEnemy(c.o, d, 90, 30, false) : null; fireProj(H, a, c.o, d, { home: tgt }); } H.cue(a, c.o); return null; },
  volley(H, a, c) { let left = a.count || 8, t = 0; const hand = c.hand; return live((dt) => { t -= dt; while (t <= 0 && left > 0) { t += a.interval || 0.07; left--; const o = handOrigin(H, hand, _b), d = aimDir(H, hand, 8, 90, _d); d.x += (Math.random() - 0.5) * (a.spread || 4) / 60; d.y += (Math.random() - 0.5) * (a.spread || 4) / 60; d.normalize(); const tgt = a.home ? H.pickEnemy(o, d, 90, 35, false) : null; fireProj(H, a, o, d, { home: tgt }); H.g.sfx.play(a.sfx || 'shot', o, 0.3, 1.2); } return left > 0; }); },
  nova(H, a) { const g = H.g, c = g.player.c.clone(), r = a.radius || 6, E = el(a.el); g.fx.ring(c, Y, E.hex, r, 0.45); g.fx.ring(c, _b.set(1, 0, 0), E.hex, r * 0.8, 0.4); g.fx.burst(c, E.hex, 30, r * 1.5, 0.1, 0.5); g.fx.flash(c, E.hex, r * 0.6, 0.2); H.cue(a, c);
    g.enemies.inRadius(c, r, (e) => { _a.copy(e.pos).sub(c); _a.y = Math.max(_a.y, 0) + (a.lift ? 4 : 1); _a.normalize().multiplyScalar(a.knock ?? 12); strike(H, e, (a.dmg || 45) * H.pow(a), c, E, { knock: _a }); if (a.stun) e.stunFor(a.stun); }); g.player.shake = Math.max(g.player.shake, 0.3); return null; },
  cone(H, a, c) { const g = H.g, E = el(a.el), range = a.range || 9; for (let k = 0; k < 26; k++) { const s = 0.5; g.fx.sparkAt(c.o.x, c.o.y, c.o.z, (c.d.x + (Math.random() - 0.5) * s) * range * 2.2, (c.d.y + (Math.random() - 0.5) * s) * range * 2.2, (c.d.z + (Math.random() - 0.5) * s) * range * 2.2, E.hex, 0.16, 0.45, -1, 1.5); } H.cue(a, c.o);
    for (const e of g.enemies.list) if (e.alive && inCone(c.o, c.d, e.pos, range + e.radius, a.angle || 35)) strike(H, e, (a.dmg || 40) * H.pow(a), e.pos, E, { knock: _a.copy(c.d).multiplyScalar(a.knock ?? 8).setY(2) }); return null; },
  beam(H, a, c) { H.cue(a, c.o); return new Channel(H, { ...a, hex: el(a.el).hex, el: el(a.el) }, a.from || 'hand', c.hand); },
  drain(H, a, c) { H.cue(a, c.o); return new Channel(H, { ...a, drain: a.drain || 0.5, hex: el(a.el || 'blood').hex, el: el(a.el || 'blood') }, 'hand', c.hand); },
  chain(H, a, c) { const g = H.g, E = el(a.el || 'storm'); let cur = H.pickEnemy(c.o, c.d, a.range || 55, 14, false); let from = c.o.clone(); const hit = new Set(); H.cue(a, c.o);
    if (!cur) { g.fx.flashBeam(c.o, _a.copy(c.o).addScaledVector(c.d, 20), 0.03, E.hex, 0.15); return null; }
    for (let j = 0; j <= (a.jumps || 4) && cur; j++) { hit.add(cur); g.fx.flashBeam(from, cur.pos, 0.05, E.hex, 0.25); g.fx.flashBeam(from, cur.pos, 0.015, 0xffffff, 0.2); strike(H, cur, (a.dmg || 35) * H.pow(a) * (j ? 0.8 : 1), cur.pos, E); from = cur.pos.clone(); cur = g.enemies.nearest(from, a.jump || 12, (o) => !hit.has(o)); } return null; },
  meteor(H, a, c) { const n = a.count || 1, at = aimPoint(H, c.o, c.d, a.range || 70, new THREE.Vector3()); groundUnder(H, at, at); const items = []; for (let k = 0; k < n; k++) items.push({ t: (a.delay || 0.9) + k * 0.25, at: at.clone().add(_a.set((Math.random() - 0.5) * (a.spread || 0), 0, (Math.random() - 0.5) * (a.spread || 0))), dmg: (a.dmg || 90) * H.pow(a), r: a.radius || 6, style: a.style || 'meteor' }); H.cue(a, c.o); return new Strikes(H, { hex: el(a.el || 'fire').hex, el: el(a.el || 'fire') }, items); },
  rain(H, a, c) { const at = aimPoint(H, c.o, c.d, a.range || 60, new THREE.Vector3()); groundUnder(H, at, at); const items = []; const n = a.count || 14, r = a.radius || 7; for (let k = 0; k < n; k++) { const ang = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; items.push({ t: 0.3 + (a.dur || 1.6) * k / n, at: at.clone().add(_a.set(Math.cos(ang) * d, 0, Math.sin(ang) * d)), dmg: (a.dmg || 18) * H.pow(a), r: 1.4, style: a.style || 'arrow', warn: false }); } H.cue(a, c.o); return new Strikes(H, { hex: el(a.el).hex, el: el(a.el) }, items); },
  wave(H, a, c) { H.cue(a, c.o); return new Wave(H, { ...a, hex: el(a.el || 'earth').hex, el: el(a.el || 'earth') }, groundUnder(H, H.g.player.c, new THREE.Vector3()), _a.copy(c.d)); },
  slam(H, a) { const P = H.g.player; if (P.grounded || P.planted) { H.landingBlast({ dmg: (a.dmg || 60) * 0.7, radius: (a.radius || 7) * 0.8, el: a.el }, a); return null; } H.landing = { dmg: a.dmg || 60, radius: a.radius || 7, el: a.el, a }; P.vel.set(P.vel.x * 0.3, -40, P.vel.z * 0.3); H.g.sfx.play('whoosh', null, 0.8, 0.6); return null; },
  leap(H, a, c) { const P = H.g.player, d = _a.copy(H.g.rig.headDir); d.y = 0; d.normalize(); P.vel.copy(d).multiplyScalar((a.power || 24) * (1 - (a.up ?? 0.55))).setY((a.power || 24) * (a.up ?? 0.55) + 4); P.clearContacts(); if (a.land !== 0) H.landing = { dmg: a.land || 40, radius: a.radius || 5, el: a.el, a }; H.g.sfx.play('whoosh', null, 0.9, 0.7); H.g.fx.burst(P.c, el(a.el).hex, 16, 5, 0.08, 0.4); return null; },
  dash(H, a, c) { H.dashT = a.time || 0.28; H.dashV.copy(c.d).multiplyScalar(a.speed || 38); H.dashA = a; H.dashHit = new Set(); H.g.player.invuln = Math.max(H.g.player.invuln, (a.time || 0.28) + 0.1); H.g.sfx.play('whoosh', null, 0.9, 1.5); return null; },
  zip(H, a, c) { const g = H.g, wh = g.collision.raycast(c.o.x, c.o.y, c.o.z, c.d.x, c.d.y, c.d.z, a.range || 60); if (!wh) { g.sfx.play('deny', null, 0.3); return null; } H.zipTo = new THREE.Vector3(wh.x + wh.nx * 1.2, wh.y + wh.ny * 1.2, wh.z + wh.nz * 1.2); H.zipBeam = g.fx.beam(); H.zipHand = c.hand; H.zipT = 0; g.sfx.play('grapple', c.o, 0.8); return null; },
  blink(H, a, c) { const g = H.g, P = g.player, d = c.d, range = a.range || 18; const o = _a.copy(g.rig.head); const wh = g.collision.raycast(o.x, o.y, o.z, d.x, d.y, d.z, range); const t = wh ? Math.max(0, wh.t - 1.2) : range; const to = _b.copy(d).multiplyScalar(t);
    const E = el(a.el || 'void'); g.fx.burst(P.c, E.hex, 18, 4, 0.08, 0.4); g.rig.moveBy(to.x, to.y, to.z); P.c.add(to); g.rig.resetTracking(); P.clearContacts(); P.vel.multiplyScalar(0.3); g.fx.burst(P.c, E.hex, 18, 4, 0.08, 0.4); g.sfx.play('zap', null, 0.8, 1.5);
    if (a.dmg) SPECIALS.nova(H, { dmg: a.dmg, radius: a.radius || 4, el: a.el, knock: 8, b: a.b, slot: a.slot }); return null; },
  portal(H, a, c) { const g = H.g, from = _a.copy(g.rig.head).addScaledVector(_b.copy(g.rig.headDir).setY(0).normalize(), 2.6); from.y = g.player.c.y + 0.4; const wh = g.collision.raycast(c.o.x, c.o.y, c.o.z, c.d.x, c.d.y, c.d.z, a.range || 60);
    const to = wh ? new THREE.Vector3(wh.x + wh.nx * 1.6, wh.y + wh.ny * 1.6 + (wh.ny > 0.5 ? 0.4 : 0), wh.z + wh.nz * 1.6) : c.o.clone().addScaledVector(c.d, a.range || 60); return new Portals(H, { ...a, hex: el(a.el || 'cosmic').hex }, from.clone(), to); },
  shield(H, a, c) { return new Shield(H, { ...a, hex: el(a.el || 'light').hex, el: el(a.el || 'light'), reflect: a.reflect !== false }, a.hand ?? (c.hand >= 0 ? c.hand : 0)); },
  bubble(H, a) { return new Bubble(H, { ...a, hex: el(a.el || 'force').hex, el: el(a.el || 'force') }); },
  summon(H, a, c) { const g = H.g, n = a.count || 1, out = []; for (let k = 0; k < n; k++) { const p = g.player.c.clone().addScaledVector(_a.copy(g.rig.headDir).setY(0).normalize(), 2).addScaledVector(g.rig.headRight, (k - (n - 1) / 2) * 1.5); if (a.kind !== 'drone') groundUnder(H, p, p).y += a.kind === 'turret' ? 0.3 : 0.5; out.push(new Ally(H, { ...a, hex: el(a.el || 'force').hex, el: el(a.el) }, a.kind || 'turret', p)); } H.cue(a, c.o); return group(out); },
  clone(H, a) { const g = H.g, n = a.count || 1, out = []; for (let k = 0; k < n; k++) { const p = groundUnder(H, g.player.c, new THREE.Vector3()).addScaledVector(g.rig.headRight, (k - (n - 1) / 2) * 2.4 + (n === 1 ? 0 : 0)); out.push(new Decoy(H, { ...a, hex: el(a.el || 'psychic').hex }, p)); } if (a.stealth) H.stealthT = a.stealth; g.sfx.play('zap', null, 0.6, 1.2); return group(out); },
  trap(H, a, c) { const n = a.count || 1, out = []; const at = aimPoint(H, c.o, c.d, a.range || 25, new THREE.Vector3()); groundUnder(H, at, at); for (let k = 0; k < n; k++) out.push(new Trap(H, { ...a, hex: el(a.el || 'storm').hex, el: el(a.el || 'storm') }, at.clone().add(_a.set((k - (n - 1) / 2) * 2.2, 0.05, 0)))); H.g.sfx.play('click', at, 0.6); return group(out); },
  grab(H, a, c) { const e = H.pickEnemy(c.o, c.d, a.range || 40, 12, false); if (!e) { H.g.sfx.play('deny', null, 0.3); return null; } return new Grab(H, { ...a, hex: el(a.el || 'psychic').hex }, e, c.hand >= 0 ? c.hand : 1); },
  pull(H, a, c) { const g = H.g, E = el(a.el || 'gravity'); H.cue(a, c.o); for (const e of g.enemies.list) if (e.alive && inCone(c.o, c.d, e.pos, a.range || 25, a.angle || 35)) { _a.copy(g.player.c).sub(e.pos); const d = _a.length(); _a.normalize(); if (!e.heavy) e.throwAt(_a.multiplyScalar(Math.min(d * 1.6, a.force || 20)).setY(4), 0); e.stunFor(1); strike(H, e, (a.dmg || 12) * H.pow(a), e.pos, E); g.fx.flashBeam(c.o, e.pos, 0.02, E.hex, 0.25); } return null; },
  push(H, a, c) { const g = H.g, E = el(a.el || 'force'); g.fx.ring(c.o, c.d, E.hex, (a.range || 10) * 0.5, 0.35); g.fx.burst(c.o, E.hex, 20, 8, 0.08, 0.4); H.cue(a, c.o); for (const e of g.enemies.list) if (e.alive && inCone(c.o, c.d, e.pos, a.range || 10, a.angle || 40)) { if (!e.heavy) e.throwAt(_a.copy(c.d).multiplyScalar(a.force || 26).setY(5), (a.dmg || 30) * H.pow(a)); else strike(H, e, (a.dmg || 30) * H.pow(a), e.pos, E); if (E.st) strike(H, e, 0, e.pos, E); } return null; },
  vortex(H, a, c) { const at = aimPoint(H, c.o, c.d, a.range || 30, new THREE.Vector3()); return new Vortex(H, { ...a, hex: el(a.el || 'gravity').hex, el: el(a.el || 'gravity') }, at); },
  field(H, a, c) { const at = a.at === 'aim' ? groundUnder(H, aimPoint(H, c.o, c.d, a.range || 30, new THREE.Vector3())) : groundUnder(H, H.g.player.c, new THREE.Vector3()); return new Field(H, { ...a, hex: el(a.el || 'plant').hex, el: el(a.el) }, at); },
  heal(H, a) { const g = H.g, P = g.player; P.heal(P.maxHp * (a.pct || 0.35)); g.fx.burst(P.c, 0x6dffa0, 24, 3, 0.08, 0.6); g.fx.ring(P.c, Y, 0x6dffa0, 2.5, 0.5); g.sfx.play('pickup', null, 0.7); if (a.regen) H.addBuff({ dur: a.regen, regen: 3 }); return null; },
  buff(H, a) { H.addBuff({ dur: a.dur || 8, dmg: a.dmg || 0, speed: a.speed || 0, armor: a.armor || 0, rate: a.rate || 0, hex: el(a.el).hex }); H.g.sfx.play('ult', null, 0.5, 1.4); H.g.fx.ring(H.g.player.c, Y, el(a.el).hex, 2.4, 0.5); return null; },
  stealth(H, a) { H.stealthT = a.dur || 6; H.g.sfx.play('smoke', null, 0.6); H.g.fx.burst(H.g.player.c, 0x8888aa, 20, 3, 0.1, 0.6); return null; },
  timeslow(H, a) { const g = H.g; g.enemies.inRadius(g.player.c, a.radius || 60, (e) => e.applyStatus('slow', a.dur || 4, a.power || 0.75)); g.projectiles.near(g.player.c, a.radius || 60, 'e', (s) => { s.v.multiplyScalar(0.3); s.speed *= 0.3; }); g.fx.ring(g.player.c, Y, 0xbfe6ff, 12, 0.8); g.sfx.play('charge', null, 0.8, 0.5); return null; },
  orbit(H, a) { return new Orbit(H, { ...a, hex: el(a.el || 'metal').hex, el: el(a.el) }); },
  lasso(H, a, c) { const g = H.g, e = H.pickEnemy(c.o, c.d, a.range || 30, 12, false), E = el(a.el || 'light'); if (!e) { g.sfx.play('deny', null, 0.3); return null; } g.fx.flashBeam(c.o, e.pos, 0.02, E.hex, 0.4); _a.copy(g.player.c).sub(e.pos); const d = _a.length(); if (!e.heavy) e.throwAt(_a.normalize().multiplyScalar(Math.min(d * 1.8, 24)).setY(5), 0); e.stunFor(a.stun || 2); strike(H, e, (a.dmg || 20) * H.pow(a), e.pos, E); g.sfx.play('web', c.o, 0.7); return null; },
  boomerang(H, a, c) { return new Boomerang(H, { ...a, hex: el(a.el || 'metal').hex, el: el(a.el) }, c.hand >= 0 ? c.hand : 1, c.o, c.d); },
  mark(H, a, c) { const g = H.g; let n = 0; for (const e of g.enemies.list) if (e.alive && inCone(c.o, c.d, e.pos, a.range || 60, a.angle || 30)) { e.applyStatus('mark', a.dur || 6, a.power || 0.3); g.fx.ring(e.pos, Y, 0xff5a6a, 1.4, 0.5); n++; } g.sfx.play(n ? 'confirm' : 'deny', null, 0.5); return null; },
  roar(H, a) { const g = H.g, c = g.player.c; g.fx.ring(c, Y, el(a.el || 'sound').hex, a.radius || 10, 0.6); g.sfx.play(a.sfx || 'roar', c, 1); g.player.shake = Math.max(g.player.shake, 0.4); g.enemies.inRadius(c, a.radius || 10, (e) => { e.applyStatus('fear', a.dur || 3, 0, c); e.applyStatus('weak', a.dur || 3, a.weak || 0.3); if (a.dmg) strike(H, e, a.dmg * H.pow(a), c, null); }); return null; },
  whirl(H, a) { let n = a.hits || 5, t = 0; return live((dt) => { t -= dt; if (t <= 0 && n > 0) { t = (a.dur || 1) / (a.hits || 5); n--; SPECIALS.nova(H, { ...a, dmg: (a.dmg || 20), radius: a.radius || 3.5, knock: 5 }); } return n > 0; }); },

  /** Monkey: a banana lobbed where you point. Enemies it hits slip over; where it lands it leaves a peel that trips them. */
  banana(H, a, c) { return new Banana(H, a, c); },
  /** Bastion: throw the shield so it bounces through up to N enemies before coming home. */
  ricochet(H, a, c) { if (!H.basic.inHand) H.basic.catch(); H.basic.launch({ bounces: a.bounces || 5, dmg: a.dmg, mul: H.consumeShieldCharge ? H.consumeShieldCharge() : 1 }); H.cue(a, c.o); return null; },
  /** Bastion: hold to turn the shield into a big barrier that reflects shots and soaks hits from the front. */
  block(H, a) { return H.startBlock ? H.startBlock(a) : null; },
  /** Razorback: leap in an arc onto the enemy you point at; landing on it hurts and stuns everything close. */
  pounce(H, a, c) {
    const g = H.g, P = g.player, e = H.pickEnemy(c.o, c.d, a.range || 26, 22, false);
    if (!e) return SPECIALS.leap(H, { ...a, power: 21, up: 0.42, land: (a.dmg || 70) * 0.6, radius: a.radius || 3.5 }, c);
    const G = 15, T = clamp(e.pos.distanceTo(P.c) / 17, 0.35, 1.0); _a.copy(e.pos).sub(P.c); _a.y += 0.5;
    P.clearContacts(); P.vel.set(_a.x / T, _a.y / T + 0.5 * G * T, _a.z / T); H.landing = { dmg: a.dmg || 75, radius: a.radius || 3.6, el: a.el, a };
    g.sfx.play('roar', P.c, 0.5, 1.4); g.sfx.play('whoosh', null, 0.9, 0.8); let t = 0;
    return live((dt) => { t += dt; if (!e.alive) return t < T + 0.4; if (P.c.distanceTo(e.pos) < e.radius + 1.2) { strike(H, e, (a.dmg || 75) * H.pow(a), e.pos, el(a.el), { knock: _b.copy(P.vel).setY(0).normalize().multiplyScalar(6).setY(3) }); e.stunFor(1.6); H.landingBlast({ dmg: (a.dmg || 75) * 0.45, radius: a.radius || 3.6, el: a.el }, a); H.landing = null; P.vel.multiplyScalar(0.2); P.vel.y = Math.max(P.vel.y, 3); return false; } return t < T + 0.4; });
  },};
function group(list) { return list.length === 1 ? list[0] : { update: (dt) => { let any = false; for (const o of list) if (!o.done) { if (o.update(dt)) any = true; else { o.done = true; o.end(); } } return any; }, end: () => { for (const o of list) if (!o.done) { o.done = true; o.end(); } } }; }

/** Sensible cooldowns / energy costs per type, used when the roster entry does not give them. */
export const SPECIAL_DEFAULTS = {
  banana: [1.6, 8], ricochet: [7, 20], block: [1, 4], pounce: [6, 18],
  bolt: [5, 20], volley: [8, 25], nova: [8, 30], cone: [6, 22], beam: [9, 30], drain: [10, 25], chain: [7, 25], meteor: [10, 35], rain: [10, 30], wave: [8, 28], slam: [7, 20], leap: [5, 15], dash: [3, 12], zip: [2.5, 8],
  blink: [3, 14], portal: [14, 30], shield: [12, 25], bubble: [14, 30], summon: [16, 35], clone: [14, 25], trap: [9, 20], grab: [8, 22], pull: [8, 22], push: [6, 20], vortex: [12, 35], field: [12, 28],
  heal: [16, 30], buff: [16, 30], stealth: [14, 20], timeslow: [18, 35], orbit: [14, 30], lasso: [7, 15], boomerang: [5, 15], mark: [10, 15], roar: [12, 25], whirl: [8, 25],
};
/** Preconditions checked before cooldown and energy are spent. */
export const SPECIAL_CHECK = {};
/** One-line description for the HQ card when the roster entry does not write its own. */
export function describe(a) {
  const E = el(a.el), st = E.name ? `, ${E.name}` : '', d = Math.round(a.dmg || 0);
  const T = {
    bolt: `${a.count > 1 ? a.count + ' shots' : 'Shot'}${a.aoe ? ' that explodes' : ''}${a.pierce ? ', pierces' : ''}${a.home ? ', homing' : ''}${st}`, volley: `Rapid ${a.count || 8}-shot barrage${a.home ? ', homing' : ''}${st}`,
    nova: `Blast all around you${a.lift ? ', launches enemies' : ''}${st}`, cone: `Short-range cone${st}`, beam: `Beam for ${a.dur || 1.6} s${st}`, drain: 'Beam that heals you', chain: `Arc jumps between ${(a.jumps || 4) + 1} enemies${st}`,
    meteor: `${a.count > 1 ? a.count + ' strikes' : 'Strike'} from the sky where you point${st}`, rain: `Rain of hits over an area${st}`, wave: `Ground wave rolls forward${st}`, slam: 'Dive and crash down (blast on landing)', leap: 'Huge leap where you look, blast on landing',
    dash: `Dash where you point${a.dmg ? ', hits on the way' : ''}`, zip: 'Line to a wall: zip there', blink: `Teleport ${a.range || 18} m where you point`, portal: 'Linked portals: here and where you point', shield: `Held shield${a.reflect === false ? '' : ' (reflects shots)'}`,
    bubble: 'Dome that stops shots', summon: `${a.count > 1 ? a.count + ' ' : ''}${a.kind || 'turret'}${a.count > 1 ? 's' : ''} fight with you`, clone: 'Decoy that enemies chase', trap: `Mine${a.count > 1 ? 's' : ''} where you point`, grab: 'Lift an enemy, flick to throw',
    pull: 'Yank enemies to you', push: 'Hurl enemies away', vortex: 'Gravity well pulls enemies in', field: `${a.heal ? 'Healing' : 'Damaging'} zone`, heal: 'Heal yourself', buff: 'Power surge (more damage, speed)', stealth: 'Turn invisible',
    timeslow: 'Slow enemies and shots around you', orbit: 'Blades circle you', lasso: 'Lasso an enemy to you', boomerang: 'Returning throw', mark: 'Mark enemies: they take more damage', roar: 'Roar: enemies flee and weaken', whirl: 'Spinning strikes around you',
  };
  return T[a.t] || a.t;
}
