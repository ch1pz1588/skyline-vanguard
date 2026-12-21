// Stylized character engine. Everything is built in code (no model files) and SKINNED, so a whole hand or a whole body is ONE draw
// call on the Quest. The look: chunky, chiselled, faceted (flat-shaded low-poly armour with a painted grain), floating busts with no
// legs, broad pauldrons, thick segmented arms, huge hands and angular helmets or hoods with glowing slit eyes. The monkey is a furry,
// legless gorilla bust, like the players in Gorilla Tag.
//   buildHand(spec, side)  a chunky hand: palm, thumb and four fingers of three joints each (16 bones). Fingers curl from your
//                          controller (trigger = index, grip = the other three, thumb lifts off the buttons) or your tracked fingers.
//   FirstPersonArms         your own arms from virtual shoulders to your real hands (two-bone IK), Gorilla Tag style.
//   buildBody(spec)         a floating bust: waist, spine, chest, head, arms with the same hands, armour plates, helmets, capes,
//                          emblems. Procedural animation: float, lean, fly, swing, punch, cast; arms follow real hands with IK
//                          (squad mates) or play poses (HQ preview, spirits).
// Hand space = WebXR grip space: origin at the centre of the fist, fingers extend along -Y, the thumb toward -Z, the back of the right
// hand faces +X (palm -X); the left hand is the mirror image (palm +X).
import * as THREE from 'three';
import { hasModel, modelP, modelGeometry, modelMaterial, modelForearm, modelFace, modelPalette, whenModelReady } from './modelbody.js';
export { modelVisor } from './modelbody.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sculptCharacter } from './sculpt.js';
/** Smooth sculpted bodies (sculpt.js). false = the older faceted primitive bodies. */
export const SCULPT = true;
const SCULPTED = new Map(); // costume key -> sculpted { body, head } (bone indices are the same for every body of the same kind)

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Color();
const Yup = V(0, 1, 0), Xax = V(1, 0, 0), Zax = V(0, 0, 1);

// ------------------------------------------------------------------------------------------------ materials
let CHAR = null, GHOSTS = new Map(), SIL = null;
/** One shared material for every character: vertex colours carry the costume, aGlow makes emblems/lenses glow, plus a soft rim light. */
export function charMaterial() {
  if (CHAR) return CHAR;
  // physically based: armour and trim are glossy and reflect the environment, cloth and skin are soft. aSpec (0..1 per vertex, from the
  // paint region) sets roughness and metalness; aGlow makes lenses and emblems glow; a soft rim light and a dark ink edge on the
  // silhouette give the comic-book look
  CHAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 0.85 });
  CHAR.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nattribute float aSpec;\nvarying float vGlow;\nvarying float vSpec;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vSpec = aSpec; vObj = position;').replace('varying float vSpec;', 'varying float vSpec;\nvarying vec3 vObj;');
    // 0.28.1: surface detail. Each paint region gets a fine relief of its own, worked out from where the point sits on the body at rest (so it moves
    // with the body and does not crawl as you move your head): cloth a tight weave, leather and skin a fine grain, armour a faint hammered texture.
    // It fades out once it would be smaller than a pixel, so far-off characters do not shimmer. No textures: the shape is computed per pixel.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vGlow;
varying float vSpec;
varying vec3 vObj;
float svH(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float n = dot(i, vec3(1.0, 57.0, 113.0));
  vec4 h = fract(sin(vec4(n, n + 1.0, n + 57.0, n + 58.0)) * 43758.5453), k = fract(sin(vec4(n + 113.0, n + 114.0, n + 170.0, n + 171.0)) * 43758.5453);
  vec4 m = mix(h, k, f.z); vec2 q = mix(m.xy, m.zw, f.y); return mix(q.x, q.y, f.x); }
float svRelief(vec3 p, float sp, out float fade) {
  float cloth = 1.0 - smoothstep(0.25, 0.42, sp), metal = smoothstep(0.55, 0.8, sp), grain = 1.0 - cloth - metal;
  float f = mix(mix(520.0, 900.0, grain), 140.0, metal); fade = 1.0 - smoothstep(0.25, 0.6, length(fwidth(p)) * f);
  float weave = (sin(p.x * f + sin(p.y * f * 0.5) * 0.6) * sin(p.y * f) + sin(p.z * f) * sin(p.x * f * 0.97)) * 0.5;
  return (cloth * weave * 0.6 + grain * (svH(p * f) - 0.5) + metal * (svH(p * f) + 0.5 * svH(p * f * 2.3) - 0.75) * 0.25) * fade; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  float svFade; float svh = svRelief(vObj, vSpec, svFade) * (1.0 - vGlow);
  if (svFade > 0.001) { vec2 dH = vec2(dFdx(svh), dFdy(svh)) * mix(0.005, 0.0012, vSpec); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2)); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.95 + 0.1 * svH(vObj * 260.0) * (1.0 - vGlow);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.86, 0.2, vSpec);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = smoothstep(0.55, 0.95, vSpec) * 0.7;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * 1.45;')
      .replace('#include <opaque_fragment>', 'float rimF = 1.0 - abs(dot(normalize(vViewPosition), normal));\noutgoingLight += diffuseColor.rgb * pow(rimF, 2.6) * 0.32 * (1.0 - vGlow);\noutgoingLight *= 1.0 - smoothstep(0.8, 0.97, rimF) * 0.7 * (1.0 - vGlow);\n#include <opaque_fragment>');
  };
  CHAR.customProgramCacheKey = () => 'sv-char-v5';
  if (ENV) CHAR.envMap = ENV;
  return CHAR;
}
let ENV = null;
/** Give every character a soft studio-light environment to reflect (call once the renderer exists). */
export function setCharEnv(renderer) {
  if (ENV) return ENV; const pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  if (CHAR) { CHAR.envMap = ENV; CHAR.needsUpdate = true; } if (hasModel('tempestforge')) modelMaterial('tempestforge', ENV); return ENV;
}
/** See-through glowing version of a character (spirits). */
export function ghostMaterial(hex) {
  let m = GHOSTS.get(hex); if (m) return m;
  m = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vV;').replace('#include <project_vertex>', '#include <project_vertex>\n#if !defined( USE_ENVMAP ) && !defined( USE_SKINNING )\nvec3 objectNormal = vec3( normal );\n#endif\nvN = normalize(normalMatrix * objectNormal); vV = -mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vV;').replace('#include <opaque_fragment>', 'float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); outgoingLight = diffuseColor.rgb * (0.35 + f * 1.6); diffuseColor.a *= 0.35 + f;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'sv-ghost'; GHOSTS.set(hex, m); return m;
}
/** Dark silhouette with a faint outline glow (heroes whose spirit you have not found yet). */
export function silhouetteMaterial() {
  if (SIL) return SIL; SIL = new THREE.MeshBasicMaterial({ color: 0x05060c, fog: false });
  SIL.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vV;').replace('#include <project_vertex>', '#include <project_vertex>\n#if !defined( USE_ENVMAP ) && !defined( USE_SKINNING )\nvec3 objectNormal = vec3( normal );\n#endif\nvN = normalize(normalMatrix * objectNormal); vV = -mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vV;').replace('#include <opaque_fragment>', 'float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0); outgoingLight = mix(outgoingLight, vec3(0.45, 0.6, 1.0), f);\n#include <opaque_fragment>');
  };
  SIL.customProgramCacheKey = () => 'sv-sil'; return SIL;
}

// ------------------------------------------------------------------------------------------------ geometry builder
/** Collects primitive parts, each rigidly bound to one bone, with a colour (or a per-vertex colour function) and a glow amount. */
class Builder {
  /** lo: use cheaper spheres and capsules for small parts (bodies other people see, ~half the triangles). */
  constructor(lo = false) { this.parts = []; this.lo = lo; }
  /** grain: how much the painted, stony grain varies the colour (0 for glowing parts). */
  add(geo, bone, color, { glow = 0, m = null, grain = 0.07, spec = null } = {}) {
    if (m && (geo === G.sphere || geo === G.capsule || geo === G.ball)) { const e = m.elements, sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
      if ((geo === G.sphere || geo === G.ball) && sc < (this.lo ? 0.05 : 0.02)) geo = G.sphereLo; else if (geo === G.capsule && (this.lo || sc < 0.012)) geo = G.capsuleLo; }
    if (this.lod >= 2) { if (geo === G.sphere || geo === G.ball || geo === G.sphereLo) geo = G.sphereMin; else if (geo === G.capsule || geo === G.capsuleLo) geo = G.capsuleMin; else if (geo === G.palm || geo === G.slab || geo === G.palmLo || geo === G.slabLo) geo = G.boxMin; } // small glowing figures: the barest shapes (a hand is 35 pieces)
    else if (this.lod >= 1) { if (geo === G.sphere || geo === G.ball) geo = G.sphereLo; else if (geo === G.capsule) geo = G.capsuleLo; else if (geo === G.palm) geo = G.palmLo; else if (geo === G.slab) geo = G.slabLo; } // spirits
    else if (m && (geo === G.palm || geo === G.slab)) { const e = m.elements, sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); // small rounded blocks (finger plates) need few segments
      if (sc < 0.032) geo = geo === G.palm ? G.palmLo : G.slabLo; else if (this.lo) geo = geo === G.palm ? G.palmMid : G.slabMid; }
    const g = geo.clone(); if (m) g.applyMatrix4(m); if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1');
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.index) { const idx = []; for (let i = 0; i < g.attributes.position.count; i++) idx.push(i); g.setIndex(idx); }
    const n = g.attributes.position.count, col = new Float32Array(n * 3), gl = new Float32Array(n), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const P = g.attributes.position, N = g.attributes.normal; const gr = glow ? 0 : grain;
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const hex = typeof color === 'function' ? color(x, y, z, N.getX(i), N.getY(i), N.getZ(i)) : color; _c.setHex(hex);
      const j = gr ? 1 + gr * (hash3(x, y, z) - 0.5) * 2 : 1;
      col[i * 3] = _c.r * j; col[i * 3 + 1] = _c.g * j; col[i * 3 + 2] = _c.b * j; gl[i] = typeof glow === 'function' ? glow(x, y, z) : glow; si[i * 4] = bone; sw[i * 4] = 1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1)); g.setAttribute('aSpec', new THREE.BufferAttribute(new Float32Array(n).fill(spec ?? (glow ? 0.2 : 0.55)), 1)); // (separate pieces: gloves, plates, emblems are fairly glossy)
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    this.parts.push(g); return this;
  }
  /** A finished geometry that already has colours, glow and per-vertex skin weights (the sculpted body). */
  addSkinned(g) { if (!g.attributes.aSpec) g.setAttribute('aSpec', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.35), 1)); this.parts.push(g); return this; }
  geometry() { return mergeGeometries(this.parts, false); }
}
/** Stable pseudo-random 0..1 for a point (the painted grain is the same on every rebuild). */
function hash3(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14), sphereLo: new THREE.SphereGeometry(1, 9, 6), ball: new THREE.SphereGeometry(1, 16, 12), gem: new THREE.IcosahedronGeometry(1, 1), shard: new THREE.ConeGeometry(1, 1, 5),
  oct: new THREE.CylinderGeometry(1, 1, 1, 16, 1, false), cyl: new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), cylCap: new THREE.CylinderGeometry(1, 1, 1, 18, 1, false),
  cone: new THREE.ConeGeometry(1, 1, 12), torus: new THREE.TorusGeometry(1, 0.18, 8, 24), capsule: new THREE.CapsuleGeometry(1, 1, 4, 12), capsuleLo: new THREE.CapsuleGeometry(1, 1, 2, 8),
  palm: new RoundedBoxGeometry(1, 1, 1, 3, 0.38), slab: new RoundedBoxGeometry(1, 1, 1, 3, 0.3),
  sphereMin: new THREE.IcosahedronGeometry(1, 0), capsuleMin: new THREE.CylinderGeometry(0.92, 0.92, 2.7, 5, 1, false), boxMin: new THREE.BoxGeometry(1, 1, 1), torusLo: new THREE.TorusGeometry(1, 0.18, 5, 12),
  palmMid: new RoundedBoxGeometry(1, 1, 1, 2, 0.38), slabMid: new RoundedBoxGeometry(1, 1, 1, 2, 0.3), palmLo: new RoundedBoxGeometry(1, 1, 1, 1, 0.38), slabLo: new RoundedBoxGeometry(1, 1, 1, 1, 0.3),
};
const BAR = new THREE.CylinderGeometry(1, 1, 1, 5, 1, false); // a thin bar (lattices, seams): 1 long, radius 1, along Y
const M = (pos, quat, scale) => new THREE.Matrix4().compose(pos || V(), quat || new THREE.Quaternion(), scale instanceof THREE.Vector3 ? scale : V(scale ?? 1, scale ?? 1, scale ?? 1));
const ell = (pos, sx, sy, sz, quat) => M(pos, quat, V(sx, sy, sz));
const qFrom = (dir) => new THREE.Quaternion().setFromUnitVectors(Yup, _v.copy(dir).normalize());
/** Tapered octagonal limb from a (radius ra) to b (radius rb) with faceted joints. */
function limb(B, a, b, ra, rb, bone, color, glow = 0) {
  const d = _w.copy(b).sub(a), len = d.length(), q = qFrom(d), mid = a.clone().add(b).multiplyScalar(0.5);
  B.add(new THREE.CylinderGeometry(rb, ra, len, 8, 1, false), bone, color, { glow, m: M(mid, q, 1) });
  B.add(G.ball, bone, color, { glow, m: M(a, null, ra) }); B.add(G.ball, bone, color, { glow, m: M(b, null, rb) });
}

// ------------------------------------------------------------------------------------------------ hands
// Hand space (right hand; the left is mirrored in X): origin = centre of the controller handle, +X = back of the hand, -Y = where
// open fingers point, -Z = thumb. The palm sits on the +X side of the origin so curled fingers wrap around the handle.
// tilt: the grip frame describes holding a straight rod; a real Quest grip holds the handle diagonally, so the hand model is turned
// about X to put the knuckles forward, the thumb on top and the wrist where the real forearm is.
export const HAND = { ox: 0.02, tilt: 0.72 };
/** Where the wrist (top of the palm) is in grip space, for arms and IK. */
export function wristLocal(side, out = new THREE.Vector3(), scale = 1) { const s = side === 'left' || side === 0 ? -1 : 1; return out.set((HAND.ox + 0.006) * s, 0.084, 0).applyAxisAngle(Xax, HAND.tilt).multiplyScalar(scale); }
const FINGERS = [ // knuckle (y, z), segment lengths, radius, spread angle
  { z: -0.0265, y: -0.02, L: [0.036, 0.024, 0.02], r: 0.0097, sp: 0.14 }, // index
  { z: -0.0085, y: -0.0228, L: [0.039, 0.026, 0.021], r: 0.01, sp: 0.03 }, // middle
  { z: 0.0092, y: -0.0205, L: [0.036, 0.024, 0.02], r: 0.0095, sp: -0.07 }, // ring
  { z: 0.0258, y: -0.0155, L: [0.028, 0.019, 0.018], r: 0.0086, sp: -0.17 }, // pinky
];
const THUMB = { base: [-0.003, 0.043, -0.027], dir: [-0.4, -0.62, -0.66], L: [0.036, 0.03, 0.025], r: 0.0112 };
export const POSES = { // curls [thumb, index, middle, ring, pinky], spread
  relax: [[0.25, 0.16, 0.2, 0.24, 0.28], 0.45], open: [[0.05, 0.02, 0.02, 0.03, 0.04], 1], fist: [[0.85, 1, 1, 1, 1], 0], point: [[0.75, 0, 1, 1, 1], 0.1],
  spread: [[0, 0, 0, 0, 0], 1.8], pinch: [[0.55, 0.6, 0.18, 0.14, 0.1], 0.35], grip: [[0.7, 0.86, 0.9, 0.92, 0.94], 0.1], claw: [[0.4, 0.52, 0.56, 0.58, 0.62], 1.5],
  sling: [[0.05, 0, 1, 1, 0], 1.2], flat: [[0.1, 0.06, 0.06, 0.06, 0.08], 0.7], hold: [[0.6, 0.66, 0.7, 0.72, 0.74], 0.05],
};
/** Centre of a held handle in hand-model space (the 'hold' pose wraps around it). */
export const HOLD = { x: -0.008, y: -0.012 };
/**
 * Adds a hand to a builder. `toMesh` maps hand space into mesh space (identity for a stand-alone hand); the palm hangs on bone
 * `wristBone`; `shift` is the grip origin in that bone's frame (zero when the bone sits at the grip origin);
 * `newBone(parentIndex, localPosition)` creates bones. Returns the finger bone indices [thumb, index, middle, ring, pinky][3].
 */
