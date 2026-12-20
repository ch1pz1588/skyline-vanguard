// AETHERION - a legless armoured flier with an energy cannon in each hand. The controls are Mechaman's from HERO x HERO, as its
// tutorial narrates them:
//   Trigger (either hand)          Dual Energy Cannons: that hand turns palm-out and fires on its own (hold to keep firing). Each hand
//                                  has its own crosshair, which only you see: a hexagon floating a couple of metres in front of the palm,
//                                  exactly on the line the shot takes. In the air every shot is three bolts instead of one.
//   Grip, then Trigger (one hand)  Aerial Boost: a short charge, then a launch into the air (and a little forward).
//   Grip, in the air after a boost Hover (the thruster): hold your height. Drains the energy bar, which refills on the ground or after a pause.
//   Hands together, both grips,    Cosmic Missile Barrage: the big crosshair charges; when it turns red, thrust both hands forward.
//   then both triggers             (Keep your hands close together while it charges.)
// Movement on the ground is the shared hand-driven body (game/player.js). The A/B/X buttons and hold-Y are not used by Aetherion.
import * as THREE from 'three';
import { Hero } from './base.js';
import { T } from '../config/tuning.js';
import { Save } from '../core/save.js';
import { strike } from './powers.js';

const C = T.aetherion;
const _fly = new THREE.Vector3(), _fa = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _hf = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const RED = 0xff3b4e, GREY = 0x8a93a6;
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _o = new THREE.Vector3();

/** Crosshair textures (white, tinted per use): a broken hexagon with a centre dot, or the big double hexagon of the barrage. */
let TEX = null;
function reticleTextures() {
  if (TEX || typeof document === 'undefined') return TEX;
  const make = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const hex = (x, r, w, from = 0.16, to = 0.84) => { x.lineWidth = w; for (let k = 0; k < 6; k++) { const a0 = k * Math.PI / 3 - Math.PI / 2, a1 = a0 + Math.PI / 3, p = (a) => [Math.cos(a) * r, Math.sin(a) * r], [ax, ay] = p(a0), [bx, by] = p(a1); x.beginPath(); x.moveTo(ax + (bx - ax) * from, ay + (by - ay) * from); x.lineTo(ax + (bx - ax) * to, ay + (by - ay) * to); x.stroke(); } };
  TEX = {
    hand: make((x) => { x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 6; hex(x, 112, 9, 0.1, 0.9); x.lineWidth = 5; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 - Math.PI / 2; x.beginPath(); x.moveTo(Math.cos(a) * 112, Math.sin(a) * 112); x.lineTo(Math.cos(a) * 98, Math.sin(a) * 98); x.stroke(); } }), // the hexagon, with a notch at each corner
    // the middle of the sight, in its own colours: four white ticks around a broken red square, and a dot dead centre
    dot: make((x) => { x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 5; x.lineWidth = 5; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; x.beginPath(); x.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); x.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); x.stroke(); }
      x.strokeStyle = '#ff4a55'; x.lineWidth = 5; for (let k = 0; k < 4; k++) { x.save(); x.rotate(k * Math.PI / 2); x.beginPath(); x.moveTo(-11, -19); x.lineTo(11, -19); x.stroke(); x.restore(); } x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 4, 0, Math.PI * 2); x.fill(); }),
    lock: make((x) => { hex(x, 100, 12, 0, 1); hex(x, 70, 8, 0.3, 0.7); }),
    big: make((x) => { x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 10; hex(x, 118, 10, 0.08, 0.92); hex(x, 86, 6, 0.22, 0.78); for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 - Math.PI / 2; x.save(); x.rotate(a); x.beginPath(); x.moveTo(0, -60); x.lineTo(-12, -40); x.lineTo(12, -40); x.closePath(); x.fill(); x.restore(); } x.beginPath(); x.arc(0, 0, 9, 0, Math.PI * 2); x.fill(); }),
    fill: make((x) => { x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 - Math.PI / 2; x[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 80, Math.sin(a) * 80); } x.closePath(); x.globalAlpha = 0.35; x.fill(); }),
  };
  return TEX;
}
/** A flat sight that stands in the world facing back along the shot (not a billboard): you line the hand up through it. */
let PLANE = null;
function sight(tex, hex, order = 40) {
  PLANE = PLANE || new THREE.PlaneGeometry(1, 1);
  const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: tex, color: hex, transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  m.renderOrder = order; m.visible = false; m.frustumCulled = false; return m;
}
function sprite(tex, hex, order = 40) {
  const m = new THREE.SpriteMaterial({ map: tex, color: hex, transparent: true, depthTest: false, depthWrite: false, fog: false });
  const s = new THREE.Sprite(m); s.renderOrder = order; s.visible = false; return s;
}

