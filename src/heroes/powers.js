// Live power objects used by the hero ability library: held shields, bubbles, portals, summoned allies, traps, orbiting blades,
// ground fields, gravity wells, returning weapons, decoys, telekinetic grabs, channelled beams, travelling waves and sky strikes.
// Every object has update(dt) -> keep? and end(). They are owned by a hero (hero.live) and cleaned up when the hero leaves.
// Meshes are tiny and share cached geometry/materials, so even several at once stay inside the Quest draw-call budget.
import * as THREE from 'three';
import { clamp } from '../core/util.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
const MATS = new Map();
export function glowMat(hex, opacity = 0.85, side = THREE.FrontSide) {
  const k = hex + ':' + opacity + ':' + side; let m = MATS.get(k);
  if (!m) { m = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side }); MATS.set(k, m); }
  return m;
}
export const GEO = {
  disc: new THREE.CircleGeometry(1, 28), ring: new THREE.TorusGeometry(1, 0.06, 6, 36), sphere: new THREE.SphereGeometry(1, 18, 12), orb: new THREE.SphereGeometry(1, 10, 8),
  blade: new THREE.BoxGeometry(0.5, 0.025, 0.12), turret: new THREE.CylinderGeometry(0.18, 0.28, 0.6, 8), cone: new THREE.ConeGeometry(0.22, 0.6, 8).rotateX(Math.PI / 2),
  body: new THREE.CapsuleGeometry(0.22, 0.9, 4, 8), head: new THREE.SphereGeometry(0.16, 10, 8), mine: new THREE.CylinderGeometry(0.25, 0.3, 0.08, 10), stick: new THREE.BoxGeometry(0.035, 0.035, 1),
};
function mesh(g, geo, hex, op = 0.85, side) { const m = new THREE.Mesh(geo, glowMat(hex, op, side)); m.frustumCulled = false; m.renderOrder = 19; g.scene.add(m); return m; }
function drop(m) { if (m && m.parent) m.parent.remove(m); }

/** Damage helper shared by every power: hurt + element status + ultimate charge. */
export function strike(H, e, dmg, at, el, o = {}) {
  if (!e || !e.alive) return 0; const dealt = dmg > 0 ? e.hurt(dmg, at || e.pos, o.mult || 1, { knock: o.knock || null, fromPlayer: true }) : 0;
  if (dealt > 0) { H.onHit(e, dealt, null); }
  if (el && el.st && (o.status !== false)) e.applyStatus(el.st, el.d * (o.stMul || 1), el.st === 'burn' || el.st === 'poison' || el.st === 'shock' ? el.p * H.dmgMul() : el.p, H.g.rig.head);
  return dealt;
}