/** Hand size: big, chunky cartoon hands (the references' hands are as big as their heads). */
const handK = (spec) => (spec.kind === 'monkey' ? 1.42 : 1.4) * (spec.handScale || 1);
function addHand(B, spec, side, toMesh, wristBone, newBone, shift = V()) {
  const s = side === 'left' ? -1 : 1, monkey = spec.kind === 'monkey'; const k = handK(spec), W = 1.3, RF = 1.3; // W: wider palm, RF: thicker fingers
  const dark = monkey ? spec.skin : mix(spec.glove, 0x12141c, 0.55); // palms and the underside of the fingers
  const palmC = monkey ? spec.skin : dark, backC = monkey ? spec.fur : spec.glove, fingC = monkey ? shade(spec.skin, 0.92) : dark, plateC = monkey ? spec.fur : spec.glove;
  const T = _m.copy(toMesh).multiply(new THREE.Matrix4().makeTranslation(HAND.ox * s, 0, 0)).clone(); const inv = T.clone().invert();
  const at = (m) => T.clone().multiply(m);
  const side2 = (a, b) => (x, y, z, nx, ny, nz) => { _v.set(nx, ny, nz).transformDirection(inv); return _v.x * s < -0.25 ? a : b; }; // palm side vs back
  const base = (x, y, z) => V(x * s + HAND.ox * s, y, z).add(shift);
  // palm (chiselled block), thenar pad, knuckle guards, cuff
  B.add(G.palm, wristBone, side2(palmC, backC), { m: at(M(V(0.007 * s, 0.026 * k, 0), null, V(0.036 * k, 0.09 * k, 0.09 * k * W))) });
  B.add(G.ball, wristBone, palmC, { m: at(ell(V(-0.007 * s, 0.038, -0.022 * W), 0.013 * k, 0.03 * k, 0.022 * k)) });
  B.add(G.ball, wristBone, palmC, { m: at(ell(V(-0.006 * s, 0.042, 0.026 * W), 0.01 * k, 0.026 * k, 0.016 * k)) });
  for (const f of FINGERS) B.add(G.palm, wristBone, plateC, { m: at(M(V(0.014 * s, f.y * k + 0.006, f.z * k * W), null, V(0.017 * k, 0.022 * k, f.r * 2.5 * k))) });
  const cuffR = monkey ? 0.048 : 0.046;
  B.add(G.oct, wristBone, spec.cuff, { m: at(M(V(0.006 * s, 0.09 * k, 0), null, V(cuffR, 0.03, cuffR * 1.15))) });
  if (!monkey) B.add(G.oct, wristBone, shade(spec.cuff, 1.3), { m: at(M(V(0.006 * s, 0.073 * k, 0), null, V(cuffR * 1.06, 0.012, cuffR * 1.2))) });
  const bones = [];
  // thumb: a chain from the base of the palm, pointing forward along the handle
  const tDir = V(THUMB.dir[0] * s, THUMB.dir[1], THUMB.dir[2]).normalize(); const tb = []; let parent = wristBone; const t0 = V(THUMB.base[0] * s, THUMB.base[1], THUMB.base[2] * W); let prev = t0.clone();
  const tips = []; // per chain: the fingertip's centre in its last bone's frame, and its radius (hands stand on these: player.js)
  for (let j = 0; j < 3; j++) {
    const L = THUMB.L[j] * k; const bi = newBone(parent, j === 0 ? base(THUMB.base[0], THUMB.base[1], THUMB.base[2] * W) : tDir.clone().multiplyScalar(THUMB.L[j - 1] * k)); tb.push(bi);
    const a = prev.clone(), b = prev.clone().addScaledVector(tDir, L); const r = THUMB.r * RF * k * (j === 0 ? 1.15 : 1 - j * 0.07);
    B.add(G.capsule, bi, j === 0 ? palmC : side2(fingC, plateC), { m: at(M(a.clone().add(b).multiplyScalar(0.5), qFrom(tDir), V(r, L * 0.5, r))) });
    if (j === 2 && monkey) B.add(G.sphere, bi, shade(spec.skin, 0.7), { m: at(ell(b.clone().addScaledVector(tDir, -0.008).add(V(0.006 * s, 0, 0)), 0.006, 0.008, 0.008)) });
    prev = b; parent = bi;
  }
  bones.push(tb); tips.push({ off: tDir.clone().multiplyScalar(THUMB.L[2] * k), r: THUMB.r * RF * k * 0.86 });
  for (const f of FINGERS) {
    const fb = []; let par = wristBone, y = f.y * k; const fz = f.z * k * W, claw = spec.style === 'talons' && FINGERS.indexOf(f) < 3; // (0.27: exactly three claws a hand: index, middle and ring finger)
    for (let j = 0; j < 3; j++) {
      const L = f.L[j] * k, bi = newBone(par, j === 0 ? base(0.004, f.y * k, fz) : V(0, -f.L[j - 1] * k, 0)); fb.push(bi);
      const r = f.r * RF * k * (1 - j * 0.07);
      B.add(G.capsule, bi, side2(fingC, plateC), { m: at(M(V(0.004 * s, y - L / 2, fz), null, V(r, L * 0.5 + r * 0.1, r))) });
      if (!monkey && j < 2) B.add(G.slab, bi, plateC, { m: at(M(V(0.004 * s + r * 0.62 * s, y - L * 0.5, fz), null, V(r * 0.9, L * 0.7, r * 1.7))) }); // armour plate on the back of the finger
      if (spec.style === 'plate') B.add(G.slabLo, bi, spec.trim, { m: at(M(V(0.004 * s + r * 0.5 * s, y - L * (j === 2 ? 0.3 : 0.5), fz), null, V(r * 1.25, L * 0.2, r * 2.12))) }); // a bronze band round the back of every finger joint
      if (j === 2 && claw) { // a long hooked bone claw: a thick root growing out of the fingertip and a thinner point bent in towards the palm
        const flip = new THREE.Quaternion().setFromAxisAngle(Xax, Math.PI), q1 = new THREE.Quaternion().setFromAxisAngle(Zax, -s * 0.25).multiply(flip), q2 = new THREE.Quaternion().setFromAxisAngle(Zax, -s * 0.85).multiply(flip);
        // (0.27.3: nearly twice as long and half as wide again: 15 cm of claw beyond each fingertip)
        // (0.27.4: a third bigger again: 19.5 cm of claw beyond each fingertip, and thicker)
        B.add(G.cone, bi, 0xf2e8cf, { m: at(M(V(0.005 * s, y - L - 0.0715, fz), q1, V(0.0235, 0.1625, 0.018))) }); B.add(G.cone, bi, 0xfff6e2, { m: at(M(V(-0.038 * s, y - L - 0.170, fz), q2, V(0.016, 0.0975, 0.0135))) });
      }
      if (j === 2 && spec.style === 'stone') B.add(G.gem, bi, spec.trim, { m: at(ell(V(0.008 * s, y - L * 0.5, fz), r * 0.8, L * 0.55, r * 0.95)) });
      if (j === 2 && monkey) B.add(G.sphere, bi, shade(spec.skin, 0.7), { m: at(ell(V(0.01 * s, y - L * 0.6, fz), 0.0045, 0.008, 0.007)) }); // nails
      y -= L; par = bi;
    }
    bones.push(fb); const L2 = f.L[2] * k, r2 = f.r * RF * k * 0.86;
    tips.push(claw ? { off: V(-0.065 * s, -L2 - 0.195, 0), r: 0.006 } : { off: V(0, -L2 - r2 * 0.1, 0), r: r2 });
  }
  // glove styles (rigid on the palm)
  const st = spec.style;
  if (st === 'plate') { // after the player's model: a navy plate on the back of the hand in a bronze frame with a crossed lattice, bronze knuckles, and a short navy cuff that tucks into the model's own bracer
    const bz = spec.trim, bar = (a, b, r, col = bz) => { const d = b.clone().sub(a); B.add(BAR, wristBone, col, { m: at(M(a.clone().add(b).multiplyScalar(0.5), qFrom(d), V(r, d.length(), r))) }); };
    for (const f of FINGERS) B.add(G.slabLo, wristBone, bz, { m: at(M(V(0.024 * s, f.y * k + 0.004, f.z * k * W), null, V(0.012 * k, 0.014 * k, f.r * 2.35 * k))) }); // knuckles
    B.add(G.palmMid, wristBone, spec.glove, { m: at(M(V(0.025 * s, 0.03, 0), null, V(0.014, 0.07, 0.092 * W))) }); // the plate
    const x = 0.034 * s, z = 0.05 * W; bar(V(x, 0.062, -z), V(x, 0.062, z), 0.0042); bar(V(x, -0.002, -z), V(x, -0.002, z), 0.0042); bar(V(x, -0.002, -z), V(x, 0.062, -z), 0.0042); bar(V(x, -0.002, z), V(x, 0.062, z), 0.0042); // its frame
    bar(V(x, 0.0, -z), V(x, 0.06, z), 0.0034); bar(V(x, 0.06, -z), V(x, 0.0, z), 0.0034); B.add(G.sphereLo, wristBone, trueGlow(spec.glow), { glow: 1, m: at(M(V(x + 0.002 * s, 0.03, 0), null, 0.0075)) }); // the lattice, and a spark where it crosses
    B.add(new THREE.CylinderGeometry(1, 0.86, 1, 10, 1, false), wristBone, spec.glove, { m: at(M(V(0.006 * s, 0.108, 0), null, V(0.054, 0.076, 0.06))) }); // the cuff
    B.add(new THREE.CylinderGeometry(1, 1, 1, 10, 1, false), wristBone, bz, { m: at(M(V(0.006 * s, 0.073, 0), null, V(0.052, 0.013, 0.058))) }); // a bronze rim at the wrist
  }
  if (st === 'gauntlet') {
    B.add(G.palm, wristBone, spec.trim2, { m: at(M(V(0.024 * s, 0.024, 0), null, V(0.014, 0.066, 0.088 * W))) });
    B.add(new THREE.CylinderGeometry(1, 0.84, 1, 8, 1, false), wristBone, spec.trim2, { m: at(M(V(0.006 * s, 0.11, 0), null, V(0.056, 0.085, 0.062))) });
    B.add(G.sphere, wristBone, spec.glow, { glow: 1, m: at(M(V(0.032 * s, 0.032, 0), null, 0.011)) });
  }
  if (st === 'disc') { B.add(G.cylCap, wristBone, spec.glow, { glow: 1, m: at(M(V(-0.0125 * s, 0.026, 0), new THREE.Quaternion().setFromAxisAngle(Zax, Math.PI / 2), V(0.026, 0.005, 0.026))) });
    B.add(G.cylCap, wristBone, spec.glow, { glow: 1, m: at(M(V(0.006 * s + 0.05 * s, 0.1, 0), new THREE.Quaternion().setFromAxisAngle(Zax, Math.PI / 2), V(0.02, 0.006, 0.02))) }); }
  if (st === 'gem' || st === 'ring' || st === 'wrap' || st === 'fist') B.add(G.sphere, wristBone, spec.glow, { glow: 1, m: at(ell(V(0.026 * s, 0.03, 0), 0.007, 0.013, 0.013)) });
  if (st === 'ring') B.add(G.torus, wristBone, spec.glow, { glow: 1, m: at(M(V(0.006 * s, 0.07, 0), new THREE.Quaternion().setFromAxisAngle(Xax, Math.PI / 2), V(0.047, 0.051, 0.035))) });
  if (st === 'wrap') for (const y of [0.004, 0.032]) B.add(G.cylCap, wristBone, spec.trim2, { m: at(M(V(0.006 * s, y, 0), new THREE.Quaternion().setFromAxisAngle(Zax, Math.PI / 2), V(0.0095, 0.036, 0.05))) });
  if (st === 'spools') { // thread launchers: a ring of mint lights on the inside of each wrist
    B.add(G.oct, wristBone, shade(spec.suit, 1.4), { m: at(M(V(-0.016 * s, 0.078, 0), null, V(0.02, 0.04, 0.024))) });
    B.add(G.torus, wristBone, spec.glow, { glow: 1, m: at(M(V(-0.016 * s, 0.06, 0), qX(Math.PI / 2), V(0.019, 0.023, 0.03))) });
    B.add(G.sphere, wristBone, spec.glow, { glow: 1, m: at(M(V(-0.03 * s, 0.058, 0), null, 0.0075)) });
    B.add(G.oct, wristBone, spec.trim, { m: at(M(V(0.006 * s, 0.098, 0), null, V(0.05, 0.022, 0.056))) });
  }
  if (st === 'stone') { // rock plates over the back of the hand, glowing cracks between them
    // (0.27.2: everything here is placed for the hand's real size. On Gamma Breaker's big hands the cracks used to sit inside the palm, out of sight)
    const q = k / 1.4, px = (0.027 + (k - 1.4) * 0.018) * s, cx = px + (0.0126 * k + 0.001) * s, cr = spec.look && spec.look.crystals ? 0.0042 : 0.003;
    B.add(G.gem, wristBone, spec.trim, { m: at(ell(V(px, 0.032 * q, -0.016 * q), 0.014 * k, 0.032 * k, 0.03 * k)) }); B.add(G.gem, wristBone, shade(spec.trim, 1.25), { m: at(ell(V(px - 0.002 * s, 0.028 * q, 0.024 * q), 0.013 * k, 0.028 * k, 0.026 * k)) });
    B.add(G.capsule, wristBone, spec.glow, { glow: 1, m: at(M(V(cx, 0.03 * q, 0.003 * q), qX(0.3), V(cr, 0.034 * q, cr))) }); B.add(G.capsule, wristBone, spec.glow, { glow: 1, m: at(M(V(cx - 0.005 * q * s, 0.062 * q, -0.014 * q), qX(-0.9), V(cr, 0.018 * q, cr))) });
    if (spec.look && spec.look.crystals) { B.add(G.capsule, wristBone, spec.glow, { glow: 1, m: at(M(V(cx - 0.0075 * q * s, 0.004 * q, 0.02 * q), qX(1.0), V(cr, 0.016 * q, cr))) }); B.add(G.capsule, wristBone, spec.glow, { glow: 1, m: at(M(V(cx - 0.005 * q * s, 0.045 * q, 0.03 * q), qX(-0.5), V(cr, 0.014 * q, cr))) }); }
  }
  bones.tips = tips; return bones;
}
// Thumb key poses (right hand, hand space): segment directions when the thumb is out (0) and folded over the fist (1).
// Each bone's local rotation is precomputed for both and blended, so the thumb always moves along a natural path.
const THUMB_KEYS = [
  [[-0.35, -0.5, -0.79], [-0.3, -0.6, -0.74], [-0.24, -0.66, -0.71]],
  [[-0.83, -0.45, -0.33], [-0.55, -0.5, 0.67], [-0.1, -0.4, 0.91]],
];
const THUMB_Q = { 1: [], [-1]: [] };
for (const s of [1, -1]) {
  const rest = V(THUMB.dir[0] * s, THUMB.dir[1], THUMB.dir[2]).normalize();
  for (const key of THUMB_KEYS) {
    const out = []; let prevQ = new THREE.Quaternion();
    for (const d of key) { const D = V(d[0] * s, d[1], d[2]).normalize(); const Q = new THREE.Quaternion().setFromUnitVectors(rest, D); out.push(prevQ.clone().invert().multiply(Q)); prevQ = Q; }
    THUMB_Q[s].push(out);
  }
}
/** Bone rotations for curls [thumb, index, middle, ring, pinky] (0..1) and finger spread. */
function poseHand(bones, side, curls, spread) {
  const s = side === 'left' ? -1 : 1;
  for (let f = 1; f < 5; f++) { const c = curls[f], F = FINGERS[f - 1], b = bones[f];
    b[0].quaternion.setFromAxisAngle(Zax, -s * c * 1.5); _q.setFromAxisAngle(Xax, F.sp * spread * (1 - c * 0.6)); b[0].quaternion.premultiply(_q);
    b[1].quaternion.setFromAxisAngle(Zax, -s * c * 1.62); b[2].quaternion.setFromAxisAngle(Zax, -s * c * 1.1); }
  const t = Math.min(1, Math.max(0, curls[0])), K = THUMB_Q[s];
  for (let j = 0; j < 3; j++) bones[0][j].quaternion.slerpQuaternions(K[0][j], K[1][j], t);
}

