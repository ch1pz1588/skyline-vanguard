// Movement kits. Every hero moves with their hands first (game/player.js: push, jump, climb, launch). A kit adds the hero's own way of
// travelling ON THE SAME BODY, so pushing off a wall mid-swing or climbing between flights just works:
//   swing    - a line from each wrist (triggers), reel with the grip, yank your arm to haul yourself in, grab and throw enemies
//   flight   - squeeze the grips and aim your palms: thrust comes out of your hands (left stick fine-tunes)
//   glide    - both grips in the air spread your wings; right trigger fires a grapple and zips you to it
//   speed    - pump your arms like a sprinter to run at huge speed, run along walls
//   leap     - crouch for real while squeezing both grips, then let go: a giant leap; land hard for a shockwave
//   crawl    - hold the grip and your hand hangs on to any wall or ceiling it touches, so you can pull yourself up
//   blink    - left grip + left trigger: teleport where the left hand points (3 charges)
//   levitate - both grips: float, then "swim" through the air by pushing with your hands
//   phase    - squeeze a grip and flick that hand: shadow-dash that way, through enemies
//   bounce   - rubbery body: landings bounce you back up, longer stretchy arms
//   surf     - almost no friction: every push carries you a long way, frost trail behind you
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { Settings } from '../core/settings.js';
import { Save } from '../core/save.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();

export class Kit {
  constructor(H, p = {}) { this.H = H; this.g = H.g; this.p = p; this.hex = H.pal.glow; }
  loco() { return {}; }
  usesTrigger() { return false; }
  tick() {} physics() {} constrain() {} cleanup() {} onImpact() {} onLaunch() {}
  sp(k, d) { return (this.p[k] ?? d) * this.H.kitSpeed(); }
}