// ------------------------------------------------------------------------------------------------ shields
/** A disc held in front of one hand: blocks (or reflects) enemy shots and bashes enemies you swing it into. */
export class Shield {
  constructor(H, a, hand) { const g = H.g; this.H = H; this.a = a; this.hand = hand; this.t = a.dur || 8; this.r = a.radius || 0.5; this.cool = new Map();
    this.disc = mesh(g, GEO.disc, a.hex, 0.35, THREE.DoubleSide); this.rim = mesh(g, GEO.ring, a.hex, 0.95); this.disc.scale.setScalar(this.r); this.rim.scale.setScalar(this.r); g.sfx.play('confirm', null, 0.5, 0.7); this.blocked = 0; }
  update(dt) {
    const H = this.H, g = H.g, w = g.rig.hands[this.hand]; this.t -= dt; if (this.t <= 0 || !w.present) return false;
    const c = _a.copy(w.pos).addScaledVector(w.dir, 0.14); const n = w.dir; this.disc.position.copy(c); this.rim.position.copy(c);
    _q.setFromUnitVectors(Z, n); this.disc.quaternion.copy(_q); this.rim.quaternion.copy(_q); const pulse = 1 + Math.sin(g.time * 9) * 0.04; this.rim.scale.setScalar(this.r * pulse);
    g.projectiles.near(c, this.r + 1.2, 'e', (s) => { // the shot is about to cross the disc?
      _b.copy(s.p).sub(c); const dPlane = _b.dot(n), lateral = _b.addScaledVector(n, -dPlane).length(); if (Math.abs(dPlane) > 0.6 || lateral > this.r + 0.15) return;
      if (s.v.dot(n) > 0) return; // already flying away
      this.blocked++; g.fx.burst(s.p, this.a.hex, 10, 4, 0.06, 0.3); g.sfx.play('crack', s.p, 0.6, 1.4); g.input.pulse(this.hand, 0.6, 50);
      if (this.a.reflect) { _c.copy(n).multiplyScalar(s.speed * 1.2); g.projectiles.reflect(s, _c, 1.8); } else g.projectiles.kill(s);
    });
    const sp = w.rel.length(); if (sp > 3) g.enemies.inRadius(c, this.r + 0.25, (e) => { const k = this.cool.get(e) || 0; if (g.time < k) return; this.cool.set(e, g.time + 0.4); strike(H, e, (this.a.dmg || 25) * H.pow(this.a) * clamp(sp / 5, 0.6, 2), c, this.a.el, { knock: _d.copy(w.rel).normalize().multiplyScalar(10) }); g.sfx.play('hit', c, 0.9); g.input.pulse(this.hand, 0.9, 80); });
    return true;
  }
  end() { drop(this.disc); drop(this.rim); }
}
/** A dome around you: enemy shots that reach it fizzle, and you take less damage while it lasts. */
export class Bubble {
  constructor(H, a) { const g = H.g; this.H = H; this.a = a; this.t = a.dur || 6; this.r = a.radius || 1.7; this.m = mesh(g, GEO.sphere, a.hex, 0.16, THREE.DoubleSide); this.m.scale.setScalar(this.r); H.armorBuff = Math.max(H.armorBuff || 0, a.armor || 0.5); g.sfx.play('confirm', null, 0.6, 0.6); }
  update(dt) {
    const H = this.H, g = H.g; this.t -= dt; if (this.t <= 0) return false; const c = g.player.c; this.m.position.copy(c); this.m.scale.setScalar(this.r * (1 + Math.sin(g.time * 6) * 0.02));
    g.projectiles.near(c, this.r + 0.3, 'e', (s) => { g.fx.burst(s.p, this.a.hex, 8, 3, 0.06, 0.3); g.projectiles.kill(s); });
    if (this.a.dps) { this.tick = (this.tick || 0) - dt; if (this.tick <= 0) { this.tick = 0.5; g.enemies.inRadius(c, this.r + 0.4, (e) => strike(H, e, this.a.dps * 0.5 * H.pow(this.a), c, this.a.el)); } }
    return true;
  }
  end() { drop(this.m); this.H.armorBuff = 0; }
}

