// The "rig" is the player's room: moving it moves you through the world. The headset and controller poses are
// room-local; this class converts them to world space every frame and tracks hand velocities (for punching and throwing).
import * as THREE from 'three';
import { damp } from '../core/util.js';
import { Settings } from '../core/settings.js';

const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, -1);
const XAX = new THREE.Vector3(1, 0, 0), _tq = new THREE.Quaternion();
const _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _yq = new THREE.Quaternion(), _ax = new THREE.Vector3(), _hl = new THREE.Vector3();

export class HandW {
  constructor() {
    this.pos = new THREE.Vector3();    // grip/palm position
    this.rpos = new THREE.Vector3();   // ray origin
    this.quat = new THREE.Quaternion(); // grip orientation
    this.dir = new THREE.Vector3(0, 0, -1); // pointing direction (target ray forward)
    this.up = new THREE.Vector3(0, 1, 0);
    this.vel = new THREE.Vector3();    // world velocity, smoothed
    this.rel = new THREE.Vector3();    // velocity relative to the body (what a punch feels like)
    this.prev = new THREE.Vector3(); this.has = false; this.present = false;
  }
}

const VIG_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const VIG_FRAG = `varying vec2 vUv; uniform float uComfort; uniform float uDamage;
void main(){
  float r = length(vUv - 0.5) * 2.0;
  float inner = mix(1.25, 0.42, uComfort);
  float a = smoothstep(inner, inner + 0.38, r) * clamp(uComfort * 1.4, 0.0, 0.92);
  float d = smoothstep(0.35, 1.05, r) * uDamage;
  vec3 col = mix(vec3(0.0), vec3(0.85, 0.02, 0.04), clamp(d / max(a + d, 0.001), 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(a + d, 0.0, 0.95));
}`;

export class Rig {
  constructor(scene, camera) {
    this.camera = camera; this.group = new THREE.Group(); this.group.name = 'rig'; this.group.add(camera); scene.add(this.group);
    this.yaw = 0;
    this.head = new THREE.Vector3(0, 1.6, 0);       // world head position
    this.headQ = new THREE.Quaternion();
    this.headDir = new THREE.Vector3(0, 0, -1); this.headRight = new THREE.Vector3(1, 0, 0); this.headUp = new THREE.Vector3(0, 1, 0);
    this.hands = [new HandW(), new HandW()];
    this.halfIpd = 0.032;
    // 0.27.3: how big the player is. Everything tracked (head height, how far the hands are from the body, the distance between the eyes) is
    // multiplied by it about the spot on the floor the play space stands on, so at 3 you are a giant: three times as tall, with three times the reach,
    // looking down on a city that seems a third of its size. Gamma Breaker is 3 (4 in Gamma Overload); everyone else is 1. Set by game.js sizeTick
    this.size = 1;
    this.reach = 1; // arm reach multiplier (missions use a longer reach so hands meet the ground and walls)
    // head-locked vignette (comfort + damage flash)
    this.vig = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.ShaderMaterial({
      vertexShader: VIG_VERT, fragmentShader: VIG_FRAG, uniforms: { uComfort: { value: 0 }, uDamage: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
    }));
    this.vig.position.set(this.halfIpd, 0, -0.32); this.vig.renderOrder = 9999; this.vig.frustumCulled = false; camera.add(this.vig);
  }
  get pos() { return this.group.position; }
  place(x, y, z, yaw = this.yaw) { this.group.position.set(x, y, z); this.yaw = yaw; this.group.rotation.set(0, yaw, 0); this.group.updateMatrixWorld(true); this.resetTracking(); }
  moveBy(dx, dy, dz) { this.group.position.x += dx; this.group.position.y += dy; this.group.position.z += dz; }
  resetTracking() { for (const h of this.hands) h.has = false; }
  /** Rotate the whole room about a vertical axis through a world point (so the player's head stays put when turning). */
  rotateAround(px, pz, dyaw) {
    const p = this.group.position; const dx = p.x - px, dz = p.z - pz; const c = Math.cos(dyaw), s = Math.sin(dyaw);
    // Three's rotation about +Y by angle a maps (x,z) -> (x cos a + z sin a, -x sin a + z cos a)
    p.x = px + dx * c + dz * s; p.z = pz - dx * s + dz * c; this.yaw += dyaw; this.group.rotation.y = this.yaw;
  }
  toWorld(local, out) { return out.copy(local).multiplyScalar(this.size).applyAxisAngle(UP, this.yaw).add(this.group.position); }