// ------------------------------------------------------------------------------------------------ swing
class SwingKit extends Kit {
  constructor(H, p) { super(H, p); this.lines = [0, 1].map(() => ({ on: false, attached: false, t: 0, dur: 0.1, anchor: new THREE.Vector3(), len: 10, enemy: null, beam: null })); this.hex = p.hex || H.pal.glow; }
  usesTrigger() { return true; }
  get swinging() { return this.lines.some((L) => L.on && L.attached && !L.enemy); }
  drop(L) { if (L.beam) { L.beam.release(); L.beam = null; } L.on = L.attached = false; L.enemy = null; }
  cleanup() { for (const L of this.lines) this.drop(L); }
  fire(i) {
    const g = this.g, w = g.rig.hands[i], L = this.lines[i], range = this.p.range || 90; this.drop(L); const o = w.rpos, d = w.dir;
    const wh = g.collision.raycast(o.x, o.y, o.z, d.x, d.y, d.z, range), eh = this.p.grab !== false ? g.enemies.rayHit(o.x, o.y, o.z, d.x, d.y, d.z, wh ? wh.t : range, 0.5) : null;
    let pt = null, en = null; if (eh) { en = eh.enemy; pt = en.pos; } else if (wh && wh.t > 1.5) pt = _a.set(wh.x, wh.y, wh.z);
    if (!pt && g.settingsAim()) { _u.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize(); _w.crossVectors(d, _u); let best = -1e9;
      for (let ring = 1; ring <= 4 && !pt; ring++) for (let k = 0; k < 8; k++) { const tn = Math.tan(ring * 4 * Math.PI / 180), ph = k * Math.PI / 4; _b.copy(d).addScaledVector(_u, Math.cos(ph) * tn).addScaledVector(_w, Math.sin(ph) * tn).normalize(); const h = g.collision.raycast(o.x, o.y, o.z, _b.x, _b.y, _b.z, range); if (h && h.t > 6) { const s = -ring * 10 + clamp(h.y - g.player.c.y, -5, 40) * 0.5; if (s > best) { best = s; _c.set(h.x, h.y, h.z); } } }
      if (best > -1e9) pt = _c; }
    if (!pt) { g.sfx.play('deny', null, 0.25); g.fx.flashBeam(w.pos, _a.copy(o).addScaledVector(d, 20), 0.01, this.hex, 0.12); return; }
    L.on = true; L.attached = false; L.t = 0; L.dur = clamp(o.distanceTo(pt) / 240, 0.045, 0.4); L.anchor.copy(pt); L.enemy = en; L.beam = g.fx.beam(); g.sfx.play('web', w.pos, 0.6, this.p.pitch || 1); g.input.pulse(i, 0.5, 50); Save.bump('swings');
  }
  release(i) {
    const g = this.g, L = this.lines[i], P = g.player, w = g.rig.hands[i], en = L.enemy, wasLine = L.attached && !en;
    if (en && L.attached && en.alive) { const sp = w.rel.length(); if (!en.heavy && sp > 2.5) { _a.copy(w.rel).normalize(); en.throwAt(_a.multiplyScalar(clamp(sp * 2.4, 14, 42)), 40 * this.H.pow({ slot: 0 })); g.sfx.play('whoosh', en.pos, 0.8); } else en.stunFor(1.4); }
    this.drop(L); if (wasLine && !this.swinging) { const sp = P.vel.length(); if (sp > 8) { P.vel.multiplyScalar(1.07); if (P.vel.y > 1) P.vel.y += 1.8; g.sfx.play('whoosh', null, clamp(sp / 40, 0.2, 0.7), 0.9 + sp / 100); } }
  }
  tick(dt) {
    const g = this.g, inp = g.input, P = g.player;
    for (let i = 0; i < 2; i++) { const h = inp.hands[i], w = g.rig.hands[i], L = this.lines[i]; if (!w.present) { if (L.on) this.release(i); continue; }
      if (h.triggerDown && !P.dead) this.fire(i);
      if (!L.on) continue; if (!h.triggerHeld) { this.release(i); continue; }
      if (L.enemy) { if (!L.enemy.alive) { this.drop(L); continue; } L.anchor.copy(L.enemy.pos); }
      if (!L.attached) { L.t = Math.min(1, L.t + dt / L.dur); if (L.t >= 1) { L.attached = true; L.len = Math.max(this.p.minLen || 4, P.c.distanceTo(L.anchor)); g.sfx.play('webhit', L.anchor, 0.6); g.fx.burst(L.anchor, this.hex, 6, 3, 0.05, 0.3); g.input.pulse(i, 0.6, 60); } }
      _a.copy(w.pos).lerp(L.anchor, L.attached ? 1 : L.t); L.beam.set(w.pos, _a, L.attached ? 0.011 : 0.008, this.hex, 0.95);
      if (L.enemy && L.attached) { const e = L.enemy; e.stunFor(0.25); const k = e.heavy ? 0.25 : 1; _a.copy(w.pos).addScaledVector(w.dir, e.heavy ? 5 : 2.4 + e.radius); _b.copy(_a).sub(e.pos); const d = _b.length(); if (d > 0.05) { e.vel.copy(_b.multiplyScalar(1 / d)).multiplyScalar(Math.min(d * 9, 26 * k)); e.pos.addScaledVector(e.vel, dt); } }
    }
  }
  physics(h) {
    const P = this.g.player, inp = this.g.input, rig = this.g.rig; let active = false;
    for (let i = 0; i < 2; i++) { const L = this.lines[i]; if (!(L.on && L.attached && !L.enemy)) continue; active = true; const w = rig.hands[i];
      _a.copy(L.anchor).sub(w.pos); const dl = _a.length() || 1; _a.multiplyScalar(1 / dl); const pull = -w.rel.dot(_a); if (pull > 1.2 && !P.planted) P.vel.addScaledVector(_a, (pull - 1.2) * (this.p.yank || 9) * h);
      L.len = Math.max(this.p.minLen || 4, Math.min(L.len, P.c.distanceTo(L.anchor) + 0.05));
      if (inp.hands[i].gripHeld && P.handFree(i) && L.len > (this.p.minLen || 4)) { const old = L.len, nl = Math.max(this.p.minLen || 4, old - this.sp('reel', 13) * h); _b.copy(P.c).sub(L.anchor); const d = _b.length() || 1; _b.multiplyScalar(1 / d); const vr = P.vel.dot(_b); _c.copy(P.vel).addScaledVector(_b, -vr); P.vel.copy(_c).multiplyScalar(Math.min(1.03, old / nl)).addScaledVector(_b, vr - 14 * h); L.len = nl; } }
    if (active && P.vel.length() > this.sp('maxSpeed', 50)) P.vel.multiplyScalar(1 - 0.5 * h);
  }
  constrain() {
    const P = this.g.player, rig = this.g.rig;
    for (let it = 0; it < 2; it++) for (const L of this.lines) { if (!(L.on && L.attached && !L.enemy)) continue; _a.copy(P.c).sub(L.anchor); const d = _a.length(); if (d <= L.len || d < 1e-4) continue; _a.multiplyScalar(1 / d); const corr = L.len - d; rig.moveBy(_a.x * corr, _a.y * corr, _a.z * corr); P.c.addScaledVector(_a, corr); const vr = P.vel.dot(_a); if (vr > 0) P.vel.addScaledVector(_a, -vr); }
  }
}

