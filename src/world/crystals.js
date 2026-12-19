// Chip crystals: glowing clusters to mine for chips, on the HQ gym floor, on sidewalks and rooftops all over the city and around every
// region's beacon. Hit one (any attack works) and chips fly off it; break it and it bursts into a handful more, then grows back after a
// while. Crystals are only on your own screen: in a squad everyone mines their own.
import * as THREE from 'three';
import { T } from '../config/tuning.js';
import { Save } from '../core/save.js';
import { CITY, blockCenter } from './citygen.js';
import { GYM } from './props.js';
import { Rng } from '../core/util.js';

const NEAR = 110, FAR = 150; // a crystal appears when you come within NEAR metres of its spot and is put away past FAR
const _v = new THREE.Vector3();

export class Crystals {
  constructor(g) {
    this.g = g; this.sites = []; this.t = 0; this.broke = 0;
    const add = (x, y, z, where) => this.sites.push({ x, y, z, where, e: null, wait: 0 });
    // one in the gym, to try mining straight away
    add(6.8, GYM.y + 0.6, -9.0, 'gym');
    // the city: on sidewalks next to blocks, and on some rooftops
    const rng = new Rng(77), C = g.collision;
    for (let n = 0, tries = 0; n < 22 && tries < 200; tries++) {
      const i = rng.int(0, CITY.BLOCKS - 1), j = rng.int(0, CITY.BLOCKS - 1); if (Math.abs(i - 4) + Math.abs(j - 4) < 1) continue; // (not at the HQ block)
      const b = blockCenter(i, j), side = rng.int(0, 3), off = rng.range(-18, 18), e = CITY.LOT_HALF + 1.6;
      const x = b.x + (side === 0 ? e : side === 1 ? -e : off), z = b.z + (side === 2 ? e : side === 3 ? -e : off);
      const gy = C.groundHeight(x, z, 0.3, 0); if (gy < -1e8 || C.inside(x, gy + 1.05, z, 0.8)) continue; add(x, gy + 0.6, z, 'city'); n++; // (the street itself, clear of trees and benches)
    }
    const roofs = g.cityData.boxes.filter((b) => b.kind === 'bld' && b.y1 > 25 && b.y1 < 95 && (b.x1 - b.x0) > 12 && (b.z1 - b.z0) > 12 && Math.hypot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) > 40);
    for (let n = 0, tries = 0; n < 12 && tries < 120 && roofs.length; tries++) {
      const b = roofs[rng.int(0, roofs.length - 1)], x = rng.range(b.x0 + 3, b.x1 - 3), z = rng.range(b.z0 + 3, b.z1 - 3);
      const gy = C.groundHeight(x, z, b.y1 + 1, 0); if (Math.abs(gy - b.y1) > 0.5 || C.inside(x, gy + 1.05, z, 0.8) || this.sites.some((s) => Math.hypot(s.x - x, s.z - z) < 20)) continue; add(x, gy + 0.6, z, 'roof'); n++;
    }
    // around each region's beacon, on the terrain
    const regions = g.worldRegions || {};
    for (const id of Object.keys(regions)) {
      const R = regions[id]; if (!R.beacon || id === 'city') continue;
      for (let k = 0; k < 4; k++) {
        const a = rng.next() * 6.283, d = rng.range(22, 60), x = R.beacon[0] + Math.cos(a) * d, z = R.beacon[1] + Math.sin(a) * d;
        const gy = C.groundHeight(x, z, 2000, 0); if (gy < -1e8 || C.inside(x, gy + 1.05, z, 0.8)) continue; add(x, gy + 0.6, z, id);
      }
    }
  }
  /** Brings crystals in and out as you move, and grows broken ones back. */
  update(dt) {
    if (this.g.manual && !this.testing) return; // (automated tests of other features run without crystals around, unless a test asks for them)
    this.t -= dt; for (const s of this.sites) if (s.wait > 0) s.wait -= dt; if (this.t > 0) return; this.t = 0.5;
    const g = this.g, head = g.rig.head, mgr = g.enemies;
    for (const s of this.sites) {
      if (s.e && (!s.e.alive || !mgr.byId.has(s.e.id))) s.e = null; // broken, or cleared away with an activity's enemies
      const d = Math.hypot(head.x - s.x, head.y - s.y, head.z - s.z);
      if (!s.e && s.wait <= 0 && d < NEAR) { const e = mgr.spawn('crystal', _v.set(s.x, s.y, s.z).clone(), 1); if (e) { e.site = s; s.e = e; g.fx.burst(_v, 0xb46bff, 10, 2.5, 0.06, 0.5); } }
      else if (s.e && d > FAR) { mgr.remove(s.e); s.e = null; }
    }
  }
  /** A crystal broke: its chips burst out and fly to you (and a little XP for the hero you are). */
  broken(e) {
    const g = this.g, C = T.enemy.crystal, s = e.site; if (s) { s.e = null; s.wait = C.respawn; }
    const chips = C.chips; Save.data.credits += chips; Save.bump('crystals'); this.broke++;
    g.chips.burst(_v.copy(e.pos).setY(e.pos.y + 0.6), chips, { max: 10, spread: 1.3 });
    g.reward(C.xp, 0, null); g.fx.number(_v.copy(e.pos).setY(e.pos.y + 1.6), `+${chips} CHIPS`, 0xffd24a, 0.34);
  }
  /** The nearest crystal you can see (for tests and hints). */
  nearest(p) { let best = null, bd = 1e9; for (const s of this.sites) if (s.e && s.e.alive) { const d = s.e.pos.distanceTo(p); if (d < bd) { bd = d; best = s.e; } } return best; }
}