export class Aetherion extends Hero {
  get ultHint() { return 'hands together + all 4'; }
  get customUlt() { return true; } // the four-input barrage replaces the shared hold-Y ultimate
  locoParams() { return { jumpMul: 1.15, maxJump: 7 }; }
  /** Open palms while firing or hovering (the cannons and thrusters are in the palms). */
  handPose(i) { const h = this.g.input.hands[i]; return h.triggerHeld || (this.hovering && h.gripHeld) ? 'spread' : null; }
  /** Firing: the hand bends back at the wrist so its palm faces the target (the cannon is in the palm). */
  palmAim(i) { const g = this.g, h = g.input.hands[i], w = g.rig.hands[i]; return w.present && h.triggerHeld && !h.gripHeld && this.barrageT <= 0 && g.player.handFree(i) ? w.dir : null; }
  /** The mouth of hand i's cannon: the middle of its palm, a little way out along the shot. */
  muzzle(i, out) { const w = this.g.rig.hands[i]; return this.palmPoint(i, w.dir, w.up, out).addScaledVector(w.dir, 0.05); }
  constructor(g) {
    super(g, 'aetherion');
    this.fireT = [0, 0]; this.kick = [0, 0]; this.aim = [0, 1].map(() => ({ o: new THREE.Vector3(), p: new THREE.Vector3(), enemy: null, onRay: false, t: 40 }));
    this.boostCharge = 0; this.boostHand = -1; this.boostLatch = [false, false]; this.thrustT = 0; this.airBoost = false; this.boosts = 0;
    this.hovering = false; this.hoverIdle = 9; this.depleted = false; this.flying = false; this.flameT = 0; this.arcT = 0;
    this.ultCharge = 0; this.ultArmed = false; this.gestT = 0; this.ultWarned = false; this.pushRef = [0, 0]; this.barrageT = 0; this.barrageFire = 0; this.barrageSide = 1; this.barrageN = 0;
    this.locks = []; this.lockT = 0; this.ui = null; this.flew = false; this.dashes = 0; this.landings = 0;
  }
  // ---- crosshairs ---------------------------------------------------------------------------------------
  enter() {
    super.enter(); const tx = reticleTextures(); if (!tx) return; const g = this.g, glow = this.pal.glow;
    // (0.23: enter() also runs on every respawn and mission start. The crosshairs made the last time were left in the scene: 12 lost objects each time)
    if (this.ui) { for (const s of this.uiAll()) { s.parent && s.parent.remove(s); s.material.dispose(); } this.ui = null; }
    this.ui = { hand: [sight(tx.hand, glow), sight(tx.hand, glow)], dot: [sight(tx.dot, 0xffffff, 41), sight(tx.dot, 0xffffff, 41)], big: sprite(tx.big, glow, 42), fill: sprite(tx.fill, glow, 41), locks: [] };
    for (let i = 0; i < C.maxLocks; i++) this.ui.locks.push(sprite(tx.lock, RED, 41));
    for (const s of this.uiAll()) g.scene.add(s);
  }
  uiAll() { const u = this.ui; return [...u.hand, ...u.dot, u.big, u.fill, ...u.locks]; }
  cleanup() {
    if (this.ui) { for (const s of this.uiAll()) { s.parent && s.parent.remove(s); s.material.dispose(); } this.ui = null; }
    this.barrageT = 0; this.hovering = false; this.flying = false; this.thrustT = 0; this.g.sfx.ok && (this.g.sfx.loop('thruster', 0), this.g.sfx.loop('hum', 0));
  }
  /**
   * Where hand i is aiming: straight out of its palm along the way the hand points. A.o = the muzzle, A.t = how far the shot goes before
   * a wall or an enemy, A.p = that point (always on the line: the crosshair never jumps). A.enemy = the enemy on the line, or, with aim
   * assist on, one just off it: shots bend onto it, the crosshair only turns red.
   */
  aimHand(i) {
    const g = this.g, w = g.rig.hands[i], A = this.aim[i], d = w.dir, col = g.collision, o = this.muzzle(i, A.o);
    const wh = col.raycast(o.x, o.y, o.z, d.x, d.y, d.z, C.boltRange), eh = g.enemies.rayHit(o.x, o.y, o.z, d.x, d.y, d.z, wh ? wh.t : C.boltRange, 0.3);
    A.enemy = eh ? eh.enemy : null; A.onRay = !!eh; A.t = eh ? eh.t : wh ? wh.t : C.boltRange; A.p.copy(o).addScaledVector(d, A.t);
    if (!A.enemy && g.settingsAim()) { const e = this.pickEnemy(o, d, C.boltRange, C.aimSnap, true); if (e) A.enemy = e; }
    return A;
  }
  // ---- per frame ----------------------------------------------------------------------------------------
  tick(dt) {
    const g = this.g, inp = g.input, P = g.player, rig = g.rig, L = inp.left, R = inp.right;
    const free = (i) => rig.hands[i].present && P.handFree(i) && !(P.hooked && P.hooked(i)) && !(g.spirits && g.spirits.holding(i));
    const onGround = P.grounded || P.planted;
    if (onGround) { this.airBoost = false; this.boosts = 0; }
    for (let i = 0; i < 2; i++) { if (!inp.hands[i].triggerHeld) this.boostLatch[i] = false; this.fireT[i] -= dt; }
    // ---- the barrage gesture: both grips + both triggers ----
    const all4 = L.gripHeld && R.gripHeld && L.triggerHeld && R.triggerHeld && free(0) && free(1);
    // (your hands must be close together to start it; once it is charging they may drift a little apart)
    const apart = rig.hands[0].present && rig.hands[1].present ? rig.hands[0].pos.distanceTo(rig.hands[1].pos) : 9, together = apart < (this.gestT > 0 ? C.ultTogether * 1.45 : C.ultTogether);
    if (this.barrageT > 0) this.barrageTick(dt);
    else if (all4 && together) this.ultGesture(dt);
    else { this.resetUlt(); if (all4 && !this.apartWarned) { this.apartWarned = true; g.hud && g.hud.toast('BARRAGE: BRING YOUR HANDS TOGETHER', 0xffd24a, 1.6); g.sfx.play('deny', null, 0.3); } }
    if (!all4) this.apartWarned = false;
    // ---- Aerial Boost: grip + trigger on one hand ----
    // (all four held is always the barrage gesture, ready or not: never a surprise boost)
    let bh = -1; if (!all4) for (let i = 0; i < 2; i++) { const h = inp.hands[i]; if (h.gripHeld && h.triggerHeld && free(i) && !this.boostLatch[i]) { bh = i; break; } }
    if (bh >= 0 && this.barrageT <= 0) {
      if (this.boostHand !== bh) { this.boostHand = bh; this.boostCharge = 0; g.sfx.play('charge', rig.hands[bh].pos, 0.35, 1.4); }
      this.boostCharge = Math.min(1, this.boostCharge + dt / (C.boostCharge * (1 - Math.min(0.45, this.mod('charge'))))); this.chargeFx(bh, dt);
      if (this.boostCharge >= 1) this.launch(bh);
    } else { this.boostHand = -1; this.boostCharge = 0; }
    // ---- Hover: hold a grip in the air after a boost ----
    if (this.depleted && P.energy >= C.hoverRestart) this.depleted = false;
    const wantHover = this.airBoost && !onGround && this.barrageT <= 0 && ((L.gripHeld && free(0)) || (R.gripHeld && free(1)));
    const wasHover = this.hovering; this.hovering = wantHover && !this.depleted && P.energy > 0.5 && !P.dead;
    if (this.hovering) { P.energy = Math.max(0, P.energy - (this.thrusting ? C.flyCost : C.hoverCost) * (1 - Math.min(0.6, this.mod('hoverEff'))) * dt); this.hoverIdle = 0; if (P.energy <= 0.5) { this.depleted = true; this.hovering = false; g.hud && g.hud.toast('HOVER ENERGY EMPTY', 0xff6b6b, 1); g.sfx.play('deny', null, 0.4); } }
    else this.hoverIdle += dt;
    if (wantHover && this.depleted && !wasHover && this._emptyNag !== Math.floor(g.time)) this._emptyNag = Math.floor(g.time);
    this.flying = this.hovering || this.thrustT > 0 || this.barrageT > 0;
    // ---- Dual Energy Cannons: trigger alone on a hand (not when its grip is held) ----
    for (let i = 0; i < 2; i++) {
      const h = inp.hands[i]; if (!rig.hands[i].present) continue; this.aimHand(i);
      if (h.triggerHeld && !h.gripHeld && !all4 && this.barrageT <= 0 && free(i) && this.fireT[i] <= 0) { this.fireT[i] = 1 / (C.fireRate * (onGround ? 1 : C.airRate) * (1 + this.mod('rate'))); this.fireBolt(i, onGround ? 1 : 3); } // in the air: three at once
    }
    this.drawCrosshairs(free);
    this.thrusterFx(dt);
  }
  // ---- cannons --------------------------------------------------------------------------------------------
  /** One shot from hand i: n blobs (three in the air) out of the palm, the middle one straight down this hand's crosshair (bending onto an
   *  enemy just beside it when aim assist is on), the others fanned 2 degrees to each side. */
  fireBolt(i, n = 1) {
    const g = this.g, w = g.rig.hands[i], A = this.aim[i], glow = this.pal.glow; _a.copy(A.o); _d.copy(w.dir);
    if (A.enemy && !A.onRay) { _c.copy(A.enemy.pos).sub(_a); if (_c.lengthSq() > 0.25) _d.copy(_c).normalize(); }
    for (let k = 0; k < n; k++) {
      _s.copy(_d).applyAxisAngle(UP, (k - (n - 1) / 2) * 0.035).multiplyScalar(C.boltSpeed);
      g.projectiles.fire({ kind: 'pulse', pos: _a, vel: _s, dmg: C.boltDamage * (n > 1 ? C.airDamage : 1) * this.dmgMul() * (1 + this.mod('bolt')), life: C.boltRange / C.boltSpeed + 0.1, hex: glow, knock: 1.5, scale: 1.5, tag: 'cannon' + i, onHit: (e, p) => this.splash(p, !!e) });
    }
    this.shots = (this.shots || 0) + n; this.kick[i] = 1;
    // the shot you feel: a crack and a thump, a ring of light off the palm, a white flash, a sharp buzz in that hand
    g.sfx.play('repulsor', w.pos, 0.55, i ? 1.04 : 0.96); g.fx.ring(_a, _d, glow, 0.34, 0.14); g.fx.flash(_a, 0xffffff, 0.5, 0.05); g.fx.flash(_a, glow, 0.9, 0.09); g.fx.burst(_a, glow, 5, 3.5, 0.045, 0.14); g.input.pulse(i, 0.55, 45);
  }
  /** A cel-style splash where a cannon shot lands: a ring, a white core flash and electric sparks. */
  splash(p, onEnemy) {
    const fx = this.g.fx, glow = this.pal.glow; _c.copy(this.g.rig.head).sub(p).normalize();
    fx.ring(p, _c, glow, onEnemy ? 1.1 : 0.7, 0.22); fx.flash(p, 0xffffff, onEnemy ? 1.5 : 0.9, 0.08); fx.burst(p, glow, onEnemy ? 10 : 6, 6, 0.06, 0.3);
    this.g.sfx.play('blast', p, onEnemy ? 0.7 : 0.4, onEnemy ? 1 : 1.25);
  }
  // ---- boost and hover --------------------------------------------------------------------------------------
  launch(i) {
    const g = this.g, P = g.player, rig = g.rig;
    if (!this.ready('boost') || P.energy < C.boostCost) { this.boostLatch[i] = true; this.boostCharge = 0; g.sfx.play('deny', null, 0.35); if (P.energy < C.boostCost) g.hud && g.hud.toast('NOT ENOUGH ENERGY TO BOOST', 0xff6b6b, 0.9); return; }
    P.energy -= C.boostCost; this.startCd('boost', C.boostCooldown); this.boostLatch[i] = true; this.boostCharge = 0; this.boostHand = -1;
    _hf.copy(rig.headDir).setY(0); if (_hf.lengthSq() < 1e-4) _hf.set(0, 0, -1); _hf.normalize();
    const up = C.boostUp * (1 + this.mod('speed')), air = this.airBoost && !(P.grounded || P.planted); P.clearContacts();
    // 0.20, Repulsor Flight: a boost while you are already up there throws you forward, the way you are looking (a boost from the ground still goes up)
    if (air) { P.vel.x = _hf.x * C.dashFwd; P.vel.z = _hf.z * C.dashFwd; P.vel.y = Math.max(P.vel.y, C.dashUp); this.dashes++; } else { P.vel.y = Math.max(P.vel.y, 0) + up; P.vel.addScaledVector(_hf, C.boostFwd); }
    this.flew = true;
    this.thrustT = C.thrustTime; this.airBoost = true; this.boosts++; this.depleted = false; Save.bump('flights');
    const w = rig.hands[i]; g.fx.ring(w.pos, _c.set(0, 1, 0), this.pal.glow, 1.6, 0.35); g.fx.flash(w.pos, 0xffffff, 1.6, 0.12); g.fx.burst(w.pos, this.pal.glow, 16, 7, 0.07, 0.4);
    g.fx.puff(P.c.x, P.c.y - 0.5, P.c.z, 0, -2, 0, 0xcfe8ff, 1.2, 0.8, 2.5, 0.4); g.sfx.play('whoosh', null, 1, 1.5); g.sfx.play('cannon', null, 0.4, 2.1); g.input.pulse(0, 0.9, 120); g.input.pulse(1, 0.9, 120); P.shake = Math.max(P.shake || 0, 0.25);
  }
  /** Charging the boost: the hand crackles with electric arcs and buzzes harder as the charge fills. */
  chargeFx(i, dt) {
    const g = this.g, w = g.rig.hands[i], k = this.boostCharge; this.arcT -= dt; if (this.arcT > 0) return; this.arcT = 0.045;
    this.arcs(w.pos, 0.07 + k * 0.06, 2 + Math.round(k * 3)); g.input.pulse(i, 0.15 + k * 0.5, 30);
    if (k > 0.2) g.fx.ring(w.pos, _c.set(0, 1, 0), this.pal.glow, 0.12 + k * 0.18, 0.12);
  }
  /** A few jagged electric arcs around a point. */
  arcs(p, r, n) {
    const fx = this.g.fx; for (let k = 0; k < n; k++) {
      _a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(r * 0.3).add(p); _b.copy(_a);
      for (let s = 0; s < 3; s++) { _c.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(r * 0.9); _b.copy(_a).add(_c); fx.flashBeam(_a, _b, 0.004, s === 1 ? 0xffffff : this.pal.glow, 0.05); _a.copy(_b); }
    }
  }
  /** Thruster flames from the palms while boosting or hovering, and their sound. */
  thrusterFx(dt) {
    const g = this.g, P = g.player, rig = g.rig, on = this.hovering || this.thrustT > 0;
    g.sfx.ok && g.sfx.loop('thruster', on ? (this.thrustT > 0 ? 0.42 : 0.22) : 0, this.thrustT > 0 ? 1.5 : 1.0);
    if (!on) return; this.flameT -= dt; if (this.flameT > 0) return; this.flameT = 0.035;
    for (let i = 0; i < 2; i++) {
      const w = rig.hands[i], h = g.input.hands[i]; if (!w.present || !(h.gripHeld || this.thrustT > 0)) continue;
      _c.copy(w.pos).y -= 0.04; g.fx.sparkAt(_c.x, _c.y, _c.z, (Math.random() - 0.5) * 0.8, -3.5 - Math.random() * 2, (Math.random() - 0.5) * 0.8, this.pal.glow, 0.09, 0.22, 0, 2);
      g.fx.puff(_c.x, _c.y - 0.05, _c.z, (Math.random() - 0.5) * 0.4, -1.4, (Math.random() - 0.5) * 0.4, 0xcfe8ff, 0.16, 0.45, 2, 0.28);
      if (Math.random() < 0.4) g.input.pulse(i, 0.12, 30);
    }
    if (this.hovering && P.energy / P.maxEnergy < 0.25 && Math.random() < 0.3) g.fx.sparkAt(P.c.x, P.c.y, P.c.z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0xffd27a, 0.05, 0.3); // sputtering when low
  }
  /** Passive: energy refills fast while touching the ground and slowly in the air once you stop hovering for a moment. */
  energyRegen(grounded) { if (this.hovering || this.thrustT > 0 || this.barrageT > 0) return 0; return grounded ? C.groundRegen : this.hoverIdle > C.regenDelay ? C.airRegen : 0; }
  // ---- the barrage ------------------------------------------------------------------------------------------
  /** Where the big crosshair is: a few metres ahead along both hands (or your gaze). */
  bigAim(out) {
    const r = this.g.rig, wl = r.hands[0], wr = r.hands[1]; if (wl.present && wr.present) { out.copy(wl.dir).add(wr.dir); if (out.lengthSq() < 0.05) out.copy(r.headDir); out.normalize(); out.lerp(r.headDir, 0.35).normalize(); } else out.copy(r.headDir);
    return out;
  }
  ultGesture(dt) {
    const g = this.g, P = g.player, rig = g.rig; this.gestT += dt;
    if (P.ult < 100) { this.ultCharge = 0; this.ultArmed = false; if (!this.ultWarned && this.gestT > 0.35) { this.ultWarned = true; g.hud && g.hud.toast(`BARRAGE CHARGING: ${Math.floor(P.ult)}% (hit enemies to charge it)`, 0xffd24a, 1.6); g.sfx.play('deny', null, 0.3); } return; }
    const was = this.ultArmed; this.ultCharge = Math.min(1, this.ultCharge + dt / C.ultCharge);
    _hf.copy(rig.headDir).setY(0); if (_hf.lengthSq() < 1e-4) _hf.set(0, 0, -1); _hf.normalize();
    const fwd = (i) => _c.copy(rig.hands[i].pos).sub(rig.head).dot(_hf);
    if (this.ultCharge >= 1) {
      this.ultArmed = true;
      if (!was) { this.pushRef[0] = fwd(0); this.pushRef[1] = fwd(1); g.sfx.play('confirm', null, 0.7, 0.8); g.input.pulse(0, 1, 90); g.input.pulse(1, 1, 90); }
      const f0 = fwd(0), f1 = fwd(1); this.pushRef[0] = Math.min(this.pushRef[0], f0); this.pushRef[1] = Math.min(this.pushRef[1], f1); // (pulling back first is fine)
      if (f0 - this.pushRef[0] > C.pushDist && f1 - this.pushRef[1] > C.pushDist) this.startBarrage();
    } else if (Math.random() < 0.4) { g.input.pulse(0, 0.2 + this.ultCharge * 0.4, 25); g.input.pulse(1, 0.2 + this.ultCharge * 0.4, 25); }
  }
  /** (Called by tools and tests that trigger an ultimate directly; in play the barrage starts from the four-input gesture.) */
  ultimate() { this.startBarrage(); }
  resetUlt() { this.ultCharge = 0; this.ultArmed = false; this.gestT = 0; this.ultWarned = false; }
  startBarrage() {
    const g = this.g, P = g.player; P.ult = 0; this.barrageT = C.ultTime + this.mod('lance'); this.barrageFire = 0; this.barrageN = 0; this.lockT = 0; this.resetUlt();
    P.invuln = Math.max(P.invuln, 0.6); g.sfx.play('ult', null, 1); g.sfx.play('missile', null, 0.9); g.input.pulse(0, 1, 200); g.input.pulse(1, 1, 200); P.shake = Math.max(P.shake || 0, 0.35);
    g.hud && g.hud.toast('COSMIC MISSILE BARRAGE', 0x5cd6ff, 1.4); Save.bump('ults');
  }
  /** Pick targets inside the cone ahead of the big crosshair (nearest to its centre first). */
  lockOn(dir) {
    const g = this.g, o = g.rig.head, cosC = Math.cos(C.lockCone * Math.PI / 180), out = [];
    for (const e of g.enemies.list) { if (!e.alive || e.passive) continue; _c.copy(e.pos).sub(o); const d = _c.length(); if (d > C.lockRange || d < 2) continue; const c = _c.multiplyScalar(1 / d).dot(dir); if (c < cosC) continue; if (!g.collision.clear(o.x, o.y, o.z, e.pos.x, e.pos.y, e.pos.z)) continue; out.push([c, e]); }
    out.sort((x, y) => y[0] - x[0]); this.locks = out.slice(0, C.maxLocks).map((x) => x[1]);
  }
  barrageTick(dt) {
    const g = this.g, rig = g.rig; this.barrageT -= dt; const dir = this.bigAim(_d);
    this.lockT -= dt; if (this.lockT <= 0) { this.lockT = 0.3; this.lockOn(dir); }
    this.barrageFire -= dt; while (this.barrageFire <= 0 && this.barrageT > 0) { this.barrageFire += C.ultRate; this.launchMissile(dir); }
    g.sfx.ok && g.sfx.loop('hum', 0.35, 1.6); if (this.barrageT <= 0) { g.sfx.ok && g.sfx.loop('hum', 0); this.locks = []; }
  }
  launchMissile(dir) {
    const g = this.g, r = g.rig; this.barrageSide = -this.barrageSide; this.barrageN++;
    const o = _a.copy(r.head).addScaledVector(r.headUp, -0.12).addScaledVector(r.headRight, this.barrageSide * 0.42).addScaledVector(r.headDir, 0.35); // out of the shoulder pods, clear of your eyes
    const target = this.locks.length ? this.locks[this.barrageN % this.locks.length] : null;
    if (target && target.alive) _s.copy(target.pos).sub(o).normalize().lerp(dir, 0.4).normalize(); else _s.copy(dir); // out of the pods, already leaning towards its target
    _s.addScaledVector(r.headRight, this.barrageSide * (0.12 + Math.random() * 0.14)).addScaledVector(r.headUp, 0.1 + Math.random() * 0.14).normalize();
    g.projectiles.fire({ kind: 'missile', pos: o, vel: _s.multiplyScalar(C.missileSpeed), dmg: C.missileDamage * this.dmgMul(), aoe: C.missileRadius, life: 3.2, hex: this.pal.glow, home: target && target.alive ? target : null, homeTurn: 8, knock: 9, tag: 'barrage' });
    g.fx.flash(o, this.pal.glow, 0.6, 0.06); if (this.barrageN % 3 === 0) g.sfx.play('shot', o, 0.35, 0.7);
  }
  // ---- crosshairs ---------------------------------------------------------------------------------------------
  drawCrosshairs(free) {
    const ui = this.ui; if (!ui) return; const g = this.g, rig = g.rig, P = g.player, show = g.mode === 'world' && !P.dead && !g.menuOpen;
    for (let i = 0; i < 2; i++) {
      const s = ui.hand[i], c = ui.dot[i], A = this.aim[i], w = rig.hands[i]; s.visible = c.visible = show && w.present && free(i) && this.barrageT <= 0 && !this.gestT;
      if (!s.visible) continue;
      // a couple of metres in front of the palm, square to the shot (closer when a wall or an enemy is nearer than that)
      const dist = Math.max(0.45, Math.min(C.sightDist, A.t - 0.12)), size = C.sightSize * dist / C.sightDist, d = w.dir;
      _y.copy(w.up).addScaledVector(d, -w.up.dot(d)).normalize(); _x.crossVectors(_y, d).normalize(); s.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, d)); c.quaternion.copy(s.quaternion);
      s.position.copy(A.o).addScaledVector(d, dist); c.position.copy(s.position); this.kick[i] = Math.max(0, this.kick[i] - 9 / 72);
      s.scale.setScalar(size * (1 + this.kick[i] * 0.16)); c.scale.setScalar(size * (A.enemy ? 1.25 : 1)); s.material.color.setHex(A.enemy ? RED : this.pal.glow); s.material.opacity = 0.95; // red on an enemy; it jumps a little with each shot
      if (A.enemy) c.rotateZ(g.time * 3);
    }
    const big = ui.big, fill = ui.fill, gesture = this.gestT > 0 || this.barrageT > 0; big.visible = fill.visible = show && gesture;
    if (gesture && show) {
      const dir = this.bigAim(_d), p = _a.copy(rig.head).addScaledVector(dir, 4); big.position.copy(p); fill.position.copy(p);
      const ready = this.barrageT > 0 || this.ultArmed, charging = P.ult >= 100; big.scale.setScalar(ready ? 1.05 + Math.sin(g.time * 18) * 0.03 : 0.95);
      big.material.color.setHex(ready ? RED : charging ? this.pal.glow : GREY); big.material.rotation = ready ? g.time * 2.2 : this.ultCharge * 2;
      fill.scale.setScalar(Math.max(0.01, (ready ? 1 : this.ultCharge) * 0.78)); fill.material.color.setHex(ready ? RED : this.pal.glow); fill.material.opacity = charging ? 0.9 : 0.25;
      if (this.ultArmed && this.barrageT <= 0) { this.lockT -= 1 / 72; if (this.lockT <= 0) { this.lockT = 0.25; this.lockOn(dir); } }
    } else if (this.barrageT <= 0) this.locks = [];
    for (let k = 0; k < ui.locks.length; k++) { const s = ui.locks[k], e = this.locks[k]; s.visible = show && !!(e && e.alive) && (this.ultArmed || this.barrageT > 0); if (!s.visible) continue; const d = e.pos.distanceTo(rig.head); s.position.copy(e.pos); s.scale.setScalar(Math.max(0.6, d * 0.07)); s.material.rotation = -g.time * 2; }
  }
  // ---- physics (every substep) ------------------------------------------------------------------------------
  physics(h) {
    const g = this.g, P = g.player;
    if (this.barrageT > 0) { P.gravityScale = 0; P.walkEnabled = false; P.vel.multiplyScalar(Math.max(0, 1 - 3 * h)); return; } // hold still while the missiles fly
    if (this.thrustT > 0) { this.thrustT -= h; P.gravityScale = 0.35; P.maxSpeed = 60; return; }
    if (!this.hovering) return;
    P.gravityScale = 0; P.walkEnabled = false; P.maxSpeed = 60;
    // 0.27, real flight: with BOTH grips held (no triggers) you fly where you look: up, down, any way, building up to flySpeed. One grip still hovers in place
    // 0.27.3: the thumbsticks steer too. Left stick: forward and back along where you look, and sideways. Right stick up and down: climb and descend
    // (its left and right still turn you). Everything is one wanted velocity that the suit eases toward, so there are no jerks when inputs change
    // 0.27.4: the jets follow your HANDS, not your head. The way you fly is the way your hands point (the middle of the two when both are
    // tracked), eased toward at flyTurn a second so a twitch of the wrist is not a jolt. Point both hands up to climb, down to dive, to a side to bank
    const hl = g.rig.hands[0], hr = g.rig.hands[1]; _fa.set(0, 0, 0); if (hl.present) _fa.add(hl.dir); if (hr.present) _fa.add(hr.dir); if (_fa.lengthSq() < 0.09) _fa.copy(g.rig.headDir); _fa.normalize();
    const aim = this.flyAim || (this.flyAim = _fa.clone()); aim.lerp(_fa, 1 - Math.exp(-C.flyTurn * h)).normalize();
    const I = g.input, L = I.left, R = I.right, D = aim, dz = (v) => (Math.abs(v) < C.stickDead ? 0 : (v - Math.sign(v) * C.stickDead) / (1 - C.stickDead));
    const thr = L.gripHeld && R.gripHeld && !L.triggerHeld && !R.triggerHeld ? 1 : 0, want = _fly.set(0, 0, 0).addScaledVector(D, Math.max(-1, Math.min(1, thr + dz(L.sy || 0)))).addScaledVector(g.rig.headRight, dz(L.sx || 0) * 0.8); want.y += dz(R.sy || 0) * 0.8;
    const m = want.length(); if (m > 1) want.multiplyScalar(1 / m); this.thrusting = m > 0.05;
    if (this.thrusting) { const kf = 1 - Math.exp(-C.flyAccel * h); want.multiplyScalar(C.flySpeed); P.vel.x += (want.x - P.vel.x) * kf; P.vel.y += (want.y - P.vel.y) * kf; P.vel.z += (want.z - P.vel.z) * kf; this.flyT = (this.flyT || 0) + h; return; }
    // nothing held: glide down to a hover, holding height with a gentle bob
    const bob = Math.sin(g.time * 2.6) * 0.18, k = 1 - Math.exp(-C.flyBrake * 1.6 * h); P.vel.y += (bob - P.vel.y) * k;
    const d = Math.exp(-C.flyBrake * h); P.vel.x *= d; P.vel.z *= d;
  }
  /** 0.20: coming down after a flight sends out a small energy shockwave where you land. */
  onImpact(v, ny) {
    if (!this.flew || ny < 0.5) return; this.flew = false; if (v < C.landMin) return; const g = this.g, P = g.player, c = _o.set(P.c.x, P.floorY + 0.15, P.c.z), glow = this.pal.glow;
    g.enemies.inRadius(c, C.landR, (e, d) => { strike(this, e, C.landDmg * this.dmgMul() * (1 - 0.4 * Math.min(1, d / C.landR)), e.pos, null, { knock: _a.copy(e.pos).sub(c).setY(0).normalize().multiplyScalar(7).setY(3) }); });
    g.fx.ring(c, UP, glow, C.landR, 0.4); g.fx.ring(c, UP, 0xffffff, C.landR * 0.55, 0.28); g.fx.flash(c, glow, 1.8, 0.15); g.fx.burst(c, glow, 14, 6, 0.06, 0.35); g.sfx.play('blast', c, 0.6, 1.3); g.input.pulse(0, 0.6, 70); g.input.pulse(1, 0.6, 70); this.landings++;
  }
  /** Not enough energy left for a boost (the visor's energy bar turns amber). */
  energyLow() { return this.g.player.energy < C.boostCost; }
  /** Wrist display: boost charge/cooldown, hover energy, barrage readiness. */
  hudRows() {
    const P = this.g.player; return [
      { key: 'Grip+Trig', label: this.boostHand >= 0 ? 'Flight: charging' : 'Repulsor Flight', frac: this.boostHand >= 0 ? this.boostCharge : this.cdFrac('boost'), cost: C.boostCost },
      { key: 'Grip (air)', label: this.depleted ? 'Hover: recharging' : this.hovering ? 'Hover: on' : 'Hover', frac: P.energy / P.maxEnergy, cost: 0 },
      { key: 'All 4', label: this.barrageT > 0 ? 'Barrage!' : this.ultArmed ? 'PUSH FORWARD' : 'Missile Barrage', frac: Math.min(1, P.ult / 100), cost: 0 },
    ];
  }
}