  /**
   * Convert this frame's input to world space. Hand velocity is measured against where the hand ended LAST frame (after the body moved),
   * so `rel` is purely the player's own arm motion (punches, throws) and `vel` adds the body velocity on top.
   */
  update(input, dt, bodyVel, cameras) {
    if (cameras && cameras.length === 2) { const d = cameras[0].position.distanceTo(cameras[1].position) / 2; if (d > 0.02 && d < 0.05) this.halfIpd = d; }
    this.vig.position.x = this.halfIpd;
    this.pose(input);
    for (let i = 0; i < 2; i++) {
      const h = input.hands[i], w = this.hands[i];
      if (!h.present) { w.has = false; w.rel.set(0, 0, 0); w.vel.set(0, 0, 0); continue; }
      if (w.has && dt > 1e-4) {
        _a.copy(w.pos).sub(w.prev).multiplyScalar(1 / dt);
        w.rel.lerp(_a, 1 - Math.exp(-28 * dt));
      } else w.rel.set(0, 0, 0);
      w.vel.copy(w.rel); if (bodyVel) w.vel.add(bodyVel);
    }
  }
  /** Recompute world poses from the (possibly moved) rig and remember them for next frame's velocity maths. Call after physics. */
  finishMove(input) { this.pose(input); for (const w of this.hands) { w.prev.copy(w.pos); w.has = w.present; } }
  pose(input) {
    this.group.rotation.y = this.yaw; this.group.scale.setScalar(this.size); this.group.updateMatrixWorld(true);
    _yq.setFromAxisAngle(UP, this.yaw);
    this.toWorld(input.head.p, this.head); this.headQ.copy(_yq).multiply(input.head.q);
    this.headDir.copy(FWD).applyQuaternion(this.headQ); this.headRight.set(1, 0, 0).applyQuaternion(this.headQ); this.headUp.copy(UP).applyQuaternion(this.headQ);
    for (let i = 0; i < 2; i++) {
      const h = input.hands[i], w = this.hands[i]; w.present = h.present; if (!h.present) continue;
      if (this.reach !== 1) { // scale the arm about a point just below the head (roughly between the shoulders)
        const k = this.reach; _ax.set(input.head.p.x, input.head.p.y - 0.22, input.head.p.z);
        this.toWorld(_hl.copy(h.p).sub(_ax).multiplyScalar(k).add(_ax), w.pos); this.toWorld(_hl.copy(h.rp).sub(_ax).multiplyScalar(k).add(_ax), w.rpos);
      } else { this.toWorld(h.p, w.pos); this.toWorld(h.rp, w.rpos); }
      w.quat.copy(_yq).multiply(h.q);
      _q.copy(_yq).multiply(h.rq); const tilt = Settings.get('aimTilt') || 0; if (tilt) _q.multiply(_tq.setFromAxisAngle(XAX, tilt * Math.PI / 180)); // the Aim height setting
      w.dir.copy(FWD).applyQuaternion(_q); w.up.copy(UP).applyQuaternion(_q);
    }
  }
  setVignette(comfort, damage) { this.vig.material.uniforms.uComfort.value = comfort; this.vig.material.uniforms.uDamage.value = damage; this.vig.visible = comfort > 0.004 || damage > 0.004; } // (not drawn at all when clear: a see-through sheet over each eye still costs)
}
