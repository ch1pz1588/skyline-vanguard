// 0.27.3: two bosses, each fought in its own quest (data/content.js: 'warlord' and 'matron'; game/missions.js startBoss).
//
// KRAGMAW THE WALL-BREAKER ('warlord'): a horned, armoured giant, 2.4 times life size. Everything he does is on the ground and is warned:
//   - Ground Slam (you are within 9 m): he raises his fists for 0.9 s while a ring on the street grows out to where the blast will reach
//     (11 m), then a shockwave that hurts and throws you back. Get out of the ring, or be in the air when it lands.
//   - Fault Line (further off): three rings appear in a row toward you; 1 s later they go off one after the other. Step sideways.
//   - Bull Rush (further off, in turn with Fault Line): he lowers his head for 0.9 s, then charges in a straight line. Step aside and he
//     runs past; into a wall and he stands dazed. A hit throws you a long way.
//   Below half health he is angry: everything is a third faster.
//
// THE HEX MATRON ('matron'): a four-armed caster in a tall mask who drifts above the street, 2.2 times life size. She keeps 22 to 40 m
// from whoever is nearest, blinks away when anyone gets within 11 m, and casts one of three patterns in turn, each after a 1 s warning
// (her three orbs flare and change colour): a Fan of bolts at one player (she takes the players in turn), a Ring of slow orbs spreading
// out flat from her in every direction (jump it, or stand in a gap), and Seekers, slow orbs that curve after players and burst.
// Below half health: more bolts, a second ring, and less time between casts.
//
// Both are ordinary enemies to the rest of the game (network, damage, health bars), flagged isBoss with a bossName for the big bar.
import * as THREE from 'three';
import { Enemy } from './enemy.js';
import { rand, damp } from '../core/util.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const ORB_GEO = new THREE.SphereGeometry(0.2, 12, 8);

class Boss extends Enemy {
  bossInit(S, name) { this.S = S; this.bossName = name; this.heavy = true; this.isBoss = true; this.phase = 1; this.body.scale.setScalar(S); this.barW = 3.2; this.unaware = false; this.aware = true; }
  stunFor(t) { super.stunFor(Math.min(t, 0.5)); }
  throwAt() {}
  onHurt() { this.aware = true; if (this.phase === 1 && this.hp < this.maxHp * 0.5 && this.hp > 0) { this.phase = 2; this.enrage && this.enrage(); this.g.sfx.play('roar', this.pos, 1, 0.7); this.g.fx.ring(_w.set(this.pos.x, this.pos.y - this.feetOff + 0.1, this.pos.z), UP, 0xffffff, 9, 0.6); } }
  get fast() { return this.phase === 2 ? 1.33 : 1; }
  /** 0.27.4: help arrives when a boss gets angry (only the game that runs the enemies calls this, so a squad gets one set). */
  callHelp(kind, n, r) { if (this.mgr.auth === false) return; this.helpers = (this.helpers || 0) + n; for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, x = this.pos.x + Math.cos(a) * r, z = this.pos.z + Math.sin(a) * r, gy = this.g.collision.groundHeight(x, z, this.pos.y + 2, 0); this.mgr.spawn(kind, _w.set(x, (gy > -1e8 ? gy : this.pos.y) + (kind === 'drone' ? 6 : 0.9), z).clone(), this.level); } }
  /** A warned blast under each player (and a few around the one it is fighting). */
  /** n warned blasts: one under every player first (never fewer than that), the rest scattered round tg. */
  rainOn(tg, n, r, dmg, warn, hex) { const col = this.g.collision, spots = this.mgr.targets.filter((t) => !t.dead).map((t) => [t.pos.x, t.pos.y, t.pos.z]), np = spots.length; while (spots.length < n) { const a = Math.random() * 6.283, q = rand(4, 10); spots.push([tg.pos.x + Math.cos(a) * q, tg.pos.y, tg.pos.z + Math.sin(a) * q]); }
    spots.slice(0, Math.max(n, np, 1)).forEach((s, k) => { const gy = col.groundHeight(s[0], s[2], s[1] + 0.5, 0); this.mgr.blastLater(s[0], gy > -1e8 ? gy : s[1] - 1.4, s[2], r, dmg, warn + k * 0.22, 1.5, hex); }); }
}