// ------------------------------------------------------------------------------------------------ portals
/** Two linked rings. Fly or walk into one and you come out of the other at the same speed. */
export class Portals {
  constructor(H, a, from, to) { const g = H.g; this.H = H; this.a = a; this.t = a.life || 15; this.p = [from.clone(), to.clone()]; this.cool = 0; this.m = [];
    for (const p of this.p) { const ring = mesh(g, GEO.ring, a.hex, 0.95), disc = mesh(g, GEO.disc, a.hex2 || 0x1b0a3a, 0.5, THREE.DoubleSide); ring.scale.setScalar(1.1); disc.scale.setScalar(1.05); ring.position.copy(p); disc.position.copy(p); this.m.push(ring, disc); }
    g.sfx.play('zap', from, 0.8, 0.6); g.sfx.play('zap', to, 0.8, 0.6); this.used = 0; }
  update(dt) {
    const g = this.H.g, P = g.player; this.t -= dt; if (this.t <= 0) return false; this.cool -= dt;
    for (let i = 0; i < 4; i++) { const m = this.m[i]; m.lookAt(g.rig.head); if (i % 2 === 0) m.rotateZ(g.time * 2); }
    if (Math.random() < 0.5) for (const p of this.p) { const a = Math.random() * 6.283; g.fx.sparkAt(p.x + Math.cos(a), p.y + Math.sin(a), p.z, 0, 0, 0, this.a.hex, 0.08, 0.4, 0, 0); }
    if (this.cool > 0) return true;
    for (let i = 0; i < 2; i++) if (P.c.distanceTo(this.p[i]) < 1.1 || g.rig.head.distanceTo(this.p[i]) < 1.1) {
      const to = this.p[1 - i]; _a.copy(to).sub(P.c); g.rig.moveBy(_a.x, _a.y, _a.z); P.c.add(_a); _b.copy(P.vel); if (_b.lengthSq() < 4) _b.copy(g.rig.headDir).multiplyScalar(3); g.rig.moveBy(_b.x * 0.12, _b.y * 0.12, _b.z * 0.12); P.c.addScaledVector(_b, 0.12);
      g.rig.resetTracking(); P.clearContacts(); this.cool = 0.9; this.used++; g.sfx.play('whoosh', null, 0.8, 0.7); g.fx.burst(to, this.a.hex, 20, 5, 0.08, 0.5); g.input.pulse(0, 0.7, 80); g.input.pulse(1, 0.7, 80); break;
    }
    return true;
  }
  end() { this.m.forEach(drop); }
}

