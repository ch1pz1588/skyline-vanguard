// A hero body that is a real 3D model (made outside the game, brought in by scripts/import-model.py) instead of one sculpted in code.
// The model arrives as one stiff, textured shell in a resting pose. Here it is unpacked and bound to the game's skeleton, so its head
// turns, its arms follow a player's controllers and it leans like every other hero:
//   * armour beyond the shoulder line follows the nearest arm bone (upper arm, forearm), blending across the elbow and into the chest;
//   * cloth and fur (marked by the importer from the texture's colours) hang from the torso and stay put when an arm moves;
//   * the head and neck follow the head bone; everything else follows hips, spine or chest by height;
//   * the model's own hands are cut off at the wrist: the game's jointed hands go there, so fingers still curl and the hammer is held.
import * as THREE from 'three';
import tempestforge from './models/tempestforge.js';
import redline from './models/redline.js';
import aetherion from './models/aetherion.js';
import dealer from './models/dealer.js';

const SOURCES = { tempestforge, redline, aetherion, dealer };
const OWN_FACE = new Set(['aetherion', 'dealer']); // models whose face is used exactly as modelled: nothing is painted over it (0.25)
const cache = new Map();
const bytes = (b64) => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Distance from p to the segment a-b, and how far along it (0..1, unclamped in o.t). */
function segDist(px, py, pz, a, b, o) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz; const t = ((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / L2, c = Math.max(0, Math.min(1, t));
  const x = a[0] + dx * c - px, y = a[1] + dy * c - py, z = a[2] + dz * c - pz; o.t = t; return Math.sqrt(x * x + y * y + z * z);
}

export function hasModel(name) { return !!SOURCES[name]; }
/** Unpack every model now and start decoding its texture (call while the game is starting, so no hero ever appears untextured). */
export function preloadModels() { for (const k in SOURCES) unpacked(k); }
/** Call fn once the model's texture can be drawn (straight away if it already can). */
export function whenModelReady(name, fn) { const u = unpacked(name); if (u.ready) fn(); else u.waiters.push(fn); }
/** Resolves when every model's texture is ready (the tests wait on this). */
export function modelsReady() { return Promise.all(Object.keys(SOURCES).map((k) => new Promise((r) => whenModelReady(k, r)))); }
/** The joint positions the skeleton must be built with for this model (it replaces the rig's usual proportions). */
export function modelP(name) { return SOURCES[name].P; }
/** Unpack the model once: plain arrays in the game's space. */
function unpacked(name) {
  let u = cache.get(name); if (u) return u; const S = SOURCES[name], n = S.verts;
  const q = new Uint16Array(bytes(S.pos).buffer), uv16 = new Uint16Array(bytes(S.uv).buffer), n8 = new Int8Array(bytes(S.nrm).buffer), cloth = bytes(S.cloth), idx = new Uint16Array(bytes(S.idx).buffer);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nrm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = S.min[k] + (q[i * 3 + k] / 65535) * (S.max[k] - S.min[k]); nrm[i * 3 + k] = n8[i * 3 + k] / 127; } uv[i * 2] = uv16[i * 2] / 65535; uv[i * 2 + 1] = uv16[i * 2 + 1] / 65535; }
  const img = new Image(), tex = new THREE.Texture(img); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; let done = false, left = S.glow ? 2 : 1; const waiters = [];
  const ready = () => { if (!done) { done = true; u.ready = true; for (const f of waiters.splice(0)) f(); } }, one = (t) => () => { if (t.userData.ok) return; t.userData.ok = true; t.needsUpdate = true; if (--left <= 0) ready(); };
  img.onload = one(tex); img.src = S.tex; if (img.decode) img.decode().then(one(tex), () => {}); // (ask for the decode outright: a busy page can leave a plain load waiting a long time)
  // the second, small texture: only what shines by itself (the glow lines, and a little of everything so the model never goes black in shade)
  let glow = null; if (S.glow) { const gi = new Image(); glow = new THREE.Texture(gi); glow.flipY = false; glow.colorSpace = THREE.SRGBColorSpace; glow.generateMipmaps = true; gi.onload = one(glow); gi.src = S.glow; if (gi.decode) gi.decode().then(one(glow), () => {}); }
  u = { S, n, q, pos, uv, nrm, cloth, idx, tex, glow, geo: null, mats: new Map(), ready: done, waiters }; cache.set(name, u); return u;
}
/**
 * The model as a geometry bound to the skeleton. ids: bone index by name (hips, spine, chest, neck, head, upperL, foreL, handL, upperR,
 * foreR, handR); P: the joint positions those bones were made from. The result is shared by every copy of this hero.
 */
