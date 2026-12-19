// The main menu inside VR: where you arrive after pressing Enter VR, and where "Main menu" in the pause menu takes you.
// You stand on the HQ roof looking out over the city. Your height is measured here (for the hand movement) while you stand still.
import * as THREE from 'three';
import { Panel, Pointers, THEME } from './panel.js';
import { Save } from '../core/save.js';
import { HEROES } from '../data/heroes.js';
import { drawSettings } from './settingsui.js';
import { CONTROLS } from './pause.js';

export class TitleMenu {
  constructor(g) {
    this.g = g; this.page = 'main'; this.panel = new Panel(1.5, 0.95, 700); this.panel.draw = (p, c) => this.draw(p, c); this.panel.mesh.visible = false; this.panel.mesh.renderOrder = 70;
    this.panel.mesh.material.depthTest = false; g.scene.add(this.panel.mesh); this.pointers = new Pointers(g);
  }
  show() {
    const g = this.g, r = g.rig; this.page = 'main'; this.panel.mesh.visible = true; this.pointers.add(this.panel);
    const f = new THREE.Vector3().copy(r.headDir).setY(0); if (f.lengthSq() < 1e-4) f.set(0, 0, -1); f.normalize();
    this.panel.mesh.position.set(r.head.x + f.x * 1.45, r.head.y + 0.02, r.head.z + f.z * 1.45); this.panel.mesh.lookAt(r.head); this.panel.invalidate();
  }
  hide() { this.panel.mesh.visible = false; this.pointers.remove(this.panel); this.pointers.hideAll(); }
  update() { if (!this.panel.mesh.visible) return; this.pointers.update(); if (this.g.heightCal) this.panel.invalidate(); this.panel.refresh(); }
  draw(p) {
    const g = this.g, W = p.cw, H = p.ch;
    p.rect(0, 0, W, H, 'rgba(8,12,28,0.95)', 40, THEME.accent, 6);
    if (this.page === 'main') {
      p.text('SKYLINE VANGUARD', W / 2, 92, { size: 96, align: 'center', weight: 700, color: THEME.accent });
      p.text('An open-world superhero adventure. Move with your hands.', W / 2, 160, { size: 34, align: 'center', color: THEME.dim });
      const id = Save.data.form || 'monkey', h = Save.hero(id);
      p.text(`${HEROES[id] ? HEROES[id].name : 'Monkey'}  ·  level ${h.level}  ·  ${Save.data.credits} chips`, W / 2, 214, { size: 32, align: 'center', color: THEME.gold });
      const bw = 560, x = (W - bw) / 2;
      p.btn('play', x, 250, bw, 108, Save.data.played ? 'CONTINUE' : 'PLAY', () => g.enterWorld(), { size: 60, fill: '#1f6b3a' });
      p.btn('tset', x, 372, bw, 72, 'SETTINGS', () => { this.page = 'settings'; }, { size: 38 });
      p.btn('tctl', x, 456, bw, 72, 'CONTROLS', () => { this.page = 'controls'; }, { size: 38 });
      p.btn('texit', x, 540, bw, 62, 'EXIT VR', () => { g.session && g.session.end(); }, { size: 34, fill: '#4a1f2a' });
      const cal = g.heightCal ? 'Measuring your height: stand up straight with your arms relaxed…' : g.standH ? `Height ${Math.round(g.standH * 100)} cm: the ground is set so your hands reach it. Recalibrate any time in Settings.` : 'Stand up straight: your height sets how far down the ground is.';
      p.text(cal, W / 2, H - 30, { size: 25, align: 'center', color: g.heightCal ? THEME.gold : THEME.dim, maxW: W - 80 });
    } else if (this.page === 'settings') {
      p.btn('tback', 26, 24, 160, 66, '‹ BACK', () => { this.page = 'main'; }, { size: 34 }); p.text('SETTINGS', W / 2, 60, { size: 54, align: 'center', weight: 700 });
      drawSettings(p, g, 30, 104, W - 60, 'ts', { rowH: 78, size: 27 });
    } else {
      p.btn('tback', 26, 24, 160, 66, '‹ BACK', () => { this.page = 'main'; }, { size: 34 }); p.text('CONTROLS', W / 2, 60, { size: 54, align: 'center', weight: 700 });
      const colW = (W - 80) / 2;
      CONTROLS.forEach(([title, rows], k) => {
        const x = 30 + (k % 2) * (colW + 20), y = k < 2 ? 124 : 124 + (CONTROLS[k - 2][1].length + 1) * 38 + 30; p.text(title, x, y, { size: 28, weight: 700, color: THEME.accent });
        rows.forEach(([a, b], j) => { p.text(a, x, y + 38 + j * 38, { size: 24, maxW: colW * 0.56 }); p.text(b, x + colW, y + 38 + j * 38, { size: 24, color: THEME.gold, align: 'right', maxW: colW * 0.42 }); });
      });
    }
  }
}