/** Palette -> colours used by the builders. */
export function specFor(look, pal, extra = {}) {
  const trim2 = shade(pal.trim, 0.8);
  return { kind: 'hero', suit: pal.suit, trim: pal.trim, trim2, glow: pal.glow, glove: look.glovec ? parseInt(look.glovec, 16) : look.glove === 'stone' || look.gsuit ? pal.suit : pal.trim, cuff: look.glove === 'stone' ? pal.trim : shade(pal.trim, 0.72), style: look.glove || 'fist', look, bulk: look.bulk || 1, handScale: look.hands || 1, ...extra };
}
export function shade(hex, k) { const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255; return (Math.min(255, Math.round(r * k)) << 16) | (Math.min(255, Math.round(g * k)) << 8) | Math.min(255, Math.round(b * k)); }
/** The colour to paint a glowing part so that it comes out as `hex` on screen. A glowing part is lit AND shines (about 2.2 times its
 *  colour in all), which washes a light blue out to a pale cyan: this hands back the colour a 2.2th as bright, measured in linear light. */
export function trueGlow(hex) { const f = (c) => { const l = Math.pow(c / 255, 2.2) / 2.2; return Math.round(Math.pow(l, 1 / 2.2) * 255); }; return (f((hex >> 16) & 255) << 16) | (f((hex >> 8) & 255) << 8) | f(hex & 255); }
export function mix(a, b, t) { const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t, g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t, bl = (a & 255) * (1 - t) + (b & 255) * t; return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl); }

/** A stand-alone skinned hand (first person). Put `group` at the grip pose; call update(curls, spread, dt) every frame. */
export function buildHand(spec, side) {
  const B = new Builder(), bones = []; const newBone = (parent, pos) => { const b = new THREE.Bone(); b.position.copy(pos); if (parent >= 0) bones[parent].add(b); bones.push(b); return bones.length - 1; };
  newBone(-1, V()); const fingers = addHand(B, spec, side, new THREE.Matrix4(), 0, newBone);
  const mesh = new THREE.SkinnedMesh(B.geometry(), charMaterial()); mesh.add(bones[0]); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false;
  mesh.quaternion.setFromAxisAngle(Xax, HAND.tilt); const group = new THREE.Group(); group.add(mesh); group.name = 'hand-' + side;
  const cur = [...POSES.relax[0]]; let spr = POSES.relax[1]; const fb = fingers.map((ch) => ch.map((i) => bones[i]));
  const tipOff = fingers.tips.map((t) => t.off), tips = tipOff.map(() => new THREE.Vector3()), tipR = fingers.tips.map((t) => t.r);
  const hand = { group, mesh, side, curls: cur, spread: spr, tips, tipR,
    /** Where each fingertip is now, relative to the grip point in the grip's orientation (scale included). Call after posing. */
    measureTips() { group.updateMatrixWorld(true); _qi.copy(group.quaternion).invert(); for (let f = 0; f < 5; f++) tips[f].copy(tipOff[f]).applyMatrix4(fb[f][2].matrixWorld).sub(group.position).applyQuaternion(_qi); },
    /** Ease the fingers toward target curls (fast, like real fingers). */
    update(target, spread, dt) { const e = 1 - Math.exp(-24 * dt); for (let i = 0; i < 5; i++) cur[i] += (target[i] - cur[i]) * e; spr += (spread - spr) * e; hand.spread = spr; poseHand(fb, side, cur, spr); },
    snap(target, spread) { for (let i = 0; i < 5; i++) cur[i] = target[i]; spr = spread; poseHand(fb, side, cur, spr); },
    dispose() { mesh.geometry.dispose(); if (mesh.skeleton) mesh.skeleton.dispose(); } }; // (0.28.1: the skeleton's bone texture too. Without it every hero change left two textures behind on the GPU, one per hand)
  poseHand(fb, side, cur, spr); group.userData.hand = hand; return hand;
}

// ------------------------------------------------------------------------------------------------ first-person arms
/** Upper arm + elbow + forearm from a virtual shoulder to the wrist of each hand. Stretches when your (scaled) reach is longer. */
export class FirstPersonArms {
  constructor(scene) { this.scene = scene; this.group = new THREE.Group(); this.group.name = 'fp-arms'; scene.add(this.group); this.parts = []; this.yaw = 0; this.visible = true; this.scale = 1; }
  dispose() { for (const p of this.parts) if (!p.geometry.userData.shared) p.geometry.dispose(); this.parts.length = 0; this.group.parent && this.group.parent.remove(this.group); }
  build(spec) {
    for (const p of this.parts) { this.group.remove(p); if (!p.geometry.userData.shared) p.geometry.dispose(); } this.parts.length = 0;
    const monkey = spec.kind === 'monkey', up = monkey ? spec.fur : spec.suit, fore = monkey ? spec.fur : (spec.style === 'stone' ? spec.suit : spec.suit), band = monkey ? shade(spec.fur, 0.85) : spec.glove;
    const finish = (B) => { const g = B.geometry(); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); const m = new THREE.Mesh(g, charMaterial()); m.frustumCulled = false; this.group.add(m); this.parts.push(m); return m; };
    // a unit-length octagonal segment along +Y (stretched to the real bone length every frame); extras are placed along it (0..1)
    const seg = (r0, r1, col, extra) => { const B = new Builder(); B.add(new THREE.CylinderGeometry(r1, r0, 1, 8, 1, false).translate(0, 0.5, 0), 0, col); if (extra) extra(B); return finish(B); };
    const ball = (r, col) => { const B = new Builder(); B.add(G.ball, 0, col, { m: M(null, null, r) }); return finish(B); };
    this.wk = handK(spec) / 1.04; // big cartoon hands: the wrist sits further back
    const t = monkey ? 1.2 : 1.0, glowDisc = !monkey && (spec.style === 'disc' || spec.style === 'spools' || spec.style === 'gauntlet');
    const model = !monkey && spec.look && spec.look.model && hasModel(spec.look.model) ? spec.look.model : null; // a hero with a real 3D model wears that model's own forearms
    const modelFore = (i) => { const m = new THREE.Mesh(modelForearm(model, i ? 'R' : 'L'), modelMaterial(model, ENV)); m.frustumCulled = false; this.group.add(m); this.parts.push(m); return m; };
    this.arms = [0, 1].map((_, i) => ({
      upper: seg(0.05 * t, 0.044 * t, up, monkey ? null : (B) => B.add(G.oct, 0, band, { m: M(V(0, 0.86, 0), null, V(0.05 * t, 0.07, 0.05 * t)) })),
      elbow: ball(0.046 * t, monkey ? up : shade(spec.suit, 0.7)),
      fore: model ? modelFore(i) : seg(0.043 * t, 0.054 * t, fore, (B) => {
        if (monkey) return;
        B.add(G.oct, 0, band, { m: M(V(0, 0.8, 0), null, V(0.058 * t, 0.24, 0.058 * t)) }); // bracer over the wrist half
        if (spec.look && spec.look.crystals) { // 0.27.2: glowing cracks along the forearm and small crystals growing out near the elbow
          // (this piece is one unit long and is stretched to the arm's real length, about 0.28 m, so sizes along it are written 3.6 times larger)
          for (const [a, y, h, R] of [[0.5, 0.3, 0.075, 0.049], [2.6, 0.36, 0.09, 0.05], [4.4, 0.27, 0.07, 0.049], [1.5, 0.8, 0.06, 0.0615], [3.6, 0.76, 0.07, 0.0615], [5.5, 0.84, 0.05, 0.0615]]) B.add(G.capsule, 0, spec.glow, { glow: 1, m: M(V(Math.cos(a) * R * t, y, Math.sin(a) * R * t), null, V(0.0042, h, 0.0042)) });
          for (const [a, y, len] of [[1.3, 0.2, 0.07], [3.4, 0.27, 0.055], [5.3, 0.16, 0.05], [0.2, 0.12, 0.04]]) { const rad = V(Math.cos(a), 0, Math.sin(a)), tan = V(-Math.sin(a), 0, Math.cos(a));
            B.add(G.shard, 0, spec.glow, { glow: 1, m: new THREE.Matrix4().makeBasis(tan.multiplyScalar(0.015), rad.clone().multiplyScalar(len).add(V(0, -0.1, 0)), V(0, 0.054, 0)).setPosition(rad.x * (0.044 * t + len * 0.5), y - 0.05, rad.z * (0.044 * t + len * 0.5)) }); }
        }
        B.add(G.oct, 0, shade(band, 1.3), { m: M(V(0, 0.67, 0), null, V(0.061 * t, 0.03, 0.061 * t)) });
        if (glowDisc) B.add(G.cylCap, 0, spec.glow, { glow: 1, m: M(V(0.058 * t, 0.8, 0), qZ(Math.PI / 2), V(0.022, 0.008, 0.022)) });
        if (spec.look && spec.look.lines) B.add(G.capsule, 0, spec.glow, { glow: 1, m: M(V(0, 0.4, 0.05 * t), null, V(0.005, 0.2, 0.005)) });
      }),
    }));
  }
  /** Shoulders hang off the head (yaw follows the gaze, smoothed); IK puts each elbow down and out. */
  update(rig, dt, show, off) {
    this.group.visible = show && this.visible && !!this.arms; if (!this.group.visible) return;
    const f = _v.copy(rig.headDir); f.y = 0; if (f.lengthSq() < 1e-4) f.set(0, 0, -1); f.normalize(); const want = Math.atan2(f.x, f.z); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 6);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = -fz, rz = fx; // forward and right on the ground plane
    for (let i = 0; i < 2; i++) {
      const A = this.arms[i], w = rig.hands[i], side = i === 0 ? -1 : 1; const vis = w.present; A.upper.visible = A.elbow.visible = A.fore.visible = vis; if (!vis) continue;
      const S = _sh.set(rig.head.x + rx * side * 0.19 - fx * 0.06, rig.head.y - 0.25, rig.head.z + rz * side * 0.19 - fz * 0.06);
      const W = wristLocal(i, _wr, (this.scale || 1) * (this.wk || 1)).applyQuaternion(w.quat).add(w.pos); if (off) W.add(off[i]); // wrist = top of the palm
      const dist = S.distanceTo(W); const k = Math.max(1, dist / 0.56); const a = 0.29 * k, b = 0.27 * k;
      const dir = _dr.copy(W).sub(S).normalize(); const x = Math.min(a, (a * a - b * b + dist * dist) / (2 * dist)); const h = Math.sqrt(Math.max(0, a * a - x * x));
      const pole = _pl.set(rx * side * 0.6, -1, -fz * 0.15 + 0); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const E = _el.copy(S).addScaledVector(dir, x).addScaledVector(pole, h);
      place(A.upper, S, E); place(A.fore, E, W); A.elbow.position.copy(E);
      // roll the forearm so its outer face (bracer light) turns with the back of the hand
      const fd = _dr.copy(W).sub(E).normalize(), hx = _pl.set(side, 0, 0).applyQuaternion(w.quat); hx.addScaledVector(fd, -hx.dot(fd));
      if (hx.lengthSq() > 1e-6) { hx.normalize(); const cx = _el.set(1, 0, 0).applyQuaternion(A.fore.quaternion); const ang = Math.atan2(_sh.crossVectors(cx, hx).dot(fd), cx.dot(hx)); A.fore.quaternion.premultiply(_q.setFromAxisAngle(fd, ang)); }
    }
  }
}
const _sh = V(), _wr = V(), _dr = V(), _pl = V(), _el = V();
function place(mesh, a, b) { const d = _v.copy(b).sub(a); const len = d.length(); mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(Yup, d.multiplyScalar(1 / Math.max(len, 1e-5))); mesh.scale.set(1, len, 1); }

// ------------------------------------------------------------------------------------------------ bodies (floating busts)
const SKIN = [0xf1c9a5, 0xe0ac85, 0xc68a5e, 0x9a6440, 0x6b4430];
export const SKIN_TONES = SKIN;
/** Joint heights (m) of a floating bust (no legs): root at the bottom of the torso, facing -Z. */
const BODY_P = {
  hero: (bw) => ({ base: 0, waist: 0.07, spine: 0.16, chest: 0.33, neck: 0.52, head: 0.56, headC: 0.68, eye: 0.69, sh: [0.27 * bw, 0.47], el: [0.33 * bw, 0.18], wr: [0.355 * bw, -0.085] }),
  monkey: () => ({ base: 0, waist: 0.07, spine: 0.15, chest: 0.3, neck: 0.42, head: 0.46, headC: 0.56, eye: 0.585, sh: [0.27, 0.42], el: [0.36, 0.13], wr: [0.4, -0.15] }),
};
// torso silhouettes [height, radius] (the cross-section is an ellipse, wider than deep)
const TORSO = {
  hero: [[0, 0], [0.008, 0.07], [0.03, 0.098], [0.07, 0.108], [0.12, 0.112], [0.19, 0.126], [0.26, 0.152], [0.33, 0.185], [0.4, 0.204], [0.455, 0.2], [0.5, 0.17], [0.54, 0.112], [0.565, 0.056], [0.57, 0]],
  monkey: [[0, 0], [0.01, 0.08], [0.04, 0.13], [0.1, 0.165], [0.18, 0.195], [0.27, 0.226], [0.34, 0.236], [0.4, 0.222], [0.45, 0.172], [0.49, 0.092], [0.5, 0]],
};
const qX = (a) => new THREE.Quaternion().setFromAxisAngle(Xax, a), qY = (a) => new THREE.Quaternion().setFromAxisAngle(Yup, a), qZ = (a) => new THREE.Quaternion().setFromAxisAngle(Zax, a);
/** Torso radius at height y (piecewise linear through the silhouette). */
function profR(pts, y) { if (y <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) { const [y0, r0] = pts[i - 1], [y1, r1] = pts[i]; return r0 + (r1 - r0) * (y - y0) / Math.max(1e-6, y1 - y0); } return pts[pts.length - 1][1]; }
/** The torso: a faceted lathe (10 sides, a ridge down the middle of the chest), squashed into an ellipse. */
function torsoGeo(pts, sx, sz, segs = 10) { const g = new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r, y)), segs); g.scale(sx, 1, sz); return g; }
/**
 * A curved armour plate that hugs the torso: the band between heights y0..y1 and angles a0..a1 (0 = the middle of the back, PI = the
 * middle of the chest), standing `lift` off the surface, `thick` thick, with chamfered edges.
 */