export function modelGeometry(name, ids, P) {
  const u = unpacked(name); if (u.geo) return u.geo; const { n, pos, cloth, idx } = u;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), past = new Uint8Array(n), kind = new Uint8Array(n), o = {}; // kind: 1 = follows an arm, 2 = hangs from the body (below the shoulders)
  const arm = (s) => ({ S: [s * P.sh[0], P.sh[1], P.sh[2] || 0], E: [s * P.el[0], P.el[1], P.el[2] || 0], W: [s * P.wr[0], P.wr[1], P.wr[2] || 0] }), A = { L: arm(-1), R: arm(1) };
  const set = (i, list) => { list.sort((a, b) => b[1] - a[1]); let sum = 0; for (let k = 0; k < 4; k++) sum += list[k] ? list[k][1] : 0; for (let k = 0; k < 4; k++) { si[i * 4 + k] = list[k] ? list[k][0] : 0; sw[i * 4 + k] = list[k] && sum > 0 ? list[k][1] / sum : k === 0 ? 1 : 0; } };
  /** Hips, spine or chest by height, blending across each joint. */
  const torso = (y, w, out) => { const a = sstep(P.spine - 0.05, P.spine + 0.05, y), b = sstep(P.chest - 0.05, P.chest + 0.05, y); out.push([ids.hips, w * (1 - a)], [ids.spine, w * a * (1 - b)], [ids.chest, w * a * b]); return out; };
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], side = x < 0 ? 'L' : 'R', J = A[side], ax = Math.abs(x), c = cloth[i] / 255;
    const dU = segDist(x, y, z, J.S, J.E, o), dF = segDist(x, y, z, J.E, J.W, o), tF = o.t;
    if (ax > P.armGate && tF > 1 && dF < 0.16) { past[i] = 1; set(i, [[ids['hand' + side], 1]]); continue; } // the model's own hand, whatever its colour
    if (c > 0.4) { set(i, torso(y, 1, [])); if (y < P.sh[1] - 0.1) kind[i] = 2; continue; } // cloth and fur hang from the body and stay put: an arm lifts out from under the cloak (cloth dragged along by an arm stretches into rags)
    if (ax > P.armGate && y < P.sh[1] + 0.1) { // armour out past the shoulder line: the arm
      const f = sstep(-0.035, 0.035, dU - dF), inb = 1 - sstep(P.armGate, P.armGate + 0.05, ax), top = sstep(P.sh[1] - 0.1, P.sh[1] + 0.02, y), ch = 0.6 * inb * top; // (the inner top of the shoulder shares with the chest)
      if (tF > 1) { past[i] = 1; set(i, [[ids['hand' + side], 1]]); } else set(i, [[ids['upper' + side], (1 - f) * (1 - ch)], [ids['fore' + side], f * (1 - ch)], [ids.chest, ch]]);
      if (ch < 0.02 && y < P.sh[1] - 0.1) kind[i] = 1; continue;
    }
    const h = sstep(P.neck - 0.03, P.head + 0.02, y); // the middle: head above the neck, torso below
    set(i, torso(y, 1 - h, [[ids.head, h]])); if (y < P.sh[1] - 0.1) kind[i] = 2;
  }
  // cut the model's own hands off (any triangle wholly past a wrist), and unpick the places where an arm was moulded onto the cloak or the
  // body below the shoulder: a triangle joining the two would stretch into a spike the moment the arm moved
  const keep = []; let unpicked = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (past[a] && past[b] && past[c]) continue;
    const arm = kind[a] === 1 || kind[b] === 1 || kind[c] === 1 || past[a] || past[b] || past[c], hang = kind[a] === 2 || kind[b] === 2 || kind[c] === 2; if (arm && hang) { unpicked++; continue; }
    keep.push(a, b, c);
  }
  // unpicking leaves the odd scrap hanging in the air: drop any piece of fewer than 80 triangles (pieces are joined by position, since the
  // texture's seams split vertices)
  { const key = new Map(), wid = new Int32Array(n), par = []; const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (let i = 0; i < n; i++) { const k = u.q[i * 3] + u.q[i * 3 + 1] * 65536 + u.q[i * 3 + 2] * 4294967296; let w = key.get(k); if (w === undefined) { w = par.length; par.push(w); key.set(k, w); } wid[i] = w; }
    for (let t = 0; t < keep.length; t += 3) { const a = find(wid[keep[t]]), b = find(wid[keep[t + 1]]), c = find(wid[keep[t + 2]]); par[b] = a; par[find(c)] = a; }
    const size = new Map(); for (let t = 0; t < keep.length; t += 3) { const r = find(wid[keep[t]]); size.set(r, (size.get(r) || 0) + 1); }
    let w = 0; for (let t = 0; t < keep.length; t += 3) if (size.get(find(wid[keep[t]])) >= 80) { keep[w++] = keep[t]; keep[w++] = keep[t + 1]; keep[w++] = keep[t + 2]; } u.scraps = (keep.length - w) / 3; keep.length = w; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(u.nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u.uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(keep), 1)); g.computeBoundingSphere();
  g.userData.shared = true; g.userData.cut = (idx.length - keep.length) / 3 - unpicked; g.userData.unpicked = unpicked; g.userData.scraps = u.scraps; u.geo = g; return g;
}
/**
 * One forearm of the model on its own, for the arms you see in first person. It is laid out the way those arms are built: the elbow at
 * the origin, the wrist at y = 1 (the game stretches it to the real length each frame), +X the outer face (the back of the hand's side),
 * thickness in metres. side: 'L' or 'R'.
 */