// ------------------------------------------------------------------------------------------------ allies
/** Summoned helper: 'turret' (stays and shoots), 'drone' (follows you and shoots), 'spirit' (runs at enemies and bites). */
export class Ally {
  constructor(H, a, kind, pos) { const g = H.g; this.H = H; this.a = a; this.kind = kind; this.t = a.dur || 14; this.p = pos.clone(); this.v = new THREE.Vector3(); this.fire = 0.4 + Math.random() * 0.4; this.phase = Math.random() * 6;
    this.m = mesh(g, kind === 'turret' ? GEO.turret : kind === 'spirit' ? GEO.body : GEO.orb, a.hex, kind === 'spirit' ? 0.6 : 0.85); if (kind === 'drone') this.m.scale.setScalar(0.22); if (kind === 'spirit') { this.m.rotation.x = Math.PI / 2; }
    this.eye = mesh(g, GEO.orb, 0xffffff, 0.9); this.eye.scale.setScalar(0.07); g.fx.burst(pos, a.hex, 14, 4, 0.07, 0.4); }
  update(dt) {
    const H = this.H, g = H.g, P = g.player; this.t -= dt; if (this.t <= 0) return false; this.phase += dt;
    const range = this.kind === 'spirit' ? 30 : 45; const tgt = g.enemies.nearest(this.p, range);
    if (this.kind === 'drone') { _a.set(Math.cos(this.phase * 1.3) * 1.6, 0.9 + Math.sin(this.phase * 2) * 0.2, Math.sin(this.phase * 1.3) * 1.6).add(P.c); this.p.lerp(_a, 1 - Math.exp(-4 * dt)); }
    if (this.kind === 'spirit') {
      if (tgt) { _a.copy(tgt.pos).sub(this.p); const d = _a.length(); if (d > tgt.radius + 0.9) { this.v.copy(_a).multiplyScalar(13 / d); } else { this.v.multiplyScalar(0.5); this.fire -= dt; if (this.fire <= 0) { this.fire = 0.55; strike(H, tgt, (this.a.dmg || 14) * H.pow(this.a), tgt.pos, this.a.el); g.sfx.play('hit', tgt.pos, 0.6, 1.3); } } }
      else { _a.copy(P.c).sub(this.p); const d = _a.length(); this.v.copy(_a).multiplyScalar(d > 3 ? 9 / d : 0); }
      this.p.addScaledVector(this.v, dt); const gy = g.collision.groundHeight(this.p.x, this.p.z, this.p.y + 1, 0); this.p.y += (gy + 0.5 - this.p.y) * Math.min(1, dt * 8);
      this.m.position.copy(this.p); if (this.v.lengthSq() > 0.1) this.m.rotation.set(Math.PI / 2, 0, -Math.atan2(this.v.x, this.v.z)); this.eye.position.copy(this.p).addScaledVector(this.v.lengthSq() > 0.1 ? _b.copy(this.v).normalize() : Y, 0.5);
      if (Math.random() < 0.3) g.fx.trail(this.p, this.a.hex, 0.2, 0.3); return true;
    }
    this.m.position.copy(this.p); this.eye.position.copy(this.p); this.eye.position.y += this.kind === 'turret' ? 0.35 : 0;
    if (tgt) { this.fire -= dt; if (this.fire <= 0 && g.collision.clear(this.p.x, this.p.y + 0.3, this.p.z, tgt.pos.x, tgt.pos.y, tgt.pos.z)) { this.fire = this.a.rate || 0.6; _a.copy(this.p); _a.y += 0.35; _b.copy(tgt.pos).sub(_a).normalize();
      g.projectiles.fire({ kind: 'bolt', pos: _a, vel: _b.multiplyScalar(80), dmg: (this.a.dmg || 10) * H.pow(this.a), life: 1.2, hex: this.a.hex, knock: 1, onHit: this.a.el && this.a.el.st ? (e) => { if (e) e.applyStatus(this.a.el.st, this.a.el.d * 0.5, this.a.el.p * 0.5); } : null }); g.sfx.play('repulsor', this.p, 0.25, 1.3); } }
    return true;
  }
  end() { drop(this.m); drop(this.eye); this.H.g.fx.burst(this.p, this.a.hex, 8, 3, 0.06, 0.3); }
}
/** A hologram of you: enemies prefer to attack it. It bursts when time runs out. */
export class Decoy {
  constructor(H, a, pos) { const g = H.g; this.H = H; this.a = a; this.t = a.dur || 7; this.target = { pos: pos.clone().setY(pos.y + 1.4), vel: new THREE.Vector3(), hidden: false, sneaking: false, isLocal: false, id: 'decoy', dead: false, prio: 0.15 };
    this.body = mesh(g, GEO.body, a.hex, 0.45); this.head = mesh(g, GEO.head, a.hex, 0.6); this.body.position.copy(pos).setY(pos.y + 0.9); this.head.position.copy(pos).setY(pos.y + 1.6); g.enemies.decoys.push(this.target); g.fx.burst(this.body.position, a.hex, 14, 4, 0.07, 0.4); }
  update(dt) { this.t -= dt; this.body.material.opacity = 0.3 + Math.sin(this.H.g.time * 12) * 0.1; return this.t > 0; }
  end() { const g = this.H.g, i = g.enemies.decoys.indexOf(this.target); if (i >= 0) g.enemies.decoys.splice(i, 1); drop(this.body); drop(this.head);
    if (this.a.dmg) g.combat.explode(this.body.position, 4, this.a.dmg * this.H.pow(this.a), { owner: 'p', hex: this.a.hex, knock: 8 }); }
}