function plateGeo(pts, sx, sz, y0, y1, a0, a1, lift = 0.008, thick = 0.016, ch = 0.008) {
  const A0 = typeof a0 === 'function' ? a0 : () => a0, A1 = typeof a1 === 'function' ? a1 : () => a1; const span = Math.max(Math.abs(A1(0) - A0(0)), Math.abs(A1(1) - A0(1))), dir = A1(0.5) >= A0(0.5) ? 1 : -1;
  const full = span >= Math.PI * 2 - 1e-3, segA = Math.max(2, Math.ceil(span / 0.3)), segY = Math.max(1, Math.ceil((y1 - y0) / 0.05));
  const pos = [], idx = [];
  const pt = (y, a, off) => { const r = profR(pts, y) + off; return [Math.sin(a) * r * sx, y, Math.cos(a) * r * sz]; };
  const rMid = profR(pts, (y0 + y1) / 2) || 0.1, chA = full ? 0 : Math.min(span * 0.2, ch / rMid) * dir, chY = Math.min((y1 - y0) * 0.25, ch);
  const grid = (ya, yb, inset, off) => { const base = pos.length / 3; for (let j = 0; j <= segY; j++) { const t = j / segY, y = ya + (yb - ya) * t, tt = (y - y0) / Math.max(1e-6, y1 - y0), aa = A0(tt) + inset, ab = A1(tt) - inset; for (let i = 0; i <= segA; i++) pos.push(...pt(y, aa + (ab - aa) * i / segA, off)); } return base; };
  const O = grid(y0 + chY, y1 - chY, chA, lift + thick), I = grid(y0, y1, 0, lift), at = (b, i, j) => b + j * (segA + 1) + i;
  a0 = A0(0.5); a1 = A1(0.5);
  for (let j = 0; j < segY; j++) for (let i = 0; i < segA; i++) { idx.push(at(O, i, j), at(O, i + 1, j), at(O, i, j + 1), at(O, i + 1, j), at(O, i + 1, j + 1), at(O, i, j + 1)); }
  for (let i = 0; i < segA; i++) { // bottom and top bevels
    idx.push(at(I, i, 0), at(I, i + 1, 0), at(O, i, 0), at(I, i + 1, 0), at(O, i + 1, 0), at(O, i, 0));
    idx.push(at(I, i, segY), at(O, i, segY), at(I, i + 1, segY), at(I, i + 1, segY), at(O, i, segY), at(O, i + 1, segY));
  }
  if (!full) for (let j = 0; j < segY; j++) { // side bevels
    idx.push(at(I, 0, j), at(O, 0, j), at(I, 0, j + 1), at(I, 0, j + 1), at(O, 0, j), at(O, 0, j + 1));
    idx.push(at(I, segA, j), at(I, segA, j + 1), at(O, segA, j), at(I, segA, j + 1), at(O, segA, j + 1), at(O, segA, j));
  }
  if (a1 < a0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A point on the torso surface (for emblems and trims): height y, angle a, standing off by `off`. */
function onTorso(pts, sx, sz, y, a, off = 0) { const r = profR(pts, y) + off; return V(Math.sin(a) * r * sx, y, Math.cos(a) * r * sz); }
/** Two angular glowing eye slits (inner corners lower, like a frown) on a face of half-width ~0.1 at depth z. */
function eyeSlits(B, bone, col, cy, z, { w = 0.04, h = 0.014, x = 0.04, tilt = 0.32, depth = 0.014 } = {}) {
  for (const s of [-1, 1]) B.add(G.slab, bone, col, { glow: 1, m: M(V(s * x, cy, z), qZ(s * tilt).multiply(qY(s * 0.32)), V(w, h, depth)) });
}
/** Split every edge longer than L (each triangle into 2, 3 or 4, so neighbours stay joined) until none is left: a flat shape can then bend over a curved surface. */
function subdivide(geo, L = 0.012) {
  let p = Array.from((geo.index ? geo.toNonIndexed() : geo).attributes.position.array); const L2 = L * L;
  const d2 = (u, v) => (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2 + (u[2] - v[2]) ** 2, mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2];
  for (let pass = 0; pass < 10; pass++) {
    const out = []; let split = false; const put = (a, b, c) => out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < p.length; i += 9) {
      const v0 = [[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]], long = [0, 1, 2].map((k) => d2(v0[k], v0[(k + 1) % 3]) > L2), n = long.filter(Boolean).length;
      if (!n) { put(v0[0], v0[1], v0[2]); continue; }
      split = true; const r = n === 1 ? long.indexOf(true) : n === 2 ? (long.indexOf(false) + 1) % 3 : 0, a = v0[r], b = v0[(r + 1) % 3], c = v0[(r + 2) % 3];
      if (n === 1) { const m = mid(a, b); put(a, m, c); put(m, b, c); }
      else if (n === 2) { const m1 = mid(a, b), m2 = mid(b, c); put(m1, b, m2); put(a, m1, m2); put(a, m2, c); }
      else { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); put(a, ab, ca); put(ab, b, bc); put(ca, bc, c); put(ab, bc, ca); }
    }
    p = out; if (!split) break;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g;
}
/**
 * Press a flat shape (in the XY plane, facing +Z) onto the front of a sculpted surface: place(x, y) -> [x, y] in model space,
 * dz = how far in front of the surface it floats. It ends up facing out (-Z) and following every curve.
 */
function pressed(B, bone, front, shape, place, col, { dz = 0.0035, glow = 0.95, L = 0.012, fallback = -0.13, mirrored = false } = {}) {
  const src = (shape.index ? shape.toNonIndexed() : shape).attributes.position, flat = new THREE.BufferGeometry(), fa = new Float32Array(src.count * 3);
  for (let i = 0; i < src.count; i++) { const [x, y] = place(src.getX(i), src.getY(i)); fa[i * 3] = x; fa[i * 3 + 1] = y; }
  flat.setAttribute('position', new THREE.BufferAttribute(fa, 3));
  const e = subdivide(flat, L), pa = e.attributes.position, a = pa.array; // split in model space, then lay every point onto the surface
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, (front(x, y) ?? fallback) - dz); }
  if (!mirrored) for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } // face outward (-Z) (a mirrored shape already does)
  const nr = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) nr[i * 3 + 2] = -1; e.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  B.add(e, bone, col, { glow });
}
const polyShape = (pts) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.closePath(); return new THREE.ShapeGeometry(s); };
const EYE_SHAPES = { // right eye, +x towards the ear, in -1..1
  lens: polyShape([[-1, -0.3], [-0.6, 0.5], [0.25, 0.95], [1, 0.8], [0.95, 0.05], [0.4, -0.6], [-0.4, -0.8]]),
  eye: polyShape([[-1, -0.05], [-0.45, 0.7], [0.45, 0.85], [1, 0.25], [0.6, -0.55], [-0.35, -0.65]]),
  hex: polyShape([[-1, 0], [-0.55, 0.92], [0.55, 0.92], [1, 0], [0.55, -0.92], [-0.55, -0.92]]),
  visor: polyShape([[-1, -0.55], [-0.94, 0.75], [-0.6, 1], [0.6, 1], [0.94, 0.75], [1, -0.55], [0.7, -1], [-0.7, -1]]),
  round: polyShape(Array.from({ length: 14 }, (_, i) => [Math.cos(i / 14 * Math.PI * 2), Math.sin(i / 14 * Math.PI * 2)])),
};
/** Eyes for a sculpted head: lenses pressed onto the mask (with a dark frame), eyes in their sockets, or one glowing band in a visor slot. */
function sculptedEyes(B, hb, hc, sc, col, mk, glowCol) {
  const e = sc.eyes, hs = sc.hs, front = sc.head.userData.front;
  if (e.kind === 'monkey') {
    for (const s of [-1, 1]) {
      const X = s * e.x, Y = hc + e.y, z = front(X, Y) ?? -0.16;
      B.add(G.sphere, hb, 0xf4efe6, { m: ell(V(X, Y, z + 0.009), 0.021, 0.02, 0.013) });                 // white of the eye
      B.add(G.sphere, hb, col, { m: ell(V(X, Y - 0.001, z - 0.0005), 0.0135, 0.0145, 0.006) });            // iris
      B.add(G.sphere, hb, 0xffffff, { glow: 0.8, m: M(V(X - s * 0.004, Y + 0.006, z - 0.005), null, 0.0035) }); // highlight
    }
    return;
  }
  const fb = -0.1 * hs;
  if (e.kind === 'visor') { pressed(B, hb, front, EYE_SHAPES.visor, (x, y) => [x * e.w / 2 * hs, hc + (e.y + y * e.h / 2) * hs], glowCol, { dz: 0.002, glow: 1, L: 0.008, fallback: fb }); return; }
  for (const s of [-1, 1]) {
    const c = Math.cos(e.tilt || 0), sn = Math.sin(e.tilt || 0), at = (k) => (x, y) => { const u = x * e.w / 2 * k, v = y * e.h / 2 * k; return [(s * (e.x + u * c - v * sn)) * hs, hc + (e.y + u * sn + v * c) * hs]; };
    if (e.frame) pressed(B, hb, front, EYE_SHAPES.lens, at(1.32), 0x07080c, { dz: 0.0016, glow: 0, L: 0.008, fallback: fb, mirrored: s < 0 });
    if (e.human) { // a real eye: the white, a bright iris, the pupil and a glint
      pressed(B, hb, front, EYE_SHAPES.eye, at(1), 0xf3f0ea, { dz: 0.0016, glow: 0.1, L: 0.006, fallback: fb, mirrored: s < 0 });
      const cx = s * (e.x - 0.0015) * hs, cy = hc + (e.y + e.h * 0.04) * hs, r = e.h * 0.5 * 0.62 * hs, disc = (k, ox = 0, oy = 0) => (x, y) => [cx + (x * k + ox) * r, cy + (y * k + oy) * r];
      pressed(B, hb, front, EYE_SHAPES.round, disc(1), e.iris, { dz: 0.0023, glow: 0.45, L: 0.006, fallback: fb });
      pressed(B, hb, front, EYE_SHAPES.round, disc(0.46), 0x08090d, { dz: 0.003, glow: 0, L: 0.006, fallback: fb });
      pressed(B, hb, front, EYE_SHAPES.round, disc(0.2, -0.38 * s, 0.4), 0xffffff, { dz: 0.0036, glow: 0.9, L: 0.006, fallback: fb });
      continue;
    }
    pressed(B, hb, front, EYE_SHAPES[e.kind] || EYE_SHAPES.eye, at(1), e.kind === 'hex' || e.fire ? glowCol : col, { dz: e.frame ? 0.0032 : 0.0018, glow: 1, L: 0.008, fallback: fb, mirrored: s < 0 });
  }
}
/** The chest emblem pressed onto the sculpted chest. */
function sculptedEmblem(B, bone, front, emb, col) { pressed(B, bone, front, emb, (x, y) => [x * 1.05, y * 1.05 + 0.412], col, { dz: 0.0035, glow: 0.95 }); }
const FRONT = Math.PI; // lathe angle of the middle of the chest

