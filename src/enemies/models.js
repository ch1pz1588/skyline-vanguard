// Enemy bodies. The demons (imp, gloomwing, brute and the Foundry Titan) are sculpted like the heroes: smooth blobs, ellipsoids and
// tapered capsules blended together as one signed-distance shape, turned into a mesh with surface nets, then given horns, claws, teeth
// and glowing eyes as separate hard pieces merged into the same geometry (one draw call per enemy). Glowing parts carry an aGlow value
// that the demon material turns into light, so eyes, mouths and molten cracks shine even in the dark.
// Every kind has a near (detailed) and a far (lighter) version; enemies swap between them by distance.
// The training dummy is still built from a few plain primitives.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BOX = new THREE.BoxGeometry(1, 1, 1), SPH = new THREE.SphereGeometry(1, 12, 9), CYL = new THREE.CylinderGeometry(1, 1, 1, 10), TOR = new THREE.TorusGeometry(1, 0.1, 6, 20);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

const part = (g, c, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => ({ g, c, x, y, z, sx, sy, sz, rx, ry, rz });
export const box = (c, x, y, z, sx, sy, sz, rx, ry, rz) => part(BOX, c, x, y, z, sx, sy, sz, rx, ry, rz);
export const sph = (c, x, y, z, sx, sy = sx, sz = sx) => part(SPH, c, x, y, z, sx, sy, sz);
export const cyl = (c, x, y, z, rx_, len, rz_, rx = 0, ry = 0, rz = 0) => part(CYL, c, x, y, z, rx_, len, rz_, rx, ry, rz);
export const tor = (c, x, y, z, s, rx = 0, ry = 0, rz = 0) => part(TOR, c, x, y, z, s, s, s, rx, ry, rz);

/** Merge parts (each with a vertex colour) into one BufferGeometry. */
export function merged(parts) {
  const geos = parts.map((p) => {
    const g = p.g.clone(); _e.set(p.rx, p.ry, p.rz); _q.setFromEuler(_e); _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(p.sx, p.sy, p.sz)); g.applyMatrix4(_m);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3); _c.setHex(p.c); for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1)); return g;
  });
  return mergeGeometries(geos);
}

// ------------------------------------------------------------------------------------------------ material
/** A demon's own material (each enemy needs its own, for its hurt flash and status tints). All of them share one shader program:
 *  vertex colours, aGlow for eyes/mouths/cracks, and a soft rim light so dark bodies still read against dark streets. */
