// VR menus. A Panel is a canvas drawn with simple immediate-mode helpers and shown on a plane in the world.
// Pointer rays from both controllers (or tracked hands) hit-test the panel's buttons; pulling the trigger clicks.
// Text is deliberately large: roughly 640 canvas pixels per metre, body text >= 34 px, which is readable on a Quest 2.
import * as THREE from 'three';

export const THEME = { bg: '#0b1020', panel: '#121a33', panel2: '#1a2547', line: '#2c3b6e', text: '#eaf1ff', dim: '#93a3cf', accent: '#5cd6ff', gold: '#ffd24a', good: '#6dffa0', bad: '#ff6b7a', btn: '#1f2f63', btnHot: '#2f55b8', disabled: '#222a44' };
const FONT = '"Barlow Condensed","Arial Narrow",Arial,Helvetica,sans-serif';
export const font = (px, weight = 600) => `${weight} ${px}px ${FONT}`;

// comic lettering: bold slanted text with a thick ink outline, readable over any street
export const INK = '#05070f';
export function ink(c, str, x, y, size, color, { align = 'left', weight = 700, lw = 0, maxW = 0 } = {}) {
  c.font = 'italic ' + font(size, weight); c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = lw || Math.max(6, size * 0.2); c.strokeStyle = INK; c.fillStyle = color;
  if (maxW) { c.strokeText(str, x, y, maxW); c.fillText(str, x, y, maxW); } else { c.strokeText(str, x, y); c.fillText(str, x, y); } return Math.min(maxW || 1e9, c.measureText(str).width);
}
export const LEAN = 0.42; // how far the bars and plates lean to the right
export function slant(c, x, y, w, h) { c.beginPath(); c.moveTo(x + h * LEAN, y); c.lineTo(x + w + h * LEAN, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); }
export function plate(c, x, y, w, h, fill = 'rgba(6,8,18,0.6)') { slant(c, x, y, w, h); c.fillStyle = fill; c.fill(); }
/** A leaning bar: dark back, coloured fill up to frac, a light strip along the top, an ink outline. */
export function slantBar(c, x, y, w, h, frac, color, lw = 6) {
  slant(c, x, y, w, h); c.fillStyle = 'rgba(8,10,22,0.86)'; c.fill(); const f = Math.max(0, Math.min(1, frac || 0));
  if (f > 0.004) { c.save(); slant(c, x, y, w, h); c.clip(); c.fillStyle = color; c.fillRect(x - 2, y, (w + h * LEAN) * f + 2, h); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x - 2, y, (w + h * LEAN) * f + 2, h * 0.3); c.restore(); }
  slant(c, x, y, w, h); c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
}

export class Panel {
  /** w,h in metres; ppm = canvas pixels per metre. */
  constructor(w, h, ppm = 640, { transparent = true, opacity = 1 } = {}) {
    this.w = w; this.h = h; this.ppm = ppm; this.cw = Math.round(w * ppm); this.ch = Math.round(h * ppm);
    this.canvas = document.createElement('canvas'); this.canvas.width = this.cw; this.canvas.height = this.ch; this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent, opacity, depthWrite: false, toneMapped: false, fog: false, side: THREE.FrontSide }));
    this.mesh.renderOrder = 50; this.buttons = []; this.hover = null; this.draw = null; this.dirty = true; this.interactive = true; this.id = 0;
  }
  invalidate() { this.dirty = true; }
  /** Redraw if needed (call once per frame). */
  refresh() {
    if (!this.dirty || !this.draw) return; this.dirty = false; const c = this.ctx; c.clearRect(0, 0, this.cw, this.ch); this.buttons = []; c.save(); this.draw(this, c); c.restore(); this.tex.needsUpdate = true;
  }
  // ---- drawing helpers (all in canvas pixels) ----
  rect(x, y, w, h, fill, r = 14, stroke = null, lw = 3) {
    const c = this.ctx; c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }
  text(s, x, y, { size = 36, color = THEME.text, align = 'left', weight = 600, base = 'middle', maxW = 0 } = {}) {
    const c = this.ctx; c.font = font(size, weight); c.fillStyle = color; c.textAlign = align; c.textBaseline = base; if (maxW) c.fillText(s, x, y, maxW); else c.fillText(s, x, y);
  }
  /** Word-wrapped paragraph. Returns the y after the last line. */
  para(s, x, y, w, { size = 32, color = THEME.dim, lh = 1.18, weight = 500, maxLines = 99 } = {}) {
    const c = this.ctx; c.font = font(size, weight); c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'top'; const words = String(s).split(' '); let line = '', n = 0;
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (c.measureText(t).width > w && line) { c.fillText(line, x, y); y += size * lh; line = wd; if (++n >= maxLines) return y; } else line = t; }
    if (line) { c.fillText(line, x, y); y += size * lh; } return y;
  }
  bar(x, y, w, h, frac, color, bg = '#0a0f20') { this.rect(x, y, w, h, bg, h / 2); if (frac > 0.002) this.rect(x, y, Math.max(h, w * Math.min(1, frac)), h, color, h / 2); }
  /** A clickable button. Returns nothing; hit-testing uses this.buttons. */
  btn(id, x, y, w, h, label, cb, { size = 38, enabled = true, fill = null, color = null, sub = null, sel = false } = {}) {
    const hot = this.hover === id && enabled; const bg = !enabled ? THEME.disabled : fill || (hot ? THEME.btnHot : THEME.btn);
    this.rect(x, y, w, h, bg, 16, sel ? THEME.gold : hot ? THEME.accent : THEME.line, hot || sel ? 5 : 3);
    const tc = color || (enabled ? THEME.text : '#5d6b95');
    if (sub) { this.text(label, x + w / 2, y + h * 0.4, { size, color: tc, align: 'center', maxW: w - 20 }); this.text(sub, x + w / 2, y + h * 0.75, { size: size * 0.66, color: enabled ? THEME.dim : '#4d5a82', align: 'center', maxW: w - 20, weight: 500 }); }
    else this.text(label, x + w / 2, y + h / 2 + 2, { size, color: tc, align: 'center', maxW: w - 20 });
    this.buttons.push({ id, x, y, w, h, cb, enabled });
  }
  /** Ray (world) -> pixel on this panel, or null. Returns {px,py,t}. */
  hitRay(o, d, out) {
    const m = this.mesh; m.updateWorldMatrix(true, false); _inv.copy(m.matrixWorld).invert(); const lo = _lo.copy(o).applyMatrix4(_inv), ld = _ld.copy(d).transformDirection(_inv);
    if (ld.z >= -1e-4 || lo.z < -0.02) return null; const t = -lo.z / ld.z; if (t < 0 || t > 6) return null; const x = lo.x + ld.x * t, y = lo.y + ld.y * t;
    if (Math.abs(x) > this.w / 2 || Math.abs(y) > this.h / 2) return null; out.px = (x + this.w / 2) * this.ppm; out.py = (this.h / 2 - y) * this.ppm; out.t = t; out.panel = this; return out;
  }
  buttonAt(px, py) { for (let i = this.buttons.length - 1; i >= 0; i--) { const b = this.buttons[i]; if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b; } return null; }
}
const _inv = new THREE.Matrix4(), _lo = new THREE.Vector3(), _ld = new THREE.Vector3();

