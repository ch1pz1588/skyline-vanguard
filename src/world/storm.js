// A thunderstorm: the special event that brings the mythic Tempest Forge spirit. It rolls in during Free Roam once you have collected
// three spirits (or on demand for testing): the sky darkens, rain streaks past you, lightning strikes across the city, and the spirit
// crackles above the highest spire until the storm passes (four minutes). Miss it and it comes back with the next storm.
import * as THREE from 'three';
import { Save } from '../core/save.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dark = new THREE.Color(0x1b1e2a);

export class Storm {
  constructor(g, sp) {
    this.g = g; this.sp = sp; this.on = false; this.k = 0; this.t = 0; this.dur = 240; this.wait = 40 + Math.random() * 50; this.boltT = 1.5; this.flashK = 0; this.orb = null;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(650, 24, 12), new THREE.MeshBasicMaterial({ color: 0x272b37, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.dome.renderOrder = -5; this.dome.frustumCulled = false; this.dome.visible = false; g.scene.add(this.dome); this.fogBase = null;
  }
  eligible() { return Save.collected().length >= 3 && !Save.data.found.tempestforge && !Save.data.spirits.tempestforge; }
  start() {
    const g = this.g; if (this.on) return; this.on = true; this.t = 0; this.boltT = 1;
    if (!Save.data.found.tempestforge && !Save.data.spirits.tempestforge && !this.sp.orbOf('tempestforge')) this.orb = this.sp.makeOrb('tempestforge', 'world', this.sp.placeFor('tempestforge'), { pillar: true });
    g.hud && g.hud.toast('A THUNDERSTORM ROLLS IN... A MYTHIC SPIRIT CRACKLES ABOVE THE HIGHEST SPIRE', 0xff3d7a, 7); g.sfx.play('thunder', null, 0.9);
  }
  end() {
    this.on = false; if (this.orb && this.orb.state === 'world') this.sp.removeOrb(this.orb); // gone with the clouds (unless you caught it)
    this.orb = null; this.wait = 150 + Math.random() * 150;
  }
  update(dt) {
    const g = this.g, roam = g.mode === 'world';
    if (!this.on && roam && this.eligible()) { this.wait -= dt; if (this.wait <= 0) this.start(); }
    if (this.on && (g.mode !== 'world' || this.t > this.dur)) this.end();
    this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * 0.6); this.flashK = Math.max(0, this.flashK - dt * 5);
    const fog = g.scene.fog; if (fog && !this.fogBase) this.fogBase = fog.color.clone();
    this.dome.visible = this.k > 0.01; if (this.dome.visible) { this.dome.position.copy(g.rig.head); this.dome.material.opacity = 0.86 * this.k * (1 - this.flashK * 0.75); } // heavy cloud, lit up by lightning
    // (the fog, sky and lights darken in World.applySky, which reads this.k)
    if (!this.on) return; this.t += dt; const h = g.rig.head;
    for (let i = 0; i < 14; i++) g.fx.sparkAt(h.x + (Math.random() - 0.5) * 14, h.y + 3 + Math.random() * 5, h.z + (Math.random() - 0.5) * 14, 0.8, -18, 0, 0xa9bde0, 0.035, 0.45, 0, 0); // rain
    this.boltT -= dt;
    if (this.boltT <= 0) {
      this.boltT = 2.5 + Math.random() * 4; const spire = this.orb && Math.random() < 0.35;
      if (spire) _a.copy(this.orb.home).add(_b.set(0, -1.6, 0)); else { const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 220; _a.set(h.x + Math.cos(a) * r, 0, h.z + Math.sin(a) * r); _a.y = g.collision.groundHeight(_a.x, _a.z, 400); }
      this.bolt(_a); this.flashK = 1; const d = _a.distanceTo(h); setTimeout(() => g.sfx && g.sfx.play('thunder', null, Math.max(0.25, 1 - d / 400)), Math.min(2500, d / 340 * 1000));
    }
  }
  /** A jagged bolt from the clouds down to `p`. */
  bolt(p) {
    const g = this.g; let a = new THREE.Vector3(p.x + (Math.random() - 0.5) * 30, p.y + 140, p.z + (Math.random() - 0.5) * 30);
    for (let i = 1; i <= 9; i++) { const f = i / 9, b = new THREE.Vector3().lerpVectors(a, p, 1 / (10 - i)); if (i < 9) { b.x += (Math.random() - 0.5) * 14 * (1 - f); b.z += (Math.random() - 0.5) * 14 * (1 - f); } g.fx.flashBeam(a, b, 0.35, 0xd8ecff, 0.22); a = b; }
    g.fx.flash(p, 0xd8ecff, 6, 0.25);
  }
}
