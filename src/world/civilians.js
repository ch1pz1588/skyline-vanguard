// 0.27.4: people. A dozen civilians stroll the sidewalks near you, wherever you are in the city. They are not enemies: nothing targets
// them, they never fight, they are not part of any quest, wave or count, and every player's game has its own (they are not sent over the
// network). They do take hits, for fun: a hit bowls one over, it shouts, picks itself up and runs away. It is never hurt and never dies.
// They run from demons that come near, too, and the traffic brakes for them.
//
// To every attack they are a passive enemy (like a chip crystal), so every hero's moves reach them with no code of their own.
import * as THREE from 'three';
import { Enemy } from '../enemies/enemy.js';
import { civGeometry, CIV_LOOKS } from '../enemies/models.js';
import { T, CITY_ONLY } from '../config/tuning.js';
import { rand, damp, clamp } from '../core/util.js';

const _v = new THREE.Vector3(), SIDE = 12.6, CENTRES = [], SAYS = ['HEY!', 'OW!', 'WATCH IT!', 'AAH!', 'NOT COOL!'];
for (let k = -9; k <= 9; k += 2) CENTRES.push(k * 36);

export class Civ extends Enemy {
  build() {
    this.local = true; this.passive = true; this.civ = true; this.unaware = false; this.feetOff = 0.85; this.barY = 99; this.sph[0].r = 0.42; this.radius = 0.42; this.noLod = true;
    this.look = (Math.random() * CIV_LOOKS) | 0; this.body.geometry = civGeometry(this.look); this.body.scale.setScalar(rand(0.9, 1.1));
    this.axis = 'x'; this.line = 0; this.dirn = 1; this.scare = 0; this.from = new THREE.Vector3(); this.air = false; this.down = 0; this.pace = rand(1.15, 1.7); this.pauseT = rand(-6, 0); this.lookT = Math.random(); this.lastC = null; this.chk = 2; this.chkAt = this.pos.clone(); this.hits = 0;
  }
  stepTo(x, z) { const feet = this.pos.y - this.feetOff; const gy = this.g.collision.groundHeight(x, z, feet + 0.5, 0); return feet - gy > 0.9 ? -1 : gy; }
  /** Never hurt: bowled over, then it runs. (Answers 0, so hitting people fills no meter.) */
  hurt(dmg, src, mult = 1, o = {}) {
    const g = this.g; this.hits++; this.scare = 8; this.from.copy(src && src.isVector3 ? src : g.rig.head); this.down = 0;
    if (o && o.knock) this.vel.copy(o.knock).multiplyScalar(0.8); else { _v.copy(this.pos).sub(this.from).setY(0); if (_v.lengthSq() < 1e-4) _v.set(1, 0, 0); _v.normalize().multiplyScalar(6); this.vel.set(_v.x, 0, _v.z); }
    this.vel.y = clamp(this.vel.y, 5, 12); this.air = true; this.hurtFlash = 1;
    if (g.time > (this.sayT || 0)) { this.sayT = g.time + 0.8; g.fx.number(_v.set(this.pos.x, this.pos.y + 1.1, this.pos.z), SAYS[(Math.random() * SAYS.length) | 0], 0xfff2c0, 0.3); g.sfx.play('imp', this.pos, 0.3, 2.2); }
    return 0;
  }
  throwAt(v) { if (v && v.isVector3) this.vel.copy(v); this.vel.y = Math.max(this.vel.y, 4); this.air = true; this.scare = 8; this.from.copy(this.g.rig.head); }
  die() {} applyStatus() {} stunFor() {} summon() {} remoteHit() {}
  ai(dt) {
    const g = this.g, col = g.collision;
    if (this.air) { // flung: falls back to the street, stopped by walls
      this.vel.y -= 20 * dt; const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt; if (this.wallFree(nx, nz)) { this.pos.x = nx; this.pos.z = nz; } else { this.vel.x *= -0.3; this.vel.z *= -0.3; }
      this.pos.y += this.vel.y * dt; const gy = col.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.5, 0);
      if (this.vel.y <= 0 && this.pos.y - this.feetOff <= gy) { this.pos.y = gy + this.feetOff; this.air = false; this.vel.set(0, 0, 0); this.down = 0.9; }
      return;
    }
    if (this.down > 0) { this.down -= dt; return; }
    this.lookT -= dt; if (this.lookT <= 0) { this.lookT = 0.5; for (const e of g.enemies.list) if (e.alive && !e.passive && Math.abs(e.pos.x - this.pos.x) < 13 && Math.abs(e.pos.z - this.pos.z) < 13) { this.scare = Math.max(this.scare, 4); this.from.copy(e.pos); break; } }
    let wx = 0, wz = 0;
    if (this.scare > 0) { // runs off down its own sidewalk, away from what scared it (straight away from it could be straight into a wall, where it would jog on the spot)
      this.scare -= dt; const ax = this.axis === 'x', along = ax ? this.pos.x : this.pos.z, lat = ax ? this.pos.z : this.pos.x, fa = ax ? this.from.x : this.from.z;
      if (Math.abs(along - fa) > 0.5) this.dirn = Math.sign(along - fa);
      const run = Math.abs(along) > 318 && Math.sign(along) === this.dirn ? 0 : T.civ.run, // (at the edge of the city it stops and cowers; it does not turn back toward what scared it)
      back = clamp((this.line - lat) * 0.8, -1, 1) * run * 0.6; if (ax) { wx = this.dirn * run; wz = back; } else { wz = this.dirn * run; wx = back; }
    }
    else {
      if (this.dodgeT > 0) { this.dodgeT -= dt; if (this.dodgeT <= 0) this.dodge = 0; }
      const ax = this.axis === 'x', along = ax ? this.pos.x : this.pos.z, lat = ax ? this.pos.z : this.pos.x, corr = clamp((this.line + (this.dodge || 0) - lat) * 1.2, -1, 1);
      if (Math.abs(along) > 318) this.dirn = -Math.sign(along);
      const c = Math.round((along - 36) / 72) * 72 + 36; // the crossing street nearest ahead or behind: sometimes take it
      if (Math.abs(along - c) < 1.2) { if (this.lastC !== c) { this.lastC = c; if (Math.random() < 0.35) { this.axis = ax ? 'z' : 'x'; this.line = c + (Math.random() < 0.5 ? SIDE : -SIDE); this.dirn = Math.random() < 0.5 ? 1 : -1; this.turns = (this.turns || 0) + 1; } } } else if (Math.abs(along - c) > 3) this.lastC = null;
      this.pauseT -= dt; if (this.pauseT < -rand(8, 16)) this.pauseT = rand(0.8, 2.5); // stops to look about now and then
      const sp = this.pauseT > 0 ? 0 : this.pace; if (ax) { wx = this.dirn * sp; wz = corr * sp; } else { wz = this.dirn * sp; wx = corr * sp; }
      // 0.28: something is in the way (a lamp post, a bus shelter, a parked wreck). First step round it, on one side then the other; then turn back; and if it is
      // still stuck after that it is taken away and another walks in somewhere else. (Before, it only turned round, and could pace between two obstacles for good.)
      this.chk -= dt; if (this.chk <= 0) { this.chk = 2; if (sp > 0 && this.pos.distanceTo(this.chkAt) < 0.5) { this.stuck = (this.stuck || 0) + 1; this.stuckTotal = (this.stuckTotal || 0) + 1;
          if (this.stuck <= 2) { this.dodge = (this.stuck === 1 ? 1 : -1) * (this.dodgeSide || (this.dodgeSide = Math.random() < 0.5 ? 1 : -1)) * 1.3; this.dodgeT = 4; } else if (this.stuck === 3) { this.dirn = -this.dirn; this.dodge = 0; } else { this.alive = false; this.gaveUp = true; }
        } else this.stuck = 0; this.chkAt.copy(this.pos); }
    }
    if (wx || wz) this.faceYaw(wx, wz, 6, dt);
    const k = 1 - Math.exp(-7 * dt); this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k; this.vel.y = 0;
    this.walkStep(dt); const gy2 = this.groundUnder(0.5); if (gy2 > -1e8) this.pos.y = damp(this.pos.y, gy2 + this.feetOff, 16, dt);
  }
  sync(dt) {
    super.sync(dt); const sp = Math.hypot(this.vel.x, this.vel.z), w = Math.min(1, sp / 1.4), run = this.scare > 0 && !this.air && this.down <= 0;
    if (this.air) { this.body.rotation.x += dt * 7; this.body.rotation.z = 0; }
    else if (this.down > 0) { this.body.rotation.x = damp(this.body.rotation.x % 6.283, this.down > 0.3 ? 1.45 : 0, 12, dt); this.body.position.y = this.down > 0.3 ? -0.55 : 0; }
    else { this.body.rotation.x = damp(this.body.rotation.x % 6.283, run ? -0.22 : 0, 10, dt); this.body.rotation.z = Math.sin(this.t * (run ? 15 : 7.5)) * 0.09 * w; this.body.position.y = Math.abs(Math.sin(this.t * (run ? 15 : 7.5))) * 0.05 * w; }
  }
}

