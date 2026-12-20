// The open world around the city: one continuous map with nine regions you can walk, swing or fly between. No loading, no level select.
//   city (middle) | W: The Shattered District (destroyed city) | S: Greenveil Forest | E: Mount Cinder (volcano) | N: Frostfang Peaks (ice)
//   NE: Helix Research Campus (laboratory) | SE: Crash Site Zeta (alien) | SW: The Undervault (underground facility, down a ramp)
//   NW: The Old Stones, whose portal leads to The Veil (a supernatural dimension of floating islands, far away in the same world)
// Roads leave the city's streets for every region; the north road goes through a tunnel. Each region has its own fog, music, enemies and
// a beacon (find it to unlock fast travel there). Everything is built from the same seed on every machine.
import * as THREE from 'three';
import { Terrain, WORLD, ROADS, CAVERN, fbm, noise } from './terrain.js';
import { mergeParts, BOX, CYL, ICO } from './props.js';
import { shared, LIGHTS } from './city.js';
import { Rng } from '../core/util.js';
import { Save } from '../core/save.js';
import { ARENA } from './props.js';
import { CITY_ONLY } from '../config/tuning.js';
import { clamp } from '../core/util.js';

export const REGIONS = {
  city: { name: 'Skyline City', sub: 'Sunny streets, rooftops and your headquarters', fog: 0xb4cde8, dens: 0.0017, day: 1, mood: 'city', foes: ['thug', 'drone', 'grub', 'grub', 'thug', 'drone', 'grub', 'hexer', 'ram'], tint: null },
  ruins: { name: 'The Shattered District', sub: 'What is left after the last battle', fog: 0xb0a292, dens: 0.0028, day: 0.7, mood: 'ruins', foes: ['brute', 'thug', 'ram'], tint: 0xc0a890, beacon: [-1000, 30] },
  forest: { name: 'Greenveil Forest', sub: 'Endless trees to climb', fog: 0x9cc3a4, dens: 0.0024, day: 0.95, mood: 'forest', foes: ['drone', 'thug'], tint: 0x9ad890, beacon: [-14, 1060] },
  volcano: { name: 'Mount Cinder', sub: 'Lava, ash and the old Foundry', fog: 0x8a5c4a, dens: 0.0026, day: 0.45, mood: 'volcano', foes: ['brute', 'drone'], tint: 0xff9a66, beacon: [800, 46] },
  ice: { name: 'Frostfang Peaks', sub: 'Frozen mountains above the clouds', fog: 0xcfe0f2, dens: 0.0021, day: 1, mood: 'ice', foes: ['drone', 'thug'], tint: 0xb4dcff, beacon: [-26, -1060] },
  lab: { name: 'Helix Research Campus', sub: 'A laboratory that never sleeps', fog: 0xa4d0dc, dens: 0.002, day: 0.9, mood: 'lab', foes: ['drone'], tint: 0x9af4ff, beacon: [726, -690] },
  alien: { name: 'Crash Site Zeta', sub: 'Something fell from the sky. Gravity is weaker here', fog: 0x5e4680, dens: 0.0027, day: 0.35, mood: 'alien', foes: ['drone', 'brute'], tint: 0xd09cff, grav: 0.5, beacon: [640, 760] },
  under: { name: 'The Undervault', sub: 'A sealed facility beneath the hills', fog: 0x0e1218, dens: 0.011, day: 0, mood: 'under', foes: ['thug', 'brute', 'hexer'], tint: 0xa0a0c0, beacon: [-640, 548] },
  portal: { name: 'The Old Stones', sub: 'A ring of stones around a strange light', fog: 0x8c86a8, dens: 0.0028, day: 0.6, mood: 'ruins', foes: ['thug', 'drone'], tint: 0xc0b0ff, beacon: [-708, -720] },
  dimension: { name: 'The Veil', sub: 'A dimension of floating islands. Fall, and it sends you back', fog: 0x3a1048, dens: 0.0042, day: 0.15, mood: 'dimension', foes: ['thug'], tint: 0xe080ff, beacon: [6000, 0] },
};
if (CITY_ONLY) for (const k of Object.keys(REGIONS)) if (k !== 'city') delete REGIONS[k]; // (0.17: the map is just the city)
/** Where the city ends when the map is just the city: you cannot go past this (metres from the middle, east-west and north-south). */
export const CITY_LIMIT = 348;
export const DIM = { x: 6000, y: 300, z: 0 };                       // The Veil, reached only through the portal
export const PORTAL = { x: -760, z: -760 };                          // the portal at The Old Stones
const _v = new THREE.Vector3(), _c = new THREE.Color(), _f = new THREE.Color(), _storm = new THREE.Color(0x2a2e3a);
// the lights at night and by day (the world blends between them by region)
const SKY_N = new THREE.Color(0x8d86c8), SKY_D = new THREE.Color(0xe2ecfb), GND_N = new THREE.Color(0x2a2438), GND_D = new THREE.Color(0x8a7d6c), SUN_N = new THREE.Color(0xffc89a), SUN_D = new THREE.Color(0xfff1dc);
const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

