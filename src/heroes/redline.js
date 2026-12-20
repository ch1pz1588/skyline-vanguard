// REDLINE - a runaway engine. His head is a firebox, shut by a round limiter plate; what he fires comes out of it, where he is looking.
// The moves are the player's brief for this hero (0.15), word for word where it gives controls:
//   Hand beside your ear + Trigger          Energy Burst: one quick red-orange burst per pull, straight down your line of sight.
//   Hand beside your ear + Trigger + Grip   Continuous Beam: burns whatever it touches for as long as you hold both. It uses the heat
//                                           meter (the hero's energy): it stops at zero and refills when the beam is off.
//                                           In the air it is a jet: it pushes you the opposite way to where you look.
//   Reach to the plate on your face, hold Grip + Trigger, pull your hand away
//                                           Unleashed (ultimate, when charged): the plate really comes off in your hand and a huge
//                                           beam pours out where you look until it burns out. Then the plate goes back on.
// "Beside your ear" and "at the plate" are measured on the in-game hand against the in-game head (T.redline). Either hand works.
// The look is this game's own (rig.js: the 'engine' head and buildLimiter): the brief's look was another company's character.
import * as THREE from 'three';
import { Hero } from './base.js';
import { T } from '../config/tuning.js';
import { strike } from './powers.js';
import { buildLimiter, modelVisor } from './rig.js';
import { Save } from '../core/save.js';

const C = T.redline;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const HOT = 0xffb27a, RAD = Math.PI / 180; // the white-hot middle of everything he fires

/** The mark that shows where you are looking (only you see it): a broken ring with a dot. */
let RET = null;
function reticleTexture() {
  if (RET || typeof document === 'undefined') return RET; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.strokeStyle = '#ffffff'; c.lineWidth = 9; c.lineCap = 'round';
  for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(64, 64, 46, k * 1.5708 + 0.2, k * 1.5708 + 1.37); c.stroke(); } c.lineWidth = 7; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(64 + dx * 6, 64 + dy * 6); c.lineTo(64 + dx * 17, 64 + dy * 17); c.stroke(); } // (the player's drawing: a ring in four pieces round a small cross)
  RET = new THREE.CanvasTexture(cv); RET.colorSpace = THREE.SRGBColorSpace; return RET;
}

/** The picture of the Unleashed beam as you see it from inside (0.16.3): white-hot in the middle of your view, red-orange out to its edges, with streaks running outward. */
let WASH = null;
function washTexture() {
  if (WASH || typeof document === 'undefined') return WASH; const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), g = c.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgb(255,250,235)'); g.addColorStop(0.066, 'rgb(255,236,190)'); g.addColorStop(0.16, 'rgb(255,150,70)'); g.addColorStop(0.33, 'rgb(235,70,24)'); g.addColorStop(0.55, 'rgb(170,34,10)'); g.addColorStop(1, 'rgb(120,20,6)'); c.fillStyle = g; c.fillRect(0, 0, N, N);
  c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 46; k++) { const a = k * 2.399, r0 = 18 + (k * 37 % 40), r1 = 128, w = 1 + (k % 3); c.strokeStyle = `rgba(255,${150 + (k * 29 % 90)},${70 + (k * 13 % 60)},${0.1 + (k % 4) * 0.035})`; c.lineWidth = w; c.beginPath(); c.moveTo(N / 2 + Math.cos(a) * r0, N / 2 + Math.sin(a) * r0); c.lineTo(N / 2 + Math.cos(a) * r1, N / 2 + Math.sin(a) * r1); c.stroke(); }
  WASH = new THREE.CanvasTexture(cv); WASH.colorSpace = THREE.SRGBColorSpace; return WASH;
}

