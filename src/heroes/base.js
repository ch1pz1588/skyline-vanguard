// Shared hero behaviour: your two hands (rigged, with fingers) and arms, stats from level/skills/equipment, cooldowns, the hold-Y
// ultimate, and hooks for passives and movement.
// Every hero has a basic attack, three specials, an ultimate and a passive. Subclasses implement tick() (once per frame) and
// physics()/constrain() (every physics substep); movement is the shared hand-driven body (game/player.js) plus whatever the hero adds.
import * as THREE from 'three';
import { T } from '../config/tuning.js';
import { HEROES } from '../data/heroes.js';
import { Save } from '../core/save.js';
import { MASTERY } from '../data/content.js';
import { heroSpec } from './avatar.js';
import { buildHand, FirstPersonArms, specFor, POSES, wristLocal } from './rig.js';
import { clamp } from '../core/util.js';

const _pm = new THREE.Matrix4(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _pc = new THREE.Vector3(), _pd = new THREE.Vector3(), _pq = new THREE.Quaternion(), _pq2 = new THREE.Quaternion(), _pw = new THREE.Vector3(), _pw2 = new THREE.Vector3();
const PALM = { x: -0.03, y: 0.036 }; // the middle of the palm's face in the hand model (right hand; x mirrors for the left)

export class Hero {
  constructor(g, id) {
    this.g = g; this.id = id; this.def = HEROES[id]; this.prof = Save.hero(id);
    this.pal = this.def.palettes[this.prof.palette] || this.def.palettes[0];
    this.spec = this.makeSpec(); this.hands = [buildHand(this.spec, 'left'), buildHand(this.spec, 'right')]; this.gloves = this.hands.map((h) => h.group); this.arms = null;
    this.cd = {}; this.cdMax = {}; this.ultHold = 0; this.ultActive = 0; this.hidden = false; this.sneaking = false; this.mods = this.computeMods(); this.senseCool = 0;
  }
  computeMods() {
    const m = {}; const add = (k, v) => { m[k] = (m[k] || 0) + v; };
    for (const s of this.def.skills) { const r = this.prof.skills[s.id] || 0; if (r) for (const k in s.mods) add(k, s.mods[k] * r); }
    for (const id of this.prof.equip) { const it = id != null ? Save.item(id) : null; if (it) for (const k in it.mods) add(k, it.mods[k]); }
    return m;
  }
  mod(k) { return this.mods[k] || 0; }
  get level() { return this.prof.level; }
  dmgMul() { return (1 + (this.level - 1) * T.xp.dmgPerLevel) * (1 + this.mod('eDmg') + this.mod('dmg') + Save.mastery(this.id) * MASTERY.dmg) * this.passiveDmg(); }
  /** Passive damage multiplier (speed, height, low health...). */
  passiveDmg() { return 1; }
  maxHp() { return this.def.stats.hp * (1 + (this.level - 1) * T.xp.hpPerLevel) * (1 + this.mod('eHp') + this.mod('hp')); }
  maxEnergy() { return (this.def.stats.energy + this.mod('energy')) * (1 + this.mod('eEnergy')); }
  speedMul() { return 1 + this.mod('eSpeed'); }
  cdMul() { return 1 / (1 + this.mod('eCdr') + this.mod('cdr')); }
  energyRegen(grounded) { return grounded ? 16 : 6; }
  regenMul() { return 1; }
  /** Colours and glove style for this hero's hands, arms and body. */
  makeSpec() { return heroSpec(this.id, this.pal); }
  /** A direction hand i's palm should face right now (the palm-out firing pose), or null. Heroes with palm cannons override this. */
  palmAim() { return null; }
  /** The grip orientation that turns hand i's palm to face `dir` with its fingers towards `up`. */
  palmQuat(i, dir, up, out) {
    const mq = this.hands[i].mesh.quaternion, s = i === 0 ? -1 : 1;
    const a1 = _pa.set(-s, 0, 0).applyQuaternion(mq), a2 = _pb.set(0, -1, 0).applyQuaternion(mq), a3 = _pc.crossVectors(a1, a2); // palm normal, open fingers (hand model axes, in grip space)
    _pq2.setFromRotationMatrix(_pm.makeBasis(a1, a2, a3)).invert();
    const b2 = _pd.copy(up).addScaledVector(dir, -up.dot(dir)); if (b2.lengthSq() < 1e-4) b2.set(0, 1, 0).addScaledVector(dir, -dir.y); b2.normalize();
    const b3 = _pc.crossVectors(dir, b2); return out.setFromRotationMatrix(_pm.makeBasis(dir, b2, b3)).multiply(_pq2);
  }
  /** Where the middle of hand i's palm is when that palm faces `dir` (the muzzle of a palm cannon), whether or not the pose is showing yet. */
  palmPoint(i, dir, up, out) {
    const g = this.g, P = g.player, w = g.rig.hands[i], wk = (this.arms && this.arms.wk) || 1.35, q = this.palmQuat(i, dir, up, _pq);
    const wl = wristLocal(i, _pw, wk); out.copy(P.handVis ? P.handVis(i) : w.pos).add(_pw2.copy(wl).applyQuaternion(w.quat)).sub(_pw2.copy(wl).applyQuaternion(q)); // the hand pivots at the wrist
    return out.add(_pw2.set(PALM.x * (i === 0 ? -1 : 1), PALM.y, 0).applyQuaternion(this.hands[i].mesh.quaternion).applyQuaternion(q));
  }
  /** Force a finger pose on hand i (a POSES name: 'open', 'fist', 'point', 'grip', 'pinch', 'spread', 'claw', 'sling'...) or null to follow your fingers. */
  handPose() { return null; }
  /** Overrides for the hand-movement parameters (see T.loco): stronger pushes, sticky hands, climbing speed... */
  locoParams() { return null; }

  enter() {
    const g = this.g; for (const gl of this.gloves) g.scene.add(gl); if (this.arms) this.arms.dispose(); this.arms = new FirstPersonArms(g.scene); this.arms.build(this.spec);
    g.player.resetMeters(this.maxHp(), this.maxEnergy()); g.player.armor = 0; g.player.setLoco(this.locoParams());
  }
  exit() { for (const gl of this.gloves) gl.parent && gl.parent.remove(gl); if (this.arms) { this.arms.dispose(); this.arms = null; } this.cleanup(); }
  dispose() { for (const h of this.hands) h.dispose(); }
  cleanup() {}

  // cooldowns -----------------------------------------------------------------------------------------
  ready(k) { return (this.cd[k] || 0) <= 0; }
  startCd(k, s) { const v = s * this.cdMul(); this.cd[k] = v; this.cdMax[k] = v; }
  cdFrac(k) { return (this.cd[k] || 0) <= 0 ? 1 : 1 - this.cd[k] / (this.cdMax[k] || 1); }
  /** Cooldown + energy gate for an ability. Plays the deny sound when it fails. */
  tryUse(k, cd, cost) {
    const g = this.g, P = g.player; if (!this.ready(k) || P.energy < cost) { g.sfx.play('deny', null, 0.3); return false; }
    P.energy -= cost; this.startCd(k, cd); return true;
  }

  update(dt) {
    const g = this.g, inp = g.input, P = g.player;
    for (let i = 0; i < 2; i++) {
      const w = g.rig.hands[i], hand = this.hands[i], ih = inp.hands[i]; hand.group.visible = w.present; if (!w.present) continue;
      hand.group.position.copy(P.handVis ? P.handVis(i) : w.pos); hand.group.quaternion.copy(w.quat); // drawn on the surface it presses, never inside
      const pa = P.dead || g.menuOpen ? null : this.palmAim(i); hand.palmK = (hand.palmK || 0) + ((pa ? 1 : 0) - (hand.palmK || 0)) * Math.min(1, dt * 18); // palm-out firing pose: eases in and out
      if (pa) (hand.palmDir || (hand.palmDir = new THREE.Vector3())).copy(pa);
      if (hand.palmK > 0.01 && hand.palmDir) { const wk = (this.arms && this.arms.wk) || 1.35, wl = wristLocal(i, _pw, wk), q = this.palmQuat(i, hand.palmDir, w.up, _pq);
        hand.group.position.add(_pw2.copy(wl).applyQuaternion(w.quat)); hand.group.quaternion.slerp(q, hand.palmK); hand.group.position.sub(_pw2.copy(wl).applyQuaternion(hand.group.quaternion)); }
      let pose = g.spirits && g.spirits.holding(i) ? 'claw' : P.hooked && P.hooked(i) ? 'grip' : P.dead || g.menuOpen ? null : this.handPose(i); const c = P.contacts && P.contacts[i]; // claw: cupping a spirit
      if (!pose && c && c.touch && !ih.gripHeld && !ih.triggerHeld) pose = c.n.y > 0.55 ? 'flat' : 'open'; // palm pressed on the floor or a wall
      if (pose) { const F = POSES[pose] || POSES.relax; hand.update(F[0], F[1], dt); } else hand.update(ih.curls, ih.spread, dt);
      if (hand.measureTips) hand.measureTips(); // (the hand stands on its fingertips: player.js)
    }
    if (this.arms) this.arms.update(g.rig, dt, true, P.visOff);
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] -= dt; this.senseCool -= dt;
    if (g.mode !== 'world' || P.dead || g.menuOpen || g.inputGuard) { this.ultHold = 0; return; }
    // ultimate: hold the left secondary button (Y) until the ring fills
    if (!this.customUlt && inp.left.b && P.ult >= 100 && !this.ultActive) { this.ultHold += dt; if (this.ultHold >= 0.45) { this.ultHold = 0; P.ult = 0; this.ultimate(); g.input.pulse('left', 1, 200); g.input.pulse('right', 1, 200); } } else this.ultHold = 0;
    if (this.ultActive > 0) { this.ultActive -= dt; if (this.ultActive <= 0) this.ultEnd(); }
    this.tick(dt);
  }
  tick() {}
  physics() {}
  constrain() {}
  ultimate() {}
  /** How the ultimate is triggered, for the wrist display. */
  get ultHint() { return 'hold Y'; }
  ultEnd() {}
  onMelee() {}
  /** Something we shot or punched took damage: charge the ultimate. */
  onHit(enemy, dealt) { this.g.player.addUlt(Math.min(6, dealt * 0.035)); }
  onDamage(d) { return d; }
  /** An enemy projectile will pass within ~1 m of us in t seconds (called once per projectile). */
  threat() {} // only Threadrunner's Thread Sense reacts to this
  /** Rows for the wrist HUD: { key, label, frac (0..1, 1=ready), cost } for the three specials. */
  hudRows() { return []; }
  /** Closest enemy to a ray (angle-based), used for lock-on and zip targeting. */
  pickEnemy(o, d, maxDist, coneDeg, needLos = true, pred = null) {
    const g = this.g; let best = null, bestA = Math.cos(coneDeg * Math.PI / 180);
    for (const e of g.enemies.list) {
      if (!e.alive || e.passive || (pred && !pred(e))) continue; _v.copy(e.pos).sub(o); const dist = _v.length(); if (dist > maxDist || dist < 0.5) continue; _v.multiplyScalar(1 / dist); const c = _v.dot(d);
      if (c > bestA && (!needLos || g.collision.clear(o.x, o.y, o.z, e.pos.x, e.pos.y, e.pos.z))) { bestA = c; best = e; }
    }
    return best;
  }
}
const _v = new THREE.Vector3();
export { clamp };
