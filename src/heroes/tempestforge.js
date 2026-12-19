// TEMPEST FORGE - the storm smith, playing with the Thunderlord kit from HERO x HERO:
//   Grip (either hand)             the hammer is in that hand (Hammer basic in abilities.js). Swing it to hit.
//   Hold that hand's trigger       the hammer twirls for as long as you hold it (A, or X in the left hand: a 2-second twirl). While it twirls:
//       let go of the grip         = throw it. It stays where it lands until you squeeze a grip, which summons it into that hand;
//       punch                      = fly the way you punch (bend your arm to land); fly into enemies hammer first to ram them;
//       raise your arm all the way = the ultimate, Lightning Slam (full meter): you shoot into the sky; up there swing the hammer down
//                                    and you crash onto the spot you look at.
//   Both grips + both triggers,    Transformation (full meter): storm form with yellow lightning, far harder hits that chain, bolts
//   hands together                 from the sky, and a second hammer in your other hand.
// Also: push off hard for a lightning launch. Passive Lightning Charge: PASSIVES.charged (ultimates.js).
// 0.20 (the player's master update): the names on screen are Mjolnir (the hammer in hand), Stormbreaker (twirl: throw or fly) and
// Ragnarok (the Lightning Slam), and Ragnarok now leaves a lightning field on the ground where it lands for 5 s.
import * as THREE from 'three';
import { KitHero } from './kithero.js';
import { buildHammer, HOLD, HAMMER_HEAD } from './rig.js';
import { strike, Field } from './powers.js';
import { el } from './abilities.js';
import { clamp } from '../core/util.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _t = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
// Weight. The hammer is not glued to your hand: its head is a mass on the end of the handle, and your hand drags it round. It trails
// behind a swing, carries on a little after you stop, sags a touch when held out level, and takes a moment to spin up.
// w: how hard the head is pulled to where your hand wants it (rad/s; lower = heavier), z: damping (below 1 = it overshoots and settles),
// sag: how far the head droops when held out level (metres), maxLag: the most it can trail (radians), spin: twirl speed (rad/s), spinUp: how fast it gets there,
// swingAt: head speed (m/s) at which a swing roars, hardHit: head speed of a hit that makes the world flinch, ground: head speed that dents the ground.
const HEFT = { w: 26, z: 0.55, sag: 0.028, maxLag: 0.95, spin: 24, spinUp: 3.2, swingAt: 4.2, hardHit: 4, ground: 3.2 };
const _hp = new THREE.Vector3(), _hg = new THREE.Vector3(), _ht = new THREE.Vector3(), _hr = new THREE.Vector3(), _hd = new THREE.Vector3(), _hx = new THREE.Vector3(), _hy = new THREE.Vector3(), _hq = new THREE.Quaternion(), _hq2 = new THREE.Quaternion(), _hq3 = new THREE.Quaternion();
const XAX = new THREE.Vector3(1, 0, 0);
const CYAN = 0x8fd8ff, YELLOW = 0xffe14a;
const HEAD = HAMMER_HEAD; // the hammer head's centre along the (short) handle, in hammer space (buildHammer in rig.js)
// Flight: twirl the hammer (hold its hand's trigger, or press A), then punch to take off.
// window: seconds an A-press twirl lasts; grace: seconds the twirl outlasts the trigger (so letting go of trigger and grip together still
// throws); punch: m/s outwards along the arm.
const FLY = { speed: 25, minArm: 0.4, fullArm: 0.6, down: -0.75, cost: 2.4, window: 2.2, grace: 0.3, punch: 2.2 };
const RAM = { minSpeed: 9, radius: 0.95, dmg: 22, perSpeed: 1.6, again: 0.6 };
// Lightning Slam (the ultimate): whirl the hammer and raise it straight up over your head (for raise seconds) to launch into the sky;
// up there, swing it down (swing: m/s downwards) to crash onto where you look. hang: seconds you can stay up before it dives anyway.
const SLAM = { up: 17, apex: 1.0, dive: 40, reach: 16, radius: 9, dmg: 210, time: 2.2, raise: 0.12, swing: 2.2, hang: 2.6 };
const FIELD = { dur: 5, radius: 7, dps: 30 }; // Ragnarok's lightning field: what stands in it is shocked twice a second
const FORM = { dur: 18, dmg: 1.5, speed: 0.3, armor: 0.3, sky: 1.1, skyDmg: 40, skyRange: 22, flight: 1.3 };

let GLOW_TEX = null, CRACK_TEX = null;
/** Soft white disc, bright in the middle (the slam target's glow). */
function glowTex() {
  if (GLOW_TEX) return GLOW_TEX; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128); GLOW_TEX = new THREE.CanvasTexture(c); return GLOW_TEX;
}
/** A scorched star of cracks (left in the ground by the slam). */
function crackTex() {
  if (CRACK_TEX) return CRACK_TEX; const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const gr = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(12,12,16,0.85)'); gr.addColorStop(0.4, 'rgba(20,20,24,0.45)'); gr.addColorStop(1, 'rgba(20,20,24,0)');
  x.fillStyle = gr; x.fillRect(0, 0, S, S); x.strokeStyle = 'rgba(8,8,10,0.95)'; x.lineCap = 'round';
  const crack = (px, py, a, len, w, depth) => {
    let cx = px, cy = py; x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy);
    for (let i = 0; i < 5; i++) {
      a += (Math.random() - 0.5) * 0.7; cx += Math.cos(a) * len / 5; cy += Math.sin(a) * len / 5; x.lineTo(cx, cy);
      if (depth > 0 && Math.random() < 0.35) { x.stroke(); crack(cx, cy, a + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6), len * 0.45, w * 0.6, depth - 1); x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy); }
    }
    x.stroke();
  };
  for (let k = 0; k < 11; k++) crack(S / 2, S / 2, k / 11 * Math.PI * 2 + Math.random() * 0.4, S * (0.32 + Math.random() * 0.16), 5, 2);
  CRACK_TEX = new THREE.CanvasTexture(c); CRACK_TEX.colorSpace = THREE.SRGBColorSpace; return CRACK_TEX;
}

/** Flight's speed shards (the player's HERO x HERO recording of the flight): flat, jagged blades of lightning-blue with white middles that
 *  burst out round the hammer when it pulls you off, and flash past while you fly. Each is a fixed blade in the air, lying along the way
 *  you are going: you fly past it. */
const SHARD = { n: 14, life: 0.32 };
const SHARD_GEO = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.5, 0.22, 0, 0.12, 0.3, 0, 0.3, 0.62, 0, 0, 1, 0, -0.26, 0.55, 0, -0.1, 0.36, 0, -0.5, 0.18, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 6, 0, 6, 7, 2, 3, 4, 2, 4, 6, 6, 4, 5]); return g; })(); // a jagged blade, 1 long, pointing along +Y
class Shards {
  constructor(g) {
    this.g = g; this.made = 0; this.live = 0;
    this.pool = Array.from({ length: SHARD.n }, () => { const m = new THREE.Mesh(SHARD_GEO, new THREE.MeshBasicMaterial({ color: 0x18a4ff, side: THREE.DoubleSide, fog: false, toneMapped: false })); const core = new THREE.Mesh(SHARD_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false, toneMapped: false })); core.scale.set(0.42, 0.7, 1); core.position.set(0, 0.16, 0.004); core.renderOrder = 20; m.add(core); m.visible = false; m.frustumCulled = false; m.renderOrder = 19; m.userData = { t: 0, w: 0.4, len: 3 }; g.scene.add(m); return m; });
  }
  /** One blade at p, lying along dir (unit), turned to face the eye. */
  add(p, dir, len, w, hex) {
    const m = this.pool.find((q) => !q.visible); if (!m) return; const u = m.userData; u.t = 0; u.w = w; u.len = len; m.material.color.setHex(hex); m.position.copy(p);
    const z = _sz.copy(this.g.rig.head).sub(p); z.addScaledVector(dir, -z.dot(dir)); if (z.lengthSq() < 1e-4) z.set(0, 1, 0); z.normalize(); const x = _sx.crossVectors(dir, z); m.quaternion.setFromRotationMatrix(_sm.makeBasis(x, dir, z)); m.scale.set(w, len, 1); m.visible = true; this.made++;
  }
  update(dt) { let n = 0; for (const m of this.pool) { if (!m.visible) continue; const u = m.userData; u.t += dt; if (u.t >= SHARD.life) { m.visible = false; continue; } n++; const k = u.t / SHARD.life; m.scale.set(u.w * (1 - k * k), u.len * (1 + k * 0.5), 1); } this.live = n; }
  clear() { for (const m of this.pool) m.visible = false; this.live = 0; }
  dispose() { for (const m of this.pool) { m.parent && m.parent.remove(m); m.material.dispose(); m.children[0].material.dispose(); } }
}
const _sx = new THREE.Vector3(), _sz = new THREE.Vector3(), _sm = new THREE.Matrix4(), _sp = new THREE.Vector3(), _sd = new THREE.Vector3(), _sr = new THREE.Vector3(), _su = new THREE.Vector3();

