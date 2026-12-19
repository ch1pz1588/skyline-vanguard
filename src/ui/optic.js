// THE OPTIC DISPLAY: Redline's own head-up display, built from the player's pencil drawing of it (0.16). What the drawing shows:
//   * "Everything has a red tint": the whole view is tinted red, as if seen through his visor;
//   * a frame round the view, with a tab at the top holding the COMPASS and a notch at the bottom;
//   * top left, a tag reading OPTIC SYSTEMS ONLINE;
//   * right, OPTIC CORE with a percentage and a bar of ten blocks: the energy for the charged ability (the beam);
//   * middle, the CROSSHAIR FOR ABILITIES inside a wide six-sided frame with a dash either side. The crosshair itself (a broken ring
//     and a cross) is drawn by the hero out in the world, on the thing you are looking at, so both eyes agree on it; the frame is here;
//   * bottom left, HEALTH with its percentage and a bar of ten blocks, beside a round badge;
//   * bottom right, ULTIMATE with its charge bar (ULTIMATE READY when full), beside a badge of his helmet.
// The two badges are this game's own: the drawing's were another company's emblem and character.
// Built like Aetherion's visor (visor.js): fixed lines are geometry on a sphere round the head; only the three small read-outs are painted.
import * as THREE from 'three';
import { Panel, font } from './panel.js';
import { clamp } from '../core/util.js';
import { VISOR, onVisor, Ink, inkMaterial, compassTexture, css, lighten } from './visor.js';
import { T } from '../config/tuning.js';

// Sizes come from T.redline, where each part's meaning is set (0.16.1): the frame is as big as your view and is what Unleashed burns, the
// six-sided box is what the beam burns, the dash is where a burst finds its target. (m: degrees to metres on the display's sphere.)
const R = T.redline, m = (deg) => deg * Math.PI / 180 * VISOR.dist, FW = m(R.fovAz), FH = m(R.frameEl);
export const OPTIC = { tint: 0.26, frame: [FW, FH], box: [m(R.boxAz), m(R.boxEl)], dash: m(R.dashAz), compass: { y: FH + 0.0165, half: 0.085, span: 60 }, core: { x: FW - 0.035, y0: FH - 0.315, y1: FH - 0.065, w: 0.04, n: 10 }, health: [-FW + 0.2, -FH + 0.095], ult: [FW - 0.2, -FH + 0.095], coreBox: [FW - 0.15, FH - 0.075], tag: [-FW + 0.125, FH - 0.082] };
const D = VISOR.dist, _p = new THREE.Vector3(), _d = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Yv = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
/** Put a small panel on the sphere at (x, y) of the flat drawing, turned to face the eyes. */
function place(mesh, x, y) { onVisor(x, y, mesh.position); mesh.quaternion.setFromAxisAngle(Yv, -x / D).multiply(_q.setFromAxisAngle(X, y / D)); mesh.renderOrder = 46; mesh.material.depthTest = false; return mesh; }