export function modelForearm(name, side) {
  const u = unpacked(name), key = 'fore' + side; if (u[key]) return u[key]; const { n, pos, cloth, idx, S: { P } } = u, s = side === 'L' ? -1 : 1, o = {};
  const Sh = [s * P.sh[0], P.sh[1], P.sh[2] || 0], E = [s * P.el[0], P.el[1], P.el[2] || 0], W = [s * P.wr[0], P.wr[1], P.wr[2] || 0];
  const ey = new THREE.Vector3(W[0] - E[0], W[1] - E[1], W[2] - E[2]), L = ey.length(); ey.multiplyScalar(1 / L);
  const ex = new THREE.Vector3(s, 0, 0); ex.addScaledVector(ey, -ex.dot(ey)).normalize(); const ez = new THREE.Vector3().crossVectors(ex, ey);
  const map = new Int32Array(n).fill(-1), p2 = [], n2 = [], uv2 = [], v = new THREE.Vector3(); let count = 0;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (x * s < P.armGate || cloth[i] / 255 > 0.4) continue;
    const dU = segDist(x, y, z, Sh, E, o), dF = segDist(x, y, z, E, W, o), t = o.t; if (dF > dU || t > 1 || dF > 0.2) continue; // nearer the forearm than the upper arm, not past the wrist
    v.set(x - E[0], y - E[1], z - E[2]); p2.push(v.dot(ex), v.dot(ey) / L, v.dot(ez)); v.set(u.nrm[i * 3], u.nrm[i * 3 + 1], u.nrm[i * 3 + 2]); n2.push(v.dot(ex), v.dot(ey), v.dot(ez)); uv2.push(u.uv[i * 2], u.uv[i * 2 + 1]); map[i] = count++;
  }
  const ix = []; for (let t = 0; t < idx.length; t += 3) { const a = map[idx[t]], b = map[idx[t + 1]], c = map[idx[t + 2]]; if (a >= 0 && b >= 0 && c >= 0) ix.push(a, b, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv2, 2)); g.setIndex(ix); g.computeBoundingSphere(); g.userData.shared = true;
  u[key] = g; return g;
}
/** The model's material: its own texture, lit like the other heroes (a little of its colour always shows, so it never goes black in shade). */
export function modelMaterial(name, env) {
  const u = unpacked(name); let m = u.mats.get('lit');
  if (!m) { m = new THREE.MeshStandardMaterial({ map: u.tex, roughness: 0.62, metalness: 0.12, emissive: 0xffffff, emissiveMap: u.glow || u.tex, emissiveIntensity: u.glow ? 1.15 : 0.16, envMapIntensity: 0.7, side: THREE.DoubleSide }); /* both sides: the inside of the cloak shows when an arm lifts away from it */ m.name = 'model-' + name; u.mats.set('lit', m); }
  if (env && m.envMap !== env) { m.envMap = env; m.needsUpdate = true; }
  return m;
}