/** The lightning trail behind a swung hammer (the player's HERO x HERO recording of the regular swing: "the lightning trail follows it").
 *  A ribbon swept out by the hammer head: white down the middle, lightning-blue at the edges, fading out behind it in a fifth of a second.
 *  Each frame the head is fast enough, one more slice is laid where the head is; when it slows, the ribbon runs out. */
const TRAIL = { n: 20, life: 0.24, at: 3.2, out: 0.2, inn: 0.26, blue: 0x2f9cff }; // slices kept, seconds a slice lasts, head speed that starts it (m/s), how far the ribbon reaches past and short of the head's middle (m)
class SwingTrail {
  constructor(g) {
    const n = TRAIL.n; this.g = g; this.pos = new Float32Array(n * 9); this.col = new Float32Array(n * 12); const idx = [];
    for (let k = 0; k < n - 1; k++) for (const r of [0, 1]) { const a = k * 3 + r, b = a + 1, c = a + 3, d = a + 4; idx.push(a, c, b, b, c, d); }
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 19; this.mesh.visible = false; g.scene.add(this.mesh);
    this.s = Array.from({ length: n }, () => ({ o: new THREE.Vector3(), m: new THREE.Vector3(), i: new THREE.Vector3(), t: 9, first: true })); this.was = false; this.count = 0; this.made = 0;
  }
  /** on: lay a slice this frame. head: the middle of the hammer head; axis: unit vector from the hand to the head; hex: the edge colour. */
  update(dt, on, head, axis, hex) {
    const S = this.s, n = S.length; for (const q of S) q.t += dt;
    if (on) { const q = S.pop(); S.unshift(q); q.m.copy(head); q.o.copy(head).addScaledVector(axis, TRAIL.out); q.i.copy(head).addScaledVector(axis, -TRAIL.inn); q.t = 0; q.first = !this.was; this.made++; }
    this.was = on; let c = 0; _tc.setHex(hex);
    for (let k = 0; k < n; k++) { const q = S[k]; if (q.t >= TRAIL.life) break; const f = 1 - q.t / TRAIL.life, a = f * Math.sqrt(f), P = this.pos, C = this.col, v = k * 9, w = k * 12;
      P[v] = q.o.x; P[v + 1] = q.o.y; P[v + 2] = q.o.z; P[v + 3] = q.m.x; P[v + 4] = q.m.y; P[v + 5] = q.m.z; P[v + 6] = q.i.x; P[v + 7] = q.i.y; P[v + 8] = q.i.z;
      C[w] = _tc.r; C[w + 1] = _tc.g; C[w + 2] = _tc.b; C[w + 3] = a * 0.92; C[w + 4] = 1; C[w + 5] = 1; C[w + 6] = 1; C[w + 7] = a; C[w + 8] = _tc.r; C[w + 9] = _tc.g; C[w + 10] = _tc.b; C[w + 11] = a * 0.6;
      c++; if (q.first) break; } // (the slice a swing began with ends the ribbon: an older swing is not joined to this one)
    this.count = c; this.mesh.visible = c >= 2; if (c >= 2) { this.geo.setDrawRange(0, (c - 1) * 12); this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; }
  }
  clear() { for (const q of this.s) q.t = 9; this.was = false; this.count = 0; this.mesh.visible = false; }
  dispose() { this.mesh.parent && this.mesh.parent.remove(this.mesh); this.geo.dispose(); this.mesh.material.dispose(); }
}
const _tc = new THREE.Color(), _ta = new THREE.Vector3(), _th = new THREE.Vector3();