/** A floating stylized character (hero or monkey): one skinned mesh, ~40 bones, root at the bottom of the torso, facing -Z. */
export function buildBody(spec, { lod = 0 } = {}) { // lod 1: glowing spirits, 2: tiny shrine figures (coarser sculpting)
  const B = new Builder(true), bones = [], names = {}; B.lod = lod; const look = spec.look || {}; const mk = spec.kind === 'monkey'; const bulk = spec.bulk || 1;
  const bone = (name, parent, pos) => { const b = new THREE.Bone(); b.name = name; b.position.copy(pos); if (parent) bones[names[parent]].add(b); bones.push(b); names[name] = bones.length - 1; b.userData.bind = pos.clone(); return names[name]; };
  const W = (name) => { const b = bones[names[name]]; b.updateMatrixWorld(true); return b.getWorldPosition(new THREE.Vector3()); };
  const giant = !mk && bulk >= 1.5; const bw = mk ? 1 : giant ? 1 + (bulk - 1) * 0.5 : 0.85 + bulk * 0.15;
  const MODEL = !mk && lod <= 1 && look.model && hasModel(look.model) ? look.model : null; // a real 3D model for the body (modelbody.js): its own joints replace the usual proportions
  const P = mk ? BODY_P.monkey() : MODEL ? { ...BODY_P.hero(bw), ...modelP(MODEL) } : BODY_P.hero(bw);
  bone('hips', null, V(0, P.waist, 0)); bone('spine', 'hips', V(0, P.spine - P.waist, 0)); bone('chest', 'spine', V(0, P.chest - P.spine, 0));
  bone('neck', 'chest', V(0, P.neck - P.chest, 0)); bone('head', 'neck', V(0, P.head - P.neck, 0));
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    bone('upper' + n, 'chest', V(s * P.sh[0], P.sh[1] - P.chest, 0)); bone('fore' + n, 'upper' + n, V(s * (P.el[0] - P.sh[0]), P.el[1] - P.sh[1], P.el[2] ?? 0.015)); bone('hand' + n, 'fore' + n, V(s * (P.wr[0] - P.el[0]), P.wr[1] - P.el[1], (P.wr[2] ?? 0) - (P.el[2] ?? 0.015)));
  }
  bone('cape', 'chest', V(0, P.sh[1] - P.chest + 0.02, 0.13 * bw));
  bones[0].updateMatrixWorld(true);
  const id = (n) => names[n]; const C = spec; const suit = C.suit, trim = C.trim, glow = C.glow, fur = C.fur, skinM = C.skin;
  const helm = look.helm || 'mask', pat = C.pattern || 0, eyeCol = mix(0xffffff, glow, 0.3);
  const pts = mk ? TORSO.monkey : TORSO.hero, sx = mk ? 1.16 : 1.3 * bw, sz = mk ? 0.95 : 0.8 * bw;
  // which bone a torso height belongs to (rigid binding per part)
  const bAt = (y) => id(y > P.chest - 0.02 ? 'chest' : y > P.spine - 0.03 ? 'spine' : 'hips');
  const plate = (y0, y1, a0, a1, col, o = {}) => B.add(plateGeo(pts, sx, sz, y0, y1, a0, a1, o.lift ?? 0.008, o.thick ?? 0.016, o.ch ?? 0.008), bAt((y0 + y1) / 2), col, o.glow ? { glow: o.glow } : {});
  // ---------------------------------------------------------------- sculpted body (torso, neck, head, shoulders and arms in one smooth skinned mesh)
  const SC = SCULPT;
  if (SC && !MODEL) {
    const Wp = (n) => W(n).toArray(), defs = [['hips', [0, -0.06, 0], [0, P.spine, 0], 0.09], ['spine', [0, P.spine, 0], [0, P.chest, 0], 0.1], ['chest', [0, P.chest, 0], [0, P.neck, 0], 0.11], ['neck', [0, P.neck, 0], [0, P.head, 0], 0.02], ['head', [0, P.head, 0], [0, P.headC + 0.15, 0], 0.06],
      ['upperL', Wp('upperL'), Wp('foreL'), 0], ['foreL', Wp('foreL'), Wp('handL'), 0], ['upperR', Wp('upperR'), Wp('foreR'), 0], ['foreR', Wp('foreR'), Wp('handR'), 0]];
    const ADJ = { hips: ['spine'], spine: ['hips', 'chest'], chest: ['spine', 'neck', 'upperL', 'upperR'], neck: ['chest', 'head'], head: ['neck'], upperL: ['chest', 'foreL'], foreL: ['upperL'], upperR: ['chest', 'foreR'], foreR: ['upperR'] };
    const order = defs.map((d) => d[0]), list = defs.map(([n, a, b, r]) => ({ idx: id(n), a, b, r, adj: ADJ[n].map((q) => order.indexOf(q)) }));
    const headList = [{ idx: id('head'), a: [0, P.head, 0], b: [0, P.headC + 0.15, 0], r: 0.06, adj: [1] }, { idx: id('neck'), a: [0, P.neck, 0], b: [0, P.head, 0], r: 0.02, adj: [0] }];
    const colors = mk ? { suit: fur, fur, skin: skinM, glow } : { suit, trim, trim2: look.trim2c ? parseInt(look.trim2c, 16) : C.trim2, glow, glove: C.glove, cuff: C.cuff, skin: look.skin ? parseInt(look.skin, 16) : look.helm === 'golem' ? suit : (C.skinTone ?? 0xd9a07a), fur: look.fur ? parseInt(look.fur, 16) : undefined, mask: look.maskc ? parseInt(look.maskc, 16) : look.helm === 'boar' ? mix(suit, 0x120c0a, 0.5) : suit, hair: look.hair ? parseInt(look.hair, 16) : C.hair, pants: look.helm === 'golem' ? 0x2a2630 : shade(trim, 0.6), belt: look.helm === 'golem' ? 0x4a3826 : C.belt };
    // (paint borders are cut exactly now, so the mesh itself can be a little coarser than it used to be; the monkey's big round head needs least)
    const vox = [0.015, 0.02, 0.03][lod] || 0.015, hvox = [mk ? 0.0105 : 0.0088, 0.012, 0.02][lod] || 0.0088;
    const key = JSON.stringify([look, colors, bw, mk, lod]); let sc = SCULPTED.get(key); // sculpting takes a moment: each costume is made once and shared
    if (!sc) { sc = sculptCharacter({ P, bw, look, mk, colors, bones: list, headBones: headList, vox, hvox, crisp: lod === 0 }); SCULPTED.set(key, sc); if (SCULPTED.size > 24) SCULPTED.delete(SCULPTED.keys().next().value); }
    B.addSkinned(sc.body); B.addSkinned(sc.head);
    sculptedEyes(B, id('head'), P.headC, sc, mk ? 0x1d120b : eyeCol, mk, mix(glow, 0xffffff, 0.15));
    if (!mk && C.emblem) sculptedEmblem(B, id('chest'), sc.body.userData.front, C.emblem, glow);
  }
  // ---------------------------------------------------------------- torso (faceted primitive version)
  if (SC) { /* sculpted above */ } else if (mk) {
    B.add(torsoGeo(pts, sx, sz), id('spine'), fur);
    B.add(plateGeo(pts, sx, sz, 0.08, 0.3, (t) => FRONT - 0.42 - 0.2 * Math.sin(t * Math.PI), (t) => FRONT + 0.42 + 0.2 * Math.sin(t * Math.PI), 0.0, 0.005, 0.004), id('spine'), mix(skinM, fur, 0.55)); // belly
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.3, y = 0.33 + (i % 2) * 0.06; const p = onTorso(pts, sx, sz, y, a, 0.0); B.add(G.cone, id('chest'), shade(fur, 1.12), { m: M(p, qFrom(V(Math.sin(a), 0.6, Math.cos(a))), V(0.035, 0.07, 0.035)) }); } // fur tufts
    for (const s of [-1, 1]) B.add(G.ball, id('chest'), shade(fur, 1.06), { m: ell(V(s * 0.2, P.sh[1] - 0.01, 0.0), 0.1, 0.085, 0.1) }); // shoulders
  } else {
    const under = look.cracks ? shade(suit, 0.82) : mix(suit, 0x0d0f16, 0.55); // the dark undersuit between the plates (rock bodies: darker stone)
    B.add(torsoGeo(pts, sx, sz), id('spine'), under);
    const top = pat === 3 ? trim : suit, side = pat === 4 ? trim : suit, mid = pat === 2 ? trim : suit;
    for (const s of [-1, 1]) { // pectoral plates: wide at the top, tapering toward the middle (a gap down the centre ridge)
      plate(0.33, 0.485, FRONT + s * 0.07, (t) => FRONT + s * (0.62 + 0.38 * t), top, { thick: 0.026 });
      plate(0.235, 0.318, FRONT + s * 0.06, FRONT + s * 0.44, mid); plate(0.15, 0.226, FRONT + s * 0.06, FRONT + s * 0.4, mid); // abdominal plates
      plate(0.12, 0.44, (t) => FRONT + s * (0.74 - 0.12 * t), (t) => FRONT + s * (1.32 + 0.26 * t), side); // side plates
    }
    plate(0.16, 0.5, -1.0, 1.0, suit, { thick: 0.02 }); // back plate
    plate(0.045, 0.1, 0, Math.PI * 2, C.belt ?? shade(trim, 0.7), { lift: 0.008, thick: 0.018, ch: 0.006 }); // belt
    plate(0.49, 0.56, 0, Math.PI * 2, trim, { lift: 0.012, thick: 0.02, ch: 0.006 }); // collar
    B.add(G.slab, id('hips'), glow, { glow: 0.85, m: M(onTorso(pts, sx, sz, 0.072, FRONT, 0.03), null, V(0.05, 0.03, 0.012)) }); // buckle
    if (pat === 5) for (let k = 0; k < 4; k++) { const y = 0.44 - k * 0.085, a = FRONT - 0.85 + k * 0.5; plate(y - 0.05, y + 0.03, a - 0.32, a + 0.32, trim, { lift: 0.034, thick: 0.012 }); } // diagonal sash
    if (pat === 6) plate(0.36, 0.41, FRONT - 1.0, FRONT + 1.0, trim, { lift: 0.034, thick: 0.012 }); // chest band
    if (pat === 1) plate(0.07, 0.16, 0, Math.PI * 2, trim, { lift: 0.004, thick: 0.02 }); // dark lower band
    if (look.lines) { // glowing seams: under the pectorals and down the sides
      for (const s of [-1, 1]) { plate(0.322, 0.33, FRONT + s * 0.07, FRONT + s * 0.66, glow, { lift: 0.01, thick: 0.012, ch: 0.001, glow: 1 }); plate(0.12, 0.43, (t) => FRONT + s * (0.69 - 0.12 * t), (t) => FRONT + s * (0.725 - 0.12 * t), glow, { lift: 0.01, thick: 0.01, ch: 0.001, glow: 1 }); }
    }
    if (C.emblem) { // emblem pressed onto the curve of the chest, over the plates
      const e = C.emblem.clone(); const pa = e.attributes.position, cy = 0.415;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) * 1.05, y = pa.getY(i) * 1.05 + cy; const r = profR(pts, y) + 0.034; const u = Math.max(0.05, 1 - (x / (r * sx)) ** 2); pa.setXYZ(i, x, y, -r * sz * Math.sqrt(u) - 0.003); }
      const nA = e.attributes.normal; for (let i = 0; i < nA.count; i++) nA.setXYZ(i, 0, 0, -1);
      if (e.index) { const ix = e.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } } // face outward
      B.add(e, id('chest'), glow, { glow: 0.95 });
    }
  }
  // ---------------------------------------------------------------- head (sits low on the shoulders: no visible neck)
  const hc = P.headC;
  if (SC) { // the head is sculpted; add its separate accessories (the monkey's cosmetics keep their old head-sized placement)
    if (mk) { const MS = new THREE.Matrix4().makeTranslation(0, hc, 0).multiply(new THREE.Matrix4().makeScale(1.12, 1.12, 1.12)).multiply(new THREE.Matrix4().makeTranslation(0, -hc, 0)); accessoryMonkey({ add: (geo, bone, color, o = {}) => B.add(geo, bone, color, { ...o, m: o.m ? MS.clone().multiply(o.m) : MS }) }, id('head'), hc, C); }
    else accessoryHero(B, id('head'), hc, look, C, giant ? 1.1 : 1.2, helm);
  } else if (mk) {
    const MS = new THREE.Matrix4().makeTranslation(0, hc, 0).multiply(new THREE.Matrix4().makeScale(1.12, 1.12, 1.12)).multiply(new THREE.Matrix4().makeTranslation(0, -hc, 0));
    const MB = { add: (geo, bone, color, o = {}) => B.add(geo, bone, color, { ...o, m: o.m ? MS.clone().multiply(o.m) : MS }) };
    MB.add(G.ball, id('head'), fur, { m: ell(V(0, hc, 0.0), 0.152, 0.142, 0.15) });
    MB.add(G.ball, id('head'), shade(fur, 0.82), { m: ell(V(0, hc + 0.045, -0.118), 0.13, 0.034, 0.05) }); // heavy brow
    MB.add(G.ball, id('head'), skinM, { m: ell(V(0, hc - 0.012, -0.098), 0.112, 0.1, 0.07) }); // face
    MB.add(G.ball, id('head'), skinM, { m: ell(V(0, hc - 0.07, -0.122), 0.084, 0.052, 0.06) }); // muzzle
    MB.add(G.ball, id('head'), shade(skinM, 0.5), { m: ell(V(0, hc - 0.04, -0.178), 0.03, 0.014, 0.012) }); // nose
    for (const s of [-1, 1]) MB.add(G.sphere, id('head'), shade(skinM, 0.32), { m: ell(V(s * 0.012, hc - 0.045, -0.188), 0.006, 0.005, 0.004) }); // nostrils
    MB.add(G.slab, id('head'), shade(skinM, 0.55), { m: M(V(0, hc - 0.088, -0.172), qX(-0.2), V(0.05, 0.007, 0.01)) }); // mouth
    for (const s of [-1, 1]) {
      MB.add(G.sphere, id('head'), 0xffffff, { m: ell(V(s * 0.043, hc + 0.012, -0.152), 0.025, 0.026, 0.014) });
      MB.add(G.sphere, id('head'), 0x1d120b, { m: ell(V(s * 0.042, hc + 0.01, -0.164), 0.014, 0.016, 0.007) });
      MB.add(G.sphere, id('head'), 0xffffff, { glow: 0.7, m: M(V(s * 0.038, hc + 0.018, -0.171), null, 0.004) });
      MB.add(G.ball, id('head'), fur, { m: ell(V(s * 0.148, hc + 0.0, 0.004), 0.045, 0.05, 0.028) }); MB.add(G.ball, id('head'), skinM, { m: ell(V(s * 0.156, hc + 0.0, -0.004), 0.03, 0.034, 0.012) }); // ears
    }
    accessoryMonkey(MB, id('head'), hc, C);
  } else {
    const HK = giant ? 1.0 : 1.12; // heads a size up from the base shapes below (scaled about the head centre)
    const HS = new THREE.Matrix4().makeTranslation(0, hc, 0).multiply(new THREE.Matrix4().makeScale(HK, HK, HK)).multiply(new THREE.Matrix4().makeTranslation(0, -hc, 0));
    const HB = { add: (geo, bone, color, o = {}) => B.add(geo, bone, color, { ...o, m: o.m ? HS.clone().multiply(o.m) : HS }) };
    const hs = giant ? 0.92 : 1; const r = 0.106 * hs, dk = mix(suit, 0x07080c, 0.75); // dk: the dark face behind visors and hoods
    switch (helm) {
      case 'runner': { // courier hood: a pointed faceted hood over a dark mask with glowing slit eyes
        HB.add(G.ball, id('head'), dk, { m: ell(V(0, hc - 0.005, -0.012), r * 0.92, r * 1.02, r * 0.95) });
        HB.add(G.ball, id('head'), suit, { m: ell(V(0, hc + 0.02, 0.026), r * 1.3, r * 1.36, r * 1.28) }); // hood
        HB.add(G.cone, id('head'), suit, { m: M(V(0, hc + 0.135, 0.0), qX(-0.55), V(0.06, 0.12, 0.06)) }); // the hood's peak
        HB.add(new THREE.TorusGeometry(1, 0.16, 5, 10), id('head'), trim, { m: M(V(0, hc - 0.002, -0.11), qX(0.12), V(0.086, 0.1, 0.06)) }); // hood rim
        HB.add(G.ball, id('head'), dk, { m: ell(V(0, hc - 0.008, -0.1), 0.082, 0.094, 0.045) }); // face in shadow
        eyeSlits(HB, id('head'), eyeCol, hc + 0.012, -0.138, { w: 0.032, h: 0.011, x: 0.034 });
        for (const s of [-1, 1]) HB.add(G.slab, id('head'), trim, { m: M(V(s * 0.066, hc + 0.06, -0.086), qZ(s * 0.6), V(0.04, 0.012, 0.03)) }); // trim stripes on the hood
        break; }
      case 'aether': { // flight helmet: pearl shell, violet V-brow, dark faceplate, glowing slits, ear discs and a swept fin
        HB.add(G.ball, id('head'), suit, { m: ell(V(0, hc, 0.004), r, r * 1.08, r * 1.04) });
        HB.add(G.ball, id('head'), dk, { m: ell(V(0, hc - 0.02, -0.06), r * 0.8, r * 0.82, r * 0.6) }); // faceplate
        for (const s of [-1, 1]) HB.add(G.slab, id('head'), trim, { m: M(V(s * 0.04, hc + 0.045, -0.088), qZ(s * 0.42).multiply(qY(s * 0.38)), V(0.07, 0.022, 0.03)) }); // V brow
        HB.add(G.slab, id('head'), trim, { m: M(V(0, hc - 0.07, -0.088), null, V(0.05, 0.03, 0.03)) }); // chin guard
        eyeSlits(HB, id('head'), eyeCol, hc + 0.016, -0.112, { w: 0.036, h: 0.012, x: 0.036 });
        for (const s of [-1, 1]) { HB.add(G.cylCap, id('head'), trim, { m: M(V(s * r * 0.98, hc - 0.005, 0.0), qZ(Math.PI / 2), V(0.036, 0.026, 0.036)) }); HB.add(G.cylCap, id('head'), glow, { glow: 1, m: M(V(s * (r * 0.98 + 0.014), hc - 0.005, 0.0), qZ(Math.PI / 2), V(0.016, 0.004, 0.016)) }); }
        HB.add(G.slab, id('head'), trim, { m: M(V(0, hc + 0.1, 0.02), qX(0.3), V(0.016, 0.04, 0.13)) });
        break; }
      case 'storm': { // crested storm helm: slate shell, copper brow band and crest, cheek guards, dark face with glowing slits
        HB.add(G.ball, id('head'), suit, { m: ell(V(0, hc, 0.004), r, r * 1.1, r * 1.04) });
        HB.add(G.ball, id('head'), dk, { m: ell(V(0, hc - 0.025, -0.064), r * 0.78, r * 0.72, r * 0.56) });
        HB.add(plateGeo([[hc - 0.03, r * 1.0], [hc + 0.03, r * 1.02]], 1, 1.04, hc + 0.008, hc + 0.05, FRONT - 1.5, FRONT + 1.5, 0.002, 0.012, 0.004), id('head'), trim); // brow band
        HB.add(G.slab, id('head'), trim, { m: M(V(0, hc + 0.08, 0.0), qX(0.12), V(0.022, 0.07, 0.19)) }); // crest
        for (const s of [-1, 1]) HB.add(G.slab, id('head'), trim, { m: M(V(s * 0.076, hc - 0.04, -0.06), qY(s * 0.5).multiply(qZ(s * 0.12)), V(0.03, 0.075, 0.05)) }); // cheek guards
        eyeSlits(HB, id('head'), eyeCol, hc + 0.012, -0.11, { w: 0.034, h: 0.011, x: 0.036, tilt: 0.25 });
        break; }
      case 'golem': { // a boulder head: faceted rock, heavy brow slab, glowing eyes deep under it, a crack of magma
        HB.add(G.gem, id('head'), suit, { m: ell(V(0, hc - 0.01, 0.0), r * 1.18, r * 1.08, r * 1.15) });
        HB.add(G.gem, id('head'), trim, { m: ell(V(0, hc + 0.04, -0.09), r * 1.1, r * 0.32, r * 0.5) }); // brow
        HB.add(G.gem, id('head'), shade(suit, 1.12), { m: ell(V(0, hc - 0.07, -0.05), r * 0.98, r * 0.5, r * 0.85) }); // jaw
        eyeSlits(HB, id('head'), eyeCol, hc + 0.008, -0.118, { w: 0.03, h: 0.012, x: 0.042, tilt: 0.2 });
        if (look.crystals) for (const q of [[-0.05, 0.3, 0.085], [0.035, -0.2, 0.11], [0.085, -0.55, 0.07]]) HB.add(G.shard, id('head'), glow, { glow: 1, m: M(V(q[0], hc + r * 0.98 + q[2] * 0.3, 0.03), qZ(q[1]), V(0.019, q[2], 0.019)) }); // (0.27.2: crystal growing out of the crown)
        HB.add(G.capsule, id('head'), glow, { glow: 1, m: M(V(0.05, hc + 0.075, -0.075), qZ(-0.5).multiply(qX(-0.6)), V(0.005, 0.035, 0.005)) });
        break; }
      case 'knight': { // rounded helm, silver faceplate, glowing T visor, a ridge over the top
        HB.add(G.ball, id('head'), suit, { m: ell(V(0, hc, 0.006), r, r * 1.1, r * 1.05) });
        HB.add(G.ball, id('head'), trim, { m: ell(V(0, hc - 0.008, -0.058), r * 0.88, r * 0.96, r * 0.66) }); // faceplate
        HB.add(G.slab, id('head'), eyeCol, { glow: 1, m: M(V(0, hc + 0.018, -0.13), null, V(0.11, 0.014, 0.012)) }); HB.add(G.slab, id('head'), eyeCol, { glow: 1, m: M(V(0, hc - 0.03, -0.132), null, V(0.014, 0.075, 0.012)) });
        HB.add(G.slab, id('head'), trim, { m: M(V(0, hc + 0.1, 0.0), null, V(0.02, 0.04, 0.2)) });
        for (const s of [-1, 1]) HB.add(G.cylCap, id('head'), shade(trim, 0.8), { m: M(V(s * r * 0.98, hc - 0.01, 0.0), qZ(Math.PI / 2), V(0.03, 0.02, 0.03)) });
        break; }
      case 'boar': { // tusked mask: bone snout plate, glowing slit eyes, brow plates
        HB.add(G.ball, id('head'), suit, { m: ell(V(0, hc, 0.006), r, r * 1.04, r * 1.05) });
        HB.add(G.ball, id('head'), dk, { m: ell(V(0, hc + 0.0, -0.06), r * 0.82, r * 0.7, r * 0.55) });
        HB.add(G.slab, id('head'), trim, { m: M(V(0, hc - 0.045, -0.115), qX(0.15), V(0.07, 0.05, 0.06)) }); // snout plate
        HB.add(G.cylCap, id('head'), shade(trim, 0.8), { m: M(V(0, hc - 0.045, -0.15), qX(Math.PI / 2), V(0.034, 0.012, 0.026)) });
        for (const s of [-1, 1]) {
          HB.add(G.sphere, id('head'), 0x1a0e0a, { m: ell(V(s * 0.013, hc - 0.045, -0.157), 0.007, 0.009, 0.004) });
          HB.add(G.cone, id('head'), 0xf2ead8, { m: M(V(s * 0.052, hc - 0.04, -0.13), qZ(-s * 0.4).multiply(qX(-0.35)), V(0.014, 0.08, 0.014)) });
          HB.add(G.slab, id('head'), shade(suit, 0.55), { m: M(V(s * 0.046, hc + 0.05, -0.098), qZ(s * -0.45), V(0.05, 0.016, 0.03)) });
          HB.add(G.cone, id('head'), suit, { m: M(V(s * 0.086, hc + 0.095, -0.005), qZ(-s * 0.55), V(0.028, 0.06, 0.018)) });
        }
        eyeSlits(HB, id('head'), eyeCol, hc + 0.02, -0.108, { w: 0.03, h: 0.011, x: 0.04, tilt: 0.4 });
        break; }
      default: { // plain mask
        HB.add(G.ball, id('head'), suit, { m: ell(V(0, hc, 0.006), r, r * 1.08, r * 1.04) });
        HB.add(G.ball, id('head'), trim, { m: ell(V(0, hc + 0.012, -0.03), r * 1.04, r * 0.36, r * 0.92) });
        eyeSlits(HB, id('head'), eyeCol, hc + 0.014, -0.11);
      }
    }
    accessoryHero(HB, id('head'), hc, look, C, hs, helm);
  }
  // ---------------------------------------------------------------- shoulders, arms and hands
  const ak = mk ? 1.3 : giant ? 1.2 + (bulk - 1) * 0.75 : 0.98 + bulk * 0.2; // arm thickness
  for (const [s, n, side] of [[-1, 'L', 'left'], [1, 'R', 'right']]) {
    const sh = W('upper' + n), el = W('fore' + n), wr = W('hand' + n), ub = id('upper' + n), fb = id('fore' + n);
    const sleeve = mk ? fur : suit, glove = mk ? fur : C.glove, darkJ = mk ? fur : mix(suit, 0x0d0f16, 0.5);
    if (!SC) {
    limb(B, sh, el, 0.064 * ak, 0.054 * ak, ub, sleeve);
    B.add(G.ball, fb, darkJ, { m: M(el, null, 0.058 * ak) }); // elbow
    const fd = wr.clone().sub(el), fl = fd.length(), fq = qFrom(fd);
    B.add(new THREE.CylinderGeometry(0.066 * ak, 0.054 * ak, fl, 8, 1, false), fb, mk ? fur : sleeve, { m: M(el.clone().lerp(wr, 0.5), fq, 1) }); // forearm, flaring to the wrist
    if (!mk) {
      B.add(G.oct, fb, glove, { m: M(el.clone().lerp(wr, 0.74), fq, V(0.075 * ak, fl * 0.46, 0.075 * ak)) }); // bracer
      B.add(G.oct, fb, shade(glove, 1.3), { m: M(el.clone().lerp(wr, 0.5), fq, V(0.078 * ak, 0.02, 0.078 * ak)) });
      B.add(G.oct, ub, trim, { m: M(sh.clone().lerp(el, 0.72), qFrom(el.clone().sub(sh)), V(0.068 * ak, 0.05, 0.068 * ak)) }); // arm band
      B.add(G.slab, fb, trim, { m: M(el.clone().add(V(0, 0.0, 0.05 * ak)), qFrom(fd), V(0.05 * ak, 0.06, 0.03)) }); // elbow guard
      if (C.style === 'disc' || C.style === 'spools' || C.style === 'gauntlet') B.add(G.cylCap, fb, glow, { glow: 1, m: M(el.clone().lerp(wr, 0.74).add(V(s * 0.077 * ak, 0, 0)), qZ(Math.PI / 2), V(0.024, 0.008, 0.024)) });
      if (look.lines) B.add(G.capsule, ub, glow, { glow: 1, m: M(sh.clone().lerp(el, 0.4).add(V(s * 0.063 * ak, 0, 0)), qFrom(el.clone().sub(sh)), V(0.006, 0.09, 0.006)) });
    }
    // pauldron: a faceted dome and a plate hanging over the top of the arm (moves with the arm)
    if (!mk) {
      const pc = look.sh === 'pads' ? trim : (pat === 3 || pat === 4 ? trim : suit), pr = (look.sh === 'pads' ? 1.18 : 1) * bw;
      B.add(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), ub, pc, { m: M(V(sh.x + s * 0.02, sh.y + 0.0, 0), qZ(-s * 0.35), V(0.105 * pr, 0.09 * pr, 0.105 * pr)) });
      B.add(G.slab, ub, shade(pc, 0.86), { m: M(V(sh.x + s * 0.075 * pr, sh.y - 0.06, 0), qZ(-s * 0.3), V(0.03, 0.08 * pr, 0.15 * pr)) });
      if (look.sh === 'pads') B.add(G.slab, ub, shade(pc, 0.75), { m: M(V(sh.x + s * 0.085 * pr, sh.y - 0.12, 0), qZ(-s * 0.2), V(0.028, 0.06 * pr, 0.13 * pr)) });
    }
    } // (sculpted bodies already have their arms, shoulders and bracers)
    if (look.crystals) for (let k = 0; k < 3; k++) B.add(G.shard, ub, glow, { glow: 1, m: M(V(sh.x + s * (0.0 + k * 0.05), sh.y + 0.15 - k * 0.03, 0.03 + (k - 1) * 0.05), qZ(-s * (0.15 + k * 0.38)), V(0.027 - k * 0.004, 0.17 - k * 0.035, 0.027 - k * 0.004)) }); // (0.27.2)
    if (look.sh === 'spikes') for (let k = 0; k < 2; k++) B.add(G.cone, ub, trim, { m: M(V(sh.x + s * (0.05 + k * 0.03), sh.y + 0.08 - k * 0.02, (k - 0.5) * 0.06), qZ(-s * (0.45 + k * 0.3)), V(0.028, 0.11, 0.028)) });
    if (look.sh === 'orbs') B.add(G.sphere, ub, glow, { glow: 1, m: M(V(sh.x + s * 0.035, sh.y + 0.075, 0), null, 0.042) });
    if (look.sh === 'lasers') { const c = V(sh.x - s * 0.03, sh.y + (SC ? 0.08 : 0.1), 0.035); B.add(G.slab, id('chest'), trim, { m: M(c, null, V(0.06, 0.05, 0.11)) }); B.add(G.oct, id('chest'), shade(suit, 0.6), { m: M(c.clone().add(V(0, 0.006, -0.075)), qX(Math.PI / 2), V(0.014, 0.07, 0.014)) }); B.add(G.sphere, id('chest'), glow, { glow: 1, m: M(c.clone().add(V(0, 0.006, -0.112)), null, 0.012) }); } // (missile pods: the barrage launches from here)
    if (look.sh === 'rocks' && !SC) for (let k = 0; k < 3; k++) B.add(G.gem, ub, k % 2 ? shade(suit, 1.15) : trim, { m: ell(V(sh.x + s * (0.03 + k * 0.035), sh.y + 0.07 - k * 0.04, (k - 1) * 0.05), 0.085 * bw, 0.068, 0.08, qZ(-s * (0.3 + k * 0.25))) });
    // the same hand as in first person: hand space is world-aligned in the bind pose; the wrist bone is the top of the palm
    const wl = V((HAND.ox + 0.006) * s, 0.084, 0); const grip = wr.clone().sub(wl);
    const hb = addHand(B, { ...C, kind: mk ? 'monkey' : 'hero', glove: mk ? C.skin : C.glove }, side, M(grip), id('hand' + n), (parent, pos) => { const b = new THREE.Bone(); b.position.copy(pos); bones[parent].add(b); bones.push(b); return bones.length - 1; }, wl.clone().negate());
    names['fingers' + n] = hb;
  }
  // ---------------------------------------------------------------- cape, scarf, rock plates, magma cracks
  if (look.cape && !mk && !MODEL) {
    const cb = id('cape'), cp = W('cape');
    if (look.cape === 'scarf') { if (!SC) B.add(plateGeo(pts, sx, sz, 0.5, 0.56, 0, Math.PI * 2, 0.03, 0.03, 0.01), id('chest'), trim); B.add(G.slab, cb, trim, { m: M(V(0.08, cp.y - 0.17, cp.z + 0.02), qX(0.12).multiply(qZ(0.1)), V(0.06, 0.3, 0.014)) }); B.add(G.slab, cb, shade(trim, 0.8), { m: M(V(0.13, cp.y - 0.12, cp.z + 0.01), qX(0.1).multiply(qZ(0.35)), V(0.05, 0.22, 0.012)) }); }
    else if (look.cape === 'wings') for (const s of [-1, 1]) { const geo = new THREE.CircleGeometry(0.42, 6, 0, Math.PI / 2); B.add(geo, cb, trim, { m: M(V(s * 0.04, cp.y - 0.04, cp.z + 0.01), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, s > 0 ? 0.3 : Math.PI - 0.3, s > 0 ? -0.35 : 0.35))) }); }
    else { // a faceted cape hanging from the shoulders, falling a little past the bottom of the torso
      const long = look.cape === 'long' || look.cape === 'tattered', under = look.helm === 'storm'; // under: a pleated cape that hangs from beneath a short shoulder cape (sculpt.js)
      const drop = under ? 0.15 : 0, h = (long ? 0.62 : 0.48) - drop, w0 = (under ? 0.5 : 0.42) * bw, geo = new THREE.PlaneGeometry(w0, h, under ? 16 : 6, 4); const pa = geo.attributes.position;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), t = (h / 2 - y) / h; let yy = y; if (look.cape === 'tattered' && t > 0.8) yy -= (Math.sin(x * 70) * 0.5 + 0.5) * 0.05;
        pa.setXYZ(i, x * (1 + t * (under ? 0.3 : 0.55)), yy, Math.cos((x / w0) * Math.PI) * 0.05 + t * 0.06 + (under ? Math.sin(x * 78) * 0.011 * (0.5 + t) : 0)); }
      geo.computeVertexNormals(); const capeC = look.capec ? parseInt(look.capec, 16) : trim; B.add(geo, cb, capeC, { m: M(V(0, cp.y - drop - h / 2, cp.z)) });
      const back = geo.clone(); const ix = back.index.array; for (let i = 0; i < ix.length; i += 3) { const t2 = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t2; } const nA = back.attributes.normal; for (let i = 0; i < nA.count; i++) nA.setXYZ(i, -nA.getX(i), -nA.getY(i), -nA.getZ(i));
      B.add(back, cb, shade(capeC, 0.6), { m: M(V(0, cp.y - drop - h / 2, cp.z - 0.002)) });
      if (!under) for (const s of [-1, 1]) B.add(G.cylCap, id('chest'), trim, { m: M(onTorso(pts, sx, sz, 0.47, FRONT + s * 0.95, 0.035), qX(Math.PI / 2), V(0.03, 0.012, 0.03)) }); // cape clasps
    }
  }
  if (look.cracks && !mk && !SC) { // rock slabs over the chest and glowing magma veins between them (a fixed pattern)
    for (const [y, a, w, h] of [[0.42, FRONT - 0.45, 0.11, 0.075], [0.42, FRONT + 0.45, 0.11, 0.075], [0.28, FRONT - 0.3, 0.08, 0.06], [0.28, FRONT + 0.3, 0.08, 0.06], [0.16, FRONT, 0.09, 0.05]]) { const p = onTorso(pts, sx, sz, y, a, 0.035); B.add(G.gem, bAt(y), shade(suit, 1.08 + hash3(y, a, w) * 0.15), { m: ell(p, w, h, 0.045, qY(a - FRONT)) }); }
    const vein = (bn, a, b) => B.add(G.capsule, id(bn), glow, { glow: 1, m: M(a.clone().lerp(b, 0.5), qFrom(b.clone().sub(a)), V(0.006, a.distanceTo(b) * 0.5, 0.006)) });
    const zig = (bn, list) => { for (let i = 0; i < list.length - 1; i++) vein(bn, onTorso(pts, sx, sz, list[i][0], list[i][1], 0.03), onTorso(pts, sx, sz, list[i + 1][0], list[i + 1][1], 0.03)); };
    zig('chest', [[0.48, FRONT - 0.15], [0.4, FRONT - 0.02], [0.34, FRONT - 0.2], [0.3, FRONT + 0.05]]); zig('chest', [[0.47, FRONT + 0.7], [0.39, FRONT + 0.85], [0.33, FRONT + 0.6]]);
    zig('spine', [[0.25, FRONT + 0.15], [0.2, FRONT + 0.32], [0.13, FRONT + 0.12]]);
    if (look.crystals) { // 0.27.2: the cracks run round his sides and down his back as well, and a ridge of crystal grows along his spine
      const BACK = FRONT + Math.PI; zig('chest', [[0.49, BACK - 0.5], [0.42, BACK - 0.3], [0.36, BACK - 0.55], [0.29, BACK - 0.35]]); zig('chest', [[0.47, BACK + 0.55], [0.4, BACK + 0.35], [0.33, BACK + 0.5]]); zig('spine', [[0.24, FRONT - 0.5], [0.18, FRONT - 0.3], [0.12, FRONT - 0.45]]); zig('spine', [[0.26, BACK + 0.1], [0.19, BACK - 0.12], [0.13, BACK + 0.08]]);
    }
  }
  if (look.crystals && !mk) { // 0.27.2: a ridge of crystal along his spine and a few shards on the crown of his head (on the sculpted body too)
    const BACK = FRONT + Math.PI;
    for (const [y, a, len] of [[0.5, BACK, 0.16], [0.42, BACK - 0.16, 0.12], [0.41, BACK + 0.18, 0.13], [0.33, BACK + 0.02, 0.1]]) { const p = onTorso(pts, sx, sz, y, a, 0.01); B.add(G.shard, bAt(y), glow, { glow: 1, m: M(p.clone().add(V(0, len * 0.3, len * 0.3)), qX(0.85), V(0.024, len, 0.024)) }); }
    for (const q of [[-0.045, 0.3, 0.075], [0.03, -0.15, 0.1], [0.08, -0.55, 0.06]]) B.add(G.shard, id('head'), glow, { glow: 1, m: M(V(q[0], hc + 0.085 + q[2] * 0.3, 0.035), qZ(q[1]), V(0.018, q[2], 0.018)) });
  }
  if (globalThis.SV_TRIS) { const t = (g) => Math.round((g.index ? g.index.count : g.attributes.position.count) / 3); let all = 0; for (const g of B.parts) all += t(g); globalThis.SV_TRIS.push({ kind: spec.kind, total: all, parts: B.parts.length, big: B.parts.map(t).sort((x, y) => y - x).slice(0, 6) }); }
  const mesh = new THREE.SkinnedMesh(B.geometry(), charMaterial()); mesh.add(bones[0]); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh);
  const body = new Body(group, mesh, bones, names, spec, P);
  if (MODEL) { // the model itself: a second skinned mesh on the same skeleton (the first one carries the jointed hands)
    const mm = new THREE.SkinnedMesh(modelGeometry(MODEL, names, P), modelMaterial(MODEL, ENV)); mm.name = 'model'; mm.frustumCulled = false; mm.bind(mesh.skeleton, mesh.bindMatrix); group.add(mm); body.model = mm; body.modelName = MODEL;
    const fc = modelFace(MODEL, names, ENV); let fm = null; if (fc) { fm = new THREE.SkinnedMesh(fc.geometry, fc.material); fm.name = 'model-face'; fm.frustumCulled = false; fm.renderOrder = 1; fm.bind(mesh.skeleton, mesh.bindMatrix); group.add(fm); if (fc.hidden) body.props.blaze = fm; else body.face = fm; } // the painted visor, on a patch lifted off the helm's front
    mm.visible = false; if (fm) fm.visible = false; whenModelReady(MODEL, () => { mm.visible = true; if (fm && !fc.hidden) fm.visible = !body.plain; }); // (never drawn before its texture can be: an untextured model is a black shape)
  }
  // props held in a hand or worn on an arm are separate meshes on the hand bones, so they can be hidden while thrown
  if (look.held === 'hammer') { const h = buildHammer(spec); h.position.set((HOLD.x - HAND.ox - 0.006), HOLD.y - 0.084, 0); bones[names.handR].add(h); body.props.hammer = h; body.holdR = true; }
  if (look.acc === 'engine' && !mk) { // Redline's limiter: the plate that shuts his firebox. A separate mesh on the head bone, so it can come off
    const hp = new THREE.Vector3(); for (let o = bones[names.head]; o && o.isBone; o = o.parent) hp.add(o.position); const lim = buildLimiter(spec);
    lim.position.set(0, P.headC + LIMITER_AT.y - hp.y, LIMITER_AT.z - hp.z); bones[names.head].add(lim); body.props.limiter = lim;
    const blaze = new THREE.Mesh(new THREE.CircleGeometry(0.066, 20), new THREE.MeshBasicMaterial({ color: mix(spec.glow, 0xffe2b0, 0.35), toneMapped: false, fog: false, side: THREE.DoubleSide })); blaze.position.copy(lim.position); blaze.position.z -= 0.02; blaze.rotation.y = Math.PI; blaze.visible = false; bones[names.head].add(blaze); body.props.blaze = blaze; // what shows when it is off: the core, blazing // (solid: it covers the plain head underneath)
  }
  if (look.arm === 'shield') { const sh = buildShield(spec); sh.position.set(-SHIELD_AT.x - (HAND.ox + 0.006), SHIELD_AT.y - 0.084, 0); sh.rotation.y = Math.PI; bones[names.handR].add(sh); body.props.shield = sh; }
  return body;
}
function accessoryHero(B, hb, hc, look, C, hs, helm) {
  const t = C.trim, s2 = C.suit, g = C.glow; const r = 0.112 * hs;
  const acc = look.acc || (helm === 'horned' ? 'horns' : '');
  switch (acc) {
    case 'horns': for (const s of [-1, 1]) { B.add(G.cone, hb, t, { m: M(V(s * 0.088, hc + 0.1, 0), qZ(-s * 0.55), V(0.023, 0.12, 0.023)) }); } break;
    case 'engine': { // Redline's head is a firebox: a round port in a steel collar where a face would be, the core burning inside it, two exhaust stacks, a dial over each ear
      const fy = hc + LIMITER_AT.y, fz = LIMITER_AT.z, dk = mix(s2, 0x050608, 0.6);
      B.add(G.cylCap, hb, dk, { m: M(V(0, fy, fz + 0.03), qX(Math.PI / 2), V(0.07, 0.05, 0.07)) }); B.add(G.torus, hb, t, { m: M(V(0, fy, fz + 0.012), null, V(0.066, 0.066, 0.07)) }); // the port and its collar
      B.add(G.sphere, hb, g, { glow: 1, m: ell(V(0, fy, fz + 0.016), 0.046, 0.046, 0.01) }); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.5; B.add(G.sphereLo, hb, shade(t, 0.7), { m: M(V(Math.cos(a) * 0.066, fy + Math.sin(a) * 0.066, fz + 0.004), null, 0.0075) }); } // the core, and the collar's bolts
      for (const s of [-1, 1]) { B.add(G.cylCap, hb, shade(t, 0.62), { m: M(V(s * 0.05, hc + 0.125, 0.045), qX(0.3), V(0.017, 0.08, 0.017)) }); B.add(G.cylCap, hb, 0x0a0a0c, { m: M(V(s * 0.05, hc + 0.164, 0.057), qX(0.3), V(0.0125, 0.004, 0.0125)) }); B.add(G.torusLo, hb, t, { m: M(V(s * 0.05, hc + 0.158, 0.055), qX(Math.PI / 2 + 0.3), V(0.018, 0.018, 0.02)) }); // exhaust stacks
        B.add(G.cylCap, hb, t, { m: M(V(s * r * 1.0, hc + 0.004, 0.005), qZ(Math.PI / 2), V(0.036, 0.02, 0.036)) }); B.add(G.cylCap, hb, dk, { m: M(V(s * (r + 0.011), hc + 0.004, 0.005), qZ(Math.PI / 2), V(0.027, 0.004, 0.027)) }); B.add(G.slabLo, hb, g, { glow: 1, m: M(V(s * (r + 0.014), hc + 0.012, 0.005), qX(0.6), V(0.003, 0.022, 0.005)) }); } // ear dials with a glowing needle
      B.add(G.slab, hb, dk, { m: M(V(0, hc + 0.108, 0.012), null, V(0.03, 0.03, 0.17)) }); break; }
    case 'ears': for (const s of [-1, 1]) B.add(G.cone, hb, s2, { m: M(V(s * 0.065, hc + 0.125, 0), qZ(-s * 0.18), V(0.026, 0.085, 0.018)) }); break;
    case 'fins': for (const s of [-1, 1]) B.add(G.slab, hb, t, { m: M(V(s * r, hc + 0.02, 0.02), null, V(0.012, 0.09, 0.11)) }); break;
    case 'crest': B.add(G.slab, hb, t, { m: M(V(0, hc + r * 0.98, 0.01), null, V(0.018, 0.07, 0.19)) }); break;
    case 'halo': B.add(G.torus, hb, g, { glow: 1, m: M(V(0, hc + 0.2, 0.01), qX(Math.PI / 2), V(0.11, 0.11, 0.06)) }); break;
    case 'antennae': for (const s of [-1, 1]) { B.add(G.capsule, hb, t, { m: M(V(s * 0.045, hc + 0.15, -0.02), qZ(-s * 0.3), V(0.005, 0.055, 0.005)) }); B.add(G.sphere, hb, g, { glow: 1, m: M(V(s * 0.078, hc + 0.205, -0.02), null, 0.015) }); } break;
    case 'spikes': for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; B.add(G.cone, hb, t, { m: M(V(Math.sin(a) * 0.08, hc + 0.09 + Math.cos(a) * 0.02, 0.03), qZ(-a * 0.8), V(0.016, 0.07, 0.016)) }); } break;
    case 'plume': B.add(G.ball, hb, t, { m: ell(V(0, hc + 0.155, 0.05), 0.02, 0.09, 0.07, qX(-0.4)) }); break;
    case 'leaf': for (const s of [-1, 1]) B.add(G.ball, hb, g, { glow: 0.7, m: ell(V(s * 0.07, hc + 0.12, 0.02), 0.02, 0.05, 0.012, qZ(-s * 0.6)) }); break;
    case 'mane': for (let i = 0; i < 7; i++) { const a = -0.3 + i * 0.3, R = r * 1.06; B.add(G.cone, hb, shade(s2, 0.55), { m: M(V(0, hc + Math.cos(a) * R, Math.sin(a) * R + 0.01), qX(a), V(0.018, 0.075 - Math.abs(i - 3) * 0.006, 0.022)) }); } break;
  }
}
export const MONKEY_ACC = ['none', 'cap', 'headphones', 'bandana', 'crown', 'glasses', 'flower', 'propeller', 'bow'];
function accessoryMonkey(B, hb, hc, C) {
  const a = C.acc || 'none', col = C.accColor ?? 0xff4f6a;
  if (a === 'cap' || a === 'propeller') { B.add(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), hb, col, { m: ell(V(0, hc + 0.05, 0.008), 0.158, 0.12, 0.158) }); B.add(new THREE.CylinderGeometry(0.1, 0.1, 0.014, 10), hb, shade(col, 0.85), { m: M(V(0, hc + 0.058, -0.13), qX(0.12), V(0.95, 1, 0.75)) }); }
  if (a === 'propeller') { B.add(G.slab, hb, 0xffd24a, { m: M(V(0, hc + 0.2, 0.008), null, V(0.18, 0.008, 0.024)) }); B.add(G.slab, hb, 0x4ea3ff, { m: M(V(0, hc + 0.2, 0.008), null, V(0.024, 0.008, 0.18)) }); B.add(G.ball, hb, 0xffffff, { m: M(V(0, hc + 0.19, 0.008), null, 0.018) }); }
  if (a === 'headphones') { B.add(G.torus, hb, 0x222630, { m: M(V(0, hc + 0.02, 0), null, V(0.165, 0.17, 0.12)) }); for (const s of [-1, 1]) B.add(G.cylCap, hb, col, { m: M(V(s * 0.168, hc, 0), qZ(Math.PI / 2), V(0.054, 0.042, 0.054)) }); }
  if (a === 'bandana') { B.add(G.torus, hb, col, { m: M(V(0, hc + 0.055, 0), qX(Math.PI / 2 + 0.15), V(0.158, 0.158, 0.22)) }); for (const s of [-1, 1]) B.add(G.ball, hb, col, { m: ell(V(s * 0.02, hc + 0.035, 0.168), 0.025, 0.022, 0.045, qY(s * 0.5)) }); }
  if (a === 'crown') { B.add(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 8, 1, true), hb, 0xffd24a, { m: M(V(0, hc + 0.15, 0)) }); for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; B.add(G.cone, hb, 0xffd24a, { m: M(V(Math.sin(t) * 0.095, hc + 0.2, Math.cos(t) * 0.095), null, V(0.014, 0.042, 0.014)) }); B.add(G.ball, hb, i % 2 ? 0xff4f6a : 0x4ea3ff, { glow: 0.4, m: M(V(Math.sin(t) * 0.1, hc + 0.15, Math.cos(t) * 0.1), null, 0.011) }); } }
  if (a === 'glasses') { for (const s of [-1, 1]) { B.add(G.torus, hb, 0x1a1a22, { m: M(V(s * 0.043, hc + 0.014, -0.17), null, V(0.031, 0.031, 0.05)) }); B.add(new THREE.CircleGeometry(0.028, 8), hb, col, { glow: 0.45, m: M(V(s * 0.043, hc + 0.014, -0.173), qY(Math.PI)) }); } B.add(G.capsule, hb, 0x1a1a22, { m: M(V(0, hc + 0.018, -0.17), qZ(Math.PI / 2), V(0.004, 0.006, 0.004)) }); }
  if (a === 'flower') { for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; B.add(G.ball, hb, col, { m: ell(V(-0.1 + Math.cos(t) * 0.026, hc + 0.1 + Math.sin(t) * 0.026, -0.07), 0.019, 0.019, 0.008) }); } B.add(G.ball, hb, 0xffd24a, { m: M(V(-0.1, hc + 0.1, -0.077), null, 0.013) }); }
  if (a === 'bow') { for (const s of [-1, 1]) B.add(G.ball, hb, col, { m: ell(V(0.07 + s * 0.035, hc + 0.12, -0.02), 0.035, 0.024, 0.014, qZ(s * 0.3)) }); B.add(G.ball, hb, shade(col, 0.8), { m: M(V(0.07, hc + 0.12, -0.03), null, 0.014) }); }
}