const W_STATES = ['stalk', 'slamWind', 'quakeWind', 'quake', 'chargeWind', 'charge', 'recover'];
export class Warlord extends Boss {
  enrage() { this.callHelp('thug', 2, 7); }
  build() {
    this.bossInit(2.4, 'KRAGMAW THE WALL-BREAKER'); this.feetOff = 3.6; this.barY = 3.9; this.radius = 2.2; this.sph[0].r = 2.0; this.sph.push({ x: 0, y: 0, z: 0, r: 1.25, m: 1.25 }, { x: 0, y: 0, z: 0, r: 1.5, m: 1 }); this.nSph = 3;
    this.state = 'stalk'; this.stT = 0; this.cool = 2.5; this.dir = new THREE.Vector3(0, 0, -1); this.alt = false; this.qk = 0; this.slams = 0; this.quakes = 0; this.charges = 0; this.rams = 0; this.dazes = 0;
  }
  updateSpheres() { const s = this.sph; s[0].x = this.pos.x; s[0].y = this.pos.y; s[0].z = this.pos.z; if (s[1]) { s[1].x = this.pos.x; s[1].y = this.pos.y + 2.5; s[1].z = this.pos.z; s[2].x = this.pos.x; s[2].y = this.pos.y - 2.0; s[2].z = this.pos.z; } }
  stepTo(x, z) { const feet = this.pos.y - this.feetOff; const gy = this.g.collision.groundHeight(x, z, feet + 1.0, 0); return feet - gy > 2 ? -1 : gy; }
  netFlags() { return W_STATES.indexOf(this.state) | (this.phase === 2 ? 8 : 0); }
  applyFlags(f) { const st = W_STATES[f & 7] || 'stalk'; this.phase = f & 8 ? 2 : 1; if (st !== this.state) { this.state = st; this.dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.warn(st); } }
  feet(out) { return out.set(this.pos.x, this.pos.y - this.feetOff + 0.08, this.pos.z); }
  /** The warning for a move, drawn where it will land (on every player's game). */
  warn(st) {
    const g = this.g, C = this.cfg, f = this.fast;
    if (st === 'slamWind') { g.fx.ring(this.feet(_w), UP, 0xff5a2a, C.slamR, C.windup / f); g.sfx.play('warn', this.pos, 0.5, 0.8); g.sfx.play('roar', this.pos, 0.7, 0.9); }
    else if (st === 'quakeWind') { for (let k = 0; k < 3; k++) g.fx.ring(this.feet(_w).addScaledVector(this.dir, C.quakeGap * (k + 1)), UP, 0xffb02a, C.quakeR, (C.windup + 0.1 + k * C.quakeStep) / f); g.sfx.play('warn', this.pos, 0.5, 1); }
    else if (st === 'chargeWind') { g.sfx.play('roar', this.pos, 0.9, 1.2); g.sfx.play('warn', this.pos, 0.4, 1.2); }
  }
  go(st, t) { this.state = st; this.stT = t; this.warn(st); }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg, f = this.fast; let wantX = 0, wantZ = 0, acc = 5; this.stT -= dt;
    const to = tg ? _v.set(tg.pos.x - this.pos.x, 0, tg.pos.z - this.pos.z) : _v.set(0, 0, 0), d = to.length() || 1; to.multiplyScalar(1 / d);
    if (this.state === 'stalk') {
      if (tg) { this.faceYaw(to.x, to.z, 4, dt); if (d > 6) { wantX = to.x * C.speed * f; wantZ = to.z * C.speed * f; } this.cool -= dt;
        if (this.cool <= 0 && !tg.hidden) { this.dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
          this.seq = ((this.seq || 0) + 1) % 3;
          if (d < C.slamNear && Math.abs(tg.pos.y - this.pos.y) < 9) this.go('slamWind', C.windup / f);
          else if (d < 75 && (this.seq === 2 || d >= 40 || Math.abs(tg.pos.y - this.pos.y) >= 9)) { // 0.27.4, Boulder Rain: nowhere is out of his reach now, not a rooftop, not the far end of the street
            this.rains = (this.rains || 0) + 1; this.g.sfx.play('roar', this.pos, 1, 0.85); this.rainOn(tg, C.rainN + (this.phase === 2 ? 2 : 0), C.rainR, C.rainDmg * this.dmgMul, C.rainWarn / f, 0xffb060); this.state = 'recover'; this.stT = 1.5 / f; }
          else if (d < 40 && Math.abs(tg.pos.y - this.pos.y) < 9) { this.alt = !this.alt; this.dir.copy(to); this.yaw = Math.atan2(-to.x, -to.z); if (this.alt || !this.lineOfSight(tg.pos)) this.go('quakeWind', C.windup / f); else this.go('chargeWind', C.windup / f); } } }
    } else if (this.state === 'slamWind') {
      if (this.stT <= 0) { this.slams++; this.feet(_w); this.mgr.shockwave(_w.x, _w.y, _w.z, C.slamR, C.slamDmg * this.dmgMul, 2); this.g.sfx.play('stomp', this.pos, 1.4, 0.6); if (this.phase === 2) { this.afters = (this.afters || 0) + 1; this.mgr.blastLater(_w.x, _w.y, _w.z, C.afterR, C.afterDmg * this.dmgMul, 0.9, 1.6, 0xff8a4a); } this.go('recover', 1.3 / f); } // (0.27.4: angry, the slam has an aftershock that reaches further: keep going, or jump again)
    } else if (this.state === 'quakeWind') {
      if (this.stT <= 0) { this.qk = 0; this.go('quake', 0); }
    } else if (this.state === 'quake') {
      if (this.stT <= 0) { this.qk++; this.feet(_w).addScaledVector(this.dir, C.quakeGap * this.qk); this.mgr.shockwave(_w.x, _w.y, _w.z, C.quakeR, C.quakeDmg * this.dmgMul, 1.5); this.g.sfx.play('stomp', _w, 1, 0.9); this.stT = C.quakeStep / f; if (this.qk >= 3) { this.quakes++; this.go('recover', 1.1 / f); } }
    } else if (this.state === 'chargeWind') {
      if (tg) this.faceYaw(to.x, to.z, 8, dt);
      if (this.stT <= 0) { this.charges++; this.dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.blockedN = 0; this.go('charge', C.chargeTime); this.g.sfx.play('whoosh', this.pos, 1, 0.45); }
    } else if (this.state === 'charge') {
      wantX = this.dir.x * C.charge * f; wantZ = this.dir.z * C.charge * f; acc = 14; const hx = this.pos.x + this.dir.x * 1.8, hz = this.pos.z + this.dir.z * 1.8; let hit = false;
      for (const t of this.mgr.targets) if (!t.dead && Math.hypot(t.pos.x - hx, t.pos.z - hz) < 3.2 && Math.abs(t.pos.y - this.pos.y) < 6) hit = true;
      if (hit) { this.rams++; this.vel.multiplyScalar(0.25); this.mgr.shockwave(this.pos.x, this.pos.y - this.feetOff, this.pos.z, 6.5, C.chargeDmg * this.dmgMul, 2.6); this.go('recover', 1.4 / f); }
      else if (this.blockedN > 3) { this.dazes++; this.vel.set(0, 0, 0); this.g.fx.burst(_w.set(hx, this.pos.y, hz), 0xd8d0c0, 16, 6); this.g.sfx.play('hit', this.pos, 1, 0.5); this.go('recover', 2.2); }
      else if (this.stT <= 0) this.go('recover', 1 / f);
    } else if (this.stT <= 0) { this.state = 'stalk'; this.cool = rand(1.2, 2.2) / f; }
    const k = 1 - Math.exp(-acc * dt); this.vel.x += (wantX - this.vel.x) * k; this.vel.z += (wantZ - this.vel.z) * k;
    this.walkStep(dt);
    const gy = this.groundUnder(1.0); if (gy > -1e8) this.pos.y = damp(this.pos.y, gy + this.feetOff, 12, dt);
  }
  stunned(dt) { this.vel.multiplyScalar(Math.max(0, 1 - 6 * dt)); }
  sync(dt) {
    super.sync(dt); const st = this.state, sp = Math.hypot(this.vel.x, this.vel.z), wind = st === 'slamWind' || st === 'quakeWind' || st === 'chargeWind';
    this.body.rotation.x = damp(this.body.rotation.x, st === 'slamWind' ? 0.3 : st === 'chargeWind' ? -0.3 : st === 'charge' ? -0.2 : st === 'quakeWind' ? 0.18 : st === 'recover' ? -0.12 : 0, 8, dt);
    this.body.position.y = Math.abs(Math.sin(this.t * (st === 'charge' ? 14 : 5))) * 0.14 * Math.min(1, sp / 2) + (st === 'slamWind' ? 0.5 * Math.min(1, 1 - this.stT / 0.9) : 0) + (wind ? Math.sin(this.t * 34) * 0.03 : 0);
    this.body.rotation.z = st === 'recover' && this.stT > 1.5 ? Math.sin(this.t * 18) * 0.07 : 0;
    if (wind) { this.mat.emissive.r = Math.max(this.mat.emissive.r, 0.2); this.mat.emissive.g = Math.max(this.mat.emissive.g, 0.07); } else if (this.phase === 2) { this.mat.emissive.r = Math.max(this.mat.emissive.r, 0.14); }
  }
}

