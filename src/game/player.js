/*! @license Hand movement ported from GorillaLocomotion (https://github.com/Another-Axiom/GorillaLocomotion).
MIT License. Copyright (c) 2021 Another-Axiom
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions
of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS
BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE. */
// The player's body. The rig (the room's floor origin) is what physics moves; your head moves freely inside the room.
//
// HAND MOVEMENT is a line-for-line JavaScript port of Gorilla Tag's locomotion, GorillaLocomotion/Player.cs (MIT, notice below
// and in docs/THIRD-PARTY.md). https://github.com/Another-Axiom/GorillaLocomotion
// Each hand is a 5 cm sphere swept from where it was last frame to where it is now. A hand that hits something stays at the spot it hit
// (sliding 0.1%, or 3% when both hands are down) and the body moves the opposite way: push the ground back to run, push down to jump.
// The body's velocity over the last 8 frames is remembered; while a hand touches anything and that velocity is above 0.3 m/s it becomes
// your velocity (x1.1, capped at 6.5 m/s), so when the hand comes off the surface you fly. The head can never pass through walls. The
// body is a head sphere and a short torso with real gravity, and it has no legs: you stand on your hands, like a gorilla.
//
// Heroes add their own movement on the same body: hero.physics(h) (forces: flight, dashes) and hero.constrain(h) (ropes) each substep,
// plus their own jump numbers (setLoco). While a hero power is moving you fast, hands skim surfaces instead of stopping you dead.
//
// Extras on top of Gorilla Tag (world/props.js): hold a grip near a BAR or climbing hold and that hand locks onto it. You then hang
// from it on your arm like a pendulum: bend the arm to pull yourself up, sweep it back and forth to swing (like rowing), let go to fly.
// BOUNCE PADS throw you up when your body lands on one or a hand slaps it.
import * as THREE from 'three';
import { T } from '../config/tuning.js';
import { clamp } from '../core/util.js';
import { Settings } from '../core/settings.js';

const V = () => new THREE.Vector3();
const _push = { x: 0, y: 0, z: 0 }, _s = V(), _f = V(), _r = V();
const _cur = [V(), V()], _raw = [V(), V()], _first = [V(), V()], _dist = V(), _fin = V(), _mv = V(), _hm = V(), _t1 = V(), _t2 = V(), _tp = V();
const _ccS = V(), _ccT = V(), _icS = V(), _icM = V(), _icF = V(), _icP = V(), _icT = V(), _icQ = V(), _vis = [V(), V()];
const hit = () => ({ distance: 0, point: V(), normal: V(), i: -1 });
const HIT = hit(), INNER = hit();
const copyHit = (a, b) => { a.distance = b.distance; a.point.copy(b.point); a.normal.copy(b.normal); a.i = b.i; };

/** The body: a head sphere and a short torso under it (offset below the head, radius). rest = head height when lying on the torso. */
export const BODY = { headR: 0.15, torso: [[0.3, 0.17], [0.47, 0.19], [0.62, 0.17]], rest: 0.79, chest: 0.35 };
const BODY0 = { torso: BODY.torso.map((t) => t.slice()), rest: BODY.rest, chest: BODY.chest };
/** How high your head rests above the ground (metres). The body (head sphere + torso) scales with it. It is set from your real height so
 *  your hands reach the ground with your arms relaxed (game.js: calibrateHeight). */
export function setBodyHeight(rest) { REST_CAL = rest; applyBody(); }
/** 0.27.3: how big the hero is (1 for everyone but Gamma Breaker). The head sphere and the torso under it grow with it. */
export function setBodySize(k) { SIZE = k; applyBody(); }
/** The head height measured for this player at ordinary size. */
export const bodyCal = () => REST_CAL;
let REST_CAL = BODY0.rest, SIZE = 1;
function applyBody() { const k = REST_CAL / BODY0.rest * SIZE; BODY.rest = REST_CAL * SIZE; BODY.chest = BODY0.chest * k; BODY.torso = BODY0.torso.map(([o, r]) => [o * k, r * k]); BODY.headR = 0.15 * SIZE; }

/** Per-hand contact state. surf: 1 floor, 2 wall, 3 ceiling. */
class Contact { constructor() { this.touch = false; this.glued = false; this.n = new THREE.Vector3(0, 1, 0); this.surf = 0; this.t = 0; this.p = new THREE.Vector3(); this.tapT = 0; this.lastT = -9; } }