export class Optic {
  constructor(g, hex) {
    this.g = g; this.hex = hex; this.group = new THREE.Group(); this.group.name = 'optic'; this.heading = 0; this.coreN = -1; this.coreState = '';
    const line = lighten(hex, 0.25), K = new Ink(line), [fw, fh] = OPTIC.frame;
    // the red tint: one see-through sheet across the whole view, behind every line of the display
    this.tint = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: 0xff2414, transparent: true, opacity: OPTIC.tint, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); this.tint.position.z = -1.6; this.tint.renderOrder = 42; this.tint.frustumCulled = false; this.group.add(this.tint);
    // ---- the frame (left half, mirrored): cut corners, the tab at the top for the compass, the notch at the bottom
    K.path([[0, fh + 0.04], [-0.09, fh + 0.04], [-0.11, fh + 0.025], [-0.17, fh + 0.025], [-0.2, fh], [-fw + 0.05, fh], [-fw, fh - 0.05], [-fw, -fh + 0.05], [-fw + 0.05, -fh], [-0.16, -fh], [-0.13, -fh + 0.03], [0, -fh + 0.03]], 0.004, 0.7);
    K.line(-0.1, -fh + 0.036, 0, -fh + 0.036, 0.008, 0.85); K.path([[-0.2, fh - 0.012], [-0.115, fh - 0.012], [-0.1, fh + 0.002]], 0.0026, 0.45);
    // ---- the six-sided frame round the middle, and the dash beside the crosshair
    { const [bw, bh] = OPTIC.box, ds = OPTIC.dash; K.path([[-0.085, bh], [-bw + 0.062, bh], [-bw, bh / 3]], 0.0034, 0.7); K.path([[-bw, -bh / 3], [-bw + 0.062, -bh], [-0.085, -bh]], 0.0034, 0.7); // (the box: what the beam burns)
      K.strip([[-ds, 0], [-ds * 0.7, 0.0045], [-0.082, 0]], [[-ds, 0], [-ds * 0.7, -0.0045], [-0.082, 0]], 0.75); } // (the dash: with the ring, where a burst finds its target)
    K.mirror();
    // ---- only on the left: the tag's outline with its hatched end, and a column of dots. Only on the right: the bracket beside the core bar
    { const [tx, ty] = OPTIC.tag; K.path([[tx - 0.085, ty + 0.03], [tx + 0.075, ty + 0.03], [tx + 0.1, ty + 0.004], [tx + 0.072, ty - 0.028], [tx - 0.085, ty - 0.028], [tx - 0.085, ty + 0.03]], 0.0028, 0.75);
      for (let k = 0; k < 3; k++) K.strip([[tx - 0.118 + k * 0.011, ty - 0.028], [tx - 0.108 + k * 0.011, ty + 0.03]], [[tx - 0.112 + k * 0.011, ty - 0.028], [tx - 0.102 + k * 0.011, ty + 0.03]], 0.8);
      for (let k = 0; k < 6; k++) K.line(-fw + 0.1, -0.02 - k * 0.022, -fw + 0.1, -0.026 - k * 0.022, 0.004, 0.45); }
    { const C = OPTIC.core, x = C.x - C.w / 2 - 0.012; K.path([[x - 0.07, C.y1 - 0.045], [x, C.y1 - 0.045], [x, C.y0 + 0.03], [x - 0.02, C.y0 + 0.005]], 0.0028, 0.7); K.path([[x + 0.03, C.y0 - 0.04], [x + 0.045, C.y0 - 0.055], [x + 0.075, C.y0 - 0.055]], 0.0028, 0.5); }
    { const c = OPTIC.compass; K.path([[-0.012, c.y - 0.038], [0, c.y - 0.026], [0.012, c.y - 0.038], [0, c.y - 0.05], [-0.012, c.y - 0.038]], 0.0026, 0.9); } // the mark the heading is read against
    this.lines = new THREE.Mesh(K.geometry(), inkMaterial()); this.lines.renderOrder = 45; this.lines.frustumCulled = false; this.group.add(this.lines); this.tris = this.lines.geometry.attributes.position.count / 3;
    // ---- the compass strip in the top tab (its picture slides with the heading)
    { const c = OPTIC.compass, h = c.half, pos = [], uv = [], idx = [], xs = [-h, -h / 2, 0, h / 2, h]; xs.forEach((x, i) => { for (const yy of [c.y + 0.017, c.y - 0.017]) { onVisor(x, yy, _p); pos.push(_p.x, _p.y, _p.z); uv.push((x + h) / (2 * h) * (c.span / 360), yy > c.y ? 1 : 0); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeBoundingSphere();
      this.compassTex = compassTexture(hex); this.compass = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.compassTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })); this.compass.renderOrder = 46; this.compass.frustumCulled = false; this.group.add(this.compass); }
    // ---- the core bar: ten blocks, lit from the bottom up as the energy allows (their colours are changed, nothing is repainted)
    { const C = OPTIC.core, n = C.n, pos = [], col = [], idx = [], gap = 0.006, bh = (C.y1 - C.y0 - gap * (n - 1)) / n; for (let k = 0; k < n; k++) { const y = C.y0 + k * (bh + gap); for (const [x, yy] of [[C.x - C.w / 2, y], [C.x + C.w / 2, y], [C.x + C.w / 2, y + bh], [C.x - C.w / 2, y + bh]]) { onVisor(x, yy, _p); pos.push(_p.x, _p.y, _p.z); col.push(0, 0, 0, 0.3); } const b = k * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); geo.computeBoundingSphere(); this.core = new THREE.Mesh(geo, inkMaterial()); this.core.renderOrder = 45; this.core.frustumCulled = false; this.group.add(this.core); }
    // ---- the painted read-outs: the tag (painted once), the core's percentage, health, the ultimate
    const mk = (w, h, at, draw) => { const p = new Panel(w, h, 1400); p.interactive = false; p.draw = draw; place(p.mesh, at[0], at[1]); this.group.add(p.mesh); return p; };
    this.tagP = mk(0.17, 0.056, [OPTIC.tag[0] - 0.003, OPTIC.tag[1] + 0.001], (p, c) => { this.text(c, 'OPTIC SYSTEMS', 6, p.ch * 0.3, 27, 'left'); this.text(c, 'ONLINE', 6, p.ch * 0.74, 27, 'left'); });
    this.coreP = mk(0.15, 0.085, OPTIC.coreBox, (p, c) => this.drawCore(p, c)); this.healthP = mk(0.36, 0.125, OPTIC.health, (p, c) => this.drawHealth(p, c)); this.ultP = mk(0.36, 0.125, OPTIC.ult, (p, c) => this.drawUlt(p, c));
    this.panels = [this.coreP, this.healthP, this.ultP]; this.cluster = this.healthP; // (cluster: the name the Hud's tests look for)
  }
  text(c, s, x, y, size, align = 'center', col = null, maxW = 0) { c.font = font(size, 700); c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(5, size * 0.17); c.strokeStyle = 'rgba(24,2,0,0.85)'; c.fillStyle = col || css(lighten(this.hex, 0.45)); if (maxW) { c.strokeText(s, x, y, maxW); c.fillText(s, x, y, maxW); } else { c.strokeText(s, x, y); c.fillText(s, x, y); } }
  update(dt, head, q) {
    const g = this.g, P = g.player, H = g.hero; this.group.position.copy(head); this.group.quaternion.copy(q);
    _d.set(0, 0, -1).applyQuaternion(q); if (_d.x * _d.x + _d.z * _d.z > 1e-6) this.heading = (Math.atan2(_d.x, -_d.z) / (Math.PI / 180) + 360) % 360; this.compassTex.offset.x = this.heading / 360 - OPTIC.compass.span / 720;
    // the core bar: blocks lit = energy in tenths; dim red when empty and cooling, white-hot while Unleashed
    const n = Math.round(clamp(P.energy / P.maxEnergy, 0, 1) * OPTIC.core.n), st = H && H.unleashed ? 'u' : H && H.locked ? 'l' : ''; if (n !== this.coreN || st !== this.coreState) { this.coreN = n; this.coreState = st; const col = this.core.geometry.attributes.color, on = new THREE.Color(st === 'u' ? 0xffe0b0 : this.hex), off = new THREE.Color(st === 'l' ? 0x7a1208 : 0x300a04);
      for (let k = 0; k < OPTIC.core.n; k++) { const lit = k < n || st === 'u', c = lit ? on : off; for (let v = 0; v < 4; v++) col.setXYZW(k * 4 + v, c.r, c.g, c.b, lit ? 0.95 : 0.55); } col.needsUpdate = true; }
  }
  refresh() { for (const p of this.panels) p.refresh(); this.tagP.refresh(); }
  invalidate() { for (const p of this.panels) p.invalidate(); }
  sig(fps = '') { const g = this.g, P = g.player, H = g.hero, full = P.ult >= 100, low = P.hp / P.maxHp < 0.3; return ['optic', H.id, Math.ceil(P.hp / P.maxHp * 100), Math.floor(P.ult), H.unleashed ? Math.ceil(H.unleashT) : H.grab >= 0 ? 'g' : '', low || full ? Math.floor(g.time * 2.6) % 2 : 0, Math.round(P.energy / P.maxEnergy * 100), H.locked ? 1 : 0, fps].join(','); }
  /** A row of ten leaning blocks, the first `n` lit. */
  blocks(c, x, y, w, h, n, col) { const bw = (w - 9 * 6) / 10; for (let k = 0; k < 10; k++) { const bx = x + k * (bw + 6); c.beginPath(); c.moveTo(bx + 8, y); c.lineTo(bx + bw + 8, y); c.lineTo(bx + bw, y + h); c.lineTo(bx, y + h); c.closePath(); c.fillStyle = k < n ? col : 'rgba(48,10,4,0.6)'; c.fill(); } }
  drawCore(p, c) { const P = this.g.player, H = this.g.hero, pct = Math.round(P.energy / P.maxEnergy * 100); this.text(c, 'OPTIC CORE', p.cw / 2, 26, 26); this.text(c, H && H.unleashed ? 'MAX' : pct + '%', p.cw / 2, 78, 58, 'center', H && H.locked ? '#ff7a66' : '#ffffff'); }
  drawHealth(p, c) {
    const g = this.g, P = g.player, f = clamp(P.hp / P.maxHp, 0, 1), low = f < 0.3, tick = Math.floor(g.time * 2.6) % 2, col = low ? (tick ? '#ffd0c8' : '#ff3a2a') : css(this.hex), lite = css(lighten(this.hex, 0.45)), H = p.ch;
    // the badge: a ring with a cross of care in it (this game's own)
    c.lineWidth = 7; c.strokeStyle = 'rgba(24,2,0,0.7)'; c.beginPath(); c.arc(64, H / 2, 46, 0, 6.283); c.stroke(); c.lineWidth = 4; c.strokeStyle = lite; c.stroke(); c.fillStyle = lite; c.fillRect(64 - 7, H / 2 - 24, 14, 48); c.fillRect(64 - 24, H / 2 - 7, 48, 14);
    this.text(c, 'HEALTH', 136, 30, 30, 'left'); this.text(c, Math.ceil(f * 100) + '%', 136, 78, 52, 'left', low ? '#ffd0c8' : '#ffffff'); this.blocks(c, 136, 118, 300, 30, Math.ceil(f * 10 - 0.001), col);
    c.beginPath(); c.moveTo(250, 30); c.lineTo(330, 30); c.lineTo(372, 72); c.lineTo(470, 72); c.lineWidth = 3; c.strokeStyle = lite; c.stroke(); c.beginPath(); c.moveTo(0, H - 8); c.lineTo(p.cw - 40, H - 8); c.lineTo(p.cw - 8, H - 34); c.stroke();
  }
  drawUlt(p, c) {
    const g = this.g, P = g.player, Hh = g.hero, full = P.ult >= 100, un = Hh && Hh.unleashed, tick = Math.floor(g.time * 2.6) % 2, lite = css(lighten(this.hex, 0.45)), W = p.cw, H = p.ch, gold = '#ffd27a';
    this.text(c, un ? `OVERLOAD ${Math.ceil(Hh.unleashT)}s` : Hh && Hh.grab >= 0 ? 'PULL IT OFF!' : full ? 'ULTIMATE READY' : `ULTIMATE ${Math.floor(P.ult)}%`, 196, 44, 32, 'center', full || un ? (tick ? '#ffffff' : gold) : null, 300);
    const x0 = 52, x1 = 340, y = 92, f = un ? clamp(Hh.unleashT / 6, 0, 1) : clamp(P.ult / 100, 0, 1), bar = (a, b) => { c.beginPath(); c.moveTo(a + 22, y - 16); c.lineTo(b, y - 16); c.lineTo(b + 22, y + 16); c.lineTo(a, y + 16); c.closePath(); };
    bar(x0, x1); c.fillStyle = 'rgba(48,10,4,0.6)'; c.fill(); if (f > 0.01) { c.save(); bar(x0, x1); c.clip(); c.fillStyle = full || un ? gold : css(this.hex); c.fillRect(x0, y - 18, (x1 - x0 + 22) * f, 36); c.restore(); } bar(x0, x1); c.lineWidth = 3; c.strokeStyle = lite; c.stroke();
    c.beginPath(); c.moveTo(34, 30); c.lineTo(70, 16); c.lineTo(330, 16); c.stroke(); c.beginPath(); c.moveTo(8, H - 34); c.lineTo(40, H - 8); c.lineTo(W, H - 8); c.stroke();
    // the badge: his own helmet, from the front (the model's: a domed helm with a V-shaped face piece)
    const bx = W - 64, by = H / 2 - 6; c.lineWidth = 4; c.strokeStyle = lite; c.beginPath(); c.moveTo(bx - 34, by + 26); c.lineTo(bx - 34, by - 8); c.quadraticCurveTo(bx - 32, by - 42, bx, by - 44); c.quadraticCurveTo(bx + 32, by - 42, bx + 34, by - 8); c.lineTo(bx + 34, by + 26); c.lineTo(bx + 10, by + 50); c.lineTo(bx - 10, by + 50); c.closePath(); c.stroke();
    c.beginPath(); c.moveTo(bx - 30, by - 10); c.lineTo(bx, by + 10); c.lineTo(bx + 30, by - 10); c.lineTo(bx + 26, by + 14); c.lineTo(bx + 6, by + 40); c.lineTo(bx - 6, by + 40); c.lineTo(bx - 26, by + 14); c.closePath(); c.fillStyle = full || un ? gold : css(this.hex, 0.85); c.fill();
    if (this.g.hud && this.g.hud.fpsText) this.text(c, this.g.hud.fpsText, 196, H - 22, 22, 'center', '#ffffff');
  }
  dispose() { for (const m of [this.tint, this.lines, this.compass, this.core]) { m.geometry.dispose(); m.material.dispose(); } this.compassTex.dispose(); for (const p of [...this.panels, this.tagP]) { p.tex.dispose(); p.mesh.geometry.dispose(); p.mesh.material.dispose(); } }
}