// ------------------------------------------------------------------------------------------------ flight
class FlightKit extends Kit {
  constructor(H, p) { super(H, p); this.flying = false; this.thrust = new THREE.Vector3(); this.mag = 0; this.boost = false; this.depleted = false; this.flameT = 0; }
  tick(dt) {
    const g = this.g, inp = g.input, P = g.player, rig = g.rig, L = inp.left, R = inp.right; const was = this.flying;
    const gripped = (L.grip > 0.5 && P.handFree(0)) || (R.grip > 0.5 && P.handFree(1)); if (this.depleted && P.energy > 18) this.depleted = false; if (P.energy <= 0.5) this.depleted = true;
    this.flying = gripped && !this.depleted && !P.dead; this.thrust.set(0, 0, 0); let nT = 0;
    if (this.flying) { if (Settings.get('flightMode') === 'hands') for (let i = 0; i < 2; i++) { const w = rig.hands[i], h = inp.hands[i]; if (w.present && h.grip > 0.3 && P.handFree(i)) { this.thrust.addScaledVector(w.dir, -h.grip); if (h.grip > 0.85) nT++; } }
      this.thrust.addScaledVector(rig.headDir, L.sy).addScaledVector(rig.headRight, L.sx); this.thrust.y += R.sy * 0.8; const m = this.thrust.length(); this.mag = Math.min(1, m); if (m > 1) this.thrust.multiplyScalar(1 / m);
      this.boost = ((nT === 2 && rig.hands[0].dir.dot(rig.hands[1].dir) > 0.75) || (L.click && !R.click)) && P.energy > 10; }
    else { this.mag = 0; this.boost = false; }
    if (this.flying && !was) { g.sfx.play('whoosh', null, 0.5, 1.2); Save.bump('flights'); }
    g.sfx.ok && g.sfx.loop('thruster', this.flying ? 0.1 + this.mag * 0.3 : 0, 0.8 + this.mag * 0.5 + (this.boost ? 0.4 : 0));
    if (this.flying && this.mag > 0.1) { this.flameT -= dt; if (this.flameT <= 0) { this.flameT = 0.03; for (let i = 0; i < 2; i++) { const w = rig.hands[i]; if (w.present && inp.hands[i].grip > 0.3 && P.handFree(i)) { _c.copy(w.pos).addScaledVector(w.dir, 0.05); g.fx.sparkAt(_c.x, _c.y, _c.z, -w.dir.x * 3 + (Math.random() - 0.5), -w.dir.y * 3 + (Math.random() - 0.5), -w.dir.z * 3 + (Math.random() - 0.5), this.hex, 0.09, 0.25, 0, 2); if (this.p.style !== 'magic') g.fx.puff(_c.x, _c.y, _c.z, -w.dir.x, -w.dir.y, -w.dir.z, 0xcfe8ff, 0.16, 0.45, 2, 0.25); } } } }
  }
  physics(h) {
    const P = this.g.player; if (!this.flying || P.planted) return; P.gravityScale = 0; P.walkEnabled = false;
    const sp = this.sp('speed', 24) * (this.boost ? (this.p.boost || 1.8) : 1); _a.copy(this.thrust); if (this.mag < 0.12) _a.set(0, 0, 0); else { _a.y *= 0.65; _a.multiplyScalar(sp); }
    const k = 1 - Math.exp(-(this.mag < 0.12 ? (this.p.hover || 3.2) : (this.p.accel || 2.4)) * h); P.vel.x += (_a.x - P.vel.x) * k; P.vel.y += (_a.y - P.vel.y) * k; P.vel.z += (_a.z - P.vel.z) * k;
    P.energy -= (this.p.cost ?? 3) * this.mag * (this.boost ? 2.6 : 1) * h; P.maxSpeed = 80;
  }
  cleanup() { this.g.sfx.ok && this.g.sfx.loop('thruster', 0); }
}

