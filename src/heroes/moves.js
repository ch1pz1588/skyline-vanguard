// Shared pieces for heroes whose powers come from hand motion plus grips and triggers (HERO x HERO style): Earthshatter, Bastion Zero
// and Razorback. The big charge crosshair (fills while you hold all four inputs, red when the ultimate is armed), the all-four charge,
// hand motion and hand placement measured in your own frame, cone hits, ground shockwaves and the cracks they leave.
import * as THREE from 'three';
import { strike } from './powers.js';

export const RED = 0xff3b4e, GREY = 0x8a93a6;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);

let TEX = null;
/** The big crosshair (a double hexagon with three arrows and a centre dot) and its fill, white so each use can tint them. */
function textures() {
  if (TEX || typeof document === 'undefined') return TEX;
  const make = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const hex = (x, r, w, from, to) => { x.lineWidth = w; for (let k = 0; k < 6; k++) { const a0 = k * Math.PI / 3 - Math.PI / 2, a1 = a0 + Math.PI / 3, ax = Math.cos(a0) * r, ay = Math.sin(a0) * r, bx = Math.cos(a1) * r, by = Math.sin(a1) * r; x.beginPath(); x.moveTo(ax + (bx - ax) * from, ay + (by - ay) * from); x.lineTo(ax + (bx - ax) * to, ay + (by - ay) * to); x.stroke(); } };
  TEX = {
    big: make((x) => {
      x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 10; hex(x, 118, 10, 0.08, 0.92); hex(x, 86, 6, 0.22, 0.78);
      for (let k = 0; k < 3; k++) { x.save(); x.rotate(k * Math.PI * 2 / 3 - Math.PI / 2); x.beginPath(); x.moveTo(0, -60); x.lineTo(-12, -40); x.lineTo(12, -40); x.closePath(); x.fill(); x.restore(); }
      x.beginPath(); x.arc(0, 0, 9, 0, Math.PI * 2); x.fill();
    }),
    fill: make((x) => { x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 - Math.PI / 2; x[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 80, Math.sin(a) * 80); } x.closePath(); x.globalAlpha = 0.35; x.fill(); }),
  };
  return TEX;
}
function sprite(tex, hex, order) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: hex, transparent: true, depthTest: false, depthWrite: false, fog: false })); s.renderOrder = order; s.visible = false; return s; }

/** The big crosshair 4 m ahead of you while you hold all four inputs: it fills as you charge and turns red when the ultimate is armed. */
export class ChargeReticle {
  constructor(g, hex) { this.g = g; this.hex = hex; const t = textures(); this.big = sprite(t && t.big, hex, 42); this.fill = sprite(t && t.fill, hex, 41); g.scene.add(this.big, this.fill); }
  /** show: holding all four; k: charge 0..1; ready: the ultimate meter is full; armed: charged and ready (red). */
  update(show, k, ready, armed) {
    const g = this.g, rig = g.rig, big = this.big, fill = this.fill; big.visible = fill.visible = !!show && g.mode === 'world'; if (!big.visible) return;
    const p = _a.copy(rig.head).addScaledVector(rig.headDir, 4); big.position.copy(p); fill.position.copy(p);
    big.scale.setScalar(armed ? 1.05 + Math.sin(g.time * 18) * 0.03 : 0.95); big.material.color.setHex(armed ? RED : ready ? this.hex : GREY); big.material.rotation = armed ? g.time * 2.2 : k * 2;
    fill.scale.setScalar(Math.max(0.01, (armed ? 1 : k) * 0.78)); fill.material.color.setHex(armed ? RED : this.hex); fill.material.opacity = ready || k > 0 ? 0.9 : 0.3;
  }
  dispose() { for (const s of [this.big, this.fill]) { s.parent && s.parent.remove(s); s.material.dispose(); } }
}

/** Both grips and both triggers held: a charge that fills over `time` seconds. Armed when it is full and the ultimate meter is full. */
export class FourCharge {
  constructor(H, time = 1.1) { this.H = H; this.time = time; this.reset(); }
  reset() { this.held = false; this.t = 0; this.k = 0; this.armed = false; this.warned = false; }
  /** Call every frame. warn: say so (once) when you charge without a full ultimate meter. */
  update(dt, warn = true) {
    const g = this.H.g, inp = g.input, L = inp.left, R = inp.right, P = g.player;
    if (!(L.gripHeld && L.triggerHeld && R.gripHeld && R.triggerHeld) || P.dead) { if (this.held) this.reset(); return; }
    this.held = true; this.t += dt; this.k = Math.min(1, this.k + dt / this.time);
    const ready = P.ult >= 100, was = this.armed; this.armed = this.k >= 1 && ready;
    if (this.armed && !was) { g.sfx.play('confirm', null, 0.7, 0.8); inp.pulse(0, 1, 90); inp.pulse(1, 1, 90); }
    else if (!this.armed && Math.random() < 0.4) { inp.pulse(0, 0.15 + this.k * 0.35, 25); inp.pulse(1, 0.15 + this.k * 0.35, 25); }
    if (warn && !ready && !this.warned && this.t > 0.35) { this.warned = true; g.hud && g.hud.toast(`ULTIMATE CHARGING: ${Math.floor(P.ult)}% (hit enemies to fill it)`, 0xffd24a, 1.6); g.sfx.play('deny', null, 0.3); }
  }
}