// ------------------------------------------------------------------------------------------------ area powers
/** Mine on the ground: goes off when an enemy comes close. */
export class Trap {
  constructor(H, a, pos) { const g = H.g; this.H = H; this.a = a; this.t = a.life || 25; this.p = pos.clone(); this.m = mesh(g, GEO.mine, a.hex, 0.9); this.m.position.copy(pos); this.arm = 0.5; }
  update(dt) { const g = this.H.g; this.t -= dt; this.arm -= dt; if (this.t <= 0) return false; this.m.material = glowMat(this.a.hex, Math.sin(g.time * 8) > 0 ? 0.95 : 0.4);
    if (this.arm <= 0) { let hit = false; g.enemies.inRadius(this.p, (this.a.radius || 3) * 0.7, () => { hit = true; }); if (hit) { this.boom(); return false; } } return true; }
  boom() { const H = this.H, g = H.g, r = this.a.radius || 3.5; g.combat.explode(this.p, r, (this.a.dmg || 40) * H.pow(this.a), { owner: 'p', hex: this.a.hex, knock: 9 }); if (this.a.el && this.a.el.st) g.enemies.inRadius(this.p, r, (e) => strike(H, e, 0, this.p, this.a.el)); }
  end() { drop(this.m); }
}
/** Blades (or orbs) circling you that cut whatever they touch. */
export class Orbit {
  constructor(H, a) { const g = H.g; this.H = H; this.a = a; this.t = a.dur || 8; this.n = a.count || 3; this.r = a.radius || 1.4; this.m = []; this.cool = new Map(); for (let i = 0; i < this.n; i++) { const m = mesh(g, a.shape === 'orb' ? GEO.orb : GEO.blade, a.hex, 0.95); if (a.shape === 'orb') m.scale.setScalar(0.16); this.m.push(m); } }
  update(dt) { const H = this.H, g = H.g; this.t -= dt; if (this.t <= 0) return false; const c = g.player.c;
    for (let i = 0; i < this.n; i++) { const a = g.time * 4 + i * 6.283 / this.n, m = this.m[i]; m.position.set(c.x + Math.cos(a) * this.r, c.y + 0.2 + Math.sin(g.time * 3 + i) * 0.2, c.z + Math.sin(a) * this.r); m.rotation.y = -a; if (Math.random() < 0.4) g.fx.trail(m.position, this.a.hex, 0.12, 0.2);
      g.enemies.inRadius(m.position, 0.35, (e) => { const k = this.cool.get(e) || 0; if (g.time < k) return; this.cool.set(e, g.time + 0.35); strike(H, e, (this.a.dmg || 12) * H.pow(this.a), m.position, this.a.el, { knock: _a.copy(e.pos).sub(c).normalize().multiplyScalar(5) }); g.sfx.play('hit', m.position, 0.5, 1.4); }); }
    return true; }
  end() { this.m.forEach(drop); }
}
/** A zone on the ground: burns, freezes, poisons or heals (you) every half second. */
export class Field {
  constructor(H, a, pos) { this.H = H; this.a = a; this.t = a.dur || 6; this.p = pos.clone(); this.r = a.radius || 5; this.tick = 0; H.g.sfx.play('whoosh', pos, 0.6, 0.7); }
  update(dt) { const H = this.H, g = H.g, P = g.player; this.t -= dt; if (this.t <= 0) return false; this.tick -= dt;
    if (Math.random() < 0.8) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * this.r; g.fx.sparkAt(this.p.x + Math.cos(a) * d, this.p.y + 0.1, this.p.z + Math.sin(a) * d, 0, 1.5 + Math.random() * 2, 0, this.a.hex, 0.12, 0.6, -1, 1); }
    if (this.a.bolts && Math.random() < 0.35) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * this.r, a2 = a + (Math.random() - 0.5) * 1.6, d2 = Math.sqrt(Math.random()) * this.r; g.fx.bolt(_a.set(this.p.x + Math.cos(a) * d, this.p.y + 0.08, this.p.z + Math.sin(a) * d), _b.set(this.p.x + Math.cos(a2) * d2, this.p.y + 0.3 + Math.random() * 1.8, this.p.z + Math.sin(a2) * d2), { r: 0.028, hex: this.a.hex, jag: 0.22, seg: 8, branches: 1, life: 0.16 }); } // (a lightning field: arcs crawl over the ground and jump up out of it)
    if (this.tick <= 0) { this.tick = 0.5; g.fx.ring(_a.copy(this.p).setY(this.p.y + 0.05), Y, this.a.hex, this.r, 0.5);
      if (this.a.heal && P.c.distanceTo(this.p) < this.r + 1) P.heal(P.maxHp * this.a.heal * 0.5);
      if (this.a.dps || this.a.el) g.enemies.inRadius(this.p, this.r, (e) => strike(H, e, (this.a.dps || 0) * 0.5 * H.pow(this.a), e.pos, this.a.el, { stMul: 0.5 })); }
    return true; }
  end() {}
}
/** Gravity well: drags enemies to its centre and grinds them. */
export class Vortex {
  constructor(H, a, pos) { this.H = H; this.a = a; this.t = a.dur || 4; this.p = pos.clone(); this.r = a.radius || 9; this.tick = 0; this.m = mesh(H.g, GEO.sphere, a.hex, 0.5); this.m.scale.setScalar(0.4); H.g.sfx.play('zap', pos, 0.9, 0.5); }
  update(dt) { const H = this.H, g = H.g; this.t -= dt; if (this.t <= 0) return false; this.tick -= dt; this.m.position.copy(this.p); this.m.scale.setScalar(0.4 + Math.sin(g.time * 10) * 0.08);
    for (let k = 0; k < 3; k++) { const a = Math.random() * 6.283, d = this.r * (0.4 + Math.random() * 0.6); g.fx.sparkAt(this.p.x + Math.cos(a) * d, this.p.y + (Math.random() - 0.5) * 2, this.p.z + Math.sin(a) * d, -Math.cos(a) * d * 1.5 - Math.sin(a) * 4, 0, -Math.sin(a) * d * 1.5 + Math.cos(a) * 4, this.a.hex, 0.09, 0.5, 0, 0.5); }
    g.enemies.inRadius(this.p, this.r, (e) => { if (e.heavy && e.kind === 'titan') return; _a.copy(this.p).sub(e.pos); const d = _a.length(); if (d > 0.6) { e.pos.addScaledVector(_a, Math.min(1, (this.a.force || 7) * dt / d)); } e.stunFor(0.2); });
    if (this.tick <= 0) { this.tick = 0.4; g.enemies.inRadius(this.p, this.r * 0.5, (e) => strike(H, e, (this.a.dps || 30) * 0.4 * H.pow(this.a), this.p, this.a.el, { stMul: 0.4 })); }
    return true; }
  end() { const H = this.H; drop(this.m); if (this.a.burst) H.g.combat.explode(this.p, this.r * 0.6, this.a.burst * H.pow(this.a), { owner: 'p', hex: this.a.hex, knock: 12 }); }
}
/** Thrown weapon that flies out, cuts what it meets and comes back to your hand. */
export class Boomerang {
  constructor(H, a, hand, pos, dir) { this.H = H; this.a = a; this.hand = hand; this.p = pos.clone(); this.v = dir.clone().multiplyScalar(a.speed || 36); this.out = true; this.d = 0; this.hit = new Set(); this.m = mesh(H.g, GEO.blade, a.hex, 0.95); this.t = 0; }
  update(dt) { const H = this.H, g = H.g; this.t += dt; const sp = this.a.speed || 36; const handPos = g.rig.hands[this.hand].present ? g.rig.hands[this.hand].pos : g.rig.head;
    if (this.out) { if (this.d > (this.a.range || 35)) { this.out = false; this.hit.clear(); } } else { _a.copy(handPos).sub(this.p); const d = _a.length(); if (d < 0.6 || this.t > 6) { g.sfx.play('click', null, 0.4); return false; } this.v.copy(_a).multiplyScalar(sp * 1.15 / d); }
    const step = this.v.length() * dt; _a.copy(this.v).normalize(); const wh = g.collision.raycast(this.p.x, this.p.y, this.p.z, _a.x, _a.y, _a.z, step + 0.1); if (wh && this.out) { this.out = false; this.hit.clear(); g.fx.burst(_b.set(wh.x, wh.y, wh.z), this.a.hex, 8, 4); }
    this.p.addScaledVector(this.v, dt); this.d += step; this.m.position.copy(this.p); this.m.rotation.y += dt * 30; if (Math.random() < 0.6) g.fx.trail(this.p, this.a.hex, 0.14, 0.18);
    g.enemies.inRadius(this.p, 0.4, (e) => { if (this.hit.has(e)) return; this.hit.add(e); strike(H, e, (this.a.dmg || 26) * H.pow(this.a), this.p, this.a.el, { knock: _b.copy(this.v).normalize().multiplyScalar(4) }); g.sfx.play('hit', this.p, 0.6); });
    return true; }
  end() { drop(this.m); }
}
/** Telekinetic hold: the target floats in front of your hand; flick the hand (or let the timer run out) to throw it. */
export class Grab {
  constructor(H, a, e, hand) { this.H = H; this.a = a; this.e = e; this.hand = hand; this.t = a.hold || 3.5; this.beam = H.g.fx.beam(); H.g.sfx.play('zap', e.pos, 0.7, 0.7); }
  update(dt) { const H = this.H, g = H.g, e = this.e, w = g.rig.hands[this.hand]; this.t -= dt; if (!e.alive || !w.present) return false;
    _a.copy(w.pos).addScaledVector(w.dir, this.a.close ? 0.55 + e.radius : e.heavy ? 6 : 3 + e.radius); _b.copy(_a).sub(e.pos); const d = _b.length(); if (!e.heavy || e.kind !== 'titan') { e.pos.addScaledVector(_b, Math.min(1, dt * (this.a.close ? 12 : 7))); e.vel.set(0, 0, 0); } e.stunFor(0.3);
    if (this.a.close) this.beam.set(w.pos, w.pos, 0.001, this.a.hex, 0); else this.beam.set(w.pos, e.pos, 0.02, this.a.hex, 0.8); if (Math.random() < 0.5) g.fx.sparkAt(e.pos.x, e.pos.y, e.pos.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, this.a.hex, 0.08, 0.3, 0, 1);
    const sp = w.rel.length(); if ((sp > 3.2 && this.t < (this.a.hold || 3.5) - 0.25) || this.t <= 0) { _c.copy(sp > 3.2 ? w.rel : w.dir).normalize(); e.throwAt(_c.multiplyScalar(clamp(sp * 6, 16, 40)), (this.a.dmg || 45) * H.pow(this.a)); g.sfx.play('whoosh', e.pos, 0.9); g.input.pulse(this.hand, 0.9, 90); return false; }
    return true; }
  end() { this.beam.release(); }
}

