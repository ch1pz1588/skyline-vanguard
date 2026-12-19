// Treasure chests: 30 of them hidden across the world (city streets and alleys, rooftops, and every region). Each one sparkles and
// chimes when you get close; touch it or hit it and it flies open, bursting out chips. Opened chests stay open for good (saved), and
// the map page counts how many you have found. Like crystals, chests are only on your own screen.
import * as THREE from 'three';
import { Save } from '../core/save.js';
import { CITY, blockCenter } from './citygen.js';
import { Rng } from '../core/util.js';
import { CHEST_CHIPS } from '../data/content.js';
import { geometryFor } from '../enemies/models.js';

const NEAR = 90, FAR = 130, _v = new THREE.Vector3();

export class Chests {
  constructor(g) {
    this.g = g; this.sites = []; this.t = 0; this.chimeT = 0;
    const add = (x, y, z, where, yaw) => this.sites.push({ key: 'c' + this.sites.length, x, y, z, where, yaw, e: null });
    const rng = new Rng(4242), C = g.collision;
    // city: tucked against building walls on sidewalks (the gap between a lot and the street)
    for (let n = 0, tries = 0; n < 10 && tries < 200; tries++) {
      const i = rng.int(0, CITY.BLOCKS - 1), j = rng.int(0, CITY.BLOCKS - 1); if (i === 4 && j === 4) continue;
      const b = blockCenter(i, j), side = rng.int(0, 3), off = rng.range(-16, 16), e = CITY.LOT_HALF + 0.9;
      const x = b.x + (side === 0 ? e : side === 1 ? -e : off), z = b.z + (side === 2 ? e : side === 3 ? -e : off), gy = C.groundHeight(x, z, 0.3, 0); // (the street itself, never the top of a bench or a table)
      if (gy < -1e8 || C.inside(x, gy + 0.6, z, 0.4) || this.sites.some((s) => Math.hypot(s.x - x, s.z - z) < 40)) continue; add(x, gy + 0.2, z, 'city', [Math.PI / 2, -Math.PI / 2, 0, Math.PI][side]); n++;
    }
    // rooftops: the taller the better
    const roofs = g.cityData.boxes.filter((b) => b.kind === 'bld' && b.y1 > 40 && (b.x1 - b.x0) > 10 && (b.z1 - b.z0) > 10).sort((a, b) => b.y1 - a.y1);
    for (let n = 0, k = 0; n < 8 && k < roofs.length; k += 3) {
      const b = roofs[k], x = (b.x0 + b.x1) / 2 + rng.range(-3, 3), z = (b.z0 + b.z1) / 2 + rng.range(-3, 3), gy = C.groundHeight(x, z, b.y1 + 1, 0);
      if (Math.abs(gy - b.y1) > 0.5 || C.inside(x, gy + 0.6, z, 0.4) || this.sites.some((s) => Math.hypot(s.x - x, s.z - z) < 30)) continue; add(x, gy + 0.2, z, 'roof', rng.range(0, 6.28)); n++;
    }
    // regions: one or two each, away from the beacon
    const regions = g.worldRegions || {};
    for (const id of Object.keys(regions)) {
      const R = regions[id]; if (!R.beacon || id === 'city') continue;
      for (let k = 0, made = 0; k < 8 && made < 2; k++) {
        const a = rng.next() * 6.283, d = rng.range(45, 110), x = R.beacon[0] + Math.cos(a) * d, z = R.beacon[1] + Math.sin(a) * d, gy = C.groundHeight(x, z, 2000, 0);
        if (gy < -1e8 || C.inside(x, gy + 0.6, z, 0.4)) continue; add(x, gy + 0.2, z, 'region', rng.range(0, 6.28)); made++;
      }
    }
  }
  get total() { return this.sites.length; }
  found() { const o = Save.data.chests || {}; return this.sites.filter((s) => o[s.key]).length; }
  update(dt) {
    if (this.g.manual && !this.testing) return; this.t -= dt; this.chimeT -= dt; if (this.t > 0) return; this.t = 0.4;
    const g = this.g, head = g.rig.head, mgr = g.enemies, opened = Save.data.chests || {};
    for (const s of this.sites) {
      if (s.e && (!s.e.alive || !mgr.byId.has(s.e.id))) s.e = null;
      const d = Math.hypot(head.x - s.x, head.y - s.y, head.z - s.z);
      if (!s.e && d < NEAR) { const e = mgr.spawn('chest', _v.set(s.x, s.y, s.z).clone(), 1); if (e) { e.site = s; e.yaw = s.yaw; s.e = e; if (opened[s.key]) this.showOpen(e); } }
      else if (s.e && d > FAR) { mgr.remove(s.e); s.e = null; }
      // a chime when you get close to one you have not opened, and a touch opens it
      if (s.e && !s.e.open) {
        if (d < 12 && this.chimeT <= 0) { this.chimeT = 6; g.sfx.play('spirit0', s.e.pos, 0.25, 1.6); }
        for (const h of g.rig.hands) if (h.present !== false && h.pos.distanceTo(s.e.pos) < 0.55) { this.open(s.e); break; }
      }
    }
  }
  showOpen(e) { e.open = true; e.body.geometry = geometryFor('chest', 1); }
  /** Open a chest: the lid flies up, chips burst out and fly to you, and it is counted for good. */
  open(e) {
    const g = this.g, s = e.site; if (!s || e.open) return; Save.data.chests = Save.data.chests || {}; if (Save.data.chests[s.key]) { this.showOpen(e); return; }
    const chips = CHEST_CHIPS[s.where] || 150; Save.data.chests[s.key] = true; Save.data.credits += chips; Save.bump('chests'); this.showOpen(e);
    const p = _v.copy(e.pos).setY(e.pos.y + 0.35); g.chips.burst(p, chips, { max: 18, up: 5 }); g.fx.flash(p, 0xfff0b0, 1.6, 0.2); g.fx.burst(p, 0xffd24a, 24, 4, 0.07, 0.7); g.fx.ring(p, new THREE.Vector3(0, 1, 0), 0xffd24a, 1.6, 0.4);
    g.sfx.play('collect', e.pos, 0.9); g.sfx.play('chips', e.pos, 0.7); g.reward(40, 0, null); g.comic && g.comic.word(p, 'TREASURE!', 1.1, 0);
    g.hud && g.hud.toast(`TREASURE CHEST ${this.found()} / ${this.total}   +${chips} chips`, 0xffd24a, 2.4); Save.commit();
  }
}
