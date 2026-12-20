// Visual effects, all pooled so nothing allocates while you play (garbage-collection hitches are very visible in VR).
// Particles are two big Points clouds (additive sparks + alpha smoke). Beams and rings are pooled meshes.
import * as THREE from 'three';
import { clamp } from '../core/util.js';

const P_VERT = `attribute float aSize; attribute vec4 aColor; varying vec4 vColor; uniform float uScale;
void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale * projectionMatrix[1][1] / max(0.2, -mv.z), 0.0, 220.0); }`;
const P_FRAG = `varying vec4 vColor; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = clamp(1.0 - d, 0.0, 1.0); gl_FragColor = vec4(vColor.rgb, vColor.a * a * a); }`;

class Cloud {
  constructor(max, additive) {
    this.max = max; this.n = 0; this.head = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.grow = new Float32Array(max); this.size0 = new Float32Array(max); this.alive = new Uint8Array(max);
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage); this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage); this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('aColor', this.aCol); g.setAttribute('aSize', this.aSize);
    this.mat = new THREE.ShaderMaterial({ vertexShader: P_VERT, fragmentShader: P_FRAG, uniforms: { uScale: { value: 300 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 20 : 15;
  }
  add(x, y, z, vx, vy, vz, r, g, b, a, size, life, grav, drag, grow) {
    const i = this.head; this.head = (this.head + 1) % this.max; const p = i * 3, c = i * 4;
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z; this.vel[p] = vx; this.vel[p + 1] = vy; this.vel[p + 2] = vz;
    this.col[c] = r; this.col[c + 1] = g; this.col[c + 2] = b; this.col[c + 3] = a; this.size[i] = size; this.size0[i] = size;
    this.life[i] = life; this.maxLife[i] = life; this.grav[i] = grav; this.drag[i] = drag; this.grow[i] = grow; this.alive[i] = 1;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (!this.alive[i]) continue;
      const l = this.life[i] -= dt;
      if (l <= 0) { this.alive[i] = 0; this.size[i] = 0; this.col[i * 4 + 3] = 0; continue; }
      const p = i * 3, k = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[p] *= k; this.vel[p + 1] = this.vel[p + 1] * k - this.grav[i] * dt; this.vel[p + 2] *= k;
      this.pos[p] += this.vel[p] * dt; this.pos[p + 1] += this.vel[p + 1] * dt; this.pos[p + 2] += this.vel[p + 2] * dt;
      const f = l / this.maxLife[i]; this.size[i] = this.size0[i] * (this.grow[i] > 0 ? 1 + (1 - f) * this.grow[i] : f);
      this.col[i * 4 + 3] = Math.min(1, f * 2.2) * this.baseA(i);
    }
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aSize.needsUpdate = true;
  }
  baseA() { return 1; }
}

const BEAM_GEO = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0);
/** 0.27.4: beams, bolts and fireballs are shaded as glowing volumes, not flat tubes: brightest where you look straight through the middle
 *  and fading to nothing at the edge, so a laser has a hot core and a soft outline and never shows the facets of its cylinder. hot = how
 *  much whiter the middle is. (One small change to the built-in material: no texture, no extra draw call.) */