function canvasTex(w, h, draw, repeat = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

export class World {
  constructor(g) {
    this.g = g; this.t = 0; this.region = 'city'; this.group = new THREE.Group(); this.group.name = 'world'; g.scene.add(this.group); this.chunks = new Map(); this.anim = []; this.beacons = [];
    this.terrain = new Terrain(); g.collision.terrain = this.terrain;
    this.group.add(this.terrain.build((x, z, y, slope, out) => this.colorAt(x, z, y, slope, out)));
    this.parts = []; this.rng = new Rng(5150);
    if (!CITY_ONLY) { this.buildRoads(); this.buildForest(); this.buildIce(); this.buildVolcano(); this.buildAlien(); this.buildRuins(); this.buildLab(); this.buildUnder(); this.buildPortal(); this.buildDimension(); }
    this.buildBeacons(); if (CITY_ONLY) this.buildLimits();
    if (this.parts.length) { const m = new THREE.Mesh(mergeParts(this.parts), new THREE.MeshLambertMaterial({ vertexColors: true })); m.name = 'regionProps'; this.group.add(m); } this.parts = null;
    this.fogCol = new THREE.Color(REGIONS.city.fog); this.fogDens = REGIONS.city.dens; this.day = 1;
  }
  /** A box you can see (vertex coloured, merged) and, unless solid = false, touch. */
  box(c, x0, y0, z0, x1, y1, z1, solid = true, meta = null) { this.parts.push({ g: BOX, c, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, sx: x1 - x0, sy: y1 - y0, sz: z1 - z0 }); if (solid) this.g.collision.add(x0, y0, z0, x1, y1, z1, meta || { kind: 'world' }); }
  h(x, z) { return this.terrain.h(x, z); }
  /** The region a point is in. */
  regionAt(x, y, z) {
    if (CITY_ONLY) return 'city';
    if (x > 4000) return 'dimension'; const C = CAVERN; if (x > C.x0 && x < C.x1 && z > C.z0 && z < C.z1 && y < 0) return 'under';
    if (Math.max(Math.abs(x), Math.abs(z)) < 380) return 'city';
    if (y > ARENA.y - 60 && Math.abs(x - ARENA.x) < ARENA.half + 60 && Math.abs(z - ARENA.z) < ARENA.half + 60) return 'city'; // (the Battle Hub island floats above the forest's edge but belongs to the city)
    const w = this.terrain.weights(x, z); let best = 'city', bw = 0; for (const k in w) if (w[k] > bw) { bw = w[k]; best = k; } return best;
  }
  /** Each ground vertex's colour from the regions it belongs to, its height and its steepness. */
  colorAt(x, z, y, slope, out) {
    const r = Math.max(Math.abs(x), Math.abs(z)), city = 1 - Math.min(1, Math.max(0, (r - WORLD.city) / 140)), w = this.terrain.weights(x, z), n = noise(x * 0.05, z * 0.05) * 0.5 + fbm(x * 0.013, z * 0.013, 2) * 0.5;
    let cr = 0, cg = 0, cb = 0; const add = (h3, k) => { cr += h3[0] * k; cg += h3[1] * k; cb += h3[2] * k; };
    for (const id in w) {
      const k = w[id]; let c;
      if (id === 'ice') c = y > 85 - slope * 60 + n * 20 && slope < 0.55 ? [0.9, 0.94, 1] : slope > 0.45 ? [0.42, 0.46, 0.55] : [0.62, 0.7, 0.8];
      else if (id === 'volcano') c = slope > 0.5 ? [0.2, 0.15, 0.16] : n > 0.15 ? [0.38, 0.16, 0.1] : [0.17, 0.13, 0.14];
      else if (id === 'forest') c = slope > 0.5 ? [0.33, 0.3, 0.24] : n > 0.1 ? [0.2, 0.42, 0.2] : [0.15, 0.34, 0.18];
      else if (id === 'alien') c = n > 0.12 ? [0.16, 0.5, 0.5] : slope > 0.45 ? [0.28, 0.16, 0.4] : [0.38, 0.2, 0.52];
      else if (id === 'ruins') c = n > 0.2 ? [0.25, 0.22, 0.2] : [0.38, 0.35, 0.32];
      else if (id === 'lab') c = n > 0.18 ? [0.28, 0.48, 0.46] : [0.22, 0.4, 0.4];
      else if (id === 'under') c = slope > 0.5 ? [0.32, 0.28, 0.22] : n > 0.1 ? [0.28, 0.38, 0.2] : [0.24, 0.32, 0.18];
      else c = slope > 0.45 ? [0.3, 0.3, 0.34] : n > 0.1 ? [0.22, 0.27, 0.22] : [0.26, 0.26, 0.3];
      add(c, k);
    }
    if (y > 150 && slope < 0.6) { const s = Math.min(1, (y - 150) / 60); cr += (0.92 - cr) * s; cg += (0.95 - cg) * s; cb += (1 - cb) * s; } // snow caps on the rim mountains
    if (y < -2) { cr *= 0.6; cg *= 0.6; cb *= 0.6; }
    const k = city; cr += (0.16 - cr) * k; cg += (0.17 - cg) * k; cb += (0.21 - cb) * k;
    out.setRGB(cr, cg, cb, THREE.SRGBColorSpace);
  }
  /** Objects in a 256 m chunk are grouped so far-away chunks can be hidden (fog hides them anyway). */
  chunk(x, z) { const k = Math.floor(x / 256) + ',' + Math.floor(z / 256); let c = this.chunks.get(k); if (!c) { c = new THREE.Group(); c.userData.cx = (Math.floor(x / 256) + 0.5) * 256; c.userData.cz = (Math.floor(z / 256) + 0.5) * 256; this.group.add(c); this.chunks.set(k, c); } return c; }

  // ------------------------------------------------------------------------------------------------ roads (and the north tunnel)
  buildRoads() {
    const pos = [], uv = [], idx = []; let L0 = 0;
    for (const R of ROADS) {
      const p = R.pts; for (let i = 0; i < p.length - 1; i++) {
        const [ax, az] = p[i], [bx, bz] = p[i + 1], len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len, steps = Math.ceil(len / 6);
        for (let s = 0; s <= steps; s++) {
          const t = s / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t; const base = pos.length / 3;
          for (const side of [-1, 1]) { const vx = x + nx * 6 * side, vz = z + nz * 6 * side; pos.push(vx, this.h(vx, vz) + 0.12, vz); uv.push(side < 0 ? 0 : 1, (L0 + len * t) / 12); }
          if (s > 0) idx.push(base - 2, base - 1, base, base - 1, base + 1, base);
        }
        L0 += len;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tex = canvasTex(64, 256, (x, w, h) => { x.fillStyle = '#2a2b33'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a4b55'; x.fillRect(0, 0, 3, h); x.fillRect(w - 3, 0, 3, h); x.fillStyle = '#e8c84a'; x.fillRect(w / 2 - 2, 0, 4, h * 0.55); }, true);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2 })); m.name = 'roads'; this.group.add(m);
    // the tunnel through the ice ridge on the north road
    const [a, b] = [ROADS[0].pts[2], ROADS[0].pts[3]];
    for (let t = 0.05; t < 0.95; t += 0.06) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = this.h(x, z);
      this.box(0x4a4e5a, x - 9, y - 1, z - 4.6, x - 7, y + 10, z + 4.6); this.box(0x4a4e5a, x + 7, y - 1, z - 4.6, x + 9, y + 10, z + 4.6);
      this.box(0x3a3d48, x - 9, y + 10, z - 4.6, x + 9, y + 12, z + 4.6); this.box(0xffe08a, x - 0.6, y + 9.9, z - 0.4, x + 0.6, y + 9.96, z + 0.4, false); // roof lights
    }
  }

  // ------------------------------------------------------------------------------------------------ forest
  buildForest() {
    const rng = new Rng(77), per = new Map(), trunkC = new THREE.Color(0x5a3d26), leaf = [0x2f6b34, 0x3a7d3a, 0x285c30, 0x4a8a3c];
    for (let z = -1460; z <= 1460; z += 17) for (let x = -1460; x <= 1460; x += 17) {
      const px = x + rng.range(-7, 7), pz = z + rng.range(-7, 7), r = Math.max(Math.abs(px), Math.abs(pz)); if (r < 470) continue;
      const w = this.terrain.weights(px, pz), f = (w.forest || 0) + (w.under || 0) * 0.35 + (w.portal || 0) * 0.15; if (rng.next() > f * 1.05) continue;
      if (this.nearRoad(px, pz, 15) || Math.hypot(px - CAVERN.ramp[0][0], pz - CAVERN.ramp[0][1]) < 40) continue; const y = this.h(px, pz); if (y < -1) continue;
      const k = Math.floor(px / 256) + ',' + Math.floor(pz / 256); if (!per.has(k)) per.set(k, []); per.get(k).push([px, y, pz, rng.range(0.8, 1.35), rng.pick(leaf), rng.next() * 6.28]);
    }
    const trunk = new THREE.CylinderGeometry(0.28, 0.42, 1, 6).translate(0, 0.5, 0), cone = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
    const tm = new THREE.MeshLambertMaterial({ color: 0xffffff }), lm = new THREE.MeshLambertMaterial({ color: 0xffffff }); const o = new THREE.Object3D();
    let n = 0;
    for (const [k, list] of per) {
      const [cx, cz] = k.split(',').map((v) => (Number(v) + 0.5) * 256), grp = this.chunk(cx, cz);
      const T = new THREE.InstancedMesh(trunk, tm, list.length), Lf = new THREE.InstancedMesh(cone, lm, list.length * 2);
      list.forEach(([x, y, z, s, lc, rot], i) => {
        const H = 9 * s; o.position.set(x, y - 0.3, z); o.rotation.set(0, rot, 0); o.scale.set(s, H * 0.5, s); o.updateMatrix(); T.setMatrixAt(i, o.matrix); T.setColorAt(i, trunkC);
        for (let j = 0; j < 2; j++) { o.position.set(x, y + H * (0.3 + j * 0.3), z); o.scale.set(3.6 * s * (1 - j * 0.3), H * (0.55 - j * 0.12), 3.6 * s * (1 - j * 0.3)); o.updateMatrix(); Lf.setMatrixAt(i * 2 + j, o.matrix); Lf.setColorAt(i * 2 + j, _c.setHex(lc).multiplyScalar(1 - j * 0.12)); }
        this.g.collision.add(x - 0.4 * s, y - 1, z - 0.4 * s, x + 0.4 * s, y + H * 0.45, z + 0.4 * s, { kind: 'tree' }); // climb the trunk
        if (i % 2 === 0) this.g.collision.add(x - 1.9 * s, y + H * 0.32, z - 1.9 * s, x + 1.9 * s, y + H * 0.5, z + 1.9 * s, { kind: 'tree' }); // and stand in the lower branches
        n++;
      });
      T.instanceColor.needsUpdate = true; Lf.instanceColor.needsUpdate = true; grp.add(T, Lf);
    }
    this.treeCount = n;
  }
  nearRoad(x, z, d) { for (const R of ROADS) { const p = R.pts; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; let t = ((x - ax) * dx + (z - az) * dz) / L; t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < d) return true; } } return false; }

  // ------------------------------------------------------------------------------------------------ ice
  buildIce() {
    const rng = new Rng(31), spikes = []; const geo = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0);
    for (let k = 0; k < 260; k++) { const a = -Math.PI / 2 + rng.range(-0.5, 0.5), r = rng.range(480, 1400), x = Math.cos(a) * r, z = Math.sin(a) * r; if (this.nearRoad(x, z, 12)) continue; const n = rng.int(2, 5); for (let j = 0; j < n; j++) spikes.push([x + rng.range(-4, 4), z + rng.range(-4, 4), rng.range(1.5, 6), rng.range(0.4, 1.2)]); }
    this.instanced(geo, new THREE.MeshLambertMaterial({ color: 0xbfe8ff, emissive: 0x1a4a66 }), spikes, ([x, z, hh, w], o) => { o.position.set(x, this.h(x, z) - 0.3, z); o.scale.set(w, hh, w); o.rotation.set(rng.range(-0.25, 0.25), 0, rng.range(-0.25, 0.25)); });
  }
  /** Spread instances over their chunks (so far ones can be hidden). fn(item, object3D) places one. */
  instanced(geo, mat, items, fn) {
    const per = new Map(); for (const it of items) { const k = Math.floor(it[0] / 256) + ',' + Math.floor(it[1] / 256); if (!per.has(k)) per.set(k, []); per.get(k).push(it); }
    const o = new THREE.Object3D(); for (const [k, list] of per) { const [cx, cz] = k.split(',').map((v) => (Number(v) + 0.5) * 256); const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { o.rotation.set(0, 0, 0); fn(it, o); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); this.chunk(cx, cz).add(m); }
  }

  // ------------------------------------------------------------------------------------------------ volcano
  buildVolcano() {
    const lavaTex = canvasTex(128, 128, (x, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = noise(i * 0.09, j * 0.09) + 0.5 * noise(i * 0.23, j * 0.23); const t = Math.max(0, Math.min(1, n * 0.8 + 0.5)); x.fillStyle = `rgb(${255},${Math.round(60 + 170 * t)},${Math.round(20 * t)})`; if (n < -0.25) x.fillStyle = '#5a1a0c'; x.fillRect(i, j, 1, 1); } }, true);
    lavaTex.repeat.set(6, 6); const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex, color: 0xffffff }); this.lavaTex = lavaTex; this.lava = [];
    const crater = this.h(1060, 10); const pools = [[1060, 10, 64, crater + 6], [860, -120, 22], [930, 220, 18], [1180, 260, 26], [1220, -230, 20], [980, -300, 16]];
    for (const [x, z, r, yy] of pools) { const y = yy !== undefined ? yy : this.h(x, z) + 0.4; const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), lavaMat); m.position.set(x, y, z); this.chunk(x, z).add(m); this.lava.push({ x, z, r, y }); }
    // the Foundry: a walled compound on the volcano's flank where the Titan sleeps (the hidden boss)
    const F = this.foundry = { x: 860, z: 120, half: 34 }; const fy = this.h(F.x, F.z); F.y = fy;
    const wall = (x0, z0, x1, z1) => this.box(0x4a3a34, x0, fy - 6, z0, x1, fy + 14, z1);
    wall(F.x - F.half, F.z - F.half, F.x + F.half, F.z - F.half + 2); wall(F.x - F.half, F.z + F.half - 2, F.x + F.half, F.z + F.half);
    wall(F.x + F.half - 2, F.z - F.half, F.x + F.half, F.z + F.half); wall(F.x - F.half, F.z - F.half, F.x - F.half + 2, F.z - 8); wall(F.x - F.half, F.z + 8, F.x - F.half + 2, F.z + F.half);
    this.box(0x2a2224, F.x - F.half + 2, fy - 4, F.z - F.half + 2, F.x + F.half - 2, fy + 0.2, F.z + F.half - 2); // the arena floor
    for (const [dx, dz] of [[-20, -20], [20, -20], [20, 20], [-20, 20]]) { this.box(0x5a4a40, F.x + dx - 2, fy, F.z + dz - 2, F.x + dx + 2, fy + 22, F.z + dz + 2); this.box(0xff7a2a, F.x + dx - 2.1, fy + 22, F.z + dz - 2.1, F.x + dx + 2.1, fy + 22.6, F.z + dz + 2.1, false); }
    this.box(0xffb03a, F.x - F.half - 0.2, fy + 9, F.z - 8, F.x - F.half + 2.2, fy + 10, F.z + 8, false); // glowing lintel over the gate
  }

  // ------------------------------------------------------------------------------------------------ alien crash site
  buildAlien() {
    const rng = new Rng(404), crystals = [];
    for (let k = 0; k < 120; k++) { const a = Math.PI / 4 + rng.range(-0.4, 0.4), r = rng.range(470, 1350), x = Math.cos(a) * r, z = Math.sin(a) * r; if (this.nearRoad(x, z, 10)) continue; const n = rng.int(3, 7); for (let j = 0; j < n; j++) crystals.push([x + rng.range(-6, 6), z + rng.range(-6, 6), rng.range(2, 11), rng.range(0.6, 1.6), rng.range(-0.4, 0.4), rng.range(-0.4, 0.4), rng.next() < 0.5]); }
    const geo = new THREE.OctahedronGeometry(1, 0).scale(0.5, 1, 0.5).translate(0, 0.8, 0);
    this.instanced(geo, new THREE.MeshLambertMaterial({ color: 0x6ff0e8, emissive: 0x187a78 }), crystals.filter((c) => c[6]), ([x, z, hh, w, rx, rz], o) => { o.position.set(x, this.h(x, z) - 0.5, z); o.scale.set(w, hh, w); o.rotation.set(rx, 0, rz); });
    this.instanced(geo, new THREE.MeshLambertMaterial({ color: 0xd08cff, emissive: 0x5a1a8a }), crystals.filter((c) => !c[6]), ([x, z, hh, w, rx, rz], o) => { o.position.set(x, this.h(x, z) - 0.5, z); o.scale.set(w, hh, w); o.rotation.set(rx, 0, rz); });
    for (const c of crystals) if (c[2] > 6) { const y = this.h(c[0], c[1]); this.g.collision.add(c[0] - c[3] * 0.35, y - 1, c[1] - c[3] * 0.35, c[0] + c[3] * 0.35, y + c[2] * 1.2, c[1] + c[3] * 0.35, { kind: 'crystal' }); }
    // the crashed ship: a big tilted saucer half buried in the ground
    const S = this.ship = { x: 760, z: 700 }; const y = this.h(S.x, S.z); const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.sin(t * Math.PI) * 26 + 2, (t - 0.5) * 9)); }
    const hull = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshLambertMaterial({ color: 0x9aa0b8, emissive: 0x101420 })); hull.position.set(S.x, y + 3, S.z); hull.rotation.set(0.35, 0, 0.2); this.chunk(S.x, S.z).add(hull);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7ffcff, emissive: 0x2a8a90, transparent: true, opacity: 0.7 })); dome.position.set(0, 4, 0); hull.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(24, 0.6, 6, 40), new THREE.MeshBasicMaterial({ color: 0x7affd8 })); ring.rotation.x = Math.PI / 2; hull.add(ring); this.anim.push((t) => { ring.material.color.setHSL(0.45 + Math.sin(t) * 0.05, 1, 0.55 + 0.15 * Math.sin(t * 3)); });
    this.box(0x8a90a8, S.x - 20, y - 2, S.z - 16, S.x + 20, y + 5, S.z + 16, true); this.box(0x8a90a8, S.x - 10, y + 5, S.z - 9, S.x + 10, y + 10, S.z + 9, true); // something to climb on
  }

  // ------------------------------------------------------------------------------------------------ the destroyed district
  buildRuins() {
    const rng = new Rng(1999), conc = [0x6a6560, 0x5a5652, 0x7a7068, 0x4e4a48]; this.fires = [];
    for (let bx = -432; bx >= -1296; bx -= 72) for (let bz = -288; bz <= 288; bz += 72) {
      const n = rng.int(1, 3);
      for (let k = 0; k < n; k++) {
        const w = rng.range(10, 22), d = rng.range(10, 22), x = bx + rng.range(-24 + w / 2, 24 - w / 2), z = bz + rng.range(-24 + d / 2, 24 - d / 2); if (Math.abs(z - 36) < 14 + d / 2) continue; // keep the main road open
        const y = this.h(x, z), H = rng.range(6, 48) * (rng.next() < 0.25 ? 0.3 : 1), c = rng.pick(conc);
        this.box(c, x - w / 2, y - 2, z - d / 2, x + w / 2, y + H, z + d / 2);
        if (H > 10) { // a broken top: a smaller jagged chunk and a dark burn band
          const w2 = w * rng.range(0.4, 0.8), d2 = d * rng.range(0.4, 0.8), ox = rng.range(-1, 1) * (w - w2) / 2, oz = rng.range(-1, 1) * (d - d2) / 2;
          this.box(c, x + ox - w2 / 2, y + H, z + oz - d2 / 2, x + ox + w2 / 2, y + H + rng.range(2, 9), z + oz + d2 / 2);
          this.box(0x2a2624, x - w / 2 - 0.05, y + H * rng.range(0.4, 0.8), z - d / 2 - 0.05, x + w / 2 + 0.05, y + H * 0.85, z + d / 2 + 0.05, false);
        }
        if (rng.next() < 0.3) this.fires.push([x + rng.range(-w, w) * 0.5, y + 0.5, z + d / 2 + 1.5]);
      }
      for (let r = 0; r < 6; r++) { const x = bx + rng.range(-30, 30), z = bz + rng.range(-30, 30), s = rng.range(0.8, 3.2), y = this.h(x, z); if (Math.abs(z - 36) < 8) continue; this.box(rng.pick(conc), x - s, y - 0.5, z - s * 0.7, x + s, y + s * 0.8, z + s * 0.7, s > 1.6); } // rubble
    }
  }

  // ------------------------------------------------------------------------------------------------ laboratory
  buildLab() {
    const L = this.lab = { x: 760, z: -760 }, y = this.h(L.x, L.z); L.y = y;
    const W = 0xe8eef2, G = 0x2a3a48, glow = (x0, y0, z0, x1, y1, z1) => this.box(0x4af0ff, x0, y0, z0, x1, y1, z1, false);
    this.box(W, L.x - 14, y - 2, L.z - 14, L.x + 14, y + 58, L.z + 14); glow(L.x - 14.1, y + 8, L.z - 14.1, L.x + 14.1, y + 8.8, L.z + 14.1); glow(L.x - 14.1, y + 30, L.z - 14.1, L.x + 14.1, y + 30.8, L.z + 14.1); glow(L.x - 14.1, y + 52, L.z - 14.1, L.x + 14.1, y + 52.8, L.z + 14.1);
    this.box(G, L.x - 6, y + 58, L.z - 6, L.x + 6, y + 64, L.z + 6); this.box(0xd0d8e0, L.x - 0.8, y + 64, L.z - 0.8, L.x + 0.8, y + 96, L.z + 0.8); // the spire
    for (const [dx, dz, r] of [[-56, 10, 18], [44, 40, 14], [10, -58, 16]]) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xdfe8ef, emissive: 0x18303a })); dome.position.set(L.x + dx, this.h(L.x + dx, L.z + dz) - 0.5, L.z + dz); this.chunk(L.x, L.z).add(dome);
      const yy = dome.position.y; for (let k = 0; k < 4; k++) { const hh = r * Math.sqrt(1 - Math.pow((k + 0.5) / 4.2, 2)) * 0.95, ww = r * (1 - k * 0.22); this.g.collision.add(L.x + dx - ww * 0.7, yy, L.z + dz - ww * 0.7, L.x + dx + ww * 0.7, yy + (k + 1) * r / 4.2, L.z + dz + ww * 0.7, { kind: 'dome' }); } // stepped hitboxes under the curve
      glow(L.x + dx - r * 0.6, yy + 0.2, L.z + dz + r - 0.3, L.x + dx + r * 0.6, yy + 0.7, L.z + dz + r + 0.2);
    }
    this.box(G, L.x + 22, y - 1, L.z - 40, L.x + 58, y + 1.2, L.z - 4); glow(L.x + 30, y + 1.2, L.z - 30, L.x + 50, y + 1.3, L.z - 29.4); // a landing pad
  }

  // ------------------------------------------------------------------------------------------------ the Undervault (underground facility)
  buildUnder() {
    const C = CAVERN, f = C.floor + 2, S = 0x3e4250, D = 0x23262e, glow = 0xffb84a;
    this.box(D, C.x0, C.floor - 4, C.z0, C.x1, f, C.z1);                                   // floor (top at the ramp's end)
    this.box(S, C.x0, C.roof, C.z0, C.x1, 0.5, C.z1);                                       // roof: the hills sit on top of it
    this.box(S, C.x0 - 2, C.floor - 4, C.z0, C.x0, 0.5, C.z1); this.box(S, C.x1, C.floor - 4, C.z0, C.x1 + 2, 0.5, C.z1);
    this.box(S, C.x0, C.floor - 4, C.z1, C.x1, 0.5, C.z1 + 2);
    this.box(S, C.x0, C.floor - 4, C.z0 - 2, -694, 0.5, C.z0); this.box(S, -656, C.floor - 4, C.z0 - 2, C.x1, 0.5, C.z0); // front wall with the doorway the ramp comes through
    // halls and corridors: walls with a lit strip along the top
    const wall = (x0, z0, x1, z1) => { this.box(S, x0, f, z0, x1, C.roof, z1); this.box(glow, x0 - 0.05, f + 6, z0 - 0.05, x1 + 0.05, f + 6.4, z1 + 0.05, false); };
    wall(-860, 740, -720, 742); wall(-690, 740, -600, 742); wall(-760, 742, -758, 840); wall(-700, 800, -600, 802); wall(-820, 820, -760, 822);
    // the reactor in the big hall
    const core = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 22, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x5affc8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); core.position.set(-800, f + 11, 700); this.chunk(-800, 700).add(core);
    this.box(0x4a4e5a, -806, f, 694, -794, f + 2, 706); this.anim.push((t) => { core.material.opacity = 0.45 + 0.15 * Math.sin(t * 2.4); core.rotation.y = t * 0.4; });
    // the cave mouth at the top of the ramp
    const [mx, mz] = C.ramp[0], my = this.h(mx, mz);
    this.box(0x5a4e42, mx - 10, my - 2, mz - 2, mx - 7, my + 9, mz + 2); this.box(0x5a4e42, mx + 7, my - 2, mz - 2, mx + 10, my + 9, mz + 2); this.box(0x5a4e42, mx - 10, my + 9, mz - 2, mx + 10, my + 12, mz + 2);
    this.box(0xffc23a, mx - 7, my + 8.6, mz + 2, mx + 7, my + 9, mz + 2.1, false);
  }

  // ------------------------------------------------------------------------------------------------ the portal and The Veil
  buildPortal() {
    const P = PORTAL, y = this.h(P.x, P.z); this.portal = { x: P.x, y: y + 4.6, z: P.z, r: 3.2, to: DIM };
    this.box(0x5a5a66, P.x - 9, y - 2, P.z - 9, P.x + 9, y + 0.6, P.z + 9);                 // the platform
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, x = P.x + Math.cos(a) * 16, z = P.z + Math.sin(a) * 16, yy = this.h(x, z); this.box(0x6a6a74, x - 1.4, yy - 1, z - 1, x + 1.4, yy + 7 + (k % 3) * 2, z + 1); }
    this.buildPortalMesh(this.portal, 0xb06cff);
  }
  buildPortalMesh(pt, col) {
    const tex = canvasTex(256, 256, (x, w) => { const gr = x.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#d7a8ff'); gr.addColorStop(1, 'rgba(90,20,160,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 5; for (let k = 0; k < 6; k++) { x.beginPath(); for (let a = 0; a < 7; a += 0.1) { const r = a * 18; x.lineTo(w / 2 + Math.cos(a + k) * r, w / 2 + Math.sin(a + k) * r); } x.stroke(); } });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(pt.r, 32), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(pt.r + 0.3, 0.35, 8, 40), new THREE.MeshBasicMaterial({ color: col })); disc.position.set(pt.x, pt.y, pt.z); ring.position.copy(disc.position);
    this.group.add(disc, ring); this.anim.push((t) => { disc.rotation.z = t * 1.5; ring.material.color.setHSL(0.78, 0.9, 0.6 + 0.12 * Math.sin(t * 2)); });
    pt.disc = disc;
  }
  buildDimension() {
    const D = DIM, rng = new Rng(666), rock = (x, y, z, s, c = 0x3a2a4a) => { this.parts.push({ g: ICO, c, x, y: y - s * 0.55, z, sx: s * 1.3, sy: s, sz: s * 1.3, ry: rng.next() * 6 }); };
    const isl = [[0, 0, 26], [44, 8, 12], [70, 18, 10], [30, 26, 9], [-40, 6, 14], [-30, 20, 8], [0, 34, 11], [-62, 12, 9]];
    for (const [dx, dy, r] of isl) { const x = D.x + dx, y = D.y + dy, z = D.z + (dx % 3) * 9; rock(x, y, z, r); this.box(0x4a3a5a, x - r * 0.8, y - 3, z - r * 0.8, x + r * 0.8, y, z + r * 0.8); for (let k = 0; k < 3; k++) { const a = rng.next() * 6.28, rr = rng.range(0.2, 0.6) * r; this.spectralTree(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, rng.range(0.7, 1.3)); } }
    for (let k = 0; k < 40; k++) { const t = k / 40, x = D.x - 70 + 140 * t, y = D.y + 2 + 30 * Math.sin(t * 9) * 0.5 + 10, z = D.z + 40 * Math.sin(t * 5); this.box(0x6a4a8a, x - 1.2, y - 0.4, z - 1.2, x + 1.2, y + 0.2, z + 1.2); } // stepping stones
    this.dimPortal = { x: D.x, y: D.y + 4.6, z: D.z - 18, r: 3.2, to: null }; this.buildPortalMesh(this.dimPortal, 0x6cffb0);
    // drifting glowing motes
    const g = new THREE.BufferGeometry(), pos = []; for (let k = 0; k < 600; k++) pos.push(D.x + rng.range(-160, 160), D.y + rng.range(-60, 90), D.z + rng.range(-160, 160)); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const motes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xff9cff, size: 0.6, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); this.group.add(motes); this.anim.push((t) => { motes.rotation.y = t * 0.02; });
  }
  spectralTree(x, y, z, s) { this.parts.push({ g: CYL, c: 0x1a1022, x, y: y + 3 * s, z, sx: 0.3 * s, sy: 6 * s, sz: 0.3 * s }); this.parts.push({ g: ICO, c: 0x9a3ad8, x, y: y + 6.8 * s, z, sx: 2.6 * s, sy: 2 * s, sz: 2.6 * s, ry: x }); }

  // ------------------------------------------------------------------------------------------------ beacons (fast travel)
  buildBeacons() {
    const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0);
    for (const id in REGIONS) {
      const R = REGIONS[id]; if (!R.beacon) continue; let [x, z] = R.beacon, y = id === 'dimension' ? DIM.y : this.h(x, z); if (id === 'dimension') z = DIM.z + 12; if (id === 'under') { x = -640; z = 548; }
      const col = new THREE.Color().setHSL((Object.keys(REGIONS).indexOf(id) * 0.13) % 1, 0.85, 0.6);
      this.box(0x2a3050, x - 3, y - 1.5, z - 3, x + 3, y + 0.5, z + 3); this.box(col.getHex(), x - 3.05, y + 0.5, z - 3.05, x + 3.05, y + 0.6, z + 3.05, false);
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); beam.position.set(x, y + 0.6, z); beam.scale.set(1.1, id === 'under' ? 60 : 320, 1.1); this.group.add(beam);
      this.beacons.push({ id, name: R.name, x, y: y + 0.6, z, beam });
    }
    this.beacons.unshift({ id: 'hq', name: 'Vanguard Tower (HQ)', x: 0, y: 130, z: 5.5, beam: null });
  }
  /** City only: water all round the city, and a wall of light at its edge that shows as you come near it. */
  buildLimits() {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ color: 0x2f7fb0 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.9; sea.name = 'sea'; this.group.add(sea);
    let tex = null; if (typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, 61, 61); c.globalAlpha = 0.25; c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 64); tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2 * CITY_LIMIT / 8, 300 / 8); }
    this.limitMat = new THREE.MeshBasicMaterial({ color: 0x7fd6ff, map: tex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }); this.limits = new THREE.Group(); this.limits.name = 'limits'; this.limits.visible = false;
    for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * CITY_LIMIT, 300), this.limitMat); w.position.set(k === 0 ? CITY_LIMIT : k === 1 ? -CITY_LIMIT : 0, 150, k === 2 ? CITY_LIMIT : k === 3 ? -CITY_LIMIT : 0); w.rotation.y = k < 2 ? Math.PI / 2 : 0; this.limits.add(w); } this.group.add(this.limits);
  }
  /** City only: keep the player inside the city (the Battle Hub island above its south edge is allowed). Shows the wall of light within 45 m of the edge. */
  holdInCity() {
    const g = this.g, P = g.player, L = CITY_LIMIT; if (P.c.y > ARENA.y - 60 && Math.abs(P.c.x - ARENA.x) < ARENA.half + 60 && Math.abs(P.c.z - ARENA.z) < ARENA.half + 60) { this.limits.visible = false; return; }
    let hit = false; for (const a of ['x', 'z']) { if (Math.abs(P.c[a]) > L) { const s = Math.sign(P.c[a]); P.c[a] = s * L; if (P.vel[a] * s > 0) P.vel[a] *= -0.25; hit = true; } }
    if (hit && g.time - (this.limitT || -9) > 3) { this.limitT = g.time; this.limitHits = (this.limitHits || 0) + 1; g.hud && g.hud.toast('CITY LIMITS', 0x7fd6ff, 1.4); g.sfx.play('deny', null, 0.3); }
    const near = L - Math.max(Math.abs(P.c.x), Math.abs(P.c.z)), o = clamp((45 - near) / 45, 0, 1) * 0.4; this.limits.visible = o > 0.01; this.limitMat.opacity = o;
  }
  found(id) { return id === 'hq' || !!(Save.data.beacons && Save.data.beacons[id]); }

  // ------------------------------------------------------------------------------------------------ per frame
  update(dt) {
    const g = this.g, P = g.player, head = g.rig.head; this.t += dt;
    for (const f of this.anim) f(this.t);
    if (this.lavaTex) this.lavaTex.offset.set(this.t * 0.01, this.t * 0.016);
    // hide far chunks
    if (((this.t * 10) | 0) !== this._lastVis) { // hide what the fog hides anyway (fewer draw calls on Quest)
      this._lastVis = (this.t * 10) | 0; for (const c of this.chunks.values()) c.visible = Math.hypot(c.userData.cx - head.x, c.userData.cz - head.z) < 540;
      for (const l of this.terrain.group.children) l.visible = Math.hypot(l.position.x - head.x, l.position.z - head.z) < 820;
    }
    if (g.mode !== 'world') return;
    if (CITY_ONLY) this.holdInCity();
    // which region you are in: name on the HUD, fog, music, gravity
    const id = this.regionAt(head.x, head.y, head.z), R = REGIONS[id];
    if (id !== this.region) { const first = this.region === undefined || this.region === null; this.region = id; if (g.comic && !first) g.comic.caption(`MEANWHILE, IN ${R.name.toUpperCase()}...`, R.sub); else g.hud && g.hud.banner && g.hud.banner(R.name, R.sub); Save.data.regions = Save.data.regions || {}; if (!Save.data.regions[id]) { Save.data.regions[id] = true; Save.commit(); } }
    const k = 1 - Math.exp(-1.5 * dt); _c.setHex(R.fog); this.fogCol.lerp(_c, k); this.fogDens += (R.dens - this.fogDens) * k; this.day += ((R.day ?? 1) - this.day) * k;
    this.applySky();
    P.zoneGrav = R.grav || 1;
    // beacons: walk up to one to unlock fast travel there
    for (const b of this.beacons) if (b.beam && !this.found(b.id) && Math.hypot(head.x - b.x, head.z - b.z) < 9 && Math.abs(head.y - b.y) < 12) { Save.data.beacons = Save.data.beacons || {}; Save.data.beacons[b.id] = true; Save.commit(); g.sfx.play('collect', null, 0.6); g.hud && g.hud.toast(`BEACON FOUND: ${b.name.toUpperCase()}  (fast travel from the pause menu)`, 0x7dffa0, 4); }
    // portals
    for (const pt of [this.portal, this.dimPortal]) {
      if (!pt) continue; const d = Math.hypot(head.x - pt.x, head.y - pt.y, head.z - pt.z);
      if (d < pt.r + 0.4 && g.time - (this.portalT || -9) > 2) { this.portalT = g.time; const to = pt.to || { x: PORTAL.x + 8, y: this.h(PORTAL.x + 8, PORTAL.z + 8) + 1, z: PORTAL.z + 8 }; g.sfx.play('transform', null, 0.6); g.fx.burst(head, 0xd08cff, 30, 5, 0.08, 0.7); P.teleport(to.x, to.y + (pt.to ? 0.2 : 0), to.z + (pt.to ? 6 : 0), g.rig.yaw); return; } // (stop here: the checks below would still think you are where you were)
    }
    // The Veil: falling off an island sends you back to the main one
    if (id === 'dimension' && head.y < DIM.y - 80) { P.teleport(DIM.x, DIM.y, DIM.z + 6, g.rig.yaw); g.sfx.play('whoosh', null, 0.6); g.hud && g.hud.toast('The Veil caught you', 0xe080ff, 2); }
    // lava burns and throws you up
    if (this.lava && id === 'volcano') for (const L of this.lava) { const d = Math.hypot(head.x - L.x, head.z - L.z); if (d < L.r && P.floorY < L.y + 0.4 && P.floorY > L.y - 3) { if (P.damage) P.damage(18 * dt * 5, null, { lava: true }); P.vel.y = Math.max(P.vel.y, 7); if (g.time - (this.burnT || 0) > 0.4) { this.burnT = g.time; g.sfx.play('crack', null, 0.5); g.fx.burst(head, 0xff7a2a, 10, 3, 0.06, 0.4); } } }
    // weather: snow on the peaks, embers on the volcano, motes in the forest, fires in the ruins
    const fx = g.fx, rnd = Math.random;
    if (id === 'ice') for (let i = 0; i < 4; i++) fx.sparkAt(head.x + (rnd() - 0.5) * 30, head.y + 8 + rnd() * 6, head.z + (rnd() - 0.5) * 30, 0.3 * (rnd() - 0.5), -2.2, 0.3 * (rnd() - 0.5), 0xf2f6ff, 0.05, 4, 0, 0);
    else if (id === 'volcano') for (let i = 0; i < 2; i++) fx.sparkAt(head.x + (rnd() - 0.5) * 30, head.y - 2 + rnd() * 4, head.z + (rnd() - 0.5) * 30, 0, 1.2 + rnd(), 0, 0xff7a1e, 0.05, 3, -0.3, 0.2);
    else if (id === 'forest' && rnd() < 0.5) fx.sparkAt(head.x + (rnd() - 0.5) * 24, head.y - 0.5 + rnd() * 3, head.z + (rnd() - 0.5) * 24, (rnd() - 0.5) * 0.4, 0.15, (rnd() - 0.5) * 0.4, 0xc0ff73, 0.04, 3, 0, 0.5);
    if (id === 'ruins' && this.fires) for (const f of this.fires) if (Math.abs(f[0] - head.x) < 120 && Math.abs(f[2] - head.z) < 120 && rnd() < 0.5) fx.sparkAt(f[0] + (rnd() - 0.5), f[1], f[2] + (rnd() - 0.5), (rnd() - 0.5) * 0.4, 2 + rnd() * 2, (rnd() - 0.5) * 0.4, rnd() < 0.5 ? 0xff9a2a : 0xffd04a, 0.12, 0.7, -2, 1);
  }
  /** Fog, sky and lights from the region blend, darkened while a thunderstorm passes. */
  applySky() {
    const g = this.g, st = g.spirits && g.spirits.storm ? g.spirits.storm.k : 0, day = this.day * (1 - 0.55 * st); this.skyDay = day;
    _f.copy(this.fogCol).lerp(_storm, 0.65 * st);
    const sc = g.scene.fog; if (sc) { sc.color.copy(_f); sc.density = this.fogDens * (1 + 0.6 * st); }
    shared.uFogColor.value.set(..._f.clone().convertLinearToSRGB().toArray()); shared.uFogDensity.value = this.fogDens * (1 + 0.6 * st); shared.uDay.value = day;
    const L = LIGHTS; if (L.hemi) { L.hemi.color.lerpColors(SKY_N, SKY_D, day); L.hemi.groundColor.lerpColors(GND_N, GND_D, day); L.hemi.intensity = 1.35 + 0.15 * day; }
    if (L.sun) { L.sun.color.lerpColors(SUN_N, SUN_D, day); L.sun.intensity = 1.5 + 0.7 * day; }
  }
  /** Fast travel to a found beacon (or headquarters). */
  travelTo(id) {
    const g = this.g; if (id === 'hq') { g.goHub(); return true; } const b = this.beacons.find((q) => q.id === id); if (!b || !this.found(id)) return false;
    g.player.teleport(b.x + 4, b.y, b.z + 4, g.rig.yaw); g.sfx.play('transform', null, 0.5); g.fx.burst(g.rig.head, 0x7dffa0, 30, 5, 0.08, 0.7); return true;
  }
  musicMood() { const g = this.g; if (g.missions && g.missions.active && g.missions.active.kind === 'boss') return 'boss'; if (this.region === 'city' && g.atHQ()) return 'hq'; return REGIONS[this.region].mood; }
}
