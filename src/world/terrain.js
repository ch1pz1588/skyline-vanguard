// The ground of the open world: one heightfield, 3 km across, with the city flat (y = 0) in the middle and the regions around it.
// Heights come from the region shapes below (mountains, a volcano, hills, mesas...), and roads are carved through them. The same grid is
// used for drawing (chunked meshes with two levels of detail) and for collision (world/collision.js asks h(x,z), n(x,z) and solid()),
// so what you see is exactly what your hands touch. Underground caverns switch the terrain off below their roof.
import * as THREE from 'three';
import { Rng } from '../core/util.js';
import { CITY_ONLY } from '../config/tuning.js';

export const WORLD = { half: 1500, cell: 8, city: 344 };
const N = Math.round((WORLD.half * 2) / WORLD.cell) + 1; // grid points per side

// ---------------------------------------------------------------------------------------------------------------- noise
const rng = new Rng(9137), P = new Uint8Array(512); { const perm = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; } for (let i = 0; i < 512; i++) P[i] = perm[i & 255]; }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y) => { const g = h & 7, u = g < 4 ? x : y, v = g < 4 ? y : x; return ((g & 1) ? -u : u) + ((g & 2) ? -v : v); };
export function noise(x, y) {
  const fx = Math.floor(x), fy = Math.floor(y), X = fx & 255, Y = fy & 255; x -= fx; y -= fy; const u = fade(x), v = fade(y), a = P[X] + Y, b = P[X + 1] + Y;
  const l1 = grad(P[a], x, y) + u * (grad(P[b], x - 1, y) - grad(P[a], x, y)), l2 = grad(P[a + 1], x, y - 1) + u * (grad(P[b + 1], x - 1, y - 1) - grad(P[a + 1], x, y - 1));
  return (l1 + v * (l2 - l1)) * 0.7;
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };
const ridged = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise(x * f, y * f) * 1.4); s += a * n * n; f *= 2.1; a *= 0.5; } return s; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------------------------------------------------------------------------------------------------------------- regions (shape only)
/** The eight regions around the city, by direction (angle from +x towards +z: east 0, south 90°, west 180°, north -90°). */
export const SECTORS = [
  { id: 'volcano', ang: 0, h: (x, z) => { const d = Math.hypot(x - 1060, z - 10); let c = 290 * Math.pow(Math.max(0, 1 - d / 430), 1.55); if (d < 85) c -= Math.pow(1 - d / 85, 2) * 75; return 6 + 9 * fbm(x * 0.011, z * 0.011) + c + 6 * Math.abs(noise(x * 0.05, z * 0.05)); } },
  { id: 'alien', ang: Math.PI / 4, h: (x, z) => { const n = fbm(x * 0.006 + 40, z * 0.006 - 13); let m = 5 + smooth(0.12, 0.2, n) * 38 + smooth(0.36, 0.42, n) * 26; for (const [cx, cz, r] of CRATERS) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.35) m += d < 1 ? -18 * (1 - d * d) : 8 * Math.sin((d - 1) / 0.35 * Math.PI); } return m; } },
  { id: 'forest', ang: Math.PI / 2, h: (x, z) => 10 + 20 * fbm(x * 0.007, z * 0.007) + 6 * fbm(x * 0.03 + 5, z * 0.03) },
  { id: 'under', ang: (3 * Math.PI) / 4, h: (x, z) => 18 + 26 * fbm(x * 0.008 - 7, z * 0.008 + 3) },
  { id: 'ruins', ang: Math.PI, h: (x, z) => { let m = 1.2 * fbm(x * 0.02, z * 0.02); for (const [cx, cz, r] of RUIN_CRATERS) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.3) m += d < 1 ? -6 * (1 - d * d) : 2.5 * Math.sin((d - 1) / 0.3 * Math.PI); } return m; } },
  { id: 'portal', ang: (-3 * Math.PI) / 4, h: (x, z) => 16 + 34 * ridged(x * 0.006 + 11, z * 0.006 + 2) * 0.8 },
  { id: 'ice', ang: -Math.PI / 2, h: (x, z) => 30 + 260 * Math.pow(ridged(x * 0.0034 + 3, z * 0.0034 - 8), 1.6) + 20 * fbm(x * 0.02, z * 0.02) },
  { id: 'lab', ang: -Math.PI / 4, h: (x, z) => { const d = Math.hypot(x - 760, z + 760); return 26 + (d > 190 ? 22 * fbm(x * 0.008, z * 0.008) * smooth(190, 260, d) : 0); } },
];
const CRATERS = [[700, 820, 46], [880, 640, 30], [620, 640, 24]];
const RUIN_CRATERS = [[-760, -60, 22], [-980, 120, 30], [-1180, -80, 18], [-880, 260, 16]];
/** Weight of each region at an angle (1 at its centre direction, blending into its neighbours). */
export function sectorWeight(ang, a0) { const d = Math.abs(wrap(ang - a0)); return 1 - smooth(0.24, 0.55, d); }

