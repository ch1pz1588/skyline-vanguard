// The hero tablet. Press Y and it appears in your left hand; press Y again to put it away. (In HERO x HERO, Y brings up the hero
// collection the same way: a tablet you hold in one hand and tap with a finger of the other.)
//   Front page: every hero as a card (4 to a page), how many spirits you have collected.
//   A hero's page: rarity, level and XP, stats, how its spirit is found, and its full list of controls.
// Tap a button with your right index finger, or point your right hand at it and pull the trigger (while you point at the tablet, that
// hand casts nothing).
import * as THREE from 'three';
import { Panel, THEME, ink, plate, slantBar } from './panel.js';
import { HEROES, HERO_IDS, FORM_IDS, SPIRIT_RARITY, SPIRIT_SOURCES } from '../data/heroes.js';
import { Save } from '../core/save.js';
import { Settings } from '../core/settings.js';
import { T } from '../config/tuning.js';

const W = 0.46, H = 0.29, PER = 4, TIP = 0.085, PRESS = 0.012, ARM = 0.03;
const hexs = (n) => '#' + n.toString(16).padStart(6, '0');
const _n = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _p = new THREE.Vector3(), _l = new THREE.Vector3(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();

export class Dex {
  constructor(g) {
    this.g = g; this.open = false; this.page = 'list'; this.first = 0; this.sel = 'monkey'; this.taps = 0; this.armed = true; this.hit = {};
    const grp = this.group = new THREE.Group(); grp.name = 'heroTablet'; grp.visible = false; g.scene.add(grp);
    const body = (w, h, d, hex, x = 0, z = -0.011) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: hex, fog: false })); m.position.set(x, 0, z); grp.add(m); return m; };
    body(W + 0.05, H + 0.05, 0.016, 0xdfe4ee); body(0.03, H * 0.8, 0.03, 0x1b1f2a, -(W / 2 + 0.04)); body(0.03, H * 0.8, 0.03, 0x1b1f2a, W / 2 + 0.04); // a pale case with a dark handle either side
    const p = this.panel = new Panel(W, H, 2000); p.draw = (pp, c) => this.draw(pp, c); p.mesh.renderOrder = 47; grp.add(p.mesh);
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd24a, fog: false })); this.dot.visible = false; grp.add(this.dot);
    Save.listeners && Save.listeners.add(() => this.panel.invalidate());
  }
  show(v) { if (v === this.open) return; this.open = v; this.group.visible = v; this.armed = false; this.panel.hover = null; this.panel.invalidate(); if (v) { this.place(); this.g.sfx.play('confirm', null, 0.35); } else this.g.sfx.play('hover', null, 0.3); this.g.input.pulse(0, 0.4, 40); }
  /** The tablet rides in the left hand: gripped by its left handle, its screen turned back and up toward your face. */
  place() {
    const g = this.g, w = g.rig.hands[0]; if (!w.present) return;
    _n.copy(w.dir).multiplyScalar(-0.75).addScaledVector(w.up, 0.66).normalize(); _u.copy(w.up).multiplyScalar(0.75).addScaledVector(w.dir, 0.66).normalize(); _r.crossVectors(_u, _n).normalize();
    _m.makeBasis(_r, _u, _n); this.group.quaternion.setFromRotationMatrix(_m);
    this.group.position.copy(g.player.handVis ? g.player.handVis(0) : w.pos).addScaledVector(_r, W / 2 + 0.04).addScaledVector(_u, 0.03).addScaledVector(_n, 0.02); this.group.updateMatrixWorld(true);
  }
  /** Before the hero reads the controllers: Y opens and closes; taps and trigger clicks press buttons. */
  preUpdate() {
    const g = this.g, inp = g.input, live = g.mode === 'world' && !g.menuOpen && !g.paused && !(g.player && g.player.dead) && !g.inputGuard;
    if (!live) { if (this.open) this.show(false); return; }
    if (inp.left.bDown) this.show(!this.open);
    if (!this.open) return;
    const p = this.panel, r = g.rig.hands[1], h = inp.hands[1]; let px = -1, py = -1, tap = false, near = false;
    if (r.present) {
      // a fingertip on the glass
      _p.copy(g.player.handVis ? g.player.handVis(1) : r.pos).addScaledVector(r.dir, TIP); _inv.copy(p.mesh.matrixWorld).invert(); _l.copy(_p).applyMatrix4(_inv);
      const inside = Math.abs(_l.x) < W / 2 && Math.abs(_l.y) < H / 2;
      if (inside && _l.z < 0.09 && _l.z > -0.05) { near = true; px = (_l.x + W / 2) * p.ppm; py = (H / 2 - _l.y) * p.ppm; this.dot.position.set(_l.x, _l.y, Math.max(0.002, _l.z)); if (_l.z < PRESS && this.armed) { tap = true; this.armed = false; } }
      if (!inside) this.armed = false; else if (_l.z > ARM) this.armed = true; // a press has to come down onto the glass from in front: sliding in from the side does not count
      // or point at it and pull the trigger
      if (!near) { const hit = p.hitRay(r.rpos, r.dir, this.hit); if (hit && hit.t < 1.5) { near = true; px = hit.px; py = hit.py; this.dot.position.set(px / p.ppm - W / 2, H / 2 - py / p.ppm, 0.003); if (h.triggerDown) tap = true; h.busy(); } }
    }
    this.dot.visible = near; const b = near ? p.buttonAt(px, py) : null, hov = b && b.enabled ? b.id : null;
    if (p.hover !== hov) { p.hover = hov; p.invalidate(); if (hov) { g.sfx.play('hover', null, 0.3); inp.pulse(1, 0.12, 15); } }
    if (tap && b && b.enabled) { this.taps++; b.cb && b.cb(); p.invalidate(); inp.pulse(1, 0.5, 40); g.sfx.play('click', null, 0.6); }
  }
  update() { if (!this.open) return; this.place(); this.panel.refresh(); }

  draw(p, c) {
    const g = this.g, Wc = p.cw, Hc = p.ch, all = Settings.get('unlockAll'), have = Save.collected().length, cur = g.hero ? g.hero.id : Save.data.form;
    p.rect(0, 0, Wc, Hc, '#0a0e1c', 26, '#2c3b6e', 4);
    if (this.page === 'hero' && HEROES[this.sel]) return this.drawHero(p, c, this.sel, all, cur);
    ink(c, 'HERO DEX', 34, 52, 54, '#ffffff');
    ink(c, 'Hero collection', 36, 100, 24, '#b9c4e6', { lw: 4 }); ink(c, `${have}`, 36, 140, 46, THEME.accent); ink(c, `/ ${HERO_IDS.length}`, 36 + c.measureText(String(have)).width + 12, 146, 26, '#b9c4e6', { lw: 4 });
    const pct = Math.round(have / HERO_IDS.length * 100); c.beginPath(); c.arc(220, 128, 34, 0, Math.PI * 2); c.lineWidth = 9; c.strokeStyle = '#1c2748'; c.stroke(); c.beginPath(); c.arc(220, 128, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * have / HERO_IDS.length); c.strokeStyle = THEME.accent; c.stroke(); ink(c, pct + '%', 220, 130, 22, '#ffffff', { align: 'center', lw: 4 });
    const d0 = HEROES[cur] || HEROES.monkey; ink(c, 'You are', Wc - 36, 52, 24, '#b9c4e6', { align: 'right', lw: 4 }); ink(c, d0.name, Wc - 36, 92, 44, hexs(d0.colors.glow), { align: 'right', maxW: 420 });
    ink(c, 'Tap a hero for its controls', Wc - 36, 140, 24, '#b9c4e6', { align: 'right', lw: 4 });
    const ids = FORM_IDS, pages = Math.ceil(ids.length / PER); this.first = Math.max(0, Math.min(this.first, (pages - 1) * PER)); const cw = 182, x0 = 86, y0 = 186, ch = 330;
    ids.slice(this.first, this.first + PER).forEach((id, k) => {
      const d = HEROES[id], h = Save.hero(id), x = x0 + k * (cw + 8), open = Save.isUnlocked(id, all), rr = id !== 'monkey' && d.spirit && SPIRIT_RARITY[d.spirit.rarity];
      p.btn('h' + id, x, y0, cw, ch, '', () => { this.sel = id; this.page = 'hero'; }, { fill: p.hover === 'h' + id ? '#26438c' : '#121a33', sel: id === cur });
      if (open) { p.rect(x + 10, y0 + 10, cw - 20, 190, hexs(d.colors.suit), 12, hexs(d.colors.glow), 3); p.rect(x + 10, y0 + 150, cw - 20, 50, hexs(d.colors.trim), 0); c.beginPath(); c.arc(x + cw / 2, y0 + 92, 44, 0, Math.PI * 2); c.fillStyle = hexs(d.colors.glow); c.fill(); c.lineWidth = 6; c.strokeStyle = '#05070f'; c.stroke(); ink(c, d.name[0], x + cw / 2, y0 + 96, 58, '#05070f', { align: 'center', lw: 1 }); }
      else { p.rect(x + 10, y0 + 10, cw - 20, 190, '#05070f', 12, '#2b3a6b', 3); ink(c, '?', x + cw / 2, y0 + 106, 110, '#3c5aa8', { align: 'center' }); }
      ink(c, open ? d.name : 'Unknown', x + cw / 2, y0 + 232, 30, open ? '#ffffff' : '#6d7aa5', { align: 'center', maxW: cw - 16, lw: 5 });
      ink(c, rr ? rr.name.toUpperCase() : 'STARTING FORM', x + cw / 2, y0 + 268, 21, rr ? hexs(rr.color) : '#b9c4e6', { align: 'center', maxW: cw - 16, lw: 4 });
      ink(c, id === cur ? 'YOU' : open ? `LV ${h.level}` : 'LOCKED', x + cw / 2, y0 + 302, 24, id === cur ? THEME.good : open ? THEME.gold : '#5d6b95', { align: 'center', lw: 4 });
    });
    p.btn('prev', 14, y0 + 110, 62, 110, '‹', () => { this.first -= PER; }, { size: 70, enabled: this.first > 0 });
    p.btn('next', Wc - 76, y0 + 110, 62, 110, '›', () => { this.first += PER; }, { size: 70, enabled: this.first + PER < ids.length });
    ink(c, `${this.first / PER + 1} / ${pages}`, Wc / 2, Hc - 30, 26, '#b9c4e6', { align: 'center', lw: 4 });
  }
  drawHero(p, c, id, all, cur) {
    const Wc = p.cw, Hc = p.ch, d = HEROES[id], h = Save.hero(id), open = Save.isUnlocked(id, all), rr = id !== 'monkey' && d.spirit && SPIRIT_RARITY[d.spirit.rarity], lv = h.level, need = Save.xpNeeded(id);
    const hp = Math.round(d.stats.hp * (1 + (lv - 1) * T.xp.hpPerLevel)), own = id === 'monkey' || !!Save.data.spirits[id];
    p.btn('back', 20, 20, 150, 62, '‹ BACK', () => { this.page = 'list'; }, { size: 32 });
    ink(c, open ? d.name : 'Unknown hero', 194, 52, 52, open ? hexs(d.colors.glow) : '#6d7aa5', { maxW: 460 });
    plate(c, Wc - 250, 24, 200, 54, 'rgba(255,255,255,0.06)'); ink(c, rr ? rr.name.toUpperCase() : 'STARTING FORM', Wc - 140, 52, rr ? 32 : 24, rr ? hexs(rr.color) : '#b9c4e6', { align: 'center', maxW: 170, lw: 5 });
    if (!open) { p.para('Find this hero\'s spirit and set it in the shrine at headquarters.' + (d.spirit ? ' ' + (SPIRIT_SOURCES[d.spirit.source] || '') + '.' : ''), 40, 130, Wc - 80, { size: 30, color: THEME.text }); return; }
    ink(c, d.title || '', 26, 112, 26, '#b9c4e6', { maxW: 300, lw: 4 });
    // left column: level, stats, the spirit
    ink(c, 'LV', 30, 170, 26, '#b9c4e6', { lw: 4 }); ink(c, String(lv), 72, 164, 62, '#ffffff');
    slantBar(c, 26, 206, 240, 22, lv >= T.xp.levelCap ? 1 : h.xp / need, '#49a8ff', 5); ink(c, lv >= T.xp.levelCap ? 'MAX LEVEL' : `EXP ${Math.round(h.xp)} / ${need}`, 28, 250, 22, '#ffffff', { lw: 4 });
    [['HP', hp, '#ff5a6e'], ['ENERGY', d.stats.energy, '#3dff7a'], ['DAMAGE', d.stats.dmg, '#49a8ff']].forEach(([n, v, col], k) => { ink(c, n, 30, 298 + k * 40, 22, col, { lw: 4 }); ink(c, String(v), 150, 296 + k * 40, 30, '#ffffff', { lw: 5 }); });
    ink(c, d.role || '', 30, 428, 26, '#ff9a6b', { maxW: 250, lw: 4 });
    p.para(id === cur ? 'This is you right now.' : own ? 'Collected. Hold its spirit from the shrine and pull the trigger to transform.' : (all ? 'Test mode: unlocked. ' : '') + (d.spirit ? (SPIRIT_SOURCES[d.spirit.source] || '') + '.' : ''), 28, 456, 250, { size: 21, color: id === cur ? THEME.good : THEME.dim, maxLines: 5, lh: 1.15 });
    // right column: every control
    p.rect(296, 100, Wc - 316, Hc - 120, '#121a33', 16, '#2c3b6e', 3); ink(c, 'CONTROLS', 318, 132, 28, THEME.gold, { lw: 5 });
    let y = 158; const list = d.controls || [], size = list.join('').length > 520 ? 19 : list.join('').length > 380 ? 21 : 24;
    for (const line of list) { if (y > Hc - 44) break; c.fillStyle = THEME.accent; c.beginPath(); c.arc(326, y + size * 0.55, 5, 0, Math.PI * 2); c.fill(); y = p.para(line, 342, y, Wc - 316 - 62, { size, color: THEME.text, lh: 1.14, weight: 500, maxLines: Math.max(1, Math.floor((Hc - 30 - y) / (size * 1.14))) }) + 7; }
  }
}