export function demonMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vObj = position;');
    // 0.28.1: a hide, not plastic: a coarse wrinkled relief over a fine grain, fixed to the body, fading out before it would shimmer
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vGlow;
varying vec3 vObj;
float dmH(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float n = dot(i, vec3(1.0, 57.0, 113.0));
  vec4 h = fract(sin(vec4(n, n + 1.0, n + 57.0, n + 58.0)) * 43758.5453), k = fract(sin(vec4(n + 113.0, n + 114.0, n + 170.0, n + 171.0)) * 43758.5453);
  vec4 m = mix(h, k, f.z); vec2 q = mix(m.xy, m.zw, f.y); return mix(q.x, q.y, f.x); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { float fw = length(fwidth(vObj)), fa = 1.0 - smoothstep(0.2, 0.55, fw * 45.0), fb = 1.0 - smoothstep(0.2, 0.55, fw * 110.0);
    float h = ((abs(dmH(vObj * 45.0) - 0.5) * 2.0) * 0.7 * fa + (dmH(vObj * 110.0) - 0.5) * 0.3 * fb) * (1.0 - vGlow);
    if (fa > 0.001) { vec2 dH = vec2(dFdx(h), dFdy(h)) * 0.0045; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
      float det = dot(sx, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2)); } }`)
      .replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\nfloat rimF = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);\ntotalEmissiveRadiance += vColor.rgb * vGlow * 1.7 + vec3(0.42, 0.24, 0.62) * pow(rimF, 2.6) * 0.5;');
  };
  m.customProgramCacheKey = () => 'sv-demon-v2';
  return m;
}

// ------------------------------------------------------------------------------------------------ sculpting
const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const hsh = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t, c = (dx, dy, dz) => hsh(ix + dx, iy + dy, iz + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.62 + vnoise(x * 2.03, y * 2.03, z * 2.03) * 0.28 + vnoise(x * 4.1, y * 4.1, z * 4.1) * 0.1;

// primitives: E = ellipsoid (centre, radii), C = tapered capsule (a -> b, radius ra -> rb). k = how softly it blends in, m = paint
// (a key into the kind's palette), sub = carve instead of add, mir = also mirrored to the other side (x -> -x).
const E = (c, r, k, m, o = {}) => ({ t: 'E', c, r, k, m, ...o });
const C = (a, b, ra, rb, k, m, o = {}) => ({ t: 'C', a, b, ra, rb, k, m, ...o });
function dPrim(P, x, y, z) {
  if (P.t === 'E') {
    const qx = (x - P.c[0]) / P.r[0], qy = (y - P.c[1]) / P.r[1], qz = (z - P.c[2]) / P.r[2], k0 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    const k1 = Math.sqrt((qx / P.r[0]) ** 2 + (qy / P.r[1]) ** 2 + (qz / P.r[2]) ** 2); return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(P.r[0], P.r[1], P.r[2]);
  }
  const ax = P.a[0], ay = P.a[1], az = P.a[2], bx = P.b[0] - ax, by = P.b[1] - ay, bz = P.b[2] - az, px = x - ax, py = y - ay, pz = z - az, L = bx * bx + by * by + bz * bz;
  const t = clamp01(L > 0 ? (px * bx + py * by + pz * bz) / L : 0); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (P.ra + (P.rb - P.ra) * t);
}
function bounds(P) {
  const k = P.k + 0.02;
  if (P.t === 'E') return [P.c[0] - P.r[0] - k, P.c[1] - P.r[1] - k, P.c[2] - P.r[2] - k, P.c[0] + P.r[0] + k, P.c[1] + P.r[1] + k, P.c[2] + P.r[2] + k];
  const r = Math.max(P.ra, P.rb) + k; return [Math.min(P.a[0], P.b[0]) - r, Math.min(P.a[1], P.b[1]) - r, Math.min(P.a[2], P.b[2]) - r, Math.max(P.a[0], P.b[0]) + r, Math.max(P.a[1], P.b[1]) + r, Math.max(P.a[2], P.b[2]) + r];
}
const flipX = (v) => [-v[0], v[1], v[2]];
function expand(prims) { const out = []; for (const p of prims) { out.push(p); if (p.mir) { const q = { ...p, mir: false }; if (q.c) q.c = flipX(q.c); else { q.a = flipX(q.a); q.b = flipX(q.b); } out.push(q); } } return out; }

/**
 * Turn primitives into a smooth coloured mesh (surface nets). pal maps paint keys to { c: hex, glow, veins, mottle, belly }.
 * veins: [hex, scale, width] adds glowing molten cracks; mottle: how much the colour varies; grad: darker towards the bottom.
 */
function sculpt(prims0, vox, pal) {
  const prims = expand(prims0); const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const p of prims) { p.bb = bounds(p); if (p.sub) continue; for (let i = 0; i < 3; i++) { bb[i] = Math.min(bb[i], p.bb[i]); bb[i + 3] = Math.max(bb[i + 3], p.bb[i + 3]); } }
  const nx = Math.ceil((bb[3] - bb[0]) / vox) + 3, ny = Math.ceil((bb[4] - bb[1]) / vox) + 3, nz = Math.ceil((bb[5] - bb[2]) / vox) + 3, ox = bb[0] - vox, oy = bb[1] - vox, oz = bb[2] - vox;
  const N = nx * ny * nz, D = new Float32Array(N).fill(1), I = (i, j, k) => (k * ny + j) * nx + i;
  for (const p of prims) {
    const i0 = Math.max(0, Math.floor((p.bb[0] - ox) / vox)), i1 = Math.min(nx - 1, Math.ceil((p.bb[3] - ox) / vox)), j0 = Math.max(0, Math.floor((p.bb[1] - oy) / vox)), j1 = Math.min(ny - 1, Math.ceil((p.bb[4] - oy) / vox));
    const k0 = Math.max(0, Math.floor((p.bb[2] - oz) / vox)), k1 = Math.min(nz - 1, Math.ceil((p.bb[5] - oz) / vox));
    for (let k = k0; k <= k1; k++) { const z = oz + k * vox; for (let j = j0; j <= j1; j++) { const y = oy + j * vox; let id = (k * ny + j) * nx + i0; for (let i = i0; i <= i1; i++, id++) {
      const d = dPrim(p, ox + i * vox, y, z); D[id] = p.sub ? smax(D[id], -d, p.k) : smin(D[id], d, p.k);
    } } }
  }
  const vid = new Int32Array(N).fill(-1), pos = [], idx = [], corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; for (let c = 0; c < 8; c++) { const v = D[I(i + corner[c][0], j + corner[c][1], k + corner[c][2])]; cv[c] = v; if (v < 0) mask |= 1 << c; } if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) { const va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb); sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t; sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t; sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t; n++; }
    vid[I(i, j, k)] = pos.length / 3; pos.push(ox + (i + sx / n) * vox, oy + (j + sy / n) * vox, oz + (k + sz / n) * vox);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = D[I(i, j, k)] < 0;
    if (a !== (D[I(i + 1, j, k)] < 0)) { const q = [vid[I(i, j - 1, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j, k)], vid[I(i, j - 1, k)]]; if (q.every((v) => v >= 0)) a ? idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
    if (a !== (D[I(i, j + 1, k)] < 0)) { const q = [vid[I(i - 1, j, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j, k)], vid[I(i - 1, j, k)]]; if (q.every((v) => v >= 0)) a ? idx.push(q[0], q[2], q[1], q[0], q[3], q[2]) : idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    if (a !== (D[I(i, j, k + 1)] < 0)) { const q = [vid[I(i - 1, j - 1, k)], vid[I(i, j - 1, k)], vid[I(i, j, k)], vid[I(i - 1, j, k)]]; if (q.every((v) => v >= 0)) a ? idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  }
  const sample = (x, y, z) => {
    let fi = (x - ox) / vox, fj = (y - oy) / vox, fk = (z - oz) / vox; const i = Math.max(0, Math.min(nx - 2, Math.floor(fi))), j = Math.max(0, Math.min(ny - 2, Math.floor(fj))), k = Math.max(0, Math.min(nz - 2, Math.floor(fk))); fi -= i; fj -= j; fk -= k;
    const c = (a, b, t) => a + (b - a) * t, d = (di, dj, dk) => D[I(i + di, j + dj, k + dk)];
    return c(c(c(d(0, 0, 0), d(1, 0, 0), fi), c(d(0, 1, 0), d(1, 1, 0), fi), fj), c(c(d(0, 0, 1), d(1, 0, 1), fi), c(d(0, 1, 1), d(1, 1, 1), fi), fj), fk);
  };
  const nv = pos.length / 3, nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), glow = new Float32Array(nv);
  const regionAt = (x, y, z) => { let best = 9, m = prims[0].m; for (const p of prims) { const b = p.bb; if (x < b[0] || x > b[3] || y < b[1] || y > b[4] || z < b[2] || z > b[5]) continue; const d = dPrim(p, x, y, z);
    if (p.sub) { if (Math.abs(d) < vox * 0.7) { m = p.m; best = -1; } } else if (best >= 0) { const bias = pal[p.m] && pal[p.m].glow ? 0.006 : 0; if (d - bias < best) { best = d - bias; m = p.m; } } } return m; };
  const y0 = bb[1], ySpan = Math.max(0.01, bb[4] - bb[1]), tmp = new THREE.Color(), hot = new THREE.Color();
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], h = vox * 0.75;
    let gx = sample(x + h, y, z) - sample(x - h, y, z), gy = sample(x, y + h, z) - sample(x, y - h, z), gz = sample(x, y, z + h) - sample(x, y, z - h); const gl = Math.hypot(gx, gy, gz) || 1;
    nrm[v * 3] = gx / gl; nrm[v * 3 + 1] = gy / gl; nrm[v * 3 + 2] = gz / gl;
    const R = pal[regionAt(x, y, z)] || pal.skin; tmp.setHex(R.c); let gw = R.glow || 0;
    const mo = R.mottle ?? 0.12, f = 1 + fbm(x * 9 / (pal.scale || 1), y * 9 / (pal.scale || 1), z * 9 / (pal.scale || 1)) * mo; tmp.multiplyScalar(f);
    if (pal.grad) tmp.multiplyScalar(1 - pal.grad * (1 - (y - y0) / ySpan));
    if (R.veins) { // molten cracks: thin lines where a noise field crosses zero
      const [vh, sc, wd] = R.veins, n = Math.abs(fbm(x * sc + 11.3, y * sc * 0.8 - 4.1, z * sc + 2.7)); const k = clamp01(1 - n / wd); const kk = k * k * (3 - 2 * k);
      if (kk > 0.02) { hot.setHex(vh); tmp.lerp(hot, kk); gw = Math.max(gw, kk); }
    }
    col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b; glow[v] = gw;
  }
  // soften colour borders with one averaging pass, so painted edges do not zigzag along the triangles
  { const acc = new Float32Array(nv * 4), cnt = new Float32Array(nv); const link = (a, b) => { acc[a * 4] += col[b * 3]; acc[a * 4 + 1] += col[b * 3 + 1]; acc[a * 4 + 2] += col[b * 3 + 2]; acc[a * 4 + 3] += glow[b]; cnt[a]++; };
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; link(a, b); link(a, c); link(b, a); link(b, c); link(c, a); link(c, b); }
    for (let v = 0; v < nv; v++) if (cnt[v]) { const w = 0.45 / cnt[v]; col[v * 3] = col[v * 3] * 0.55 + acc[v * 4] * w; col[v * 3 + 1] = col[v * 3 + 1] * 0.55 + acc[v * 4 + 1] * w; col[v * 3 + 2] = col[v * 3 + 2] * 0.55 + acc[v * 4 + 2] * w; glow[v] = glow[v] * 0.55 + acc[v * 4 + 3] * w; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1)); g.setIndex(idx); return g;
}

// ---- hard pieces (horns, claws, teeth, eyes): plain geometry with colour + glow, merged into the sculpted body
function paintGeo(g, hex, gl = 0, tipHex = null) {
  if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1');
  const n = g.attributes.position.count, col = new Float32Array(n * 3), glow = new Float32Array(n); _c.setHex(hex); const tip = tipHex != null ? new THREE.Color(tipHex) : null;
  const tv = g.userData.along; // 0..1 along a horn, for tinting the tip
  for (let i = 0; i < n; i++) { let r = _c.r, gg = _c.g, b = _c.b; if (tip && tv) { const k = clamp01((tv[i] - 0.55) / 0.45); r += (tip.r - r) * k; gg += (tip.g - gg) * k; b += (tip.b - b) * k; } col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b; glow[i] = typeof gl === 'number' ? gl : 0; }
  if (tip && tv && g.userData.tipGlow) for (let i = 0; i < n; i++) glow[i] = Math.max(glow[i], clamp01((tv[i] - 0.7) / 0.3) * g.userData.tipGlow);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1)); return g;
}
/** A glowing (or plain) ellipsoid: eyes, mouths, embers. */
function ball(c, r, rot, hex, gl = 0, seg = 12) { const g = new THREE.SphereGeometry(1, seg, Math.max(6, seg * 0.7 | 0)); _e.set(rot[0], rot[1], rot[2]); _q.setFromEuler(_e); _m.compose(_p.fromArray(c), _q, _s.fromArray(r)); g.applyMatrix4(_m); return paintGeo(g, hex, gl); }
/** A tapered, curved horn (or claw, fang, spike) along points, closing to a sharp tip. */
function horn(pts, r0, hex, o = {}) {
  const segs = o.segs || 8, radial = o.radial || 7, curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3().fromArray(p)));
  const fr = curve.computeFrenetFrames(segs, false), P = [], A = [], ix = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPointAt(t), r = i === segs ? 0 : r0 * Math.pow(1 - t, o.taper || 0.85), N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j < radial; j++) { const a = (j / radial) * Math.PI * 2, ca = Math.cos(a) * r, sa = Math.sin(a) * r; P.push(c.x + N.x * ca + B.x * sa, c.y + N.y * ca + B.y * sa, c.z + N.z * ca + B.z * sa); A.push(t); }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * radial + j, b = i * radial + ((j + 1) % radial), c = a + radial, d = b + radial; ix.push(a, c, b, b, c, d); }
  const base = P.length / 3, c0 = curve.getPointAt(0); P.push(c0.x, c0.y, c0.z); A.push(0); for (let j = 0; j < radial; j++) ix.push(base, j, (j + 1) % radial);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); g.userData.along = A; g.userData.tipGlow = o.tipGlow || 0;
  return paintGeo(g, hex, 0, o.tip ?? null);
}
const mirrorPts = (pts) => pts.map(flipX);
const hornPair = (pts, r0, hex, o) => [horn(pts, r0, hex, o), horn(mirrorPts(pts), r0, hex, o)];
const ballPair = (c, r, rot, hex, gl, seg) => [ball(c, r, rot, hex, gl, seg), ball(flipX(c), r, [rot[0], -rot[1], -rot[2]], hex, gl, seg)];

// ------------------------------------------------------------------------------------------------ the demons
// Front is -Z (the way an enemy faces). Each design returns { prims, pal, parts(), vox }.
const DESIGNS = {
  // IMP: a squat, pot-bellied little demon that waddles about and spits fire bolts. Origin = body centre (feet at y -0.9).
  thug: {
    vox: 0.043,
    pal: { skin: { c: 0x2a1c38, mottle: 0.16 }, belly: { c: 0x4a2f55, mottle: 0.12 }, dark: { c: 0x1a1024 }, ear: { c: 0x3b2348 }, socket: { c: 0x5a1020, glow: 0.45, mottle: 0 },
      mouth: { c: 0x1c0610, mottle: 0 }, grad: 0.35 },
    prims: [
      E([0, -0.2, 0], [0.44, 0.47, 0.4], 0, 'skin'),
      E([0, -0.22, -0.08], [0.36, 0.38, 0.34], 0.05, 'belly'),
      E([0, 0.26, -0.02], [0.33, 0.3, 0.31], 0.17, 'skin'),
      E([0, 0.19, -0.27], [0.17, 0.11, 0.1], 0.09, 'skin'),
      E([0, 0.36, -0.27], [0.24, 0.05, 0.08], 0.05, 'dark'),
      C([0.045, 0.272, -0.36], [0.165, 0.31, -0.32], 0.04, 0.032, 0.025, 'socket', { sub: true, mir: true }),
      C([-0.13, 0.19, -0.37], [0, 0.135, -0.4], 0.032, 0.03, 0.02, 'mouth', { sub: true }),
      C([0.13, 0.19, -0.37], [0, 0.135, -0.4], 0.032, 0.03, 0.02, 'mouth', { sub: true }),
      C([0.17, -0.55, 0.02], [0.2, -0.8, -0.02], 0.12, 0.095, 0.07, 'skin', { mir: true }),
      E([0.2, -0.86, -0.1], [0.12, 0.06, 0.16], 0.05, 'dark', { mir: true }),
      C([0.36, 0.06, 0], [0.5, -0.12, -0.06], 0.085, 0.07, 0.07, 'skin', { mir: true }),
      C([0.5, -0.12, -0.06], [0.44, -0.18, -0.3], 0.07, 0.062, 0.04, 'skin', { mir: true }),
      E([0.44, -0.19, -0.35], [0.075, 0.068, 0.08], 0.04, 'dark', { mir: true }),
      C([0, -0.42, 0.3], [0, -0.38, 0.52], 0.07, 0.05, 0.08, 'skin'),
      C([0, -0.38, 0.52], [0, -0.22, 0.68], 0.05, 0.032, 0.03, 'skin'),
      C([0.28, 0.32, 0.0], [0.5, 0.44, 0.07], 0.075, 0.02, 0.05, 'ear', { mir: true }),
    ],
    parts: () => [
      ...hornPair([[0.13, 0.48, -0.03], [0.23, 0.62, 0.02], [0.25, 0.76, 0.12]], 0.06, 0x2c1d1a, { tip: 0xd9c9a8 }),
      ...ballPair([0.104, 0.29, -0.335], [0.062, 0.03, 0.03], [0, 0.25, 0.34], 0xffd23a, 1),
      ...ballPair([0.1, 0.29, -0.362], [0.011, 0.024, 0.008], [0, 0, 0], 0x1a0600, 0, 8), // slit pupils
      ...ballPair([0.066, 0.162, -0.386], [0.078, 0.02, 0.02], [0, 0.2, 0.42], 0xff6a1a, 1), // the fire inside its grin
      ...hornPair([[0.055, 0.17, -0.395], [0.05, 0.13, -0.405]], 0.017, 0xf2ead8, { segs: 2, radial: 5 }),
      ...hornPair([[0.1, 0.188, -0.385], [0.098, 0.155, -0.395]], 0.013, 0xf2ead8, { segs: 2, radial: 5 }),
      ...hornPair([[0.025, 0.13, -0.405], [0.028, 0.162, -0.41]], 0.012, 0xf2ead8, { segs: 2, radial: 5 }),
      ...hornPair([[0.44, -0.2, -0.42], [0.45, -0.24, -0.47]], 0.02, 0xd9c9a8, { segs: 2, radial: 5 }),
      ...hornPair([[0.4, -0.2, -0.41], [0.39, -0.25, -0.46]], 0.018, 0xd9c9a8, { segs: 2, radial: 5 }),
      horn([[0, -0.22, 0.68], [0, -0.12, 0.76], [0, -0.05, 0.84]], 0.07, 0x2a1c38, { segs: 3, radial: 5, tip: 0xff5a2a, tipGlow: 0.6 }),
    ],
  },
  // GLOOMWING: a round flying demon with one huge eye (the eye itself is a separate mesh that flares before it fires), stubby horns, fangs
  // and a barbed tail. Its bat wings are separate meshes too, so they can flap.
  drone: {
    vox: 0.034,
    pal: { skin: { c: 0x261a33, mottle: 0.18 }, dark: { c: 0x150c1e }, socket: { c: 0x3d0f1a, glow: 0.3, mottle: 0 }, grad: 0.3 },
    prims: [
      E([0, 0, 0.02], [0.36, 0.33, 0.37], 0, 'skin'),
      E([0, 0.1, -0.26], [0.22, 0.07, 0.11], 0.06, 'dark'),
      E([0, -0.08, -0.36], [0.19, 0.19, 0.08], 0.03, 'socket', { sub: true }),
      E([0, -0.2, -0.24], [0.17, 0.07, 0.1], 0.07, 'skin'),
      C([0, -0.26, 0.12], [0, -0.48, 0.32], 0.09, 0.04, 0.08, 'skin'),
    ],
    parts: () => [
      ...hornPair([[0.12, 0.27, -0.04], [0.19, 0.38, 0.0], [0.2, 0.47, 0.1]], 0.05, 0x2c1d1a, { tip: 0xd9c9a8 }),
      ...hornPair([[0.06, -0.24, -0.31], [0.055, -0.33, -0.33]], 0.022, 0xf2ead8, { segs: 2, radial: 5 }),
      horn([[0, -0.48, 0.32], [0, -0.58, 0.44], [0, -0.6, 0.56]], 0.055, 0x261a33, { segs: 3, radial: 5, tip: 0xff3a5a, tipGlow: 0.7 }),
      ...hornPair([[0.2, 0.2, 0.26], [0.24, 0.28, 0.4]], 0.045, 0x2c1d1a, { segs: 2, radial: 5, tip: 0xd9c9a8 }),
    ],
  },
  // BRUTE: a hulking horned demon that walks on its knuckles, with glowing molten cracks across its chest and arms.
  // Origin = body centre (feet at y -1.45).
  brute: {
    vox: 0.066,
    pal: { skin: { c: 0x30161f, mottle: 0.2 }, hot: { c: 0x30161f, mottle: 0.2, veins: [0xff5a14, 3.2, 0.11] }, rock: { c: 0x3d3236, mottle: 0.3 }, dark: { c: 0x1a0b10 }, grad: 0.35, scale: 1.6 },
    prims: [
      E([0, 0.25, 0], [0.72, 0.68, 0.55], 0, 'hot'),
      E([0, 0.75, 0.18], [0.82, 0.42, 0.48], 0.18, 'skin'),
      E([0, -0.25, -0.08], [0.6, 0.5, 0.46], 0.15, 'hot'),
      E([0.3, 0.45, -0.3], [0.32, 0.24, 0.2], 0.12, 'hot', { mir: true }),
      E([0, 0.82, -0.48], [0.3, 0.27, 0.3], 0.12, 'skin'),
      E([0, 0.66, -0.6], [0.27, 0.13, 0.2], 0.08, 'skin'),
      E([0, 0.94, -0.68], [0.28, 0.07, 0.1], 0.06, 'dark'),
      C([-0.17, 0.705, -0.76], [0.17, 0.705, -0.76], 0.045, 0.045, 0.03, 'dark', { sub: true }),
      E([0.86, 0.74, 0], [0.37, 0.33, 0.37], 0.14, 'rock', { mir: true }),
      C([0.88, 0.62, 0], [1.1, -0.05, -0.12], 0.3, 0.25, 0.1, 'skin', { mir: true }),
      C([1.1, -0.05, -0.12], [1.06, -0.85, -0.3], 0.26, 0.33, 0.08, 'hot', { mir: true }),
      E([1.06, -1.06, -0.34], [0.34, 0.3, 0.36], 0.1, 'skin', { mir: true }),
      E([1.06, -1.13, -0.6], [0.26, 0.15, 0.12], 0.06, 'rock', { mir: true }),
      E([0, -0.62, 0.05], [0.55, 0.3, 0.4], 0.15, 'skin'),
      C([0.36, -0.7, 0.05], [0.42, -1.22, 0.02], 0.3, 0.24, 0.1, 'skin', { mir: true }),
      E([0.42, -1.36, -0.14], [0.25, 0.12, 0.32], 0.08, 'dark', { mir: true }),
    ],
    parts: () => [
      ...hornPair([[0.22, 0.95, -0.42], [0.46, 1.08, -0.38], [0.62, 1.32, -0.5], [0.56, 1.52, -0.72]], 0.115, 0x2a2020, { tip: 0xe0d2b4, segs: 10, radial: 9 }),
      horn([[0, 1.08, 0.2], [0, 1.32, 0.36]], 0.12, 0x2a2020, { segs: 3, radial: 6, tip: 0xe0d2b4 }),
      ...hornPair([[0.34, 1.04, 0.28], [0.44, 1.24, 0.46]], 0.1, 0x2a2020, { segs: 3, radial: 6, tip: 0xe0d2b4 }),
      horn([[0, 0.92, 0.55], [0, 1.08, 0.78]], 0.1, 0x2a2020, { segs: 3, radial: 6, tip: 0xe0d2b4 }),
      ...hornPair([[0.86, 1.0, 0.05], [0.92, 1.24, 0.1]], 0.1, 0x2a2020, { segs: 3, radial: 6, tip: 0xe0d2b4 }),
      ...ballPair([0.125, 0.86, -0.75], [0.072, 0.022, 0.03], [0, 0.3, 0.32], 0xff4a1a, 1),
      ball([0, 0.705, -0.775], [0.16, 0.026, 0.03], [0, 0, 0], 0xff6a1a, 1),
      ...hornPair([[0.14, 0.64, -0.75], [0.17, 0.74, -0.8], [0.18, 0.84, -0.83]], 0.04, 0xe8dcc0, { segs: 3, radial: 6 }),
      ...hornPair([[1.0, -1.16, -0.68], [1.0, -1.2, -0.78]], 0.045, 0xe0d2b4, { segs: 2, radial: 5 }),
      ...hornPair([[1.14, -1.16, -0.66], [1.15, -1.2, -0.76]], 0.045, 0xe0d2b4, { segs: 2, radial: 5 }),
    ],
  },
  // SHUFFLER (0.27.4): the easy one. A small pot-bellied demon the colour of rust with a cream belly, two nubs for horns and big round yellow
  // eyes, waddling on short legs. Origin = body centre (feet at y -0.78).
  grub: {
    vox: 0.045,
    pal: { skin: { c: 0xb8703a, mottle: 0.2 }, belly: { c: 0xead2a0, mottle: 0.1 }, dark: { c: 0x3a2416 }, socket: { c: 0x2a1608, mottle: 0 }, grad: 0.3 },
    prims: [
      E([0, -0.08, 0.02], [0.36, 0.38, 0.34], 0, 'skin'),
      E([0, -0.14, -0.2], [0.25, 0.27, 0.17], 0.1, 'belly'),
      E([0, 0.36, -0.05], [0.27, 0.24, 0.26], 0.14, 'skin'),
      E([0, 0.26, -0.26], [0.13, 0.07, 0.07], 0.06, 'belly'),
      C([0.07, 0.42, -0.29], [0.16, 0.44, -0.26], 0.06, 0.055, 0.02, 'socket', { sub: true, mir: true }),
      C([0.17, -0.4, 0.0], [0.2, -0.66, -0.02], 0.11, 0.1, 0.06, 'skin', { mir: true }),
      E([0.2, -0.72, -0.08], [0.12, 0.06, 0.17], 0.04, 'dark', { mir: true }),
      C([0.33, 0.04, 0.0], [0.43, -0.18, -0.08], 0.07, 0.06, 0.05, 'skin', { mir: true }),
      C([0, -0.2, 0.34], [0, -0.1, 0.5], 0.07, 0.03, 0.05, 'skin'),
    ],
    parts: () => [
      ...hornPair([[0.13, 0.55, -0.02], [0.18, 0.68, 0.0]], 0.05, 0x3a2416, { tip: 0xead2a0, segs: 3, radial: 6 }),
      ...ballPair([0.115, 0.43, -0.275], [0.062, 0.066, 0.03], [0, 0, 0], 0xffe86a, 1),
      ...ballPair([0.115, 0.43, -0.3], [0.022, 0.03, 0.012], [0, 0, 0], 0x1a1008, 0),
    ],
  },
  // RAMHORN (0.27): a low, four-legged battering ram of a demon: slate hide, a bone plate over its skull, two great curled horns and
  // bone plates down its back. Origin = body centre (feet at y -0.95). It is as long as a brute is tall.
  ram: {
    vox: 0.06,
    pal: { skin: { c: 0x232a3a, mottle: 0.2 }, plate: { c: 0x4a4650, mottle: 0.3 }, bone: { c: 0xcfc3a4, mottle: 0.12 }, dark: { c: 0x10131c }, socket: { c: 0x4a1408, glow: 0.4, mottle: 0 }, grad: 0.35, scale: 1.6 },
    prims: [
      E([0, 0.05, 0.2], [0.6, 0.52, 0.9], 0, 'skin'),
      E([0, 0.36, -0.3], [0.6, 0.42, 0.5], 0.16, 'plate'),
      E([0, 0.52, 0.4], [0.36, 0.18, 0.5], 0.12, 'plate'),
      E([0, 0.02, -0.95], [0.4, 0.36, 0.38], 0.16, 'skin'),
      E([0, 0.16, -1.22], [0.37, 0.28, 0.13], 0.07, 'bone'),
      E([0, -0.2, -1.22], [0.24, 0.15, 0.2], 0.08, 'skin'),
      C([0.1, -0.02, -1.36], [0.24, 0.02, -1.3], 0.045, 0.04, 0.02, 'socket', { sub: true, mir: true }),
      C([0.42, -0.2, -0.45], [0.46, -0.78, -0.5], 0.21, 0.17, 0.09, 'skin', { mir: true }),
      E([0.46, -0.87, -0.56], [0.18, 0.09, 0.21], 0.05, 'dark', { mir: true }),
      C([0.4, -0.2, 0.75], [0.44, -0.78, 0.8], 0.22, 0.16, 0.09, 'skin', { mir: true }),
      E([0.44, -0.87, 0.74], [0.17, 0.09, 0.2], 0.05, 'dark', { mir: true }),
      C([0, 0.15, 1.05], [0, 0.34, 1.4], 0.1, 0.045, 0.06, 'skin'),
    ],
    parts: () => [
      ...hornPair([[0.26, 0.34, -1.02], [0.6, 0.5, -0.86], [0.84, 0.3, -0.9], [0.84, 0.0, -1.14], [0.66, -0.1, -1.4], [0.5, 0.02, -1.52]], 0.14, 0x3a2c24, { tip: 0xe0d2b4, segs: 12, radial: 8 }),
      ...ballPair([0.175, 0.0, -1.335], [0.06, 0.03, 0.03], [0, 0.3, 0.25], 0xff8a1a, 1),
      horn([[0, 0.72, -0.4], [0, 0.98, -0.3]], 0.11, 0x4a4650, { segs: 3, radial: 6, tip: 0xcfc3a4 }),
      horn([[0, 0.7, 0.1], [0, 0.94, 0.22]], 0.1, 0x4a4650, { segs: 3, radial: 6, tip: 0xcfc3a4 }),
      horn([[0, 0.62, 0.6], [0, 0.82, 0.74]], 0.085, 0x4a4650, { segs: 3, radial: 6, tip: 0xcfc3a4 }),
      ...hornPair([[0.1, -0.3, -1.38], [0.11, -0.4, -1.42]], 0.03, 0xe8dcc0, { segs: 2, radial: 5 }),
      horn([[0, 0.34, 1.4], [0, 0.44, 1.52], [0, 0.5, 1.66]], 0.07, 0x232a3a, { segs: 3, radial: 5, tip: 0xcfc3a4 }),
    ],
  },
  // HEXER (0.27): a tall, thin caster in a ragged robe that drifts just off the ground, long horns swept back, holding a hex orb between
  // its claws (the orb is a separate mesh, so it can swell while it casts). Origin = body centre (the robe's hem at y -1.1).
  hexer: {
    vox: 0.04,
    pal: { robe: { c: 0x10262a, mottle: 0.18 }, dark: { c: 0x081416 }, skin: { c: 0x5a6a62, mottle: 0.14 }, socket: { c: 0x06382c, glow: 0.5, mottle: 0 }, grad: 0.4 },
    prims: [
      C([0, -1.0, 0.02], [0, 0.15, 0], 0.4, 0.22, 0.1, 'robe'),
      E([0, -1.02, 0.02], [0.44, 0.07, 0.44], 0.05, 'dark'),
      E([0, 0.34, 0], [0.29, 0.3, 0.22], 0.12, 'robe'),
      E([0, 0.52, 0.03], [0.46, 0.13, 0.27], 0.1, 'dark'),
      C([0, 0.55, -0.02], [0, 0.8, -0.08], 0.085, 0.075, 0.05, 'skin'),
      E([0, 0.95, -0.1], [0.18, 0.24, 0.2], 0.06, 'skin'),
      E([0, 0.8, -0.24], [0.1, 0.1, 0.09], 0.06, 'skin'),
      E([0, 1.08, 0.03], [0.23, 0.2, 0.25], 0.07, 'dark'),
      C([0.045, 0.97, -0.3], [0.135, 1.0, -0.26], 0.035, 0.03, 0.02, 'socket', { sub: true, mir: true }),
      C([0.4, 0.46, 0], [0.52, 0.12, -0.16], 0.075, 0.055, 0.05, 'robe', { mir: true }),
      C([0.52, 0.12, -0.16], [0.3, 0.2, -0.46], 0.05, 0.04, 0.04, 'skin', { mir: true }),
      E([0.27, 0.21, -0.5], [0.06, 0.06, 0.07], 0.03, 'skin', { mir: true }),
    ],
    parts: () => [
      ...hornPair([[0.13, 1.2, 0.0], [0.24, 1.46, 0.1], [0.24, 1.72, 0.3], [0.18, 1.9, 0.52]], 0.05, 0x1c2a2a, { tip: 0xd9e9d8, segs: 8, radial: 7 }),
      ...ballPair([0.09, 0.985, -0.285], [0.05, 0.022, 0.025], [0, 0.3, 0.3], 0x3affc8, 1),
      ...hornPair([[0.24, 0.2, -0.56], [0.2, 0.22, -0.64]], 0.016, 0xd9e9d8, { segs: 2, radial: 5 }),
      ...hornPair([[0.25, 0.25, -0.55], [0.2, 0.3, -0.62]], 0.016, 0xd9e9d8, { segs: 2, radial: 5 }),
      ...hornPair([[0.4, 0.6, 0.06], [0.52, 0.76, 0.14]], 0.05, 0x1c2a2a, { segs: 3, radial: 5, tip: 0xd9e9d8 }),
    ],
  },
  // KRAGMAW THE WALL-BREAKER (0.27.3, boss): an upright armoured giant: bronze plates over black hide, fists like anvils, a tall crown of horns,
  // tusks. Drawn 2.4 times this size. Origin = body centre (feet at y -1.5).
  warlord: {
    vox: 0.06,
    pal: { skin: { c: 0x2a1c1e, mottle: 0.2 }, plate: { c: 0x8a6436, mottle: 0.25 }, bone: { c: 0xd8cba8, mottle: 0.12 }, dark: { c: 0x141012 }, socket: { c: 0x5a2606, glow: 0.5, mottle: 0 }, grad: 0.35, scale: 1.4 },
    prims: [
      E([0, 0.25, 0], [0.62, 0.6, 0.45], 0, 'skin'), E([0, -0.35, 0.02], [0.5, 0.42, 0.4], 0.15, 'skin'), E([0, 0.35, -0.3], [0.5, 0.36, 0.2], 0.1, 'plate'), E([0, -0.42, -0.26], [0.34, 0.2, 0.16], 0.08, 'plate'),
      E([0.72, 0.62, 0], [0.36, 0.3, 0.36], 0.12, 'plate', { mir: true }), C([0.78, 0.5, 0], [0.98, -0.1, -0.1], 0.22, 0.2, 0.1, 'skin', { mir: true }), C([0.98, -0.1, -0.1], [1.0, -0.7, -0.3], 0.22, 0.28, 0.1, 'plate', { mir: true }),
      E([1.0, -0.9, -0.34], [0.3, 0.26, 0.3], 0.08, 'dark', { mir: true }), C([0.3, -0.6, 0], [0.36, -1.3, 0.02], 0.27, 0.21, 0.1, 'skin', { mir: true }), E([0.38, -1.4, -0.1], [0.25, 0.12, 0.35], 0.06, 'dark', { mir: true }),
      E([0, 0.95, -0.08], [0.3, 0.3, 0.3], 0.12, 'skin'), E([0, 0.8, -0.27], [0.24, 0.16, 0.18], 0.08, 'bone'), E([0, 1.2, 0], [0.27, 0.14, 0.3], 0.08, 'plate'),
      C([0.07, 1.0, -0.37], [0.19, 1.04, -0.32], 0.045, 0.04, 0.02, 'socket', { sub: true, mir: true }),
    ],
    parts: () => [
      ...hornPair([[0.2, 1.22, 0], [0.52, 1.5, 0.05], [0.64, 1.95, -0.05], [0.5, 2.32, -0.22]], 0.11, 0x2c2420, { tip: 0xe6d8b6, segs: 10, radial: 8 }),
      horn([[0, 1.3, 0.05], [0, 1.75, 0.12], [0, 2.1, 0.02]], 0.085, 0x2c2420, { tip: 0xe6d8b6, segs: 6, radial: 7 }),
      ...hornPair([[0.14, 0.74, -0.4], [0.2, 0.92, -0.54]], 0.05, 0xe8dcc0, { segs: 3, radial: 6 }),
      ...ballPair([0.13, 1.02, -0.36], [0.055, 0.03, 0.03], [0, 0.3, 0.25], 0xffd24a, 1),
      ...hornPair([[0.78, 0.86, 0], [1.02, 1.24, 0.06]], 0.1, 0x8a6436, { tip: 0xe6d8b6, segs: 4, radial: 6 }), ...hornPair([[0.95, 0.7, 0.1], [1.25, 0.9, 0.2]], 0.08, 0x8a6436, { tip: 0xe6d8b6, segs: 4, radial: 6 }),
      ...hornPair([[1.0, -0.72, -0.56], [1.02, -0.72, -0.76]], 0.07, 0xe6d8b6, { segs: 2, radial: 5 }), ...hornPair([[1.16, -0.9, -0.5], [1.26, -0.9, -0.68]], 0.06, 0xe6d8b6, { segs: 2, radial: 5 }),
    ],
  },
  // THE HEX MATRON (0.27.3, boss): a tall caster in a dark robe with a wide collar fanned out behind a long pale mask, four thin arms (two raised,
  // two held forward) and a crown of spines. Drawn 2.2 times this size. Origin = body centre (the robe's hem at y -1.3). Her three orbs are separate.
  matron: {
    vox: 0.045,
    pal: { robe: { c: 0x1a1832, mottle: 0.18 }, dark: { c: 0x0b0a1a }, skin: { c: 0x6f6a86, mottle: 0.14 }, mask: { c: 0xdcd6e6, mottle: 0.08 }, socket: { c: 0x0c2a5a, glow: 0.6, mottle: 0 }, grad: 0.4 },
    prims: [
      C([0, -1.2, 0.02], [0, 0.2, 0], 0.55, 0.26, 0.12, 'robe'), E([0, -1.22, 0.02], [0.6, 0.08, 0.6], 0.05, 'dark'), E([0, 0.4, 0], [0.34, 0.34, 0.25], 0.12, 'robe'),
      E([0, 0.78, 0.2], [0.62, 0.42, 0.07], 0.07, 'dark'), C([0, 0.62, -0.02], [0, 0.9, -0.06], 0.09, 0.08, 0.05, 'skin'),
      E([0, 1.1, -0.1], [0.2, 0.3, 0.2], 0.06, 'mask'), E([0, 0.85, -0.2], [0.1, 0.14, 0.09], 0.06, 'mask'),
      C([0.05, 1.14, -0.3], [0.14, 1.18, -0.26], 0.035, 0.03, 0.02, 'socket', { sub: true, mir: true }),
      C([0.42, 0.5, 0], [0.75, 0.7, -0.1], 0.08, 0.06, 0.05, 'robe', { mir: true }), C([0.75, 0.7, -0.1], [0.95, 1.05, -0.3], 0.055, 0.045, 0.04, 'skin', { mir: true }), E([0.97, 1.1, -0.33], [0.07, 0.07, 0.08], 0.03, 'skin', { mir: true }),
      C([0.4, 0.3, 0], [0.6, 0.0, -0.25], 0.07, 0.055, 0.05, 'robe', { mir: true }), C([0.6, 0.0, -0.25], [0.4, 0.1, -0.6], 0.05, 0.04, 0.04, 'skin', { mir: true }), E([0.38, 0.11, -0.64], [0.065, 0.065, 0.075], 0.03, 'skin', { mir: true }),
    ],
    parts: () => [
      ...[-2, -1, 0, 1, 2].map((k) => horn([[k * 0.07, 1.36, -0.05], [k * 0.17, 1.74 - Math.abs(k) * 0.09, 0.02]], 0.035, 0x1a1832, { tip: 0xdcd6e6, segs: 3, radial: 6 })),
      ...ballPair([0.095, 1.16, -0.285], [0.05, 0.022, 0.025], [0, 0.3, 0.3], 0x6ab8ff, 1),
      ...hornPair([[0.55, 1.1, 0.24], [0.8, 1.32, 0.3]], 0.04, 0x0b0a1a, { tip: 0xdcd6e6, segs: 3, radial: 5 }), ...hornPair([[0.6, 0.8, 0.24], [0.9, 0.86, 0.3]], 0.04, 0x0b0a1a, { tip: 0xdcd6e6, segs: 3, radial: 5 }),
    ],
  },
  // FOUNDRY TITAN: a colossal demon forged in the foundry's furnaces: charred iron skin split by molten cracks, a furnace heart in its
  // chest (the core it shows in phase 3), fists held out to hurl fire. Body-local: feet at y 0, head at about 15.
  titan: {
    vox: 0.21,
    pal: { skin: { c: 0x2a1e21, mottle: 0.22 }, hot: { c: 0x2a1e21, mottle: 0.22, veins: [0xff6a14, 0.42, 0.085] }, plate: { c: 0x47393d, mottle: 0.25 }, dark: { c: 0x170d10 },
      ember: { c: 0xff7a1a, glow: 0.75, mottle: 0 }, grad: 0.3, scale: 9 },
    prims: [
      E([2.2, 0.5, -0.6], [1.5, 0.55, 2.1], 0, 'plate', { mir: true }),
      C([2.2, 0.8, 0], [2.3, 4.0, 0.1], 1.2, 1.45, 0.4, 'skin', { mir: true }),
      E([2.3, 4.1, -0.45], [1.2, 1.0, 1.0], 0.3, 'plate', { mir: true }),
      C([2.3, 4.2, 0.1], [2.1, 6.8, 0.1], 1.5, 1.7, 0.4, 'hot', { mir: true }),
      E([0, 7.4, 0.1], [3.4, 1.4, 2.2], 0.5, 'skin'),
      E([0, 9.0, -0.1], [3.0, 1.9, 2.2], 0.5, 'hot'),
      E([0, 11.4, 0], [4.2, 2.8, 2.6], 0.6, 'hot'),
      E([1.9, 11.9, -1.85], [1.9, 1.4, 0.9], 0.4, 'plate', { mir: true }),
      E([0, 12.6, 0.9], [3.8, 2.0, 2.0], 0.6, 'skin'),
      E([5.0, 12.9, 0], [1.8, 1.5, 1.8], 0.5, 'plate', { mir: true }),
      C([5.2, 12.4, 0], [5.9, 9.6, -0.6], 1.15, 1.0, 0.4, 'hot', { mir: true }),
      E([5.95, 9.5, -0.6], [0.95, 0.9, 0.95], 0.25, 'plate', { mir: true }),
      C([5.9, 9.5, -0.6], [5.7, 8.5, -2.7], 1.0, 1.25, 0.3, 'hot', { mir: true }),
      E([5.65, 8.5, -3.1], [1.1, 1.0, 1.1], 0.3, 'skin', { mir: true }),
      C([0, 13.2, -0.2], [0, 14.2, -0.45], 1.3, 1.2, 0.4, 'skin'),
      E([0, 14.9, -0.6], [1.6, 1.5, 1.5], 0.4, 'skin'),
      E([0, 14.2, -1.3], [1.3, 0.6, 0.9], 0.3, 'skin'),
      E([0, 15.45, -1.72], [1.4, 0.34, 0.5], 0.25, 'dark'),
      E([0, 11.6, -2.95], [1.25, 1.25, 0.85], 0.3, 'ember', { sub: true }),
      E([0, 11.6, -2.05], [0.95, 0.95, 0.3], 0.1, 'ember'),
    ],
    parts: () => [
      ...hornPair([[1.15, 15.7, -0.9], [2.3, 16.5, -0.7], [3.1, 17.7, -1.1], [2.9, 18.8, -1.9]], 0.55, 0x1c1416, { tip: 0xff7a2a, tipGlow: 0.9, segs: 10, radial: 9 }),
      ...hornPair([[5.0, 14.0, 0.1], [5.4, 15.4, 0.4], [5.5, 16.4, 0.8]], 0.5, 0x1c1416, { tip: 0xd8c8a8, segs: 5, radial: 7 }),
      ...hornPair([[4.1, 14.0, 0.9], [4.3, 15.2, 1.4]], 0.42, 0x1c1416, { tip: 0xd8c8a8, segs: 4, radial: 7 }),
      horn([[0, 14.3, 1.6], [0, 15.6, 2.6]], 0.55, 0x1c1416, { tip: 0xd8c8a8, segs: 4, radial: 7 }),
      ...hornPair([[1.6, 14.2, 2.2], [1.9, 15.3, 3.1]], 0.48, 0x1c1416, { tip: 0xd8c8a8, segs: 4, radial: 7 }),
      ...hornPair([[2.6, 13.4, 2.4], [3.0, 14.4, 3.3]], 0.42, 0x1c1416, { tip: 0xd8c8a8, segs: 4, radial: 7 }),
      ...ballPair([0.58, 15.05, -2.0], [0.34, 0.15, 0.12], [0, 0.35, 0.3], 0xffb03a, 1),
      ball([0, 14.05, -2.16], [0.75, 0.16, 0.16], [0, 0, 0], 0xff6a1a, 1),
      ...hornPair([[0.5, 13.95, -2.1], [0.55, 14.35, -2.25]], 0.09, 0xe8dcc0, { segs: 2, radial: 5 }),
      ...hornPair([[0.2, 14.0, -2.18], [0.2, 14.3, -2.3]], 0.07, 0xe8dcc0, { segs: 2, radial: 5 }),
      ...ballPair([5.65, 8.45, -4.1], [0.5, 0.45, 0.2], [0, 0, 0], 0xff8a2a, 0.9),
    ],
  },
};

const cache = {};
/** The enemy's geometry. lod: 0 = close up (detailed), 2 = a few steps away (about half the triangles), 1 = far (about a quarter). */
/** 0.27.4: a civilian. A small chunky person in one piece (it waddles; nothing is jointed): shoes, trousers, a shirt, arms at the sides, a head
 *  with hair, two dot eyes. Origin = the middle of the body; the feet are at y -0.85. Six looks (clothes, skin and hair), each built once. */
export const CIV_LOOKS = 6;
const civCache = {};
export function civGeometry(i) {
  if (civCache[i]) return civCache[i];
  const shirt = [0xd94a4a, 0x3d7bd9, 0x4caf6a, 0xe8b23a, 0x9a5fd0, 0xe8e8ea][i % 6], legs = [0x2b3550, 0x3a3a3e, 0x5a4632, 0x2b3550, 0x3a3a3e, 0x7a5a3a][i % 6], skin = [0xf0c8a0, 0xc68e5e, 0x8a5a3a, 0xe8b890, 0xa87048, 0xf2d0b0][i % 6], hair = [0x2a1a10, 0x1a1a1a, 0x18120c, 0xd8b060, 0x6a4a2a, 0xa0a0a4][i % 6], parts = [];
  const add = (q, c, x, y, z, sx = 1, sy = 1, sz = 1) => { q.scale(sx, sy, sz); q.translate(x, y, z); parts.push(paintGeo(q, c, 0)); };
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.075, 0.07, 0.4, 8), legs, s * 0.095, -0.6, 0); add(new THREE.SphereGeometry(0.09, 8, 6), 0x1c1c20, s * 0.095, -0.81, -0.03, 1, 0.5, 1.5);
    add(new THREE.CapsuleGeometry(0.055, 0.3, 3, 8), shirt, s * 0.255, -0.06, 0); add(new THREE.SphereGeometry(0.058, 8, 6), skin, s * 0.26, -0.29, 0);
    add(new THREE.SphereGeometry(0.02, 6, 4), 0x16161a, s * 0.055, 0.4, -0.148); }
  add(new THREE.CapsuleGeometry(0.2, 0.26, 4, 12), shirt, 0, -0.12, 0, 1, 1, 0.72); add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12), legs, 0, -0.39, 0, 1, 1, 0.74);
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 8), skin, 0, 0.21, 0); add(new THREE.SphereGeometry(0.16, 14, 10), skin, 0, 0.38, 0);
  add(new THREE.SphereGeometry(0.17, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.385, 0.015);
  return (civCache[i] = mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))));
}
export function geometryFor(kind, lod = 0) {
  const key = kind + ':' + lod; if (cache[key]) return cache[key];
  const D = DESIGNS[kind]; let g;
  if (kind === 'crystal') g = crystalGeometry(lod);
  else if (kind === 'chest') g = chestGeometry(lod === 1);
  else if (D) {
    const body = sculpt(D.prims, D.vox * ([1, 2, 1.45][lod] || 1), D.pal);
    g = mergeGeometries([body, ...D.parts()]); g.computeBoundingSphere(); g.userData.demon = true;
  } else g = dummyGeometry();
  cache[key] = g; return g;
}
/** Build every enemy's geometry now (call while a loading screen is up, so a boss fight never stalls). */
export function prebuild(kinds = [...Object.keys(DESIGNS), 'crystal', 'chest']) { for (const k of kinds) { geometryFor(k, 0); geometryFor(k, 1); if (DESIGNS[k]) geometryFor(k, 2); } }
export const DEMON_KINDS = Object.keys(DESIGNS);

/** A chip crystal cluster: glowing violet hexagonal shards (flat-faceted, with brighter tips) growing out of a dark rock, flecked
 *  with gold chip nuggets. Origin = the middle of the cluster; the rock sits about 0.6 m below it. */
function crystalGeometry(lod) {
  const rock = sculpt([E([0, -0.52, 0], [0.72, 0.24, 0.66], 0, 'rock'), E([0.32, -0.48, 0.24], [0.4, 0.24, 0.34], 0.16, 'rock'), E([-0.36, -0.5, -0.2], [0.38, 0.2, 0.36], 0.16, 'rock')],
    lod ? 0.13 : 0.075, { rock: { c: 0x2e2836, mottle: 0.35 }, grad: 0.4, scale: 0.6 }).toNonIndexed();
  const parts = [rock];
  // [x, z, radius, length, tilt about z, tilt about x, spin]
  const shards = [[0, 0, 0.2, 1.55, 0, 0.05, 0.2], [0.33, 0.12, 0.13, 1.0, -0.42, 0.2, 0.9], [-0.31, 0.16, 0.14, 1.12, 0.4, 0.28, 0.4], [0.1, -0.33, 0.125, 0.9, -0.12, -0.5, 1.3],
    [-0.2, -0.27, 0.105, 0.74, 0.35, -0.48, 0.7], [0.3, -0.22, 0.09, 0.62, -0.5, -0.35, 0.1], [-0.05, 0.36, 0.1, 0.7, 0.05, 0.55, 1.1]];
  for (const [x, z, r, len, tz, tx, sp] of shards) {
    const body = new THREE.CylinderGeometry(r, r * 1.1, len * 0.78, 6, 1, true); body.translate(0, len * 0.39, 0);
    const tip = new THREE.ConeGeometry(r, len * 0.24, 6, 1, true); tip.translate(0, len * 0.78 + len * 0.12, 0);
    _e.set(tx, sp, tz); _q.setFromEuler(_e); _m.compose(_p.set(x, -0.55, z), _q, _s.set(1, 1, 1));
    for (const [geo, hex, gl] of [[body, 0x9a5cff, 0.55], [tip, 0xe4c6ff, 0.9]]) { geo.applyMatrix4(_m); const f = geo.toNonIndexed(); f.computeVertexNormals(); parts.push(paintGeo(f, hex, gl)); }
  }
  for (const [x, y, z, r] of [[0.42, -0.36, -0.12, 0.07], [-0.46, -0.38, 0.1, 0.06], [0.08, -0.33, 0.45, 0.055], [-0.18, -0.34, -0.48, 0.05]]) parts.push(ball([x, y, z], [r, r * 0.45, r], [0.3, x, 0.2], 0xffcf3a, 0.45, 8).toNonIndexed());
  for (const q of parts) { if (q.attributes.uv) q.deleteAttribute('uv'); }
  return mergeGeometries(parts);
}

/** A treasure chest: dark wood planks, gold bands and corners, a gold lock, and golden light spilling from the seam (or, open, from
 *  inside, with a heap of chips). Origin = the middle of the chest, which is 0.36 m tall; the lid hinges at the back. */
function chestGeometry(open) {
  const W = 0.46, D = 0.3, H = 0.36, wood = 0x5a3620, gold = 0xffc43a, parts = [];
  const bx = (c, x, y, z, sx, sy, sz, gl = 0, rx = 0) => { const q = new THREE.BoxGeometry(sx, sy, sz); if (rx) q.rotateX(rx); q.translate(x, y, z); parts.push(paintGeo(q, c, gl)); };
  bx(wood, 0, -0.06, 0, W * 2, H * 0.66, D * 2); for (const y of [-0.26, -0.14]) bx(0x4a2c1a, 0, y, -D - 0.002, W * 2 - 0.02, 0.012, 0.004);
  for (const x of [-W + 0.06, W - 0.06]) bx(gold, x, -0.06, 0, 0.05, H * 0.67, D * 2 + 0.02, 0.15); bx(gold, 0, -0.29, 0, W * 2 + 0.02, 0.04, D * 2 + 0.02, 0.1);
  const lid = new THREE.Group(); // hinged at the back top edge
  const lidGeo = (c, x, len, sy, sz, gl) => { const q = new THREE.CylinderGeometry(D, D, len, 14, 1, false, 0, Math.PI); q.rotateZ(Math.PI / 2); q.scale(1, sy, sz); q.translate(x, 0, 0); return paintGeo(q, c, gl); };
  const lidParts = [lidGeo(wood, 0, W * 2, 0.62, 1, 0), lidGeo(gold, -W + 0.06, 0.05, 0.65, 1.04, 0.15), lidGeo(gold, W - 0.06, 0.05, 0.65, 1.04, 0.15)];
  const top = -0.06 + H * 0.33, lm = new THREE.Matrix4().makeTranslation(0, top, D), rot = new THREE.Matrix4().makeRotationX(open ? -1.9 : 0), back = new THREE.Matrix4().makeTranslation(0, 0, -D);
  const M = new THREE.Matrix4().multiply(lm).multiply(rot).multiply(back); for (const q of lidParts) { q.applyMatrix4(M); parts.push(q); }
  if (!open) { bx(gold, 0, top - 0.01, -D - 0.02, 0.1, 0.13, 0.04, 0.35); bx(0xfff0b0, 0, top, -D - 0.004, W * 2 - 0.06, 0.012, 0.01, 1); } // the lock, and light leaking from the seam
  else { const heap = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); heap.scale(W * 0.9, 0.12, D * 0.85); heap.translate(0, top - 0.01, 0); parts.push(paintGeo(heap, 0xffd24a, 0.75)); }
  return mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q)));
}

function dummyGeometry() {
  const T = Math.PI / 2; // a padded training dummy on a spring post, with a target on its chest
  return merged([
    cyl(0x2b3566, 0, -0.93, 0, 0.36, 0.1, 0.36), cyl(0x8b8f9c, 0, -0.6, 0, 0.05, 0.62, 0.05), sph(0xd8b07a, 0, 0, 0, 0.36, 0.46, 0.3), cyl(0x7a5a3a, 0, -0.3, 0, 0.33, 0.07, 0.28),
    sph(0xd8b07a, 0, 0.62, 0, 0.21), box(0xc4975f, -0.42, 0.1, 0, 0.11, 0.4, 0.11, 0, 0, 0.55), box(0xc4975f, 0.42, 0.1, 0, 0.11, 0.4, 0.11, 0, 0, -0.55),
    cyl(0xffffff, 0, 0.05, -0.3, 0.24, 0.03, 0.24, T), cyl(0xff3040, 0, 0.05, -0.315, 0.17, 0.03, 0.17, T), cyl(0xffffff, 0, 0.05, -0.33, 0.1, 0.03, 0.1, T), cyl(0xff3040, 0, 0.05, -0.345, 0.045, 0.03, 0.045, T),
    box(0x3a2a1a, -0.075, 0.66, -0.2, 0.06, 0.014, 0.012, 0, 0, 0.785), box(0x3a2a1a, -0.075, 0.66, -0.2, 0.06, 0.014, 0.012, 0, 0, -0.785),
    box(0x3a2a1a, 0.075, 0.66, -0.2, 0.06, 0.014, 0.012, 0, 0, 0.785), box(0x3a2a1a, 0.075, 0.66, -0.2, 0.06, 0.014, 0.012, 0, 0, -0.785),
  ]);
}

// ------------------------------------------------------------------------------------------------ gloomwing wings
let WING = null;
/** A bat wing (right side): three finger bones and a scalloped membrane, darker along the bones and redder towards the trailing edge. */
export function wingGeometry() {
  if (WING) return WING;
  const s = new THREE.Shape(); // x = out from the body, y = forward
  s.moveTo(0, 0.06); s.quadraticCurveTo(0.32, 0.2, 0.62, 0.17); s.lineTo(0.86, 0.06);
  s.quadraticCurveTo(0.7, -0.02, 0.66, -0.2); s.quadraticCurveTo(0.54, -0.1, 0.42, -0.26); s.quadraticCurveTo(0.3, -0.12, 0.18, -0.24); s.quadraticCurveTo(0.08, -0.12, 0, -0.14); s.lineTo(0, 0.06);
  const g = new THREE.ShapeGeometry(s, 10); g.rotateX(-Math.PI / 2); // lie flat: shape y becomes -z (forward)
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), glow = new Float32Array(n), a = new THREE.Color(0x1e1228), b = new THREE.Color(0x6a1830);
  for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i); const back = clamp01((z + 0.1) / 0.3), out = clamp01(x / 0.86); const k = clamp01(back * 0.8 + out * 0.15); col[i * 3] = a.r + (b.r - a.r) * k; col[i * 3 + 1] = a.g + (b.g - a.g) * k; col[i * 3 + 2] = a.b + (b.b - a.b) * k; glow[i] = k * 0.12; }
  g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  const bones = [horn([[0, 0, -0.06], [0.32, 0, -0.2], [0.62, 0, -0.17], [0.86, 0, -0.06]], 0.028, 0x1a0f22, { segs: 6, radial: 5, taper: 0.4 }),
    horn([[0.62, 0, -0.17], [0.65, 0, 0.0], [0.66, 0, 0.2]], 0.016, 0x1a0f22, { segs: 3, radial: 4 }), horn([[0.45, 0, -0.19], [0.44, 0, 0.0], [0.42, 0, 0.26]], 0.016, 0x1a0f22, { segs: 3, radial: 4 }),
    horn([[0.25, 0, -0.17], [0.21, 0, 0.0], [0.18, 0, 0.24]], 0.014, 0x1a0f22, { segs: 3, radial: 4 }), horn([[0.86, 0, -0.06], [0.92, 0, -0.08]], 0.02, 0xd9c9a8, { segs: 1, radial: 4 })];
  WING = mergeGeometries([g, ...bones]); return WING;
}