/** Your facing on the ground (level) and your right, as unit vectors. */
function frame(g) { _f.copy(g.rig.headDir).setY(0); if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize(); _r.crossVectors(_f, Y); return _f; }
/** Hand i's velocity from your own arm, in your frame: sp (speed), fwd (where you face), up, out (away from your centre line). */
export function handMotion(g, i, out = {}) {
  // (0.27.3: measured in the player's own units, so a giant's gestures need the same real arm speed as anyone's)
  const v = g.rig.hands[i].rel, k = 1 / (g.rig.size || 1); frame(g); out.sp = v.length() * k; out.fwd = v.dot(_f) * k; out.up = v.y * k; out.out = v.dot(_r) * (i === 1 ? 1 : -1) * k; return out;
}
/** Where hand i is in your frame: fwd (ahead of your eyes), up (above your eyes), side (to your right). */
export function handPlace(g, i, out = {}) {
  const d = _a.copy(g.rig.hands[i].pos).sub(g.rig.head).multiplyScalar(1 / (g.rig.size || 1)); frame(g); out.fwd = d.dot(_f); out.up = d.y; out.side = d.dot(_r); return out;
}
/** Every living enemy within `range` of o inside a cone of `deg` degrees around unit direction dir (very close ones always count). */
export function inCone(g, o, dir, range, deg, fn) {
  const c = Math.cos(deg * Math.PI / 180);
  for (const e of g.enemies.list) { if (!e.alive) continue; _b.copy(e.pos).sub(o); const d = _b.length(); if (d > range + 0.6) continue; if (d > 0.9 && _b.multiplyScalar(1 / d).dot(dir) < c) continue; fn(e, d); }
}
/** The ground under point p (or p's own height when there is none). */
export function groundAt(g, p, out) { const y = g.collision.groundHeight(p.x, p.z, p.y + 0.5, 0); return out.set(p.x, y > -1e8 ? y : g.player.floorY, p.z); }
/**
 * A shockwave from point c on the ground: damage falls off toward the edge, enemies are thrown out and up (and stunned if o.stun),
 * with a ring, a white inner ring, dust and chunks of street thrown up around it (never into your face).
 */
export function groundShock(H, c, r, dmg, o = {}) {
  const g = H.g, hex = o.hex ?? H.pal.glow;
  g.enemies.inRadius(c, r, (e, d) => { const f = 1 - 0.5 * Math.min(1, d / r); strike(H, e, dmg * f, c, o.el, { knock: _a.copy(e.pos).sub(c).setY(0).normalize().multiplyScalar(o.out ?? 10).setY(o.up ?? 7) }); if (o.stun && e.alive) e.stunFor(o.stun); });
  g.fx.ring(_b.copy(c).setY(c.y + 0.06), Y, hex, r, 0.5); g.fx.ring(_b, Y, 0xffffff, r * 0.6, 0.35); g.fx.flash(_b, hex, Math.min(4, 1 + r * 0.25), 0.2);
  for (let k = 0; k < (o.chunks ?? 5); k++) { const a = Math.random() * Math.PI * 2, rr = Math.max(1.6, r * (0.3 + Math.random() * 0.6)); g.fx.debrisAt(_b.set(c.x + Math.cos(a) * rr, c.y + 0.2, c.z + Math.sin(a) * rr), o.rock ?? 0x4a4440, 3, 6, c.y); }
  g.fx.burst(_b.copy(c).setY(c.y + 0.2), o.dust ?? 0xa89c8c, 24, 7, 0.12, 0.6); g.sfx.play('stomp', c, o.vol ?? 1, o.pitch ?? 0.8);
}

let CRACK = null;
/** A scorched star of cracks. */
function crackTex() {
  if (CRACK || typeof document === 'undefined') return CRACK; const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const gr = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(14,12,12,0.8)'); gr.addColorStop(0.4, 'rgba(22,20,20,0.4)'); gr.addColorStop(1, 'rgba(22,20,20,0)'); x.fillStyle = gr; x.fillRect(0, 0, S, S);
  x.strokeStyle = 'rgba(8,8,8,0.95)'; x.lineCap = 'round';
  const crack = (px, py, a, len, w, depth) => {
    let cx = px, cy = py; x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy);
    for (let i = 0; i < 5; i++) { a += (Math.random() - 0.5) * 0.7; cx += Math.cos(a) * len / 5; cy += Math.sin(a) * len / 5; x.lineTo(cx, cy); if (depth > 0 && Math.random() < 0.35) { x.stroke(); crack(cx, cy, a + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6), len * 0.45, w * 0.6, depth - 1); x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy); } }
    x.stroke();
  };
  for (let k = 0; k < 10; k++) crack(S / 2, S / 2, k / 10 * Math.PI * 2 + Math.random() * 0.4, S * (0.32 + Math.random() * 0.16), 5, 2);
  CRACK = new THREE.CanvasTexture(c); CRACK.colorSpace = THREE.SRGBColorSpace; return CRACK;
}
const cracks = []; // a few shared crack decals, reused oldest first
/** Cracks in the ground at c (radius r), fading out over 5 s. Call crackTick(dt) every frame from somewhere that always runs. */
export function groundCrack(g, c, r) {
  let m = cracks.find((q) => !q.parent); if (!m && cracks.length < 4) { m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 2; cracks.push(m); }
  if (!m) { m = cracks.reduce((a, q) => (q.userData.t < a.userData.t ? q : a)); }
  m.position.set(c.x, c.y + 0.02, c.z); m.scale.setScalar(r); m.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2); m.material.opacity = 1; m.userData.t = 5; g.scene.add(m);
}
export function crackTick(dt) { for (const m of cracks) { if (!m.parent) continue; m.userData.t -= dt; m.material.opacity = Math.min(1, m.userData.t / 1.5); if (m.userData.t <= 0) m.parent.remove(m); } }
export function clearCracks() { for (const m of cracks) m.parent && m.parent.remove(m); }