// ---------------------------------------------------------------------------------------------------------------- roads and carves
/** Roads leave the city's streets and run out to every region (waypoints in x,z; their heights follow the land, smoothed). */
export const ROADS = [
  { id: 'north', pts: [[36, -344], [36, -520], [24, -640], [16, -780], [0, -930], [-30, -1080]] },
  { id: 'south', pts: [[36, 344], [36, 600], [10, 860], [-20, 1080]] },
  { id: 'east', pts: [[344, 36], [560, 36], [760, 40], [880, 110]] },
  { id: 'west', pts: [[-344, 36], [-760, 36], [-1260, 36]] },
  { id: 'lab', pts: [[560, 36], [610, -260], [690, -560], [740, -700]] },
  { id: 'alien', pts: [[36, 600], [380, 690], [640, 760]] },
  { id: 'under', pts: [[-560, 36], [-600, 380], [-640, 560]] },
  { id: 'portal', pts: [[36, -520], [-300, -610], [-600, -690], [-720, -730]] },
];
/** The underground facility: a ramp goes down from the surface to a cavern 40 m below, where the terrain is switched off. */
export const CAVERN = { x0: -860, x1: -600, z0: 660, z1: 900, floor: -42, roof: -8, ramp: [[-640, 560], [-656, 610], [-676, 662]] };
const ROAD_W = 6.5, ROAD_BLEND = 16;

function baseHeight(x, z) {
  const r = Math.max(Math.abs(x), Math.abs(z)); const out = smooth(WORLD.city + 12, WORLD.city + 150, r); if (out <= 0) return 0;
  const ang = Math.atan2(z, x); let h = 0, ws = 0;
  for (const S of SECTORS) { const w = sectorWeight(ang, S.ang); if (w > 0.001) { h += w * S.h(x, z); ws += w; } }
  h /= ws || 1;
  const edge = smooth(1240, 1470, r); h += edge * (170 + 110 * fbm(x * 0.004, z * 0.004));  // mountains close the world in
  return h * out;
}
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; let t = L > 0 ? ((px - ax) * dx + (pz - az) * dz) / L : 0; t = Math.max(0, Math.min(1, t)); const qx = ax + dx * t, qz = az + dz * t; return [Math.hypot(px - qx, pz - qz), t]; }
// road profiles: heights at the waypoints (sampled from the land and smoothed so roads climb gently)
for (const R of ROADS) {
  const ys = R.pts.map(([x, z]) => Math.max(0, baseHeight(x, z) * 0.55));
  for (let k = 0; k < 3; k++) for (let i = 1; i < ys.length - 1; i++) ys[i] = (ys[i - 1] + ys[i] * 2 + ys[i + 1]) / 4;
  ys[0] = 0; R.ys = ys;
}
const RAMP_Y = [() => baseHeight(CAVERN.ramp[0][0], CAVERN.ramp[0][1]), () => -12, () => CAVERN.floor + 2];
function carved(x, z) {
  let h = baseHeight(x, z);
  for (const R of ROADS) {
    const p = R.pts; for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1]; if (Math.min(ax, bx) - 40 > x || Math.max(ax, bx) + 40 < x || Math.min(az, bz) - 40 > z || Math.max(az, bz) + 40 < z) continue;
      const [d, t] = segDist(x, z, ax, az, bx, bz); if (d > ROAD_W + ROAD_BLEND) continue;
      const ry = R.ys[i] + (R.ys[i + 1] - R.ys[i]) * t, w = 1 - smooth(ROAD_W, ROAD_W + ROAD_BLEND, d); h = h + (ry - h) * w;
    }
  }
  // the ramp down into the underground facility
  const rp = CAVERN.ramp; for (let i = 0; i < rp.length - 1; i++) {
    const [d, t] = segDist(x, z, rp[i][0], rp[i][1], rp[i + 1][0], rp[i + 1][1]); if (d > 14) continue;
    const ry = RAMP_Y[i]() + (RAMP_Y[i + 1]() - RAMP_Y[i]()) * t, w = 1 - smooth(5, 14, d); h = Math.min(h, h + (ry - h) * w);
  }
  return h;
}