/** The colours read off the model's own texture: { navy, bronze, glow } as hex numbers (the game's hands and hammer are made to match). */
export function modelPalette(name) { const p = SOURCES[name] && SOURCES[name].pal; if (!p) return null; const hx = (c) => (c[0] << 16) | (c[1] << 8) | c[2]; return { navy: hx(p.navy), bronze: hx(p.bronze), glow: hx(p.glow) }; }

// ---- the visor. The file's own face is a blur a few texels across, so the game paints a sharp one on a patch lifted off the helm's front
// (the importer cut it out: `face`). The painting follows the player's reference picture of this model: a bronze ridge down the dome that
// meets a bronze V-shaped brow, two slanted eyes glowing in dark sockets under it, and bronze-edged cheek plates on a navy face.
const FACE_W = 512;
function paintFace(name) {
  if (SOURCES[name].face.visor) return paintExposed(name);
  const S = SOURCES[name], F = S.face, [x0, x1, y0, y1] = F.box, W = FACE_W, H = Math.round(W * (y1 - y0) / (x1 - x0)), pal = S.pal || {}, css = (c, k = 1) => `rgb(${Math.min(255, Math.round(c[0] * k))},${Math.min(255, Math.round(c[1] * k))},${Math.min(255, Math.round(c[2] * k))})`;
  const navy = pal.navy || [21, 28, 54], bz = pal.bronze || [186, 128, 56], gl = pal.glow || [73, 192, 255];
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, col = mk(), lit = mk(), c = col.getContext('2d'), e = lit.getContext('2d');
  const X = (x) => (x - x0) / (x1 - x0) * W, Y = (y) => (1 - (y - y0) / (y1 - y0)) * H;
  /** A closed shape from points given for the +x half; `both` draws it mirrored as well. */
  const poly = (g, pts, sx = 1) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(X(x * sx), Y(y)) : g.moveTo(X(x * sx), Y(y)))); g.closePath(); };
  const sym = (g, pts) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); for (let k = pts.length - 1; k >= 0; k--) g.lineTo(X(-pts[k][0]), Y(pts[k][1])); g.closePath(); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  // (the face plate itself is in the model's texture: the importer repaints it plain navy. Only the sharp features are painted here, on clear)
  const bronze = (ya, yb) => { const g = c.createLinearGradient(0, Y(ya), 0, Y(yb)); g.addColorStop(0, css(bz, 1.3)); g.addColorStop(0.5, css(bz, 1)); g.addColorStop(1, css(bz, 0.62)); return g; };
  const edge = () => { c.lineWidth = 3; c.strokeStyle = css(bz, 0.36); c.stroke(); };
  const line = (pts, w, k) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.lineWidth = w + 3; c.strokeStyle = css(bz, 0.4); c.stroke(); c.lineWidth = w; c.strokeStyle = css(bz, k); c.stroke(); };
  for (const sx of [1, -1]) {
    // a cheek plate: a lighter panel in a bronze edge, from beside the nose out and down toward the jaw
    poly(c, [[0.011, 0.598], [0.056, 0.629], [0.050, 0.590], [0.017, 0.561]], sx); c.fillStyle = css(navy, 2.1); c.fill(); c.lineWidth = 6; c.strokeStyle = css(bz, 0.42); c.stroke(); c.lineWidth = 3; c.strokeStyle = css(bz, 1.05); c.stroke();
    // the eye socket: a dark slot under the brow
    poly(c, [[0.004, 0.627], [0.058, 0.664], [0.060, 0.650], [0.024, 0.613], [0.006, 0.610]], sx); c.fillStyle = '#0a1024'; c.fill();
    // the eye: a leaf lying along under the brow, its point at the nose. The colour map holds it dim: the glow map lights it, so it shows as
    // the glow colour itself, not washed out (a lit, glowing part comes out twice as bright)
    const eye = (g) => { g.beginPath(); g.moveTo(X(0.012 * sx), Y(0.6215)); g.quadraticCurveTo(X(0.029 * sx), Y(0.6375), X(0.050 * sx), Y(0.6475)); g.quadraticCurveTo(X(0.037 * sx), Y(0.6245), X(0.012 * sx), Y(0.6215)); g.closePath(); };
    eye(c); c.fillStyle = css(gl, 0.42); c.fill();
    e.save(); e.shadowColor = css(gl, 0.9); e.shadowBlur = 7; eye(e); const eg = e.createLinearGradient(X(0.012 * sx), 0, X(0.050 * sx), 0); eg.addColorStop(0, css(gl, 1.12)); eg.addColorStop(1, css(gl, 0.86)); e.fillStyle = eg; e.fill(); e.restore();
  }
  line([[0, 0.612], [0, 0.546]], 3, 1.0); // a bronze seam down the nose to the chin
  // the bronze brow, a V from the middle up to the wings, and the ridge coming down the dome into it (ending in a point over the nose)
  sym(c, [[0, 0.652], [0.085, 0.704], [0.091, 0.686], [0, 0.628]]); c.fillStyle = bronze(0.70, 0.63); c.fill(); edge();
  c.beginPath(); c.moveTo(X(0.003), Y(0.644)); c.lineTo(X(0.083), Y(0.693)); c.moveTo(X(-0.003), Y(0.644)); c.lineTo(X(-0.083), Y(0.693)); c.lineWidth = 2; c.strokeStyle = css(bz, 1.55); c.stroke(); // a light line along the brow
  sym(c, [[0, 0.708], [0.0105, 0.708], [0.0105, 0.646], [0, 0.606]]); c.fillStyle = bronze(0.71, 0.60); c.fill(); edge();
  c.beginPath(); c.moveTo(X(0), Y(0.708)); c.lineTo(X(0), Y(0.612)); c.lineWidth = 2.5; c.strokeStyle = css(bz, 1.6); c.stroke();
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const em = new THREE.CanvasTexture(lit); em.colorSpace = THREE.SRGBColorSpace;
  return { map, em };
}
/**
 * Redline's face with the visor off (0.16): what the game shows over his model's own visor while he is Unleashed. A dark recessed
 * plate with two eyes burning red-orange, white-hot in the middle. Solid: it covers the visor's triangles completely.
 */
