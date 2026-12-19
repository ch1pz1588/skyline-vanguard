// Reads Quest controllers (and, optionally, tracked hands) from the WebXR frame into one simple state object.
// Everything is in ROOM-LOCAL space here; rig.js converts to world space. Tests can bypass XR with `input.inject`.
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
// Quest Touch grip space relative to its pointing ray (the same offset Meta's emulator uses). Test input that only gives a pointing
// pose gets a realistic grip orientation from this, so hands look the way they will on the headset.
const GRIP_OFF = { left: new THREE.Quaternion(), right: new THREE.Quaternion() };
{ const m = new THREE.Matrix4(); const t = new THREE.Vector3(), sc = new THREE.Vector3();
  m.fromArray([0.99255, 0, -0.12187, 0, 0.08617, 0.70711, 0.70184, 0, 0.08617, -0.70711, 0.70184, 0, 0, 0, 0, 1]); m.decompose(t, GRIP_OFF.left, sc);
  m.fromArray([0.99255, 0, 0.12187, 0, -0.08617, 0.70711, 0.70184, 0, -0.08617, -0.70711, 0.70184, 0, 0, 0, 0, 1]); m.decompose(t, GRIP_OFF.right, sc); }
const FINGER_NAMES = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const SEG = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
/** All 25 WebXR hand joints in a fixed order: wrist, then each finger metacarpal..tip (the thumb has no intermediate). */
const HAND_JOINTS = ['wrist'];
for (const f of FINGER_NAMES) for (const sg of SEG) if (!(f === 'thumb' && sg === 'phalanx-intermediate')) HAND_JOINTS.push(f + '-' + sg);
const JI = Object.fromEntries(HAND_JOINTS.map((n, i) => [n, i]));

export class Hand {
  constructor(side) {
    this.side = side; this.idx = side === 'left' ? 0 : 1;
    this.present = false; this.mode = 'none';              // 'controller' | 'hand' | 'none'
    this.p = new THREE.Vector3(); this.q = new THREE.Quaternion();   // grip pose (where the palm is)
    this.rp = new THREE.Vector3(); this.rq = new THREE.Quaternion(); // target ray pose (where it points)
    this.trigger = 0; this.grip = 0; this.sx = 0; this.sy = 0;       // analog values 0..1 and stick -1..1
    this.a = false; this.b = false; this.click = false;              // A/X, B/Y and thumbstick click
    this.pTrigger = false; this.pGrip = false; this.pA = false; this.pB = false; this.pClick = false; // pressed last frame
    this.triggerDown = false; this.triggerUp = false; this.gripDown = false; this.gripUp = false;
    this.aDown = false; this.bDown = false; this.clickDown = false;
    this.source = null; this.lastPulse = 0;
    this.curls = [0.25, 0.16, 0.2, 0.24, 0.28]; this.spread = 0.45; // finger poses for the hand model: [thumb, index, middle, ring, pinky] 0..1
    this.thumbTouch = false; this.indexTouch = false;
  }
  /** Controller fingers: trigger = index, grip = the other three, the thumb lies down while it touches a button or the stick. */
  padCurls() {
    const t = this.trigger, g = this.grip, c = this.curls;
    c[0] = this.thumbTouch || this.a || this.b || this.click || this.sx || this.sy ? 0.62 : 0.12;
    c[1] = t > 0.02 || this.indexTouch ? 0.3 + t * 0.62 : 0.04;
    const m = 0.1 + g * 0.84; c[2] = m; c[3] = m + 0.04 * (1 - g); c[4] = m + 0.08 * (1 - g);
    this.spread = 0.2 + (1 - Math.max(g, t)) * 0.6;
  }
  // mask: this frame the hand is busy (holding a spirit or a bar), so heroes, gestures and menus see no trigger or grip
  get triggerHeld() { return this.pTrigger && !this.mask; }
  get gripHeld() { return this.pGrip && !this.mask; }
  /** This frame the hand is holding something (a spirit, a bar): heroes, gestures and menus get no buttons from it. */
  busy() { this.mask = true; this.trigger = 0; this.grip = 0; this.triggerDown = this.triggerUp = this.gripDown = this.gripUp = false; this.a = this.b = false; this.aDown = this.bDown = false; }
  /** Called once per frame after raw values are set: derives press/release edges with hysteresis. */
  finishFrame() {
    this.mask = false;
    const trig = this.pTrigger ? this.trigger > 0.3 : this.trigger > 0.55;
    const grip = this.pGrip ? this.grip > 0.3 : this.grip > 0.5;
    this.triggerDown = trig && !this.pTrigger; this.triggerUp = !trig && this.pTrigger;
    this.pressDown = this.triggerDown; // the same edge, kept even when the hand is busy (menus still take clicks while gameplay input is off)
    this.gripDown = grip && !this.pGrip; this.gripUp = !grip && this.pGrip;
    this.aDown = this.a && !this.pA; this.bDown = this.b && !this.pB; this.clickDown = this.click && !this.pClick;
    this.pTrigger = trig; this.pGrip = grip; this.pA = this.a; this.pB = this.b; this.pClick = this.click;
  }
  clear() {
    this.trigger = this.grip = this.sx = this.sy = 0; this.a = this.b = this.click = false; this.thumbTouch = this.indexTouch = false;
  }
}