// ------------------------------------------------------------------------------------------------ channelled beams and waves
/** A beam held for a while: from one hand, both hands together, or the chest. drain = heals you by part of the damage. */
export class Channel {
  constructor(H, a, from, hand) { this.H = H; this.a = a; this.from = from; this.hand = hand; this.t = a.dur || 2; this.tick = 0; this.beam = H.g.fx.beam(); H.g.sfx.play('cannon', null, 0.6, 1.3); }
  update(dt) { const H = this.H, g = H.g, rig = g.rig; this.t -= dt; if (this.t <= 0) return false; const o = _a, d = _d;
    if (this.from === 'chest') { o.copy(rig.head).addScaledVector(rig.headUp, -0.33).addScaledVector(rig.headDir, 0.25); d.copy(rig.headDir); }
    else if (this.from === 'both' && rig.hands[0].present && rig.hands[1].present) { o.copy(rig.hands[0].pos).add(rig.hands[1].pos).multiplyScalar(0.5); d.copy(rig.hands[0].dir).add(rig.hands[1].dir).normalize(); }
    else { const w = rig.hands[this.hand]; if (!w.present) return true; o.copy(w.rpos).addScaledVector(w.dir, 0.1); d.copy(w.dir); }
    const range = this.a.range || 80, width = this.a.width || 0.3; const wh = g.collision.raycast(o.x, o.y, o.z, d.x, d.y, d.z, range); const len = wh ? wh.t : range; const end = _b.copy(o).addScaledVector(d, len);
    this.beam.set(o, end, width * (0.8 + Math.random() * 0.35), this.a.hex, 0.9); g.fx.flashBeam(o, end, width * 0.3, 0xffffff, 0.04); if (wh && Math.random() < 0.5) g.fx.sparkAt(end.x, end.y, end.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, this.a.hex, 0.1, 0.35);
    g.input.pulse(0, 0.3, 30); g.input.pulse(1, 0.3, 30);
    this.tick -= dt; if (this.tick <= 0) { this.tick = 0.1; const dmg = (this.a.dps || 80) * 0.1 * H.pow(this.a); let total = 0;
      for (const e of g.enemies.list) { if (!e.alive) continue; for (let k = 0; k < e.nSph; k++) { const s = e.sph[k]; _c.set(s.x, s.y, s.z).sub(o); const pr = _c.dot(d); if (pr < 0 || pr > len + s.r) continue; if (_c.addScaledVector(d, -pr).length() < s.r + width) { total += strike(H, e, dmg, end, this.a.el, { stMul: 0.3 }); break; } } }
      if (this.a.drain && total > 0) g.player.heal(total * this.a.drain); }
    return true; }
  end() { this.beam.release(); }
}
/** A wave that rolls along the ground away from you, hitting everything in its path once. */
export class Wave {
  constructor(H, a, pos, dir) { this.H = H; this.a = a; this.p = pos.clone(); this.d = dir.clone().setY(0).normalize(); this.dist = 0; this.hit = new Set(); this.t = 0; H.g.sfx.play('stomp', pos, 0.9); }
  update(dt) { const H = this.H, g = H.g, sp = this.a.speed || 26, w = this.a.width || 3; this.t += dt; const step = sp * dt; this.p.addScaledVector(this.d, step); this.dist += step;
    const gy = g.collision.groundHeight(this.p.x, this.p.z, this.p.y + 2, 0); this.p.y = gy + 0.2;
    for (let k = 0; k < 3; k++) { const s = (Math.random() - 0.5) * w * 2; g.fx.sparkAt(this.p.x - this.d.z * s, this.p.y, this.p.z + this.d.x * s, 0, 3 + Math.random() * 3, 0, this.a.hex, 0.14, 0.4, 8, 1); }
    if (Math.random() < 0.4) g.fx.puff(this.p.x, this.p.y, this.p.z, 0, 1, 0, this.a.hex, 0.8, 0.8, 2, 0.35);
    g.enemies.inRadius(this.p, w, (e) => { if (this.hit.has(e)) return; this.hit.add(e); strike(H, e, (this.a.dmg || 40) * H.pow(this.a), this.p, this.a.el, { knock: _a.copy(this.d).multiplyScalar(8).setY(5) }); });
    return this.dist < (this.a.range || 30); }
  end() {}
}
/** Scheduled hits from above: meteors, lightning, arrow rain, judgement. Each item: { t, at, dmg, r, style }. */
export class Strikes {
  constructor(H, a, items) { this.H = H; this.a = a; this.items = items; this.t = 0; }
  update(dt) { const H = this.H, g = H.g; this.t += dt;
    for (let i = this.items.length - 1; i >= 0; i--) { const s = this.items[i];
      if (s.warn !== false && !s.warned && this.t > s.t - 0.6) { s.warned = true; g.fx.ring(_a.copy(s.at).setY(s.at.y + 0.1), Y, this.a.hex, s.r, 0.6); }
      if (this.t < s.t) continue; this.items.splice(i, 1);
      const top = _b.copy(s.at).setY(s.at.y + 40);
      if (s.style === 'bolt') { g.fx.flashBeam(top, s.at, 0.12, this.a.hex, 0.18); g.fx.flashBeam(top, s.at, 0.04, 0xffffff, 0.12); g.sfx.play('zap', s.at, 0.9); }
      else if (s.style === 'arrow') { g.fx.flashBeam(_c.copy(s.at).setY(s.at.y + 6), s.at, 0.03, this.a.hex, 0.1); }
      else { g.fx.flashBeam(top, s.at, 0.5, this.a.hex, 0.2); }
      if (s.r > 1.5) g.combat.explode(s.at, s.r, s.dmg, { owner: 'p', hex: this.a.hex, knock: 7, silent: s.style === 'arrow' }); else g.enemies.inRadius(s.at, s.r, (e) => strike(H, e, s.dmg, s.at, null));
      if (this.a.el && this.a.el.st) g.enemies.inRadius(s.at, s.r, (e) => strike(H, e, 0, s.at, this.a.el, { stMul: 0.6 }));
    }
    return this.items.length > 0; }
  end() {}
}
