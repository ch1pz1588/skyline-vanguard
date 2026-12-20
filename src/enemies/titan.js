// BOSS: the Foundry Titan. Three phases. Phase 1: shoulder volleys + ground-pound shockwaves (jump or fly over them).
// Phase 2 (<66% hp): shields up until its 4 escort drones are destroyed, plus a sweeping eye laser. Phase 3 (<33%): enraged, core exposed (x3 damage), homing missile barrages.
import * as THREE from 'three';
import { Enemy } from './enemy.js';
import { T } from '../config/tuning.js';
import { LANDMARKS } from '../world/citygen.js';
import { rand, clamp } from '../core/util.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3();
const CENTER_Y = 8;

export class Titan extends Enemy {
  build() {
    this.heavy = true; this.radius = 6; this.barW = 9; this.barY = 13; this.phase = 1; this.cx = LANDMARKS.foundry.x; this.cz = LANDMARKS.foundry.z; this.pos.y = CENTER_Y;
    this.body.position.y = -CENTER_Y; this.attack = null; this.cd = { stomp: 4, volley: 2.5, laser: 6, missile: 5 }; this.minions = []; this.unaware = false; this.aware = true;
    this.sph = [{ x: 0, y: 0, z: 0, r: 5.4, m: 0.8 }, { x: 0, y: 0, z: 0, r: 2.8, m: 0.7 }, { x: 0, y: 0, z: 0, r: 2.8, m: 0.7 }, { x: 0, y: 0, z: 0, r: 1.8, m: 1.5 }, { x: 0, y: 0, z: 0, r: 1.3, m: 0.4 }]; this.nSph = 5;
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(10.5, 20, 14), new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.shield.visible = false; this.shield.position.y = 2; this.group.add(this.shield);
    this.core = new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff8a2a, fog: false })); this.core.position.set(0, 3.6, -2.9); this.core.visible = false; this.group.add(this.core);
    this.laserBeam = null; this.laserT = 0; this.laserAng = 0; this.tele = 0; this.walk = 0; this.stompY = 0;
  }
  updateSpheres() {
    const y = this.pos.y, s = this.sph, c = Math.cos(this.yaw), sn = Math.sin(this.yaw); // body-local offsets rotated by yaw
    const put = (i, lx, ly, lz) => { s[i].x = this.pos.x + lx * c + lz * sn; s[i].y = y + ly; s[i].z = this.pos.z - lx * sn + lz * c; };
    put(0, 0, 3.5, 0); put(1, -2.2, -4.6, 0); put(2, 2.2, -4.6, 0); put(3, 0, 7, -0.2); put(4, 0, 3.6, -2.6);
    s[4].m = this.phase >= 3 ? 3 : 0.4;
  }
  netExtra() { const a = this.attack; return a && a.kind === 'laser' && a.t >= 1.2 && this.laserA ? [this.laserA.x, this.laserA.y, this.laserA.z, this.laserB.x, this.laserB.y, this.laserB.z].map((n) => Math.round(n * 10) / 10) : 0; }
  /** Guests draw the host's laser and take damage from it locally. */
  applyExtra(ex) {
    if (!ex) { if (this.laserBeam) { this.laserBeam.release(); this.laserBeam = null; } return; }
    const g = this.g, a = _v.set(ex[0], ex[1], ex[2]), b = _w.set(ex[3], ex[4], ex[5]); if (!this.laserBeam) this.laserBeam = g.fx.beam(); this.laserBeam.set(a, b, 0.28, 0xff3b2e, 0.9); g.fx.sparkAt(b.x, b.y, b.z, rand(-4, 4), rand(1, 7), rand(-4, 4), 0xffa050, 0.15, 0.5); this.laserHurt(a, b, this.dmgMul, 0.1);
  }
  netFlags() { return (this.phase & 3) | (this.invulnerable ? 4 : 0) | (this.tele > 0 ? 8 : 0); }
  applyFlags(f) { this.phase = f & 3 || 1; this.invulnerable = !!(f & 4); this.tele = f & 8 ? 0.5 : 0; }
  hurt(dmg, src, mult = 1, o = {}) { const t = super.hurt(dmg, src, mult, o); if (t > 0 && this.mgr.auth) this.g.player.addUlt(0.5); return t; }
  enterPhase(n) {
    this.phase = n; const g = this.g; g.sfx.play('roar', this.pos, 1.4); g.fx.ring(_v.set(this.pos.x, 0.3, this.pos.z), new THREE.Vector3(0, 1, 0), 0xff7a2f, 26, 0.8);
    if (n === 2) { this.invulnerable = true; this.minions.length = 0; for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; const e = this.mgr.spawn('drone', _v.set(this.pos.x + Math.cos(a) * 14, 12 + rand(0, 6), this.pos.z + Math.sin(a) * 14), this.level); if (e) this.minions.push(e); } g.hud && g.hud.toast('PHASE 2 - destroy the escort drones to drop its shield', 0x7fd8ff, 1.2); this.shieldT = 28; }
    if (n === 3) { this.invulnerable = false; this.core.visible = true; g.hud && g.hud.toast('PHASE 3 - core exposed! Hit the glowing core', 0xff9a4a, 1.2); }
  }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg, g = this.g, dm = this.dmgMul; const hpf = this.hp / this.maxHp;
    if (this.phase === 1 && hpf < 0.66) this.enterPhase(2); else if (this.phase === 2 && hpf < 0.33 && !this.invulnerable) this.enterPhase(3);
    if (this.phase === 2 && this.invulnerable) { this.shieldT -= dt; this.minions = this.minions.filter((m) => m.alive); if (!this.minions.length || this.shieldT <= 0) { this.invulnerable = false; g.sfx.play('confirm', this.pos, 1); g.hud && g.hud.toast('SHIELD DOWN - hit it!', 0xffd24a, 1); } }
    if (this.phase === 2 && !this.invulnerable && hpf < 0.33) this.enterPhase(3);
    if (!tg) return;
    _v.set(tg.pos.x - this.pos.x, 0, tg.pos.z - this.pos.z); const d = _v.length() || 1; _v.multiplyScalar(1 / d);
    if (!this.attack || this.attack.kind !== 'laser') this.faceYaw(_v.x, _v.z, this.phase === 3 ? 1.6 : 1.0, dt);
    // walk towards the player, stay inside the plaza
    const speed = this.phase === 3 ? 4.6 : 3.2; if (!this.attack && d > 15) { this.pos.x += _v.x * speed * dt; this.pos.z += _v.z * speed * dt; this.walk += dt * speed; }
    this.pos.x = clamp(this.pos.x, this.cx - 23, this.cx + 23); this.pos.z = clamp(this.pos.z, this.cz - 23, this.cz + 23);
    for (const k in this.cd) this.cd[k] -= dt;
    if (!this.attack) {
      if ((this.cd.rain = this.cd.rain ?? 6) <= 0 && !tg.hidden) { this.cd.rain = this.phase === 3 ? 7 : 10; this.rains = (this.rains || 0) + 1; g.sfx.play('roar', this.pos, 0.9, 1.2); // 0.27.4, Slag Rain: a warned blast under every player and four around
        const spots = this.mgr.targets.filter((t) => !t.dead).map((t) => [t.pos.x, t.pos.y, t.pos.z]); for (let k = 0; k < 4; k++) { const an = Math.random() * 6.283, q = 4 + Math.random() * 7; spots.push([tg.pos.x + Math.cos(an) * q, tg.pos.y, tg.pos.z + Math.sin(an) * q]); }
        spots.forEach((s2, k) => { const gy = g.collision.groundHeight(s2[0], s2[2], s2[1] + 0.5, 0); this.mgr.blastLater(s2[0], gy > -1e8 ? gy : s2[1] - 1.4, s2[2], 4.5, 26 * dm, 1.3 + k * 0.2, 1.5, 0xff7a2a); }); }
      else if (this.cd.stomp <= 0 && d < 24) { this.attack = { kind: 'stomp', t: 1.1 }; this.cd.stomp = this.phase === 3 ? 5 : 7; g.sfx.play('roar', this.pos, 1); }
      else if (this.cd.volley <= 0 && !tg.hidden) { this.attack = { kind: 'volley', t: 0, n: 5 }; this.cd.volley = this.phase === 1 ? 5 : 4; }
      else if (this.phase >= 2 && this.cd.laser <= 0 && d < 70) { this.attack = { kind: 'laser', t: 0, ang: 0 }; this.cd.laser = 12; g.sfx.play('charge', this.pos, 0.9); }
      else if (this.phase >= 3 && this.cd.missile <= 0) { this.attack = { kind: 'missile', t: 0, n: 6 }; this.cd.missile = 7; g.sfx.play('missile', this.pos, 1); }
    }
    const a = this.attack; this.tele = 0;
    if (a) {
      if (a.kind === 'stomp') { this.tele = a.t; a.t -= dt; this.stompY = Math.sin(a.t * 5) * 0.4; if (a.t <= 0) { this.mgr.shockwave(this.pos.x, 0.2, this.pos.z, 19, C.damage * 0 + 30 * dm); this.attack = null; this.stompY = 0; g.player.shake = 0.8; } }
      else if (a.kind === 'volley') { a.t -= dt; if (a.t <= 0 && a.n > 0) { a.t = 0.16; a.n--; for (const side of [-1, 1]) { const o = this.shoulder(side); const dir = _w.copy(tg.pos).addScaledVector(tg.vel, 0.4).sub(o).normalize(); dir.x += rand(-0.05, 0.05); dir.y += rand(-0.03, 0.03); dir.normalize(); this.mgr.enemyShot({ kind: 'ebolt', pos: o, vel: dir.clone().multiplyScalar(32), dmg: 13 * dm, life: 4, hex: 0xff7a2f }); } g.sfx.play('shot', this.pos, 0.8, 0.7); } if (a.n <= 0 && a.t <= 0.05) this.attack = null; }
      else if (a.kind === 'laser') {
        a.t += dt; this.tele = a.t < 1.2 ? 1 : 0; const head = this.headPos(_o);
        if (a.t < 1.2) { this.faceYaw(_v.x, _v.z, 3, dt); a.ang = Math.atan2(-_v.x, -_v.z) + 0.9; this.laserBase = a.ang; }
        else if (a.t < 3.6) {
          const k = (a.t - 1.2) / 2.4; const ang = this.laserBase - 1.8 * k; const dx = -Math.sin(ang), dz = -Math.cos(ang); const tgt = _w.set(head.x + dx * 60, 0.6, head.z + dz * 60); const wh = g.collision.raycast(head.x, head.y, head.z, tgt.x - head.x, tgt.y - head.y, tgt.z - head.z, 1e9);
          const dirv = _w.clone().sub(head).normalize(); const hit = g.collision.raycast(head.x, head.y, head.z, dirv.x, dirv.y, dirv.z, 90); const end = hit ? _w.set(hit.x, hit.y, hit.z).clone() : head.clone().addScaledVector(dirv, 90);
          if (!this.laserBeam) this.laserBeam = g.fx.beam(); this.laserBeam.set(head, end, 0.28, 0xff3b2e, 0.9); this.laserA = this.laserA || new THREE.Vector3(); this.laserB = this.laserB || new THREE.Vector3(); this.laserA.copy(head); this.laserB.copy(end); g.fx.sparkAt(end.x, end.y, end.z, rand(-4, 4), rand(1, 7), rand(-4, 4), 0xffa050, 0.15, 0.5); g.sfx.ok && g.sfx.loop('hum', 0.35, 0.7);
          this.laserHurt(head, end, dm, dt);
        } else { if (this.laserBeam) { this.laserBeam.release(); this.laserBeam = null; } this.attack = null; g.sfx.ok && g.sfx.loop('hum', 0); }
      }
      else if (a.kind === 'missile') { a.t -= dt; if (a.t <= 0 && a.n > 0) { a.t = 0.2; a.n--; const o = this.shoulder(a.n % 2 ? 1 : -1); o.y += 3; this.mgr.enemyShot({ kind: 'emissile', pos: o, vel: new THREE.Vector3(rand(-6, 6), 18, rand(-6, 6)).add(_w.set(0, 0, 0)), dmg: 22 * dm, aoe: 3.4, life: 6, hex: 0xff6a3a, home: 'player', homeTurn: 1.5 }); } if (a.n <= 0) this.attack = null; }
    }
  }
  laserHurt(a, b, dm, dt) {
    const g = this.g, P = g.player; this.laserTick = (this.laserTick || 0) - dt; if (this.laserTick > 0 || P.dead) return; this.laserTick = 0.1;
    _v.copy(b).sub(a); const len = _v.length(); _v.multiplyScalar(1 / len); for (const pt of [g.rig.head, P.c]) { _w.copy(pt).sub(a); const proj = _w.dot(_v); if (proj < 0 || proj > len) continue; if (_w.addScaledVector(_v, -proj).length() < 0.9) { P.damage(9 * dm, a); break; } }
  }
  shoulder(side) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); const lx = side * 5.6, lz = -3.2; return new THREE.Vector3(this.pos.x + lx * c + lz * s, this.pos.y + 0.6, this.pos.z - lx * s + lz * c); }
  headPos(out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(this.pos.x - 1.6 * s * 1, this.pos.y + 7, this.pos.z - 1.6 * c); }
  stunFor() {} // too big to web
  sync(dt) {
    super.sync(dt); this.shield.visible = this.invulnerable; if (this.invulnerable) this.shield.material.opacity = 0.16 + Math.sin(this.t * 6) * 0.05;
    this.core.visible = this.phase >= 3; this.core.scale.setScalar(1 + Math.sin(this.t * 7) * 0.08); this.group.position.y = this.pos.y + (this.stompY || 0); this.body.rotation.z = Math.sin(this.walk * 1.4) * 0.015;
    this.mat.emissive.r = Math.max(this.mat.emissive.r, this.tele > 0 ? 0.25 + Math.sin(this.t * 20) * 0.1 : 0);
  }
  interp(dt) { super.interp(dt); this.pos.y = CENTER_Y; }
  die(o) {
    if (!this.alive) return; if (this.laserBeam) { this.laserBeam.release(); this.laserBeam = null; } this.g.sfx.ok && this.g.sfx.loop('hum', 0); const g = this.g;
    for (let i = 0; i < 9; i++) setTimeout(() => { if (!g.fx) return; _v.set(this.pos.x + rand(-5, 5), 2 + rand(0, 14), this.pos.z + rand(-4, 4)); g.fx.explosion(_v.clone(), 4 + Math.random() * 4, 0xffa040); g.sfx.play('explosion', _v.clone(), 1); }, i * 160);
    super.die(o);
  }
}