export class Input {
  constructor() {
    this.head = { p: new THREE.Vector3(0, 1.6, 0), q: new THREE.Quaternion() }; // room-local head pose
    this.hands = [new Hand('left'), new Hand('right')];
    this.inject = null;       // test hook: { head:{p,q}, left:{...Hand fields}, right:{...} } overrides XR
    this.usingHands = false;
    this.deadzone = 0.15;
    this._jm = new Float32Array(16 * HAND_JOINTS.length); this._jp = HAND_JOINTS.map(() => new THREE.Vector3()); this._jspaces = new WeakMap();
  }
  get left() { return this.hands[0]; }
  get right() { return this.hands[1]; }

  update(frame, refSpace) {
    if (this.inject) { this._fromInject(); return; }
    if (!frame || !refSpace) { this.hands.forEach((h) => { h.present = false; h.mode = 'none'; h.clear(); h.finishFrame(); }); return; }
    const vp = frame.getViewerPose(refSpace);
    if (vp) { const t = vp.transform; this.head.p.set(t.position.x, t.position.y, t.position.z); this.head.q.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); }
    for (const h of this.hands) { h.present = false; h.source = null; }
    let handsUsed = false;
    for (const src of frame.session.inputSources) {
      const side = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1;
      if (side < 0) continue;
      const h = this.hands[side]; h.source = src; h.present = true;
      const ray = src.targetRaySpace ? frame.getPose(src.targetRaySpace, refSpace) : null;
      const grip = src.gripSpace ? frame.getPose(src.gripSpace, refSpace) : null;
      if (ray) { const t = ray.transform; h.rp.set(t.position.x, t.position.y, t.position.z); h.rq.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); }
      if (grip) { const t = grip.transform; h.p.set(t.position.x, t.position.y, t.position.z); h.q.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); }
      else { h.p.copy(h.rp); h.q.copy(h.rq).multiply(GRIP_OFF[h.side]); }
      if (src.hand) { h.mode = 'hand'; handsUsed = true; this._readHand(frame, refSpace, src, h, !!grip); }
      else if (src.gamepad) { h.mode = 'controller'; this._readPad(src.gamepad, h); }
      else { h.mode = 'controller'; h.clear(); }
    }
    this.usingHands = handsUsed;
    for (const h of this.hands) { if (!h.present) { h.mode = 'none'; h.clear(); } h.finishFrame(); }
  }

  _readPad(gp, h) {
    const b = gp.buttons, ax = gp.axes;
    h.trigger = b[0] ? b[0].value : 0; h.grip = b[1] ? b[1].value : 0; h.click = !!(b[3] && b[3].pressed);
    h.a = !!(b[4] && b[4].pressed); h.b = !!(b[5] && b[5].pressed);
    h.indexTouch = !!(b[0] && b[0].touched); h.thumbTouch = !!((b[3] && b[3].touched) || (b[4] && b[4].touched) || (b[5] && b[5].touched) || (b[6] && b[6].touched));
    let x = ax.length > 2 ? ax[2] : ax[0] || 0, y = ax.length > 3 ? ax[3] : ax[1] || 0;
    const m = Math.hypot(x, y);
    if (m < this.deadzone) { x = 0; y = 0; } else { const k = (m - this.deadzone) / (1 - this.deadzone) / m; x *= k; y *= k; }
    h.sx = x; h.sy = -y; // WebXR stick Y is +down; we want +up/forward
    h.padCurls();
  }

  /** Hand tracking: pinch = trigger, fist = grip, thumb+middle pinch = A/X, thumb+ring pinch = B/Y. Finger curls come from the joints. */
  _readHand(frame, refSpace, src, h, hasGrip) {
    let spaces = this._jspaces.get(src.hand);
    if (!spaces) { spaces = HAND_JOINTS.map((n) => src.hand.get(n)); this._jspaces.set(src.hand, spaces); }
    const J = this._jp; let ok = false;
    if (frame.fillPoses && spaces.every(Boolean)) { try { ok = frame.fillPoses(spaces, refSpace, this._jm); } catch (e) { ok = false; } if (ok) for (let i = 0; i < J.length; i++) J[i].set(this._jm[i * 16 + 12], this._jm[i * 16 + 13], this._jm[i * 16 + 14]); }
    if (!ok) { ok = true; for (let i = 0; i < J.length; i++) { const jp = spaces[i] ? frame.getJointPose(spaces[i], refSpace) : null; if (!jp) { ok = false; break; } const t = jp.transform.position; J[i].set(t.x, t.y, t.z); } }
    if (!ok) { h.clear(); return; }
    const P = (n) => J[JI[n]]; const d = (a, b) => P(a).distanceTo(P(b));
    const pinch = (tip) => Math.max(0, Math.min(1, (0.05 - d('thumb-tip', tip)) / 0.035));
    h.trigger = pinch('index-finger-tip');
    const curl3 = (d('middle-finger-tip', 'middle-finger-metacarpal') + d('ring-finger-tip', 'middle-finger-metacarpal') + d('pinky-finger-tip', 'middle-finger-metacarpal')) / 3;
    h.grip = Math.max(0, Math.min(1, (0.095 - curl3) / 0.04));
    h.a = pinch('middle-finger-tip') > 0.8 && h.trigger < 0.5; h.b = pinch('ring-finger-tip') > 0.8 && h.trigger < 0.5 && !h.a;
    h.click = false; h.sx = 0; h.sy = 0;
    // finger curls = how much each finger bends, summed over its joints
    const bend = (names) => { let sum = 0; for (let k = 0; k < names.length - 2; k++) { _v.copy(P(names[k + 1])).sub(P(names[k])); _w.copy(P(names[k + 2])).sub(P(names[k + 1])); const l = _v.length() * _w.length(); if (l > 1e-8) sum += Math.acos(Math.max(-1, Math.min(1, _v.dot(_w) / l))); } return sum; };
    for (let f = 0; f < 5; f++) { const n = FINGER_NAMES[f]; const names = f === 0 ? ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'] : SEG.map((sg) => n + '-' + sg);
      h.curls[f] = Math.max(0, Math.min(1, f === 0 ? bend(names) / 1.3 : (bend(names.slice(0)) - 0.1) / 3.9)); }
    _v.copy(P('index-finger-phalanx-intermediate')).sub(P('index-finger-phalanx-proximal')).normalize(); _w.copy(P('pinky-finger-phalanx-intermediate')).sub(P('pinky-finger-phalanx-proximal')).normalize();
    h.spread = Math.max(0, Math.min(1.8, (Math.acos(Math.max(-1, Math.min(1, _v.dot(_w)))) - 0.12) / 0.3));
    if (!hasGrip) { const w = P('wrist'); h.p.set(w.x, w.y, w.z); }
  }

  _fromInject() {
    const inj = this.inject;
    if (inj.head) { if (inj.head.p) this.head.p.set(...inj.head.p); if (inj.head.q) this.head.q.set(...inj.head.q); }
    ['left', 'right'].forEach((side, i) => {
      const h = this.hands[i]; const s = inj[side]; if (!s) { h.present = false; h.clear(); h.finishFrame(); return; }
      h.present = true; h.mode = 'controller';
      if (s.p) { h.p.set(...s.p); h.rp.set(...s.p); } if (s.q) h.rq.set(...s.q); if (s.gq) h.q.set(...s.gq); else h.q.copy(h.rq).multiply(GRIP_OFF[side]);
      h.trigger = s.trigger || 0; h.grip = s.grip || 0; h.sx = s.sx || 0; h.sy = s.sy || 0; h.a = !!s.a; h.b = !!s.b; h.click = !!s.click;
      h.thumbTouch = !!s.thumbTouch; h.indexTouch = !!s.indexTouch; if (s.curls) { for (let k = 0; k < 5; k++) h.curls[k] = s.curls[k]; h.spread = s.spread ?? 0.5; } else h.padCurls();
      h.finishFrame();
    });
  }

  /** Vibrate a controller. Rate limited so we never flood the haptic queue. */
  pulse(side, strength = 0.5, ms = 40) {
    const h = typeof side === 'number' ? this.hands[side] : this.hands[side === 'left' ? 0 : 1];
    const now = performance.now(); if (!h || !h.source || now - h.lastPulse < 30) return; h.lastPulse = now;
    const gp = h.source.gamepad; if (!gp) return;
    try {
      const act = gp.hapticActuators && gp.hapticActuators[0];
      if (act && act.pulse) act.pulse(Math.min(1, strength), ms);
      else if (gp.vibrationActuator && gp.vibrationActuator.playEffect) gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength });
    } catch (e) { /* haptics are optional */ }
  }
}
