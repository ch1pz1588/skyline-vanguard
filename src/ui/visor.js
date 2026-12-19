// THE VISOR: Aetherion's own head-up display, built from the player's pencil drawing of it (0.14). It replaces the comic cluster that the
// other heroes have at the bottom of their view. What the drawing shows, and where each thing is here:
//   * top: a COMPASS, a blade-shaped strip with ticks and N / NE / E ... that slides as you turn your head;
//   * left and right: two big curved brackets (a ruled outer band, a thick inner arc with a fin), and thin frame lines at the edges;
//   * middle: a level line with a gap for your aim, a small arc at each end, a ladder of ticks on the left, and on the right the
//     ENERGY BAR for boost and hover, which empties from the top;
//   * bottom: the HEALTH arch with its percentage in a tab on top, under it the ULTIMATE CHARGE (a hexagon that fills, inside an open
//     ring), and under that the XP bar with the LEVEL in a tab hanging from it.
// How it is made, for speed on a headset: every fixed line is real geometry (thin ribbons wrapped onto a sphere round your head), so it
// costs only the pixels the lines cover and stays sharp; the compass is one small strip whose picture slides (nothing is redrawn); the
// energy bar is a few triangles that are reshaped; only the bottom cluster is a painted panel, and it is repainted only when a number on
// it changes.
import * as THREE from 'three';
import { Panel, font } from './panel.js';
import { Save } from '../core/save.js';
import { clamp } from '../core/util.js';
import { T } from '../config/tuning.js';

export const VISOR = { dist: 1.05, compassY: 0.336, compassHalf: 0.26, compassSpan: 90, clusterY: -0.4575, clusterW: 0.33, clusterH: 0.385, energy: { cx: 0.13, cy: 0.01, r0: 0.115, r1: 0.15, a0: -20, a1: 40 } };
const D = VISOR.dist, RAD = Math.PI / 180, _c = new THREE.Color(), _p = new THREE.Vector3(), _d = new THREE.Vector3();
/** A point of the flat drawing (x to the right, y up, in metres as seen from 1.05 m) wrapped onto a sphere round the head. */
export function onVisor(x, y, out = new THREE.Vector3()) { const a = x / D, b = y / D, cb = Math.cos(b); return out.set(D * Math.sin(a) * cb, D * Math.sin(b), -D * Math.cos(a) * cb); }
export const css = (hex, a = 1) => `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${a})`;
export const lighten = (hex, t) => { const f = (c) => Math.round(c + (255 - c) * t); return (f((hex >> 16) & 255) << 16) | (f((hex >> 8) & 255) << 8) | f(hex & 255); };

