// The pause menu, available any time you are in the world:
//   * press the MENU button on the inside of your left wrist (touch it with your right fingertip, or point at it and pull the trigger),
//   * click both thumbsticks together,
//   * or press Quest's own menu/Meta button: Quest shows its system menu over the game, and when you come back the pause menu is open.
// Solo play freezes the world. In a squad the world keeps running (like any online game) and only your own input stops.
// Pages: Resume, Characters & Spirits, Map & Travel, Settings, Controls, Return to HQ, Main menu.
import * as THREE from 'three';
import { Panel, Pointers, THEME } from './panel.js';
import { Settings } from '../core/settings.js';
import { Save } from '../core/save.js';
import { HEROES, FORM_IDS, HERO_IDS, SPIRIT_RARITY } from '../data/heroes.js';
import { drawSettings } from './settingsui.js';

export const CONTROLS = [
  ['MOVING (like Gorilla Tag)', [['Push the ground with your hands', 'Move the other way'], ['Push down fast, then lift', 'Jump'], ['Push a wall', 'Fly off it'], ['Press into a wall, stroke down', 'Climb'], ['Right stick', 'Turn'], ['Hold right stick click', 'Transform / back to monkey']]],
  ['BARS, PADS, SPIRITS', [['Grip near a bar or hold', 'Hang; bend arm = pull up'], ['Sweep the hanging arm', 'Swing; let go to fly'], ['Land on / slap a pad', 'Bounce'], ['Grip a spirit', 'Pick it up; its cards show'], ['Hold a shrine spirit + trigger', 'Transform'], ['Y', 'Hero tablet: all controls']]],
  ['FIGHTING', [['Fast fist into an enemy', 'Punch (every hero)'], ['Grips, triggers, hand motion', 'Hero powers: see each card'], ['Both grips + both triggers', 'Most ultimates (when full)'], ['Monkey: A, B, X', 'Nothing (no powers)'], ['Collection > a hero', 'That hero\'s exact controls']]],
  ['MENUS', [['Wrist MENU button / both stick clicks', 'This menu'], ['Point + trigger', 'Press a button'], ['Walk up to a ! figure', 'Optional activity']]],
];

