// Smooth sculpted characters. A body (torso, neck, shoulders and arms) and a head (face, mask, hood or helmet) are each modelled as a
// signed-distance shape: ellipsoids, capsules and rings blended with smooth unions and carved with smooth cuts, like clay. Each is turned
// into a mesh with surface nets (the head on a finer grid, so faces keep their noses, lips and eye sockets), given smooth normals from the
// shape itself, painted region by region (suit, trims, belt, skin, hair, mask, eye surrounds, glowing seams...) and skinned to the skeleton
// with weights blended across the joints, so shoulders and elbows bend smoothly. Hands, eyes, emblems, capes and props are separate parts.
import * as THREE from 'three';

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
// cheap smooth 3D value noise (for stone skin, fur, stubble and worn leather)
const hsh = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t, c = (dx, dy, dz) => hsh(ix + dx, iy + dy, iz + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
const fbm3 = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.1;

// ---------------------------------------------------------------------------------------------------------------- primitives
// Each primitive: t (type), parameters, k (how softly it blends in), m (paint region), sub (carves instead of adds), mir (also on the left).
// They are applied in order, so a cut only removes what came before it and later shapes can fill it again.
const E = (c, r, k, m, o = {}) => ({ t: 'E', c, r, k, m, ...o });                        // ellipsoid: centre, radii
const C = (a, b, ra, rb, k, m, o = {}) => ({ t: 'C', a, b, ra, rb, k, m, ...o });        // tapered capsule a->b
const RING = (c, rx, rz, r, k, m, o = {}) => ({ t: 'R', c, rx, rz, r, k, m, ...o });     // horizontal (elliptical) ring: belts, collars, cuffs
function dPrim(P, x, y, z) {
  if (P.t === 'E') { const qx = (x - P.c[0]) / P.r[0], qy = (y - P.c[1]) / P.r[1], qz = (z - P.c[2]) / P.r[2], k0 = Math.sqrt(qx * qx + qy * qy + qz * qz), k1 = Math.sqrt((qx / P.r[0]) ** 2 + (qy / P.r[1]) ** 2 + (qz / P.r[2]) ** 2); return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(P.r[0], P.r[1], P.r[2]); }
  if (P.t === 'C') { const ax = P.a[0], ay = P.a[1], az = P.a[2], bx = P.b[0] - ax, by = P.b[1] - ay, bz = P.b[2] - az, px = x - ax, py = y - ay, pz = z - az, L = bx * bx + by * by + bz * bz; const t = clamp01(L > 0 ? (px * bx + py * by + pz * bz) / L : 0); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (P.ra + (P.rb - P.ra) * t); }
  const dx = x - P.c[0], dy = y - P.c[1], dz = z - P.c[2], q = Math.hypot(dx / P.rx, dz / P.rz); return Math.hypot((q - 1) * Math.min(P.rx, P.rz), dy) - P.r;
}
function bounds(P) {
  const k = P.k + 0.02; if (P.t === 'E') return [P.c[0] - P.r[0] - k, P.c[1] - P.r[1] - k, P.c[2] - P.r[2] - k, P.c[0] + P.r[0] + k, P.c[1] + P.r[1] + k, P.c[2] + P.r[2] + k];
  if (P.t === 'C') { const r = Math.max(P.ra, P.rb) + k; return [Math.min(P.a[0], P.b[0]) - r, Math.min(P.a[1], P.b[1]) - r, Math.min(P.a[2], P.b[2]) - r, Math.max(P.a[0], P.b[0]) + r, Math.max(P.a[1], P.b[1]) + r, Math.max(P.a[2], P.b[2]) + r]; }
  return [P.c[0] - P.rx - P.r - k, P.c[1] - P.r - k, P.c[2] - P.rz - P.r - k, P.c[0] + P.rx + P.r + k, P.c[1] + P.r + k, P.c[2] + P.rz + P.r + k];
}
const mirror = (P) => { const f = (v) => [-v[0], v[1], v[2]]; const Q = { ...P, mir: false }; if (Q.c) Q.c = f(Q.c); if (Q.a) { Q.a = f(Q.a); Q.b = f(Q.b); } return Q; };
const list = () => { const L = []; L.add = (p) => { L.push(p); if (p.mir) L.push(mirror(p)); }; return L; };
/** Primitive makers in head space: origin at the head centre, scaled by hs (faces are designed once at a neutral size). */
function headKit(hy, hs) {
  const T = (v) => [v[0] * hs, hy + v[1] * hs, v[2] * hs], S = (r) => r.map((q) => q * hs);
  return { E: (c, r, k, m, o) => E(T(c), S(r), k * hs, m, o), C: (a, b, ra, rb, k, m, o) => C(T(a), T(b), ra * hs, rb * hs, k * hs, m, o), R: (c, rx, rz, r, k, m, o) => RING(T(c), rx * hs, rz * hs, r * hs, k * hs, m, o) };
}

// ---------------------------------------------------------------------------------------------------------------- heads
/** Eye positions in head space for each costume (rig.js puts the lenses there): [x, y] of the right eye, and the lens shape. */
export function eyeLayout(look, mk) {
  if (mk) return { x: 0.044, y: 0.014, kind: 'monkey' };
  if (look.aether) return { x: 0.034, y: 0.007, kind: 'hex', w: 0.036, h: 0.024, tilt: 0.1 };
  if (look.knight) return { x: 0.034, y: 0.008, kind: 'eye', w: 0.036, h: 0.014, tilt: 0.32, fire: true };
  if (look.runner) return { x: 0.036, y: 0.012, kind: 'lens', w: 0.05, h: 0.034, tilt: 0.3, frame: true };
  if (look.storm) return { x: 0.03, y: 0.004, kind: 'eye', w: 0.03, h: 0.012, tilt: 0.3, fire: true };
  if (look.golem) return { x: 0.035, y: 0.007, kind: 'eye', w: 0.032, h: 0.0145, tilt: 0.28, fire: true };
  if (look.boar) return { x: 0.035, y: 0.009, kind: 'eye', w: 0.033, h: 0.0155, tilt: 0.3, human: true, iris: 0xffb040 };
  // 0.28: the seven new heroes
  if (look.rift) return { x: 0.034, y: 0.006, kind: 'eye', w: 0.036, h: 0.012, tilt: 0.5, fire: true };
  if (look.warden) return { x: 0.034, y: 0.008, kind: 'eye', w: 0.03, h: 0.011, tilt: 0.1, fire: true };
  if (look.weaver) return { x: 0.034, y: 0.009, kind: 'eye', w: 0.034, h: 0.016, tilt: 0.34, human: true, iris: 0xff2a4a };
  if (look.lynx) return { x: 0.038, y: 0.012, kind: 'eye', w: 0.034, h: 0.018, tilt: 0.45, human: true, iris: 0xffb02e };
  if (look.merc) return { x: 0.033, y: 0.006, kind: 'hex', w: 0.04, h: 0.018, tilt: 0.0 };
  if (look.voidf) return { x: 0.04, y: 0.02, kind: 'eye', w: 0.036, h: 0.013, tilt: 0.6, fire: true };
  if (look.wraith) return { x: 0.03, y: 0.004, kind: 'eye', w: 0.028, h: 0.016, tilt: 0.2, fire: true };
  return { x: 0.035, y: 0.011, kind: 'lens', w: 0.042, h: 0.024, tilt: 0.3, frame: true };
}
/** A face: cranium, jaw, chin, cheekbones, brow, nose, ears, eye sockets and (optionally) lips. o.m / o.low = regions of the upper / lower face. */
function faceBase(h, add, o = {}) {
  const fm = o.m || 'mask', lo = o.low || fm, jaw = o.jaw || 1, nose = o.nose || 1, brow = o.brow || 0.016;
  add(h.E([0, 0.018, 0.012], [0.083, 0.095, 0.094], 0.03, fm));                                   // cranium
  add(h.E([0, -0.036, -0.02], [0.066 * jaw, 0.058, 0.07], 0.035, lo));                            // face and jaw
  add(h.E([0, -0.084, -0.056], [0.03 * jaw, 0.024, 0.026], 0.025, lo));                           // chin
  add(h.E([0.046, -0.004, -0.066], [0.026 * jaw, 0.02, 0.018], 0.02, fm, { mir: true }));          // cheekbones
  add(h.C([-0.046, 0.03, -0.08], [0.046, 0.03, -0.08], brow, brow, 0.022, fm));                   // brow ridge
  add(h.C([0, 0.012, -0.088], [0, -0.02, -0.1], 0.011 * nose, 0.014 * nose, 0.012, fm));          // nose
  add(h.E([0.014, -0.024, -0.091], [0.011 * nose, 0.009, 0.01], 0.008, fm, { mir: true }));       // nostril wings
  add(h.E([0.083, 0.0, 0.01], [0.012, 0.028, 0.018], 0.012, fm, { mir: true }));                  // ears
  if (o.socket !== false) add(h.E([0.034, 0.008, -0.091], [0.022, 0.013, 0.016], 0.012, o.socket || fm, { mir: true, sub: true })); // eye sockets
  if (o.mouth) mouth(h, add);
}
const mouth = (h, add) => { add(h.E([0, -0.05, -0.086], [0.024, 0.01, 0.013], 0.008, 'lip')); add(h.C([-0.02, -0.053, -0.099], [0.02, -0.053, -0.099], 0.0028, 0.0028, 0.003, 'mouth', { sub: true })); };

function heroHead(look, P, giant) {
  const L = list(), add = L.add, hs = giant ? 1.04 : 1.12, h = headKit(P.headC, hs);
  if (look.runner) { // a pointed hood open at the face, a full mask inside it
    add(h.E([0, 0.026, 0.022], [0.101, 0.116, 0.11], 0.02, 'trim'));
    add(h.C([0, 0.1, 0.048], [0, 0.152, 0.104], 0.042, 0.006, 0.03, 'trim'));
    add(h.E([0, -0.006, -0.098], [0.069, 0.092, 0.07], 0.016, 'trim', { sub: true }));
    faceBase(h, add, { socket: false });
  } else if (look.aether) { // a fully enclosed helmet: a smooth shell, a dark glass face with two glowing eyes, a brow ridge, a chin guard and ear discs
    add(h.E([0, 0.022, 0.01], [0.093, 0.106, 0.104], 0.012, 'suit'));
    add(h.E([0, -0.04, -0.046], [0.07, 0.056, 0.06], 0.02, 'suit'));                   // jaw armour
    add(h.E([0, 0.006, -0.064], [0.08, 0.034, 0.044], 0.01, 'dark'));                   // a dark glass visor band across the eyes
    add(h.E([0, -0.078, -0.078], [0.04, 0.024, 0.024], 0.012, 'trim'));                 // chin guard
    add(h.C([0, 0.11, -0.03], [0, 0.07, -0.088], 0.012, 0.009, 0.02, 'trim'));          // a raised centre ridge down the forehead
    add(h.E([0.094, -0.004, 0.008], [0.016, 0.038, 0.038], 0.012, 'trim2', { mir: true }));
  } else if (look.storm) { // after the player's own model: a closed navy helm, a bronze ridge over the crown, a dark T-shaped face with glowing eyes edged in bronze, and big bronze wings
    add(h.E([0, 0.024, 0.012], [0.095, 0.11, 0.104], 0.012, 'suit'));                     // the helm
    add(h.E([0, -0.04, -0.04], [0.072, 0.066, 0.066], 0.02, 'suit'));                     // cheek and jaw guards
    add(h.E([0, 0.002, -0.1], [0.05, 0.024, 0.02], 0.008, 'dark', { sub: true }));       // the visor: a dark slit across the eyes
    { const pt = (a) => [0, 0.024 + 0.111 * Math.cos(a), 0.012 - 0.105 * Math.sin(a)]; // a bronze ridge over the crown, from the brow to the nape, riding the helm
      for (let k = 0; k < 10; k++) { const a0 = -1.05 + k * 0.21, a1 = a0 + 0.21; add(h.C(pt(a0), pt(a1), 0.0095, 0.0095, 0.006, 'trim')); } }
    add(h.C([-0.052, 0.044, -0.088], [0.052, 0.044, -0.088], 0.0075, 0.0075, 0.006, 'trim')); // bronze brow edge over the opening
    add(h.C([0, 0.04, -0.094], [0, -0.085, -0.094], 0.0075, 0.005, 0.005, 'trim'));       // a bronze nasal bar from the brow down to the chin
    add(h.C([0.05, -0.03, -0.07], [0.006, -0.1, -0.088], 0.0055, 0.0055, 0.005, 'trim', { mir: true })); // ...and a bronze edge along each cheek guard, meeting at the chin
    for (const sd of [-1, 1]) { // wings standing up from the temples: three feathers a side, one behind the other, over a round bronze boss
      add(h.E([sd * 0.095, 0.03, 0.006], [0.013, 0.032, 0.034], 0.008, 'trim'));
      add(h.C([sd * 0.094, 0.04, -0.006], [sd * 0.126, 0.262, 0.004], 0.027, 0.006, 0.014, 'trim2'));
      add(h.C([sd * 0.096, 0.03, 0.022], [sd * 0.134, 0.222, 0.05], 0.025, 0.006, 0.014, 'trim2'));
      add(h.C([sd * 0.098, 0.018, 0.046], [sd * 0.14, 0.168, 0.094], 0.021, 0.005, 0.012, 'trim2'));
    }
  } else if (look.golem) { // a brute: heavy brow, broad nose and jaw, deep-set eyes
    faceBase(h, add, { m: 'skin', low: 'skin', socket: 'dark', jaw: 1.28, nose: 1.35, brow: 0.025, mouth: true });
    add(h.C([-0.06, 0.03, -0.074], [0.06, 0.03, -0.074], 0.022, 0.022, 0.02, 'skin'));
  } else if (look.knight) { // the player's own drawing: a closed helm, red over the crown, a blue mask that narrows to a point at the chin, square ear blocks
    faceBase(h, add, { m: 'mask', low: 'skin', socket: false, nose: 0.7 });
    add(h.E([0, 0.05, 0.016], [0.095, 0.086, 0.103], 0.012, 'trim'));                     // the red crown
    add(h.E([0, 0.004, -0.062], [0.083, 0.044, 0.05], 0.012, 'mask'));                    // the mask across the eyes
    add(h.E([0, -0.05, -0.074], [0.03, 0.056, 0.03], 0.014, 'mask'));                     // and down over the nose to the chin
    add(h.E([0.096, 0.0, 0.004], [0.02, 0.034, 0.03], 0.006, 'trim2', { mir: true }));    // ear blocks
  } else if (look.boar) { // a leather cowl over the upper face, an uncovered jaw with sideburns and stubble
    faceBase(h, add, { m: 'mask', low: 'skin', socket: 'dark', jaw: 1.1, mouth: true });
    add(h.E([0, 0.04, 0.016], [0.091, 0.092, 0.1], 0.014, 'mask'));
    add(h.E([0.072, -0.034, -0.026], [0.016, 0.04, 0.03], 0.016, 'hair', { mir: true }));
  } else if (look.rift) { // Rift Runner: a smooth cowl with a pale face plate, two long fins swept back from the temples and a glowing crest between them
    faceBase(h, add, { socket: false, nose: 0.55 });
    add(h.E([0, 0.034, 0.022], [0.092, 0.102, 0.106], 0.014, 'suit'));
    add(h.E([0, -0.022, -0.074], [0.058, 0.066, 0.04], 0.014, 'mask'));
    for (const sd of [-1, 1]) { add(h.C([sd * 0.072, 0.052, 0.0], [sd * 0.108, 0.118, 0.19], 0.024, 0.004, 0.014, 'trim')); add(h.C([sd * 0.082, 0.0, 0.02], [sd * 0.1, 0.03, 0.13], 0.014, 0.003, 0.01, 'trim')); }
    add(h.C([0, 0.118, -0.03], [0, 0.142, 0.17], 0.013, 0.003, 0.012, 'glow'));
  } else if (look.warden) { // Mystic Warden: a deep rounded hood over a smooth mask, and a ring of light standing behind the head
    add(h.E([0, 0.03, 0.03], [0.108, 0.118, 0.12], 0.02, 'cape'));
    add(h.E([0, -0.012, -0.1], [0.07, 0.088, 0.07], 0.016, 'cape', { sub: true }));
    faceBase(h, add, { m: 'trim2', low: 'trim2', socket: 'dark', nose: 0.6 });
    add(h.E([0, 0.062, -0.07], [0.016, 0.022, 0.012], 0.006, 'glow'));                    // a gem set in the brow
    for (let k = 0; k < 16; k++) { const a0 = k / 16 * 6.2832, a1 = (k + 1) / 16 * 6.2832, R = 0.19; add(h.C([Math.cos(a0) * R, 0.03 + Math.sin(a0) * R, 0.135], [Math.cos(a1) * R, 0.03 + Math.sin(a1) * R, 0.135], 0.008, 0.008, 0.004, 'glow')); }
    for (let k = 0; k < 4; k++) { const a0 = k / 4 * 6.2832 + 0.785; add(h.C([Math.cos(a0) * 0.19, 0.03 + Math.sin(a0) * 0.19, 0.135], [Math.cos(a0) * 0.235, 0.03 + Math.sin(a0) * 0.235, 0.135], 0.009, 0.003, 0.004, 'trim')); }
  } else if (look.weaver) { // Chaos Weaver: an open face, long hair swept to one side and down her back, three shards of light floating over her brow
    faceBase(h, add, { m: 'skin', low: 'skin', socket: 'skin', jaw: 0.88, nose: 0.8, brow: 0.012, mouth: true });
    add(h.E([0, 0.052, 0.024], [0.094, 0.088, 0.104], 0.016, 'hair'));
    add(h.E([0.05, 0.03, -0.05], [0.05, 0.06, 0.04], 0.02, 'hair'));                       // a sweep of hair across one temple
    add(h.C([0.03, 0.0, 0.085], [0.07, -0.23, 0.1], 0.06, 0.03, 0.03, 'hair')); add(h.C([-0.04, 0.0, 0.085], [-0.05, -0.2, 0.11], 0.055, 0.026, 0.03, 'hair'));
    add(h.C([0.086, 0.02, 0.0], [0.1, -0.17, 0.02], 0.026, 0.012, 0.016, 'hair'));
    for (let k = -1; k <= 1; k++) add(h.C([k * 0.04, 0.132 - Math.abs(k) * 0.012, -0.06], [k * 0.05, 0.178 - Math.abs(k) * 0.03, -0.066], 0.011, 0.002, 0.003, 'glow'));
  } else if (look.lynx) { // Shadowclaw: the head of a pale mountain cat: fur all over, a short muzzle, low round ears set wide with dark tips, a ruff along the jaw, a dark stripe over the crown
    faceBase(h, add, { m: 'fur', low: 'fur', socket: 'dark', nose: 0.75, jaw: 1.08 });
    add(h.E([0, 0.03, 0.016], [0.092, 0.094, 0.103], 0.016, 'fur'));
    add(h.E([0, -0.04, -0.086], [0.04, 0.03, 0.034], 0.018, 'fur')); add(h.E([0, -0.022, -0.118], [0.012, 0.008, 0.008], 0.004, 'dark')); // muzzle and nose
    add(h.C([0, 0.11, -0.05], [0, 0.09, 0.1], 0.02, 0.016, 0.012, 'suit'));                 // the stripe
    for (const sd of [-1, 1]) { add(h.C([sd * 0.07, 0.07, 0.02], [sd * 0.118, 0.135, 0.03], 0.036, 0.02, 0.018, 'fur')); add(h.E([sd * 0.124, 0.146, 0.03], [0.016, 0.018, 0.012], 0.006, 'suit'));
      add(h.C([sd * 0.06, -0.03, -0.03], [sd * 0.125, -0.075, 0.0], 0.032, 0.008, 0.016, 'fur')); add(h.C([sd * 0.06, -0.05, -0.03], [sd * 0.105, -0.115, 0.0], 0.026, 0.006, 0.014, 'fur')); add(h.E([sd * 0.062, 0.046, -0.07], [0.012, 0.03, 0.008], 0.006, 'suit')); }
  } else if (look.merc) { // Chaos Mercenary: a round helmet, one side in a second colour, a dark visor band, a fan crest from brow to nape and a knotted bandana behind
    add(h.E([0, 0.022, 0.01], [0.094, 0.106, 0.104], 0.012, 'suit'));
    add(h.E([0, -0.04, -0.046], [0.07, 0.056, 0.06], 0.02, 'suit'));
    add(h.E([-0.036, 0.02, 0.008], [0.064, 0.11, 0.108], 0.008, 'trim'));                 // the left half, in the second colour
    add(h.E([0, 0.006, -0.066], [0.082, 0.026, 0.044], 0.008, 'dark'));
    for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.42; add(h.C([0, 0.024 + 0.1 * Math.cos(a), 0.01 + 0.1 * Math.sin(a)], [0, 0.024 + (0.165 - Math.abs(k - 3) * 0.012) * Math.cos(a), 0.01 + (0.165 - Math.abs(k - 3) * 0.012) * Math.sin(a)], 0.012, 0.004, 0.006, 'trim2')); }
    add(h.C([0.03, 0.0, 0.1], [0.07, -0.1, 0.16], 0.016, 0.006, 0.008, 'trim2')); add(h.C([0.01, 0.0, 0.1], [0.02, -0.13, 0.15], 0.014, 0.005, 0.008, 'trim2'));
  } else if (look.voidf) { // Voidfang: no face. A heavy smooth dome sunk between the shoulders, a crown of back-curving horns of its own flesh, tusks up from the jaw
    add(h.E([0, 0.01, 0.0], [0.108, 0.1, 0.112], 0.03, 'suit'));
    add(h.E([0, -0.05, -0.04], [0.086, 0.05, 0.07], 0.03, 'suit'));
    add(h.E([0, -0.03, -0.106], [0.05, 0.012, 0.02], 0.006, 'dark', { sub: true }));       // the mouth: a dark seam
    for (const sd of [-1, 1]) { add(h.C([sd * 0.03, -0.045, -0.1], [sd * 0.038, 0.0, -0.118], 0.008, 0.002, 0.003, 'trim'));
      add(h.C([sd * 0.05, 0.08, 0.0], [sd * 0.1, 0.19, 0.1], 0.026, 0.004, 0.014, 'suit')); add(h.C([sd * 0.085, 0.03, 0.03], [sd * 0.17, 0.09, 0.14], 0.022, 0.004, 0.014, 'suit'));
      add(h.E([sd * 0.1, 0.19, 0.1], [0.008, 0.012, 0.008], 0.004, 'glow')); add(h.E([sd * 0.17, 0.09, 0.14], [0.008, 0.01, 0.008], 0.004, 'glow')); }
    add(h.C([0, 0.1, 0.02], [0, 0.2, 0.15], 0.026, 0.004, 0.014, 'suit')); add(h.E([0, 0.2, 0.15], [0.008, 0.012, 0.008], 0.004, 'glow'));
  } else if (look.wraith) { // Inferno Wraith: an iron lantern for a head. Thick bars round a burning core, an iron cap with a ring, fire standing out of the top
    add(h.E([0, 0.0, 0.0], [0.07, 0.082, 0.07], 0.008, 'glow'));
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * 6.2832, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09; add(h.C([x, -0.09, z], [x, 0.09, z], 0.012, 0.012, 0.004, 'trim')); }
    add(h.R([0, -0.092, 0], 0.092, 0.092, 0.018, 0.006, 'trim')); add(h.R([0, 0.092, 0], 0.092, 0.092, 0.018, 0.006, 'trim')); add(h.E([0, -0.108, 0], [0.085, 0.02, 0.085], 0.006, 'trim'));
    add(h.E([0, 0.124, 0], [0.082, 0.034, 0.082], 0.008, 'trim')); add(h.R([0, 0.172, 0], 0.024, 0.024, 0.007, 0.003, 'trim2'));
    for (const q of [[0.03, 0.23, -0.02, 0.018], [-0.035, 0.26, 0.01, 0.016], [0.0, 0.3, 0.03, 0.014], [0.04, 0.2, 0.04, 0.014]]) add(h.C([q[0] * 0.6, 0.15, q[2] * 0.6], [q[0], q[1], q[2]], q[3], 0.002, 0.006, 'glow'));
  } else faceBase(h, add, { socket: false });
  return { prims: L, hs };
}
function monkeyHead(P) {
  const L = list(), add = L.add, h = headKit(P.headC, 1);
  add(h.E([0, 0.01, 0.012], [0.165, 0.152, 0.16], 0.04, 'fur'));                                   // big round head
  add(h.E([0, -0.018, -0.092], [0.12, 0.09, 0.08], 0.03, 'face'));                                 // face
  add(h.C([-0.074, 0.054, -0.13], [0.074, 0.054, -0.13], 0.026, 0.026, 0.03, 'brow'));             // heavy brow
  add(h.E([0, -0.056, -0.138], [0.088, 0.062, 0.062], 0.035, 'face'));                             // muzzle
  add(h.E([0.162, 0.0, 0.0], [0.032, 0.046, 0.03], 0.02, 'face', { mir: true }));                  // ears
  add(h.E([0.044, 0.014, -0.158], [0.027, 0.021, 0.02], 0.012, 'face', { mir: true, sub: true }));  // eye sockets
  add(h.E([0.022, -0.034, -0.198], [0.012, 0.008, 0.012], 0.006, 'dark', { mir: true, sub: true })); // nostrils
  add(h.C([-0.046, -0.088, -0.186], [0.046, -0.088, -0.186], 0.006, 0.006, 0.006, 'dark', { sub: true })); // mouth
  return { prims: L, hs: 1 };
}