// ------------------------------------------------------------------------------------------------ glide + grapple
class GlideKit extends Kit {
  constructor(H, p) { super(H, p); this.G = { on: false, p: new THREE.Vector3(), beam: null, t: 0 }; this.gliding = false; this.cool = 0; }
  usesTrigger(i) { return i === 1; }
  drop() { if (this.G.beam) { this.G.beam.release(); this.G.beam = null; } this.G.on = false; }
  cleanup() { this.drop(); this.g.sfx.ok && this.g.sfx.loop('wind', 0); }
  tick(dt) {
    const g = this.g, inp = g.input, P = g.player, R = inp.right, wr = g.rig.hands[1], G = this.G; this.cool -= dt;
    if (R.triggerDown && wr.present && this.cool <= 0) { const range = this.p.grapple || 70, o = wr.rpos, d = wr.dir; const wh = g.collision.raycast(o.x, o.y, o.z, d.x, d.y, d.z, range);
      if (wh && wh.t > 2) { G.on = true; G.p.set(wh.x, wh.y, wh.z); G.t = 0; G.beam = g.fx.beam(); g.sfx.play('grapple', wr.pos, 0.8); g.input.pulse(1, 0.7, 70); this.cool = 0.5; Save.bump('swings'); } else g.sfx.play('deny', null, 0.25); }
    if (G.on) { if (!R.triggerHeld) this.drop(); else { G.t += dt; G.beam.set(wr.pos, G.p, 0.012, this.hex, 0.9); if (P.c.distanceTo(G.p) < 2.2) { P.vel.y = Math.max(P.vel.y, 0) + 5; P.vel.multiplyScalar(0.55); this.drop(); } } }
    this.gliding = !P.grounded && !P.planted && inp.left.gripHeld && R.gripHeld && P.handFree(0) && P.handFree(1) && !G.on && !P.dead;
    if (this.gliding) { g.sfx.ok && g.sfx.loop('wind', 0.35, 1.2); if (Math.random() < 0.3) g.input.pulse(Math.random() < 0.5 ? 0 : 1, 0.08, 30); } else g.sfx.ok && g.sfx.loop('wind', 0);
  }
  physics(h) {
    const P = this.g.player, G = this.G;
    if (G.on && G.t > 0.05) { _a.copy(G.p).sub(P.c); const d = _a.length(); if (d > 0.01) { _a.multiplyScalar(1 / d); P.vel.lerp(_a.multiplyScalar(this.sp('gspeed', 36)), 1 - Math.exp(-9 * h)); } P.gravityScale = 0; P.walkEnabled = false; }
    else if (this.gliding) { P.gravityScale = 0; P.walkEnabled = false; const f = _b.copy(this.g.rig.headDir); f.y = clamp(f.y, -0.55, 0.35); f.normalize(); _c.copy(f).multiplyScalar(this.sp('glide', 22)); _c.y -= (this.p.sink || 3.6) * (1 - Math.max(0, f.y) * 2); P.vel.lerp(_c, 1 - Math.exp(-1.8 * h)); P.maxSpeed = 60; }
  }
}

