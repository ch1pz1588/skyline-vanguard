// Hand gestures for casting powers. A gesture is armed while a FREE hand (not holding a wall) squeezes its grip without the trigger,
// and fires on one quick motion: push (forward), pull (back toward you), raise (up), slam (down), swipe (sideways), or circle (draw a loop).
// Squeezing both grips arms the two-hand gestures: clap (hands together fast) and spread (hands apart fast).
// Speeds are measured on the hand's own motion (relative to the body), so flying or falling never triggers anything.
import * as THREE from 'three';

const _f = new THREE.Vector3(), _r = new THREE.Vector3();
export const GESTURES = { push: 'Push', pull: 'Pull', raise: 'Raise', slam: 'Slam', swipe: 'Swipe', circle: 'Circle', clap: 'Clap', spread: 'Spread' };
export const GESTURE_HELP = {
  push: 'grip + thrust a hand forward', pull: 'grip + yank a hand back', raise: 'grip + sweep a hand up', slam: 'grip + chop a hand down',
  swipe: 'grip + swipe a hand sideways', circle: 'grip + draw a circle', clap: 'both grips + clap', spread: 'both grips + throw your hands apart',
};

export class Gestures {
  constructor(g) {
    this.g = g; this.events = []; this.prevD = 0; this.twoCool = 0; this.count = 0; this.history = [];
    this.h = [0, 1].map(() => ({ on: false, t: 0, cool: 0, ang: 0, lastA: null, cx: 0, cy: 0, n: 0 }));
  }
  update(dt) {
    const g = this.g, inp = g.input, rig = g.rig, P = g.player; this.events.length = 0;
    if (g.mode !== 'world' || !P || P.dead || g.menuOpen || g.inputGuard) { for (const s of this.h) s.on = false; return; }
    _f.copy(rig.headDir); _f.y = 0; if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize(); _r.set(-_f.z, 0, _f.x);
    const L = rig.hands[0], R = rig.hands[1];
    const both = L.present && R.present && inp.left.gripHeld && inp.right.gripHeld && P.handFree(0) && P.handFree(1);
    const d = L.present && R.present ? L.pos.distanceTo(R.pos) : 0; this.twoCool -= dt;
    if (both) {
      const dd = (d - this.prevD) / Math.max(dt, 1e-3);
      if (this.twoCool <= 0 && dd < -2.0 && d < 0.22) this.emit('clap', -1); else if (this.twoCool <= 0 && dd > 2.0 && d > 0.6) this.emit('spread', -1);
    }
    this.prevD = d;
    for (let i = 0; i < 2; i++) {
      const s = this.h[i], h = inp.hands[i], w = rig.hands[i]; s.cool -= dt;
      const armed = !both && w.present && h.gripHeld && !h.triggerHeld && P.handFree(i);
      if (!armed) { s.on = false; continue; }
      if (!s.on) { s.on = true; s.t = 0; s.ang = 0; s.lastA = null; s.n = 0; s.cx = 0; s.cy = 0; }
      s.t += dt;
      const v = w.rel, vf = v.x * _f.x + v.z * _f.z, vr = v.x * _r.x + v.z * _r.z, vu = v.y, sp = Math.hypot(vf, vr, vu);
      // circle: the hand's angle around the running centre of its path, in the plane facing you
      const px = (w.pos.x - rig.head.x) * _r.x + (w.pos.z - rig.head.z) * _r.z, py = w.pos.y - rig.head.y;
      s.n++; const k = 1 / Math.min(s.n, 24); s.cx += (px - s.cx) * k; s.cy += (py - s.cy) * k;
      if (Math.hypot(px - s.cx, py - s.cy) > 0.05 && s.n > 6) { const a = Math.atan2(py - s.cy, px - s.cx); if (s.lastA !== null) { let da = a - s.lastA; da = Math.atan2(Math.sin(da), Math.cos(da)); s.ang += da; } s.lastA = a; }
      if (s.t > 1.8) { s.ang *= 0.5; s.t = 0.9; } // old loops fade
      if (s.cool > 0) continue;
      if (Math.abs(s.ang) > 5.2) { this.emit('circle', i); continue; }
      if (sp < 2.3) continue;
      const af = Math.abs(vf), ar = Math.abs(vr), au = Math.abs(vu);
      if (af >= ar && af >= au) this.emit(vf > 0 ? 'push' : 'pull', i);
      else if (au >= ar) this.emit(vu > 0 ? 'raise' : 'slam', i);
      else this.emit('swipe', i, Math.sign(vr));
    }
  }
  emit(type, hand, side = 0) {
    this.events.push({ type, hand, side }); this.count++; this.history.push(type); if (this.history.length > 12) this.history.shift();
    if (hand >= 0) { this.h[hand].cool = 0.45; this.h[hand].ang = 0; this.g.input.pulse(hand, 0.5, 40); } else { this.twoCool = 0.6; this.g.input.pulse(0, 0.5, 40); this.g.input.pulse(1, 0.5, 40); }
  }
  has(type) { for (const e of this.events) if (e.type === type) return e; return null; }
}