// ---------------------------------------------------------------------------------------------------------------- bodies
/**
 * The body primitives for one character (no head). P = joint heights (rig.js BODY_P), bw = build width, look = costume tokens, mk = the monkey.
 */
function bodyPrims(P, bw, look, mk) {
  const L = list(), add = L.add; const sh = [P.sh[0], P.sh[1], 0], el = [P.el[0], P.el[1], 0.015], wr = [P.wr[0], P.wr[1], 0];
  const giant = look.golem, slim = look.runner || look.rift || look.weaver, B = bw, mus = giant ? 1.35 : look.voidf ? 1.25 : slim ? 0.85 : 1;
  if (mk) { // the monkey: a round furry gorilla bust with long arms
    add(E([0, 0.06, 0], [0.17, 0.1, 0.14], 0.06, 'fur')); add(E([0, 0.2, 0.01], [0.2, 0.15, 0.16], 0.07, 'fur')); add(E([0, 0.33, 0.01], [0.23, 0.13, 0.17], 0.07, 'fur'));
    add(E([0, 0.22, -0.11], [0.13, 0.13, 0.06], 0.05, 'face')); // the light chest and belly
    add(E([0.2, 0.41, 0.01], [0.11, 0.08, 0.11], 0.06, 'fur', { mir: true }));
    add(C([0, 0.4, 0.02], [0, 0.48, 0.0], 0.08, 0.08, 0.05, 'fur'));
    add(C(sh, el, 0.075, 0.06, 0.04, 'fur', { mir: true })); add(C(el, wr, 0.062, 0.05, 0.035, 'fur', { mir: true }));
    return L;
  }
  // torso: pelvis, belly, ribcage, chest, back, pecs, abs, traps, deltoids
  add(E([0, 0.04, 0], [0.15 * B, 0.08, 0.11 * B], 0.07, giant ? 'pants' : 'suit'));
  add(E([0, 0.15, 0.005], [0.135 * B, 0.1, 0.1 * B], 0.07, 'suit'));
  add(E([0, 0.33, 0.005], [0.18 * B, 0.16, 0.125 * B], 0.08, 'suit'));
  add(E([0.11 * B, 0.33, 0.035], [0.075 * B, 0.13, 0.075 * B], 0.05, 'suit', { mir: true })); // lats
  add(E([0.075 * B, 0.405, -0.085 * B], [0.085 * B * mus, 0.062 * mus, 0.05 * mus], 0.045, 'suit', { mir: true })); // pecs
  for (let r = 0; r < 3; r++) add(E([0.036 * B, 0.14 + r * 0.055, -0.093 * B], [0.034 * B, 0.026, giant ? 0.028 : 0.018], 0.02, 'suit', { mir: true })); // abs
  add(C([0, 0.5, 0.025], [0.2 * B, 0.47, 0.02], 0.05 * B * mus, 0.035 * B, 0.05, 'suit', { mir: true })); // trapezius
  add(E([sh[0] + 0.005, sh[1] - 0.005, 0], [0.072 * B * mus, 0.07 * mus, 0.072 * B * mus], 0.05, 'suit', { mir: true })); // deltoid
  // arms: tapered, with biceps and a forearm swell (the forearm is the glove or bracer)
  add(C(sh, el, 0.056 * B * mus, 0.043 * B * mus, 0.04, 'suit', { mir: true }));
  add(E([sh[0] + (el[0] - sh[0]) * 0.45, sh[1] + (el[1] - sh[1]) * 0.45, -0.018], [0.045 * B * mus, 0.06 * mus, 0.045 * mus], 0.03, 'suit', { mir: true }));
  add(C(el, wr, 0.046 * B * mus, 0.034 * B * mus, 0.035, 'glove', { mir: true }));
  add(E([el[0] + (wr[0] - el[0]) * 0.28, el[1] + (wr[1] - el[1]) * 0.28, el[2]], [0.047 * B * mus, 0.055, 0.044 * mus], 0.03, 'glove', { mir: true }));
  add(RING([wr[0], wr[1] + 0.028, 0.002], 0.036 * B * mus, 0.034 * mus, 0.009, 0.008, 'cuff', { mir: true })); // cuff at the wrist
  // neck (enters the head from below)
  add(C([0, 0.47, 0.012], [0, P.head + 0.03, 0.0], giant ? 0.085 : 0.052, giant ? 0.075 : 0.048, 0.05, giant ? 'skin' : look.storm ? 'dark' : look.knight ? 'coal' : look.boar || look.weaver ? 'skin' : look.wraith ? 'trim' : look.lynx ? 'fur' : 'suit'));
  // belt and buckle (the giant wears trousers with a rope belt)
  if (giant) add(RING([0, 0.08, 0.0], 0.152 * B, 0.112 * B, 0.024, 0.02, 'belt'));
  else { add(RING([0, 0.068, 0.0], 0.138 * B, 0.1 * B, 0.02, 0.012, 'belt')); add(E([0, 0.068, -0.118 * B], [0.034, 0.026, 0.012], 0.006, 'buckle')); }
  // costume shapes
  if (look.aether) add(RING([0, 0.505, 0.014], 0.075, 0.064, 0.016, 0.014, 'trim')); // collar
  if (look.knight) { add(RING([0, 0.492, 0.016], 0.15 * B, 0.112 * B, 0.03, 0.03, 'coal')); add(E([0, 0.462, -0.085 * B], [0.07 * B, 0.03, 0.04], 0.02, 'coal')); } // a wide dark collar dipping to a point at the front
  if (look.storm) { // a white fur collar, a red shoulder cape edged with white fur and held by two bronze discs, a bronze belt with a knot-work plate
    add(RING([0, 0.492, 0.02], 0.15 * B, 0.116 * B, 0.044, 0.04, 'fur'));
    add(E([sh[0] - 0.012, sh[1] + 0.04, 0.02], [0.104 * B, 0.058, 0.108 * B], 0.03, 'cape', { mir: true }));   // the cape over each shoulder
    add(E([0, 0.41, 0.1 * B], [0.205 * B, 0.1, 0.092], 0.03, 'cape'));                                          // ...and across the upper back, standing proud of the long cape
    add(C([0.185 * B, 0.33, 0.1 * B], [0.1 * B, 0.312, 0.178 * B], 0.03, 0.03, 0.012, 'fur', { mir: true }));    // the fur along its lower edge
    add(C([-0.1 * B, 0.312, 0.178 * B], [0.1 * B, 0.312, 0.178 * B], 0.03, 0.03, 0.012, 'fur'));
    add(E([0.085 * B, 0.462, -0.112 * B], [0.026, 0.026, 0.014], 0.005, 'trim', { mir: true })); add(E([0.085 * B, 0.462, -0.126 * B], [0.01, 0.01, 0.006], 0.003, 'trim2', { mir: true })); // the discs that hold the collar
    add(RING([0, 0.07, 0.0], 0.143 * B, 0.105 * B, 0.028, 0.014, 'trim'));
    add(E([0, 0.058, -0.128 * B], [0.052, 0.082, 0.015], 0.006, 'buckle'));                                      // the knot-work plate hanging from the belt
  }
  if (look.runner) add(RING([0, 0.49, 0.0], 0.072, 0.068, 0.024, 0.03, 'trim')); // scarf
  // 0.28: the seven new heroes
  if (look.rift) { // a long tail from the small of his back, curling up to a curved blade; crossed straps for the two cutlasses
    const T = [[0, 0.07, 0.1], [0, -0.01, 0.25], [0.05, -0.03, 0.4], [0.12, 0.07, 0.52], [0.16, 0.24, 0.56], [0.15, 0.4, 0.52]];
    for (let k = 0; k < T.length - 1; k++) add(C(T[k], T[k + 1], 0.046 - k * 0.006, 0.04 - k * 0.006, 0.02, 'suit'));
    add(E([0.15, 0.48, 0.5], [0.01, 0.1, 0.034], 0.006, 'trim')); add(E([0.15, 0.4, 0.52], [0.022, 0.022, 0.022], 0.006, 'glow'));
    add(C([-0.13 * B, 0.44, -0.07 * B], [0.12 * B, 0.12, -0.1 * B], 0.014, 0.014, 0.008, 'trim')); add(C([0.13 * B, 0.44, -0.07 * B], [-0.12 * B, 0.12, -0.1 * B], 0.014, 0.014, 0.008, 'trim'));
  }
  if (look.warden) { // a wide mantle over the shoulders, a tall collar open at the front, a sash with a round clasp
    add(E([sh[0] - 0.01, sh[1] + 0.035, 0.01], [0.115 * B, 0.05, 0.12 * B], 0.03, 'cape', { mir: true })); add(E([0, 0.43, 0.085 * B], [0.2 * B, 0.09, 0.08], 0.03, 'cape'));
    add(RING([0, 0.51, 0.03], 0.1, 0.085, 0.03, 0.02, 'trim')); add(C([-0.11 * B, 0.44, -0.08 * B], [0.1 * B, 0.1, -0.1 * B], 0.022, 0.022, 0.01, 'trim')); add(E([0, 0.275, -0.115 * B], [0.034, 0.034, 0.014], 0.006, 'glow'));
  }
  if (look.weaver) { add(E([sh[0] - 0.02, sh[1] + 0.03, 0.0], [0.085 * B, 0.04, 0.09 * B], 0.025, 'cape', { mir: true })); add(RING([0, 0.492, 0.004], 0.07, 0.064, 0.016, 0.012, 'trim')); add(E([0, 0.43, -0.1 * B], [0.022, 0.03, 0.012], 0.006, 'glow')); }
  if (look.lynx) { add(RING([0, 0.488, 0.012], 0.125 * B, 0.1 * B, 0.034, 0.03, 'fur')); for (let k = 0; k < 3; k++) add(E([sh[0] + 0.02, sh[1] + 0.02 - k * 0.05, -0.04 + k * 0.04], [0.02, 0.016, 0.02], 0.006, 'trim', { mir: true })); }
  if (look.merc) { // a bandolier of pouches, one armoured shoulder, two sheaths crossed on his back
    add(C([-0.13 * B, 0.45, -0.07 * B], [0.12 * B, 0.1, -0.1 * B], 0.02, 0.02, 0.008, 'trim2')); for (let k = 0; k < 4; k++) add(E([-0.09 * B + k * 0.06 * B, 0.39 - k * 0.085, -0.11 * B], [0.022, 0.026, 0.016], 0.006, 'trim'));
    add(E([-sh[0] - 0.01, sh[1] + 0.04, 0], [0.09 * B, 0.05, 0.095 * B], 0.014, 'trim'));
    add(C([0.14, 0.52, 0.12], [-0.12, 0.1, 0.14], 0.016, 0.014, 0.006, 'dark')); add(C([-0.14, 0.52, 0.12], [0.12, 0.1, 0.14], 0.016, 0.014, 0.006, 'dark'));
    add(C([0.14, 0.52, 0.12], [0.17, 0.6, 0.115], 0.011, 0.011, 0.004, 'trim2')); add(C([-0.14, 0.52, 0.12], [-0.17, 0.6, 0.115], 0.011, 0.011, 0.004, 'trim2'));
  }
  if (look.voidf) { // four tendrils out of the upper back, a ridge of knuckles down the spine
    for (const q of [[0.1, 0.42, 0.3, 0.72], [0.17, 0.34, 0.36, 0.5]]) { add(C([q[0] * 0.6, q[1], 0.1], [q[0] + 0.06, q[3] - 0.08, q[2] * 0.7], 0.034, 0.024, 0.02, 'suit', { mir: true })); add(C([q[0] + 0.06, q[3] - 0.08, q[2] * 0.7], [q[0] + 0.14, q[3], q[2]], 0.024, 0.005, 0.014, 'suit', { mir: true })); add(E([q[0] + 0.14, q[3], q[2]], [0.01, 0.012, 0.01], 0.004, 'glow', { mir: true })); }
    for (let k = 0; k < 4; k++) add(E([0, 0.14 + k * 0.085, 0.118 * B], [0.024, 0.026, 0.022], 0.01, 'suit'));
  }
  if (look.wraith) { // a ragged mantle, iron chain wound round each forearm and across the chest
    add(E([sh[0] - 0.015, sh[1] + 0.035, 0.01], [0.105 * B, 0.05, 0.11 * B], 0.03, 'cape', { mir: true })); add(E([0, 0.42, 0.09 * B], [0.2 * B, 0.1, 0.08], 0.03, 'cape'));
    for (let k = 0; k < 4; k++) { const t = 0.2 + k * 0.2; add(RING([el[0] + (wr[0] - el[0]) * t, el[1] + (wr[1] - el[1]) * t, el[2] * (1 - t)], 0.05 * B, 0.048, 0.008, 0.004, 'trim2', { mir: true })); }
    for (let k = 0; k < 7; k++) { const t = k / 6; add(E([(-0.14 + 0.28 * t) * B, 0.44 - 0.3 * t, -0.105 * B - 0.01 * Math.sin(t * 3.14)], [0.018, 0.012, 0.012], 0.004, 'trim2')); }
  }
  if (look.sh === 'pads') add(E([sh[0] + 0.012, sh[1] + 0.03, 0], [0.09 * B, 0.05, 0.095 * B], 0.02, 'trim', { mir: true })); // shoulder pads
  if (look.boar) add(E([0.1 * B, 0.48, -0.06], [0.06, 0.02, 0.04], 0.02, 'trim', { mir: true })); // bone collar plates
  if (giant) { // rock plates grown over the shoulders
    add(E([sh[0] + 0.03, sh[1] + 0.055, 0.0], [0.075 * B, 0.05, 0.08 * B], 0.012, 'rock', { mir: true }));
    add(E([sh[0] - 0.05, sh[1] + 0.07, 0.035], [0.05, 0.04, 0.05], 0.012, 'rock', { mir: true }));
    add(E([sh[0] + 0.07, sh[1] + 0.0, -0.03], [0.04, 0.045, 0.045], 0.012, 'rock', { mir: true }));
  }
  return L;
}