// ------------------------------------------------------------------------------------------------ speed
class SpeedKit extends Kit {
  constructor(H, p) { super(H, p); this.pump = 0; this.wallRun = false; this.trailT = 0; }
  loco() { return { jumpMul: 1.3, maxJump: 10, friction: 0.35 }; }
  tick(dt) { const g = this.g, P = g.player; if (P.speed > 12) { this.trailT -= dt; if (this.trailT <= 0) { this.trailT = 0.02; g.fx.trail(P.c, this.hex, 0.35, 0.3); g.fx.sparkAt(P.c.x, P.c.y - 0.6, P.c.z, 0, 0.5, 0, this.hex, 0.08, 0.3, 0, 1); } } g.sfx.ok && g.sfx.loop('wind', clamp((P.speed - 10) / 40, 0, 0.7), 0.8 + P.speed / 50); }
  physics(h) {
    const g = this.g, P = g.player, rig = g.rig; if (P.planted) return;
    // arm pump: hands swinging fore and aft in opposite directions, like a sprinter
    const f = _a.copy(rig.headDir); f.y = 0; if (f.lengthSq() < 1e-4) return; f.normalize();
    const L = rig.hands[0], R = rig.hands[1]; const l = L.present ? L.rel.dot(f) : 0, r = R.present ? R.rel.dot(f) : 0; const opp = l * r < 0 ? 1 : 0.35;
    const e = clamp((Math.abs(l) + Math.abs(r)) * opp - 1.2, 0, 7); this.pump += (e - this.pump) * Math.min(1, h * 8);
    const top = this.sp('top', 42); this.wallRun = P.wall && !P.grounded && P.speed > 10 && this.pump > 0.5;
    if ((P.grounded || this.wallRun) && this.pump > 0.2) { const want = Math.min(top, this.pump * top / 5.5); const vh = Math.hypot(P.vel.x, P.vel.z); if (vh < want) { const add = Math.min(want - vh, this.sp('accel', 26) * h); P.vel.addScaledVector(f, add); } }
    if (this.wallRun) { P.gravityScale = 0.08; const n = P.wallN; const vn = P.vel.dot(n); if (vn < 0) P.vel.addScaledVector(n, -vn); }
    if (P.grounded && P.speed > 6) P.walkEnabled = false; // no skid friction while sprinting
    P.maxSpeed = Math.max(P.maxSpeed, top + 10);
  }
}

// ------------------------------------------------------------------------------------------------ leap (strength)
class LeapKit extends Kit {
  constructor(H, p) { super(H, p); this.stand = 0; this.charge = 0; this.charging = false; this.air = false; }
  loco() { return { jumpMul: 1.5, maxJump: 12 }; }
  tick(dt) {
    const g = this.g, inp = g.input, P = g.player, headY = inp.head.p.y; this.stand = Math.max(headY, this.stand - dt * 0.05); if (this.stand < 1) this.stand = headY;
    const crouched = headY < this.stand - 0.22 || headY < this.stand * 0.82; const both = inp.left.gripHeld && inp.right.gripHeld && P.handFree(0) && P.handFree(1) && !(inp.left.triggerHeld && inp.right.triggerHeld) && !((this.H.noLeapT || 0) > g.time); // (all four held is a charge, not a leap)
    if ((P.grounded || P.planted) && both && crouched) { this.charging = true; this.charge = Math.min(1, this.charge + dt / 0.9); if (Math.random() < 0.5) { g.input.pulse(0, 0.15 + this.charge * 0.4, 30); g.input.pulse(1, 0.15 + this.charge * 0.4, 30); } g.fx.sparkAt(P.c.x + (Math.random() - 0.5), P.floorY + 0.1, P.c.z + (Math.random() - 0.5), 0, 1 + this.charge * 3, 0, this.hex, 0.1, 0.4, 2, 1); }
    else if (this.charging && (!both || !crouched)) { this.charging = false; if (this.charge > 0.25) this.leap(this.charge); this.charge = 0; }
    if (P.grounded) this.air = false;
  }
  leap(k) { const g = this.g, P = g.player, d = _a.copy(g.rig.headDir); const up = clamp(d.y + 0.55, 0.35, 0.95); d.y = 0; d.normalize(); const pw = this.sp('leap', 30) * (0.45 + k * 0.55);
    P.vel.copy(d).multiplyScalar(pw * Math.sqrt(1 - up * up)).setY(pw * up); P.clearContacts(); this.air = true; this.H.landing = { dmg: (this.p.land || 60) * k, radius: (this.p.radius || 6) * (0.6 + k * 0.4), el: this.p.el, a: { slot: 0 } };
    g.sfx.play('stomp', null, 0.9, 1.2); g.fx.ring(_b.copy(P.c).setY(P.floorY + 0.05), _c.set(0, 1, 0), this.hex, 4, 0.4); g.player.shake = 0.3; }
  physics() { const P = this.g.player; if (this.air && P.vel.y < 0) P.gravityScale = 1.15; }
}