/** A character instance: bones, finger poses and procedural animation (it floats: no legs). */
export class Body {
  constructor(group, mesh, bones, names, spec, P) {
    this.group = group; this.mesh = mesh; this.bones = bones; this.names = names; this.spec = spec; this.P = P; this.eyeHeight = P.eye; this.scale = 1;
    this.t = Math.random() * 10; this.phase = 0; this.state = 'idle'; this.emote = null; this.emoteT = 0; this.cape = 0; this.lean = 0;
    this.b = {}; for (const k in names) if (typeof names[k] === 'number') this.b[k] = bones[names[k]];
    this.fingers = { L: names.fingersL.map((ch) => ch.map((i) => bones[i])), R: names.fingersR.map((ch) => ch.map((i) => bones[i])) };
    this.curls = { L: [...POSES.relax[0]], R: [...POSES.relax[0]] }; this.spread = { L: 0.4, R: 0.4 }; this.props = {}; this.holdR = false;
    this.restLen = { L: [this.b.foreL.position.length(), this.b.handL.position.length()], R: [this.b.foreR.position.length(), this.b.handR.position.length()] };
  }
  setMaterial(mat) { this.mesh.material = mat || charMaterial(); for (const k in this.props) this.props[k].material = mat || charMaterial(); if (this.model) this.model.material = mat || modelMaterial(this.modelName, ENV); this.plain = !!mat; if (this.face) this.face.visible = !mat && this.model.visible; } // (a ghost or a silhouette is one flat material: no painted visor on it)
  dispose() { this.mesh.geometry.dispose(); if (this.mesh.skeleton) this.mesh.skeleton.dispose(); for (const k in this.props) this.props[k].geometry.dispose(); } // (0.28.1: and the skeleton: the mirror and other players' bodies are rebuilt whenever someone changes hero)
  setScale(k) { this.scale = k; this.group.scale.setScalar(k); }
  fingerPose(side, pose, dt = 1) { const F = POSES[pose] || POSES.relax; this.fingerTo(side, F[0], F[1], dt); }
  fingerTo(side, curls, spread, dt = 1) { const c = this.curls[side], k = Math.min(1, dt * 16); for (let i = 0; i < 5; i++) c[i] += (curls[i] - c[i]) * k; this.spread[side] += (spread - this.spread[side]) * k; }
  play(emote, dur = 1.6) { this.emote = emote; this.emoteT = dur; }
  /**
   * Animate one frame. st: { state: 'idle'|'run'|'air'|'fly'|'swing'|'cast'|'punch'|'pose'|'hero', speed, ik: { L: {p, q}, R: {p, q} } (world grip poses),
   * curls: { L: [5], R: [5] } finger targets, float: false to stop the idle hover bob (players: the head drives it) }
   */
  animate(dt, st = {}) {
    const b = this.b, mk = this.spec.kind === 'monkey'; this.t += dt; const t = this.t, sp = st.speed ?? 0, state = st.state || (sp > 1 ? 'run' : 'idle');
    for (const bone of this.bones) bone.quaternion.identity();
    b.hips.position.copy(b.hips.userData.bind); if (st.float !== false) b.hips.position.y += Math.sin(t * 1.9) * 0.018; // hovering
    const breathe = Math.sin(t * 1.7) * 0.025; b.chest.rotation.x = breathe; b.head.rotation.y = Math.sin(t * 0.37) * 0.22; b.head.rotation.x = Math.sin(t * 0.53) * 0.05;
    let lean = 0;
    const arms = (lx, rx, lz = 0, rz = 0) => { b.upperL.rotation.x = lx; b.upperR.rotation.x = rx; b.upperL.rotation.z = lz; b.upperR.rotation.z = rz; };
    if (state === 'run') { // knuckle-run: the arms reach forward and pull back in turn
      this.phase += dt * (4 + Math.min(sp, 14) * 0.5); const a = Math.sin(this.phase), amp = Math.min(1, sp / 6);
      arms(0.5 + a * 0.75 * amp, 0.5 - a * 0.75 * amp, -0.15, 0.15); b.foreL.rotation.x = 0.4; b.foreR.rotation.x = 0.4; lean = -0.32 * amp; b.hips.position.y += Math.abs(a) * 0.03 * amp;
    } else if (state === 'air') { arms(0.5, 0.5, -1.05, 1.05); b.foreL.rotation.x = 0.5; b.foreR.rotation.x = 0.5; lean = 0.08; }
    else if (state === 'fly') { lean = -1.05; arms(-0.2, 2.95, -0.25, 0.05); b.head.rotation.x = 0.85; this.fingerPose('R', 'fist', dt); this.fingerPose('L', 'open', dt); }
    else if (state === 'swing') { arms(0.35, 2.75, -0.35, 0.32); b.foreL.rotation.x = 0.8; lean = -0.12; this.fingerPose('R', 'sling', dt); }
    else if (state === 'cast') { arms(1.35, 1.35, 0.28, -0.28); b.foreL.rotation.x = 0.25; b.foreR.rotation.x = 0.25; this.fingerPose('L', 'spread', dt); this.fingerPose('R', 'spread', dt); }
    else if (state === 'punch') { const p = Math.max(0, Math.sin(t * 8)); arms(0.6, 1.55 * p, 0, 0); b.foreR.rotation.x = 0.7 * (1 - p); b.foreL.rotation.x = 1.5; this.fingerPose('L', 'fist', dt); this.fingerPose('R', 'fist', dt); lean = -0.1; }
    else if (state === 'hero') { // power stance: fists forward and low, shoulders squared
      arms(0.55, 0.55, -0.4, 0.4); b.foreL.rotation.x = 0.9; b.foreR.rotation.x = 0.9; b.foreL.rotation.y = 0.5; b.foreR.rotation.y = -0.5; this.fingerPose('L', 'fist', dt); this.fingerPose('R', 'fist', dt); b.chest.rotation.x -= 0.06; b.head.rotation.x = -0.05; }
    else if (state === 'pose') { arms(0.1, 2.9, -0.25, 0.25); b.foreL.rotation.x = 0.4; this.fingerPose('R', 'fist', dt); this.fingerPose('L', 'open', dt); b.head.rotation.x = -0.15; }
    else if (!st.ik) { arms(mk ? 0.3 : 0.18, mk ? 0.3 : 0.18, -0.12 - breathe, 0.12 + breathe); b.foreL.rotation.x = 0.32; b.foreR.rotation.x = 0.32; }
    if (mk) lean -= 0.12; // monkeys hunch a little
    if (st.tilt && state !== 'fly') lean += st.tilt.pitch; // a floating body leans into the way it is moving...
    this.lean += (lean - this.lean) * Math.min(1, dt * 8); b.hips.rotation.x = this.lean; b.chest.rotation.x += this.lean * -0.3;
    this.roll = (this.roll || 0) + ((st.tilt ? st.tilt.roll : 0) - (this.roll || 0)) * Math.min(1, dt * 5); b.hips.rotation.z = this.roll; // ...and banks into turns and sideways drift
    // emotes: monkey personality, hero victory
    if (this.emote) { this.emoteT -= dt; const e = this.emote, k = Math.sin(t * 14);
      if (e === 'beat') { arms(1.15, 1.15, 0, 0); b.foreL.rotation.y = 1.3 + k * 0.35; b.foreR.rotation.y = -1.3 + k * 0.35; b.foreL.rotation.x = 1.3; b.foreR.rotation.x = 1.3; this.fingerPose('L', 'fist', dt); this.fingerPose('R', 'fist', dt); b.head.rotation.x = -0.25; }
      if (e === 'scratch') { b.upperR.rotation.x = 2.5; b.upperR.rotation.z = 0.7; b.foreR.rotation.x = 1.9 + k * 0.15; b.head.rotation.z = -0.22; this.fingerPose('R', 'claw', dt); }
      if (e === 'wave') { b.upperR.rotation.z = 2.5; b.foreR.rotation.z = 0.3 + Math.sin(t * 9) * 0.45; this.fingerPose('R', 'open', dt); }
      if (e === 'cheer') { arms(0, 0, -2.6, 2.6); this.fingerPose('L', 'fist', dt); this.fingerPose('R', 'fist', dt); b.head.rotation.x = -0.25; }
      if (e === 'hop') { b.hips.position.y += Math.abs(Math.sin(t * 10)) * 0.1; arms(0, 0, -1.2, 1.2); }
      if (this.emoteT <= 0) this.emote = null; }
    if (b.cape) { const want = Math.min(1.2, sp * 0.07) + Math.sin(t * 2.3) * 0.05 + (state === 'fly' ? 1.15 : state === 'air' ? 0.5 : 0); this.cape += (want - this.cape) * Math.min(1, dt * 4); b.cape.rotation.x = this.cape; }
    if (st.ik) { this.group.updateMatrixWorld(true); for (const n of ['L', 'R']) if (st.ik[n]) this.reach(n, st.ik[n].p, st.ik[n].q); }
    if (st.curls) { for (const n of ['L', 'R']) if (st.curls[n]) this.fingerTo(n, st.curls[n], st.spread ? st.spread[n] : 0.4, dt); }
    else if (!this.emote && !['cast', 'punch', 'pose', 'fly', 'swing', 'hero'].includes(state)) { this.fingerPose('L', st.fist ? 'fist' : 'relax', dt); this.fingerPose('R', st.fist ? 'fist' : 'relax', dt); }
    if (this.holdR && this.props.hammer && this.props.hammer.visible) this.fingerPose('R', 'hold', 1);
    poseHand(this.fingers.L, 'left', this.curls.L, this.spread.L); poseHand(this.fingers.R, 'right', this.curls.R, this.spread.R);
  }
  /** Two-bone IK: the arm reaches so the hand sits at world grip pose (p, q), like the player's real controller. */
  reach(n, p, q) {
    const b = this.b, up = b['upper' + n], fore = b['fore' + n], hand = b['hand' + n]; const s = n === 'L' ? -1 : 1, k = this.scale;
    up.parent.updateMatrixWorld(true); const S = up.getWorldPosition(_a1), a = this.restLen[n][0] * k, c = this.restLen[n][1] * k;
    const hq = _q5.copy(q).multiply(_tilt); const T = wristLocal(n === 'L' ? 'left' : 'right', _a2, k).applyQuaternion(q).add(p); // world wrist
    const d0 = S.distanceTo(T), d = Math.max(0.05, Math.min(d0, (a + c) * 0.999)); const dir = _a3.copy(T).sub(S).normalize(); T.copy(S).addScaledVector(dir, d);
    const x = (a * a - c * c + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
    const gq = this.group.getWorldQuaternion(_q3); const pole = _a4.set(s * 0.55, -1, 0.3).applyQuaternion(gq); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0); pole.normalize();
    const E = _a5.copy(S).addScaledVector(dir, x).addScaledVector(pole, h);
    aimBone(up, fore.position, E); up.updateMatrixWorld(true); aimBone(fore, hand.position, T); fore.updateMatrixWorld(true);
    fore.getWorldQuaternion(_q4).invert(); hand.quaternion.copy(_q4.multiply(hq));
  }
}
const _a1 = V(), _a2 = V(), _a3 = V(), _a4 = V(), _a5 = V(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _tilt = new THREE.Quaternion().setFromAxisAngle(Xax, HAND.tilt);
/** Rotate `bone` so that its child (at local offset `childLocal`) points at world `target`. */
function aimBone(bone, childLocal, target) {
  bone.parent.updateMatrixWorld(true); const pw = bone.parent.getWorldQuaternion(_q).clone(); const origin = bone.getWorldPosition(_v.set(0, 0, 0)).clone();
  const want = _w.copy(target).sub(origin).normalize().applyQuaternion(pw.invert()); const rest = childLocal.clone().normalize();
  bone.quaternion.setFromUnitVectors(rest, want);
}

// ------------------------------------------------------------------------------------------------ props
/** Plain (unskinned) mesh from builder parts, sharing the character material. */
function propMesh(B) { const g = B.geometry(); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); const m = new THREE.Mesh(g, charMaterial()); m.frustumCulled = false; return m; }
/**
 * Tempest Forge's forge hammer, in hand-model space around the handle axis (Z): the head sits above the thumb (-Z), the pommel under
 * the little finger. Put it at HOLD in the right hand's model frame.
 */
