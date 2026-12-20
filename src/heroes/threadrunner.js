// THREADRUNNER - the rooftop courier, playing with the Webrunner kit from HERO x HERO as its tutorial narrates it:
//   Grip (either hand)              Web Shot: a web flies at that hand's crosshair (each hand has one, which only you see). Hold to keep
//                                   firing. Each hit marks the enemy (up to 3 marks, shown as white webbing wrapped round it).
//   Trigger (either hand)           Web Swing: a web line to what that hand's crosshair is on. Swing on it; two lines are better than one.
//       + Grip, and pull            ... and you pull yourself towards the end of that line. If the line is on an enemy you zip into
//                                   it: a kick, and every web mark on it (and on enemies near it) goes off. Swinging and web hits
//                                   fill the Combo charge, which makes that blast bigger.
//   Grip on both controllers,       Web Slam (ultimate, full meter): the enemy is bound and you are locked in: swing your arms up and
//   aiming at an enemy              down to lift it and slam it into the ground, up to five times (three on a boss).
// Rope-pendulum physics: each line is an inextensible rope from an anchor to your chest. Taut rope = project the body back onto the
// sphere around the anchor and delete outward velocity. Reeling shortens the rope (conserving angular momentum, so swings speed up).
// Hands stick to walls (wall-crawling): a hand on a wall grips the wall, it does not shoot. Passive Thread Sense: incoming shots buzz
// your hands, show where they come from and hit softer.
// 0.20 (the player's master update; the shots are Web Shooters, the lines and zips Web Traversal):
//   Each web mark on an enemy slows it a little more (20%, 35%, 50%).
//   Zips in a row (the next one within 2.5 s of the last landing) hit 25% harder each, up to four.
//   Both grips with a full meter is now SPIDER'S DOMAIN: webs fly out in every direction and every enemy within 16 m is trapped
//   (cannot move for 4 s, fully web-marked). For 8 s a zip into a trapped enemy does double damage. If a crosshair was on an enemy
//   the Web Slam starts on it at once, as before; otherwise you may start one slam on a trapped enemy during the Domain.
import * as THREE from 'three';
import { Hero } from './base.js';
import { T } from '../config/tuning.js';
import { Save } from '../core/save.js';
import { clamp } from '../core/util.js';

const C = T.threadrunner;
// web marks: white webbing wrapped round an enemy, denser with each mark
const WRAP_GEO = new THREE.IcosahedronGeometry(1, 1);
const WRAP_MATS = [0.35, 0.6, 0.9].map((o) => new THREE.MeshBasicMaterial({ color: 0xf2fbff, wireframe: true, transparent: true, opacity: o, depthWrite: false }));
const WRAP_MAT = WRAP_MATS[0];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3();
/** The web-shooter's crosshair: a ring with four ticks and a centre dot (white, tinted per use). */
let XTEX = null;
function crosshairTexture() {
  if (XTEX || typeof document === 'undefined') return XTEX;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 5;
  x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 40, 0, Math.PI * 2); x.stroke(); for (let k = 0; k < 4; k++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(0, -30); x.lineTo(0, -54); x.stroke(); }
  x.beginPath(); x.arc(0, 0, 6, 0, Math.PI * 2); x.fill(); XTEX = new THREE.CanvasTexture(c); XTEX.colorSpace = THREE.SRGBColorSpace; return XTEX;
}