const _f = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class PauseMenu {
  constructor(g) {
    this.g = g; this.page = 'main'; this.isOpen = false; this.msg = ''; this.cooldown = 0;
    this.panel = new Panel(1.12, 0.8, 820); this.panel.draw = (p, c) => this.draw(p, c); this.panel.mesh.visible = false; this.panel.mesh.renderOrder = 70;
    this.panel.mesh.material.depthTest = false; g.scene.add(this.panel.mesh); // always readable, even with a wall in front of you
    this.pointers = new Pointers(g);
    // the wrist button: a small glowing disc on the inside of the left wrist
    this.wrist = new Panel(0.052, 0.052, 2400); this.wrist.draw = (p) => {
      const W = p.cw; p.ctx.fillStyle = this.wristHot ? '#2bd9ff' : 'rgba(10,16,36,0.92)'; p.ctx.beginPath(); p.ctx.arc(W / 2, W / 2, W / 2 - 4, 0, 6.283); p.ctx.fill();
      p.ctx.lineWidth = 8; p.ctx.strokeStyle = '#5cd6ff'; p.ctx.stroke(); p.ctx.fillStyle = this.wristHot ? '#0b1020' : '#e8f3ff';
      for (let k = 0; k < 3; k++) p.ctx.fillRect(W * 0.28, W * (0.3 + k * 0.17), W * 0.44, W * 0.07); // ≡
    };
    this.wrist.mesh.renderOrder = 46; this.wrist.mesh.visible = false; g.scene.add(this.wrist.mesh); this.wrist.invalidate(); this.wristHot = false;
  }
  /** Open in front of you, a comfortable arm's length away and a little below eye level. */
  open(page = 'main') {
    const g = this.g; this.isOpen = true; this.page = page; this.msg = ''; this.place();
    this.panel.mesh.visible = true; this.pointers.add(this.panel); this.panel.invalidate(); g.sfx.play('confirm', null, 0.35);
  }
  /** Put the panel in front of the player, facing them. */
  place() {
    const r = this.g.rig; _f.copy(r.headDir); _f.y = 0; if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize();
    const sz = r.size || 1; // (0.27.3: a giant's menu is as far off and as big as it would be for anyone, measured in his own arm lengths)
    this.panel.mesh.position.set(r.head.x + _f.x * 0.95 * sz, r.head.y - 0.12 * sz, r.head.z + _f.z * 0.95 * sz); this.panel.mesh.scale.setScalar(sz); this.panel.mesh.lookAt(r.head.x, r.head.y - 0.05 * sz, r.head.z);
    (this.anchor || (this.anchor = r.group.position.clone())).copy(r.group.position);
  }
  /** 0.28: in a squad the world does not stop for your menu and neither do you: the panel travels with you, and comes round in front again if you turn or walk away from it. */
  follow() {
    const g = this.g, r = g.rig, m = this.panel.mesh, sz = r.size || 1; if (!this.anchor) return; m.position.x += r.group.position.x - this.anchor.x; m.position.y += r.group.position.y - this.anchor.y; m.position.z += r.group.position.z - this.anchor.z; this.anchor.copy(r.group.position);
    const dx = m.position.x - r.head.x, dz = m.position.z - r.head.z, d = Math.hypot(dx, dz) || 1e-6; _f.copy(r.headDir); _f.y = 0; if (_f.lengthSq() < 1e-4) return; _f.normalize();
    if (d > 1.8 * sz || d < 0.4 * sz || (dx * _f.x + dz * _f.z) / d < 0.2 || Math.abs(m.position.y - r.head.y) > 0.8 * sz) { this.place(); this.moved = (this.moved || 0) + 1; }
  }
  close() { this.isOpen = false; this.panel.mesh.visible = false; this.pointers.remove(this.panel); this.pointers.hideAll(); this.cooldown = 0.4; }
  update(dt) {
    const g = this.g; this.cooldown -= dt;
    if (this.isOpen) { if (g.inSquad) this.follow(); this.pointers.update(); this.panel.refresh(); }
    this.updateWrist(dt);
  }
  /** The wrist MENU button follows the left hand; touching it with the right index finger (or pointing at it and pulling the trigger) opens the menu. */
  updateWrist() {
    const g = this.g, w = g.rig.hands[0], show = g.mode === 'world' && w.present && !this.isOpen; this.wrist.mesh.visible = show; if (!show) return;
    _v.copy(w.pos).addScaledVector(w.up, 0.12).addScaledVector(w.dir, -0.07); this.wrist.mesh.position.copy(_v); this.wrist.mesh.lookAt(g.rig.head);
    const r = g.rig.hands[1], tip = _w.copy(r.pos).addScaledVector(r.dir, 0.075), toHead = g.rig.head.distanceTo(_v);
    const facing = _f.copy(_v).sub(g.rig.head).normalize().dot(g.rig.headDir) > 0.55 && toHead < 0.75; // you are looking at your wrist
    let hot = r.present && facing && tip.distanceTo(_v) < 0.055;
    if (!hot && r.present && facing) { const hit = this.wrist.hitRay(r.rpos, r.dir, {}); if (hit && g.input.right.triggerDown) hot = true; }
    if (hot !== this.wristHot) { this.wristHot = hot; this.wrist.invalidate(); }
    this.wrist.refresh();
    if (hot && this.cooldown <= 0) { g.input.pulse(1, 0.4, 40); g.setPaused(true); }
  }

  draw(p, c) {
    const g = this.g, W = p.cw, H = p.ch;
    p.rect(0, 0, W, H, 'rgba(8,12,28,0.96)', 34, THEME.accent, 5);
    const back = () => p.btn('pback', 26, 24, 150, 64, '‹ BACK', () => { this.page = 'main'; }, { size: 32 });
    const squad = g.net && g.net.status === 'connected';
    if (this.page === 'main') {
      p.text('PAUSED', W / 2, 62, { size: 66, align: 'center', weight: 700 });
      p.text(squad ? `Squad ${g.net.room}: the world keeps running, your controls are off` : 'Game paused', W / 2, 112, { size: 28, align: 'center', color: THEME.dim, maxW: W - 80 });
      const x0 = 50, bw = W - 100, hw = (bw - 16) / 2, by = 146;
      p.btn('resume', x0, by, bw, 92, 'RESUME GAME', () => g.setPaused(false), { size: 46, fill: '#1f6b3a' });
      const items = [['chars', 'CHARACTERS & SPIRITS', () => { this.page = 'chars'; }], ['map', 'MAP & QUESTS', () => { this.page = 'map'; }], ['set', 'SETTINGS', () => { this.page = 'settings'; }], ['ctl', 'CONTROLS', () => { this.page = 'controls'; }],
        ['hq', 'RETURN TO HQ', () => { g.setPaused(false); g.goHub(); }], ['mm', 'MAIN MENU', () => { this.page = 'confirm'; }]];
      items.forEach(([id, label, fn], k) => p.btn(id, x0 + (k % 2) * (hw + 16), by + 110 + Math.floor(k / 2) * 100, hw, 86, label, fn, { size: 32, fill: id === 'mm' ? '#4a1f2a' : null }));
      if (squad) p.btn('leave', x0, H - 86, bw, 62, 'LEAVE SQUAD', () => { g.leaveSquad(); }, { size: 30 });
      else p.text('Tip: the MENU button on your left wrist opens this menu too', W / 2, H - 50, { size: 26, color: THEME.dim, align: 'center' });
    } else if (this.page === 'chars') {
      back(); p.text('CHARACTERS & SPIRITS', W / 2 + 60, 56, { size: 44, align: 'center', weight: 700 });
      const all = Settings.get('unlockAll'), placed = HERO_IDS.filter((id) => Save.data.spirits && Save.data.spirits[id]).length;
      p.text(`Spirits in your shrine: ${placed} / ${HERO_IDS.length}${all ? '   (all heroes unlocked for testing)' : ''}`, W / 2, 108, { size: 26, align: 'center', color: THEME.gold });
      // (0.27.3: five to a row when there are more than eight forms. With four to a row the ninth card, Dealer, was drawn below the bottom of the panel)
      const cols = FORM_IDS.length > 8 ? 5 : 4, cw = (W - 60 - (cols - 1) * 12) / cols, ch = 250;
      const pages = Math.ceil(FORM_IDS.length / 10); this.cpg = Math.min(this.cpg || 0, pages - 1); // 0.28: ten to a page
      if (pages > 1) p.btn('tfpage', W - 250, 30, 220, 50, `MORE  ${this.cpg + 1} / ${pages}  >`, () => { this.cpg = ((this.cpg || 0) + 1) % pages; }, { size: 26 });
      FORM_IDS.slice(this.cpg * 10, this.cpg * 10 + 10).forEach((id, k) => {
        const d = HEROES[id], x = 30 + (k % cols) * (cw + 12), y = 136 + Math.floor(k / cols) * (ch + 12), open = Save.isUnlocked(id, all), cur = Save.data.form === id, ra = d.spirit && SPIRIT_RARITY[d.spirit.rarity];
        p.rect(x, y, cw, ch, cur ? '#1c3b6e' : THEME.panel, 16, cur ? THEME.accent : THEME.line, cur ? 4 : 2);
        p.text(open || id === 'monkey' ? d.name : '???', x + cw / 2, y + 36, { size: cols > 4 ? 26 : 30, weight: 700, align: 'center', maxW: cw - 16 });
        if (ra) p.text(ra.name.toUpperCase(), x + cw / 2, y + 70, { size: 22, weight: 700, align: 'center', color: '#' + ra.color.toString(16).padStart(6, '0') });
        else p.text('YOUR START FORM', x + cw / 2, y + 70, { size: 22, weight: 700, align: 'center', color: THEME.gold });
        p.para(open ? (d.title || '') : (d.spirit ? d.spirit.hint : ''), x + 12, y + 96, cw - 24, { size: 20, color: THEME.dim, maxLines: 4, lh: 1.1 });
        p.btn('tf' + id, x + 12, y + ch - 70, cw - 24, 58, cur ? 'CURRENT' : open ? 'TRANSFORM' : 'LOCKED', () => { g.setPaused(false); g.transform(id); }, { size: cols > 4 ? 23 : 26, enabled: open && !cur, fill: open && !cur ? '#1f6b3a' : null });
      });
    } else if (this.page === 'settings') {
      back(); p.text('SETTINGS', W / 2 + 60, 56, { size: 46, align: 'center', weight: 700 });
      drawSettings(p, g, 26, 102, W - 52, 'ps', { rowH: 78, size: 26 });
    } else if (this.page === 'controls') {
      back(); p.text('CONTROLS', W / 2 + 60, 56, { size: 46, align: 'center', weight: 700 });
      const colW = (W - 70) / 2;
      CONTROLS.forEach(([title, rows], k) => { // two columns: sections 0 and 2 on the left, 1 and 3 on the right
        const x = 26 + (k % 2) * (colW + 18), yy = k < 2 ? 112 : 112 + (CONTROLS[k - 2][1].length + 1) * 34 + 30; p.text(title, x, yy, { size: 26, weight: 700, color: THEME.accent });
        rows.forEach(([a, b], j) => { p.text(a, x, yy + 34 + j * 34, { size: 21, color: THEME.text, maxW: colW * 0.55 }); p.text(b, x + colW, yy + 34 + j * 34, { size: 21, color: THEME.gold, align: 'right', maxW: colW * 0.43 }); });
      });
    } else if (this.page === 'map') {
      back(); p.text('MAP', W / 2 + 60, 56, { size: 46, align: 'center', weight: 700 }); p.text('left thumbstick click: open / close', W - 30, 60, { size: 18, align: 'right', color: THEME.dim });
      if (g.drawQuestMap) g.drawQuestMap(p, 26, 96, W - 52, H - 112, 'pq', () => { this.page = 'travel'; });
    } else if (this.page === 'travel') {
      p.btn('pback', 26, 24, 150, 64, '‹ MAP', () => { this.page = 'map'; }, { size: 32 }); p.text('TRAVEL & ACTIVITIES', W / 2 + 60, 56, { size: 42, align: 'center', weight: 700 });
      if (g.drawMapPage) g.drawMapPage(p, 26, 100, W - 52, H - 120, 'pm'); else p.text('The map arrives with the open world.', W / 2, H / 2, { size: 30, align: 'center', color: THEME.dim });
    } else if (this.page === 'confirm') {
      p.text('RETURN TO THE MAIN MENU?', W / 2, 180, { size: 46, align: 'center', weight: 700 });
      p.text('Your progress is saved. Any activity in progress ends.', W / 2, 240, { size: 30, align: 'center', color: THEME.dim });
      p.btn('mmyes', 80, 320, (W - 180) / 2, 110, 'MAIN MENU', () => { g.setPaused(false); g.goMenu(); }, { size: 40, fill: '#4a1f2a' });
      p.btn('mmno', 100 + (W - 180) / 2, 320, (W - 180) / 2, 110, 'STAY', () => { this.page = 'main'; }, { size: 40, fill: '#1f6b3a' });
    }
  }
}
