// Optional activities in the open world, and the enemies that roam it.
// Every activity (data/content.js MISSIONS) has a place and a giver standing there: a glowing figure with a "!" over its head (the hidden
// boss has a sealed gate instead). Walk up to it, read what it offers, and accept with a pointer + trigger. Ignore it and keep exploring
// if you like: nothing forces you into an activity, and the world keeps going while one runs.
// Roaming enemies: the world host (you when solo, the squad leader in a squad) keeps a few of each region's enemies around the players,
// tinted for their region, and never near headquarters.
import * as THREE from 'three';
import { Panel, Pointers, THEME } from '../ui/panel.js';
import { MISSIONS, MISSION_BY_ID } from '../data/content.js';
import { REGIONS, DIM } from '../world/world.js';
import { Save } from '../core/save.js';
import { Rng } from '../core/util.js';
import { feetOf } from '../enemies/enemy.js';
import { CITY_ONLY } from '../config/tuning.js';

const TARGET = { city: 4, ruins: 5, forest: 4, volcano: 4, ice: 3, lab: 4, alien: 4, under: 5, portal: 3, dimension: 4 };
const _v = new THREE.Vector3();

function bangTexture(sym = '!', col = '#ffd24a') { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = col; x.beginPath(); x.arc(64, 64, 58, 0, 6.283); x.fill(); x.fillStyle = '#0b1020'; x.font = 'bold 96px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sym, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class Activities {
  constructor(g) {
    this.g = g; this.group = new THREE.Group(); this.group.name = 'activities'; g.scene.add(this.group); this.givers = []; this.ambT = 1; this.rng = new Rng(2024);
    const body = new THREE.CapsuleGeometry(0.26, 0.7, 6, 12), head = new THREE.SphereGeometry(0.2, 16, 12), pad = new THREE.CylinderGeometry(0.7, 0.8, 0.12, 24);
    const holo = new THREE.MeshBasicMaterial({ color: 0x6fe8ff, transparent: true, opacity: 0.7, depthWrite: false }), padM = new THREE.MeshLambertMaterial({ color: 0x2a3560, emissive: 0x0a1430 });
    this.bang = new THREE.SpriteMaterial({ map: bangTexture('!'), depthTest: false, fog: false }); this.busyMat = new THREE.SpriteMaterial({ map: bangTexture('…', '#7dffe0'), depthTest: false, fog: false });
    for (const m of MISSIONS) {
      if (!m.at) continue; const [x, z] = m.at; let y = m.y !== undefined ? m.y : g.collision.groundHeight(x, z, 1e4); if (m.region === 'under') y = g.collision.groundHeight(x, z, 1e4);
      const grp = new THREE.Group(); grp.position.set(x, y, z); this.group.add(grp);
      if (m.hidden) { // a sealed gate with a red sigil
        const s = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); s.position.set(10, 6, 0); s.rotation.y = Math.PI / 2; grp.add(s); grp.userData.sigil = s;
      } else {
        const p = new THREE.Mesh(pad, padM); p.position.y = 0.06; const b = new THREE.Mesh(body, holo); b.position.y = 0.75; const h = new THREE.Mesh(head, holo); h.position.y = 1.38; grp.add(p, b, h);
      }
      const sp = new THREE.Sprite(this.bang); sp.scale.set(0.55, 0.55, 1); sp.position.y = m.hidden ? 9.5 : 2.05; sp.renderOrder = 30; grp.add(sp);
      this.givers.push({ m, grp, sp, x, y, z });
    }
    this.panel = new Panel(0.96, 0.6, 760); this.panel.draw = (p, c) => this.drawPanel(p, c); this.panel.mesh.visible = false; this.panel.mesh.renderOrder = 60; g.scene.add(this.panel.mesh);
    this.pointers = new Pointers(g); this.near = null;
  }
  /** The world host runs roaming enemies and activities: you when solo, the squad leader in a squad. */
  host() { const n = this.g.net; return !n || n.status !== 'connected' || !!n.isLeader; }

  update(dt) {
    const g = this.g; if (g.mode !== 'world') { this.hidePanel(); return; } const head = g.rig.head, t = g.time;
    if (g.missions.state !== 'guest') g.enemies.auth = this.host();
    // givers: bob the "!", find the nearest one within reach (0.27.4: one further off than 180 m is a few pixels: not drawn)
    let best = null, bd = 4.2;
    for (const gv of this.givers) {
      const active = g.missions.active && g.missions.active.id === gv.m.id; gv.sp.material = active ? this.busyMat : this.bang; gv.sp.position.y = (gv.m.hidden ? 9.5 : 2.05) + Math.sin(t * 2.4 + gv.x) * 0.08;
      if (gv.grp.userData.sigil) gv.grp.userData.sigil.rotation.z = t * 0.6;
      const d = Math.hypot(head.x - gv.x, head.z - gv.z), reach = gv.m.hidden ? 16 : bd; gv.grp.visible = d < 180; if (d < reach && Math.abs(head.y - gv.y) < 6 && (!best || d < best.d)) best = { gv, d };
    }
    if (g.menuOpen) best = null;
    if ((best && best.gv) !== this.near) { this.near = best ? best.gv : null; if (this.near) this.showPanel(this.near); else this.hidePanel(); }
    if (this.near) { this.pointers.update(); this.panel.refresh(); }
    if (g.waypoint && Math.hypot(head.x - g.waypoint.x, head.z - g.waypoint.z) < 14) { g.waypoint = null; }
    g.activityHint = this.nearestHint(head);
    this.ambient(dt);
  }
  showPanel(gv) {
    const g = this.g, h = g.rig.head, p = this.panel; const dx = h.x - gv.x, dz = h.z - gv.z, d = Math.hypot(dx, dz) || 1;
    const k = gv.m.hidden ? Math.min(3.5, d - 1) : 0.9; p.mesh.position.set(gv.x + dx / d * k, gv.m.hidden ? h.y : Math.min(gv.y + 1.6, Math.max(gv.y + 0.45, h.y + 0.05)), gv.z + dz / d * k); // at your eye height (a gorilla is short) p.mesh.lookAt(h.x, p.mesh.position.y, h.z);
    p.mesh.visible = true; this.pointers.add(p); p.invalidate(); g.sfx.play('hover', null, 0.4);
  }
  hidePanel() { if (!this.panel.mesh.visible) return; this.panel.mesh.visible = false; this.pointers.remove(this.panel); this.pointers.hideAll(); this.near = null; }
  drawPanel(p) {
    const g = this.g, gv = this.near; if (!gv) return; const m = gv.m, W = p.cw, H = p.ch, act = g.missions.active, mine = act && act.id === m.id;
    const guest = g.net && g.net.status === 'connected' && !g.net.isLeader, lv = Save.hero(Save.data.form || 'monkey').level;
    p.rect(0, 0, W, H, 'rgba(8,12,28,0.94)', 30, m.hidden ? '#ff5a4a' : THEME.accent, 5);
    p.text(m.giver.toUpperCase(), 30, 44, { size: 28, color: THEME.dim, weight: 700 });
    p.text(m.name, 30, 92, { size: 50, weight: 700, maxW: W - 60 });
    p.text(m.diff ? '★'.repeat(m.diff) + '☆'.repeat(5 - m.diff) : 'PRACTICE', W - 30, 44, { size: 28, color: THEME.gold, align: 'right', weight: 700 });
    p.para(m.blurb, 30, 134, W - 60, { size: 27, color: THEME.text, maxLines: 4, lh: 1.15 });
    p.text(`${m.credits} chips   ${m.xp} XP${m.minLevel > 1 ? `   (suggested level ${m.minLevel})` : ''}`, 30, H - 118, { size: 26, color: THEME.good, maxW: W - 60 });
    if (mine) p.btn('actstop', 30, H - 96, W - 60, 74, 'ABANDON THIS ACTIVITY', () => { if (g.net && g.net.status === 'connected' && g.net.peers.size && g.missions.state !== 'guest') g.net.sendMissionEnd({ ok: false }); g.missions.stop(); this.panel.invalidate(); }, { size: 32, fill: '#4a1f2a' });
    else if (guest) p.text('In a squad, the squad leader starts activities.', W / 2, H - 56, { size: 28, color: THEME.dim, align: 'center' });
    else p.btn('actgo', 30, H - 96, W - 60, 74, act ? `ACCEPT (ends ${act.name})` : 'ACCEPT', () => { g.startActivity(m.id); this.panel.invalidate(); }, { size: 36, fill: lv >= m.minLevel ? '#1f6b3a' : '#6b5a1f' });
  }
  nearestHint(head) {
    let best = null, bd = 140; for (const gv of this.givers) { if (gv.m.hidden) continue; const d = Math.hypot(head.x - gv.x, head.z - gv.z); if (d < bd && Math.abs(head.y - gv.y) < 60) { bd = d; best = gv; } }
    return best ? `! ${best.m.name} nearby (${Math.round(bd)} m): ${best.m.giver}` : null;
  }

  // ---- roaming enemies ----
  ambient(dt) {
    const g = this.g; if (!this.host() || g.paused) return; this.ambT -= dt; if (this.ambT > 0) return; this.ambT = 1.4;
    const heads = [g.rig.head]; if (g.net) for (const p of g.net.peers.values()) if (p.head && p.head.y > -400) heads.push(p.head);
    const far = (pos) => heads.every((h) => h.distanceTo(pos) > 170);
    for (const e of [...g.enemies.list]) if (e.ambient && (far(e.pos) || !e.alive && e.deadT > 3)) g.enemies.remove(e);
    const head = heads[this.rng.int(0, heads.length - 1)], W = g.world; if (!W) return;
    if (g.atHQ(head) || (Math.hypot(head.x, head.z) < 90 && head.y > 60)) return; // headquarters is safe
    if (g.arena && g.arena.inside(head)) return; // (and the Battle Hub has its own fights)
    const region = W.regionAt(head.x, head.y, head.z), R = REGIONS[region], act = g.missions.active, want = act && act.kind !== 'patrol' ? 1 : (TARGET[region] || 3);
    let have = 0; for (const e of g.enemies.list) if (e.ambient && e.alive && e.pos.distanceTo(head) < 170) have++;
    if (have >= want) return;
    const kind = this.rng.pick(R.foes), a = this.rng.next() * 6.283, d = this.rng.range(48, 95), x = head.x + Math.cos(a) * d, z = head.z + Math.sin(a) * d;
    if (CITY_ONLY && Math.max(Math.abs(x), Math.abs(z)) > 332) return;
    const under = region === 'under', ref = under ? head.y + 3 : head.y + 60, gy = g.collision.groundHeight(x, z, ref); if (gy < -1e8 || (under && gy < -45)) return;
    const y = kind === 'drone' ? gy + this.rng.range(under ? 3 : 7, under ? 10 : 16) : gy + feetOf(kind); if (g.collision.inside(x, y, z, 0.8)) return;
    const lvl = Math.max(1, Save.hero(Save.data.form || 'monkey').level + ({ volcano: 2, ice: 1, alien: 2, under: 2, dimension: 4 }[region] || 0));
    const e = g.enemies.spawn(kind, _v.set(x, y, z).clone(), lvl); if (!e) return; e.ambient = true; if (R.tint) e.mat.color.setHex(R.tint);
  }

  // ---- places for the open-world activity kinds ----
  /** The summit run: rings from the guide up to the highest peak nearby. */
  course(id) {
    const W = this.g.world, m = MISSION_BY_ID[id]; if (!W || !m) return []; let best = null, bh = -1e9;
    for (let z = -1400; z <= -880; z += 16) for (let x = -300; x <= 260; x += 16) { const h = W.h(x, z); if (h > bh) { bh = h; best = [x, z]; } }
    const [sx, sz] = m.at, pts = [], n = 7; for (let k = 1; k <= n; k++) { const t = k / n, x = sx + (best[0] - sx) * t + Math.sin(t * 9) * 26 * (1 - t), z = sz + (best[1] - sz) * t; pts.push(new THREE.Vector3(x, W.h(x, z) + (k === n ? 6 : 4.5), z)); }
    return pts;
  }
  /** The crystal hunt: cores on mesas, crater rims and the wreck. */
  cores(id) {
    const W = this.g.world; if (!W) return []; const rng = new Rng(77), out = [];
    while (out.length < 6) { const a = rng.next() * 6.283, d = rng.range(40, 170), x = 760 + Math.cos(a) * d, z = 720 + Math.sin(a) * d; const y = W.h(x, z) + rng.range(1.2, 8); if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 35)) continue; out.push(new THREE.Vector3(x, y, z)); }
    return out;
  }
  /** The vault breach: where the gang waits in the Undervault's halls. */
  clearSpots() { return [[-830, 700, 'thug'], [-790, 720, 'thug'], [-720, 700, 'brute'], [-650, 720, 'thug'], [-800, 780, 'thug'], [-700, 780, 'thug'], [-640, 860, 'brute'], [-780, 860, 'thug'], [-830, 870, 'thug']]; }

  /** Activities list for the map page / console: distance, and a button to point your waypoint at it. */
  draw(p, x, y, w, h, pre) {
    const g = this.g, head = g.rig.head; p.text('ACTIVITIES (optional: walk up to the giver to start one)', x, y + 16, { size: 24, weight: 700, color: '#5cd6ff' });
    const live = g.net && g.net.status === 'connected' && g.net.live && !g.missions.active ? g.net.live : null; // a squad activity already running: join it from anywhere
    if (live) { const lm = MISSION_BY_ID[live.id]; p.btn(pre + 'joinlive', x + w - 520, y - 8, 520, 44, `JOIN SQUAD ACTIVITY: ${lm ? lm.name : live.id}`, () => g.net.joinLive(), { size: 22, fill: '#1f6b3a' }); }
    const list = this.givers.filter((gv) => !gv.m.hidden || (Save.data.regions && Save.data.regions[gv.m.region])), rows = Math.max(1, Math.floor((h - 40) / 52)), colW = (w - 20) / 2;
    list.slice(0, rows * 2).forEach((gv, k) => {
      const bx = x + (k % 2) * (colW + 20), by = y + 36 + Math.floor(k / 2) * 52, dist = Math.round(Math.hypot(head.x - gv.x, head.z - gv.z)), on = g.waypoint && g.waypoint.id === gv.m.id;
      p.btn(pre + 'wp' + gv.m.id, bx, by, colW, 46, `${on ? '▶ ' : ''}${gv.m.name}  ·  ${dist > 999 ? (dist / 1000).toFixed(1) + ' km' : dist + ' m'}`, () => { g.waypoint = on ? null : { id: gv.m.id, name: gv.m.name, x: gv.x, y: gv.y, z: gv.z }; }, { size: 21, fill: on ? '#6b5a1f' : null });
    });
  }
}
export { DIM };