export class Player {
  constructor(g) {
    this.g = g; this.vel = new THREE.Vector3(); this.c = new THREE.Vector3(0, 1.1, 0); // c = chest (centre of mass)
    this.grounded = false; this.wall = false; this.wallN = new THREE.Vector3(); this.airTime = 0; this.lastGround = 0;
    this.moveDir = new THREE.Vector3();   // stick walking direction (only with the accessibility option)
    this.walkEnabled = true; this.stickWalk = false; this.gravityScale = 1; this.dragK = 0; this.maxSpeed = T.player.terminalSpeed; this.airControl = T.player.airControl;
    this.bounce = 0; this.noCollide = false; this.powerMove = false; this.disableMovement = false;
    this.hp = 100; this.maxHp = 100; this.energy = 100; this.maxEnergy = 100; this.ult = 0; this.dead = false; this.invuln = 0; this.lastHit = -99; this.armor = 0;
    this.damageFlash = 0; this.speed = 0; this.shake = 0; this.jumpQueued = false;
    this.stats = { distance: 0 };
    this.loco = { ...T.loco }; this.contacts = [new Contact(), new Contact()]; this.drop = [0, 0]; this.planted = false; this.touching = false; this.lastLaunch = 0; this.launches = 0;
    // Gorilla locomotion state (names follow Player.cs)
    this.lastHand = [V(), V()]; this.wasTouching = [false, false]; this.follow = [V(), V()]; this.visOff = [V(), V()]; this.handN = [V().set(0, 1, 0), V().set(0, 1, 0)]; this.press = [0, 0];
    this.lastHead = V(); this.lastPos = V(); this.velHist = []; this.velIdx = 0; this.velAvg = V(); this.curVel = V(); this.gtReady = false; this.hitN = V();
    // bars and pads: hook[i] = { bar, p (where the hand holds it), want (rope length), pull, shrink, rel } while hand i holds a bar
    this.hook = [null, null]; this.unhookT = [-9, -9]; this.hanging = false; this.padT = 0; this.bounces = 0;
  }
  /** Put the player down with the body resting on the floor at height y, head above (x, z). */
  teleport(x, y, z, yaw) { this.teleportHead(x, y + BODY.rest, z, yaw); }
  /** Put the player's HEAD at (x, y, z), wherever they stand in their room. */
  teleportHead(x, y, z, yaw) {
    const rig = this.g.rig, inp = this.g.input; rig.place(x, y, z, yaw); rig.pose(inp); rig.moveBy(x - rig.head.x, y - rig.head.y, z - rig.head.z); rig.pose(inp);
    this.vel.set(0, 0, 0); this.syncC(); this.grounded = false; this.airTime = 0; this.clearContacts(); this.hook[0] = this.hook[1] = null; this.hanging = false;
  }
  /** Let go of everything and forget recent motion (teleports, leaps, starting a flight). */
  clearContacts() { for (const c of this.contacts) { c.touch = c.glued = false; c.t = 0; } this.planted = this.touching = false; this.gtReady = false; }
  /** Hero movement numbers on top of Gorilla Tag's (called when a hero enters). Older names are still understood. */
  setLoco(over) {
    const o = { ...(over || {}) }, D = T.loco;
    if (o.pushMul != null && o.jumpMul == null) o.jumpMul = D.jumpMul * o.pushMul / 1.15;
    if (o.maxLaunch != null && o.maxJump == null) o.maxJump = D.maxJump * o.maxLaunch / 11;
    if (o.autoStick && o.cling == null) o.cling = true;
    this.loco = { ...D, ...o }; this.loco.jumpMul *= D.boost; this.loco.maxJump *= D.boost; this.locoBase = { radius: this.loco.radius, maxArm: this.loco.maxArm, velLimit: this.loco.velLimit, hookR: this.loco.hookR, hookMin: this.loco.hookMin }; this.applySize(this.size || 1);
  }
  /** 0.27.3: a bigger body has bigger hands and longer arms: the lengths the hand physics uses grow with it. */
  applySize(k) { this.size = k; const b = this.locoBase; if (b) for (const n in b) this.loco[n] = b[n] * k; }
  syncC() { this.c.copy(this.g.rig.head); this.c.y -= BODY.chest; }
  get headPos() { return this.g.rig.head; }
  /** World height of the bottom of the body (where the floor is when you lie on your torso). */
  get floorY() { return this.g.rig.head.y - BODY.rest; }
  /** A hand that is touching a surface is busy holding on: heroes ignore its grip for flight, glide, reeling. */
  handFree(i) { const c = this.contacts[i]; return !c.touch && this.g.time - c.lastT > 0.25; } // (and for a moment after it pushed off something)
  /** Where hand i is drawn: on the surface it is pressed against, not inside it (Gorilla Tag's hand "follower"). */
  /** Where hand i is drawn: on the surface it presses (the palm rests on it instead of floating a sphere's radius above), never inside. */
  handVis(i) {
    const v = _vis[i].copy(this.g.rig.hands[i].pos).add(this.visOff[i]), c = this.contacts[i], k = this.press ? this.press[i] : 0;
    if (k > 0.001 && c.surf !== 4) v.addScaledVector(c.n, -k * Math.max(0, this.loco.radius - 0.024 - this.drop[i])); return v; // (standing on fingertips: they already touch)
  }

  resetMeters(maxHp, maxEnergy) { this.maxHp = maxHp; this.hp = maxHp; this.maxEnergy = maxEnergy; this.energy = maxEnergy; this.ult = 0; this.dead = false; this.invuln = 2; this.damageFlash = 0; }

  /** Spend energy if available. Returns false (and does nothing) when there isn't enough. */
  spend(n) { if (this.energy < n) return false; this.energy -= n; return true; }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
  addUlt(n) { if (this.g.hero && this.g.hero.def.noUlt) return; const k = 1 + (this.g.hero ? this.g.hero.mod('charge') : 0); this.ult = Math.min(100, this.ult + n * k); }

  /** Apply damage to the local player. src is an optional world position for the hit-direction hint. Returns damage dealt. */
  damage(n, src) {
    if (this.dead || this.invuln > 0 || this.g.mode !== 'world' || (this.g.atHQ && this.g.atHQ())) return 0; // the HQ roof is safe
    const hero = this.g.hero; let d = n * (1 - clamp(this.armor + (hero ? hero.mod('armor') : 0), 0, 0.75));
    if (hero && hero.onDamage) d = hero.onDamage(d, src);
    if (d <= 0) return 0;
    this.hp -= d; this.lastHit = this.g.time; this.damageFlash = Math.min(1, this.damageFlash + 0.25 + d / 60);
    this.g.input.pulse('left', 0.7, 80); this.g.input.pulse('right', 0.7, 80); this.g.sfx.play('hurt', null, 0.8); this.shake = Math.min(1, this.shake + 0.3);
    this.g.hud && this.g.hud.hurt(src);
    if (this.hp <= 0) { this.hp = 0; if (hero && hero.onLethal && hero.onLethal()) { this.hp = 1; return d; } this.dead = true; this.g.onPlayerDown && this.g.onPlayerDown(); }
    return d;
  }