export class Threadrunner extends Hero {
  /** The thread-shooter's sign while a line is out or threads are firing. */
  handPose(i) { const L = this.lines && this.lines[i]; return (L && L.on) || this.shooting[i] || this.wslam ? 'sling' : null; }
  constructor(g) {
    super(g, 'threadrunner');
    this.lines = [0, 1].map(() => ({ on: false, attached: false, t: 0, dur: 0.1, anchor: new THREE.Vector3(), len: 10, enemy: null, beam: null, reel: false, held: null }));
    this.zip = null; this.shooting = [false, false]; this.shootT = [0, 0]; this.warnUntil = 0; this.senseCool = 0;
    this.marks = new Map(); this.charge = 0; this.comboT = 0; this.wslam = null; this.zips = 0; this.slams = 0; this.detonated = 0; this.shots = 0;
    this.chain = 0; this.domainT = 0; this.domSlam = false; this.trapped = new Map(); this.domains = 0; this.lastDomain = 0; this.lastZip = null;
    this.aim = [0, 1].map(() => ({ p: new THREE.Vector3(), enemy: null })); this.ui = null;
  }
  enter() {
    super.enter(); const tx = crosshairTexture(); if (!tx) return;
    if (this.ui) { for (const sp of this.ui) { sp.parent && sp.parent.remove(sp); sp.material.dispose(); } this.ui = null; } // (0.23: enter() runs again on every respawn; the old crosshairs were left behind)
    this.ui = [0, 1].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, fog: false })); sp.renderOrder = 40; sp.visible = false; this.g.scene.add(sp); return sp; });
  }
  /** Where hand i's crosshair is: the enemy it points at (or just beside), else the first wall along its ray, else far ahead. */
  aimHand(i) {
    const g = this.g, w = g.rig.hands[i], A = this.aim[i], o = w.rpos, d = w.dir, range = C.range + this.mod('range');
    const e = this.pickEnemy(o, d, C.rapidRange, g.settingsAim() ? C.rapidCone : 3); A.enemy = e;
    if (e) A.p.copy(e.pos); else { const wh = g.collision.raycast(o.x, o.y, o.z, d.x, d.y, d.z, range); A.p.copy(o).addScaledVector(d, wh ? wh.t : 30); }
    return A;
  }
  drawCrosshairs(free) {
    if (!this.ui) return; const g = this.g, rig = g.rig, show = g.mode === 'world' && !g.player.dead && !g.menuOpen && !this.wslam;
    for (let i = 0; i < 2; i++) {
      const sp = this.ui[i], w = rig.hands[i], A = this.aim[i]; sp.visible = show && w.present && free(i); if (!sp.visible) continue;
      const dist = A.p.distanceTo(rig.head); sp.position.copy(A.p).addScaledVector(_a.copy(rig.head).sub(A.p).normalize(), Math.min(0.3, dist * 0.05));
      sp.scale.setScalar(Math.max(0.06, dist * 0.06)); sp.material.color.setHex(A.enemy ? 0xff5a6e : 0xffffff); sp.material.rotation = A.enemy ? g.time * 2.5 : 0; sp.material.opacity = 0.9;
    }
  }
  cleanup() { if (this.ui) { for (const sp of this.ui) { sp.parent && sp.parent.remove(sp); sp.material.dispose(); } this.ui = null; } for (const L of this.lines) this.dropLine(L); this.zip = null; this.domainT = 0; this.trapped.clear(); this.chain = 0; this.shooting = [false, false]; this.endSlam(); for (const e of [...this.marks.keys()]) this.unmark(e); this.charge = 0; this.comboT = 0; }
  hudRows() { const S = this.wslam; return [{ key: 'Grip', label: 'Web Shooters', frac: 1 - Math.max(0, Math.min(1, Math.max(this.shootT[0], this.shootT[1]) * C.rapidRate)), cost: C.rapidCost }, { key: 'Trigger', label: S ? 'ARMS UP + DOWN' : this.chain > 0 && this.comboT > 0 ? `CHAIN x${this.chain + 1}` : `Web Traversal ${Math.floor(this.charge)}%`, frac: this.charge / 100, cost: 0 }, { key: 'Both grips', label: S ? `Web Slam ${S.n}/${S.max}` : this.domainT > 0 ? `DOMAIN ${Math.ceil(this.domainT)}s` : "Spider's Domain", frac: this.domainT > 0 ? this.domainT / C.domainTime : this.g.player.ult / 100, cost: 0 }]; }
  get customUlt() { return true; } // Web Slam: the grip on both controllers, aiming at an enemy, when the meter is full (see tick)
  get ultHint() { return 'both grips on an enemy'; }
  /** Wall-crawling: hands stick to any wall they touch and climbing is quicker. */
  locoParams() { return { cling: true, jumpMul: 1.25, maxJump: 8.5 }; }
  get swinging() { return this.lines.some((L) => L.on && L.attached && !L.enemy); }

  /** Find where a filament from `o` along `d` would stick. Exact ray first, then a widening cone of rays (aim assist) that prefers points above you. */
  findAnchor(o, d, assist) {
    const g = this.g, col = g.collision, range = C.range + this.mod('range');
    const wh = col.raycast(o.x, o.y, o.z, d.x, d.y, d.z, range);
    if (wh && wh.t > 1.5) return { enemy: null, dist: wh.t, point: _o.set(wh.x, wh.y, wh.z) };
    if (!assist) return null;
    // cone search: build a basis around d
    _u.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize(); _w.crossVectors(d, _u);
    let best = null, bestScore = -1e9; const here = g.player.c;
    for (let ring = 1; ring <= 4; ring++) {
      const ang = (ring * C.assistCone / 4) * Math.PI / 180, tn = Math.tan(ang);
      for (let k = 0; k < 8; k++) {
        const ph = k * Math.PI / 4; _a.copy(d).addScaledVector(_u, Math.cos(ph) * tn).addScaledVector(_w, Math.sin(ph) * tn).normalize();
        const h = col.raycast(o.x, o.y, o.z, _a.x, _a.y, _a.z, range); if (!h || h.t < 6) continue;
        const score = -ring * 10 + clamp(h.y - here.y, -5, 40) * 0.5 - h.t * 0.05; // nearer to the aim line, higher up and not too far
        if (score > bestScore) { bestScore = score; best = { enemy: null, dist: h.t, point: _o.set(h.x, h.y, h.z).clone() }; }
      }
      if (best) break;
    }
    return best;
  }

  fire(i) {
    const g = this.g, w = g.rig.hands[i], L = this.lines[i]; this.dropLine(L);
    const en = this.pickEnemy(w.rpos, w.dir, Math.min(C.zipRange, C.range), g.settingsAim() ? 7 : 3); // an enemy under the crosshair: the line sticks to it
    const res = en ? { enemy: en, dist: en.pos.distanceTo(w.rpos), point: en.pos } : this.findAnchor(w.rpos, w.dir, g.settingsAim());
    if (!res) { g.input.pulse(i, 0.2, 30); g.sfx.play('deny', null, 0.25); const e = _b.copy(w.rpos).addScaledVector(w.dir, 22); g.fx.flashBeam(w.pos, e, 0.01, 0xaaf0ff, 0.12); return; }
    L.on = true; L.attached = false; L.t = 0; L.dur = clamp(res.dist / 240, 0.045, 0.4); L.anchor.copy(res.point); L.enemy = res.enemy; L.reel = false; L.held = null;
    L.beam = g.fx.beam(); g.sfx.play('web', w.pos, 0.6); g.input.pulse(i, 0.5, 50); Save.bump('swings');
  }
  dropLine(L) { if (L.beam) { L.beam.release(); L.beam = null; } L.on = false; L.attached = false; L.enemy = null; L.held = null; }

  release(i) {
    const g = this.g, L = this.lines[i], P = g.player, w = g.rig.hands[i];
    const wasBuilding = L.attached && !L.enemy; const en = L.enemy;
    if (en && L.attached && en.alive) en.stunFor(0.8);
    this.dropLine(L);
    if (wasBuilding && !this.swinging) { // slingshot: carry the swing's speed out with a little extra
      const sp = P.vel.length(); if (sp > 8) { P.vel.multiplyScalar(C.releaseBoost + this.mod('boost')); if (P.vel.y > 1) P.vel.y += 1.8; g.sfx.play('whoosh', null, clamp(sp / 40, 0.2, 0.7), 0.9 + sp / 100); }
    }
  }

  tick(dt) {
    const g = this.g, inp = g.input, P = g.player, rig = g.rig, H0 = inp.hands[0], H1 = inp.hands[1];
    const free = (i) => rig.hands[i].present && P.handFree(i) && !(P.hooked && P.hooked(i)) && !(g.spirits && g.spirits.holding && g.spirits.holding(i));
    // Web Slam (ultimate): the grip on both controllers while a hand's crosshair is on an enemy, with a full meter
    // 0.20: that same click is Spider's Domain (the Web Slam starts with it when a crosshair is on an enemy). During the Domain, the click on a trapped enemy starts the one slam it allows
    if (!this.wslam && !P.dead && (P.ult >= 100 || (this.domainT > 0 && !this.domSlam)) && H0.gripHeld && H1.gripHeld && (H0.gripDown || H1.gripDown) && free(0) && free(1) && !this.lines[0].on && !this.lines[1].on) {
      let e = null; for (const i of [1, 0]) { const w = rig.hands[i]; e = this.pickEnemy(w.rpos, w.dir, C.slamRange, 16); if (e) break; }
      if (P.ult >= 100) this.domainStart(e); else if (e && this.isTrapped(e)) { this.domSlam = true; this.slamStart(e, true); }
    }
    if (this.domainT > 0) this.domainTick(dt);
    for (let i = 0; i < 2; i++) {
      const h = inp.hands[i], w = rig.hands[i], L = this.lines[i]; if (!w.present) { if (L.on) this.release(i); this.shooting[i] = false; continue; }
      this.aimHand(i);
      // Web Swing: the trigger sends a web line to what this hand's crosshair is on
      if (h.triggerDown && !P.dead && !this.wslam) { this.shooting[i] = false; this.fire(i); }
      // Web Shot: the grip (with no web line out on this hand, and the hand not on a wall) fires at this hand's crosshair; hold to keep firing
      const canShoot = !L.on && !this.wslam && !P.dead && free(i);
      if (h.gripDown && canShoot) { this.shooting[i] = true; this.shootT[i] = 0; }
      if (this.shooting[i]) {
        if (!h.gripHeld || !canShoot) this.shooting[i] = false;
        else { this.shootT[i] -= dt; if (this.shootT[i] <= 0) { this.shootT[i] = 1 / C.rapidRate; if (P.energy >= C.rapidCost) { P.energy -= C.rapidCost; this.rapidShot(i); } else g.sfx.play('deny', null, 0.15); } }
      }
      if (L.on) {
        if (!h.triggerHeld) { this.release(i); continue; }
        L.reel = h.gripHeld && P.handFree(i); // grip = pull yourself in (a hand holding a wall is busy)
        if (L.enemy) { if (!L.enemy.alive) { this.dropLine(L); continue; } L.anchor.copy(L.enemy.pos); }
        if (!L.attached) {
          L.t = Math.min(1, L.t + dt / L.dur);
          if (L.t >= 1) {
            L.attached = true; L.len = Math.max(C.minLen, P.c.distanceTo(L.anchor)) * (L.enemy ? 1 : 1.05); g.sfx.play('webhit', L.anchor, 0.7); g.fx.burst(L.anchor, 0xaaf0ff, 6, 3, 0.05, 0.3); g.input.pulse(i, 0.6, 60);
            if (!L.enemy) { _a.copy(L.anchor).sub(P.c).normalize(); P.vel.addScaledVector(_a, 3.5); }
          }
        }
        // beam from palm to the (growing) tip
        _a.copy(w.pos).lerp(L.anchor, L.attached ? 1 : L.t * L.t * (3 - 2 * L.t)); L.beam.set(w.pos, _a, L.attached ? 0.011 : 0.008, this.pal.glow, 0.95);
        if (L.enemy && L.attached) { // a line on an enemy holds it; grip (and pull) = zip into it
          L.enemy.stunFor(0.25);
          if (!this.zip && !P.dead && (h.gripDown || (h.gripHeld && L.justOn))) { this.zipTo(L.enemy, i); continue; }
          L.justOn = false;
        } else if (L.enemy) L.justOn = true;
      }
    }
    this.drawCrosshairs(free);
    if (this.swinging) this.charge = Math.min(100, this.charge + C.chargeSwing * dt);
    // 0.27, swing dash: while swinging, throw a hand backward hard (over 3.2 m/s) and you surge forward; once every 1.1 s
    this.dashCd = (this.dashCd || 0) - dt;
    if (this.swinging && this.dashCd <= 0) for (let i = 0; i < 2; i++) { const w = rig.hands[i]; if (!w.present) continue; if (-(w.rel.x * rig.headDir.x + w.rel.z * rig.headDir.z) < 3.2) continue; const f = _a.copy(rig.headDir).setY(0); if (f.lengthSq() < 1e-4) break; f.normalize(); P.vel.addScaledVector(f, 8); P.vel.y += 1.5; this.dashCd = 1.1; this.dashes = (this.dashes || 0) + 1; g.sfx.play('whoosh', null, 0.7, 1.6); g.fx.ring(P.c, f, this.pal.glow, 1.4, 0.25); inp.pulse(i, 0.8, 70); break; }
    if (this.comboT > 0) this.comboT -= dt;
    this.markTick(dt);
    if (this.wslam) this.slamTick(dt);
    if (this.zip) this.zipTick(dt);
    if (this.senseCool > 0) this.senseCool -= dt;
  }

  physics(h) {
    const P = this.g.player, rig = this.g.rig; let active = false;
    for (let i = 0; i < 2; i++) { const L = this.lines[i]; if (!(L.on && L.attached && !L.enemy)) continue;
      active = true;
      // haul yourself in: yanking the web hand back pulls you toward the anchor (and the line stays taut)
      const w = rig.hands[i]; _a.copy(L.anchor).sub(w.pos); const dl = _a.length() || 1; _a.multiplyScalar(1 / dl); const pull = -w.rel.dot(_a);
      if (pull > 1.2 && !P.planted) P.vel.addScaledVector(_a, (pull - 1.2) * C.yank * h);
      L.len = Math.max(C.minLen, Math.min(L.len, P.c.distanceTo(L.anchor) + 0.05));
      if (L.reel && L.len > C.minLen) {
        const old = L.len, nl = Math.max(C.minLen, old - C.reelSpeed * (1 + this.mod('reel')) * h);
        _n.copy(P.c).sub(L.anchor); const d = _n.length() || 1; _n.multiplyScalar(1 / d);
        const vr = P.vel.dot(_n); _u.copy(P.vel).addScaledVector(_n, -vr); const k = Math.min(1.03, old / nl); // angular momentum: tangential speed grows as the rope shortens
        P.vel.copy(_u).multiplyScalar(k).addScaledVector(_n, vr - 14 * h); L.len = nl;
      }
    }
    if (active && !P.grounded) { P.walkEnabled = false; P.vel.addScaledVector(P.moveDir, C.pump * h); }
    if (this.zip) { P.gravityScale = 0; P.walkEnabled = false; }
    if (P.vel.length() > C.maxSpeed && active) P.vel.multiplyScalar(1 - 0.5 * h);
  }
  constrain() {
    const P = this.g.player, rig = this.g.rig;
    for (let it = 0; it < 2; it++) for (const L of this.lines) {
      if (!(L.on && L.attached && !L.enemy)) continue;
      _n.copy(P.c).sub(L.anchor); const d = _n.length(); if (d <= L.len || d < 1e-4) continue;
      _n.multiplyScalar(1 / d); const corr = L.len - d; rig.moveBy(_n.x * corr, _n.y * corr, _n.z * corr); P.c.addScaledVector(_n, corr);
      const vr = P.vel.dot(_n); if (vr > 0) P.vel.addScaledVector(_n, -vr);
    }
  }

  /** Primary: a quick sticky thread from the palm, aimed at the enemy you point at. Slows; every hit in the air counts more. */
  rapidShot(i) {
    const g = this.g, w = g.rig.hands[i], P = g.player; _a.copy(w.rpos).addScaledVector(w.dir, 0.15); _b.copy(w.dir);
    const e = this.pickEnemy(w.rpos, w.dir, C.rapidRange + 10, C.rapidCone + 4); if (e) { _u.copy(e.pos).sub(_a).normalize(); _b.lerp(_u, 0.75).normalize(); }
    const dmg = C.rapidDamage * this.dmgMul() * (P.grounded ? 1 : 1 + this.mod('aerial'));
    g.projectiles.fire({ kind: 'web', pos: _a, vel: _b.multiplyScalar(C.rapidSpeed), dmg, life: 1.2, hex: 0xeaf8ff, knock: 0.6, scale: 0.7, onHit: (en) => { if (en && en.alive) { this.mark(en); const m = this.marks.get(en); en.applyStatus('slow', 2.5, C.slowBase + C.slowPer * (m ? m.n : 1)); this.charge = Math.min(100, this.charge + C.chargeHit); } } }); // (0.20: every hit in a row slows it a little more: 20%, 35%, 50%)
    g.sfx.play('web', w.pos, 0.35, 1.5 + Math.random() * 0.2); g.input.pulse(i, 0.25, 25); this.shots++;
  }
  zipTick(dt) {
    const g = this.g, P = g.player, z = this.zip; z.t += dt;
    if (z.enemy && z.enemy.alive) {
      _a.copy(z.enemy.pos).sub(P.c); const d = _a.length(); _a.multiplyScalar(1 / (d || 1)); P.vel.copy(_a).multiplyScalar(C.kickSpeed);
      if (d < z.enemy.radius + 1.3) { // impact: the kick, then every web mark on it (and on enemies near it) goes off
        const dir = _a.clone(), e0 = z.enemy, dom = this.isTrapped(e0) ? C.domainZip : 1, bonus = (z.bonus || 1) * dom; this.lastZip = { chain: z.chain || 0, dom, bonus: +bonus.toFixed(2) }; if (dom > 1) g.comic && g.comic.word(e0.pos, 'SNAP!', 1.1, 0);
        e0.hurt(C.zipBase * (1 + C.chainK * (z.chain || 0)) * dom * this.dmgMul() * (1 + this.mod('aerial') * (P.grounded ? 0 : 1)), e0.pos, 1, { knock: dir.clone().multiplyScalar(10), fromPlayer: true }); e0.stunFor(1);
        this.detonate(e0, bonus); g.enemies.inRadius(e0.pos, C.chainR * (1 + this.mod('burst')) * (bonus > 1.5 ? 1.3 : 1), (q) => { if (q !== e0 && this.marks.has(q)) { g.fx.flashBeam(e0.pos, q.pos, 0.02, 0xeaf8ff, 0.4); this.detonate(q, bonus); } });
        g.fx.explosion(e0.pos, 1.8, 0xaaf0ff); g.sfx.play('hit', e0.pos, 1); g.input.pulse(0, 0.9, 100); g.input.pulse(1, 0.9, 100); P.addUlt(8);
        P.vel.copy(dir).multiplyScalar(-4).setY(7); this.zip = null; this.comboT = C.comboWindow; return;
      }
      if (z.t > 1.3) this.zip = null;
    } else { this.zip = null; return; }
    g.fx.trail(P.c, this.pal.glow, 0.3, 0.2);
  }

  // ---- web marks ----------------------------------------------------------------------------------------------------
  /** A web shot stuck: one more mark on that enemy (up to 3), shown as white webbing wrapped round it. */
  mark(e) {
    if (e.passive) return; let m = this.marks.get(e);
    if (!m) { m = { n: 0, t: 0, wrap: new THREE.Mesh(WRAP_GEO, WRAP_MAT) }; m.wrap.scale.setScalar((e.radius || 0.6) * 1.15); e.group.add(m.wrap); this.marks.set(e, m); }
    m.n = Math.min(C.markMax, m.n + 1); m.t = C.markTime; m.wrap.material = WRAP_MATS[m.n - 1]; m.wrap.rotation.set(Math.random() * 6, Math.random() * 6, 0);
  }
  unmark(e) { const m = this.marks.get(e); if (!m) return; if (m.wrap.parent) m.wrap.parent.remove(m.wrap); this.marks.delete(e); }
  markTick(dt) { for (const [e, m] of this.marks) { m.t -= dt; if (m.t <= 0 || !e.alive) this.unmark(e); else m.wrap.rotation.y += dt * 0.8; } }
  /** Set off an enemy's web marks: damage for each mark, a burst of webbing. */
  detonate(e, bonus = 1) {
    const g = this.g, m = this.marks.get(e); if (!m) return; const n = m.n; this.unmark(e); this.detonated += n;
    e.hurt(C.markDmg * n * bonus * this.dmgMul() * (1 + this.mod('burst')), e.pos, n >= 3 ? 1.5 : 1, { fromPlayer: true }); e.stunFor(0.6 + n * 0.3);
    g.fx.burst(e.pos, 0xeaf8ff, 10 + n * 6, 3 + n, 0.07, 0.5); g.fx.ring(e.pos, _u.set(0, 1, 0), 0xeaf8ff, 1 + n * 0.6, 0.3); g.sfx.play('webhit', e.pos, 0.9, 0.8);
  }
  /** Grip on a line that is on an enemy: you fly at it (a kick, and its web marks go off on arrival; the Combo charge makes that bigger). */
  zipTo(e, i) {
    // (0.20, chain zips: a zip started within the combo window of the last one landing is one link further along the chain, each link +25%, up to four)
    const g = this.g, P = g.player; this.chain = this.comboT > 0 ? Math.min(C.chainMax, this.chain + 1) : 0; const bonus = (1 + this.charge / 100) * (1 + C.chainK * this.chain); this.charge = 0; this.comboT = 0; this.zips++;
    if (this.chain > 0) g.hud && g.hud.toast(`CHAIN x${this.chain + 1}`, this.pal.glow, 0.7);
    for (const L of this.lines) this.dropLine(L); this.zip = { enemy: e, t: 0, dir: new THREE.Vector3(), bonus, chain: this.chain }; P.clearContacts && P.clearContacts();
    g.fx.flashBeam(g.rig.hands[i].pos, e.pos, 0.014, this.pal.glow, 0.25); g.sfx.play('web', g.rig.hands[i].pos, 0.9, 0.8); g.sfx.play('whoosh', null, 0.8, 1.4); g.input.pulse(i, 0.8, 70);
  }
  // ---- Spider's Domain (ultimate, 0.20) ---------------------------------------------------------------------------------------
  isTrapped(e) { return (this.trapped.get(e) || 0) > this.g.time; }
  /** Webs in every direction: every enemy within domainR is trapped (held still, slowed after, fully marked). e: the enemy a crosshair was on, if any (the Web Slam starts on it). */
  domainStart(e) {
    const g = this.g, P = g.player, c = _o.copy(P.c), hex = 0xeaf8ff; P.ult = 0; this.domainT = C.domainTime; this.domSlam = !!e; this.domains++; this.trapped.clear(); let n = 0;
    g.enemies.inRadius(c, C.domainR, (q) => { if (q.passive) return; n++; this.trapped.set(q, g.time + C.domainTime); q.stunFor(C.domainStun); q.applyStatus('slow', C.domainTime, 0.5); for (let k = 0; k < C.markMax; k++) this.mark(q);
      q.hurt(C.domainDmg * this.dmgMul(), q.pos, 1, { fromPlayer: true }); g.fx.flashBeam(_w.copy(q.pos).sub(c).normalize().multiplyScalar(1.2).add(c), q.pos, 0.016, hex, 0.7); g.fx.burst(q.pos, hex, 12, 3, 0.06, 0.5); });
    // (the lines start a step away from you, or they would be white wedges across your view)
    for (let k = 0; k < C.domainWebs; k++) { const a = k / C.domainWebs * Math.PI * 2, up = (k % 4) * 0.22 - 0.1; _a.set(Math.cos(a), up, Math.sin(a)).normalize(); const hit = g.collision.raycast(c.x, c.y, c.z, _a.x, _a.y, _a.z, C.domainR); _b.copy(c).addScaledVector(_a, hit ? hit.t : C.domainR); if (!hit || hit.t > 2) g.fx.flashBeam(_w.copy(c).addScaledVector(_a, 1.5), _b, 0.009, hex, 0.9); if (hit) g.fx.burst(_b, hex, 5, 2, 0.05, 0.4); }
    g.fx.ring(_a.set(c.x, P.floorY + 0.1, c.z), _u.set(0, 1, 0), hex, C.domainR, 0.6); g.fx.flash(c, hex, 4, 0.25); g.sfx.play('ult', null, 0.8); g.sfx.play('web', g.rig.head, 1, 0.6); g.sfx.play('webhit', g.rig.head, 0.9, 0.7);
    g.input.pulse(0, 1, 200); g.input.pulse(1, 1, 200); g.hud && g.hud.toast(n ? `SPIDER'S DOMAIN: ${n} TRAPPED` : "SPIDER'S DOMAIN", this.pal.glow, 1.5); this.lastDomain = n;
    if (e) this.slamStart(e);
  }
  domainTick(dt) {
    const g = this.g; this.domainT -= dt; for (const [q, until] of this.trapped) { if (!q.alive || until <= g.time) { this.trapped.delete(q); continue; } if (Math.random() < 0.06) g.fx.sparkAt(q.pos.x, q.pos.y + 0.4, q.pos.z, (Math.random() - 0.5), 0.6, (Math.random() - 0.5), 0xeaf8ff, 0.05, 0.4, 0, 1); }
    if (this.domainT <= 0) { this.domainT = 0; this.trapped.clear(); this.domSlam = false; }
  }
  // ---- Web Slam (the finisher inside the Domain; before 0.20 it was the whole ultimate) ---------------------------------------
  slamStart(e, keep = false) {
    const g = this.g, P = g.player; if (!keep) P.ult = 0; this.shooting[0] = this.shooting[1] = false; for (const L of this.lines) if (L.on) this.dropLine(L);
    const boss = e.kind === 'titan' || e.boss || e.heavy; // three slams on a boss, five on anything else
    this.wslam = { enemy: e, t: 0, n: 0, max: boss ? C.slamBoss : C.slamMax, beams: [g.fx.beam(), g.fx.beam()], lifted: false, base: e.pos.y, cool: 0 }; e.stunFor(1);
    g.sfx.play('ult', null, 0.8); g.sfx.play('web', g.rig.head, 1, 0.7); g.input.pulse(0, 1, 120); g.input.pulse(1, 1, 120); g.comic && g.comic.word(e.pos, 'THWIP!', 1, 0);
  }
  /** Locked in: both hands hold the bound enemy on web lines. Raise your arms and it goes up; bring them down hard and it is slammed. */
  slamTick(dt) {
    const g = this.g, S = this.wslam, e = S.enemy, rig = g.rig; S.t += dt; S.cool -= dt;
    if (!e.alive || S.t > C.slamTime || S.n >= S.max) { this.endSlam(); return; }
    let up = -9, down = 0, any = false;
    for (let i = 0; i < 2; i++) { const w = rig.hands[i]; if (!w.present) { S.beams[i].set(e.pos, e.pos, 0.001, this.pal.glow, 0); continue; } any = true; S.beams[i].set(w.pos, e.pos, 0.016, this.pal.glow, 0.95); up = Math.max(up, w.pos.y - rig.head.y); down = Math.min(down, w.rel.y); }
    if (!any) { this.endSlam(); return; } e.stunFor(0.4);
    const gy = g.collision.groundHeight(e.pos.x, e.pos.z, e.pos.y + 1, 0), floor = gy > -1e8 ? gy : S.base - 1, heavy = e.kind === 'titan';
    if (!heavy) { // raise your arms: up it goes
      const target = floor + (e.feetOff || e.radius || 0.8) + Math.max(0.3, C.liftH * clamp((up + 0.55) / 0.75, 0, 1));
      e.pos.y += (target - e.pos.y) * Math.min(1, dt * 7); e.vel.set(0, 0, 0); if (e.pos.y - floor > 2.2) S.lifted = true;
    } else if (up > -0.1) S.lifted = true;
    // bring them down hard: slam
    if (S.lifted && S.cool <= 0 && down < -C.slamSwing) {
      S.n++; this.slams++; S.lifted = false; S.cool = 0.22; const last = S.n === S.max, c = _a.set(e.pos.x, floor + 0.05, e.pos.z);
      if (!heavy) e.pos.y = floor + (e.feetOff || e.radius || 0.8);
      e.hurt(C.slamDmg * this.dmgMul() * (1 + this.mod('throw')) * (last ? 2 : 1), c, 1, { fromPlayer: true }); g.fx.ring(c, _u.set(0, 1, 0), 0xeaf8ff, C.slamR, 0.4); g.fx.burst(c, 0xd8d0c0, 20, 6, 0.08, 0.6); g.fx.debrisRing(c, 0x6d6a78, 6, 0.8, 5, floor, g.rig.head);
      g.enemies.inRadius(c, C.slamR, (q) => { if (q !== e && !q.passive) q.hurt(C.slamDmg * 0.4 * this.dmgMul(), c, 1, { knock: _b.copy(q.pos).sub(c).setY(0).normalize().multiplyScalar(8).setY(4), fromPlayer: true }); });
      g.sfx.play('stomp', c, 1, 0.8); g.input.pulse(0, 1, 110); g.input.pulse(1, 1, 110); g.comic && g.comic.word(c.clone().setY(c.y + 1.4), last ? 'KA-SLAM!' : 'SLAM!', 1.2 + S.n * 0.1);
    }
  }
  endSlam() { const S = this.wslam; if (!S) return; for (const b of S.beams) b.release(); this.wslam = null; }

  /** (For tools and tests that trigger an ultimate directly: Web Slam on the nearest enemy. In play it starts from both grips.) */
  ultimate() { const g = this.g; let best = null, bd = C.slamRange; for (const e of g.enemies.list) { if (!e.alive || e.passive) continue; const d = e.pos.distanceTo(g.rig.head); if (d < bd) { bd = d; best = e; } } if (!this.wslam) this.domainStart(best); }

  threat(proj, t) {
    const g = this.g; g.input.pulse('left', 0.5, 60); g.input.pulse('right', 0.5, 60); g.hud && g.hud.threat(proj.p); g.sfx.play('warn', null, 0.45);
    g.fx.ring(g.rig.head, _u.copy(proj.p).sub(g.rig.head).normalize(), this.pal.glow, 0.5, 0.25); this.warnUntil = g.time + t + 0.35;
    if (this.mod('sense') >= 2 && this.senseCool <= 0) { this.senseCool = 9; g.slowmo(0.4, 0.55); }
  }
  onDamage(d) { return this.g.time < this.warnUntil ? d * (0.75 - 0.1 * this.mod('sense')) : d; }
}
