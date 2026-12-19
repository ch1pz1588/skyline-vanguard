// Things in the world that you move with: bars and climbing holds you hang and swing from, bounce pads, and the HQ training gym.
// Bars and holds are grabbed with the grip button: the hand locks onto the bar and you hang from it on your arm (game/player.js does
// the swinging). Pads throw you upward when your body lands on them or a hand slaps them.
// Everything is solid (boxes in the collision world) and built the same way on every machine, so nothing here goes over the network.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './citygen.js';
import { Rng } from '../core/util.js';
import { Panel, THEME } from '../ui/panel.js';

const Y0 = CITY.HQ_ROOF;
/** The training gym on the back half of the HQ roof, behind the console. x/z are world metres, heights are above the roof. */
/** The Battle Hub: a floating arena island high above the south of the city (see game/arena.js). */
export const ARENA = { x: 0, y: 300, z: 520, half: 28 };

export const GYM = {
  y: Y0,
  spawn: { x: 0, z: 1.3, yaw: 0 },                                   // where Training starts you, facing the gym
  monkey: { x0: -4.6, x1: -3.3, z: -1.3, step: 0.55, n: 11, y: 1.95 }, // monkey bars: 11 rungs from z = -1.3 going away from the console
  high: { x0: -1.45, x1: 1.45, z: -5.6, y: 2.15 },                    // the swing bar, with a launch pad in front of it
  pads: [{ x: 0, z: -3.0, boost: 7.2 }, { x: 4.2, z: -1.8, boost: 8.5 }, { x: 6.0, z: -4.6, boost: 10.5 }, { x: 3.8, z: -7.3, boost: 12.5 }],
  tower: { x0: -2.2, x1: 2.2, z0: -12.5, z1: -11.3, h: 5.4 },        // the climbing tower (holds on its front face, z = z1)
  holds: [1.2, 1.62, 2.04, 2.46, 2.88, 3.3, 3.72, 4.14, 4.56, 4.98, 5.3],
  dummies: [{ x: -3.7, z: -9.3 }, { x: 3.5, z: -9.7 }, { x: 7.3, z: -1.0 }],
};
const HOLD_COLORS = [0xff4d6d, 0xffd24a, 0x6dffa0, 0x5cd6ff, 0xb35cff];

export const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 10), ICO = new THREE.IcosahedronGeometry(1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** Merge coloured parts into one geometry (one draw call for the whole gym). Faceted parts keep flat normals. */
export function mergeParts(parts) {
  const geos = parts.map((p) => {
    let g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); g.deleteAttribute('uv');
    _e.set(p.rx || 0, p.ry || 0, p.rz || 0); _q.setFromEuler(_e); _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(p.sx, p.sy, p.sz)); g.applyMatrix4(_m);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3); _c.setHex(p.c);
    for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  });
  return mergeGeometries(geos);
}