export class Civilians {
  constructor(g) {
    this.g = g; this.t = 0; this.spawned = 0; g.enemies.register('civ', Civ);
    // (the older test suites count and sort the enemies near the player: under ?test=1 there are no civilians unless the page also asks for &civs=1)
    this.off = typeof location !== 'undefined' && /[?&]test=/.test(location.search) && !/[?&]civs=1/.test(location.search);
  }
  count() { let n = 0; for (const e of this.g.enemies.list) if (e.civ && e.alive) n++; return n; }
  update(dt) {
    this.t -= dt; if (this.t > 0 || this.off) return; this.t = 0.6; const g = this.g, h = g.rig.head, C = T.civ; if (g.mode !== 'world' || !CITY_ONLY) return;
    let n = 0; for (const e of g.enemies.list) if (e.civ && e.alive) { if (Math.hypot(e.pos.x - h.x, e.pos.z - h.z) > C.far) e.alive = false; else n++; }
    for (let k = 0; k < 2 && n < C.count; k++) if (this.spawnOne(h)) n++;
  }
  /** One more, on a sidewalk between near and far metres from the player. */
  spawnOne(h) {
    const g = this.g, col = g.collision, C = T.civ;
    for (let tries = 0; tries < 8; tries++) {
      const ax = Math.random() < 0.5, near = CENTRES.filter((c) => Math.abs(c - (ax ? h.z : h.x)) < C.far - 20); if (!near.length) continue;
      const line = near[(Math.random() * near.length) | 0] + (Math.random() < 0.5 ? SIDE : -SIDE), a = clamp((ax ? h.x : h.z) + rand(-C.far + 12, C.far - 12), -316, 316), x = ax ? a : line, z = ax ? line : a, d = Math.hypot(x - h.x, z - h.z);
      if (d < C.near || d > C.far - 8) continue; const gy = col.groundHeight(x, z, 3, 0); if (gy < -1e8 || gy > 1 || col.inside(x, gy + 0.9, z, 0.5)) continue;
      const e = g.enemies.spawn('civ', new THREE.Vector3(x, gy + 0.85, z), 1); e.axis = ax ? 'x' : 'z'; e.line = line; e.dirn = Math.random() < 0.5 ? 1 : -1; e.yaw = Math.random() * 6.283; this.spawned++; return e;
    }
    return null;
  }
}
