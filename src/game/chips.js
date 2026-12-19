// Chips: the currency, as physical coins. Defeated demons and cracked chip crystals burst into a spray of spinning chips that bounce on
// the ground for a moment, then fly to you and land with a bright tink and a tiny buzz. The chips are already counted when they burst
// (so nothing is ever lost if you fly away or look elsewhere); the HUD counter just ticks up as each one reaches you.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAX = 160;
const _t = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();

/** A chip: a thick gold disc with a raised rim and a glowing violet gem set in each face. */
function chipGeometry() {
  const paint = (g, hex, glow = 0) => { if (g.attributes.uv) g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3), col = new THREE.Color(hex); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1)); return g; };
  const disc = paint(new THREE.CylinderGeometry(0.06, 0.06, 0.018, 18), 0xf2b632);
  const rim = paint(new THREE.TorusGeometry(0.058, 0.0085, 5, 18), 0xffd766); rim.rotateX(Math.PI / 2);
  const gemA = paint(new THREE.CylinderGeometry(0.024, 0.03, 0.006, 6), 0xb46bff, 1); gemA.translate(0, 0.011, 0);
  const gemB = paint(new THREE.CylinderGeometry(0.03, 0.024, 0.006, 6), 0xb46bff, 1); gemB.translate(0, -0.011, 0);
  return mergeGeometries([disc, rim, gemA, gemB]);
}

export class Chips {
  constructor(g) {
    this.g = g; this.list = []; this.pending = 0; this.tinkT = 0; this.collected = 0;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x6a4600 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * 1.6;');
    };
    mat.customProgramCacheKey = () => 'sv-chip-v1';
    this.mesh = new THREE.InstancedMesh(chipGeometry(), mat, MAX); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.name = 'chips';
    g.scene.add(this.mesh); this._m = new THREE.Matrix4();
  }
  /** Burst `value` chips out of `pos` (already added to the balance by whoever calls this). o: { max: coins at most, spread, up } */
  burst(pos, value, o = {}) {
    value = Math.round(value); if (value <= 0) return;
    const n = Math.max(2, Math.min(o.max || 14, Math.round(Math.sqrt(value) * 1.6))); let left = value;
    for (let i = 0; i < n; i++) { const v = i === n - 1 ? left : Math.floor(value / n); left -= v; if (v > 0) this.add(pos, v, o); }
    this.g.sfx.play('chips', pos, 0.5);
  }
  add(pos, value, o) {
    if (this.list.length >= MAX) return; // (never happens in practice: they are counted already, this one just is not drawn)
    const a = Math.random() * 6.283, sp = (1.4 + Math.random() * 2.6) * (o.spread || 1), col = this.g.collision;
    let floor = col.groundHeight(pos.x, pos.z, pos.y + 0.3, 0); if (floor < -1e8) floor = pos.y - 4;
    this.list.push({ p: pos.clone(), v: new THREE.Vector3(Math.cos(a) * sp, (o.up || 3.6) + Math.random() * 2.6, Math.sin(a) * sp), r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0),
      w: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 6, 0), t: 0, wait: 0.5 + Math.random() * 0.35, floor, value, s: 0.85 + Math.random() * 0.3 });
    this.pending += value;
  }
  /** The balance the HUD should show right now (chips still in the air have not "landed" yet). */
  shown(balance) { return Math.max(0, balance - this.pending); }
  clear() { this.list.length = 0; this.pending = 0; this.mesh.count = 0; }
  update(dt) {
    const g = this.g, L = this.list; this.tinkT -= dt; if (!L.length) { if (this.mesh.count) this.mesh.count = 0; return; }
    _t.copy(g.rig.head); _t.y -= 0.34; // they fly into your chest
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i]; c.t += dt; c.r.x += c.w.x * dt; c.r.y += c.w.y * dt;
      if (c.t < c.wait) { // the burst: fly out, fall, bounce
        c.v.y -= 15 * dt; c.p.addScaledVector(c.v, dt);
        if (c.p.y < c.floor + 0.06) { c.p.y = c.floor + 0.06; if (c.v.y < 0) c.v.y = -c.v.y * 0.42; c.v.x *= 0.72; c.v.z *= 0.72; }
        continue;
      }
      _d.copy(_t).sub(c.p); const d = _d.length(), speed = 5 + (c.t - c.wait) * 34;
      if (d < 0.26 || c.t > 4.5) { this.collect(c); L.splice(i, 1); continue; }
      c.v.lerp(_d.multiplyScalar(speed / d), 1 - Math.exp(-10 * dt)); c.p.addScaledVector(c.v, dt);
    }
    const m = this.mesh; m.count = L.length;
    for (let i = 0; i < L.length; i++) { const c = L[i]; _e.set(c.r.x, c.r.y, 0); _q.setFromEuler(_e); const near = Math.min(1, c.t * 6); this._m.compose(c.p, _q, _s.setScalar(c.s * near)); m.setMatrixAt(i, this._m); }
    m.instanceMatrix.needsUpdate = true;
  }
  collect(c) {
    const g = this.g; this.pending = Math.max(0, this.pending - c.value); this.collected += c.value;
    if (this.tinkT <= 0) { this.tinkT = 0.05; g.sfx.play('chip', null, 0.32, 0.9 + Math.random() * 0.4); g.input.pulse(Math.random() < 0.5 ? 0 : 1, 0.12, 12); }
    g.fx.sparkAt(_t.x, _t.y, _t.z, (Math.random() - 0.5) * 1.5, 1 + Math.random(), (Math.random() - 0.5) * 1.5, 0xffd24a, 0.045, 0.3, 2, 2);
  }
}