// ------------------------------------------------------------------------------------------------ crawl
class CrawlKit extends Kit {
  loco() { return { cling: true, jumpMul: 1.3, maxJump: 9 }; }
  onLaunch(v) { const P = this.g.player; if (v > 3 && P.contacts.some((c) => c.surf === 2)) { P.vel.multiplyScalar(1.25); } }
}

// ------------------------------------------------------------------------------------------------ blink
class BlinkKit extends Kit {
  constructor(H, p) { super(H, p); this.charges = p.charges || 3; this.t = 0; }
  usesTrigger(i) { return i === 0 && this.g.input.left.gripHeld; }
  tick(dt) { const g = this.g, inp = g.input, P = g.player, n = this.p.charges || 3; if (this.charges < n) { this.t += dt; if (this.t >= (this.p.recharge || 2.2)) { this.t = 0; this.charges++; } }
    if (inp.left.gripHeld && inp.left.triggerDown && g.rig.hands[0].present) { if (this.charges <= 0) { g.sfx.play('deny', null, 0.3); return; } this.charges--;
      const w = g.rig.hands[0], d = w.dir, o = _a.copy(g.rig.head); const range = this.sp('range', 16); const wh = g.collision.raycast(o.x, o.y, o.z, d.x, d.y, d.z, range); const t = wh ? Math.max(0, wh.t - 1.2) : range;
      g.fx.burst(P.c, this.hex, 16, 4, 0.08, 0.4); _b.copy(d).multiplyScalar(t); g.rig.moveBy(_b.x, _b.y, _b.z); P.c.add(_b); g.rig.resetTracking(); P.clearContacts(); P.vel.set(d.x * 4, Math.max(0, d.y * 4), d.z * 4); g.fx.burst(P.c, this.hex, 16, 4, 0.08, 0.4); g.sfx.play('zap', null, 0.7, 1.6); g.input.pulse(0, 0.6, 50); } }
}

// ------------------------------------------------------------------------------------------------ levitate
class LevitateKit extends Kit {
  constructor(H, p) { super(H, p); this.on = false; }
  tick(dt) { const g = this.g, inp = g.input, P = g.player; this.on = !P.planted && inp.left.gripHeld && inp.right.gripHeld && P.handFree(0) && P.handFree(1) && P.energy > 1 && !P.dead;
    if (this.on) { P.energy -= (this.p.cost || 4) * dt; if (Math.random() < 0.4) for (let i = 0; i < 2; i++) { const w = g.rig.hands[i]; g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (Math.random() - 0.5), -0.6, (Math.random() - 0.5), this.hex, 0.07, 0.5, -0.5, 1); } } }
  physics(h) { if (!this.on) return; const g = this.g, P = g.player, rig = g.rig; P.gravityScale = 0; P.walkEnabled = false;
    // swim: pushing the hands through the air moves you the other way
    const sw = this.sp('swim', 0.8); for (let i = 0; i < 2; i++) { const w = rig.hands[i]; if (w.present && w.rel.lengthSq() > 0.6) P.vel.addScaledVector(w.rel, -sw * 4 * h); }
    P.vel.multiplyScalar(Math.max(0, 1 - 0.9 * h)); }
}