/** The pad's top: bold comic rings and an up arrow (white areas take the pad's colour). */
function padTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#0b1020'; x.lineWidth = 14; x.strokeRect(16, 16, 224, 224); x.lineWidth = 8; x.strokeRect(46, 46, 164, 164);
  x.fillStyle = '#0b1020';
  for (let k = 0; k < 2; k++) { const y = 150 - k * 52; x.beginPath(); x.moveTo(78, y + 26); x.lineTo(128, y - 18); x.lineTo(178, y + 26); x.lineTo(178, y + 50); x.lineTo(128, y + 6); x.lineTo(78, y + 50); x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Props {
  constructor(g) {
    this.g = g; this.bars = []; this.pads = []; this.parts = []; this.t = 0;
    this.group = new THREE.Group(); this.group.name = 'props'; g.scene.add(this.group);
    this.nb = { bar: null, point: new THREE.Vector3(), d: 0 };
    this.buildGym(); this.buildCityPads(); this.buildArena(); this.finish();
  }
  /** A solid box (collision only). */
  solid(x0, y0, z0, x1, y1, z1, meta = { kind: 'prop' }) { this.g.collision.add(x0, y0, z0, x1, y1, z1, meta); }
  /** A coloured box you can see, solid unless told otherwise. */
  block(c, x0, y0, z0, x1, y1, z1, solid = true) {
    this.parts.push({ g: BOX, c, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, sx: x1 - x0, sy: y1 - y0, sz: z1 - z0 });
    if (solid) this.solid(x0, y0, z0, x1, y1, z1);
  }
  /** A grabbable bar from a to b. Bars are axis-aligned, so each is also a thin solid box. set/idx name it (for training checks). */
  bar(a, b, { r = 0.03, c = 0xffd24a, set = '', idx = 0, solid = true, look = true } = {}) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length(); if (len > 1e-6) d.multiplyScalar(1 / len); else d.set(1, 0, 0);
    const bar = { a: a.clone(), b: b.clone(), dir: d, len, r, set, idx, min: a.clone().min(b), max: a.clone().max(b) };
    this.bars.push(bar);
    if (look && len > 1e-6) {
      _q.setFromUnitVectors(UP, d); _e.setFromQuaternion(_q);
      this.parts.push({ g: CYL, c, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, sx: r * 1.2, sy: len, sz: r * 1.2, rx: _e.x, ry: _e.y, rz: _e.z });
    }
    if (solid) this.solid(bar.min.x - r, bar.min.y - r, bar.min.z - r, bar.max.x + r, bar.max.y + r, bar.max.z + r, { kind: 'bar' });
    return bar;
  }
  /** A climbing hold on a wall that faces +z: a chunky faceted lump with a short grab bar through it. */
  hold(x, y, z, c, idx) {
    this.parts.push({ g: ICO, c, x, y, z: z - 0.02, sx: 0.1, sy: 0.075, sz: 0.06, ry: idx * 0.7 });
    return this.bar(new THREE.Vector3(x - 0.08, y, z), new THREE.Vector3(x + 0.08, y, z), { r: 0.03, set: 'hold', idx, solid: false, look: false });
  }
  /** A bounce pad: a square pad whose top throws you up at `boost` m/s. */
  pad(x, y, z, boost, half = 0.7, kind = 'gym') {
    const top = y + 0.18; this.solid(x - half, y, z - half, x + half, top, z + half, { kind: 'pad' });
    const p = { x, y, z, top, half, boost, kind, squash: 0, i: this.pads.length }; this.pads.push(p); return p;
  }

  buildGym() {
    const y = Y0, M = GYM.monkey, H = GYM.high, T = GYM.tower, V = (a, b, c) => new THREE.Vector3(a, b, c);
    // --- monkey bars: posts, side rails and 11 rungs, with a step at each end
    const zEnd = M.z - M.step * (M.n - 1), zr0 = M.z + 0.25, zr1 = zEnd - 0.25;
    for (const x of [M.x0, M.x1]) for (const z of [zr0, zr1]) this.bar(V(x, y, z), V(x, y + M.y + 0.04, z), { r: 0.045, c: 0x2b3566, set: 'post' });
    for (const x of [M.x0, M.x1]) this.bar(V(x, y + M.y, zr0), V(x, y + M.y, zr1), { r: 0.034, c: 0xff8a2a, set: 'rail' });
    for (let k = 0; k < M.n; k++) { const z = M.z - k * M.step; this.bar(V(M.x0 + 0.04, y + M.y, z), V(M.x1 - 0.04, y + M.y, z), { r: 0.028, c: 0xffd24a, set: 'monkey', idx: k }); }
    const sx0 = M.x0 - 0.06, sx1 = M.x1 + 0.06;
    for (const [z0, z1] of [[zr0 + 0.06, zr0 + 0.86], [zr1 - 0.86, zr1 - 0.06]]) { this.block(0x3a4a8a, sx0, y, z0, sx1, y + 0.5, z1); this.block(0xffd24a, sx0 + 0.04, y + 0.5, z0 + 0.04, sx1 - 0.04, y + 0.506, z1 - 0.04, false); }
    // --- the swing bar, with a landing mat beyond it
    this.bar(V(H.x0, y + H.y, H.z), V(H.x1, y + H.y, H.z), { r: 0.032, c: 0x5cd6ff, set: 'high' });
    for (const x of [H.x0 - 0.07, H.x1 + 0.07]) this.bar(V(x, y, H.z), V(x, y + H.y + 0.08, H.z), { r: 0.05, c: 0x2b3566, set: 'post' });
    this.block(0x2f55b8, -1.6, y, H.z - 4.6, 1.6, y + 0.06, H.z - 1.4); this.block(0x5cd6ff, -1.5, y + 0.06, H.z - 3.2, 1.5, y + 0.064, H.z - 3.05, false);
    // --- the climbing tower: holds up the front face, and a rail on top to pull yourself over the edge
    const face = T.z1 + 0.06;
    this.block(0x26305e, T.x0, y, T.z0, T.x1, y + T.h, T.z1);
    this.block(0x34407a, T.x0 + 0.12, y + 0.12, T.z1, T.x1 - 0.12, y + T.h - 0.12, T.z1 + 0.012, false);
    this.block(0xffd24a, T.x0 - 0.02, y + T.h - 0.05, T.z0 - 0.02, T.x1 + 0.02, y + T.h + 0.004, T.z1 + 0.02, false);
    GYM.holds.forEach((h, k) => this.hold(k % 2 ? 0.42 : -0.42, y + h, face, HOLD_COLORS[k % 5], k));
    for (let k = 0; k < 6; k++) { this.hold(-1.45, y + 1.4 + k * 0.72, face, HOLD_COLORS[(k + 2) % 5], 20 + k); this.hold(1.45, y + 1.75 + k * 0.62, face, HOLD_COLORS[(k + 4) % 5], 30 + k); }
    const rz = T.z1 - 0.35;
    this.bar(V(T.x0 + 0.45, y + T.h + 0.2, rz), V(T.x1 - 0.45, y + T.h + 0.2, rz), { r: 0.03, c: 0xffd24a, set: 'summit' });
    for (const x of [T.x0 + 0.38, T.x1 - 0.38]) this.bar(V(x, y + T.h, rz), V(x, y + T.h + 0.24, rz), { r: 0.04, c: 0x2b3566, set: 'post' });
    // a flag on the summit
    this.block(0x8b8f9c, T.x1 - 0.32, y + T.h, T.z0 + 0.22, T.x1 - 0.26, y + T.h + 1.4, T.z0 + 0.28, false);
    this.block(0xff4d6d, T.x1 - 0.86, y + T.h + 0.95, T.z0 + 0.235, T.x1 - 0.32, y + T.h + 1.35, T.z0 + 0.265, false);
    // --- bounce pads
    for (const p of GYM.pads) this.pad(p.x, y, p.z, p.boost);
    // --- signs
    const sign = this.sign = new Panel(2.2, 0.34, 420); sign.interactive = false;
    sign.draw = (p) => { p.rect(6, 6, p.cw - 12, p.ch - 12, 'rgba(11,16,32,0.85)', 20, THEME.gold, 5); p.text('TRAINING GYM', p.cw / 2, p.ch / 2 + 2, { size: 96, weight: 700, align: 'center', color: THEME.gold }); };
    sign.mesh.position.set(0, y + 2.75, -0.9); this.group.add(sign.mesh); sign.invalidate();
    const board = this.board = new Panel(1.2, 0.9, 560); board.interactive = false; board.draw = (p) => this.drawBoard(p);
    board.mesh.position.set(-2.3, y + 1.0, 0.25); board.mesh.rotation.y = Math.atan2(0 + 2.3, 3.4 - 0.25); board.mesh.rotation.x = -0.08; this.group.add(board.mesh); board.invalidate(); // (turned towards the console)
  }
  /** Bounce pads on a dozen rooftops around the city (the same ones on every machine): hop from roof to roof. */
  /** The Battle Hub island: a square deck with glowing edges, four pillars with swing bars between them, low cover walls, bounce
   *  pads, and rock hanging underneath. No railings: knocking someone off the edge is part of the game. */
  buildArena() {
    const { x: X, y: Y, z: Z, half: H } = ARENA, b = (c, x0, y0, z0, x1, y1, z1, s = true) => this.block(c, x0, y0, z0, x1, y1, z1, s);
    b(0x1d2444, X - H, Y - 2.5, Z - H, X + H, Y, Z + H);
    for (const [c, k] of [[0x2a3466, 0.45], [0x2f3b78, 0.25]]) { b(c, X - H + 2, Y, Z - k, X + H - 2, Y + 0.02, Z + k, false); b(c, X - k, Y, Z - H + 2, X + k, Y + 0.02, Z + H - 2, false); }
    for (const r of [7, 16]) { b(0x3a2f6a, X - r, Y, Z - r, X + r, Y + 0.025, Z - r + 0.3, false); b(0x3a2f6a, X - r, Y, Z + r - 0.3, X + r, Y + 0.025, Z + r, false); b(0x3a2f6a, X - r, Y, Z - r, X - r + 0.3, Y + 0.025, Z + r, false); b(0x3a2f6a, X + r - 0.3, Y, Z - r, X + r, Y + 0.025, Z + r, false); }
    const E = 0xffb03a; b(E, X - H, Y, Z - H, X + H, Y + 0.08, Z - H + 0.5, false); b(E, X - H, Y, Z + H - 0.5, X + H, Y + 0.08, Z + H, false); b(E, X - H, Y, Z - H, X - H + 0.5, Y + 0.08, Z + H, false); b(E, X + H - 0.5, Y, Z - H, X + H, Y + 0.08, Z + H, false);
    b(0x2b2438, X - H + 3, Y - 9, Z - H + 3, X + H - 3, Y - 2.5, Z + H - 3, false); b(0x241f30, X - H + 9, Y - 17, Z - H + 9, X + H - 9, Y - 9, Z + H - 9, false); b(0x1d1928, X - 8, Y - 26, Z - 8, X + 8, Y - 17, Z + 8, false); b(0xb46bff, X - 3, Y - 31, Z - 3, X + 3, Y - 26, Z + 3, false);
    for (const [px, pz] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) { b(0x39426e, X + px - 1.6, Y, Z + pz - 1.6, X + px + 1.6, Y + 6, Z + pz + 1.6); b(0x5a4026, X + px - 1.7, Y + 6, Z + pz - 1.7, X + px + 1.7, Y + 6.25, Z + pz + 1.7); b(E, X + px - 1.72, Y + 6.1, Z + pz - 1.72, X + px + 1.72, Y + 6.2, Z + pz + 1.72, false); }
    for (const pz of [-13, 13]) this.bar(new THREE.Vector3(X - 11.4, Y + 6.7, Z + pz), new THREE.Vector3(X + 11.4, Y + 6.7, Z + pz), { r: 0.035, c: E, set: 'arena' });
    for (const pz of [-20, 20]) b(0x2d3666, X - 4, Y, Z + pz - 0.6, X + 4, Y + 1.3, Z + pz + 0.6);
    for (const [px, pz] of [[-21, 0], [21, 0], [0, -7], [0, 7]]) this.pad(X + px, Y, Z + pz, 11, 0.8, 'arena');
  }
  buildCityPads() {
    const data = this.g.cityData; if (!data) return; const rng = new Rng(4242), col = this.g.collision, picks = [];
    const cands = data.boxes.filter((b) => b.kind === 'bld' && b.y1 >= 24 && b.y1 <= 120 && b.x1 - b.x0 >= 14 && b.z1 - b.z0 >= 14 && Math.hypot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) > 45);
    for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); const t = cands[i]; cands[i] = cands[j]; cands[j] = t; }
    const R = data.roof, things = [...R.ac.map((a) => [a.x, a.z, Math.max(a.sx, a.sz) / 2, a.y]), ...R.tanks.map((a) => [a.x, a.z, a.r, a.y]), ...R.spires.map((a) => [a.x, a.z, a.base, a.y]), ...R.antennas.map((a) => [a.x, a.z, 0.6, a.y])];
    for (const b of cands) {
      if (picks.length >= 12) break;
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; if (picks.some((q) => Math.hypot(q.x - cx, q.z - cz) < 70)) continue;
      let spot = null;
      for (const [ox, oz] of [[0, 0], [3.5, 0], [-3.5, 0], [0, 3.5], [0, -3.5], [4, 4], [-4, -4], [4, -4], [-4, 4]]) {
        const x = cx + ox, z = cz + oz; if (x - 1.6 < b.x0 || x + 1.6 > b.x1 || z - 1.6 < b.z0 || z + 1.6 > b.z1) continue;
        if (col.inside(x, b.y1 + 1.2, z, 1.0)) continue; // an upper storey of the building is here
        if (things.some((t) => Math.abs(t[3] - b.y1) < 4 && Math.hypot(t[0] - x, t[1] - z) < t[2] + 1.8)) continue;
        spot = { x, z }; break;
      }
      if (!spot) continue; picks.push(spot); this.pad(spot.x, b.y1, spot.z, 16, 0.8, 'city');
    }
  }
  finish() {
    this.mesh = new THREE.Mesh(mergeParts(this.parts), new THREE.MeshLambertMaterial({ vertexColors: true })); this.mesh.name = 'gym'; this.group.add(this.mesh); this.parts = null;
    const n = this.pads.length;
    this.padBase = new THREE.InstancedMesh(BOX, new THREE.MeshLambertMaterial({ color: 0x1a2247, emissive: 0x0a1030 }), n);
    this.padTop = new THREE.InstancedMesh(BOX, new THREE.MeshBasicMaterial({ map: padTexture() }), n);
    for (const p of this.pads) {
      _m.compose(_p.set(p.x, p.y + 0.08, p.z), _q.identity(), _s.set(p.half * 2 + 0.14, 0.16, p.half * 2 + 0.14)); this.padBase.setMatrixAt(p.i, _m);
      this.padTop.setColorAt(p.i, _c.setHex(p.kind === 'city' ? 0xff58e0 : 0x39f3ff)); this.placePad(p);
    }
    this.padTop.instanceColor.needsUpdate = true; this.group.add(this.padBase, this.padTop);
  }
  placePad(p) {
    const s = p.squash, d = s > 0 ? Math.sin((1 - s) * Math.PI * 3) * s * 0.07 : 0; // squashes, then springs back
    _m.compose(_p.set(p.x, p.top - 0.02 - Math.max(0, d), p.z), _q.identity(), _s.set(p.half * 2 * (1 + Math.abs(d) * 0.8), 0.04, p.half * 2 * (1 + Math.abs(d) * 0.8)));
    this.padTop.setMatrixAt(p.i, _m);
  }
  /** A pad just threw someone: squash it and flash a ring. */
  bounced(p) { p.squash = 1; this.g.fx && this.g.fx.ring(_p.set(p.x, p.top + 0.03, p.z).clone(), UP, p.kind === 'city' ? 0xff58e0 : 0x39f3ff, p.half * 2.2, 0.45); }

  // ---- queries (player.js) ----
  /** The bar nearest to point p within maxD, as { bar, point (closest point on it), d }, or null. The result object is reused. */
  nearestBar(p, maxD) {
    let best = null, bd = maxD, qx = 0, qy = 0, qz = 0;
    for (const b of this.bars) {
      if (p.x < b.min.x - maxD || p.x > b.max.x + maxD || p.y < b.min.y - maxD || p.y > b.max.y + maxD || p.z < b.min.z - maxD || p.z > b.max.z + maxD) continue;
      let t = (p.x - b.a.x) * b.dir.x + (p.y - b.a.y) * b.dir.y + (p.z - b.a.z) * b.dir.z; t = t < 0 ? 0 : t > b.len ? b.len : t;
      const x = b.a.x + b.dir.x * t, y = b.a.y + b.dir.y * t, z = b.a.z + b.dir.z * t, d = Math.hypot(p.x - x, p.y - y, p.z - z);
      if (d < bd) { bd = d; best = b; qx = x; qy = y; qz = z; }
    }
    if (!best) return null; const o = this.nb; o.bar = best; o.point.set(qx, qy, qz); o.d = bd; return o;
  }
  /** The pad whose top a sphere of radius r at (x, y, z) is resting on (y = the sphere's lowest point), or null. */
  padAt(x, y, z, r) {
    for (const p of this.pads) if (Math.abs(x - p.x) <= p.half + r && Math.abs(z - p.z) <= p.half + r && y >= p.top - 0.08 && y <= p.top + r + 0.1) return p;
    return null;
  }
  /** Is a point (your head) up on top of the climbing tower? */
  onTower(p) { const T = GYM.tower; return p.x > T.x0 - 0.1 && p.x < T.x1 + 0.1 && p.z > T.z0 - 0.1 && p.z < T.z1 + 0.15 && p.y > Y0 + T.h + 0.35; }

  update(dt) {
    this.t += dt; let moved = false;
    for (const p of this.pads) if (p.squash > 0) { p.squash = Math.max(0, p.squash - dt * 2.6); this.placePad(p); moved = true; }
    if (moved) this.padTop.instanceMatrix.needsUpdate = true;
    this.sign.refresh(); this.board.refresh();
  }

  /** The gym's board: how to use it, or (during Training) the checklist. */
  drawBoard(p) {
    const c = p.ctx;
    const g = this.g, m = g.missions, tr = m && m.active && m.active.kind === 'training' ? m.train : null;
    p.rect(4, 4, p.cw - 8, p.ch - 8, 'rgba(11,16,32,0.9)', 24, tr && tr.done ? THEME.good : THEME.line, 5);
    if (!tr) {
      p.text('HOW TO USE THE GYM', p.cw / 2, 52, { size: 50, weight: 700, align: 'center', color: THEME.gold });
      const rows = [['BARS', 'Hold a grip near a bar to hang. Bend your arm to pull up, sweep it to swing, let go to fly.'], ['PADS', 'Land on a pad, or slap it with a hand, to bounce high.'],
        ['TOWER', 'Grip the coloured holds and climb hand over hand. Pull up on the top rail to get over.'], ['TRAINING', 'Start Training from the console (Missions) for target dummies and a checklist.']];
      rows.forEach(([h, t], k) => { const yy = 112 + k * 98; p.text(h, 30, yy, { size: 34, weight: 700, color: THEME.accent }); p.para(t, 180, yy - 18, p.cw - 205, { size: 29, color: THEME.text, maxLines: 3 }); });
      return;
    }
    const done = tr.tasks.filter((t) => t.done).length;
    p.text(tr.done ? 'TRAINING COMPLETE' : `TRAINING  ${done} / ${tr.tasks.length}`, p.cw / 2, 50, { size: 50, weight: 700, align: 'center', color: tr.done ? THEME.good : THEME.gold });
    tr.tasks.forEach((t, k) => {
      const yy = 104 + k * 52; p.rect(26, yy - 18, 36, 36, t.done ? THEME.good : '#1a2547', 8, THEME.line, 2);
      if (t.done) { c.strokeStyle = '#0b1020'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(34, yy); c.lineTo(42, yy + 9); c.lineTo(55, yy - 9); c.stroke(); } // a tick
      p.text(t.text, 78, yy, { size: 31, weight: 600, color: t.done ? THEME.dim : THEME.text, maxW: p.cw - 210 });
      if (!t.done && t.goal > 1) p.text(`${Math.min(t.goal, Math.floor(t.n))} / ${t.goal}`, p.cw - 30, yy, { size: 29, weight: 600, align: 'right', color: THEME.accent });
    });
  }
}