/** Flat line art turned into triangles. Every stroke also lays a wider dark one under itself, so the lines read against a bright sky. */
export class Ink {
  constructor(hex) { this.top = []; this.under = []; _c.setHex(hex); this.rgb = [_c.r, _c.g, _c.b]; _c.setHex(0x020a18); this.dark = [_c.r, _c.g, _c.b]; }
  tri(list, a, b, c, rgb, al) { for (const p of [a, b, c]) list.push(p[0], p[1], rgb[0], rgb[1], rgb[2], al); }
  /** A ribbon along pts (shared corners, so see-through strokes do not double up at the joins). */
  ribbon(list, pts, w, rgb, al) {
    const n = pts.length, L = [], R = [];
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; L.push([pts[i][0] - dy * w / 2, pts[i][1] + dx * w / 2]); R.push([pts[i][0] + dy * w / 2, pts[i][1] - dx * w / 2]); }
    for (let i = 0; i < n - 1; i++) { this.tri(list, L[i], R[i], R[i + 1], rgb, al); this.tri(list, L[i], R[i + 1], L[i + 1], rgb, al); }
  }
  /** A stroke through pts. Long straight runs are cut into short pieces so they follow the sphere. */
  path(pts, w, al = 1) {
    const fine = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04)); for (let k = 1; k <= n; k++) fine.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    this.ribbon(this.under, fine, w + 0.005, this.dark, 0.42 * al); this.ribbon(this.top, fine, w, this.rgb, al); return this;
  }
  line(x1, y1, x2, y2, w, al = 1) { return this.path([[x1, y1], [x2, y2]], w, al); }
  arcPts(cx, cy, r, a0, a1, n = 0) { n = n || Math.max(3, Math.ceil(Math.abs(a1 - a0) / 4)); const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * RAD; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
  /** Part of a circle (angles in degrees, anticlockwise from +x). */
  arc(cx, cy, r, a0, a1, w, al = 1) { return this.path(this.arcPts(cx, cy, r, a0, a1), w, al); }
  /** A filled strip between two rows of points of the same length. */
  strip(A, B, al, under = true) { for (let i = 0; i < A.length - 1; i++) { if (under) { this.tri(this.under, A[i], B[i], B[i + 1], this.dark, 0.3 * al); this.tri(this.under, A[i], B[i + 1], A[i + 1], this.dark, 0.3 * al); } this.tri(this.top, A[i], B[i], B[i + 1], this.rgb, al); this.tri(this.top, A[i], B[i + 1], A[i + 1], this.rgb, al); } return this; }
  /** Everything again, mirrored left to right. */
  mirror() { for (const list of [this.top, this.under]) { const n = list.length; for (let i = 0; i < n; i += 18) for (const k of [0, 2, 1]) { const j = i + k * 6; list.push(-list[j], list[j + 1], list[j + 2], list[j + 3], list[j + 4], list[j + 5]); } } return this; }
  geometry() {
    const all = this.under.concat(this.top), n = all.length / 6, pos = new Float32Array(n * 3), col = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { onVisor(all[i * 6], all[i * 6 + 1], _p); pos.set([_p.x, _p.y, _p.z], i * 3); col.set([all[i * 6 + 2], all[i * 6 + 3], all[i * 6 + 4], all[i * 6 + 5]], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.computeBoundingSphere(); return g;
  }
}
export const inkMaterial = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });

