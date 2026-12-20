// In-world HUD: a head-up display at the bottom of your view (health, energy, ultimate, powers, hero meter) and a floating panel (objective,
// toasts, boss bar, compass). (Until 0.6.5 the health and powers were on a wrist display, which was hard to see.)
import * as THREE from 'three';
import { Panel, THEME, font, ink, slant, plate, slantBar, LEAN, INK } from './panel.js';
import { Save } from '../core/save.js';
import { Settings } from '../core/settings.js';
import { LANDMARKS } from '../world/citygen.js';
import { clamp, fmt } from '../core/util.js';
import { xpForLevel } from '../data/heroes.js';
import { T } from '../config/tuning.js';
import { Visor } from './visor.js';
import { Optic } from './optic.js';
const OWN = { visor: Visor, optic: Optic }; // heroes with a head-up display of their own (def.hud)

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _o = new THREE.Vector3(), _q = new THREE.Quaternion();
// the head-up display sits at the bottom centre of your view, under the objective line, tilted up to face your eyes
const HUD_AT = new THREE.Vector3(0, -0.47, -1.05), HUD_TILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.atan2(0.47, 1.05));
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export class Hud {
  constructor(g) {
    this.g = g; this.toasts = []; this.hurtDir = null; this.hurtT = 0; this.threatT = 0; this.message = null; this.accum = 0; this.visible = false; this.redraws = 0; this.sigV = this.sigM = null; this.flip = false; this.fpsK = -1; this.fpsText = '';
    // (about 30° wide at arm's length: big enough to read at a glance on a Quest 2)
    this.vitals = new Panel(0.76, 0.21, 1800); this.vitals.interactive = false; this.vitals.mesh.renderOrder = 46; this.vitals.draw = (p, c) => this.drawVitals(p, c);
    this.vitals.mesh.material.depthTest = false; this.vq = new THREE.Quaternion(); this.vInit = false; // always on top, never inside a wall
    this.main = new Panel(1.5, 0.5, 700); this.main.interactive = false; this.main.mesh.renderOrder = 44; this.main.draw = (p, c) => this.drawMain(p, c);
    this.main.mesh.material.depthTest = false; // always readable: at gorilla height its lower half would otherwise sink into the floor
    this.group = new THREE.Group(); this.group.add(this.vitals.mesh, this.main.mesh); g.scene.add(this.group); this.group.visible = false; this.yaw = 0; this.pitchOff = 0;
  }
  show(v) { if (v && !this.visible) { this.vInit = false; this.sigV = this.sigM = null; } this.visible = v; this.group.visible = v; }
  toast(text, color = 0xffffff, secs = 2.2) { this.toasts.push({ text, color, t: secs, max: secs }); if (this.toasts.length > 3) this.toasts.shift(); this.main.invalidate(); }
  setMessage(s) { this.message = s; }
  hurt(src) { this.hurtT = 1.0; this.hurtDir = src ? src.clone() : null; }
  threat(p) { this.threatT = 0.8; this.hurtDir = p.clone(); }

  update(dt) {
    const g = this.g; const on = g.mode === 'world' && g.player && !g.menuOpen; this.show(on); if (!on) return;
    const rig = g.rig; this.hurtT = Math.max(0, this.hurtT - dt); this.threatT = Math.max(0, this.threatT - dt);
    // head-up display: rides along at the bottom of your view, turning with your head a touch late so it never feels glued to your face
    if (!this.vInit) { this.vq.copy(rig.headQ); this.vInit = true; } this.vq.slerp(rig.headQ, 1 - Math.exp(-16 * dt));
    this.vitals.mesh.position.copy(_o.copy(HUD_AT).applyQuaternion(this.vq).add(rig.head)); this.vitals.mesh.quaternion.copy(_q.copy(this.vq).multiply(HUD_TILT));
    // a hero with a head-up display of its own (Aetherion's visor, Redline's optic display: both from the player's drawings) shows that instead of the comic cluster
    const H = g.hero, kind = H && H.def.hud, vis = !!(kind && OWN[kind]); if (vis && (!this.visor || this.visor.kind !== kind)) { if (this.visor) { this.group.remove(this.visor.group); this.visor.dispose(); } this.visor = new OWN[kind](g, H.pal.glow); this.visor.kind = kind; this.group.add(this.visor.group); this.sigV = null; }
    const bare = !!(H && H.hudOff && H.hudOff()); this.bare = bare; // (Redline with his visor off: his display is in the visor, so nothing is shown, the objective line included)
    this.vitals.mesh.visible = !vis; this.main.mesh.visible = !bare; if (this.visor) { this.visor.group.visible = vis && !bare; if (vis) this.visor.update(dt, rig.head, this.vq); }
    // main panel: lazily follows the gaze yaw, sits below the horizon
    _f.copy(rig.headDir); _f.y = 0; if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize(); const want = Math.atan2(_f.x, _f.z); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (1 - Math.exp(-3.2 * dt));
    this.main.mesh.position.set(rig.head.x + Math.sin(this.yaw) * 2.1, rig.head.y - 0.46, rig.head.z + Math.cos(this.yaw) * 2.1); this.main.mesh.lookAt(rig.head.x, rig.head.y - 0.31, rig.head.z);
    for (const t of this.toasts) t.t -= dt; this.toasts = this.toasts.filter((t) => t.t > 0);
    if (this.bannerT > 0) this.bannerT -= dt;
    // Redrawing a panel means sending its whole picture to the graphics card again, which is slow on a headset. (Until 0.12.2 both panels were sent
    // 12 times a second whatever happened.) Now a panel is only redrawn when what it shows has changed, and never both in the same frame.
    this.accum += dt; if (this.accum > 0.08) { this.accum = 0; this.flip = !this.flip;
      const v = () => { const k = vis ? (this.sigVitals(), this.visor.sig(this.fpsText)) : this.sigVitals(); if (k === this.sigV) return false; this.sigV = k; (vis ? this.visor : this.vitals).invalidate(); this.redraws++; return true; }; // (sigVitals also keeps the frame-rate text up to date)
      const m = () => { const k = this.sigMain(); if (k === this.sigM && !this.main.dirty) return false; this.sigM = k; this.main.invalidate(); this.redraws++; return true; };
      if (this.flip) v() || m(); else m() || v(); }
    if (vis) this.visor.refresh(); else this.vitals.refresh(); this.main.refresh();
  }

  /** Everything the head-up display shows, as one string: when it is the same as last time there is nothing to redraw. */
  sigVitals() {
    const g = this.g, P = g.player, H = g.hero; if (!H) return ''; const prof = H.prof, m = H.hudMeter && H.hudMeter(), full = P.ult >= 100, low = P.hp / P.maxHp < 0.3;
    if (Settings.get('showFps')) { const k = Math.floor(g.time * 2); if (k !== this.fpsK) { this.fpsK = k; this.fpsText = `${Math.round(g.fps)} fps${g.resScale && g.resScale < 1 ? ` · ${Math.round(g.resScale * 100)}%` : ''}`; } } else this.fpsText = '';
    return [H.id, Math.ceil(P.hp), Math.ceil(P.maxHp), Math.round(P.energy / P.maxEnergy * 60), Math.floor(P.ult), full && H.ultHold > 0 ? 1 : 0, low || full ? Math.floor(g.time * 2.6) % 2 : 0, prof.level, Math.round(prof.xp / Math.max(1, Save.xpNeeded(H.id)) * 50),
      Math.round(g.chips ? g.chips.shown(Save.data.credits) : Save.data.credits), m ? m.label + Math.round(clamp(m.frac, 0, 1) * 40) : '', H.hudRows().slice(0, 3).map((r) => r.key + r.label + Math.round(clamp(r.frac, 0, 1) * 30)).join('|'), this.fpsText].join(',');
  }
  /** The same for the objective panel. Bearings are in 5-degree steps and distances in whole metres, so standing still redraws nothing. */
  sigMain() {
    const g = this.g, M = g.missions, hy = Math.atan2(g.rig.headDir.x, g.rig.headDir.z);
    const brg = (t) => { const dx = t.x - g.rig.head.x, dz = t.z - g.rig.head.z, d = Math.hypot(dx, dz); let r = Math.atan2(dx, dz) - hy; r = Math.atan2(Math.sin(r), Math.cos(r)); return Math.round(r * 11.5) + ':' + (d > 150 ? Math.round(d / 5) * 5 : Math.round(d)); };
    let k;
    if (this.bannerT > 0) k = 'b' + this.bannerTitle + this.bannerSub + Math.floor(Math.min(this.bannerT, 0.5) * 12);
    else if (g.arena && g.arena.banner()) { const B = g.arena.banner(); k = 'a' + B.title + (B.sub || ''); }
    else if (M && M.active && M.state !== 'idle') { const t = this.objectivePos(); k = 'm' + M.objective + (M.sub || '') + (t ? brg(t) : ''); }
    else if (g.world) { const wp = g.waypoint; k = 'w' + g.world.region + (wp ? wp.name + brg(wp) : (g.activityHint || '')); } else k = '';
    const boss = M && M.boss && M.boss.alive ? M.boss : (g.enemies.list.find((e) => (e.kind === 'titan' || e.isBoss) && e.alive) || null); if (boss) k += '|B' + Math.round(boss.hp / boss.maxHp * 150) + boss.phase + (boss.invulnerable ? 's' : '');
    for (const t of this.toasts) k += '|' + t.text + (t.t < 0.4 ? Math.floor(t.t * 12) : '');
    if (this.message) k += '|' + this.message;
    if ((this.hurtT > 0 || this.threatT > 0) && this.hurtDir) k += '|h' + brg(this.hurtDir).split(':')[0] + Math.floor(Math.max(this.hurtT, this.threatT) * 8) + (this.hurtT > 0 ? 'r' : 'g');
    return k;
  }

  /** The head-up display. Left: health (a big number over a leaning bar), energy, the hero meter, chips. Centre: the ultimate dial, with level and XP under it. Right: the three powers. */
  drawVitals(p, c) {
    const g = this.g, P = g.player, H = g.hero; if (!H) return; const prof = H.prof, W = p.cw, glow = hex(H.pal.glow), CX = W / 2, CY = 134, R = 122, LW = CX - R - 70;
    // left: health
    const hpF = clamp(P.hp / P.maxHp, 0, 1), low = hpF < 0.3, tick = Math.floor(g.time * 2.6) % 2, beat = low ? tick : 0; // (two steps, not a smooth pulse: each step is one redraw)
    plate(c, 10, 8, LW + 40, 318);
    const nw = ink(c, String(Math.ceil(P.hp)), 44, 62, 100, low ? (beat > 0.5 ? '#ffffff' : '#ff6b7a') : '#ffffff'); ink(c, '/' + Math.ceil(P.maxHp), 44 + nw + 12, 78, 40, '#b9c4e6');
    slantBar(c, 30, 118, LW, 50, hpF, low ? THEME.bad : '#3dff7a'); slantBar(c, 22, 180, LW - 40, 24, P.energy / P.maxEnergy, THEME.accent, 5);
    const m = H.hudMeter && H.hudMeter(); if (m) { ink(c, m.label, 26, 236, 30, hex(m.hex), { maxW: 220 }); slantBar(c, 256, 224, LW - 250, 22, m.frac, hex(m.hex), 5); }
    ink(c, fmt(g.chips ? g.chips.shown(Save.data.credits) : Save.data.credits) + ' chips', 22, 290, 40, THEME.gold, { maxW: LW - 20 });
    // centre: the ultimate dial
    const noUlt = !!H.def.noUlt, full = !noUlt && P.ult >= 100, hold = full && H.ultHold > 0, r = R * (full && tick ? 1.045 : 1); // a full dial beats
    c.beginPath(); c.arc(CX, CY, r, 0, Math.PI * 2); c.fillStyle = full ? '#ff7a1a' : '#262b3a'; c.fill();
    if (!full && P.ult > 0.5) { c.beginPath(); c.arc(CX, CY, r - 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * P.ult / 100); c.lineWidth = 22; c.lineCap = 'butt'; c.strokeStyle = '#ff9a3a'; c.stroke(); }
    if (full) { c.beginPath(); c.arc(CX, CY, r - 12, 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke(); }
    c.beginPath(); c.arc(CX, CY, r, 0, Math.PI * 2); c.lineWidth = 10; c.strokeStyle = INK; c.stroke();
    if (noUlt) { ink(c, String(prof.level), CX, CY + 8, 128, '#ffffff', { align: 'center' }); ink(c, 'LEVEL', CX, CY - 74, 24, '#b9c4e6', { align: 'center', lw: 5 }); }
    else if (hold) ink(c, 'HOLD', CX, CY + 2, 62, '#ffffff', { align: 'center' }); else { ink(c, String(Math.floor(P.ult)), CX, CY + 8, 128, full ? '#ffffff' : '#d7dcef', { align: 'center' }); if (!full) ink(c, 'ULTIMATE', CX, CY - 74, 24, '#ffb36a', { align: 'center', lw: 5 }); }
    if (full) ink(c, hold ? 'KEEP HOLDING' : H.ultHint, CX, 298, 34, THEME.gold, { align: 'center', maxW: 2 * R + 60 }); else ink(c, noUlt ? H.def.name.toUpperCase() : 'LEVEL ' + prof.level, CX, 298, 46, '#ffffff', { align: 'center' });
    const need = Save.xpNeeded(H.id); slantBar(c, CX - 112, 336, 216, 22, prof.level >= T.xp.levelCap ? 1 : prof.xp / need, '#8f72ff', 5);
    // right: the three powers
    const rows = H.hudRows(), x = CX + R + 34, bw = W - x - 46, bh = 86;
    rows.slice(0, 3).forEach((r, k) => {
      const y = 12 + k * (bh + 12), ready = r.frac >= 1; plate(c, x, y, bw, bh, 'rgba(6,8,18,0.72)');
      if (!ready) { c.save(); slant(c, x, y, bw, bh); c.clip(); c.fillStyle = 'rgba(92,214,255,0.3)'; c.fillRect(x, y, (bw + bh * LEAN) * Math.max(0, r.frac), bh); c.restore(); }
      slant(c, x, y, bw, bh); c.lineWidth = 5; c.strokeStyle = ready ? THEME.accent : '#39456f'; c.stroke();
      ink(c, r.key, x + 38, y + bh / 2, 30, ready ? THEME.accent : THEME.dim, { maxW: 158, lw: 5 }); ink(c, r.label, x + 206, y + bh / 2, 30, ready ? '#ffffff' : THEME.dim, { maxW: bw - 206, weight: 600, lw: 5 });
    });
    if (this.fpsText) ink(c, this.fpsText, W - 30, 340, 30, '#ffffff', { align: 'right', lw: 5 });
  }

  drawMain(p, c) {
    const g = this.g, M = g.missions, W = p.cw, Hh = p.ch;
    // entering a region: its name, big, for a few seconds
    if (this.bannerT > 0) { const a = clamp(Math.min(this.bannerT, 0.5) / 0.5, 0, 1); c.globalAlpha = a; p.rect(0, 0, W, 150, 'rgba(8,12,28,0.6)', 26); p.text(this.bannerTitle.toUpperCase(), W / 2, 58, { size: 66, weight: 700, align: 'center', color: THEME.gold, maxW: W - 60 }); p.text(this.bannerSub, W / 2, 116, { size: 36, align: 'center', color: THEME.text, maxW: W - 60 }); c.globalAlpha = 1; }
    // objective
    else if (g.arena && g.arena.banner()) { const B = g.arena.banner(); p.rect(0, 0, W, 150, 'rgba(26,14,8,0.66)', 26, '#ffb03a', 3); p.text(B.title, 28, 50, { size: 54, weight: 700, color: '#ffb03a', maxW: W - 60 }); p.text(B.sub || '', 28, 112, { size: 38, color: THEME.text, maxW: W - 60 }); }
    else if (M && M.active && M.state !== 'idle') {
      p.rect(0, 0, W, 150, 'rgba(8,12,28,0.62)', 26); p.text(M.objective, 28, 50, { size: 54, weight: 700, maxW: W - 360 }); p.text(M.sub || '', 28, 112, { size: 38, color: THEME.dim, maxW: W - 360 });
      const tgt = this.objectivePos(); if (tgt) { const dx = tgt.x - g.rig.head.x, dz = tgt.z - g.rig.head.z; const dist = Math.hypot(dx, dz); const rel = Math.atan2(dx, dz) - Math.atan2(g.rig.headDir.x, g.rig.headDir.z); // bearing relative to gaze
        const cx = W - 140, cy = 75; c.save(); c.translate(cx, cy); c.rotate(rel); c.fillStyle = THEME.gold; c.beginPath(); c.moveTo(0, -48); c.lineTo(32, 34); c.lineTo(0, 16); c.lineTo(-32, 34); c.closePath(); c.fill(); c.restore(); p.text(`${Math.round(dist)} m`, W - 28, 128, { size: 40, color: THEME.gold, align: 'right', weight: 700 }); }
    }
    else if (g.world) { // exploring: where you are, and the way to your waypoint
      const R = g.world.region, name = (g.worldRegions && g.worldRegions[R]) ? g.worldRegions[R].name : R, wp = g.waypoint;
      p.rect(0, 0, W, 104, 'rgba(8,12,28,0.45)', 22); p.text(name, 28, 36, { size: 38, weight: 700, color: THEME.accent, maxW: W - 360 }); p.text(wp ? `Waypoint: ${wp.name}` : (g.activityHint || 'Explore. Walk up to a ! figure for an optional activity.'), 28, 80, { size: 30, color: THEME.dim, maxW: W - 360 });
      if (wp) { const dx = wp.x - g.rig.head.x, dz = wp.z - g.rig.head.z, dist = Math.hypot(dx, dz), rel = Math.atan2(dx, dz) - Math.atan2(g.rig.headDir.x, g.rig.headDir.z); const cx = W - 140, cy = 52; c.save(); c.translate(cx, cy); c.rotate(rel); c.fillStyle = THEME.gold; c.beginPath(); c.moveTo(0, -36); c.lineTo(24, 26); c.lineTo(0, 12); c.lineTo(-24, 26); c.closePath(); c.fill(); c.restore(); p.text(`${Math.round(dist)} m`, W - 40, 92, { size: 30, color: THEME.gold, align: 'right' }); }
    }
    // boss bar
    const boss = M && M.boss && M.boss.alive ? M.boss : (g.enemies.list.find((e) => (e.kind === 'titan' || e.isBoss) && e.alive) || null);
    if (boss) { const y = 168; p.rect(40, y, W - 80, 54, 'rgba(8,12,28,0.7)', 18); p.bar(52, y + 10, W - 104, 34, boss.hp / boss.maxHp, boss.invulnerable ? '#4ea3ff' : boss.kind === 'matron' ? '#8a7aff' : boss.kind === 'warlord' ? '#ff8a2a' : '#ff5a4a'); p.text(boss.bossName ? `${boss.bossName}${boss.phase === 2 ? '  -  ENRAGED' : ''}` : `FOUNDRY TITAN  -  PHASE ${boss.phase}${boss.invulnerable ? '  (SHIELDED)' : ''}`, W / 2, y + 28, { size: 34, align: 'center', weight: 700 }); }
    // toasts
    let y = boss ? 244 : 180; for (const t of this.toasts) { const a = clamp(Math.min(t.t, 0.4) / 0.4, 0, 1); c.globalAlpha = a; p.text(t.text, W / 2, y + 22, { size: 54, color: hex(t.color), align: 'center', weight: 700, maxW: W - 60 }); y += 60; c.globalAlpha = 1; }
    if (this.message) p.text(this.message, W / 2, 300, { size: 64, align: 'center', color: THEME.bad, weight: 700 });
    // incoming-fire arrow
    if ((this.hurtT > 0 || this.threatT > 0) && this.hurtDir) { const dx = this.hurtDir.x - g.rig.head.x, dz = this.hurtDir.z - g.rig.head.z; const rel = Math.atan2(dx, dz) - Math.atan2(g.rig.headDir.x, g.rig.headDir.z); c.save(); c.translate(W / 2, Hh - 40); c.rotate(rel); c.fillStyle = this.hurtT > 0 ? THEME.bad : THEME.gold; c.globalAlpha = Math.max(this.hurtT, this.threatT); c.beginPath(); c.moveTo(0, -36); c.lineTo(26, 20); c.lineTo(-26, 20); c.closePath(); c.fill(); c.restore(); }
  }
  /** A region's name across the top of the HUD for a few seconds. */
  banner(title, sub) { this.bannerTitle = title; this.bannerSub = sub || ''; this.bannerT = 4; }
  objectivePos() {
    const M = this.g.missions; if (!M || !M.active) return this.g.waypoint || null; const b = M.beaconBeams[0]; if (b && b.mesh.visible) return b.mesh.position;
    if (M.active.kind === 'boss' && M.boss) return M.boss.pos; if (M.active.kind === 'survival') return null; return null;
  }
}