function paintExposed(name) {
  const S = SOURCES[name], F = S.face, [x0, x1, y0, y1] = F.box, W = 256, H = Math.round(W * (y1 - y0) / (x1 - x0)), gl = (S.pal && S.pal.glow) || [255, 74, 28];
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, col = mk(), lit = mk(), c = col.getContext('2d'), e = lit.getContext('2d'), X = (x) => (x - x0) / (x1 - x0) * W, Y = (y) => (1 - (y - y0) / (y1 - y0)) * H;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#161a24'); g.addColorStop(1, '#07090d'); c.fillStyle = g; c.fillRect(0, 0, W, H); e.fillStyle = '#000000'; e.fillRect(0, 0, W, H);
  c.strokeStyle = '#03040a'; c.lineWidth = 3; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(X(k * 0.012), Y(0.64)); c.lineTo(X(k * 0.012), Y(0.6)); c.stroke(); } // a grille where a mouth would be
  const ey = 0.7; for (const sx of [1, -1]) for (const q of [c, e]) { q.save(); q.translate(X(sx * 0.034), Y(ey)); q.rotate(-sx * 0.22); q.scale(1, 0.5); const r = W * 0.15, rg = q.createRadialGradient(0, 0, 1, 0, 0, r); rg.addColorStop(0, '#fff6e0'); rg.addColorStop(0.35, `rgb(${gl[0]},${Math.min(255, gl[1] + 70)},${gl[2] + 20})`); rg.addColorStop(0.75, `rgb(${gl[0]},${gl[1]},${gl[2]})`); rg.addColorStop(1, 'rgba(120,20,5,0)'); q.fillStyle = rg; q.beginPath(); q.arc(0, 0, r, 0, 6.283); q.fill(); q.restore(); }
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace; const em = new THREE.CanvasTexture(lit); em.colorSpace = THREE.SRGBColorSpace; return { map, em };
}
/** The face piece that comes off (Redline's visor), as a mesh by itself for the hand that pulled it: its own middle at the origin, facing -Z, in the model's own texture. Null if this model has none. */
export function modelVisor(name, env) {
  const u = unpacked(name), F = u.S.face; if (!F || !F.visor) return null;
  if (!u.visorGeo) { const P = new Float32Array(bytes(F.pos).buffer), n8 = new Int8Array(bytes(F.nrm).buffer), muv = new Uint16Array(bytes(F.visor.muv).buffer), idx = new Uint16Array(bytes(F.idx).buffer), sel = new Uint16Array(bytes(F.visor.sel).buffer), pos = [], nrm = [], uv = [], c = [0, 0, 0];
    for (const t of sel) for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k]; pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nrm.push(n8[i * 3] / 127, n8[i * 3 + 1] / 127, n8[i * 3 + 2] / 127); uv.push(muv[i * 2] / 65535, muv[i * 2 + 1] / 65535); for (let a = 0; a < 3; a++) c[a] += P[i * 3 + a]; }
    const n = pos.length / 3; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] -= c[a] / n;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeBoundingSphere(); g.userData.shared = true; u.visorGeo = g; }
  const m = new THREE.Mesh(u.visorGeo, modelMaterial(name, env)); m.name = 'visor'; m.frustumCulled = false; return m;
}
/** The visor patch as a mesh bound to the head bone (ids.head). Shared geometry and material; null if the model has no face patch. */
export function modelFace(name, ids, env) {
  if (OWN_FACE.has(name)) return null;
  const u = unpacked(name), F = u.S.face; if (!F || typeof document === 'undefined') return null;
  if (!u.faceGeo) { const pos = new Float32Array(bytes(F.pos).buffer), n8 = new Int8Array(bytes(F.nrm).buffer), uv16 = new Uint16Array(bytes(F.uv).buffer), idx = new Uint16Array(bytes(F.idx).buffer), n = F.verts;
    const nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) nrm[i * 3 + k] = n8[i * 3 + k] / 127; uv[i * 2] = uv16[i * 2] / 65535; uv[i * 2 + 1] = uv16[i * 2 + 1] / 65535; si[i * 4] = ids.head; sw[i * 4] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); let ix = idx; if (F.visor) { const sel = new Uint16Array(bytes(F.visor.sel).buffer); ix = new Uint16Array(sel.length * 3); sel.forEach((t, k) => { ix[k * 3] = idx[t * 3]; ix[k * 3 + 1] = idx[t * 3 + 1]; ix[k * 3 + 2] = idx[t * 3 + 2]; }); } // (a model with a face piece that comes off: the patch is just that piece)
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.userData.shared = true; g.userData.box = F.box; u.faceGeo = g;
    const t = paintFace(name), solid = !!F.visor; u.faceMat = new THREE.MeshStandardMaterial({ map: t.map, emissive: 0xffffff, emissiveMap: t.em, emissiveIntensity: solid ? 1.6 : 1.0, roughness: 0.5, metalness: 0.25, envMapIntensity: 0.7, transparent: !solid, alphaTest: solid ? 0 : 0.03, depthWrite: solid, side: solid ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); u.faceMat.name = 'model-face-' + name; }
  if (env && u.faceMat.envMap !== env) { u.faceMat.envMap = env; u.faceMat.needsUpdate = true; }
  return { geometry: u.faceGeo, material: u.faceMat, hidden: !!F.visor }; // hidden: only shown when the game says so (Redline, Unleashed)
}