// ---------------------------------------------------------------------------------------------------------------- painting
const _cl = new THREE.Color();
/** Hex (sRGB) to linear vertex colour, times k. */
const hexRGB = (h, o, k = 1) => { _cl.setHex(h); o[0] = _cl.r * k; o[1] = _cl.g * k; o[2] = _cl.b * k; return o; };
const lerpHex = (a, b, t) => { const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t, g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t, bl = (a & 255) * (1 - t) + (b & 255) * t; return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl); };
/** Colour and glow of a point, from its region and the costume. part: 'body' or 'head'; hc/hs: head centre and scale. */
/** How shiny each paint region is (0 = matte cloth or fur, 1 = polished metal or glass): roughness and metalness come from this. */
const SPEC = { cape: 0.08, glow: 0.2, trim: 0.85, trim2: 0.75, belt: 0.55, buckle: 0.92, cuff: 0.7, glove: 0.6, mask: 0.72, dark: 0.95, suit: 0.42, pants: 0.32, skin: 0.18, lip: 0.35, hair: 0.28, fur: 0.06, brow: 0.06, mouth: 0.1, rock: 0.15 };
function paint(region, x, y, z, nx, ny, nz, S, look, P, mk, part, hc, hs, out) {
  const ax = Math.abs(x), front = -nz, n = fbm3(x * 40, y * 40, z * 40), ly = (y - hc) / hs, B = S.bw;
  let col = S.suit, g = 0, k = 0.95 + 0.05 * n, cls = -1, soft = false; // cls: the paint class when it is not simply the colour (soft blends keep their base class)
  if (mk) {
    if (region === 'fur' || region === 'brow') { k = (region === 'brow' ? 0.72 : 0.9) + 0.2 * (vnoise(x * 120, y * 60, z * 120) * 0.5 + 0.5); hexRGB(S.fur, out, k); out[3] = 0; out[4] = region === 'brow' ? 2 : 1; return out; }
    hexRGB(region === 'dark' ? 0x24160e : S.skin, out, region === 'dark' ? 1 : 0.97 + 0.03 * n); out[3] = 0; out[4] = region === 'dark' ? 3 : 4; return out;
  }
  switch (region) {
    case 'glow': col = S.glow; g = 1; break;
    case 'trim': col = S.trim; break;
    case 'trim2': if (look.storm) { col = lerpHex(S.trim, 0xffe2a0, 0.38); k = 0.86 + 0.2 * (Math.sin(y * 260 + ax * 90) * 0.5 + 0.5); break; } col = look.knight ? 0x7f8fb0 : S.trim2; break; // (his helm's wings: pale bronze, barred like feathers)
    case 'cape': col = S.cape; k = 0.8 + 0.24 * (Math.sin(x * 105 + Math.sin(y * 18) * 1.6) * 0.5 + 0.5); break; // cloth, shaded in soft folds
    case 'pants': col = S.pants; if (y > 0.1 + n * 0.02) col = S.skin; break;
    case 'skin': col = look.knight ? 0x6a2a24 : S.skin; break; // (his jaw is covered: dark red plate)
    case 'lip': col = lerpHex(S.skin, 0x8a3b36, 0.32); break;
    case 'hair': col = S.hair; k = 0.8 + 0.3 * (vnoise(x * 160, y * 90, z * 160) * 0.5 + 0.5); break;
    case 'fur': col = S.fur ?? 0x5a4632; k = 0.72 + 0.36 * (vnoise(x * 130, y * 70, z * 130) * 0.5 + 0.5); if (look.storm) k = 0.62 + 0.4 * (vnoise(x * 210, y * 120, z * 210) * 0.5 + 0.5) * (0.75 + 0.25 * (vnoise(x * 60, y * 60, z * 60) * 0.5 + 0.5)); break; // (white fur: tufts need more shade to read)
    case 'dark': col = 0x0b0c12; k = 1; break;
    case 'mouth': col = lerpHex(S.skin, 0x2a0e0c, 0.75); k = 1; break;
    case 'glove': col = S.glove; break;
    case 'cuff': col = S.cuff; break;
    case 'belt': col = look.knight ? S.trim : S.belt; break;
    case 'buckle': if (look.aether) { col = S.trim; break; }
      if (look.storm) { const u = (x + y) * 62, v = (x - y) * 62, a = Math.abs(u - Math.round(u)), b = Math.abs(v - Math.round(v)), edge = (ax / 0.052) ** 2 + ((y - 0.058) / 0.082) ** 2; // bronze knot-work: a woven lattice inside a plain rim
        col = edge > 0.72 ? S.trim : a < 0.14 || b < 0.14 ? lerpHex(S.trim, 0xffe2a0, 0.25) : lerpHex(S.trim, 0x1a1208, 0.62); break; }
      col = S.glow; g = 0.85; break;
    case 'mask': col = look.knight ? 0x5878c4 : S.mask; break; // (Bastion's mask is a deeper blue than his armour)
    case 'coal': col = 0x2e3036; break;
    case 'rock': col = S.skin; k = 0.7 + 0.2 * n; break;
    default: col = S.suit;
  }
  // stone skin: plates, dark crevices, glowing magma cracks
  if (look.golem && (region === 'skin' || region === 'rock' || region === 'suit' || region === 'mask' || (region === 'pants' && col === S.skin))) {
    const c = Math.abs(vnoise(x * 7 + 3.1, y * 7, z * 7 - 1.7)); k *= 0.88 + 0.22 * n;
    if (c < 0.07) { cls = col; soft = true; col = S.glow; g = 0.95; k = 1; } else if (c < 0.15) k *= 0.55 + (c - 0.07) * 4; // (magma glows out softly into the rock: no hard border)
  }
  if (part === 'body') {
    const arm = ax > S.sh0 - 0.02 && y < S.sh1 - 0.03; // the upper arm (forearms are 'glove')
    if (region === 'suit') {
      if (look.runner) { // teal harness straps crossing the chest, teal side panels and shoulder caps
        const d = Math.min(Math.abs((y - 0.3) - ax * 1.25) / 1.6, 1);
        if (!arm && front > 0.2 && y > 0.12 && y < 0.5 && d < 0.011) col = S.trim;
        else if (!arm && ax > 0.12 * B && y < 0.44 && y > 0.06 && nx * Math.sign(x) > 0.55) col = S.trim;
        else if (arm && y > S.sh1 - 0.075) col = S.trim;
      }
      if (look.aether) { // white armour with violet side panels, abdomen and arm bands, and glowing seams
        const seam = Math.abs(y - 0.3) < 0.007 && front > -0.1 && !arm;
        if (seam) { col = S.glow; g = 0.85; }
        else if (!arm && ax > 0.1 * B && y > 0.1 && y < 0.46 && nx * Math.sign(x) > 0.45) col = S.trim;
        else if (!arm && ax < 0.075 * B && y > 0.1 && y < 0.27 && front > 0.5) col = S.trim;
        else if (arm && Math.abs(y - (S.sh1 - 0.15)) < 0.022) col = S.trim;
        else if (arm && Math.abs(y - (S.sh1 - 0.15)) < 0.03) { col = S.glow; g = 0.8; }
        else if (arm && look.gsuit && y < S.sh1 - 0.075) col = 0x2b2d34; // dark sleeves under the shoulder caps (from the player's drawing)
      }
      if (look.storm) { // navy plate with bronze bands: two that cross on the chest, a V over the stomach, a band round each upper arm; glowing seams run beside them
        const yc = y - 0.335, band = Math.abs(yc) - (0.02 + ax * 0.85), vee = (y - 0.1) - ax * 1.1;
        if (arm) { if (Math.abs(y - (S.sh1 - 0.17)) < 0.015) col = S.trim; else if (Math.abs(y - (S.sh1 - 0.2)) < 0.0042) { col = S.glow; g = 0.9; } }
        else if (front > 0.1 && y > 0.2 && y < 0.45 && Math.abs(band) < 0.013) col = S.trim;
        else if (front > 0.25 && y > 0.21 && y < 0.44 && Math.abs(band + 0.027) < 0.0042) { col = S.glow; g = 0.9; }
        else if (front > 0.3 && y > 0.1 && y < 0.2 && Math.abs(vee) < 0.011) col = S.trim;
        else if (front > 0.35 && y > 0.11 && y < 0.2 && Math.abs(vee - 0.024) < 0.004) { col = S.glow; g = 0.9; }
      }
      if (look.knight) { // a seam across the chest with a red point under it, a dark band round the stomach with four red ovals, one red arm band
        const ov = (xo) => ((x - xo * B) / 0.017) ** 2 + ((y - 0.152) / 0.036) ** 2 < 1;
        if (arm) { if (x < 0 && Math.abs(y - (S.sh1 - 0.19)) < 0.02) col = S.trim; }
        else if (y > 0.105 && y < 0.2) col = front > 0.2 && (ov(-0.09) || ov(-0.03) || ov(0.03) || ov(0.09)) ? S.trim : 0x2e3036;
        else if (front > 0.2 && y >= 0.2 && y < 0.262 && ax < (0.262 - y) * 0.55) col = S.trim;
        else if (front > 0 && Math.abs(y - 0.268) < 0.006) col = 0x2e3036;
        else if (y < 0.04) col = S.trim;
      }
      if (look.boar) { // worn leather with bone plates over the chest
        k = 0.85 + 0.25 * n; if (!arm && y > 0.36 && y < 0.47 && front > 0.4 && ax < 0.16 * B) { col = S.trim; k = 0.92 + 0.08 * n; }
      }
    }
    if (region === 'glove' && look.knight) col = y < P.wr[1] + 0.07 ? S.trim : S.suit; // plain sleeves, red at the wrist
    if (region === 'glove' && look.gsuit) col = y > P.el[1] - 0.05 ? 0x2b2d34 : S.suit; // dark to the elbow, then big gauntlets in the suit colour
    if (region === 'glove' && look.storm) { // navy sleeves; on each forearm a bronze bracer: a band at each end and a woven lattice between
      const t = y - P.wr[1]; col = S.suit;
      if (t > 0.03 && t < 0.15) { const u = (y + ax * 0.9) * 46, v = (y - ax * 0.9) * 46, a = Math.abs(u - Math.round(u)), b = Math.abs(v - Math.round(v)); col = t < 0.05 || t > 0.13 || a < 0.16 || b < 0.16 ? S.trim : lerpHex(S.suit, 0x05070f, 0.35); }
    }
    if (region === 'glove' && look.lines && Math.abs(y - (P.el[1] + P.wr[1]) / 2) < 0.008) { col = S.glow; g = 0.85; }
    if (region === 'glove' && look.boar) k = 0.85 + 0.25 * n;
  } else { // head
    if (region === 'mask' && look.boar && ly < -0.03) col = S.skin;
    if (region === 'mask' && look.boar && ly > -0.03 && front > 0.45 && ((ax / hs - 0.037) / 0.036) ** 2 + ((ly - 0.011 - (ax / hs - 0.037) * 0.3) / 0.021) ** 2 < 1) col = 0x0b0c12; // dark swept-back patches round the eyes
    if ((region === 'skin' || region === 'mask') && look.boar && ly < -0.03 && !(region === 'lip')) { const s = vnoise(x * 300, y * 300, z * 300); if (ly < -0.055 || ax / hs > 0.05) { cls = col; col = lerpHex(S.skin, S.hair, 0.18 + 0.12 * (s * 0.5 + 0.5)); } } // stubble (fades in softly: same class as the skin)
    if (region === 'trim' && look.knight && front > -0.2 && Math.abs(ax / hs - (0.012 + (ly - 0.035) * 0.75)) < 0.008 && ly > 0.035) col = 0x2e3036; // two dark stripes in a V up the crown
    if (region === 'mask' && look.runner) { // fine thread lines on the mask
      const t = Math.abs(((Math.atan2(x, -z) * 3.2) % 1 + 1) % 1 - 0.5); if (t < 0.04 && front > 0.2) k = 1.35;
    }
  }
  hexRGB(col, out, g ? 1 : k); out[3] = g; out[4] = (cls >= 0 ? cls : col) + (g > 0 && !soft ? 16777216 : 0); return out;
}