function glowShade(mat, hot = 0.55, tube = true) {
  // (a tube is measured ACROSS its width whatever way you look at it, so a beam you are looking straight down, your own laser, keeps its bright
  // middle and soft edges; a ball is measured from its centre)
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGN; varying vec3 vGV; varying vec3 vGA;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec3 gn = normal; vec3 ga = vec3(0.0, 1.0, 0.0);\n#ifdef USE_INSTANCING\ngn = mat3(instanceMatrix) * gn; ga = mat3(instanceMatrix) * ga;\n#endif\nvGN = normalMatrix * gn; vGV = -mvPosition.xyz; vGA = mat3(modelViewMatrix) * ga; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGN; varying vec3 vGV; varying vec3 vGA;')
      .replace('#include <opaque_fragment>', `{ vec3 gv = normalize(vGV), gn = normalize(vGN); float gf = abs(dot(gn, gv));
        ${tube ? 'vec3 gc = cross(normalize(vGA), gv); float gl = length(gc); if (gl > 0.001) { float gs = dot(gn, gc / gl); gf = sqrt(max(0.0, 1.0 - gs * gs)); } else gf = 1.0;' : ''}
        float gk = gf * gf; outgoingLight = mix(outgoingLight, vec3(1.0), ${hot.toFixed(2)} * gk * gk) * (0.3 + 1.0 * gk); diffuseColor.a *= smoothstep(0.0, 0.55, gf); }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'glow' + hot + tube; return mat;
}
const BALL_GEO = new THREE.SphereGeometry(1, 20, 14);
const RING_GEO = new THREE.RingGeometry(0.82, 1, 40);
const Y = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
const _c = new THREE.Color();
function rgb(hex) { _c.setHex(hex); return _c; }

export class Beam {
  constructor(fx) { this.fx = fx; this.mesh = new THREE.Mesh(BEAM_GEO, glowShade(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))); this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 18; this.busy = false; this.life = 0; this.fade = 0; }
  set(a, b, radius = 0.02, hex = 0xffffff, alpha = 1) {
    const F = this.fx; if (F.scope > 0 && F.clock - (this.netT || -9) > 0.09) { this.netT = F.clock; F.net(['m', a.x, a.y, a.z, b.x, b.y, b.z, radius, hex]); } // (a beam you keep up, such as a web line or an optic beam: your squad gets it ten times a second)
    _d.subVectors(b, a); const len = _d.length(); if (len < 1e-4) { this.mesh.visible = false; return this; }
    this.mesh.visible = true; this.mesh.position.copy(a); this.mesh.quaternion.setFromUnitVectors(Y, _d.multiplyScalar(1 / len)); this.mesh.scale.set(radius, len, radius);
    this.mesh.material.color.setHex(hex); this.mesh.material.opacity = alpha; return this;
  }
  release() { this.busy = false; this.mesh.visible = false; this.life = 0; }
}

// ---- lightning ----
const BOLT_MAX = 30; // segments one bolt can draw (main path + branches); each is a white core inside a coloured glow
const _bu = new THREE.Vector3(), _bv = new THREE.Vector3(), _bd = new THREE.Vector3(), _bs = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bm = new THREE.Matrix4(), _bc = new THREE.Color();
const _b1 = new THREE.Vector3(), _b2 = new THREE.Vector3(), _b3 = new THREE.Vector3(), _b4 = new THREE.Vector3();
/** Two unit vectors at right angles to unit vector d. */
function perp(d, u, v) { if (Math.abs(d.y) < 0.9) u.set(0, 1, 0); else u.set(1, 0, 0); u.cross(d).normalize(); v.crossVectors(d, u); }
/** Returned when every bolt is in use: accepts the same calls and draws nothing. */
const NO_BOLT = { busy: false, tag: null, o: {}, set() { return this; }, path() { return this; }, release() {} };

/**
 * A crackling lightning bolt along a path of points: a white core inside a coloured glow, re-jagged many times a second, with a
 * couple of side branches. Get one from fx.bolt() (fades out after o.life seconds) or fx.keepBolt() (stays while you keep moving it).
 */
export class Bolt {
  constructor() {
    this.mesh = new THREE.InstancedMesh(BEAM_GEO, glowShade(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 0.7), BOLT_MAX * 2);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18; this.mesh.visible = false; this.mesh.count = 0;
    for (let i = 0; i < BOLT_MAX * 2; i++) this.mesh.setColorAt(i, _bc.setRGB(1, 1, 1));
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.pts = Array.from({ length: 12 }, () => new THREE.Vector3()); this.np = 0;
    this.v = Array.from({ length: BOLT_MAX + 1 }, () => new THREE.Vector3()); this.off = new Float32Array((BOLT_MAX + 1) * 2);
    this.br = [0, 1].map(() => ({ on: false, k: 0, d: new THREE.Vector3(), len: 0, off: new Float32Array(6) }));
    this.busy = false; this.timed = false; this.life = 0; this.fade = 0; this.jt = 0; this.idle = 0; this.tag = null; this.o = null;
  }
  start(o, tag = null) {
    this.o = { r: 0.03, hex: 0x8fd8ff, jag: 0.1, seg: 10, branches: 1, rate: 0.045, alpha: 1, ...o }; this.tag = tag;
    this.busy = true; this.timed = !!this.o.life; this.life = this.o.life || 0; this.fade = this.life; this.jt = 0; this.idle = 0; this.np = 0; this.mesh.visible = true; return this;
  }
  set(a, b) { this.pts[0].copy(a); this.pts[1].copy(b); this.np = 2; this.idle = 0; return this; }
  path(list) { const n = Math.min(list.length, this.pts.length); for (let i = 0; i < n; i++) this.pts[i].copy(list[i]); this.np = n; this.idle = 0; return this; }
  release() { this.busy = false; this.mesh.visible = false; this.mesh.count = 0; this.life = 0; this.tag = null; }
  rejag() {
    for (let i = 0; i < this.off.length; i++) this.off[i] = Math.random() * 2 - 1;
    for (let j = 0; j < this.br.length; j++) {
      const b = this.br[j]; b.on = j < this.o.branches && Math.random() < 0.85; if (!b.on) continue;
      b.k = 0.2 + Math.random() * 0.6; b.len = 0.16 + Math.random() * 0.2; b.d.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      for (let i = 0; i < b.off.length; i++) b.off[i] = Math.random() * 2 - 1;
    }
  }
  update(dt) {
    let a = this.o.alpha;
    if (this.timed) { this.life -= dt; if (this.life <= 0) { this.release(); return; } a *= Math.min(1, this.life / (this.fade * 0.7)); }
    else { this.idle += dt; if (this.idle > 0.25) { this.release(); return; } } // its owner stopped moving it
    this.jt -= dt; if (this.jt <= 0) { this.jt = this.o.rate; this.rejag(); }
    this.build(a);
  }
  build(a) {
    const o = this.o, M = this.mesh, P = this.pts, V = this.v; let n = 0;
    let total = 0; for (let i = 0; i < this.np - 1; i++) total += P[i].distanceTo(P[i + 1]);
    if (this.np < 2 || total < 1e-3) { M.count = 0; return; }
    const segs = Math.max(2, Math.min(o.seg, BOLT_MAX - 6)), amp = o.jag * Math.min(total, 10);
    let pi = 0, acc = 0, pl = P[0].distanceTo(P[1]);
    for (let k = 0; k <= segs; k++) { // walk the path in equal steps, pushing each point sideways (never the two ends)
      const s = total * k / segs; while (pi < this.np - 2 && acc + pl < s) { acc += pl; pi++; pl = P[pi].distanceTo(P[pi + 1]); }
      V[k].lerpVectors(P[pi], P[pi + 1], pl > 1e-6 ? Math.min(1, (s - acc) / pl) : 0);
      if (k > 0 && k < segs) { _bd.subVectors(P[pi + 1], P[pi]).normalize(); perp(_bd, _bu, _bv); const e = Math.sin(Math.PI * k / segs) * amp; V[k].addScaledVector(_bu, this.off[k * 2] * e).addScaledVector(_bv, this.off[k * 2 + 1] * e); }
    }
    _bc.setHex(o.hex); const hr = _bc.r, hg = _bc.g, hb = _bc.b;
    const seg = (p, q, r, f) => {
      _bd.subVectors(q, p); const len = _bd.length(); if (len < 1e-4 || n + 2 > BOLT_MAX * 2) return; _bq.setFromUnitVectors(Y, _bd.multiplyScalar(1 / len)); const k = a * f;
      _bm.compose(p, _bq, _bs.set(r * 2.8, len, r * 2.8)); M.setMatrixAt(n, _bm); M.setColorAt(n, _bc.setRGB(hr * k * 0.6, hg * k * 0.6, hb * k * 0.6)); n++;
      _bm.compose(p, _bq, _bs.set(r, len, r)); M.setMatrixAt(n, _bm); M.setColorAt(n, _bc.setRGB((0.75 + 0.25 * hr) * k, (0.75 + 0.25 * hg) * k, (0.75 + 0.25 * hb) * k)); n++;
    };
    for (let k = 0; k < segs; k++) seg(V[k], V[k + 1], o.r, 1);
    for (const b of this.br) {
      if (!b.on) continue; const k = Math.max(1, Math.min(segs - 1, Math.round(b.k * segs)));
      _b1.subVectors(V[k + 1], V[k]).normalize(); _b2.copy(b.d).normalize().multiplyScalar(0.9).add(_b1).normalize(); // the branch heads off to one side
      const step = Math.min(total * b.len, 3.5) / 3; _b3.copy(V[k]);
      for (let j = 0; j < 3; j++) { perp(_b2, _bu, _bv); _b4.copy(_b3).addScaledVector(_b2, step).addScaledVector(_bu, b.off[j * 2] * step * 0.45).addScaledVector(_bv, b.off[j * 2 + 1] * step * 0.45); seg(_b3, _b4, o.r * 0.55, 0.8 - j * 0.2); _b3.copy(_b4); }
    }
    M.count = n; M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true;
  }
}

const _ra = new THREE.Vector3(), _rb = new THREE.Vector3();
export class Fx {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.group.name = 'fx'; scene.add(this.group);
    this.spark = new Cloud(1400, true); this.smoke = new Cloud(500, false);
    this.group.add(this.spark.points, this.smoke.points);
    this.beams = []; for (let i = 0; i < 48; i++) { const b = new Beam(this); this.beams.push(b); this.group.add(b.mesh); }
    // (0.27.4) fireballs: eight pooled spheres; an explosion blows one up from a white-hot point to its full size while it cools and fades
    this.balls = []; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(BALL_GEO, glowShade(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 0.85, false)); m.visible = false; m.frustumCulled = false; m.renderOrder = 17; m.userData = { t: 0, life: 0, r: 1, c: new THREE.Color() }; this.balls.push(m); this.group.add(m); }
    this.bolts = []; for (let i = 0; i < 22; i++) { const b = new Bolt(); this.bolts.push(b); this.group.add(b.mesh); }
    this.rings = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.visible = false; m.frustumCulled = false; this.group.add(m); this.rings.push({ m, t: 0, dur: 1, r: 1, on: false }); }
    // debris
    this.debrisMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), 120);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.debrisMesh.frustumCulled = false; this.debrisMesh.count = 120; this.group.add(this.debrisMesh);
    this.debris = Array.from({ length: 120 }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3(), s: 0.2, life: 0 }));
    this.dHead = 0; this._o = new THREE.Object3D(); this.debrisMesh.setColorAt(0, new THREE.Color(1, 1, 1));
    for (let i = 0; i < 120; i++) { this._o.scale.setScalar(0); this._o.updateMatrix(); this.debrisMesh.setMatrixAt(i, this._o.matrix); this.debrisMesh.setColorAt(i, new THREE.Color(0x888888)); }
    // floating numbers
    this.numCache = new Map(); this.nums = []; for (let i = 0; i < 20; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); s.visible = false; s.renderOrder = 30; this.group.add(s); this.nums.push({ s, t: 0, on: false, v: new THREE.Vector3() }); }
    this.shake = 0;
    // 0.23, multiplayer: the rings, flashes, bursts, beams and bolts YOUR hero makes (while scope > 0: game.js sets it round the hero's update)
    // are also queued here; net.js sends the queue to your squad, whose games draw them with replay(). Nobody else's effects are queued.
    this.scope = 0; this.netOut = []; this.clock = 0; this.replaying = false; this.replayed = 0;
  }
  net(ev) { if (this.scope > 0 && !this.replaying && this.netOut.length < 48) this.netOut.push(ev); }
  /** Queue a beam for your squad only (for something you see another way yourself, such as Redline's view-filling Overload). */
  netBeam(a, b, radius, hex) { this.net(['m', a.x, a.y, a.z, b.x, b.y, b.z, radius, hex]); }
  /** Draw a list of effects another player's game sent. Everything in it is checked and clamped: it comes from someone else's machine. */
  replay(list, head) {
    if (!Array.isArray(list)) return; this.replaying = true;
    try { for (const e of list.slice(0, 64)) {
      if (!Array.isArray(e) || e.length < 5 || e.length > 13) continue; let ok = true; for (let i = 1; i < e.length; i++) if (typeof e[i] !== 'number' || !Number.isFinite(e[i])) ok = false; if (!ok) continue;
      const p = _ra.set(e[1], e[2], e[3]); if (Math.abs(p.x) > 3000 || Math.abs(p.y) > 3000 || Math.abs(p.z) > 3000 || (head && p.distanceToSquared(head) > 220 * 220)) continue; const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      switch (e[0]) {
        case 'r': { const n = _rb.set(e[4], e[5], e[6]); if (n.lengthSq() < 1e-6) n.set(0, 1, 0); this.ring(p, n.normalize(), e[7] & 0xffffff, cl(e[8], 0.1, 60), cl(e[9], 0.05, 2)); break; }
        case 'f': this.flash(p, e[4] & 0xffffff, cl(e[5], 0.1, 8), cl(e[6], 0.02, 1)); break;
        case 'b': this.burst(p, e[4] & 0xffffff, cl(e[5] | 0, 1, 60), cl(e[6], 0, 30), cl(e[7], 0.01, 0.4), cl(e[8], 0.05, 2)); break;
        case 'l': this.flashBeam(p, _rb.set(e[4], e[5], e[6]), cl(e[7], 0.002, 2), e[8] & 0xffffff, cl(e[9], 0.02, 1.5)); break;
        case 'm': this.flashBeam(p, _rb.set(e[4], e[5], e[6]), cl(e[7], 0.002, 2), e[8] & 0xffffff, 0.16); break;
        case 'z': this.bolt(p, _rb.set(e[4], e[5], e[6]), { r: cl(e[7], 0.004, 0.2), hex: e[8] & 0xffffff, jag: cl(e[9], 0, 1), seg: cl(e[10] | 0, 2, 14), branches: cl(e[11] | 0, 0, 2), life: cl(e[12], 0.03, 1) }); break;
        default: continue;
      }
      this.replayed++;
    } } finally { this.replaying = false; }
  }
  // ---- particles ----
  sparkAt(x, y, z, vx, vy, vz, hex, size = 0.06, life = 0.5, grav = 6, drag = 1.5) { const c = rgb(hex); this.spark.add(x, y, z, vx, vy, vz, c.r, c.g, c.b, 1, size, life, grav, drag, 0); }
  puff(x, y, z, vx, vy, vz, hex, size = 0.6, life = 1.2, grow = 2.2, a = 0.55) { const c = rgb(hex); this.smoke.add(x, y, z, vx, vy, vz, c.r, c.g, c.b, a, size, life, -0.4, 1.4, grow); }
  burst(p, hex, n = 14, speed = 5, size = 0.07, life = 0.5) {
    this.net(['b', p.x, p.y, p.z, hex, n, speed, size, life]);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), sp = speed * (0.3 + Math.random() * 0.7); this.sparkAt(p.x, p.y, p.z, Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, hex, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6)); }
  }
  flash(p, hex, size = 3, life = 0.18) { if (size >= 0.8) this.net(['f', p.x, p.y, p.z, hex, size, life]); const c = rgb(hex); this.spark.add(p.x, p.y, p.z, 0, 0, 0, c.r, c.g, c.b, 0.9, size, life, 0, 0, 0); }
  trail(p, hex, size = 0.12, life = 0.25) { const c = rgb(hex); this.spark.add(p.x, p.y, p.z, 0, 0, 0, c.r, c.g, c.b, 0.8, size, life, 0, 0, 0); }
  smokeTrail(p, size = 0.4, life = 0.9) { this.puff(p.x, p.y, p.z, (Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4, 0x9a9aa8, size, life, 1.6, 0.4); }
  ring(p, normal, hex, maxR = 4, dur = 0.4) {
    this.net(['r', p.x, p.y, p.z, normal.x, normal.y, normal.z, hex, maxR, dur]);
    const r = this.rings.find((q) => !q.on) || this.rings[0]; r.on = true; r.t = 0; r.dur = dur; r.r = maxR; r.m.visible = true; r.m.position.copy(p);
    r.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal); r.m.material.color.setHex(hex); r.m.scale.setScalar(0.1);
  }
  /** A fireball at p that swells to `radius` over `life` seconds. */
  fireball(p, radius = 4, hex = 0xffa040, life = 0.42) { let m = this.balls.find((q) => !q.visible); if (!m) { m = this.balls[0]; for (const q of this.balls) if (q.userData.t / q.userData.life > m.userData.t / m.userData.life) m = q; } const u = m.userData; u.t = 0; u.life = life; u.r = radius; u.c.setHex(hex); m.position.copy(p); m.scale.setScalar(radius * 0.2); m.visible = true; this.fireballs = (this.fireballs || 0) + 1; }
  explosion(p, radius = 4, hex = 0xffa040) {
    this.fireball(p, radius * 0.75, hex);
    this.flash(p, 0xffe0a0, radius * 1.6, 0.22); this.burst(p, hex, 26, radius * 2.2, 0.12, 0.7); this.ring(p, Y, hex, radius * 1.2, 0.35);
    for (let i = 0; i < 7; i++) this.puff(p.x + (Math.random() - 0.5) * radius * 0.5, p.y + Math.random(), p.z + (Math.random() - 0.5) * radius * 0.5, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, 0x3a3440, radius * 0.5, 1.6, 2.4, 0.6);
    this.debrisAt(p, 0x777788, Math.min(14, 4 + radius * 2), radius * 1.6);
  }
  /** The bright splash where a hit lands: a white-hot flash, a coloured star of sparks (gold for critical hits). */
  hitSplash(p, crit = false, hex = 0xffffff) {
    this.flash(p, crit ? 0xfff0b0 : 0xffffff, crit ? 1.15 : 0.75, 0.09);
    for (let i = 0; i < (crit ? 10 : 6); i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), sp = (crit ? 7 : 5) * (0.5 + Math.random() * 0.5); this.sparkAt(p.x, p.y, p.z, Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, crit ? 0xffd24a : hex, 0.05, 0.22, 2, 5); }
  }
  /** A demon bursting apart: a hot flash, coloured sparks and embers, a ring, and dark smoke that rolls upwards. r ~ its size in metres. */
  demonPop(p, r = 1, hex = 0xb060ff) {
    this.flash(p, 0xffd8f4, r * 1.9, 0.16); this.burst(p, hex, Math.round(16 + r * 6), r * 3.4, 0.09, 0.6); this.burst(p, 0xffb04a, Math.round(8 + r * 4), r * 2.4, 0.06, 0.85);
    this.ring(p, Y, hex, r * 1.5, 0.3);
    for (let i = 0, n = Math.round(4 + r * 3); i < n; i++) this.puff(p.x + (Math.random() - 0.5) * r * 0.6, p.y + (Math.random() - 0.3) * r * 0.5, p.z + (Math.random() - 0.5) * r * 0.6, (Math.random() - 0.5) * 1.6 * r, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6 * r, 0x1c1026, r * 0.55, 1.1, 2.6, 0.75);
  }
  /** Chunks thrown outwards from a ring around c (never back towards `away`, usually your head, so nothing flies into your face). */
  debrisRing(c, hex, n, r, speed, floorY, away = null) {
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2 + Math.random() * 0.5, dx = Math.cos(a), dz = Math.sin(a);
      if (away) { const hx = away.x - c.x, hz = away.z - c.z, hl = Math.hypot(hx, hz); if (hl > 0.01 && (dx * hx + dz * hz) / hl > 0.3 && hl < r + 1.5) continue; }
      const d = this.debris[this.dHead]; this.dHead = (this.dHead + 1) % this.debris.length;
      d.on = true; d.life = 1.2 + Math.random() * 0.8; d.s = 0.1 + Math.random() * 0.2; d.p.set(c.x + dx * r, c.y + 0.1, c.z + dz * r); d.fy = floorY;
      const sp = speed * (0.6 + Math.random() * 0.4); d.v.set(dx * sp, speed * (0.5 + Math.random() * 0.5), dz * sp); d.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); d.w.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      this.debrisMesh.setColorAt(this.debris.indexOf(d), rgb(hex).clone().multiplyScalar(0.6 + Math.random() * 0.6));
    }
    this.debrisMesh.instanceColor && (this.debrisMesh.instanceColor.needsUpdate = true);
  }
  debrisAt(p, hex, n = 8, speed = 6, floorY = 0) {
    for (let i = 0; i < n; i++) {
      const d = this.debris[this.dHead]; this.dHead = (this.dHead + 1) % this.debris.length;
      d.on = true; d.life = 1.4 + Math.random(); d.s = 0.12 + Math.random() * 0.25; d.p.copy(p); d.fy = floorY;
      d.v.set((Math.random() - 0.5) * speed, Math.random() * speed * 0.9 + 2, (Math.random() - 0.5) * speed); d.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); d.w.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      this.debrisMesh.setColorAt(this.debris.indexOf(d), rgb(hex).clone().multiplyScalar(0.6 + Math.random() * 0.6));
    }
    this.debrisMesh.instanceColor.needsUpdate = true;
  }
  // ---- beams ----
  beam() { const b = this.beams.find((q) => !q.busy); if (!b) return this.beams[0]; b.busy = true; b.life = 0; b.fade = 0; return b; }
  /** A beam that fades out on its own (laser shots, lightning flashes). */
  flashBeam(a, b, radius, hex, life = 0.12) { this.net(['l', a.x, a.y, a.z, b.x, b.y, b.z, radius, hex, life]); const m = this.beam(), sc = this.scope; this.scope = 0; m.set(a, b, radius, hex, 1); this.scope = sc; m.life = life; m.fade = life; return m; }
  /**
   * A lightning bolt from a to b (or along a list of points when b is null) that fades out after o.life seconds.
   * o: { r: core radius, hex, jag: sideways jitter (fraction of length), seg: segments, branches: 0-2, life, alpha }.
   */
  bolt(a, b, o = {}, tag = null) {
    if (b) this.net(['z', a.x, a.y, a.z, b.x, b.y, b.z, o.r ?? 0.02, o.hex ?? 0xa8dcff, o.jag ?? 0.12, o.seg ?? 8, o.branches ?? 0, o.life ?? 0.2]);
    let h = this.bolts.find((q) => !q.busy);
    if (!h) { for (const q of this.bolts) if (q.timed && (!h || q.life < h.life)) h = q; } // all busy: reuse the one closest to fading out
    if (!h) return NO_BOLT; h.start(o, tag); if (b) h.set(a, b); else h.path(a); return h;
  }
  /** A bolt that stays while you keep moving it every frame: pass back what this returned last frame, and the same tag object. */
  keepBolt(h, tag, a, b, o = {}) {
    if (!h || !h.busy || h.tag !== tag) h = this.bolt(a, b, { ...o, life: 0 }, tag);
    else { if (b) h.set(a, b); else h.path(a); if (o.hex !== undefined) h.o.hex = o.hex; if (o.alpha !== undefined) h.o.alpha = o.alpha; if (o.r !== undefined) h.o.r = o.r; }
    return h;
  }
  /** Let go of a bolt from keepBolt (only if it is still yours). */
  dropBolt(h, tag) { if (h && h.busy && h.tag === tag) h.release(); return null; }
  // ---- numbers ----
  number(p, text, hex = 0xffffff, scale = 0.35) {
    const key = text + hex; let tex = this.numCache.get(key);
    if (!tex) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
      g.font = '800 72px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.strokeText(text, 128, 50);
      g.fillStyle = '#' + hex.toString(16).padStart(6, '0'); g.fillText(text, 128, 50); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; if (this.numCache.size > 140) { for (const old of this.numCache.values()) old.dispose(); this.numCache.clear(); } this.numCache.set(key, tex); // (0.23: the old pictures are released too; before, emptying the list left them in graphics memory for good)
    }
    const n = this.nums.find((q) => !q.on) || this.nums[0]; n.on = true; n.t = 0; n.s.visible = true; n.s.material.map = tex; n.s.material.opacity = 1; n.s.material.needsUpdate = true; n.s.position.copy(p); n.base = scale; n.v.set((Math.random() - 0.5) * 0.5, 1.3, (Math.random() - 0.5) * 0.5);
  }
  update(dt, headPos, viewportH) {
    this.spark.mat.uniforms.uScale.value = this.smoke.mat.uniforms.uScale.value = Math.max(200, viewportH * 0.5);
    this.clock += dt; this.spark.update(dt); this.smoke.update(dt);
    for (const m of this.balls) { if (!m.visible) continue; const u = m.userData; u.t += dt; const k = u.t / u.life; if (k >= 1) { m.visible = false; continue; } const e = 1 - (1 - k) * (1 - k); m.scale.setScalar(u.r * (0.2 + 0.8 * e)); m.material.color.copy(u.c).lerp(_c.setRGB(1, 0.95, 0.8), Math.max(0, 0.7 - k * 1.6)).multiplyScalar(1 - 0.5 * k); m.material.opacity = Math.pow(1 - k, 1.4); }
    for (const b of this.beams) if (b.busy && b.fade > 0) { b.life -= dt; if (b.life <= 0) b.release(); else b.mesh.material.opacity = b.life / b.fade; }
    for (const b of this.bolts) if (b.busy) b.update(dt);
    for (const r of this.rings) if (r.on) { r.t += dt; const f = r.t / r.dur; if (f >= 1) { r.on = false; r.m.visible = false; continue; } r.m.scale.setScalar(Math.max(0.1, r.r * (1 - (1 - f) * (1 - f)))); r.m.material.opacity = 1 - f; }
    const o = this._o; let any = false;
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i]; if (!d.on) continue; any = true;
      d.life -= dt; d.v.y -= 16 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < (d.fy || 0) + d.s * 0.5) { d.p.y = (d.fy || 0) + d.s * 0.5; d.v.y *= -0.35; d.v.x *= 0.7; d.v.z *= 0.7; d.w.multiplyScalar(0.7); }
      d.r.addScaledVector(d.w, dt);
      if (d.life <= 0) { d.on = false; o.scale.setScalar(0); } else { o.scale.setScalar(d.s * Math.min(1, d.life * 2)); }
      o.position.copy(d.p); o.rotation.set(d.r.x, d.r.y, d.r.z); o.updateMatrix(); this.debrisMesh.setMatrixAt(i, o.matrix);
    }
    if (any) this.debrisMesh.instanceMatrix.needsUpdate = true;
    for (const n of this.nums) if (n.on) {
      n.t += dt; if (n.t > 0.9) { n.on = false; n.s.visible = false; continue; }
      n.s.position.addScaledVector(n.v, dt); n.v.multiplyScalar(1 - 1.5 * dt); const dist = n.s.position.distanceTo(headPos); const pop = 1 + Math.max(0, 0.14 - n.t) * 4.5; const s = n.base * clamp(dist * 0.22, 0.6, 5) * pop; // (numbers pop in big, then settle)
      n.s.scale.set(s * 2.6, s, 1); n.s.material.opacity = Math.min(1, (0.9 - n.t) * 3);
    }
  }
}