/** The compass strip's picture: all 360 degrees, a tick every 5, a letter every 45. It wraps, and the strip shows a quarter of it at a time. */
export function compassTexture(hex) {
  const W = 2048, H = 96, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], lite = css(lighten(hex, 0.55));
  for (let d = 0; d < 360; d += 5) { const x = d / 360 * W, big = d % 45 === 0, mid = d % 15 === 0, h = big ? 34 : mid ? 24 : 15; c.fillStyle = 'rgba(2,10,24,0.55)'; c.fillRect(x - 3.5, H - h - 6, 7, h + 4); c.fillStyle = big ? '#ffffff' : lite; c.fillRect(x - (big ? 2.5 : 1.5), H - h - 4, big ? 5 : 3, h); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  names.forEach((s, i) => { const main = i % 2 === 0; c.font = font(main ? 52 : 38, 700); c.lineWidth = 7; c.strokeStyle = 'rgba(2,10,24,0.7)'; c.fillStyle = main ? '#ffffff' : lite; for (const x of i ? [i * W / 8] : [0, W]) { c.strokeText(s, x, 30); c.fillText(s, x, 30); } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 4; return t;
}

export class Visor {
  constructor(g, hex) {
    this.g = g; this.hex = hex; this.group = new THREE.Group(); this.group.name = 'visor'; this.heading = 0; this.energyF = -1; this.energyLow = false; this.blink = 0;
    const line = lighten(hex, 0.3), K = new Ink(line);
    // ---- the left side (mirrored for the right): frame lines, the ruled outer band, the thick inner arc with its fin, a chevron
    K.path([[-0.652, 0.03], [-0.667, 0.427], [-0.494, 0.442], [-0.304, 0.276]], 0.003, 0.32); K.path([[-0.656, -0.348], [-0.6, -0.43], [-0.517, -0.49], [-0.39, -0.54], [-0.241, -0.565]], 0.003, 0.32);
    { const cx = -0.1, cy = -0.055; K.arc(cx, cy, 0.5, 143, 216, 0.003, 0.6); K.arc(cx, cy, 0.464, 143, 216, 0.0025, 0.45); K.line(cx + Math.cos(143 * RAD) * 0.464, cy + Math.sin(143 * RAD) * 0.464, cx + Math.cos(143 * RAD) * 0.5, cy + Math.sin(143 * RAD) * 0.5, 0.003, 0.6); K.line(cx + Math.cos(216 * RAD) * 0.464, cy + Math.sin(216 * RAD) * 0.464, cx + Math.cos(216 * RAD) * 0.5, cy + Math.sin(216 * RAD) * 0.5, 0.003, 0.6);
      for (let i = 1, a = 144.6; a < 215; a += 1.6, i++) { const big = i % 5 === 0, r0 = big ? 0.468 : 0.482, co = Math.cos(a * RAD), si = Math.sin(a * RAD); K.line(cx + co * r0, cy + si * r0, cx + co * 0.496, cy + si * 0.496, big ? 0.0028 : 0.002, big ? 0.7 : 0.45); } }
    { const cx = -0.1, cy = -0.02, r = 0.4; K.arc(cx, cy, r, 139, 232, 0.013, 0.78); K.line(cx + Math.cos(139 * RAD) * r, cy + Math.sin(139 * RAD) * r, cx + Math.cos(139 * RAD) * r + 0.045, cy + Math.sin(139 * RAD) * r + 0.016, 0.007, 0.78);
      const A = [], B = []; for (let i = 0; i <= 14; i++) { const u = i / 14, a = (166 + 32 * u) * RAD, wd = 0.036 * (u < 0.1 ? u / 0.1 : Math.pow(1 - (u - 0.1) / 0.9, 0.8)); A.push([cx + Math.cos(a) * 0.386, cy + Math.sin(a) * 0.386]); B.push([cx + Math.cos(a) * (0.386 - wd), cy + Math.sin(a) * (0.386 - wd)]); } K.strip(A, B, 0.55); // the fin
      K.arc(cx, cy, 0.378, 204, 224, 0.008, 0.55); }
    K.path([[-0.275, 0.135], [-0.345, 0.027], [-0.18, -0.185]], 0.0026, 0.5);
    // ---- the left end of the level line: the line, an arc (and a fainter one outside it)
    K.line(-0.19, 0, -0.036, 0, 0.0034, 0.85); K.arc(-0.13, 0, 0.066, 142, 218, 0.004, 0.85); K.arc(-0.13, 0, 0.079, 152, 208, 0.0026, 0.45);
    K.mirror();
    // ---- only on the left: the ladder of ticks. Only on the right: the energy bar's outline and its scale
    for (let a = 135; a <= 225; a += 9) { const co = Math.cos(a * RAD), si = Math.sin(a * RAD), big = a === 180; K.line(-0.13 + co * 0.094, si * 0.094, -0.13 + co * (big ? 0.114 : 0.106), si * (big ? 0.114 : 0.106), 0.0026, big ? 0.8 : 0.55); }
    { const E = VISOR.energy, o = K.arcPts(E.cx, E.cy, E.r1 + 0.003, E.a0 - 1, E.a1 + 1), i = K.arcPts(E.cx, E.cy, E.r0 - 0.003, E.a0 - 1, E.a1 + 1); K.path([...o, ...i.reverse(), o[0]], 0.0028, 0.85);
      for (let a = E.a0; a <= E.a1 + 0.1; a += 6) { const co = Math.cos(a * RAD), si = Math.sin(a * RAD), big = Math.round((a - E.a0) / 6) % 5 === 0; K.line(E.cx + co * (E.r0 - (big ? 0.02 : 0.014)), E.cy + si * (E.r0 - (big ? 0.02 : 0.014)), E.cx + co * (E.r0 - 0.007), E.cy + si * (E.r0 - 0.007), 0.0022, 0.6); } }
    // ---- the compass blade: its outline, a faint fill, and the mark in the middle that the heading is read against
    { const h = VISOR.compassHalf, y = VISOR.compassY, blade = [[-h, y - 0.002], [-h + 0.04, y + 0.021], [h - 0.04, y + 0.021], [h, y - 0.002], [h - 0.04, y - 0.02], [-h + 0.04, y - 0.02], [-h, y - 0.002]]; this.blade = blade;
      K.strip([blade[1], blade[2]], [blade[5], blade[4]], 0.12, false); K.strip([blade[0], blade[1]], [blade[0], blade[5]], 0.12, false); K.strip([blade[2], blade[3]], [blade[4], blade[3]], 0.12, false); K.path(blade, 0.0026, 0.7);
      K.path([[-0.012, y + 0.04], [0, y + 0.026], [0.012, y + 0.04]], 0.003, 0.9); }
    this.lines = new THREE.Mesh(K.geometry(), inkMaterial()); this.lines.renderOrder = 45; this.lines.frustumCulled = false; this.group.add(this.lines); this.tris = this.lines.geometry.attributes.position.count / 3;
    // ---- the compass strip: a strip of the blade's shape, its picture slid sideways by the heading
    { const h = VISOR.compassHalf, y = VISOR.compassY, top = y + 0.019, bot = y - 0.018, xs = [-h + 0.02, -h + 0.045, -0.12, 0, 0.12, h - 0.045, h - 0.02], pos = [], uv = [], idx = [];
      xs.forEach((x, i) => { const tip = i === 0 || i === xs.length - 1, t = tip ? y + 0.009 : top, b = tip ? y - 0.008 : bot; for (const yy of [t, b]) { onVisor(x, yy, _p); pos.push(_p.x, _p.y, _p.z); uv.push((x + h) / (2 * h) * (VISOR.compassSpan / 360), (yy - bot) / (top - bot)); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeBoundingSphere();
      this.compassTex = compassTexture(hex); this.compass = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.compassTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })); this.compass.renderOrder = 46; this.compass.frustumCulled = false; this.group.add(this.compass); }
    // ---- the energy bar's filling: a band that is reshaped as the energy changes (full at the top of the bar)
    { const n = 12; this.eN = n; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 2 * 3), 3)); const idx = []; for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); } geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(onVisor(VISOR.energy.cx + 0.13, 0.03), 0.2);
      this.fillCol = new THREE.Color(hex).lerp(new THREE.Color(0x1466d8), 0.45); this.energy = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: this.fillCol.clone(), transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })); this.energy.renderOrder = 44; this.energy.frustumCulled = false; this.group.add(this.energy); }
    // ---- the bottom cluster: health, ultimate, XP and level. The one painted part (the numbers change)
    this.cluster = new Panel(VISOR.clusterW, VISOR.clusterH, 520 / VISOR.clusterW); this.cluster.interactive = false; this.cluster.draw = (p, c) => this.drawCluster(p, c); const m = this.cluster.mesh; m.renderOrder = 46; m.material.depthTest = false;
    onVisor(0, VISOR.clusterY, m.position); m.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), VISOR.clusterY / D); this.group.add(m); // (tipped back to face your eyes)
  }
  /** Put the whole visor round the head (q: the head's turn, a touch late, from the Hud) and move its live parts. */
  update(dt, head, q) {
    const g = this.g, P = g.player, H = g.hero; this.group.position.copy(head); this.group.quaternion.copy(q);
    // the compass reads where the visor itself points (north is -z, east is +x), so the letters stay still in the world as it turns
    _d.set(0, 0, -1).applyQuaternion(q); if (_d.x * _d.x + _d.z * _d.z > 1e-6) this.heading = (Math.atan2(_d.x, -_d.z) / RAD + 360) % 360; this.compassTex.offset.x = this.heading / 360 - VISOR.compassSpan / 720;
    // energy: the bar's filling, blue; amber when there is not enough left for a boost; flashing red while hover is locked out
    const f = clamp(P.energy / P.maxEnergy, 0, 1); if (Math.abs(f - this.energyF) > 0.004) { this.energyF = f; const E = VISOR.energy, pos = this.energy.geometry.attributes.position, a1 = E.a0 + (E.a1 - E.a0) * f; for (let i = 0; i <= this.eN; i++) { const a = (E.a0 + (a1 - E.a0) * i / this.eN) * RAD, co = Math.cos(a), si = Math.sin(a); onVisor(E.cx + co * E.r0, E.cy + si * E.r0, _p); pos.setXYZ(i * 2, _p.x, _p.y, _p.z); onVisor(E.cx + co * E.r1, E.cy + si * E.r1, _p); pos.setXYZ(i * 2 + 1, _p.x, _p.y, _p.z); } pos.needsUpdate = true; }
    this.blink += dt; const out = !!(H && H.depleted), low = !!(H && H.energyLow && H.energyLow()); this.energyLow = low; this.energyOut = out;
    const mc = this.energy.material.color; if (out) mc.setHex(Math.floor(this.blink * 5) % 2 ? 0xff4a4a : 0x7a1c1c); else if (low) mc.setHex(0xffb03a); else mc.copy(this.fillCol);
  }
  refresh() { this.cluster.refresh(); }
  invalidate() { this.cluster.invalidate(); }
  /** What the painted cluster shows, as one string: the same string means nothing to repaint. */
  sig(fps = '') {
    const g = this.g, P = g.player, H = g.hero, prof = H.prof, full = P.ult >= 100, low = P.hp / P.maxHp < 0.3;
    return ['visor', H.id, Math.ceil(P.hp / P.maxHp * 100), Math.floor(P.ult), full && H.ultHold > 0 ? 1 : 0, low || full ? Math.floor(g.time * 2.6) % 2 : 0, prof.level, Math.round(prof.xp / Math.max(1, Save.xpNeeded(H.id)) * 60), fps].join(',');
  }
  drawCluster(p, c) {
    const g = this.g, P = g.player, H = g.hero; if (!H) return; const prof = H.prof, hex = this.hex, cx = p.cw / 2, line = css(lighten(hex, 0.3)), lite = css(lighten(hex, 0.7)), back = 'rgba(4,16,36,0.62)', shade = 'rgba(2,10,24,0.6)', tick = Math.floor(g.time * 2.6) % 2;
    this.fpsText = g.hud ? g.hud.fpsText : '';
    const hpF = clamp(P.hp / P.maxHp, 0, 1), low = hpF < 0.3, hpCol = low ? (tick ? '#ff9aa4' : '#ff4a5c') : css(hex, 0.92), full = P.ult >= 100, hold = full && H.ultHold > 0;
    const edge = (w = 3, col = line) => { c.lineJoin = 'round'; c.lineWidth = w + 5; c.strokeStyle = shade; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const label = (s, x, y, size, col, maxW = 0) => { c.font = font(size, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(5, size * 0.16); c.strokeStyle = 'rgba(2,10,24,0.85)'; if (maxW) { c.strokeText(s, x, y, maxW); c.fillStyle = col; c.fillText(s, x, y, maxW); } else { c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); } };
    // health: an arch that fills from the left, and its percentage in the tab on top
    const HY = 266, R1 = 204, R0 = 160, A0 = 207 * RAD, A1 = 333 * RAD, band = (a, b) => { c.beginPath(); c.arc(cx, HY, R1, a, b); c.arc(cx, HY, R0, b, a, true); c.closePath(); };
    band(A0, A1); c.fillStyle = back; c.fill(); if (hpF > 0.004) { band(A0, A0 + (A1 - A0) * hpF); c.fillStyle = hpCol; c.fill(); c.save(); band(A0, A0 + (A1 - A0) * hpF); c.clip(); c.beginPath(); c.arc(cx, HY, R1 - 8, A0, A1); c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,0.28)'; c.stroke(); c.restore(); }
    for (const a of [249, 291]) { const co = Math.cos(a * RAD), si = Math.sin(a * RAD); c.beginPath(); c.moveTo(cx + co * R0, HY + si * R0); c.lineTo(cx + co * R1, HY + si * R1); c.lineWidth = 7; c.strokeStyle = 'rgba(2,10,24,0.8)'; c.stroke(); }
    band(A0, A1); edge(3, low ? '#ff8a96' : line);
    c.beginPath(); c.moveTo(cx - 62, 10); c.lineTo(cx + 62, 10); c.lineTo(cx + 80, 64); c.lineTo(cx - 80, 64); c.closePath(); c.fillStyle = 'rgba(4,16,36,0.86)'; c.fill(); edge(3, low ? '#ff8a96' : line); label(Math.ceil(hpF * 100) + '%', cx, 39, 46, low ? '#ffd0d5' : '#ffffff');
    // the ultimate: a hexagon that fills from the bottom, inside a ring that is open underneath
    const UY = 322, gold = '#ffc94a', uCol = full ? (tick ? '#fff1c2' : gold) : css(hex, 0.85);
    c.beginPath(); c.arc(cx, UY, 104, 125 * RAD, 415 * RAD); c.lineCap = 'butt'; c.lineWidth = 27; c.strokeStyle = shade; c.stroke(); c.lineWidth = 20; c.strokeStyle = full ? uCol : css(hex, 0.6); c.stroke();
    for (const a of [200, 270, 340]) { const co = Math.cos(a * RAD), si = Math.sin(a * RAD); c.beginPath(); c.moveTo(cx + co * 92, UY + si * 92); c.lineTo(cx + co * 116, UY + si * 116); c.lineWidth = 8; c.strokeStyle = 'rgba(2,10,24,0.9)'; c.stroke(); }
    const hexa = (r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 60 * RAD; if (i) c.lineTo(cx + Math.cos(a) * r, UY + Math.sin(a) * r); else c.moveTo(cx + r, UY); } c.closePath(); }, HR = 64, hh = HR * Math.sin(60 * RAD);
    hexa(HR); c.fillStyle = 'rgba(4,16,36,0.86)'; c.fill(); c.save(); hexa(HR); c.clip(); const lvl = clamp(P.ult / 100, 0, 1); c.fillStyle = uCol; c.fillRect(cx - HR, UY + hh - 2 * hh * lvl, 2 * HR, 2 * hh * lvl + 1); if (lvl > 0.02 && !full) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(cx - HR, UY + hh - 2 * hh * lvl, 2 * HR, 4); } c.restore(); hexa(HR); edge(4, full ? gold : lite);
    if (hold) label('HOLD', cx, UY, 40, '#1a1204');
    // XP: a bar, with the level in the tab hanging from it
    const XY = 452, x0 = cx - 168, x1 = cx + 168, need = Save.xpNeeded(H.id), xf = prof.level >= T.xp.levelCap ? 1 : clamp(prof.xp / need, 0, 1), bar = (a, b) => { c.beginPath(); c.moveTo(a, XY); c.lineTo(a + 10, XY - 7); c.lineTo(b - 10, XY - 7); c.lineTo(b, XY); c.lineTo(b - 10, XY + 7); c.lineTo(a + 10, XY + 7); c.closePath(); };
    bar(x0, x1); c.fillStyle = back; c.fill(); if (xf > 0.01) { c.save(); bar(x0, x1); c.clip(); c.fillStyle = lite; c.fillRect(x0, XY - 8, (x1 - x0) * xf, 16); c.restore(); } bar(x0, x1); edge(2.5);
    c.beginPath(); c.moveTo(cx - 108, XY + 14); c.lineTo(cx + 108, XY + 14); c.lineTo(cx + 68, XY + 104); c.lineTo(cx - 68, XY + 104); c.closePath(); c.fillStyle = 'rgba(4,16,36,0.86)'; c.fill(); edge(3);
    label('LEVEL', cx, XY + 38, 30, lite); label(String(prof.level), cx, XY + 76, 46, '#ffffff');
    if (full) label(hold ? 'KEEP HOLDING' : (H.ultHint || 'ULTIMATE READY'), cx, 584, 28, gold, p.cw - 16); else if (this.fpsText) label(this.fpsText, cx, 584, 26, '#ffffff', p.cw - 16);
  }
  dispose() { this.lines.geometry.dispose(); this.lines.material.dispose(); this.compass.geometry.dispose(); this.compass.material.dispose(); this.compassTex.dispose(); this.energy.geometry.dispose(); this.energy.material.dispose(); this.cluster.tex.dispose(); this.cluster.mesh.geometry.dispose(); this.cluster.mesh.material.dispose(); }
}
