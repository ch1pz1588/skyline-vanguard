// The Spirit Shrine in the headquarters: a curve of six pedestals to the left of the console, one socket per hero. Collected spirits
// float in their sockets: take one out (grip) and pull that hand's trigger to transform. Empty sockets show the hero's dark silhouette
// and a plaque with its rarity and how to get it. Carry a spirit home and let go of it over its socket to collect the hero; while you
// carry one, its socket lights up with a beam so you can find it.
import * as THREE from 'three';
import { HEROES, HERO_IDS, SPIRIT_RARITY, SPIRIT_SOURCES } from '../data/heroes.js';
import { Save } from '../core/save.js';
import { Settings } from '../core/settings.js';
import { Panel, THEME } from '../ui/panel.js';
import { silhouetteAvatar } from '../heroes/avatar.js';
import { glowMat } from '../heroes/powers.js';
import { HUB_SPAWN } from '../ui/hub.js';
import { SOCKET_K, rarityOf } from './spirits.js';

const hexs = (n) => '#' + n.toString(16).padStart(6, '0');
const TOP = 0.88, PLACE_R = 0.45; // orb height above the roof (gorilla head height); how close to the socket you have to let go

export class Shrine {
  constructor(g, sp) {
    this.g = g; this.sp = sp; this.group = new THREE.Group(); this.group.name = 'shrine'; this.group.visible = false; g.scene.add(this.group); this.t = 0;
    const y = HUB_SPAWN.y, colMat = new THREE.MeshLambertMaterial({ color: 0x1a2247 });
    const sign = new Panel(1.6, 0.22, 500); sign.interactive = false; sign.draw = (p) => { p.text('SPIRIT SHRINE', p.cw / 2, p.ch / 2, { size: 64, weight: 700, align: 'center', color: THEME.gold }); };
    this.sockets = HERO_IDS.map((id, k) => {
      const phi = (40 + k * (280 / (HERO_IDS.length - 1))) * Math.PI / 180, R = 2.9; const x = HUB_SPAWN.x - R * Math.sin(phi), z = HUB_SPAWN.z - R * Math.cos(phi);
      const face = Math.atan2(HUB_SPAWN.x - x, HUB_SPAWN.z - z), r = rarityOf(id), root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = face; this.group.add(root);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.62, 6), colMat); col.position.y = 0.31; root.add(col);
      const cap = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 24), glowMat(r.color, 0.9)); cap.rotation.x = Math.PI / 2; cap.position.y = 0.63; root.add(cap);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), glowMat(r.color, 0.3)); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.625; root.add(disc);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 2.4, 10, 1, true), glowMat(r.color, 0.35, THREE.DoubleSide)); beam.position.y = 1.85; beam.visible = false; root.add(beam);
      const plaque = new Panel(0.46, 0.21, 720); plaque.interactive = false; plaque.mesh.position.set(0, 0.3, 0.215); plaque.mesh.rotation.x = -0.3; root.add(plaque.mesh); plaque.draw = (p) => this.drawPlaque(p, id);
      const dark = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 14), new THREE.MeshBasicMaterial({ color: 0x0b0e1c, transparent: true, opacity: 0.55, depthWrite: false })); dark.position.y = TOP; dark.renderOrder = 16; root.add(dark);
      return { id, k, root, cap, disc, beam, plaque, dark, sil: null, top: new THREE.Vector3(x, y + TOP, z), front: new THREE.Vector3(x + Math.sin(face) * 0.65, y + TOP + 0.05, z + Math.cos(face) * 0.65), pulse: 0 };
    });
    // the shrine's sign, above the middle of the curve
    const mid = this.sockets[2].root.position.clone().lerp(this.sockets[3].root.position, 0.5); sign.mesh.position.set(mid.x - 0.25, HUB_SPAWN.y + 1.75, mid.z); sign.mesh.lookAt(HUB_SPAWN.x, HUB_SPAWN.y + 1.6, HUB_SPAWN.z); this.group.add(sign.mesh); this.sign = sign;
    Settings.onChange((k) => { if (k === 'unlockAll') this.sync(); });
  }
  socket(id) { return this.sockets.find((s) => s.id === id); }
  top(id) { return this.socket(id).top; }
  /** Where a found spirit waits for you at HQ: in front of its socket. */
  arrival(id) { return this.socket(id).front.clone(); }
  /** The socket you are letting go over, if any. */
  socketAt(p) { let best = null, bd = PLACE_R; for (const s of this.sockets) { const d = s.top.distanceTo(p); if (d < bd) { bd = d; best = s; } } return best; }
  /** Sockets show the spirits you own (all of them while every hero is unlocked for testing); empty ones show a silhouette. */
  sync() {
    const all = Settings.get('unlockAll'), sp = this.sp;
    for (const s of this.sockets) {
      const own = !!Save.data.spirits[s.id], show = own || all;
      const mine = sp.orbs.find((o) => o.id === s.id && (o.state === 'socket' || o.state === 'back' || (o.state === 'held' && o.origin === 'shrine')));
      if (show && !mine) sp.makeOrb(s.id, 'socket', s.top, { k: SOCKET_K });
      if (!show && mine && mine.state !== 'held') sp.removeOrb(mine);
      s.dark.visible = !show;
      if (!show && !s.sil) { s.sil = silhouetteAvatar(s.id); s.sil.body.setScale(0.2); s.sil.group.position.y = TOP - 0.11; s.root.add(s.sil.group); s.sil.update(1, { state: 'idle' }); }
      if (show && s.sil) { s.sil.dispose(); s.sil.group.parent && s.sil.group.parent.remove(s.sil.group); s.sil = null; }
      s.plaque.invalidate();
    }
  }
  celebrate(id) { const s = this.socket(id); if (s) s.pulse = 1.5; }
  drawPlaque(p, id) {
    const d = HEROES[id], r = rarityOf(id), sp = d.spirit || {}, own = !!Save.data.spirits[id], found = !!Save.data.found[id], W = p.cw, H = p.ch;
    p.rect(0, 0, W, H, 'rgba(10,14,32,0.94)', 14, hexs(r.color), 4);
    p.text(own || found ? d.name : '???', 14, 30, { size: 30, weight: 700, color: own ? hexs(d.colors.glow) : '#9aa6cf', maxW: W * 0.62 });
    p.text(r.name.toUpperCase(), W - 14, 30, { size: 22, weight: 700, align: 'right', color: hexs(r.color) });
    const line = own ? 'Collected. Take it out (grip) and pull the trigger to transform.' : found ? 'Found! Bring it here and let go over this socket.' : (Settings.get('unlockAll') ? 'Test unlock. To collect it: ' : 'How to get it: ') + (sp.hint || SPIRIT_SOURCES[sp.source] || '');
    p.para(line, 14, 58, W - 28, { size: 19, color: own ? '#7dffa0' : found ? THEME.gold : THEME.dim, maxLines: 4 });
  }
  update(dt) {
    const g = this.g, hub = g.mode === 'world' || g.mode === 'menu'; this.group.visible = hub; if (!hub || !g.atHQ()) return; this.t += dt; // (animates only while you are at headquarters)
    const carrying = new Set(); for (const o of this.sp.held) if (o && !Save.data.spirits[o.id]) carrying.add(o.id);
    for (const s of this.sockets) {
      const want = carrying.has(s.id); s.beam.visible = want; if (want) s.beam.material.opacity = 0.25 + Math.sin(this.t * 6) * 0.12;
      const k = 1 + (want ? Math.sin(this.t * 8) * 0.18 : 0) + Math.max(0, s.pulse) * 0.6; s.pulse -= dt; s.cap.scale.setScalar(k);
      if (s.pulse > 0 && Math.random() < 0.7) g.fx.sparkAt(s.top.x + (Math.random() - 0.5) * 0.3, s.top.y - 0.25, s.top.z + (Math.random() - 0.5) * 0.3, 0, 2 + Math.random() * 2, 0, rarityOf(s.id).color, 0.05, 0.8, -0.5, 1);
      if (s.sil) { s.sil.group.rotation.y = this.t * 0.5 + s.k; s.sil.update(dt, { state: 'idle' }); }
      s.plaque.refresh();
    }
    this.sign.refresh();
  }
}