const HEXB = 0x6ab8ff, PAT_HEX = [0x6ab8ff, 0xc08aff, 0xff7ad8, 0x3affc8];
export class Matron extends Boss {
  enrage() { this.callHelp('drone', 3, 9); }
  build() {
    this.bossInit(2.2, 'THE HEX MATRON'); this.feetOff = 4.2; this.barY = 4.4; this.radius = 1.5; this.sph[0].r = 1.35; this.sph.push({ x: 0, y: 0, z: 0, r: 0.85, m: 1.4 }, { x: 0, y: 0, z: 0, r: 1.1, m: 1 }); this.nSph = 3;
    this.orbs = [0, 1, 2].map(() => { const m = new THREE.Mesh(ORB_GEO, new THREE.MeshBasicMaterial({ color: HEXB, fog: false })); this.group.add(m); return m; });
    this.fireT = 2.5; this.tele = 0; this.pat = 3; this.blinkCd = 2; this.strafe = 1; this.strafeT = 2; this.tgi = 0; this.ring2 = 0; this.blinks = 0; this.casts = [0, 0, 0, 0]; this.fired = 0;
  }
  updateSpheres() { const s = this.sph; s[0].x = this.pos.x; s[0].y = this.pos.y; s[0].z = this.pos.z; if (s[1]) { s[1].x = this.pos.x; s[1].y = this.pos.y + 2.3; s[1].z = this.pos.z; s[2].x = this.pos.x; s[2].y = this.pos.y - 1.8; s[2].z = this.pos.z; } }
  stepTo(x, z) { const feet = this.pos.y - this.feetOff; const gy = this.g.collision.groundHeight(x, z, feet + 1.5, 0); return feet - gy > 2 ? -1 : gy; }
  netFlags() { return (this.tele > 0 ? 1 : 0) | (this.pat << 1) | (this.phase === 2 ? 8 : 0); }
  applyFlags(f) { this.pat = (f >> 1) & 3; this.phase = f & 8 ? 2 : 1; if (f & 1) { if (this.tele <= 0) { this.tele = this.cfg.cast; this.g.sfx.play('warn', this.pos, 0.4, 0.7); } } else this.tele = 0; }
  blink(tg) {
    const g = this.g, col = g.collision, feet = this.pos.y - this.feetOff, away = Math.atan2(this.pos.x - tg.pos.x, this.pos.z - tg.pos.z);
    for (let n = 0; n < 14; n++) {
      const a = away + rand(-1.4, 1.4), r = rand(18, 26), x = this.pos.x + Math.sin(a) * r, z = this.pos.z + Math.cos(a) * r, gy = col.groundHeight(x, z, feet + 3, 0);
      if (gy < -1e8 || Math.abs(gy - feet) > 3 || col.inside(x, gy + this.feetOff, z, 1.5) || col.inside(x, gy + 1.5, z, 1.2) || !this.mgr.bounds(x, z)) continue;
      g.fx.ring(_w.set(this.pos.x, feet + 0.08, this.pos.z), UP, HEXB, 3, 0.45); g.fx.flash(this.pos, HEXB, 4, 0.2); g.sfx.play('summon', this.pos, 0.6, 1.5);
      this.pos.set(x, gy + this.feetOff, z); this.vel.set(0, 0, 0); this.sn.pos.copy(this.pos); this.blinkCd = this.cfg.blinkCd / this.fast; this.blinks++;
      g.fx.ring(_w.set(x, gy + 0.08, z), UP, HEXB, 3, 0.45); g.fx.flash(this.pos, HEXB, 4, 0.2); return true;
    }
    this.blinkCd = 1; return false;
  }
  /** Fire the pattern that was being cast. */
  cast() {
    const g = this.g, C = this.cfg, live = this.mgr.targets.filter((t) => !t.dead), hex = PAT_HEX[this.pat], o = _w.set(this.pos.x - Math.sin(this.yaw) * 1.4, this.pos.y + 0.6, this.pos.z - Math.cos(this.yaw) * 1.4).clone(); if (!live.length) return;
    this.casts[this.pat] = (this.casts[this.pat] || 0) + 1; g.sfx.play('shot', this.pos, 0.8, 0.5);
    if (this.pat === 3) { // 0.27.4, Runes: one under every player and a cross of four round the one she is fighting; they erupt one after another. Keep moving
      const tg = live[this.tgi++ % live.length], col = g.collision; this.rainOn(tg, 1, C.runeR, C.runeDmg * this.dmgMul, C.runeWarn, hex);
      [[1, 0], [-1, 0], [0, 1], [0, -1], ...(this.phase === 2 ? [[1, 1], [-1, -1], [1, -1], [-1, 1]] : [])].forEach((q, k) => { const x = tg.pos.x + q[0] * 5.5, z = tg.pos.z + q[1] * 5.5, gy = col.groundHeight(x, z, tg.pos.y + 0.5, 0); this.mgr.blastLater(x, gy > -1e8 ? gy : tg.pos.y - 1.4, z, C.runeR, C.runeDmg * this.dmgMul, C.runeWarn + 0.35 + k * 0.18, 1.2, hex); });
      return; }
    if (this.pat === 0) { // Fan: at one player (the players in turn)
      const tg = live[this.tgi++ % live.length], aim = this.aimAt(tg, o, C.fanSpeed, 0.5).clone(), n = this.phase === 2 ? 7 : 5;
      for (let k = 0; k < n; k++) { const a = (k - (n - 1) / 2) * C.fanStep, c = Math.cos(a), s = Math.sin(a); this.shoot('ebolt', o.clone(), _v.set(aim.x * c + aim.z * s, aim.y, aim.z * c - aim.x * s).normalize().clone(), C.fanSpeed, C.fanDmg * this.dmgMul, { hex, life: 3.5 }); this.fired++; }
    } else if (this.pat === 1) { this.ring(0); if (this.phase === 2) this.ring2 = 0.55; } // Ring: flat, in every direction
    else for (let k = 0; k < 3; k++) { const tg = live[k % live.length], dir = _v.set(tg.pos.x - o.x + (k - 1) * 6, tg.pos.y - o.y + 4, tg.pos.z - o.z).normalize().clone(); this.shoot('ebolt', o.clone(), dir, C.seekSpeed, C.seekDmg * this.dmgMul, { hex, aoe: 2.6, life: 6, home: 'player', homeTurn: 1.2 }); this.fired++; } // Seekers
  }
  ring(off) { const C = this.cfg, y = this.pos.y - this.feetOff + 0.6, n = C.ringN; for (let k = 0; k < n; k++) { const a = (k + off) / n * 6.283; this.shoot('ebolt', new THREE.Vector3(this.pos.x + Math.sin(a) * 1.6, y, this.pos.z + Math.cos(a) * 1.6), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), C.ringSpeed, C.ringDmg * this.dmgMul, { hex: PAT_HEX[1], life: 4.5 }); this.fired++; } }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg, f = this.fast; let wantX = 0, wantZ = 0; this.blinkCd -= dt;
    if (this.ring2 > 0) { this.ring2 -= dt; if (this.ring2 <= 0) this.ring(0.5); }
    if (tg && !tg.hidden) {
      _v.set(tg.pos.x - this.pos.x, 0, tg.pos.z - this.pos.z); const d = _v.length() || 1; _v.multiplyScalar(1 / d); this.faceYaw(_v.x, _v.z, 6, dt);
      this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(1.5, 3.5); this.strafe = -this.strafe; }
      const fwd = d > C.far ? 1 : d < C.near ? -1 : 0, sp = C.speed * f * (this.tele > 0 ? 0.3 : 1), side = this.strafe * (fwd ? 0.4 : 0.8);
      wantX = (_v.x * fwd - _v.z * side) * sp; wantZ = (_v.z * fwd + _v.x * side) * sp;
      if (d < C.blinkAt && this.blinkCd <= 0 && this.tele <= 0) { this.blink(tg); return; }
      this.fireT -= dt;
      if (this.tele <= 0 && this.fireT <= 0 && d < 80) { this.pat = (this.pat + 1) % 4; this.tele = C.cast; this.g.sfx.play('warn', this.pos, 0.4, 0.7); this.g.sfx.play('shriek', this.pos, 0.5, 0.45); }
      if (this.tele > 0) { this.tele -= dt; if (this.tele <= 0) { this.cast(); this.fireT = C.fire / f; } }
    } else this.tele = 0;
    const k = 1 - Math.exp(-5 * dt); this.vel.x += (wantX - this.vel.x) * k; this.vel.z += (wantZ - this.vel.z) * k;
    this.walkStep(dt);
    const gy = this.groundUnder(1.5); if (gy > -1e8) this.pos.y = damp(this.pos.y, gy + this.feetOff, 6, dt);
  }
  stunned(dt) { this.tele = 0; this.vel.multiplyScalar(Math.max(0, 1 - 5 * dt)); }
  sync(dt) {
    super.sync(dt); const k = this.tele > 0 ? 1 - this.tele / this.cfg.cast : 0, col = PAT_HEX[this.pat];
    this.body.position.y = Math.sin(this.t * 1.6) * 0.18; this.body.rotation.x = -k * 0.12; this.body.rotation.z = Math.sin(this.t * 1.1) * 0.04;
    this.orbs.forEach((m, i) => { const a = this.t * (1.4 + k * 5) + i * 2.094, r = 2.4 - k * 0.9; m.position.set(Math.sin(a) * r, 1.6 + Math.sin(this.t * 2 + i) * 0.4 + k * 0.8, Math.cos(a) * r); m.scale.setScalar(1 + k * 1.6); m.material.color.setHex(k > 0 ? col : HEXB); m.visible = this.alive; });
    if (k > 0) { this.mat.emissive.b = Math.max(this.mat.emissive.b, 0.35 * k); this.mat.emissive.r = Math.max(this.mat.emissive.r, 0.2 * k); }
  }
  dispose() { super.dispose(); for (const m of this.orbs) m.material.dispose(); }
}