/** Where the hammer's head is along its handle (hammer space, -Z = away from the hand): tempestforge.js aims swings and throws at it. */
/** How much bigger than a real one-handed hammer it is: a head that looks like it weighs something. */
export const HAMMER_SCALE = 1.22;
export const HAMMER_HEAD = -0.25 * HAMMER_SCALE;
export function buildHammer(spec) {
  // A short-handled war hammer in the same make as Tempest Forge's armour (0.13.5): a block of navy steel, a stepped bronze band at each
  // striking end, a bronze roundel with a glowing heart on its sides (like the roundels on his shoulders), the armour's glowing chevron
  // seams pointing at each striking end, a ringed glowing boss on each striking face, and a dark leather grip with bronze rings and a
  // bronze pommel. (Before: a flared iron head with glowing edges.)
  const B = new Builder(), t = spec.trim, td = shade(t, 0.7), navy = spec.glove ?? spec.suit, nd = shade(navy, 0.72), wrap = 0x241812, g = trueGlow(spec.glow), hz = -0.25; // (built at life size, scaled up at the end)
  const bar = (a, b, r, col, glow = 0) => { const d = b.clone().sub(a); B.add(BAR, 0, col, { glow, m: M(a.clone().add(b).multiplyScalar(0.5), qFrom(d), V(r, d.length(), r)) }); };
  const block = new RoundedBoxGeometry(1, 1, 1, 2, 0.1), band = new RoundedBoxGeometry(1, 1, 1, 1, 0.1); // (the thin bands need no more than one step of rounding)
  B.add(G.cylCap, 0, wrap, { m: M(V(0, 0, -0.065), qX(Math.PI / 2), V(0.018, 0.3, 0.018)) }); // the grip, wrapped in dark leather
  for (const z of [-0.15, -0.085, -0.02, 0.045]) B.add(G.torusLo, 0, td, { m: M(V(0, 0, z), null, V(0.019, 0.019, 0.022)) }); // bronze rings along it
  B.add(G.cylCap, 0, t, { m: M(V(0, 0, -0.188), qX(Math.PI / 2), V(0.026, 0.03, 0.026)) }); B.add(G.cylCap, 0, td, { m: M(V(0, 0, -0.168), qX(Math.PI / 2), V(0.03, 0.01, 0.03)) }); // the collar under the head
  B.add(G.cylCap, 0, t, { m: M(V(0, 0, 0.09), qX(Math.PI / 2), V(0.027, 0.03, 0.027)) }); B.add(G.sphereLo, 0, g, { glow: 1, m: M(V(0, 0, 0.108), null, 0.012) }); // the pommel, with a spark set in its end
  B.add(block, 0, navy, { m: M(V(0, 0, hz), null, V(0.104, 0.2, 0.104)) }); // the head: one block of navy steel
  B.add(band, 0, nd, { m: M(V(0, 0, hz), null, V(0.108, 0.012, 0.108)) }); // a dark seam round its middle
  for (const [ax, az] of [[1, 0], [-1, 0], [0, -1]]) { const n = V(ax, 0, az), q = qFrom(n), c = V(ax * 0.052, 0, hz + az * 0.052); // a roundel on three sides (the grip is on the fourth)
    B.add(G.cylCap, 0, t, { m: M(c, q, V(0.031, 0.008, 0.031)) }); B.add(G.cylCap, 0, td, { m: M(c.clone().addScaledVector(n, 0.003), q, V(0.022, 0.008, 0.022)) }); B.add(G.sphereLo, 0, g, { glow: 1, m: M(c.clone().addScaledVector(n, 0.006), q, V(0.012, 0.004, 0.012)) }); }
  for (const s of [-1, 1]) {
    B.add(block, 0, t, { m: M(V(0, s * 0.086, hz), null, V(0.116, 0.032, 0.116)) }); B.add(band, 0, td, { m: M(V(0, s * 0.067, hz), null, V(0.11, 0.008, 0.11)) }); // the band at each striking end, with a darker lip
    B.add(band, 0, td, { m: M(V(0, s * 0.105, hz), null, V(0.1, 0.014, 0.1)) }); // stepped in toward the striking face
    B.add(G.cylCap, 0, t, { m: M(V(0, s * 0.112, hz), null, V(0.036, 0.004, 0.036)) }); B.add(G.sphereLo, 0, g, { glow: 1, m: ell(V(0, s * 0.114, hz), 0.024, 0.005, 0.024) }); // the striking face: a bronze ring round a glowing boss
    // the armour's chevron seams, on all four sides of this half: a V of light pointing at the striking end
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = 0.0535, w = 0.032, tip = V(ax * o, s * 0.06, hz + az * o);
      for (const e of [-1, 1]) bar(V(ax * o + az * e * w, s * 0.036, hz + az * o + ax * e * w), tip, 0.003, g, 1); }
  }
  const m = propMesh(B); m.geometry.scale(HAMMER_SCALE, HAMMER_SCALE, HAMMER_SCALE); m.name = 'hammer'; return m;
}
/** Where Redline's limiter plate sits on his head: up from the head's centre and out in front of it (before the head's own scale). */
export const LIMITER_AT = { y: 0.004, z: -0.116 };
/**
 * Redline's limiter: a round steel plate with three glowing louvres and a grab bar, built round its own middle and facing -Z. It shuts
 * the firebox in his head; pulled off (his ultimate) it is held in the hand. userData.glow is a see-through disc over the louvres whose
 * brightness is the heat (set its material's opacity: 0 cold .. 1 firing).
 */