// ------------------------------------------------------------------------------------------------ phase
class PhaseKit extends Kit {
  constructor(H, p) { super(H, p); this.cool = 0; this.t = 0; this.v = new THREE.Vector3(); }
  tick(dt) { const g = this.g, inp = g.input, P = g.player; this.cool -= dt;
    if (this.cool <= 0 && !P.dead) for (let i = 0; i < 2; i++) { const w = g.rig.hands[i]; if (!w.present || !inp.hands[i].gripHeld || !P.handFree(i)) continue; const sp = w.rel.length();
      if (sp > 3.4) { this.cool = this.p.cd || 1.2; this.t = 0.22; this.v.copy(w.rel).normalize().multiplyScalar(this.sp('dash', 10) / 0.22); P.invuln = Math.max(P.invuln, 0.3); g.sfx.play('smoke', null, 0.7, 1.4); g.fx.burst(P.c, this.hex, 16, 3, 0.1, 0.5); g.input.pulse(i, 0.6, 60); break; } } }
  physics(h) { const g = this.g, P = g.player; if (this.t <= 0) return; this.t -= h; P.vel.copy(this.v); P.gravityScale = 0; P.walkEnabled = false; g.fx.trail(P.c, this.hex, 0.4, 0.3);
    g.enemies.inRadius(P.c, 1.2, (e) => { if (!this.hit || !this.hit.has(e)) { (this.hit ||= new Set()).add(e); e.stunFor(0.8); } }); if (this.t <= 0) { P.vel.multiplyScalar(0.35); this.hit = null; } }
}

// ------------------------------------------------------------------------------------------------ bounce
class BounceKit extends Kit {
  loco() { return { jumpMul: 1.35, maxJump: 9.5, bounce: this.p.wall || 0.75 }; }
  onImpact(v, ny) { const P = this.g.player; if (ny > 0.6 && v > 6) { P.vel.y = v * (this.p.restitution || 0.72); this.g.sfx.play('land', null, clamp(v / 20, 0.2, 0.7), 1.6); this.g.input.pulse(0, 0.4, 40); this.g.input.pulse(1, 0.4, 40); } }
}

// ------------------------------------------------------------------------------------------------ surf
class SurfKit extends Kit {
  loco() { return { friction: (this.p.friction || 0.15) / 4, jumpMul: 1.3, maxJump: 9.5 }; }
  tick(dt) { const g = this.g, P = g.player; if (P.grounded && P.speed > 5 && Math.random() < 0.6) g.fx.sparkAt(P.c.x, P.floorY + 0.05, P.c.z, 0, 0.3, 0, this.hex, 0.12, 0.8, 0, 0.5); }
}

export const KITS = { swing: SwingKit, flight: FlightKit, glide: GlideKit, speed: SpeedKit, leap: LeapKit, crawl: CrawlKit, blink: BlinkKit, levitate: LevitateKit, phase: PhaseKit, bounce: BounceKit, surf: SurfKit, none: Kit };
export const KIT_TEXT = {
  swing: ['Triggers: shoot a line from each wrist and swing', 'Grip: reel in. Yank your arm back to haul yourself in'], flight: ['Squeeze the grips and aim your palms: thrust comes out of your hands', 'Both palms the same way: boost'],
  glide: ['Both grips in the air: glide', 'Right trigger: grapple and zip to it'], speed: ['Pump your arms like a sprinter to run at huge speed', 'Fast enough and you run along walls'],
  leap: ['Crouch for real while squeezing both grips, then let go: giant leap', 'Land hard: shockwave'], crawl: ['Your hands stick to any wall or ceiling on touch', 'Every pull carries you further'],
  blink: ['Left grip + left trigger: teleport where the left hand points', '3 charges, they refill'], levitate: ['Both grips: float', 'Push the air with your hands to swim through it'],
  phase: ['Squeeze a grip and flick that hand: shadow-dash that way', 'Passes through enemies and stuns them'], bounce: ['Rubbery body: hard landings bounce you back up', 'Longer, stretchy arms'],
  surf: ['Almost no friction: every push carries you far', 'Frost trail under your feet'], none: ['Push, climb and launch with your hands', ''],
};