export class TempestForge extends KitHero {
  constructor(g, id) {
    super(g, id); this.held = buildHammer(this.spec); this.held.position.set(HOLD.x, HOLD.y, 0); this.hands[1].mesh.add(this.held); this.held.visible = false; // not there until a grip summons it
    this.flying = false; this.flyK = 0; this.thrust = new THREE.Vector3(); this.sparkT = 0; this.spunT = 0; this.twirlHeld = false; this.ringT = 0; this.fHold = 0; this.flights = 0;
    this.heft = [0, 1].map(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), ok: false, last: new THREE.Vector3(), lastOk: false, fast: false, hold: 0, thudT: 0 })); // the simulated head, per hand (room space)
    this.hw = [new THREE.Vector3(), new THREE.Vector3()]; this.twirlA = 0; this.twirlW = 0; this.thuds = 0; this.hardHits = 0; this.swing = new SwingTrail(g); this.arcT = 0; this.shards = new Shards(g); this.shardT = 0;
    this.held2 = buildHammer(this.spec); this.held2.visible = false; this.hands[0].mesh.add(this.held2); this.held2.position.set(-HOLD.x, HOLD.y, 0); // storm form's second hammer
    this.hv = [new THREE.Vector3(), new THREE.Vector3()]; this.hl = [new THREE.Vector3(), new THREE.Vector3()]; this.hOk = [false, false]; // hammer-head velocity per hand
    this.mp = { p: new THREE.Vector3(), dir: new THREE.Vector3(), sp: 0, r: 0.32 }; this.ramAt = new THREE.Vector3();
    this.rammed = new Map(); this.rams = 0; this.streaks = [null, null]; this.streakTag = [{}, {}];
    this.slam = null; this.tgt = null; this.arcPts = Array.from({ length: 6 }, () => new THREE.Vector3()); this.crack = null; this.crackT = 0; this.after = null;
    this.formT = 0; this.formMax = FORM.dur; this.skyT = 0; this.uHold = 0; this.lastHead = new THREE.Vector3(); this.lastOk = false;
  }
  get customUlt() { return true; } // whirl + raise the hammer = Lightning Slam; all four, hands together = Transformation (ultInput below)
  get ultHint() { return 'twirl + raise  /  all 4 close'; }
  /** The hammer starts to twirl (trigger held: for as long as it is held; A / X: for a moment). Then let go = throw, punch = fly, raise = the ultimate. */
  whirl(i, held = false) {
    const g = this.g, w = g.rig.hands[i]; if (!this.basic.wielded || this.flying || this.slam && this.slam.down) return; this.spunT = Math.max(this.spunT, held ? FLY.grace : FLY.window); this.whirls = (this.whirls || 0) + 1;
    g.sfx.play('charge', w.pos, 0.6, 1.4); g.sfx.play('whoosh', w.pos, 0.5, 1.3); g.input.pulse(i, 0.6, 80); const hp = this.headPos(i, _t); g.fx.ring(hp, _b.copy(w.dir || g.rig.headDir), this.lhex(), 0.5, 0.3);
  }
  whirling() { return this.spunT > 0; }
  /** Spun up enough to be flung (about a third of a second of holding the trigger): a click of the trigger is not enough. */
  charged() { return this.spunT > 0 && this.twirlW >= HEFT.spin * 0.6; }
  whirlEnd() { this.spunT = 0; this.twirlA = 0; this.twirlW = 0; }
  /** All four inputs at once is the Transformation gesture, never a twirl. */
  allFour() { const h = this.g.input.hands; return h[0].gripHeld && h[1].gripHeld && h[0].triggerHeld && h[1].triggerHeld; }
  /** Colour of his lightning right now: cyan, or yellow while transformed. */
  lhex() { return this.formT > 0 ? YELLOW : CYAN; }
  propMesh() { return buildHammer(this.spec); }
  setPropHeld(hand, v) { if (hand === this.basic.hand) this.held.visible = v; }
  /** Move the hammer into hand i (mirrored for the left hand) and show it. */
  wieldIn(i) { this.hands[i].mesh.add(this.held); this.held.position.set(i === 1 ? HOLD.x : -HOLD.x, HOLD.y, 0); this.held.visible = true; }
  /** What other players see: 1 = the hammer is not in a hand (lying somewhere, in the air, or not summoned yet). */
  propBits() { return this.basic.wielded ? 0 : 1; }
  dispose() { super.dispose(); this.swing.dispose(); this.shards.dispose(); this.held.geometry.dispose(); if (this.tgt) { this.tgt.disc.geometry.dispose(); this.tgt.ring.geometry.dispose(); } if (this.crack) this.crack.geometry.dispose(); }
  /** A full Lightning Charge chains the next hammer hit (in storm form every hit chains on its own instead: hammerHit). */
  consumeFullCharge() { if (this.formT > 0) return false; const p = this.pstate; if (p.full) { p.full = false; p.n = 0; return true; } return false; }
  hudMeter() {
    if (this.formT > 0) return { label: `STORM FORM ${Math.ceil(this.formT)}s`, frac: this.formT / this.formMax, hex: YELLOW };
    const n = this.pstate.n || 0; return { label: n >= 5 ? 'FULL CHARGE' : `Charge ${n}/5`, frac: n / 5, hex: 0xa8dcff };
  }
  hudRows() {
    const P = this.g.player, B = this.basic;
    return [
      { key: B.inHand && B.wield ? 'Trigger' : 'Grip', label: !B.inHand ? `Grip: call Mjolnir (${Math.round(B.p.distanceTo(this.g.rig.head))} m)` : B.wield ? (this.spunT > 0 ? 'LET GO / PUNCH' : 'Mjolnir: hold to twirl') : 'Call Mjolnir', frac: B.inHand ? 1 : 0.35, cost: 0 },
      { key: 'Twirl+punch', label: this.flying ? 'Flying' : 'Stormbreaker', frac: P.energy / P.maxEnergy, cost: 0 },
      { key: 'Twirl+raise', label: this.formT > 0 ? 'Storm form' : this.slam ? 'Swing down!' : 'Ragnarok', frac: Math.min(1, P.ult / 100), cost: 0 },
    ];
  }
  handPose(i) { return (i === this.basic.hand && this.basic.wielded) || (this.formT > 0 && this.held2.visible && i !== this.basic.hand) ? 'hold' : super.handPose(i); }
  energyRegen(grounded) { return this.flying ? 0 : super.energyRegen(grounded); }

  // ---- the hammer head -------------------------------------------------------------------------------------------------
  /** Where the handle is held (the pivot) and where the head would be if it weighed nothing, in hand i's grip space. */
  pivotOff(i, out) { const m = this.hands[i].mesh; return out.set(i === 1 ? HOLD.x : -HOLD.x, HOLD.y, 0).applyQuaternion(m.quaternion).add(m.position); }
  headOff0(i, out) { const m = this.hands[i].mesh; return out.set(i === 1 ? HOLD.x : -HOLD.x, HOLD.y, HEAD).applyQuaternion(m.quaternion).add(m.position); }
  /** The hammer head's offset from hand i's grip point, in grip space: where its weight has actually let it get to (trailing your hand). */
  headOff(i, out) { const pv = this.pivotOff(i, _hx); return this.headOff0(i, out).sub(pv).applyQuaternion(this.heft[i].q).add(pv); }
  /** Does hand i have a hammer in it right now (the hammer, or storm form's second one)? */
  hasHammer(i) { return i === this.basic.hand ? this.basic.wielded : this.formT > 0 && this.held2.visible; }
  /** The weight of the head (HEFT): a mass on a spring towards where your hand points it, kept on the end of the handle. Room space, so
   *  walking, flying and turning never tug at it. Sets heft[i].q (how far it trails, as a turn in grip space) and hw[i] (its real speed). */
  heftStep(i, dt) {
    const S = this.heft[i], ih = this.g.input.hands[i];
    if (!ih.present || dt <= 0 || !this.hasHammer(i)) { S.ok = false; S.q.identity(); this.hw[i].set(0, 0, 0); S.lastOk = false; S.fast = false; return; }
    const G = this.pivotOff(i, _hg).applyQuaternion(ih.q).add(ih.p), T = this.headOff0(i, _ht).applyQuaternion(ih.q).add(ih.p), L = Math.abs(HEAD);
    const rigid = _hd.copy(T).sub(G).normalize(); _hx.copy(T).setY(T.y - HEFT.sag).sub(G).normalize(); // it hangs a little below where a weightless one would point
    if (this.flying && i === this.basic.hand && this.flyK > 0.05) { _hy.copy(this.thrust).applyAxisAngle(Y, -this.g.rig.yaw); _hx.lerp(_hy, 0.92 * this.flyK); if (_hx.lengthSq() < 1e-4) _hx.copy(_hy); _hx.normalize(); } // in flight the hammer leads: its head points the way you fly and you hang on behind it ("you follow the hammer")
    _hq3.setFromUnitVectors(rigid, _hx); T.copy(G).addScaledVector(_hx, L);
    if (!S.ok || S.p.distanceToSquared(T) > 1) { S.p.copy(T); S.v.set(0, 0, 0); S.ok = true; } // (first frame, or tracking jumped)
    const n = dt > 1 / 55 ? (dt > 1 / 30 ? 3 : 2) : 1, h = dt / n, k = HEFT.w * HEFT.w, c = 2 * HEFT.z * HEFT.w;
    const td = _hd.copy(T).sub(G).normalize();
    for (let s = 0; s < n; s++) {
      _hx.copy(S.p); S.v.x += (k * (T.x - S.p.x) - c * S.v.x) * h; S.v.y += (k * (T.y - S.p.y) - c * S.v.y) * h; S.v.z += (k * (T.z - S.p.z) - c * S.v.z) * h; S.p.addScaledVector(S.v, h);
      const r = _hr.copy(S.p).sub(G); if (r.lengthSq() < 1e-8) r.copy(td); r.normalize(); // the handle does not stretch
      const cos = r.dot(td); if (cos < Math.cos(HEFT.maxLag)) { _hy.copy(r).addScaledVector(td, -cos).normalize(); r.copy(td).multiplyScalar(Math.cos(HEFT.maxLag)).addScaledVector(_hy, Math.sin(HEFT.maxLag)); } // ...and only trails so far
      S.p.copy(G).addScaledVector(r, L); S.v.copy(S.p).sub(_hx).multiplyScalar(1 / h); // (its speed is what it really did, handle and all)
    }
    if (S.v.lengthSq() > 22 * 22) { S.p.copy(T); S.v.set(0, 0, 0); } // (faster than any swing: tracking jumped)
    _hr.copy(S.p).sub(G).normalize(); _hq.setFromUnitVectors(td, _hr).multiply(_hq3); S.q.copy(_hq2.copy(ih.q).invert()).multiply(_hq).multiply(ih.q); // the droop and the trail, as a turn in grip space
    this.hw[i].copy(S.v).applyAxisAngle(Y, this.g.rig.yaw);
  }
  /** The hammer drops into hand i: it starts hanging and swings up into your grip. */
  heftDrop(i) { const S = this.heft[i], ih = this.g.input.hands[i]; if (!ih.present) return; const G = this.pivotOff(i, _hg).applyQuaternion(ih.q).add(ih.p); S.p.copy(G).addScaledVector(Y, -Math.abs(HEAD)); S.v.set(0, 0, 0); S.ok = true; S.hold = 0.1; }
  /** Something shoves the head (world direction and speed): a catch carries it back, a hit stops it dead. */
  heftKick(i, dir, speed) { const S = this.heft[i]; if (!S.ok) return; _hx.copy(dir).normalize().applyAxisAngle(Y, -this.g.rig.yaw); S.v.addScaledVector(_hx, speed * HEFT.w); }
  /** Turn the hammer models to match: trailing behind the hand, and going round when it twirls (it takes a moment to get up to speed). */
  heftPose(dt) {
    const B = this.basic, hi = B.hand, on = this.spunT > 0 && B.wielded;
    this.twirlW += ((on ? HEFT.spin : 0) - this.twirlW) * Math.min(1, dt * (on ? HEFT.spinUp : 9)); this.twirlA -= this.twirlW * dt;
    if (!on) { const rest = Math.round(this.twirlA / (Math.PI * 2)) * Math.PI * 2; this.twirlA += (rest - this.twirlA) * Math.min(1, dt * 10); } // it winds down and settles level
    const mq = this.hands[hi].mesh.quaternion; this.held.quaternion.copy(_hq2.copy(mq).invert()).multiply(this.heft[hi].q).multiply(mq).multiply(_hq3.setFromAxisAngle(XAX, this.twirlA));
    const oi = hi === 1 ? 0 : 1, m2 = this.hands[oi].mesh.quaternion; this.held2.quaternion.copy(_hq2.copy(m2).invert()).multiply(this.heft[oi].q).multiply(m2);
  }
  /** What a heavy thing does besides hit: it roars through a real swing, hums in your hand while it moves, and dents the ground. */
  /** The lightning trail follows the head whenever the hammer in your hand is moving fast: swings and the twirl. Little arcs jump off it. */
  swingTrail(dt) {
    const g = this.g, B = this.basic, i = B.hand, w = g.rig.hands[i], sp = this.hw[i].length(), on = B.wielded && w.present && this.heft[i].ok && (sp > TRAIL.at || this.twirlW > 6) && !this.slam;
    if (!B.wielded) { if (this.swing.count) this.swing.clear(); return; }
    const head = this.headPos(i, _th), axis = _ta.copy(head).sub(w.pos); if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0); axis.normalize();
    this.swing.update(dt, on, head, axis, this.formT > 0 ? YELLOW : TRAIL.blue); // (a deeper blue than his cyan glow, so it shows against a bright sky)
    this.arcT -= dt; if (on && this.arcT <= 0) { this.arcT = 0.05 + Math.random() * 0.06; g.fx.bolt(head, _hx.copy(head).add(_hd.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.45)), { r: 0.006, hex: this.lhex(), jag: 0.3, seg: 4, branches: 0, life: 0.07 }); }
  }
  heftFeel(dt) {
    const g = this.g, P = g.player;
    for (let i = 0; i < 2; i++) {
      const S = this.heft[i]; S.hold -= dt; S.thudT -= dt; if (!S.ok) continue; const w = g.rig.hands[i], sp = this.hw[i].length(), hp = this.headPos(i, _hp);
      if (sp > HEFT.swingAt && !S.fast) { S.fast = true; g.sfx.play('whoosh', hp, Math.min(1, 0.45 + sp * 0.06), 0.55); } else if (sp < HEFT.swingAt * 0.6) S.fast = false; // one deep whoosh per swing
      if (S.hold <= 0 && sp > 1.6 && !this.flying) g.input.pulse(i, Math.min(0.32, (sp - 1.6) * 0.06), 28); // its pull on your hand
      // the head coming down on the ground or into a wall: a thud, grit, a ring, a jolt up your arm, a shove to anything standing there
      if (S.lastOk && S.thudT <= 0 && sp > HEFT.ground && !this.flying && !this.slam && this.spunT <= 0) {
        const d = _hx.copy(hp).sub(S.last), len = d.length();
        if (len > 1e-4 && len < 1.5) { d.multiplyScalar(1 / len); const hit = g.collision.raycast(S.last.x, S.last.y, S.last.z, d.x, d.y, d.z, len + 0.09);
          if (hit && this.hw[i].dot(_hd.set(hit.nx, hit.ny, hit.nz)) < -HEFT.ground * 0.6) this.thud(i, _ht.set(hit.x, hit.y, hit.z), _hd, sp); }
      }
      S.last.copy(hp); S.lastOk = true;
    }
  }
  thud(i, at, n, sp) {
    const g = this.g, S = this.heft[i], hex = this.lhex(), k = Math.min(1, sp / 8); S.thudT = 0.4; S.hold = 0.16; this.thuds++;
    g.sfx.play('stomp', at, 0.55 + 0.45 * k, 1.05); g.sfx.play('clank', at, 0.4 + 0.3 * k, 0.5); g.input.pulse(i, 1, 140);
    g.fx.burst(at, 0x8a8478, 12 + Math.round(14 * k), 4 + 3 * k, 0.08, 0.5); g.fx.burst(at, hex, 8, 4, 0.05, 0.25); g.fx.ring(_hx.copy(at).addScaledVector(n, 0.03), n, hex, 0.9 + 1.2 * k, 0.3); g.fx.flash(at, 0xffffff, 0.8 + k, 0.08);
    this.heftKick(i, n, 0.05 + 0.05 * k); // it bounces
    g.enemies.inRadius(at, 1.4 + 0.8 * k, (e) => strike(this, e, (6 + 10 * k) * this.dmgMul(), at, this.basic.E, { knock: _e.copy(e.pos).sub(at).setY(0).normalize().multiplyScalar(3 + 3 * k).setY(3.5) }));
  }
  /** combat.melee: how much further a hammer blow sends an enemy than a fist. */
  meleeKnock(i) { return this.hasHammer(i) ? 1.9 : 1; }
  /** World position of the hammer head in hand i. */
  headPos(i, out) { const w = this.g.rig.hands[i]; return this.headOff(i, out).applyQuaternion(w.quat).add(w.pos); }
  /** Velocity of the hammer head in hand i from your own arm (walking, flying and turning don't count): swings and throws. */
  headVel(i, out) { return out.copy(this.hv[i]); }
  trackHead(dt) {
    const g = this.g, inp = g.input, yaw = g.rig.yaw;
    for (let i = 0; i < 2; i++) {
      const ih = inp.hands[i]; if (!ih.present || dt <= 0) { this.hOk[i] = false; this.hv[i].set(0, 0, 0); continue; }
      const p = this.headOff0(i, _a).applyQuaternion(ih.q).add(ih.p); // room space (where your arm puts it: punches, raises and throws read this)
      if (this.hOk[i]) _b.subVectors(p, this.hl[i]).multiplyScalar(1 / dt);
      if (!this.hOk[i] || _b.lengthSq() > 30 * 30) this.hv[i].set(0, 0, 0); // (faster than any swing: tracking jumped, or came back after a pause)
      else this.hv[i].lerp(_b.applyAxisAngle(Y, yaw), 1 - Math.exp(-28 * dt));
      this.hl[i].copy(p); this.hOk[i] = true;
    }
    for (let i = 0; i < 2; i++) this.heftStep(i, dt);
  }
  /** combat.melee: the hand holding the hammer strikes with the hammer head, at the head's speed. */
  meleePoint(i) { if (this.formT > 0 && i !== this.basic.hand && this.held2.visible) { const m = this.mp2 || (this.mp2 = { p: new THREE.Vector3(), dir: new THREE.Vector3(), sp: 0, r: 0.32 }); this.headPos(i, m.p); m.sp = this.hw[i].length(); m.dir.copy(this.hw[i]).normalize(); return m; }
    if (i !== this.basic.hand || !this.basic.wielded) return null; const m = this.mp; this.headPos(i, m.p); m.sp = this.hw[i].length(); m.dir.copy(this.hw[i]).normalize(); return m; } // (the head's own speed: a flick of the wrist barely moves it, a real swing does)

  tick(dt) {
    this.trackHead(this.g.realDt > 0 ? this.g.realDt : dt); super.tick(dt); // (your arm moves in real time, even while the world is in slow motion)
    this.flight(dt); this.ultInput(dt); this.heftPose(dt); this.heftFeel(dt); this.swingTrail(dt); this.shards.update(dt);
    if (this.slam) this.slamTick(dt);
    if (this.after) this.afterTick(dt);
    if (this.formT > 0) this.formTick(dt);
    if (this.crackT > 0) { this.crackT -= dt; this.crack.material.opacity = Math.min(1, this.crackT / 1.5); if (this.crackT <= 0 && this.crack.parent) this.crack.parent.remove(this.crack); }
  }

  // ---- flight (with ram) -----------------------------------------------------------------------------------------------
  flight(dt) {
    const g = this.g, P = g.player, B = this.basic, hi = B.hand, w = g.rig.hands[hi];
    const sh = _a.copy(g.rig.head).addScaledVector(g.rig.headUp, -0.22).addScaledVector(g.rig.headRight, hi === 1 ? 0.17 : -0.17);
    const arm = _b.copy(w.pos).sub(sh), ext = arm.length(); if (ext > 1e-4) arm.multiplyScalar(1 / ext);
    const can = w.present && B.wielded && P.handFree(hi) && !P.dead && P.energy > 1 && !this.slam;
    // twirling: hold the hammer hand's trigger and it spins in your hand, crackling, for as long as you hold it
    if (this.allFour()) this.trigLock = true; else if (!g.input.hands[hi].triggerHeld) this.trigLock = false; // (coming out of the Transformation gesture never twirls or throws)
    const v = this.hv[hi], trig = can && !this.flying && g.input.hands[hi].triggerHeld && !this.trigLock;
    if (trig) { if (this.spunT <= 0) this.whirl(hi, true); else this.spunT = Math.max(this.spunT, FLY.grace); } this.twirlHeld = trig;
    if (this.spunT > 0 && !B.wielded) this.whirlEnd();
    if (this.spunT > 0) {
      this.spunT -= dt; const hp = this.headPos(hi, _t), hex = this.lhex();
      if (Math.random() < 0.5) g.fx.bolt(hp, _c.copy(hp).add(_a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.6)), { r: 0.012, hex, jag: 0.3, seg: 4, branches: 0, life: 0.07 });
      this.ringT -= dt; if (this.ringT <= 0) { this.ringT = 0.16; g.fx.ring(w.pos, _c.set(1, 0, 0).applyQuaternion(w.quat), hex, 0.5, 0.2); if (this.heft[hi].hold <= 0) g.input.pulse(hi, 0.12 + 0.28 * this.twirlW / HEFT.spin, 45); } // the blur of the spinning head, and its beat in your hand growing as it gets up to speed
    }
    g.sfx.ok && g.sfx.loop('whirl', 0.5 * Math.min(1, this.twirlW / HEFT.spin), 0.55 + 0.4 * this.twirlW / HEFT.spin); // the beat of it going round, deeper while it is still getting up to speed
    sh.copy(g.rig.head).addScaledVector(g.rig.headUp, -0.22).addScaledVector(g.rig.headRight, hi === 1 ? 0.17 : -0.17); arm.copy(w.pos).sub(sh); if (ext > 1e-4) arm.multiplyScalar(1 / ext); // (_a, _b were reused above)
    const punch = can && !this.flying && this.charged() && v.dot(arm) > FLY.punch && ext > 0.32; // "charge it up just like the throw", then make the throw and do not let go
    const was = this.flying; this.flying = can && (was ? ext > FLY.minArm && arm.y > FLY.down : punch);
    if (punch) { this.whirlEnd(); this.flights++; }
    if (this.flying) {
      this.thrust.copy(arm); this.flyK = clamp((ext - FLY.minArm) / (FLY.fullArm - FLY.minArm), 0, 1);
      if (!was) { g.sfx.play('zap', w.pos, 0.6, 0.7); g.sfx.play('whoosh', null, 0.6, 0.9); P.clearContacts(); this.burstShards(hi, 8, true); g.input.pulse(hi, 1, 120); } // the hammer tears off and takes you with it: a star of blue blades round it, a hard tug in that hand
      this.shardT -= dt; if (this.shardT <= 0 && P.vel.length() > 10) { this.shardT = 0.07 + Math.random() * 0.06; this.burstShards(hi, 1, false); }
      this.sparkT -= dt; if (this.sparkT <= 0) { this.sparkT = 0.03; const hp = this.headPos(hi, _t); g.fx.sparkAt(hp.x, hp.y, hp.z, (Math.random() - 0.5) * 3 - this.thrust.x * 4, (Math.random() - 0.5) * 3 - this.thrust.y * 4, (Math.random() - 0.5) * 3 - this.thrust.z * 4, this.lhex(), 0.07, 0.3, 0, 1); }
      if (Math.random() < 0.3) g.input.pulse(hi, 0.15 + this.flyK * 0.3, 25);
      this.flightFx(); this.ram();
    } else { this.flyK = 0; this.dropStreaks(); }
    g.sfx.ok && g.sfx.loop('thruster', this.flying ? 0.1 + this.flyK * 0.25 : 0, 0.6 + this.flyK * 0.5);
  }
  /** Speed shards. At the start: a star of them round the hammer head, splayed out behind it. In flight: one at a time, ahead of you and off to the side, lying along your path. */
  burstShards(hi, n, start) {
    const g = this.g, P = g.player, f = _sd.copy(start || P.vel.lengthSq() < 4 ? this.thrust : P.vel).normalize(), r = _sr.crossVectors(f, Y); if (r.lengthSq() < 1e-3) r.copy(g.rig.headRight); r.normalize(); const u = _su.crossVectors(r, f), hp = this.headPos(hi, _t), hex = this.formT > 0 ? YELLOW : 0x18a4ff;
    for (let k = 0; k < n; k++) { const a = start ? (k + Math.random() * 0.6) / n * Math.PI * 2 : Math.random() * Math.PI * 2, rad = start ? 0.25 + Math.random() * 0.35 : 0.7 + Math.random() * 1.3, cs = Math.cos(a) * rad, sn = Math.sin(a) * rad;
      if (start) { // splayed back and outward from the head
        const d = _e.copy(f).multiplyScalar(-1).addScaledVector(r, Math.cos(a) * 0.9).addScaledVector(u, Math.sin(a) * 0.9).normalize(); this.shards.add(_sp.copy(hp).addScaledVector(r, cs).addScaledVector(u, sn), d, 0.9 + Math.random() * 1.4, 0.35 + Math.random() * 0.35, hex);
      } else this.shards.add(_sp.copy(hp).addScaledVector(f, 4 + Math.random() * 6).addScaledVector(r, cs).addScaledVector(u, sn), _e.copy(f).multiplyScalar(-1), 2.2 + Math.random() * 3, 0.25 + Math.random() * 0.3, hex); }
  }
  /** Lightning streaming past on both sides while you fly, and crackling off the hammer head. */
  flightFx() {
    const g = this.g, P = g.player, sp = P.vel.length(); if (sp < 5) { this.dropStreaks(); return; }
    const f = _d.copy(P.vel).multiplyScalar(1 / sp), side = _e.crossVectors(f, Y); if (side.lengthSq() < 1e-3) side.copy(g.rig.headRight); side.normalize(); const hex = this.lhex();
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1, a = _a.copy(g.rig.head).addScaledVector(side, s * 1.15).addScaledVector(Y, -0.45).addScaledVector(f, 2.6), b = _b.copy(a).addScaledVector(f, -7.5).addScaledVector(side, s * 0.7);
      this.streaks[k] = g.fx.keepBolt(this.streaks[k], this.streakTag[k], a, b, { r: 0.028, hex, jag: 0.05, seg: 14, branches: 1, alpha: 0.45 + 0.5 * this.flyK });
    }
    if (Math.random() < 0.3) { const hp = this.headPos(this.basic.hand, _t); g.fx.bolt(hp, _c.copy(hp).addScaledVector(f, 0.8 + Math.random() * 0.8).add(_a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.6)), { r: 0.014, hex, jag: 0.3, seg: 5, branches: 0, life: 0.08 }); }
  }
  dropStreaks() { for (let k = 0; k < 2; k++) this.streaks[k] = this.g.fx.dropBolt(this.streaks[k], this.streakTag[k]); }
  /** Flying hammer-first into enemies rams them (the hammer head, or your body). */
  ram() {
    const g = this.g, P = g.player, sp = P.vel.length(); if (sp < RAM.minSpeed) return; const hp = this.headPos(this.basic.hand, this.ramAt);
    g.enemies.inRadius(hp, RAM.radius, (e) => this.ramHit(e, sp, hp)); g.enemies.inRadius(P.c, 0.7, (e) => this.ramHit(e, sp, P.c));
  }
  ramHit(e, sp, at) {
    const g = this.g, P = g.player, now = g.time; if ((this.rammed.get(e) ?? -9) > now - RAM.again) return; if (this.rammed.size > 40) this.rammed.clear(); this.rammed.set(e, now);
    strike(this, e, (RAM.dmg + RAM.perSpeed * sp) * this.pow({ slot: 3 }), at, el('lightning'), { knock: _a.copy(P.vel).normalize().multiplyScalar(14).setY(4) });
    this.splash(e.pos, this.lhex(), 1.3); if (this.formT > 0) this.chainFrom(e, 2, 0.4);
    P.vel.multiplyScalar(0.88); P.shake = Math.max(P.shake, 0.25); g.input.pulse(this.basic.hand, 1, 90); g.sfx.play('hit', at, 1, 0.8); g.sfx.play('zap', at, 0.6, 1.1); this.rams++;
  }

  // ---- hits ------------------------------------------------------------------------------------------------------------
  /** The splash of light where the hammer lands: a flash, sparks and short bolts (more of them in storm form). */
  splash(p, hex, s = 1) {
    const fx = this.g.fx; fx.flash(p, 0xffffff, 0.8 * s, 0.08); fx.flash(p, hex, 1.8 * s, 0.2); fx.burst(p, hex, Math.round(20 * s), 7 * s, 0.09, 0.4);
    const n = this.formT > 0 ? 6 : 3;
    for (let k = 0; k < n; k++) { _c.set(Math.random() - 0.5, Math.random() * 0.9 - 0.25, Math.random() - 0.5).normalize().multiplyScalar((0.7 + Math.random() * 0.8) * s); fx.bolt(p, _t.copy(p).add(_c), { r: 0.022 * s, hex, jag: 0.28, seg: 5, branches: 0, life: 0.16 }); }
  }
  /** Every hammer hit (swing or throw, from the Hammer basic): cyan splash; in storm form a big yellow star that chains to two more enemies. */
  hammerHit(e, kind, sp = 0, i = this.basic.hand) {
    if (kind === 'swing') { // a blow you can feel: the head stops dead, a long jolt, a low crack and ring, and a hard one makes the world flinch
      const g = this.g, S = this.heft[i], at = this.headPos(i, _hp), k = Math.min(1, sp / 8); S.hold = 0.18; g.input.pulse(i, 1, 150);
      g.sfx.play('hit', at, 1, 0.62); g.sfx.play('clank', at, 0.35 + 0.4 * k, 0.55); if (sp > HEFT.hardHit) g.sfx.play('stomp', at, 0.5 + 0.4 * k, 1.3);
      g.fx.ring(at, _hx.copy(this.hw[i]).normalize(), this.lhex(), 0.8 + 1.4 * k, 0.25); g.fx.burst(at, 0xffffff, 8 + Math.round(10 * k), 5 + 4 * k, 0.07, 0.3);
      S.v.multiplyScalar(-0.2); // (it bounces off them instead of sailing through)
      if (sp > HEFT.hardHit) { this.hardHits++; g.slowmo && g.slowmo(0.15, 0.07); }
    }
    const near = kind === 'swing'; if (this.formT > 0) { this.splash(e.pos, YELLOW, near ? 1 : 1.5); this.chainFrom(e, 2, 0.35); } else this.splash(e.pos, CYAN, near ? 0.7 : 1); }
  chainFrom(e0, n, mul) {
    const g = this.g; let src = e0; const done = new Set([e0]);
    for (let k = 0; k < n; k++) {
      let best = null, bd = 12; for (const e of g.enemies.list) { if (!e.alive || done.has(e)) continue; const d = e.pos.distanceTo(src.pos); if (d < bd) { bd = d; best = e; } }
      if (!best) break; done.add(best); g.fx.bolt(src.pos, best.pos, { r: 0.03, hex: this.lhex(), jag: 0.14, seg: 9, branches: 1, life: 0.28 });
      strike(this, best, (this.basic.b.dmg || 36) * mul * this.pow(this.basic.b), best.pos, el('storm')); src = best;
    }
  }
  /** A lightning strike from the sky onto a point. */
  pillar(at, hex, r = 0.12) {
    const g = this.g, top = _t.copy(at).add(_a.set((Math.random() - 0.5) * 3, 30, (Math.random() - 0.5) * 3));
    g.fx.bolt(top, at, { r, hex, jag: 0.05, seg: 18, branches: 2, life: 0.4 }); g.fx.bolt(top, at, { r: r * 0.45, hex: 0xffffff, jag: 0.07, seg: 14, branches: 1, life: 0.25 });
    g.fx.flash(at, hex, 4, 0.25); g.fx.ring(_b.copy(at).setY(at.y + 0.05), Y, hex, 2.4, 0.35); g.fx.burst(at, hex, 16, 6, 0.08, 0.35); g.sfx.play('zap', at, 0.9, 0.8);
  }

  // ---- ultimates: hold Y = Lightning Slam, hold Y + B = Transformation ---------------------------------------------------
  ultInput(dt) {
    const g = this.g, P = g.player, inp = g.input, B = this.basic, hi = B.hand, w = g.rig.hands[hi], H0 = inp.hands[0], H1 = inp.hands[1];
    const ready = P.ult >= 100 && !this.slam && this.formT <= 0 && !P.dead;
    // Transformation: press all the triggers (both grips and both triggers) with your hands together
    const all = H0.gripHeld && H1.gripHeld && H0.triggerHeld && H1.triggerHeld, together = g.rig.hands[0].present && g.rig.hands[1].present && g.rig.hands[0].pos.distanceTo(g.rig.hands[1].pos) < 0.3;
    this.fHold = ready && all && together ? this.fHold + dt : 0;
    if (this.fHold >= 0.35) { this.fHold = 0; this.uHold = 0; this.ultHold = 0; this.transform(); inp.pulse(0, 1, 200); inp.pulse(1, 1, 200); return; }
    // Lightning Slam: twirl the hammer (hold its trigger), then raise it straight up over your head
    const up = ready && !all && B.wielded && this.spunT > 0 && w.present && w.pos.y > g.rig.head.y + 0.08 && w.dir && w.dir.y > 0.5;
    if (!up) { this.uHold = 0; this.ultHold = 0; return; }
    this.uHold += dt; this.ultHold = this.uHold / SLAM.raise; inp.pulse(hi, 0.2 + this.uHold, 20);
    if (Math.random() < 0.6) { const hp = this.headPos(hi, _t); g.fx.bolt(_c.copy(hp).add(_a.set((Math.random() - 0.5) * 2, 3 + Math.random() * 2, (Math.random() - 0.5) * 2)), hp, { r: 0.016, hex: this.lhex(), jag: 0.25, seg: 6, branches: 1, life: 0.08 }); }
    if (this.uHold >= SLAM.raise) { this.uHold = 0; this.ultHold = 0; this.whirlEnd(); this.ultimate(); inp.pulse(0, 1, 200); inp.pulse(1, 1, 200); }
  }
  /** Lightning Slam: leap high; a ring of lightning marks where you will land (it follows your gaze); then you crash down onto it. */
  ultimate() {
    const g = this.g, P = g.player; P.ult = 0; this.flying = false; this.dropStreaks();
    P.clearContacts(); P.vel.set(P.vel.x * 0.3, SLAM.up, P.vel.z * 0.3); P.invuln = Math.max(P.invuln, 4);
    this.slam = { t: 0, down: false, at: new THREE.Vector3() }; this.aimSlam(this.slam.at); this.showTarget(true);
    const c = _c.set(P.c.x, P.floorY + 0.1, P.c.z), hex = this.lhex(); g.fx.ring(c, Y, hex, 4, 0.4); g.fx.flash(c, hex, 3, 0.15); g.fx.burst(c, hex, 26, 6, 0.08, 0.4);
    for (let k = 0; k < 3; k++) g.fx.bolt(c, _t.copy(c).add(_a.set((Math.random() - 0.5) * 2.5, 2 + Math.random() * 2, (Math.random() - 0.5) * 2.5)), { r: 0.03, hex, jag: 0.2, seg: 7, branches: 1, life: 0.25 });
    g.sfx.play('charge', null, 0.9, 0.9); g.sfx.play('zap', c, 0.9, 0.7); g.sfx.play('ult', null, 0.8);
  }
  /**
   * Where the slam lands: the enemy you look at; else the ground you look at (looking level or up: the ground 8 m ahead), within reach,
   * snapped onto an enemy standing close to that spot.
   */
  aimSlam(out) {
    const g = this.g, P = g.player, rig = g.rig, d0 = rig.headDir, e = this.pickEnemy(rig.head, d0, 40, 14, false);
    if (e) out.copy(e.pos);
    else {
      const h = d0.y < -0.05 ? g.collision.raycast(rig.head.x, rig.head.y, rig.head.z, d0.x, d0.y, d0.z, 80) : null;
      if (h) out.copy(rig.head).addScaledVector(d0, h.t); else { _a.set(d0.x, 0, d0.z); if (_a.lengthSq() < 1e-4) _a.set(0, 0, -1); _a.normalize(); out.copy(P.c).addScaledVector(_a, 8); }
    }
    _a.set(out.x - P.c.x, 0, out.z - P.c.z); const d = _a.length(); if (d > SLAM.reach) { out.x = P.c.x + _a.x / d * SLAM.reach; out.z = P.c.z + _a.z / d * SLAM.reach; }
    if (!e) { let best = null, bd = 3.5; for (const q of g.enemies.list) { if (!q.alive || q.passive) continue; const dd = Math.hypot(q.pos.x - out.x, q.pos.z - out.z); if (dd < bd) { bd = dd; best = q; } } if (best) { out.x = best.pos.x; out.z = best.pos.z; } }
    const gy = g.collision.groundHeight(out.x, out.z, Math.max(out.y, P.c.y) + 0.5, 0); out.y = gy > -1e8 ? gy : P.floorY; return out;
  }
  slamTick(dt) {
    const g = this.g, P = g.player, S = this.slam; S.t += dt;
    if (!S.down) { // rise, then hang at the top until you swing the hammer down (or it dives on its own after a while)
      this.aimSlam(S.at); if (!S.top && ((S.t > 0.25 && P.vel.y < 1.5) || S.t > SLAM.apex)) { S.top = true; S.topT = 0; g.sfx.play('charge', null, 0.6, 1.2); }
      const hi = this.basic.hand; if (S.top) S.topT += dt;
      if (S.top && ((S.topT > 0.15 && this.hv[hi].y < -SLAM.swing) || S.topT > SLAM.hang)) { S.down = true; S.t = 0; g.sfx.play('whoosh', null, 0.9, 0.6); g.sfx.play('zap', null, 0.7, 0.5); }
    }
    else if (S.t > SLAM.time || (P.grounded && S.t > 0.05)) { this.slamImpact(1); return; }
    this.drawTarget(dt);
    if (S.down && Math.random() < 0.6) g.fx.sparkAt(P.c.x + (Math.random() - 0.5) * 0.8, P.c.y - 0.6, P.c.z + (Math.random() - 0.5) * 0.8, 0, 6, 0, this.lhex(), 0.09, 0.3, 0, 1);
  }
  slamImpact(ny = 1) {
    const g = this.g, P = g.player; if (!this.slam) return; this.slam = null; this.showTarget(false);
    const gy = g.collision.groundHeight(P.c.x, P.c.z, P.c.y + 0.5, 0), floor = ny > 0.5 && gy > -1e8 ? gy : P.floorY;
    const c = new THREE.Vector3(P.c.x, (ny > 0.5 ? floor : P.c.y) + 0.08, P.c.z), R = SLAM.radius, hex = this.lhex(), E = el('lightning'), dmg = SLAM.dmg * this.pow(this.ult);
    P.vel.set(0, 0, 0); P.invuln = Math.max(P.invuln, 0.8); P.shake = Math.max(P.shake, 1.2);
    g.enemies.inRadius(c, R, (e, d) => { const f = d < R * 0.4 ? 1 : 1 - 0.45 * (d - R * 0.4) / (R * 0.6); strike(this, e, dmg * f, c, E, { knock: _a.copy(e.pos).sub(c).setY(0).normalize().multiplyScalar(13).setY(7) }); });
    // a white flash, two shockwave rings, white streaks racing out over the ground, a lightning pillar, chunks of street and a crater
    g.fx.flash(c, 0xffffff, 2.5, 0.14); g.fx.flash(c, hex, 4, 0.3); g.fx.ring(c, Y, 0xffffff, R * 1.1, 0.45); g.fx.ring(c, Y, hex, R * 0.7, 0.7); g.fx.burst(c, hex, 40, 12, 0.11, 0.6);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.random() * 0.5, L = R * (0.55 + Math.random() * 0.45); g.fx.bolt(_a.set(c.x, c.y + 0.15, c.z), _b.set(c.x + Math.cos(a) * L, c.y + 0.1, c.z + Math.sin(a) * L), { r: 0.04, hex: 0xeaf8ff, jag: 0.1, seg: 7, branches: 1, life: 0.32 }); }
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + Math.random(), r = 2.8 + Math.random() * 1.5; g.fx.bolt(_d.set(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r), _b.set(c.x + Math.cos(a) * (r + 0.6), c.y + 2.5 + Math.random() * 1.5, c.z + Math.sin(a) * (r + 0.6)), { r: 0.035, hex, jag: 0.15, seg: 8, branches: 1, life: 0.35 }); } // lightning leaping up out of the cracks
    if (ny > 0.5) { // chunks of street thrown up in a ring around you, not into your face
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.random() * 0.6, r = 2.2 + Math.random() * 2.2; g.fx.debrisAt(_d.set(c.x + Math.cos(a) * r, floor + 0.2, c.z + Math.sin(a) * r), 0x4a4440, 4, 7, floor); }
      this.crater(c, floor, R * 0.55);
    }
    g.sfx.play('stomp', c, 1.2, 0.7); g.sfx.play('zap', c, 1, 0.6); g.sfx.play('cannon', c, 0.8, 0.6); g.input.pulse(0, 1, 160); g.input.pulse(1, 1, 160);
    // aftershock: lightning strikes the closest enemies around the crater, one after another
    const list = g.enemies.list.filter((e) => e.alive && e.pos.distanceTo(c) < R * 1.7).sort((x, y) => x.pos.distanceTo(c) - y.pos.distanceTo(c)).slice(0, 4);
    this.after = list.length ? { list, i: 0, t: 0.18 } : null;
    // 0.20, Ragnarok: the ground it hit stays alive with lightning for a few seconds (one field at a time)
    if (ny > 0.5) { this.live = this.live.filter((l) => { if (l.ragnarok) { l.end(); return false; } return true; }); const f = new Field(this, { dur: FIELD.dur, radius: FIELD.radius, dps: FIELD.dps, el: E, hex, ult: true, bolts: true }, c); f.ragnarok = true; this.live.push(f); this.fields = (this.fields || 0) + 1; g.hud && g.hud.toast('RAGNAROK', hex, 1.4); }
  }
  afterTick(dt) {
    const A = this.after; A.t -= dt; if (A.t > 0) return; A.t = 0.13; const e = A.list[A.i++];
    if (e && e.alive) { this.pillar(e.pos, this.lhex(), 0.1); strike(this, e, SLAM.dmg * 0.3 * this.pow(this.ult), e.pos, el('lightning')); }
    if (A.i >= A.list.length) this.after = null;
  }
  crater(c, floor, r) {
    if (!this.crack) { this.crack = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.crack.renderOrder = 2; }
    const m = this.crack; m.position.set(c.x, floor + 0.02, c.z); m.scale.setScalar(r); m.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2); m.material.opacity = 1; this.g.scene.add(m); this.crackT = 5;
  }
  /** The landing marker: a glowing disc and a ring the size of the blast, with three arcs of lightning chasing round its edge. */
  showTarget(on) {
    const g = this.g;
    if (on && !this.tgt) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xbfeaff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      disc.rotation.x = ring.rotation.x = -Math.PI / 2; disc.renderOrder = ring.renderOrder = 17; const grp = new THREE.Group(); grp.add(disc, ring);
      this.tgt = { grp, disc, ring, arcs: [null, null, null], tags: [{}, {}, {}], spin: 0 };
    }
    const T = this.tgt; if (!T) return;
    if (on) g.scene.add(T.grp); else { T.grp.parent && T.grp.parent.remove(T.grp); for (let k = 0; k < 3; k++) T.arcs[k] = g.fx.dropBolt(T.arcs[k], T.tags[k]); }
  }
  drawTarget(dt) {
    const T = this.tgt, S = this.slam; if (!T || !S) return; const g = this.g, R = SLAM.radius, pulse = 0.5 + 0.5 * Math.sin(g.time * 14), hex = this.lhex();
    T.grp.position.set(S.at.x, S.at.y + 0.06, S.at.z); T.disc.scale.setScalar(2.4 + pulse * 0.3); T.ring.scale.setScalar(R); T.ring.material.opacity = 0.55 + 0.35 * pulse; T.ring.material.color.setHex(hex); T.spin += dt * 3.2;
    for (let k = 0; k < 3; k++) {
      const a0 = T.spin + k * 2.094, P = this.arcPts;
      for (let j = 0; j < P.length; j++) { const a = a0 + j * 0.22; P[j].set(S.at.x + Math.cos(a) * R * 1.02, S.at.y + 0.25 + Math.sin(g.time * 9 + j) * 0.12, S.at.z + Math.sin(a) * R * 1.02); }
      T.arcs[k] = g.fx.keepBolt(T.arcs[k], T.tags[k], P, null, { r: 0.035, hex, jag: 0.04, seg: 12, branches: 1 });
    }
  }
  /** Transformation (special ultimate): storm form with yellow lightning: hits 2.5x harder and chain, bolts from the sky, faster flight. */
  transform() {
    const g = this.g, P = g.player; P.ult = 0; this.formMax = this.formT = FORM.dur + this.mod('form'); this.skyT = 0.6;
    this.buffs = this.buffs.filter((b) => !b.form); this.addBuff({ form: true, dur: this.formT, dmg: FORM.dmg, speed: FORM.speed, armor: FORM.armor, hex: YELLOW });
    P.invuln = Math.max(P.invuln, 1.5); P.heal(P.maxHp * 0.25); g.slowmo && g.slowmo(0.4, 0.5);
    const gy = g.collision.groundHeight(P.c.x, P.c.z, P.c.y + 0.5, 0), c = _c.set(P.c.x, gy > -1e8 ? gy : P.floorY, P.c.z);
    // the sky splits: a bolt lands right in front of you (one on your own head would fill your view) and lightning crawls up around you
    _e.copy(g.rig.headDir).setY(0); if (_e.lengthSq() < 1e-4) _e.set(0, 0, -1); _e.normalize(); this.pillar(_d.copy(c).addScaledVector(_e, 3.5), YELLOW, 0.14);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.fx.bolt(_d.set(c.x + Math.cos(a) * 1.2, c.y + 0.05, c.z + Math.sin(a) * 1.2), _b.set(c.x + Math.cos(a + 0.6) * 1.6, c.y + 2.6 + Math.random(), c.z + Math.sin(a + 0.6) * 1.6), { r: 0.025, hex: YELLOW, jag: 0.18, seg: 7, branches: 1, life: 0.5 }); }
    g.fx.flash(P.c, YELLOW, 3, 0.35); g.fx.ring(_d.copy(c).setY(c.y + 0.1), Y, YELLOW, 9, 0.6); g.fx.burst(P.c, YELLOW, 60, 10, 0.1, 0.7);
    g.enemies.inRadius(c, 7, (e) => strike(this, e, 60 * this.pow(this.ult), c, el('storm'), { knock: _a.copy(e.pos).sub(c).setY(0).normalize().multiplyScalar(12).setY(5) }));
    g.sfx.play('ult', null, 1); g.sfx.play('zap', c, 1, 0.5); g.sfx.play('charge', null, 0.9, 1.3); P.shake = Math.max(P.shake, 0.8); g.input.pulse(0, 1, 250); g.input.pulse(1, 1, 250);
    const p = this.pstate; p.n = 5; p.full = true; p.t = g.time; g.hud && g.hud.toast && g.hud.toast('TRANSFORMATION', YELLOW, 2.2);
  }
  formTick(dt) {
    const g = this.g, P = g.player, B = this.basic, hi = B.hand; this.formT -= dt;
    const oi = hi === 1 ? 0 : 1; if (this.held2.parent !== this.hands[oi].mesh) { this.hands[oi].mesh.add(this.held2); this.held2.position.set(oi === 1 ? HOLD.x : -HOLD.x, HOLD.y, 0); } this.held2.visible = g.input.hands[oi].gripHeld; // two hammers: the other hand wields a second one while it grips
    const p = this.pstate; p.n = 5; p.full = true; p.t = g.time; // Lightning Charge stays full in storm form
    this.skyT -= dt; if (this.skyT <= 0) { // the storm strikes the nearest enemy about once a second
      this.skyT = FORM.sky; let best = null, bd = FORM.skyRange; for (const e of g.enemies.list) { if (!e.alive || e.passive) continue; const d = e.pos.distanceTo(P.c); if (d < bd) { bd = d; best = e; } }
      if (best) { this.pillar(best.pos, YELLOW, 0.13); strike(this, best, FORM.skyDmg * this.pow(this.ult), best.pos, el('storm')); }
    }
    // the hammer crackles with yellow lightning, and fast swings leave a crescent of light behind its head
    if (B.wielded) {
      const hp = this.headPos(hi, _t); if (this.lastOk && this.hv[hi].length() > 4) g.fx.flashBeam(this.lastHead, hp, 0.055, YELLOW, 0.2); this.lastHead.copy(hp); this.lastOk = true;
      if (Math.random() < 0.45) g.fx.bolt(hp, _c.copy(hp).add(_a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.7)), { r: 0.012, hex: YELLOW, jag: 0.35, seg: 4, branches: 0, life: 0.07 });
    } else this.lastOk = false;
    if (Math.random() < 0.25) { const w = g.rig.hands[hi === 1 ? 0 : 1]; if (w.present) g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (Math.random() - 0.5) * 1.5, Math.random() * 1.5, (Math.random() - 0.5) * 1.5, YELLOW, 0.05, 0.25, 0, 1); }
    if (this.formT <= 0) this.endForm();
  }
  endForm() {
    const g = this.g; this.formT = 0; this.held2.visible = false; this.buffs = this.buffs.filter((b) => !b.form); this.pstate.n = 0; this.pstate.full = false; this.lastOk = false;
    g.sfx.play('charge', null, 0.5, 0.6); g.fx.burst(g.player.c, YELLOW, 20, 4, 0.06, 0.5); g.hud && g.hud.toast && g.hud.toast('Storm form ended', 0xbfeaff, 1.6);
  }

  // ---- physics ---------------------------------------------------------------------------------------------------------
  physics(h) {
    super.physics(h); const P = this.g.player;
    if (this.slam) {
      const S = this.slam; P.walkEnabled = false;
      if (!S.down) { const k = 1 - Math.exp(-3 * h); P.vel.x += ((S.at.x - P.c.x) * 0.9 - P.vel.x) * k; P.vel.z += ((S.at.z - P.c.z) * 0.9 - P.vel.z) * k; if (S.top) { P.gravityScale = 0; P.vel.y *= 1 - Math.min(1, 6 * h); } } // drift over the target while rising, then hang there
      else { P.gravityScale = 0; P.maxSpeed = 70; _a.set(S.at.x - P.c.x, S.at.y - P.c.y, S.at.z - P.c.z); const d = _a.length(); if (d > 0.05) P.vel.copy(_a.multiplyScalar(SLAM.dive / d)); else P.vel.set(0, -SLAM.dive, 0); }
      return;
    }
    if (!this.flying || this.dashT > 0) return;
    P.gravityScale = 0; P.walkEnabled = false; const sp = FLY.speed * (0.35 + 0.65 * this.flyK) * (1 + this.mod('move')) * (this.formT > 0 ? FORM.flight : 1);
    const k = 1 - Math.exp(-2.6 * h); P.vel.x += (this.thrust.x * sp - P.vel.x) * k; P.vel.y += (this.thrust.y * sp - P.vel.y) * k; P.vel.z += (this.thrust.z * sp - P.vel.z) * k;
    P.energy -= FLY.cost * (0.4 + 0.6 * this.flyK) * h; P.maxSpeed = 70;
  }
  onImpact(v, ny) { super.onImpact(v, ny); if (this.slam && this.slam.down) this.slamImpact(ny); }
  /** Lightning launch: hard pushes off the ground crack like thunder. */
  onLaunch(v) {
    super.onLaunch(v); const g = this.g, P = g.player; if (v < 6.5 || this.flying || this.slam) return;
    P.vel.multiplyScalar(1.22); P.vel.y += 1.5; const c = _a.set(P.c.x, P.floorY + 0.1, P.c.z), E = el('lightning'), hex = this.lhex();
    g.fx.ring(c, _b.set(0, 1, 0), hex, 3.2, 0.35); g.fx.flash(c, hex, 2.5, 0.12); for (let k = 0; k < 3; k++) g.fx.bolt(c, _t.set(c.x + (Math.random() - 0.5) * 3, c.y + 2 + Math.random() * 2, c.z + (Math.random() - 0.5) * 3), { r: 0.02, hex, jag: 0.2, seg: 6, branches: 1, life: 0.18 });
    g.sfx.play('zap', c, 0.8, 0.9); g.input.pulse(0, 0.6, 60); g.input.pulse(1, 0.6, 60);
    g.enemies.inRadius(c, 3.2, (e) => strike(this, e, 12 * this.pow({ slot: 0 }), c, E));
  }
  cleanup() {
    super.cleanup(); this.swing.clear(); this.shards.clear(); this.flying = false; this.dropStreaks(); this.slam = null; this.held2.visible = false; this.spunT = 0; this.twirlHeld = false; this.twirlA = 0; this.twirlW = 0; this.fHold = 0; this.g.sfx.ok && this.g.sfx.loop('whirl', 0); for (const S of this.heft) { S.ok = false; S.q.identity(); } this.after = null; this.showTarget(false); this.uHold = 0; this.lastOk = false;
    if (this.formT > 0) { this.formT = 0; this.pstate.n = 0; this.pstate.full = false; }
    if (this.crack && this.crack.parent) this.crack.parent.remove(this.crack); this.crackT = 0;
    if (this.basic.hand !== 1) { this.basic.hand = 1; this.wieldIn(1); } this.basic.wield = false; this.held.visible = false; // gone until the next grip summons it
  }
}