/** Controller ray -> panel buttons. Shows a laser line and dot per hand while any interactive panel is visible. */
export class Pointers {
  constructor(g) {
    this.g = g; this.panels = []; this.hit = [{}, {}]; this.beams = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0x5cd6ff, transparent: true, opacity: 0.55, depthWrite: false, fog: false })); m.visible = false; m.renderOrder = 60; m.frustumCulled = false; g.scene.add(m); return m; });
    this.dots = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, fog: false })); m.visible = false; m.renderOrder = 61; g.scene.add(m); return m; });
    this.hov = [null, null];
  }
  add(p) { if (!this.panels.includes(p)) this.panels.push(p); } remove(p) { const i = this.panels.indexOf(p); if (i >= 0) this.panels.splice(i, 1); }
  update() {
    const g = this.g, rig = g.rig, inp = g.input; const Y = _Y; let anyHover = null; const live = this.panels.filter((p) => p.mesh.visible && p.interactive && p.mesh.parent);
    for (let i = 0; i < 2; i++) {
      const w = rig.hands[i], h = inp.hands[i], beam = this.beams[i], dot = this.dots[i]; let best = null;
      if (w.present && live.length) for (const p of live) { const r = p.hitRay(w.rpos, w.dir, this.hit[i]); if (r && (!best || r.t < best.t)) best = { t: r.t, panel: p, px: r.px, py: r.py }; }
      if (!w.present || !live.length) { beam.visible = dot.visible = false; this.setHover(i, null, null); continue; }
      const len = best ? best.t : 2.2; _e.copy(w.rpos).addScaledVector(w.dir, len); beam.visible = true; beam.position.copy(w.rpos); beam.quaternion.setFromUnitVectors(Y, w.dir); beam.scale.set(0.0035, len, 0.0035);
      if (best) { dot.visible = true; dot.position.copy(_e); const b = best.panel.buttonAt(best.px, best.py); this.setHover(i, best.panel, b); if ((h.pressDown || h.triggerDown) && b && b.enabled) { b.cb && b.cb(); g.input.pulse(i, 0.4, 40); g.sfx.play('click', null, 0.6); best.panel.invalidate(); }
        else if ((h.pressDown || h.triggerDown) && b && !b.enabled) g.sfx.play('deny', null, 0.3); beam.material.color.setHex(b && b.enabled ? 0xffd24a : 0x5cd6ff); }
      else { dot.visible = false; this.setHover(i, null, null); beam.material.color.setHex(0x5cd6ff); }
    }
  }
  setHover(i, panel, b) {
    const id = b ? b.id : null, old = this.hov[i]; if (old && old.panel === panel && old.id === id) return;
    this.hov[i] = panel ? { panel, id } : null;
    for (const p of this.panels) { const h0 = this.hov[0] && this.hov[0].panel === p ? this.hov[0].id : null, h1 = this.hov[1] && this.hov[1].panel === p ? this.hov[1].id : null; const nid = h0 !== null ? h0 : h1; if (p.hover !== nid) { p.hover = nid; p.invalidate(); } }
    if (b && b.enabled) { this.g.sfx.play('hover', null, 0.35); this.g.input.pulse(i, 0.12, 15); }
  }
  hideAll() { this.beams.forEach((b) => (b.visible = false)); this.dots.forEach((d) => (d.visible = false)); this.hov = [null, null]; for (const p of this.panels) { if (p.hover !== null) { p.hover = null; p.invalidate(); } } }
}
const _Y = new THREE.Vector3(0, 1, 0), _e = new THREE.Vector3();