// ---------------------------------------------------------------------------------------------------------------- meshing
/**
 * Turn primitives into a painted, skinned mesh. bones: [{ idx, a: [x,y,z], b: [x,y,z], r (torso bones are thick), adj: [indices] }].
 * vox: voxel size in metres (smaller = smoother and heavier). The geometry's userData.front(x, y) gives the z of the front surface.
 */
function meshPrims(prims, { vox, bones, S, look, P, mk, part, hc, hs, lumpy, crisp = true }) {
  const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const p of prims) { p.bb = bounds(p); if (p.sub) continue; for (let i = 0; i < 3; i++) { bb[i] = Math.min(bb[i], p.bb[i]); bb[i + 3] = Math.max(bb[i + 3], p.bb[i + 3]); } }
  const nx = Math.ceil((bb[3] - bb[0]) / vox) + 3, ny = Math.ceil((bb[4] - bb[1]) / vox) + 3, nz = Math.ceil((bb[5] - bb[2]) / vox) + 3, ox = bb[0] - vox, oy = bb[1] - vox, oz = bb[2] - vox;
  const N = nx * ny * nz, D = new Float32Array(N).fill(1);
  const I = (i, j, k) => (k * ny + j) * nx + i;
  // splat each primitive into the grid over its own box (smooth union, or carve)
  for (const p of prims) {
    const i0 = Math.max(0, Math.floor((p.bb[0] - ox) / vox)), i1 = Math.min(nx - 1, Math.ceil((p.bb[3] - ox) / vox)), j0 = Math.max(0, Math.floor((p.bb[1] - oy) / vox)), j1 = Math.min(ny - 1, Math.ceil((p.bb[4] - oy) / vox)), k0 = Math.max(0, Math.floor((p.bb[2] - oz) / vox)), k1 = Math.min(nz - 1, Math.ceil((p.bb[5] - oz) / vox));
    for (let k = k0; k <= k1; k++) { const z = oz + k * vox; for (let j = j0; j <= j1; j++) { const y = oy + j * vox; let id = (k * ny + j) * nx + i0; for (let i = i0; i <= i1; i++, id++) {
      const x = ox + i * vox, d = dPrim(p, x, y, z);
      D[id] = p.sub ? smax(D[id], -d, p.k) : smin(D[id], d, p.k);
    } } }
  }
  if (lumpy) for (let id = 0; id < N; id++) if (D[id] < 0.03 && D[id] > -0.03) { const i = id % nx, j = Math.floor(id / nx) % ny, k = Math.floor(id / (nx * ny)); D[id] += 0.004 * vnoise((ox + i * vox) * 30, (oy + j * vox) * 30, (oz + k * vox) * 30); } // rocky lumps
  // surface nets: one vertex per cell the surface passes through, quads across each crossing edge
  const vid = new Int32Array(N).fill(-1), pos = [], idx = [], corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; for (let c = 0; c < 8; c++) { const v = D[I(i + corner[c][0], j + corner[c][1], k + corner[c][2])]; cv[c] = v; if (v < 0) mask |= 1 << c; } if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of edges) { const va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb); sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t; sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t; sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t; n++; }
    vid[I(i, j, k)] = pos.length / 3; pos.push(ox + (i + sx / n) * vox, oy + (j + sy / n) * vox, oz + (k + sz / n) * vox);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = D[I(i, j, k)] < 0;
    if (a !== (D[I(i + 1, j, k)] < 0)) { const q = [vid[I(i, j - 1, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j, k)], vid[I(i, j - 1, k)]]; if (q.every((v) => v >= 0)) a ? idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
    if (a !== (D[I(i, j + 1, k)] < 0)) { const q = [vid[I(i - 1, j, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j, k)], vid[I(i - 1, j, k)]]; if (q.every((v) => v >= 0)) a ? idx.push(q[0], q[2], q[1], q[0], q[3], q[2]) : idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    if (a !== (D[I(i, j, k + 1)] < 0)) { const q = [vid[I(i - 1, j - 1, k)], vid[I(i, j - 1, k)], vid[I(i, j, k)], vid[I(i - 1, j, k)]]; if (q.every((v) => v >= 0)) a ? idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  }
  // per vertex: normal from the field, region from the nearest primitive, colour, glow, and skin weights
  // (plain arrays: cutting the paint borders below adds vertices)
  const nrm = [], base = [], aoA = [], glow = [], spec = [], key = [], si = [], sw = [], o4 = [0, 0, 0, 0, 0];
  const armour = !!(look.aether || look.knight), aoSteps = [1.5, 3, 6, 12].map((k) => k * vox);
  const sample = (x, y, z) => { let fi = (x - ox) / vox, fj = (y - oy) / vox, fk = (z - oz) / vox; const i = Math.max(0, Math.min(nx - 2, Math.floor(fi))), j = Math.max(0, Math.min(ny - 2, Math.floor(fj))), k = Math.max(0, Math.min(nz - 2, Math.floor(fk))); fi -= i; fj -= j; fk -= k; const c = (a, b, cc) => D[I(i + a, j + b, k + cc)]; const l = (a, b, t) => a + (b - a) * t; return l(l(l(c(0, 0, 0), c(1, 0, 0), fi), l(c(0, 1, 0), c(1, 1, 0), fi), fj), l(l(c(0, 0, 1), c(1, 0, 1), fi), l(c(0, 1, 1), c(1, 1, 1), fi), fj), fk); };
  const bd = new Float32Array(bones.length);
  // the paint region of a surface point, worked out exactly from the shapes (the nearest one, or the cut it lies on), so borders follow the forms
  const regionAt = (x, y, z) => { let best = 9, m = prims[0].m; for (const p of prims) { const b = p.bb; if (x < b[0] || x > b[3] || y < b[1] || y > b[4] || z < b[2] || z > b[5]) continue; const d = dPrim(p, x, y, z);
    if (p.sub) { if (Math.abs(d) < vox * 0.6) { m = p.m; best = -1; } } else { const bias = p.m === 'glow' || p.m === 'buckle' ? 0.004 : p.m === 'trim' || p.m === 'belt' || p.m === 'cuff' || p.m === 'hair' || p.m === 'lip' ? 0.002 : 0; if (d - bias < best) { best = d - bias; m = p.m; } } }
    return m; };
  const specOf = (reg) => (mk ? (reg === 'dark' ? 0.9 : 0.12) : reg === 'suit' && armour ? 0.82 : (SPEC[reg] ?? 0.35));
  /** Works out everything about vertex v (its position is already in pos). */
  const evalVertex = (v) => {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], h = vox * 0.75;
    let gx = sample(x + h, y, z) - sample(x - h, y, z), gy = sample(x, y + h, z) - sample(x, y - h, z), gz = sample(x, y, z + h) - sample(x, y, z - h); const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl; nrm[v * 3] = gx; nrm[v * 3 + 1] = gy; nrm[v * 3 + 2] = gz;
    const reg = regionAt(x, y, z); paint(reg, x, y, z, gx, gy, gz, S, look, P, mk, part, hc, hs, o4);
    // baked ambient occlusion: how much the shape closes in around this point (creases, armpits, under the chin, between fingers)
    let occ = 0; for (let q = 0; q < 4; q++) { const dd = aoSteps[q], sd = sample(x + gx * dd, y + gy * dd, z + gz * dd); occ += (Math.max(0, dd - sd) / dd) * (0.42 - q * 0.08); }
    aoA[v] = 0.42 + 0.58 * (1 - Math.min(0.6, occ));
    base[v * 4] = o4[0]; base[v * 4 + 1] = o4[1]; base[v * 4 + 2] = o4[2]; base[v * 4 + 3] = 0; glow[v] = o4[3]; key[v] = o4[4]; spec[v] = specOf(reg);
    // skin weights: the nearest bone, blended with its nearest neighbour in the hierarchy across the joint
    let b1 = 0, d1 = 1e9; for (let b = 0; b < bones.length; b++) { const Bn = bones[b], ax = Bn.a[0], ay = Bn.a[1], az = Bn.a[2], ex = Bn.b[0] - ax, ey = Bn.b[1] - ay, ez = Bn.b[2] - az, L2 = ex * ex + ey * ey + ez * ez; const t = clamp01(L2 > 0 ? ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / L2 : 0); const d = Math.max(0, Math.hypot(x - ax - ex * t, y - ay - ey * t, z - az - ez * t) - (Bn.r || 0)); bd[b] = d; if (d < d1) { d1 = d; b1 = b; } }
    let b2 = -1, d2 = 1e9; for (const a of bones[b1].adj) if (a >= 0 && bd[a] < d2) { d2 = bd[a]; b2 = a; }
    const blend = 0.045; let w2 = b2 >= 0 ? clamp01(0.5 - (d2 - d1) / (2 * blend)) : 0; w2 = w2 * w2 * (3 - 2 * w2) * 0.5;
    si[v * 4] = bones[b1].idx; sw[v * 4] = 1 - w2; si[v * 4 + 1] = 0; sw[v * 4 + 1] = 0; si[v * 4 + 2] = 0; sw[v * 4 + 2] = 0; si[v * 4 + 3] = 0; sw[v * 4 + 3] = 0;
    if (b2 >= 0 && w2 > 0.001) { si[v * 4 + 1] = bones[b2].idx; sw[v * 4 + 1] = w2; }
  };
  const nv0 = pos.length / 3; for (let v = 0; v < nv0; v++) evalVertex(v);
  let tris = idx;
  if (crisp) tris = crispBorders();
  /**
   * Crisp paint borders. Colours live on the vertices, so a border between two paints used to smear across a whole triangle. Here
   * every triangle a border passes through is cut along it: the exact crossing on each edge is found by bisection, and the vertices
   * there are doubled, one in each paint. Thin stripes the vertices miss altogether are found by testing the middles of nearby edges.
   */
  function crispBorders() {
    let T = idx; const EK = 2097152, ek = (a, b) => (a < b ? a * EK + b : b * EK + a), nn = [0, 0, 0];
    const classify = (x, y, z, nx, ny, nz) => { paint(regionAt(x, y, z), x, y, z, nx, ny, nz, S, look, P, mk, part, hc, hs, o4); return o4[4]; };
    const lerpN = (a, b, t) => { let x = nrm[a * 3] + (nrm[b * 3] - nrm[a * 3]) * t, y = nrm[a * 3 + 1] + (nrm[b * 3 + 1] - nrm[a * 3 + 1]) * t, z = nrm[a * 3 + 2] + (nrm[b * 3 + 2] - nrm[a * 3 + 2]) * t; const l = Math.hypot(x, y, z) || 1; nn[0] = x / l; nn[1] = y / l; nn[2] = z / l; };
    // 1) vertices near a border (two rings out)
    const active = new Uint8Array(pos.length / 3);
    for (let i = 0; i < T.length; i += 3) { const a = T[i], b = T[i + 1], c = T[i + 2]; if (key[a] !== key[b] || key[b] !== key[c]) active[a] = active[b] = active[c] = 1; }
    for (let pass = 0; pass < 2; pass++) { const grow = []; for (let i = 0; i < T.length; i += 3) { const a = T[i], b = T[i + 1], c = T[i + 2]; if (active[a] || active[b] || active[c]) grow.push(a, b, c); } for (const v of grow) active[v] = 1; }
    // 2) a stripe passing between two vertices of one paint: put a real vertex in the middle of that edge
    const mids = new Map(); let split = 0;
    const tryMid = (a, b) => {
      if (key[a] !== key[b] || !(active[a] || active[b])) return; const k = ek(a, b); if (mids.has(k)) return;
      const x = (pos[a * 3] + pos[b * 3]) / 2, y = (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2, z = (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2; lerpN(a, b, 0.5);
      if (classify(x, y, z, nn[0], nn[1], nn[2]) === key[a]) { mids.set(k, -1); return; }
      const v = pos.length / 3; pos.push(x, y, z); evalVertex(v); mids.set(k, v); split++;
    };
    for (let i = 0; i < T.length; i += 3) { const a = T[i], b = T[i + 1], c = T[i + 2]; tryMid(a, b); tryMid(b, c); tryMid(c, a); }
    if (split) { // every triangle with split edges becomes 2, 3 or 4 (so no edge is left with a vertex hanging in its middle)
      const out = [], M = (a, b) => { const m = mids.get(ek(a, b)); return m === undefined ? -1 : m; };
      for (let i = 0; i < T.length; i += 3) {
        const a = T[i], b = T[i + 1], c = T[i + 2], mab = M(a, b), mbc = M(b, c), mca = M(c, a), n = (mab >= 0) + (mbc >= 0) + (mca >= 0);
        if (n === 0) out.push(a, b, c);
        else if (n === 3) out.push(a, mab, mca, mab, b, mbc, mca, mbc, c, mab, mbc, mca);
        else if (n === 1) { const [A, B, C, m] = mab >= 0 ? [a, b, c, mab] : mbc >= 0 ? [b, c, a, mbc] : [c, a, b, mca]; out.push(A, m, C, m, B, C); }
        else { const [A, B, C, m1, m2] = mca < 0 ? [a, b, c, mab, mbc] : mab < 0 ? [b, c, a, mbc, mca] : [c, a, b, mca, mab]; out.push(m1, B, m2, A, m1, m2, A, m2, C); }
      }
      T = out;
    }
    // 3) cut every triangle a border crosses
    const cuts = new Map(), cl = [0, 0, 0, 0], ch = [0, 0, 0, 0];
    const addCut = (x, y, z, c, sp, ky, a, b, t) => { // a new vertex on the edge a-b in the paint c
      const v = pos.length / 3; pos.push(x, y, z); nrm[v * 3] = nn[0]; nrm[v * 3 + 1] = nn[1]; nrm[v * 3 + 2] = nn[2];
      base[v * 4] = c[0]; base[v * 4 + 1] = c[1]; base[v * 4 + 2] = c[2]; base[v * 4 + 3] = 0; glow[v] = c[3]; key[v] = ky; spec[v] = sp; aoA[v] = aoA[a] + (aoA[b] - aoA[a]) * t;
      // skin weights: both ends' bones, by distance along the edge
      const bi = [], bw_ = []; const put = (bn, w) => { if (w <= 0) return; const j = bi.indexOf(bn); if (j >= 0) bw_[j] += w; else { bi.push(bn); bw_.push(w); } };
      for (let q = 0; q < 4; q++) { put(si[a * 4 + q], sw[a * 4 + q] * (1 - t)); put(si[b * 4 + q], sw[b * 4 + q] * t); }
      let sum = 0; for (let q = 0; q < 4; q++) sum += bw_[q] || 0; for (let q = 0; q < 4; q++) { si[v * 4 + q] = q < bi.length ? bi[q] : 0; sw[v * 4 + q] = q < bi.length ? bw_[q] / (sum || 1) : 0; }
      return v;
    };
    const makeCut = (a, b) => { // a < b; returns [the new vertex in a's paint, the one in b's]
      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], dx = pos[b * 3] - ax, dy = pos[b * 3 + 1] - ay, dz = pos[b * 3 + 2] - az, ka = key[a];
      let lo = 0, hi = 1, hiKey = key[b]; cl[0] = base[a * 4]; cl[1] = base[a * 4 + 1]; cl[2] = base[a * 4 + 2]; cl[3] = glow[a]; ch[0] = base[b * 4]; ch[1] = base[b * 4 + 1]; ch[2] = base[b * 4 + 2]; ch[3] = glow[b];
      for (let it = 0; it < 4; it++) {
        const t = (lo + hi) / 2; lerpN(a, b, t); const k = classify(ax + dx * t, ay + dy * t, az + dz * t, nn[0], nn[1], nn[2]);
        if (k === ka) { lo = t; cl[0] = o4[0]; cl[1] = o4[1]; cl[2] = o4[2]; cl[3] = o4[3]; } else { hi = t; hiKey = k; ch[0] = o4[0]; ch[1] = o4[1]; ch[2] = o4[2]; ch[3] = o4[3]; }
      }
      if (hiKey !== key[b]) { ch[0] = base[b * 4]; ch[1] = base[b * 4 + 1]; ch[2] = base[b * 4 + 2]; ch[3] = glow[b]; } // (a third paint in between: keep b's)
      const t = (lo + hi) / 2, x = ax + dx * t, y = ay + dy * t, z = az + dz * t; lerpN(a, b, t);
      return [addCut(x, y, z, cl, spec[a], ka, a, b, t), addCut(x, y, z, ch, spec[b], key[b], a, b, t)];
    };
    const cut = (u, v) => { const a = u < v ? u : v, b = u < v ? v : u, k = a * EK + b; let e = cuts.get(k); if (!e) { e = makeCut(a, b); cuts.set(k, e); } return u === a ? e : [e[1], e[0]]; };
    const centre = (a, b, c, own) => { // a vertex in the middle of a triangle of three paints, in the paint of corner 'own'
      lerpN(a, b, 0.5); const nx = nn[0], ny = nn[1], nz = nn[2]; lerpN(c, c, 0); nn[0] = nx * 2 + nn[0]; nn[1] = ny * 2 + nn[1]; nn[2] = nz * 2 + nn[2]; const l = Math.hypot(nn[0], nn[1], nn[2]) || 1; nn[0] /= l; nn[1] /= l; nn[2] /= l;
      cl[0] = base[own * 4]; cl[1] = base[own * 4 + 1]; cl[2] = base[own * 4 + 2]; cl[3] = glow[own];
      const v = addCut((pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3, (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3, cl, spec[own], key[own], a, b, 0.5);
      aoA[v] = (aoA[a] + aoA[b] + aoA[c]) / 3; return v;
    };
    const out = [];
    for (let i = 0; i < T.length; i += 3) {
      const a = T[i], b = T[i + 1], c = T[i + 2], ka = key[a], kb = key[b], kc = key[c];
      if (ka === kb && kb === kc) { out.push(a, b, c); continue; }
      if (ka !== kb && kb !== kc && ka !== kc) { // three paints meet: three kites round the middle
        const [aab, bab] = cut(a, b), [bbc, cbc] = cut(b, c), [cca, aca] = cut(c, a), ma = centre(a, b, c, a), mb = centre(a, b, c, b), mc = centre(a, b, c, c);
        out.push(a, aab, ma, a, ma, aca, b, bbc, mb, b, mb, bab, c, cca, mc, c, mc, cbc); continue;
      }
      const [A, B, C] = kb === kc ? [a, b, c] : ka === kc ? [b, c, a] : [c, a, b]; // A is the odd one out
      const [aab, bab] = cut(A, B), [aac, cac] = cut(A, C);
      out.push(A, aab, aac, bab, B, C, bab, C, cac);
    }
    return out;
  }
  const nv = pos.length / 3, col = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) { const sh = glow[v] > 0.5 ? 1 : aoA[v]; col[v * 3] = base[v * 4] * sh; col[v * 3 + 1] = base[v * 4 + 1] * sh; col[v * 3 + 2] = base[v * 4 + 2] * sh; }
  if (!crisp) { // (coarse far-away figures: soften the colour borders a little instead, so painted edges do not zigzag along the triangles)
    const gl2 = Float32Array.from(glow), acc = new Float32Array(nv * 4), cnt = new Float32Array(nv); const link = (a, b) => { acc[a * 4] += col[b * 3]; acc[a * 4 + 1] += col[b * 3 + 1]; acc[a * 4 + 2] += col[b * 3 + 2]; acc[a * 4 + 3] += gl2[b]; cnt[a]++; };
    for (let i = 0; i < tris.length; i += 3) { const a = tris[i], b = tris[i + 1], c = tris[i + 2]; link(a, b); link(a, c); link(b, a); link(b, c); link(c, a); link(c, b); }
    for (let v = 0; v < nv; v++) if (cnt[v]) { const w = 0.45 / cnt[v]; col[v * 3] = col[v * 3] * 0.55 + acc[v * 4] * w; col[v * 3 + 1] = col[v * 3 + 1] * 0.55 + acc[v * 4 + 1] * w; col[v * 3 + 2] = col[v * 3 + 2] * 0.55 + acc[v * 4 + 2] * w; glow[v] = gl2[v] * 0.55 + acc[v * 4 + 3] * w; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1)); g.setAttribute('aSpec', new THREE.Float32BufferAttribute(spec, 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(tris); g.userData.tris = tris.length / 3; g.userData.base = idx.length / 3;
  // the front surface (for pressing emblems onto the chest and putting eyes into their sockets)
  g.userData.front = (x, y) => { let prev = sample(x, y, oz), zp = oz; for (let z = oz + vox * 0.5; z < oz + nz * vox; z += vox * 0.5) { const d = sample(x, y, z); if (d < 0) return zp + (z - zp) * (prev / (prev - d)); prev = d; zp = z; } return null; };
  return g;
}

/**
 * Build a sculpted character: { body, head } skinned geometries (head on a finer grid), and its eye layout and head scale.
 * bones / headBones: skinning bones for each part (see meshPrims).
 */
export function sculptCharacter({ P, bw, look: look0, mk, colors, bones, headBones, vox = 0.0135, hvox = 0.0078, crisp = true }) {
  const look = { ...look0, [look0.helm || 'mask']: true }; // 'runner', 'aether', 'storm', 'golem', 'knight', 'boar' or a plain mask
  const c = colors, trim = c.trim ?? c.suit;
  const S = { bw, sh0: P.sh[0], sh1: P.sh[1], suit: c.suit, trim, trim2: c.trim2 ?? lerpHex(trim, 0x000000, 0.25), glow: c.glow, glove: c.glove ?? trim, cuff: c.cuff ?? lerpHex(c.glove ?? trim, 0x000000, 0.3),
    mask: c.mask ?? c.suit, skin: c.skin ?? 0xd9a07a, hair: c.hair ?? 0x2a1d14, pants: c.pants ?? 0x22202a, belt: c.belt ?? lerpHex(trim, 0x101014, 0.45), fur: c.fur, cape: look0.capec ? parseInt(look0.capec, 16) : trim };
  const giant = !!look.golem && !mk, hd = mk ? monkeyHead(P) : heroHead(look, P, giant);
  const body = meshPrims(bodyPrims(P, bw, look, mk), { vox, bones, S, look, P, mk, part: 'body', hc: P.headC, hs: 1, lumpy: giant, crisp });
  const head = meshPrims(hd.prims, { vox: hvox, bones: headBones, S, look, P, mk, part: 'head', hc: P.headC, hs: hd.hs, lumpy: giant, crisp });
  return { body, head, hs: hd.hs, eyes: eyeLayout(look, mk) };
}