export function buildLimiter(spec) {
  const B = new Builder(), t = spec.trim, dk = mix(spec.suit, 0x050608, 0.55), g = spec.glow;
  B.add(G.cylCap, 0, dk, { m: M(V(0, 0, 0), qX(Math.PI / 2), V(0.057, 0.014, 0.057)) }); B.add(G.torus, 0, t, { m: M(V(0, 0, -0.004), null, V(0.055, 0.055, 0.04)) }); // the plate and its rim
  for (const x of [-0.021, 0, 0.021]) { B.add(G.slabLo, 0, 0x08080a, { m: M(V(x, 0.006, -0.008), null, V(0.013, x ? 0.05 : 0.062, 0.006)) }); B.add(G.slabLo, 0, trueGlow(g), { glow: 1, m: M(V(x, 0.006, -0.0095), null, V(0.007, x ? 0.042 : 0.054, 0.005)) }); } // three louvres
  for (const s of [-1, 1]) B.add(G.cylCap, 0, shade(t, 0.75), { m: M(V(s * 0.03, -0.036, -0.016), qX(Math.PI / 2), V(0.006, 0.022, 0.006)) }); B.add(G.capsuleLo, 0, t, { m: M(V(0, -0.036, -0.027), qZ(Math.PI / 2), V(0.0065, 0.028, 0.0065)) }); // the grab bar
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; B.add(G.sphereLo, 0, shade(t, 0.7), { m: M(V(Math.cos(a) * 0.047, Math.sin(a) * 0.047, -0.008), null, 0.006) }); }
  const m = propMesh(B); m.name = 'limiter';
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: g, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })); glow.position.z = -0.013; glow.rotation.y = Math.PI; m.add(glow); m.userData.glow = glow;
  return m;
}
/** Where Bastion's shield sits in the LEFT hand's model frame (on the back of the forearm). Its face points to -X (outward). */
export const SHIELD_AT = { x: -0.072, y: 0.13, r: 0.24 };
/** Bastion's hex shield: emerald field, hexagonal silver rim, gold core, chevron crest. Face normal = -X. */
export function buildShield(spec) {
  // (from the player's drawing: a long four-cornered kite, a red border, a blue field and a white diamond in the middle)
  const B = new Builder(), r = SHIELD_AT.r, f = spec.suit, rim = spec.trim, g = spec.glow, face = qZ(Math.PI / 2); // cylinder axis Y -> X
  // (0.27.4: the same long kite, rounded: its four straight edges bow outward and its corners are soft. The points stay where they were)
  const RND = 1.55, kiteGeo = (rad, th) => { const q = new THREE.CylinderGeometry(rad, rad, th, 32, 1, false), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), l = Math.hypot(x, z); if (l < 1e-6) continue; const c = Math.abs(x / l), s2 = Math.abs(z / l), f = 1 / Math.pow(Math.pow(c, RND) + Math.pow(s2, RND), 1 / RND); p.setX(i, x * f); p.setZ(i, z * f); } q.computeVertexNormals(); return q; };
  const kite = (k, th, x, col, o) => B.add(kiteGeo(r * k, th), 0, col, { ...o, m: M(V(x, 0, 0), face, V(1.45, 1, 1.02)) });
  kite(1.05, 0.03, 0, rim); kite(0.82, 0.022, -0.02, 0x16171c); kite(0.72, 0.022, -0.026, 0x3c5cc0); kite(0.34, 0.02, -0.034, g, { glow: 0.9 });
  B.add(G.palm, 0, shade(rim, 0.7), { m: M(V(0.024, 0, 0), null, V(0.02, 0.06, 0.12)) }); // arm strap
  const m = propMesh(B); m.name = 'shield'; return m;
}