const _f3 = new THREE.Vector3(), _upY = new THREE.Vector3(0, 1, 0);
export class Redline extends Hero {
  get ultHint() { return 'reach to your visor, grip + trigger, pull'; }
  get customUlt() { return true; } // pulling the plate off replaces the shared hold-Y ultimate
  locoParams() { return { jumpMul: 1.1, maxJump: 7 }; }
  handPose(i) { return this.limHand === i ? 'grip' : this.grab === i ? 'claw' : null; }
  constructor(g) {
    super(g, 'redline');
    this.near = [false, false]; this.atFace = [false, false]; this.burstT = 0; this.shots = 0; this.beaming = false; this.beamHand = -1; this.beam = null; this.core = null; this.tickT = 0; this.locked = false; this.idleT = 9; this.beamTime = 0; this.jetting = false;
    this.grab = -1; this.grabAt = new THREE.Vector3(); this.pulled = 0; this.unleashT = 0; this.limHand = -1; this.unleashes = 0; this.heat = 0; this.fxT = 0; this.denyT = 0;
    this.aim = { o: new THREE.Vector3(), p: new THREE.Vector3(), d: new THREE.Vector3(), t: 40, enemy: null, onRay: false, wall: false };
    const model = this.spec.look && this.spec.look.model; this.heldLim = (model && modelVisor(model)) || buildLimiter(this.spec); this.heldLim.visible = false; this.ret = null; this.wash = null; // (his model's own visor, or the built-in plate)
  }
  get unleashed() { return this.unleashT > 0; }
  /** His display is IN the visor: with the visor off (Unleashed) there is no display at all, not even the crosshair (0.16.2). */
  hudOff() { return this.unleashed && this.def.hud === 'optic'; }
  /** Bit 4: the limiter plate is off his face (the mirror and other players hide it and show the blazing core). */
  propBits() { return this.unleashed ? 4 : 0; }
  enter() {
    super.enter(); const wt = washTexture(); if (wt && !this.wash) { this.wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: wt, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); this.wash.renderOrder = 41; this.wash.frustumCulled = false; this.wash.visible = false; this.g.scene.add(this.wash); }
    const tex = reticleTexture(); if (tex && !this.ret) { this.ret = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: this.pal.glow, transparent: true, depthTest: false, depthWrite: false, fog: false })); this.ret.renderOrder = 40; this.ret.visible = false; this.ret.layers.set(0); this.g.scene.add(this.ret); }
  }
  cleanup() {
    this.stopBeam(); this.endUnleash(true); if (this.wash) { this.wash.parent && this.wash.parent.remove(this.wash); this.wash.geometry.dispose(); this.wash.material.dispose(); this.wash = null; } if (this.ret) { this.ret.parent && this.ret.parent.remove(this.ret); this.ret.material.dispose(); this.ret = null; } this.g.sfx.ok && this.g.sfx.loop('hum', 0);
  }
  /** Where hand i is against the head: [beside the ear, at the plate on the face]. Measured on the in-game hand and head. */
  zones(i) {
    const g = this.g, rig = g.rig, w = rig.hands[i]; if (!w.present) return [false, false]; _a.copy(g.player.handVis ? g.player.handVis(i) : w.pos).sub(rig.head);
    const d = _a.length(), side = Math.abs(_a.dot(rig.headRight)), front = _a.dot(rig.headDir), up = _a.dot(rig.headUp);
    return [d < C.earDist && side > C.earSide && front < C.earFront && Math.abs(up) < C.earUp, d < C.faceDist && front > C.faceFront && side < C.faceSide && Math.abs(up) < C.faceUp];
  }
  /** Where you are looking: from the plate, straight along your gaze, to the first wall or enemy. A.o is where shots are drawn from (just under your eyes, so you see them leave). */
  aimGaze(range, width = 0.3) {
    const g = this.g, rig = g.rig, A = this.aim, d = A.d.copy(rig.headDir), h = rig.head, col = g.collision;
    const wh = col.raycast(h.x, h.y, h.z, d.x, d.y, d.z, range), eh = g.enemies.rayHit(h.x, h.y, h.z, d.x, d.y, d.z, wh ? wh.t : range, width);
    A.enemy = eh ? eh.enemy : null; A.onRay = !!eh; A.wall = !!wh && !eh; A.t = eh ? eh.t : wh ? wh.t : range; A.p.copy(h).addScaledVector(d, A.t);
    A.o.copy(h).addScaledVector(rig.headUp, -0.1).addScaledVector(d, 0.3); return A;
  }

  tick(dt) {
    const g = this.g, inp = g.input, P = g.player, rig = g.rig, glow = this.pal.glow;
    const free = (i) => rig.hands[i].present && !(P.hooked && P.hooked(i)) && !(g.spirits && g.spirits.holding(i));
    this.burstT -= dt; this.denyT -= dt; let wantBeam = -1, aiming = false;
    for (let i = 0; i < 2; i++) { const z = free(i) ? this.zones(i) : [false, false]; this.near[i] = z[0]; this.atFace[i] = z[1]; }
    // ---- Unleashed: take hold of the plate (hand at your face, grip + trigger, ultimate charged), then pull it away
    if (!this.unleashed) {
      if (this.grab >= 0) { const i = this.grab, h = inp.hands[i];
        if (!h.gripHeld || !h.triggerHeld || !free(i) || P.ult < 100) this.grab = -1; // let go: nothing happens
        else { this.pulled = _a.copy(P.handVis ? P.handVis(i) : rig.hands[i].pos).sub(rig.head).sub(this.grabAt).length(); this.heat = Math.max(this.heat, 0.5 + 0.5 * Math.min(1, this.pulled / C.pullDist)); g.input.pulse(i, 0.25 + 0.5 * Math.min(1, this.pulled / C.pullDist), 30); if (this.pulled >= C.pullDist) this.unleash(i); } }
      else for (let i = 0; i < 2; i++) { const h = inp.hands[i]; if (!this.atFace[i] || !h.gripHeld || !h.triggerHeld || !(h.gripDown || h.triggerDown)) continue;
        if (P.ult >= 100) { this.grab = i; this.grabAt.copy(P.handVis ? P.handVis(i) : rig.hands[i].pos).sub(rig.head); this.pulled = 0; this.grabs = (this.grabs || 0) + 1; g.sfx.play('clank', rig.head, 0.5, 1.3); g.input.pulse(i, 0.7, 60); g.hud && g.hud.toast('PULL IT OFF!', glow, 1.2); }
        else if (this.denyT <= 0 && !this.near[i]) { this.denyT = 1.5; g.sfx.play('deny', null, 0.3); g.hud && g.hud.toast('ULTIMATE NOT CHARGED', 0xff6b6b, 0.9); } break; }
    }
    // ---- bursts and the beam: a hand beside the ear
    if (this.ultLatch && !inp.hands[0].triggerHeld && !inp.hands[1].triggerHeld && !inp.hands[0].gripHeld && !inp.hands[1].gripHeld) this.ultLatch = false;
    if (!this.unleashed && this.grab < 0 && !this.ultLatch) for (let i = 0; i < 2; i++) { const h = inp.hands[i]; if (!this.near[i]) continue; aiming = true;
      if (h.triggerHeld && h.gripHeld) { if (wantBeam < 0) wantBeam = i; } else if (h.triggerDown && !h.gripHeld && this.burstT <= 0 && !this.beaming) this.fireBurst(i); }
    if (this.locked && P.energy >= C.beamMin) this.locked = false; if (wantBeam < 0) this.needRelease = false; // (after it runs dry you must let go and squeeze again: it does not sputter back on by itself)
    const was = this.beaming; this.beaming = wantBeam >= 0 && !this.locked && !this.needRelease && P.energy > 0.5 && !P.dead; this.beamHand = this.beaming ? wantBeam : -1;
    if (wantBeam >= 0 && !this.beaming && this.denyT <= 0 && !was) { this.denyT = 1.2; g.sfx.play('deny', null, 0.3); g.hud && g.hud.toast('BEAM COOLING DOWN', 0xff6b6b, 0.9); }
    if (this.beaming) { if (!was) { this.beams = (this.beams || 0) + 1; g.sfx.play('cannon', rig.head, 0.5, 1.5); }
      P.energy = Math.max(0, P.energy - C.beamCost * (1 - Math.min(0.5, this.mod('beamEff'))) * dt); this.idleT = 0; this.beamTime += dt; this.runBeam(dt, C.beamRange, C.beamWidth, C.beamDps * (1 + this.mod('beam')), 0.6, wantBeam);
      if (P.energy <= 0.5) { this.locked = true; this.needRelease = true; this.beaming = false; g.hud && g.hud.toast('HEAT METER EMPTY', 0xff6b6b, 1.2); g.sfx.play('deny', null, 0.4); } }
    if (!this.beaming) { this.idleT += dt; if (was && !this.unleashed) this.stopBeam(); }
    // ---- Unleashed: the big beam, for as long as it lasts
    // 0.24: bring the hand that holds the visor back to your face and it goes back on: the Overload stops at once
    if (this.unleashed && this.limHand >= 0) { if (!this.atFace[this.limHand]) this.offFace = true; else if (this.offFace && this.unleashAge > 0.5) { this.cancels = (this.cancels || 0) + 1; g.hud && g.hud.toast('VISOR ON', glow, 0.9); this.endUnleash(false); } }
    if (this.unleashed) { this.unleashAge += dt; this.unleashT -= dt; this.runBeam(dt, C.ultRange, C.ultWidth, C.ultDps, 1, this.limHand); P.invuln = Math.max(P.invuln, 0.2); if (this.unleashT <= 0) this.endUnleash(false); }
    this.airT = P.grounded || P.planted ? 0 : (this.airT || 0) + dt; this.jetting = (this.beaming || this.unleashed) && this.airT > 0.12; // (properly off the ground, not a one-frame hop)
    // ---- the mark where you are looking, the plate's glow, the hum
    const firing = this.beaming || this.unleashed; this.heat += ((firing ? 1 : aiming ? 0.35 : 0) - this.heat) * Math.min(1, dt * (firing ? 14 : 5));
    if (this.ret) { const show = (aiming || firing || this.grab >= 0 || this.def.hud === 'optic') && !P.dead && !g.menuOpen && !this.hudOff(); // (with his own display the crosshair is always up)
      this.ret.visible = show; if (show) { const A = firing ? this.aim : this.aimGaze(C.burstRange); const t = Math.max(1.5, A.t - 0.05); this.ret.position.copy(rig.head).addScaledVector(rig.headDir, t); const sc = (firing ? 0.095 : aiming ? 0.085 : 0.075) * t; this.ret.scale.set(sc, sc, 1); this.ret.material.color.setHex(A.enemy ? 0xffffff : glow); this.ret.material.rotation = firing ? this.ret.material.rotation + dt * 6 : 0; } }
    g.sfx.ok && g.sfx.loop('hum', firing ? (this.unleashed ? 0.9 : 0.5) : 0, this.unleashed ? 0.7 : 1.5);
    const hl = this.heldLim.userData.glow; if (hl) hl.material.opacity = this.unleashed ? 0.25 : 0;
  }
  /** Is enemy e inside a window of your view (half-angles in degrees, to the side and up or down), near enough, and not behind a wall? Its own size counts. */
  inView(e, haz, hel, range) {
    const rig = this.g.rig, h = rig.head; let inside = false;
    for (let k = 0; k < e.nSph && !inside; k++) { const s = e.sph[k]; _a.set(s.x - h.x, s.y - h.y, s.z - h.z); const f = _a.dot(rig.headDir); if (f <= 0.2) continue; const r = _a.dot(rig.headRight), u = _a.dot(rig.headUp), dist = _a.length(); if (dist > range + s.r) continue;
      const m = Math.asin(Math.min(1, s.r / dist)) / RAD; inside = Math.abs(Math.atan2(r, f)) / RAD <= haz + m && Math.abs(Math.atan2(u, Math.hypot(f, r))) / RAD <= hel + m; }
    return inside && this.g.collision.clear(h.x, h.y, h.z, e.pos.x, e.pos.y, e.pos.z);
  }
  /** Is any part of enemy e inside the beam: within r of the line from h along d, up to len (where the beam stops on a wall)? */
  inBeam(e, h, d, len, r) {
    for (let k = 0; k < e.nSph; k++) { const s = e.sph[k]; _a.set(s.x - h.x, s.y - h.y, s.z - h.z); const t = Math.min(len, Math.max(0, _a.dot(d))); if (_a.addScaledVector(d, -t).length() <= r + s.r) return true; }
    return false;
  }
  /** One Energy Burst from hand i's pull: a fast bolt from the plate to the point you are looking at (bending onto an enemy just beside it when aim assist is on). */
  fireBurst(i) {
    const g = this.g, A = this.aimGaze(C.burstRange), glow = this.pal.glow; _d.copy(A.p).sub(A.o);
    // 0.19: the burst flies where you are looking. It never locks on. Only a near miss is helped: if your line of sight passes within
    // assistDeg of an enemy's body, the bolt bends toward it by at most that much
    if (!A.onRay) { let tgt = null, bestA = 1e9; for (const e of g.enemies.list) { if (!e.alive || e.passive || !this.inView(e, C.assistDeg, C.assistDeg, C.burstRange)) continue; const a = _c.copy(e.pos).sub(g.rig.head).angleTo(A.d); if (a < bestA) { bestA = a; tgt = e; } }
      if (tgt) { _c.copy(tgt.pos).sub(A.o).normalize(); _d.normalize(); const ang = _d.angleTo(_c); if (ang > 1e-4) _d.lerp(_c, Math.min(1, C.assistDeg * RAD / ang)); this.snapped = (this.snapped || 0) + 1; } }
    _d.normalize(); _b.copy(_d).multiplyScalar(C.burstSpeed);
    g.projectiles.fire({ kind: 'pulse', pos: A.o, vel: _b, dmg: C.burstDamage * this.dmgMul() * (1 + this.mod('burst')), life: C.burstRange / C.burstSpeed + 0.1, hex: glow, knock: 2, scale: 1.7, tag: 'burst', onHit: (e, p) => this.splash(p, !!e) });
    this.burstT = C.burstGap * (1 - Math.min(0.45, this.mod('rate'))); this.shots++; this.heat = 1; this.startCd('burst', this.burstT);
    g.sfx.play('zap', g.rig.head, 0.6, 1.25); g.sfx.play('shot', g.rig.head, 0.35, 1.6); g.fx.flash(A.o, HOT, 0.22, 0.05); g.fx.flash(A.o, glow, 0.4, 0.08); g.fx.flashBeam(A.o, _c.copy(A.o).addScaledVector(_d, Math.min(6, A.t)), 0.02, HOT, 0.05); g.input.pulse(i, 0.6, 45);
  }
  splash(p, onEnemy) {
    const fx = this.g.fx, glow = this.pal.glow; _c.copy(this.g.rig.head).sub(p).normalize(); fx.ring(p, _c, glow, onEnemy ? 1.2 : 0.8, 0.22); fx.flash(p, HOT, onEnemy ? 1.6 : 1, 0.08); fx.burst(p, glow, onEnemy ? 12 : 7, 7, 0.06, 0.3); this.g.sfx.play('blast', p, onEnemy ? 0.7 : 0.4, onEnemy ? 1.1 : 1.35);
  }
  /** A frame of beam (the Continuous Beam or the Unleashed one): draw it from the plate to what you are looking at, burn everything along it every beamTick. */
  runBeam(dt, range, width, dps, shake, hand) {
    const g = this.g, fx = g.fx, glow = this.pal.glow, A = this.aimGaze(range, 0.05), big = width > 0.5, d = A.d, h = g.rig.head;
    // (the beam goes on through enemies to the wall behind them: everything in its path burns)
    const wh = g.collision.raycast(h.x, h.y, h.z, d.x, d.y, d.z, range), len = wh ? wh.t : range, end = _e.copy(h).addScaledVector(d, len);
    if (big) { // Unleashed is ONE laser, and you are inside it: it fills your whole view (white-hot in the middle, red-orange to the edges). No separate beams. It is drawn wide enough (70 degrees to its edge) that its corners never come into view as it turns
      // 0.27.4: it is drawn as ONE real beam now, like the Continuous Beam but far bigger: a thin white root out of the visor, then the full beam
      // from ultNear metres ahead to wherever you are looking. (The red wash that filled the whole view read as many rays, not one laser: it is off)
      if (!this.beam) { this.beam = fx.beam(); this.core = fx.beam(); } if (!this.root) this.root = fx.beam();
      // (in your own view the big beam starts a little below your line of sight and runs to the point you are looking at, so you see it as a beam
      // going out ahead of you; drawn dead along your eye line you would be inside it and see nothing. Other players get the true line, from the visor)
      { const fl = 0.92 + Math.random() * 0.16, o3 = _f3.copy(A.o).addScaledVector(d, Math.min(C.ultNear, len * 0.5)).addScaledVector(g.rig.headUp || _upY, -(width * 0.5 + 0.22)); this.root.set(A.o, o3, 0.09 * fl, HOT, 0.95); this.beam.set(o3, end, width * 0.5 * fl, glow, 0.82); this.core.set(o3, end, width * 0.2 * fl, HOT, 0.95); }
      this.netT = (this.netT || 0) - dt; if (this.netT <= 0) { this.netT = 0.1; fx.netBeam(h, end, C.ultWidth * 0.5, glow); fx.netBeam(h, end, C.ultWidth * 0.2, HOT); } const w = null; if (this.wash) this.wash.visible = false; if (w) { const t = (this.washT = (this.washT || 0) + dt), k = 7 * (1 + 0.05 * Math.sin(t * 31) + 0.03 * Math.sin(t * 53)); w.visible = true; w.position.copy(h).addScaledVector(d, 1.3); w.quaternion.copy(g.rig.headQ); w.rotateZ(t * 1.7); w.scale.set(k, k, 1); w.material.opacity = 0.82 + 0.12 * Math.sin(t * 40); }
    } else {
    if (!this.beam) { this.beam = fx.beam(); this.core = fx.beam(); }
    // (the ordinary beam is drawn from just under your eyes, so you look along it)
    const flick = 0.85 + Math.random() * 0.3; this.beam.set(A.o, end, width * 0.5 * flick, glow, 0.85); this.core.set(A.o, end, width * 0.2 * flick, HOT, 0.95); }
    const from = A.o;
    this.fxT -= dt; if (this.fxT <= 0) { this.fxT = big ? 0.05 : 0.07; fx.flash(A.o, glow, big ? 0.8 : 0.35, 0.07);
      if (wh || A.enemy) { const p = A.enemy && !big ? A.p : end; fx.flash(p, HOT, big ? 3.2 : 1.1, 0.1); fx.sparkAt(p.x, p.y, p.z, (Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8, glow, big ? 0.16 : 0.09, 0.4); if (Math.random() < (big ? 0.7 : 0.3)) fx.puff(p.x, p.y, p.z, 0, 1.2, 0, 0x5a4a44, big ? 1.4 : 0.6, 0.9, 2, 0.4); if (big && wh && Math.random() < 0.35) { fx.debrisAt(end, 0x6a6a72, 5, 7, end.y - 0.5); fx.ring(end, _c.copy(d).negate(), glow, 2.6, 0.3); } } }
    g.input.pulse(0, big ? 0.8 : hand === 0 ? 0.45 : 0.12, 30); g.input.pulse(1, big ? 0.8 : hand === 1 ? 0.45 : 0.12, 30);
    this.tickT -= dt; if (this.tickT > 0) return; this.tickT = C.beamTick; const dmg = dps * C.beamTick * this.dmgMul(); let n = 0;
    // what burns: everything inside the six-sided box of his display (the beam), or inside the frame round the whole view (Unleashed), that no wall hides
    const haz = big ? C.fovAz : C.boxAz, hel = big ? C.fovEl : C.boxEl, o2 = _b.copy(from);
    // 0.20, Optic Overload: the longer an enemy stays in the big beam the harder it burns (from ultFrom of the base damage up to ultRampMax over about 4 s), and it is shoved back hard. Leaving the beam resets it
    const X = this.expo || (this.expo = new Map()), seen = this.expoSeen = (this.expoSeen || 0) + 1;
    // (0.27.3: the Continuous Beam is ONE laser. It burns what is actually inside the beam, along the line you are looking down, and nothing else:
    // before, everything inside the display's box burned and a thin extra laser was drawn out to each of them, which looked like several lasers locking on)
    const hitR = big ? width * 0.5 + 0.35 : Math.max(C.beamHitR || 0.32, width * 0.5);
    for (const e of g.enemies.list) { if (!e.alive || !this.inBeam(e, h, d, len, hitR)) continue; let k = 1; if (big) { const x = X.get(e), t = x && x.seen === seen - 1 ? x.t + C.beamTick : 0; X.set(e, { t, seen }); k = Math.min(C.ultRampMax, C.ultFrom + C.ultRamp * t); this.rampK = k; }
      if (strike(this, e, dmg * k, e.pos, null, { knock: big ? _c.copy(d).multiplyScalar(C.ultKnock).setY(Math.max(d.y * C.ultKnock, 1.5)) : null }) > 0) { n++; this.burned = (this.burned || 0) + 1; fx.flash(e.pos, glow, big ? 1.5 : 0.7, 0.1); } }
    if (n && !big) g.sfx.play('hit', A.p, 0.25, 1.6);
  }
  stopBeam() { if (this.beam) { this.beam.release(); this.core.release(); this.beam = this.core = null; } if (this.root) { this.root.release(); this.root = null; } }
  /** The size of the Unleashed laser in your view, in degrees from the middle to its edge. */
  washHalfAngle() { const w = this.wash; return w && w.visible ? Math.atan2(w.scale.x / 2, 1.3) * 180 / Math.PI : 0; }
  /** The plate comes off in hand i: the ultimate starts. */
  unleash(i) {
    const g = this.g, P = g.player, rig = g.rig, glow = this.pal.glow; this.grab = -1; this.stopBeam(); this.beaming = false; P.ult = 0; this.unleashT = C.ultTime + this.mod('unleash'); this.limHand = i; this.offFace = false; this.unleashAge = 0; this.unleashes++; this.tickT = 0; Save.bump && Save.bump('ults');
    const s = i === 0 ? -1 : 1; this.hands[i].mesh.add(this.heldLim); this.heldLim.position.set(-s * 0.045, 0.02, 0.0); this.heldLim.rotation.set(0, s * Math.PI / 2, 0); this.heldLim.visible = true;
    _a.copy(rig.head).addScaledVector(rig.headDir, 0.4); g.fx.flash(_a, 0xffffff, 3.5, 0.16); g.fx.flash(_a, glow, 6, 0.3); g.fx.ring(_a, rig.headDir, glow, 5, 0.45); g.fx.ring(_a, rig.headDir, HOT, 2.5, 0.3); g.fx.burst(_a, glow, 26, 9, 0.09, 0.6);
    g.sfx.play('clank', rig.head, 0.9, 0.8); g.sfx.play('ult', null, 0.9); g.sfx.play('roar', rig.head, 0.7, 1.3); g.sfx.play('explosion', rig.head, 0.6, 0.7); g.slowmo(0.25, 0.12); g.input.pulse(0, 1, 260); g.input.pulse(1, 1, 260); g.hud && g.hud.toast('OPTIC OVERLOAD', glow, 1.6); if (this.expo) this.expo.clear();
  }
  /** The beam burns out (or you change form): the plate goes back on. */
  endUnleash(quiet) {
    if (this.wash) this.wash.visible = false; const was = this.unleashT > 0 || this.heldLim.visible; if (was) { this.needRelease = true; this.ultLatch = true; } // (0.24: buttons still held when it ends must be let go before the Blast or the Barrage can fire)
    this.unleashT = 0; this.grab = -1; this.heldLim.visible = false; this.heldLim.parent && this.heldLim.parent.remove(this.heldLim); const i = this.limHand; this.limHand = -1; this.stopBeam(); if (!was || quiet) return;
    const g = this.g; g.sfx.play('clank', g.rig.head, 0.8, 1.1); g.sfx.play('socket', g.rig.head, 0.5, 1.2); _a.copy(g.rig.head).addScaledVector(g.rig.headDir, 0.3); g.fx.ring(_a, g.rig.headDir, this.pal.glow, 0.6, 0.2); if (i >= 0) g.input.pulse(i, 0.8, 90); this.restored = (this.restored || 0) + 1;
  }
  ultEnd() {}
  /** Hits charge the ultimate as usual, except the ultimate's own beam. */
  onHit(enemy, dealt) { if (!this.unleashed) super.onHit(enemy, dealt); }
  // ---- the beam as a jet -------------------------------------------------------------------------------------
  physics(h) {
    const P = this.g.player, d = this.g.rig.headDir, big = this.unleashed;
    // 0.20, Optic Barrage: on the ground the beam shoves you backward (a slide of up to groundPushMax m/s, level with the ground); in the air it is the jet below
    if (this.beaming && !big && !this.jetting) { const l = Math.hypot(d.x, d.z); if (l > 0.2) { const dx = d.x / l, dz = d.z / l, back = -(P.vel.x * dx + P.vel.z * dz); if (back < C.groundPushMax) { P.vel.x -= dx * C.groundPush * h; P.vel.z -= dz * C.groundPush * h; } } return; }
    if (!this.jetting) return;
    P.gravityScale = big ? C.ultGravity : C.jetGravity; P.maxSpeed = 45; P.walkEnabled = false;
    if (big) { P.vel.multiplyScalar(Math.max(0, 1 - 1.2 * h)); return; } // the big beam holds you nearly still in the air
    const along = -P.vel.dot(d); if (along < C.jetMax) P.vel.addScaledVector(d, -C.jetAccel * (1 + this.mod('jet')) * h); // pushed the opposite way to the beam
  }
  /** The heat meter refills when the beam is off (after a moment), faster on the ground. */
  energyRegen(grounded) { if (this.beaming || this.unleashed || this.idleT < C.regenDelay) return 0; return grounded ? C.regenGround : C.regenAir; }
  /** Not enough heat to start the beam. */
  energyLow() { return this.locked; }
  hudMeter() { const P = this.g.player, f = P.energy / P.maxEnergy; return { label: this.unleashed ? `OVERLOAD ${Math.ceil(this.unleashT)}s` : this.locked ? 'Heat: cooling' : `Heat ${Math.round(f * 100)}%`, frac: this.unleashed ? this.unleashT / C.ultTime : f, hex: this.pal.glow }; }
  hudRows() {
    const P = this.g.player;
    return [
      { key: 'Ear+Trig', label: 'Optic Blast', frac: this.cdFrac('burst'), cost: 0 },
      { key: 'Ear+T+G', label: this.beaming ? 'Barrage: on' : this.locked ? 'Barrage: cooling' : 'Optic Barrage', frac: this.locked ? P.energy / C.beamMin : P.energy / P.maxEnergy, cost: 0 },
      { key: 'Face+T+G', label: this.unleashed ? 'Optic Overload!' : this.grab >= 0 ? 'Pull it off!' : 'Pull visor (ult)', frac: this.unleashed ? 1 : P.ult / 100, cost: 0 },
    ];
  }
}