  /** Per frame, in Unity's order: the rigid body moves first (gravity, hero forces, collisions), then the hands (Player.Update). */
  update(dt) {
    const g = this.g, inp = g.input, rig = g.rig, hero = g.hero;
    if (this.invuln > 0) this.invuln -= dt;
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.4); this.shake = Math.max(0, this.shake - dt * 2);
    // Stick walking is an accessibility option (Settings). Gorilla movement is the default everywhere, the HQ included.
    this.stickWalk = !!Settings.get('stickMove');
    this.moveDir.set(0, 0, 0);
    if (this.stickWalk) {
      const L = inp.left; const mx = L.sx, my = L.sy;
      if (Settings.get('moveRef') === 'hand' && rig.hands[0].present) _f.copy(rig.hands[0].dir); else _f.copy(rig.headDir);
      _f.y = 0; if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize();
      _r.set(-_f.z, 0, _f.x); // right = forward x up: forward (0,0,-1) gives (1,0,0)
      this.moveDir.addScaledVector(_f, my).addScaledVector(_r, mx); if (this.moveDir.lengthSq() > 1) this.moveDir.normalize();
      // hop for stick walkers: a short tap of the right stick click (holding it transforms, both clicks pause)
      if (inp.right.click) this.rcT = (this.rcT || 0) + dt; else { if (this.rcT > 0 && this.rcT < 0.3 && !inp.left.click) this.jumpQueued = true; this.rcT = 0; }
    }
    this.syncC(); if (this.hanging) this.prepHooks(dt); const vyStart = this.vel.y;
    const before = this._before || (this._before = new THREE.Vector3()); before.copy(this.c);
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let i = 0; i < n; i++) this.substep(h);
    this.powerMove = !this.walkEnabled; // a hero power (flight, swing, dash) is moving the body
    rig.pose(inp); this.syncC();
    this.hands(dt);
    this.stats.distance += this.c.distanceTo(before); this.speed = this.vel.length();
    // a superhero landing: dropping fast and stopped dead by the ground (on your hands or your body) cracks the ground around you
    if (vyStart < -T.player.landSpeed && this.vel.y > vyStart * 0.4 && (this.grounded || this.planted || this.touching) && !this.dead && g.mode === 'world' && !(this.padT > 0) && g.superLanding) g.superLanding(-vyStart);
    if (this.grounded || this.planted) { this.airTime = 0; this.lastGround = g.time; } else this.airTime += dt;
    // energy and health regeneration (heroes can change the rates)
    const regen = (hero ? hero.energyRegen(this.grounded || this.planted) : 8);
    this.energy = Math.min(this.maxEnergy, this.energy + regen * dt);
    if (!this.dead && g.mode === 'world' && g.time - this.lastHit > T.player.regenDelay) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * T.player.regenPct * dt * (hero ? hero.regenMul() : 1));
  }

  // ------------------------------------------------------------------------------------------------ Gorilla Tag hands (Player.cs)
  /** CurrentLeftHandPosition / CurrentRightHandPosition: the controller, never more than maxArmLength from the head. */
  curHand(i, out, raw) {
    const w = this.g.rig.hands[i], head = this.g.rig.head; raw.copy(w.pos); out.copy(raw);
    _t1.copy(out).sub(head); const d = _t1.length(), m = this.loco.maxArm; if (d >= m) out.copy(head).addScaledVector(_t1, m / d);
    this.drop[i] = this.tipDrop(i); out.y -= this.drop[i]; // fingers: a fingertip lower than the palm's sphere is what touches the ground
    return out;
  }
  /**
   * How far below the palm's collision sphere hand i's lowest fingertip reaches (0 when the palm is lowest). The collider moves down by this
   * much, so you can stand and push on your fingertips and they never sink into the floor; the hand is drawn back up by it (visOff).
   */
  tipDrop(i) {
    const hero = this.g.hero, h = hero && hero.hands && hero.hands[i], w = this.g.rig.hands[i]; if (!h || !h.tips || !w.present) return 0;
    let low = 0; for (let f = 0; f < 5; f++) { const y = _tp.copy(h.tips[f]).applyQuaternion(w.quat).y; const depth = h.tipR[f] - y; if (depth > low) low = depth; }
    return Math.max(0, low - this.loco.radius);
  }
  /** Reset the hands to where the controllers are, with no remembered motion. */
  resetGT() {
    const rig = this.g.rig;
    for (let i = 0; i < 2; i++) { this.curHand(i, this.lastHand[i], _raw[i]); this.follow[i].copy(this.lastHand[i]); this.visOff[i].set(0, 0, 0); this.wasTouching[i] = false; }
    this.lastHead.copy(rig.head); this.lastPos.copy(rig.group.position); for (const v of this.velHist) v.set(0, 0, 0); this.velAvg.set(0, 0, 0); this.gtReady = true;
  }
  /** Move the body (and everything riding on it this frame) by a vector. */
  shift(dx, dy, dz) {
    const rig = this.g.rig; rig.moveBy(dx, dy, dz); rig.head.x += dx; rig.head.y += dy; rig.head.z += dz; this.c.x += dx; this.c.y += dy; this.c.z += dz;
    for (let i = 0; i < 2; i++) { const w = rig.hands[i]; w.pos.x += dx; w.pos.y += dy; w.pos.z += dz; w.rpos.x += dx; w.rpos.y += dy; w.rpos.z += dz; _cur[i].x += dx; _cur[i].y += dy; _cur[i].z += dz; _raw[i].x += dx; _raw[i].y += dy; _raw[i].z += dz; }
  }

  /** Player.Update(): the hands. Comments in quotes are Another Axiom's. */
  hands(dt) {
    const g = this.g, rig = g.rig, L = this.loco, inp = g.input, cur = _cur, first = _first;
    if (!this.gtReady) this.resetGT();
    // velocityHistorySize is 8 frames at Gorilla Tag's 72 fps (0.11 s). Keep that time window if the frame rate drops or rises,
    // so a slow frame doesn't weaken jumps (at 72 fps this is exactly 8).
    this.dtAvg = this.dtAvg ? this.dtAvg + (dt - this.dtAvg) * 0.05 : dt;
    const want = Math.max(2, Math.min(16, Math.round(L.hist / 72 / Math.max(this.dtAvg, 1e-3))));
    if (!this.velHist.length || Math.abs(want - this.velHist.length) >= 2) { const avg = this.velAvg.clone(); this.velHist = Array.from({ length: want }, () => avg.clone()); this.velIdx = 0; }
    for (let i = 0; i < 2; i++) this.curHand(i, cur[i], _raw[i]);
    const wasAny = this.wasTouching[0] || this.wasTouching[1];
    const active = L.hands !== false && !this.dead && g.mode === 'world' && !this.inputBlocked && !this.noCollide && !(this.stickWalk && this.moveDir.lengthSq() > 0.02);
    this.updateHooks(dt, active && !this.disableMovement);
    if (!active) {
      for (let i = 0; i < 2; i++) { this.lastHand[i].copy(cur[i]); this.follow[i].copy(cur[i]); this.visOff[i].copy(cur[i]).sub(_raw[i]); this.visOff[i].y += this.drop[i]; this.wasTouching[i] = false; this.setContact(i, false, dt); }
      this.lastHead.copy(rig.head); this.storeVelocities(dt); this.planted = this.touching = false; return;
    }
    const R = L.radius, P = L.precision, pp = Settings.get('pushPower') || 1;
    // superhero speed: while a power is carrying you faster than a hand jump could, hands skim surfaces instead of catching
    const skim = L.skim !== false && this.powerMove && this.vel.length() > L.maxJump * pp * 1.1;
    const colliding = [false, false], cling = [false, false];
    for (let i = 0; i < 2; i++) {
      first[i].set(0, 0, 0); if (!rig.hands[i].present || skim || this.hook[i]) continue;
      _dist.copy(cur[i]).sub(this.lastHand[i]); _dist.y -= 2 * 9.8 * dt * dt;
      if (this.iterCast(this.lastHand[i], R, _dist, P, _fin, true)) {
        // "this lets you stick to the position you touch, as long as you keep touching the surface this will be the zero point for that hand"
        if (this.wasTouching[i]) first[i].copy(this.lastHand[i]).sub(cur[i]); else first[i].copy(_fin).sub(cur[i]);
        if (this.padT <= 0) this.vel.set(0, 0, 0); colliding[i] = true; this.handN[i].copy(this.hitN); // (a pad's throw is never cancelled)
      } else if (L.cling && this.wasTouching[i] && inp.hands[i].gripHeld) {
        // hero extension (wall-crawlers): a gripping hand stays where it is even when you pull away from the surface
        first[i].copy(this.lastHand[i]).sub(cur[i]); this.vel.set(0, 0, 0); colliding[i] = true; cling[i] = true;
      }
    }
    // "average or add"
    const mv = _mv;
    if ((colliding[0] || this.wasTouching[0]) && (colliding[1] || this.wasTouching[1])) mv.copy(first[0]).add(first[1]).multiplyScalar(0.5); // "this lets you grab stuff with both hands at the same time"
    else mv.copy(first[0]).add(first[1]);
    // "check valid head movement"
    const head = rig.head;
    _hm.copy(head).add(mv).sub(this.lastHead);
    if (this.iterCast(this.lastHead, BODY.headR, _hm, P, _fin, false)) {
      mv.copy(_fin).sub(this.lastHead);
      // "last check to make sure the head won't phase through geometry"
      _t2.copy(head).sub(this.lastHead).add(mv);
      if (this.raycast(this.lastHead, _t2, _t2.length() + BODY.headR * P * 0.999, INNER)) mv.copy(this.lastHead).sub(head);
    }
    if (mv.x !== 0 || mv.y !== 0 || mv.z !== 0) this.shift(mv.x, mv.y, mv.z);
    this.lastHead.copy(head);
    // "do final left hand position" / "do final right hand position"
    for (let i = 0; i < 2; i++) {
      if (!rig.hands[i].present || skim || this.hook[i]) { this.lastHand[i].copy(cur[i]); continue; }
      const both = (colliding[0] || this.wasTouching[0]) && (colliding[1] || this.wasTouching[1]);
      _dist.copy(cur[i]).sub(this.lastHand[i]);
      if (this.iterCast(this.lastHand[i], R, _dist, P, _fin, !both)) { this.lastHand[i].copy(_fin); colliding[i] = true; this.handN[i].copy(this.hitN); }
      else if (!cling[i]) this.lastHand[i].copy(cur[i]);
    }
    this.storeVelocities(dt);
    if ((colliding[0] || colliding[1]) && !this.disableMovement && this.padT <= 0) {
      const m = this.velAvg.length(), jm = L.jumpMul * pp, mj = L.maxJump * pp;
      if (m > L.velLimit) { if (m * jm > mj) this.vel.copy(this.velAvg).multiplyScalar(mj / m); else this.vel.copy(this.velAvg).multiplyScalar(jm); }
    }
    // a hand slapping a bounce pad throws you up
    if (g.props && this.padT <= 0 && !this.disableMovement) for (let i = 0; i < 2; i++) {
      if (!colliding[i] || this.wasTouching[i] || this.handN[i].y < 0.6) continue;
      const lh = this.lastHand[i], pad = g.props.padAt(lh.x, lh.y - R, lh.z, R + 0.03);
      if (pad) { this.padBounce(pad, i); colliding[0] = colliding[1] = false; break; }
    }
    // "check to see if left hand is stuck and we should unstick it"
    for (let i = 0; i < 2; i++) {
      if (!colliding[i] || _t1.copy(cur[i]).sub(this.lastHand[i]).length() <= L.unstick) continue;
      _t2.copy(cur[i]).sub(head); const d = _t2.length();
      if (!this.sphereCast(head, R * P, _t2, d - R, INNER)) { this.lastHand[i].copy(cur[i]); colliding[i] = false; }
    }
    for (let i = 0; i < 2; i++) {
      const hk = this.hook[i];
      if (hk) { this.follow[i].copy(hk.p); this.visOff[i].copy(hk.p).sub(_raw[i]); this.wasTouching[i] = false; this.holdContact(i, dt); continue; } // drawn holding the bar
      if (skim && rig.hands[i].present) { _s.copy(cur[i]); g.collision.pushSphere(_s, R, _push); this.follow[i].copy(_s); } else this.follow[i].copy(this.lastHand[i]);
      this.visOff[i].copy(this.follow[i]).sub(_raw[i]); this.visOff[i].y += this.drop[i]; this.wasTouching[i] = colliding[i]; this.setContact(i, colliding[i], dt);
      this.press[i] = colliding[i] ? Math.min(1, this.press[i] + dt * 14) : Math.max(0, this.press[i] - dt * 10); // eases the palm onto the surface
    }
    this.touching = colliding[0] || colliding[1]; this.hanging = !!(this.hook[0] || this.hook[1]); this.planted = this.touching || this.hanging;
    if (wasAny && !this.planted) { // hands came off: you are flying with whatever velocity the jump logic gave you
      const sp = this.vel.length(); if (sp > 2.5) { this.lastLaunch = sp; this.launches++; }
      const hero = g.hero; if (hero && hero.onLaunch) hero.onLaunch(sp);
    }
  }
  /** Contact bookkeeping for heroes, gestures and finger poses, plus the tap you hear and feel when a hand lands. */
  setContact(i, touch, dt) {
    const c = this.contacts[i], g = this.g; c.tapT -= dt;
    if (!touch) { c.touch = c.glued = false; c.t = 0; return; }
    if (!c.touch && c.tapT <= 0) {
      c.tapT = 0.1; const sp = g.rig.hands[i].rel.length(), street = this.lastHand[i].y < 0.2;
      g.input.pulse(i, clamp(0.12 + sp * 0.06, 0.12, 0.6), 30); g.sfx.play(i ? 'tapb' : 'tap', this.lastHand[i], clamp(0.05 + sp * 0.07, 0.05, 0.5), street ? 0.85 : 1.1);
      if (this.contactCb) this.contactCb(i, c);
      if (g.fx && sp > 0.4) g.fx.burst(_s.copy(this.lastHand[i]).addScaledVector(this.handN[i], -this.loco.radius), 0xd9d2c2, Math.min(9, 3 + Math.round(sp * 2)), 0.6 + sp * 0.3, 0.022, 0.3); // a puff where it lands
    }
    const n = this.handN[i]; c.touch = c.glued = true; c.t += dt; c.lastT = g.time; c.n.copy(n); c.surf = n.y > 0.55 ? 1 : n.y < -0.55 ? 3 : 2; c.p.copy(this.lastHand[i]);
  }
  /** StoreVelocities(): a running average of the body's velocity over the last velocityHistorySize frames. */
  storeVelocities(dt) {
    const n = this.velHist.length || 1; this.velIdx = (this.velIdx + 1) % n; const old = this.velHist[this.velIdx] || V();
    const pos = this.g.rig.group.position; this.curVel.copy(pos).sub(this.lastPos).multiplyScalar(1 / Math.max(dt, 1e-4));
    this.velAvg.addScaledVector(this.curVel, 1 / n).addScaledVector(old, -1 / n); old.copy(this.curVel); this.lastPos.copy(pos);
  }
  /** Turn(): turning rotates the remembered motion with you (and, unlike the original, the touch points and last position too). */
  onTurn(px, pz, a) {
    const c = Math.cos(a), s = Math.sin(a);
    const rotP = (p) => { const dx = p.x - px, dz = p.z - pz; p.x = px + dx * c + dz * s; p.z = pz - dx * s + dz * c; };
    const rotV = (v) => { const x = v.x, z = v.z; v.x = x * c + z * s; v.z = -x * s + z * c; };
    for (let i = 0; i < 2; i++) { rotP(this.lastHand[i]); rotP(this.follow[i]); }
    rotP(this.lastPos); for (const v of this.velHist) rotV(v); rotV(this.velAvg);
    for (const hk of this.hook) if (hk) rotV(hk.rel);
  }

  // ---- bars and pads (not in Gorilla Tag) ----
  /** Is hand i holding a bar? */
  hooked(i) { return !!this.hook[i]; }
  /** Grab bars with a grip near them, let go when the grip opens. A hand holding a bar is busy: no powers from it. */
  updateHooks(dt, active) {
    const g = this.g, inp = g.input, rig = g.rig, L = this.loco, props = g.props;
    for (let i = 0; i < 2; i++) {
      const ih = inp.hands[i], w = rig.hands[i], hk = this.hook[i];
      if (hk) {
        const torn = _t1.copy(rig.head).sub(hk.p).length() > L.maxArm + 0.6; // something carried you far from the bar
        if (!active || !w.present || !ih.pGrip || torn) this.unhook(i, torn); else ih.busy();
      } else if (active && props && w.present && !ih.mask && (ih.gripDown || (ih.pGrip && !this.powerMove && g.time - this.unhookT[i] > 0.4))) {
        const nb = props.nearestBar(w.pos, L.hookR); if (nb) this.hookOn(i, nb);
      }
    }
    this.hanging = !!(this.hook[0] || this.hook[1]);
  }
  hookOn(i, nb) {
    const g = this.g, rig = g.rig, w = rig.hands[i], rel = w.pos.clone().sub(rig.head), L = this.loco;
    this.hook[i] = { bar: nb.bar, p: nb.point.clone(), rel, want: Math.min(L.maxArm, Math.max(L.hookMin, rel.length())), pull: 0, shrink: 0, t: 0 };
    this.wasTouching[i] = false; this.hanging = true; g.input.hands[i].busy();
    g.input.pulse(i, 0.45, 40); g.sfx.play('clank', nb.point, 0.35, 0.9 + Math.random() * 0.2);
    g.moveEvent && g.moveEvent('hook', { i, bar: nb.bar });
  }
  /** Let go of a bar. Letting go mid-swing keeps all your speed, plus a little extra (like flying off a trapeze). */
  unhook(i, forced = false) {
    const hk = this.hook[i]; if (!hk) return; const g = this.g; this.hook[i] = null; this.hanging = !!this.hook[1 - i]; this.unhookT[i] = forced ? g.time : -9;
    let sp = this.vel.length();
    if (!forced && !this.hanging && sp > 1.5) {
      const k = Math.min(this.loco.barFling, this.maxSpeed / sp); this.vel.multiplyScalar(k); sp *= k; this.lastLaunch = sp; this.launches++;
 if (g.hero && g.hero.onLaunch) g.hero.onLaunch(sp);
    }
    g.moveEvent && g.moveEvent('release', { i, bar: hk.bar, speed: sp, forced });
  }
  /** Before the physics: each hanging hand's rope length is how far your real hand is from your head (bend the arm = pull up),
   *  and sweeping the arm sideways along the swing pushes you the other way, like rowing. */
  prepHooks(dt) {
    const g = this.g, rig = g.rig, L = this.loco, vel = this.vel, head = rig.head;
    for (let i = 0; i < 2; i++) {
      const hk = this.hook[i]; if (!hk) continue; hk.t += dt;
      const rel = _t1.copy(rig.hands[i].pos).sub(head), want = Math.min(L.maxArm, Math.max(L.hookMin, rel.length()));
      const letting = g.input.hands[i].grip < 0.45; // opening the hand to let go: a hand moving as it lets go is not a pull-up
      hk.pull = letting ? 0 : Math.min(4, (hk.want - want) / Math.max(dt, 1e-3)); hk.shrink = letting ? 0 : Math.max(0, hk.want - want); hk.want = want;
      // rowing: the part of the hand's motion across the rope moves the body the opposite way
      _t2.copy(head).sub(hk.p); const d = _t2.length();
      if (d > 1e-3) {
        _t2.multiplyScalar(1 / d); const mx = rel.x - hk.rel.x, my = rel.y - hk.rel.y, mz = rel.z - hk.rel.z, along = mx * _t2.x + my * _t2.y + mz * _t2.z;
        let tx = mx - _t2.x * along, ty = my - _t2.y * along, tz = mz - _t2.z * along; const tl = Math.hypot(tx, ty, tz), cap = 0.6 / L.sweep;
        if (tl > cap) { const k = cap / tl; tx *= k; ty *= k; tz *= k; }
        vel.x -= tx * L.sweep; vel.y -= ty * L.sweep; vel.z -= tz * L.sweep;
      }
      hk.rel.copy(rel);
    }
    vel.multiplyScalar(Math.max(0, 1 - L.hangDrag * dt));
  }
  /** Each substep: a hanging hand's arm is a rope from the bar to your head. It only pulls (you can swing up and over), and pulling
   *  it shorter speeds the swing up the way a real one does (angular momentum), so pulling in at the bottom pumps you higher. */
  ropes(h) {
    const rig = this.g.rig, c = this.c, vel = this.vel;
    for (let it = 0; it < 2; it++) for (let i = 0; i < 2; i++) {
      const hk = this.hook[i]; if (!hk) continue;
      const dx = c.x - hk.p.x, dy = c.y + BODY.chest - hk.p.y, dz = c.z - hk.p.z, d = Math.hypot(dx, dy, dz);
      if (d <= hk.want || d < 1e-6) continue;
      const nx = dx / d, ny = dy / d, nz = dz / d, corr = d - hk.want;
      rig.moveBy(-nx * corr, -ny * corr, -nz * corr); c.x -= nx * corr; c.y -= ny * corr; c.z -= nz * corr;
      let vr = vel.x * nx + vel.y * ny + vel.z * nz; let tx = vel.x - nx * vr, ty = vel.y - ny * vr, tz = vel.z - nz * vr;
      if (hk.shrink > 0.002 && hk.pull > 0.4) { // pulled in this frame: once, swing faster by old/new length and move up the rope
        const k = Math.min(1.25, (hk.want + hk.shrink) / hk.want); tx *= k; ty *= k; tz *= k; vr = Math.min(vr, -Math.min(hk.pull, 6)); hk.shrink = 0;
      } else if (vr > 0) vr = 0;
      vel.x = tx + nx * vr; vel.y = ty + ny * vr; vel.z = tz + nz * vr;
    }
  }
  /** Contact bookkeeping for a hand holding a bar (heroes see it as busy; the hand model makes a fist around the bar). */
  holdContact(i, dt) {
    const c = this.contacts[i], hk = this.hook[i]; c.tapT -= dt; c.touch = c.glued = true; c.t += dt; c.lastT = this.g.time; c.n.set(0, -1, 0); c.surf = 4; c.p.copy(hk.p);
  }
  /** A bounce pad throws you up (hand = which hand slapped it, or -1 when the body landed on it). */
  padBounce(pad, hand) {
    const g = this.g, vel = this.vel;
    vel.y = Math.max(vel.y, pad.boost); const hs = Math.hypot(vel.x, vel.z); if (hs > 9) { vel.x *= 9 / hs; vel.z *= 9 / hs; }
    this.padT = 0.3; this.grounded = false; this.lastGround = -9; this.gtReady = false;
    for (let i = 0; i < 2; i++) { const c = this.contacts[i]; c.touch = c.glued = false; c.t = 0; this.wasTouching[i] = false; }
    this.bounces++; this.lastLaunch = vel.length(); this.launches++;
    g.props.bounced(pad); g.sfx.play('boing', _s.set(pad.x, pad.top, pad.z), 0.75, 0.85 + pad.boost / 40); g.input.pulse(0, 0.5, 60); g.input.pulse(1, 0.5, 60);
    if (g.hero && g.hero.onLaunch) g.hero.onLaunch(vel.length());
    g.moveEvent && g.moveEvent('bounce', { pad, hand });
  }

  // ---- the casts (CollisionsSphereCast / IterativeCollisionSphereCast), on top of Unity-like sphere and ray casts ----
  sphereCast(start, r, dir, maxDist, out) {
    const l = dir.length(); if (l < 1e-9 || !(maxDist > 0)) return false;
    const h = this.g.collision.sphereCast(start.x, start.y, start.z, dir.x / l, dir.y / l, dir.z / l, r, maxDist); if (!h) return false;
    out.distance = h.distance; out.point.set(h.x, h.y, h.z); out.normal.set(h.nx, h.ny, h.nz); out.i = h.i; return true;
  }
  raycast(start, dir, maxDist, out) {
    const l = dir.length(); if (l < 1e-9 || !(maxDist > 0)) return false;
    const h = this.g.collision.raycast(start.x, start.y, start.z, dir.x / l, dir.y / l, dir.z / l, maxDist); if (!h) return false;
    out.distance = h.t; out.point.set(h.x, h.y, h.z); out.normal.set(h.nx, h.ny, h.nz); out.i = h.i; return true;
  }
  /** "kind of like a souped up spherecast": the sphere ends a full radius off the surface, with checks for sharp corners. */
  collCast(start0, r, move, precision, out, hitInfo) {
    const start = _ccS.copy(start0), ml = move.length();
    if (this.sphereCast(start, r * precision, move, ml + r * (1 - precision), hitInfo)) {
      out.copy(hitInfo.point).addScaledVector(hitInfo.normal, r);
      const toF = _ccT.copy(out).sub(start), tl = toF.length(), p2 = precision * precision;
      if (this.sphereCast(start, r * p2, toF, tl + r * (1 - p2), INNER)) {
        const k = Math.max(0, hitInfo.distance - r * (1 - p2)); if (tl > 1e-9) out.copy(start).addScaledVector(toF, k / tl); else out.copy(start);
        copyHit(hitInfo, INNER);
      } else if (this.raycast(start, toF, tl + r * p2 * 0.999, INNER)) { // "bonus raycast check ... helps prevent clipping through geometry"
        out.copy(start); copyHit(hitInfo, INNER); return true;
      }
      return true;
    } else if (this.raycast(start, move, ml + r * precision * 0.999, hitInfo)) { // "anti-clipping through geometry check"
      out.copy(start); return true;
    }
    out.set(0, 0, 0); return false;
  }
  iterCast(start0, r, move0, precision, out, singleHand) {
    const start = _icS.copy(start0), move = _icM.copy(move0);
    if (this.collCast(start, r * precision, move, precision, out, HIT)) {
      // "if we hit a surface, do a bit of a slide. this makes it so if you grab with two hands you don't stick 100%"
      const first = _icF.copy(out); this.hitN.copy(HIT.normal);
      const slip = singleHand ? this.loco.slideOne : this.loco.slide;
      const proj = _icP.copy(start).add(move).sub(first); proj.addScaledVector(HIT.normal, -proj.dot(HIT.normal)).multiplyScalar(slip);
      if (this.collCast(first, r, proj, precision * precision, out, HIT)) return true; // "if we hit trying to move perpendicularly, stop there"
      const from = _icT.copy(proj).add(first), to = _icQ.copy(start).add(move).sub(from);
      if (this.collCast(from, r, to, precision * precision * precision, out, HIT)) return true; // "try to move closer towards the true point"
      out.copy(first); return true; // "back off because something strange happened, so just don't do the slide"
    }
    // "as kind of a sanity check, try a smaller spherecast. this accounts for times when the original spherecast was already touching a surface"
    const ml = move.length(); const dir = ml > 1e-9 ? _icT.copy(move).multiplyScalar((ml + r * precision * 0.34) / ml) : _icT.set(0, 0, 0);
    if (this.collCast(start, r * precision * 0.66, dir, precision * 0.66, out, HIT)) { out.copy(start); this.hitN.copy(HIT.normal); return true; }
    out.set(0, 0, 0); return false;
  }

  // ------------------------------------------------------------------------------------------------ the rigid body
  substep(h) {
    const g = this.g, hero = g.hero, vel = this.vel, L = this.loco;
    this.gravityScale = 1; this.walkEnabled = true; this.dragK = 0; this.airControl = T.player.airControl; this.bounce = L.bounce || 0; this.maxSpeed = T.player.terminalSpeed;
    if (hero) hero.physics(h);
    if (this.walkEnabled && this.stickWalk && this.moveDir.lengthSq() > 0.0001) {
      const sp = T.player.walk * T.loco.boost * (hero ? hero.speedMul() : 1) * (this.moveDir.lengthSq() > 0.85 ? T.player.sprint * 0.8 : 1);
      if (this.grounded) { const k = 1 - Math.exp(-14 * h); vel.x += (this.moveDir.x * sp - vel.x) * k; vel.z += (this.moveDir.z * sp - vel.z) * k; }
      else { vel.x += this.moveDir.x * this.airControl * h; vel.z += this.moveDir.z * this.airControl * h; }
    }
    vel.y -= L.gravity * this.gravityScale * (this.zoneGrav || 1) * h; // (zoneGrav: low gravity in the alien crash site)
    if (this.dragK) vel.multiplyScalar(Math.max(0, 1 - this.dragK * h * 10));
    const sp2 = vel.lengthSq(); if (sp2 > this.maxSpeed * this.maxSpeed) vel.multiplyScalar(this.maxSpeed / Math.sqrt(sp2));
    g.rig.moveBy(vel.x * h, vel.y * h, vel.z * h); this.c.x += vel.x * h; this.c.y += vel.y * h; this.c.z += vel.z * h;
    if (hero && hero.constrain) hero.constrain(h);
    if (this.hanging) this.ropes(h);
    if (!this.noCollide) this.collide(h);
    // bounce pads: landing on one throws you up
    if (this.padT > 0) this.padT -= h;
    else if (this.grounded && g.props && !this.disableMovement) { const pad = g.props.padAt(this.c.x, this.c.y + BODY.chest - BODY.rest, this.c.z, 0.12); if (pad) this.padBounce(pad, -1); }
    // hop (stick walkers only): consumed here so it works on the exact ground frame
    if (this.jumpQueued && (this.grounded || g.time - this.lastGround < 0.12)) { vel.y = Math.max(vel.y, T.player.jump); this.grounded = false; this.lastGround = -9; g.sfx.play('whoosh', null, 0.25, 1.6); }
    this.jumpQueued = false;
  }

  /** The head sphere and the torso are pushed out of the world; velocity into surfaces is removed; resting on a floor has friction. */
  collide(h) {
    const col = this.g.collision, rig = this.g.rig, c = this.c; let mask = 0, wx = 0, wy = 0, wz = 0, wn = 0;
    const apply = (below, r) => {
      const cy = c.y + BODY.chest - below; _s.set(c.x, cy, c.z); const m = col.pushSphere(_s, r, _push);
      if (m) { const dx = _s.x - c.x, dy = _s.y - cy, dz = _s.z - c.z; rig.moveBy(dx, dy, dz); c.x += dx; c.y += dy; c.z += dz; mask |= m; wx += _push.x; wy += _push.y; wz += _push.z; wn++; }
    };
    apply(0, BODY.headR); for (const t of BODY.torso) apply(t[0], t[1]);
    const vel = this.vel; this.grounded = (mask & 1) !== 0 && vel.y <= 1.5; this.wall = (mask & 2) !== 0;
    if (wn > 0) {
      const l = Math.hypot(wx, wy, wz); if (l > 1e-4) {
        const nx = wx / l, ny = wy / l, nz = wz / l; const vn = vel.x * nx + vel.y * ny + vel.z * nz; this.wallN.set(nx, ny, nz);
        if (vn < 0) { const k = -(1 + (ny > 0.6 ? 0 : this.bounce)) * vn; vel.x += nx * k; vel.y += ny * k; vel.z += nz * k; if (ny > 0.6 && vel.y < 0) vel.y = 0; this.lastImpact = -vn; if (this.g.hero && this.g.hero.onImpact) this.g.hero.onImpact(-vn, ny); }
      }
    }
    // resting on the torso: ordinary friction (Unity's default 0.6) slows a slide to a stop
    if ((mask & 1) && this.walkEnabled && !(this.stickWalk && this.moveDir.lengthSq() > 0.0001)) {
      const vh = Math.hypot(vel.x, vel.z), dec = (this.loco.friction ?? 0.6) * this.loco.gravity * h;
      if (vh <= dec) { vel.x = 0; vel.z = 0; } else { const k = 1 - dec / vh; vel.x *= k; vel.z *= k; }
    }
  }
}