// ---------------------------------------------------------------------------------------------------------------- the grid
export class Terrain {
  constructor() {
    this.H = new Float32Array(N * N); const c = WORLD.cell, o = -WORLD.half;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.H[j * N + i] = carved(o + i * c, o + j * c);
    this.caverns = [CAVERN];
  }
  /** Height at (x,z): the exact surface of the drawn triangles. -1e9 off the map. */
  h(x, z) {
    const c = WORLD.cell, fx = (x + WORLD.half) / c, fz = (z + WORLD.half) / c; if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return -1e9;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, H = this.H, k = j * N + i, a = H[k], b = H[k + 1], d = H[k + N], e = H[k + N + 1];
    return u + v <= 1 ? a + (b - a) * u + (d - a) * v : e + (d - e) * (1 - u) + (b - e) * (1 - v); // two triangles per cell, split like the mesh
  }
  /** Surface normal at (x,z) (the triangle's own). */
  n(x, z, out) {
    const c = WORLD.cell, fx = (x + WORLD.half) / c, fz = (z + WORLD.half) / c; if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) { out.x = 0; out.y = 1; out.z = 0; return out; }
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, H = this.H, k = j * N + i, a = H[k], b = H[k + 1], d = H[k + N], e = H[k + N + 1];
    let gx, gz; if (u + v <= 1) { gx = (b - a) / c; gz = (d - a) / c; } else { gx = (e - d) / c; gz = (e - b) / c; }
    const l = Math.hypot(gx, 1, gz); out.x = -gx / l; out.y = 1 / l; out.z = -gz / l; return out;
  }
  /** False inside an underground cavern (below its roof): the ground there is made of boxes instead. */
  solid(x, y, z) { for (const C of this.caverns) if (x > C.x0 && x < C.x1 && z > C.z0 && z < C.z1 && y < C.roof + 6) return false; return true; }
  /** Height of the land before roads were cut (for placing things beside roads). */
  base(x, z) { return baseHeight(x, z); }
  /** How much of each region a point belongs to: { id: weight } summing to about 1 (outside the city). */
  weights(x, z) { const ang = Math.atan2(z, x), o = {}; let s = 0; for (const S of SECTORS) { const w = sectorWeight(ang, S.ang); if (w > 0.001) { o[S.id] = w; s += w; } } for (const k in o) o[k] /= s; return o; }

  /** Build the meshes: chunks of 32 x 32 cells (256 m) with a coarse version for far away. Quads inside the city square are skipped
   *  (the city has its own street-level ground). colorAt(x, z, y, slope) gives each vertex its colour. */
  build(colorAt) {
    const group = new THREE.Group(); group.name = 'terrain'; const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const CH = 32, nch = Math.ceil((N - 1) / CH), c = WORLD.cell, o = -WORLD.half, col = new THREE.Color(), nv = { x: 0, y: 1, z: 0 };
    const mesh = (ci, cj, step) => {
      const pos = [], cols = [], idx = []; const i0 = ci * CH, j0 = cj * CH, i1 = Math.min(N - 1, i0 + CH), j1 = Math.min(N - 1, j0 + CH); const map = new Map();
      const vert = (i, j) => { const key = j * N + i; let v = map.get(key); if (v !== undefined) return v; const x = o + i * c, z = o + j * c, y = this.H[key]; this.n(x + 0.01, z + 0.01, nv); colorAt(x, z, y, 1 - nv.y, col); v = pos.length / 3; pos.push(x, y, z); cols.push(col.r, col.g, col.b); map.set(key, v); return v; };
      for (let j = j0; j < j1; j += step) for (let i = i0; i < i1; i += step) {
        if (CITY_ONLY && Math.max(Math.abs(o + (i + step / 2) * c), Math.abs(o + (j + step / 2) * c)) > 356) continue; // (city only: no ground is drawn past the city's edge; there is water there)
        const x0 = o + i * c, z0 = o + j * c, x1 = o + Math.min(i + step, N - 1) * c, z1 = o + Math.min(j + step, N - 1) * c;
        if (Math.max(Math.abs(x0), Math.abs(x1)) <= WORLD.city && Math.max(Math.abs(z0), Math.abs(z1)) <= WORLD.city) continue;
        const ii = Math.min(i + step, N - 1), jj = Math.min(j + step, N - 1), a = vert(i, j), b = vert(ii, j), d = vert(i, jj), e = vert(ii, jj);
        idx.push(a, d, b, b, d, e);
      }
      if (!idx.length) return null;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      return new THREE.Mesh(g, mat);
    };
    for (let cj = 0; cj < nch; cj++) for (let ci = 0; ci < nch; ci++) {
      const cx = o + (ci + 0.5) * CH * c, cz = o + (cj + 0.5) * CH * c; if (CITY_ONLY && Math.max(Math.abs(cx), Math.abs(cz)) > 520) continue; // (city only: just the sixteen pieces of ground the city stands on)
      const near = mesh(ci, cj, 1); if (!near) continue; const far = mesh(ci, cj, 4); const lod = new THREE.LOD(); lod.position.set(cx, 0, cz); near.position.set(-cx, 0, -cz); if (far) far.position.set(-cx, 0, -cz); // (LOD picks a level by its own position)
      lod.addLevel(near, 0); if (far) lod.addLevel(far, 520); group.add(lod);
    }
    this.group = group; return group;
  }
}
