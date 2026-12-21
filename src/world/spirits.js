// Hero spirits, the heart of the game. A spirit is a glowing orb with a small ghost of its hero turning inside it.
//   FIND it:   in the city (common), in a secret place (epic), breaking free from defeated enemies (rare), as a challenge reward (rare),
//              dropped by a boss (legendary) or during a thunderstorm event (mythic). Earned spirits float over to you.
//   GRAB it:   put your hand on it and squeeze the grip. It rides in your palm while you keep squeezing; let go and it floats there.
//   INSPECT:   while you hold it, cards float beside it: rarity, name, health and XP on the left; level, role and stats on the right.
//   CARRY it:  home to the headquarters (you can move normally while holding it). Spirits you leave behind drift back to HQ.
//   PLACE it:  in its socket in the Spirit Shrine (world/shrine.js). That collects the hero.
//   TRANSFORM: take a collected spirit out of the shrine and, holding it with the grip, pull that hand's trigger (HERO x HERO's way).
//              Pressing it to your chest still works too.
// Also here: the transformation effect (the spirit of the new form circles you and dives into your chest).
import * as THREE from 'three';
import { HEROES, HERO_IDS, LIVE_SPIRITS, SPIRIT_RARITY, SPIRIT_SOURCES } from '../data/heroes.js';
import { Save } from '../core/save.js';
import { Settings } from '../core/settings.js';
import { LANDMARKS, CITY } from './citygen.js';
import { ghostAvatar } from '../heroes/avatar.js';
import { glowMat } from '../heroes/powers.js';
import { Panel, THEME, ink, plate, slantBar } from '../ui/panel.js';
import { T } from '../config/tuning.js';
import { Shrine } from './shrine.js';
import { Storm } from './storm.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const GHOST_RANGE = 70, ORB_R = 0.62, HELD_K = 0.26, FOLLOW_K = 0.5, GRAB_R = 0.16, CHEST_R = 0.3;
export const SOCKET_K = 0.3;
const ULT = { threadrunner: 'Web Slam', aetherion: 'Cosmic Missile Barrage', redline: 'Unleashed' };
const hexs = (n) => '#' + n.toString(16).padStart(6, '0');
export const rarityOf = (id) => SPIRIT_RARITY[(HEROES[id] && HEROES[id].spirit || {}).rarity] || SPIRIT_RARITY.common;

/** One spirit orb. state: world (placed in the city), free (let go somewhere), follow (earned: floats beside you), held, socket (in the
 * shrine), back (flying back to its socket). k = size (1 = the big orb you find in the city). */
class Orb {
  constructor(m, id, state, pos, { pillar = false, k = 1 } = {}) {
    const d = HEROES[id]; this.m = m; this.id = id; this.hex = d.colors.glow; this.rar = rarityOf(id); this.n = Math.max(0, HERO_IDS.indexOf(id));
    const root = this.root = new THREE.Group(); m.group.add(root); const add = (x) => { x.frustumCulled = false; x.renderOrder = 17; root.add(x); return x; };
    this.orb = add(new THREE.Mesh(new THREE.SphereGeometry(ORB_R, 20, 12), glowMat(this.hex, 0.16)));
    this.core = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), glowMat(0xffffff, 0.9)));
    this.ringA = add(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 5, 36), glowMat(this.rar.color, 0.9))); // rarity colour
    this.ringB = add(new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.016, 4, 36), glowMat(d.colors.trim, 0.8)));
    if (this.rar.rank >= 3) this.ringC = add(new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.014, 4, 36), glowMat(this.rar.color, 0.75))); // legendary and up: a third ring
    if (pillar) {
      this.pillar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.5, 80, 12, 1, true), glowMat(this.rar.color, 0.12, THREE.DoubleSide))); this.pillar.position.y = 40;
      this.base = add(new THREE.Mesh(new THREE.RingGeometry(0.5, 0.9, 32), glowMat(this.hex, 0.5, THREE.DoubleSide))); this.base.rotation.x = -Math.PI / 2;
      this.base.position.y = Math.max(-1.25, -(pos.y - m.g.collision.groundHeight(pos.x, pos.z, pos.y)) + 0.05);
    }
    this.state = state; this.home = pos.clone(); root.position.copy(pos); this.hand = -1; this.k = k; this.kNow = k; root.scale.setScalar(k);
    this.t = this.n * 1.7; this.chimeT = this.n * 0.6; this.ghost = null; this.origin = state === 'socket' ? 'shrine' : 'field';
  }
  get pos() { return this.root.position; }
  dropDecor() { for (const x of [this.pillar, this.base]) if (x) { this.root.remove(x); x.geometry.dispose(); } this.pillar = this.base = null; }
  dispose() { this.dropDecor(); if (this.ghost) this.ghost.dispose(); this.ghost = null; this.root.parent && this.root.parent.remove(this.root); for (const x of [this.orb, this.core, this.ringA, this.ringB, this.ringC]) if (x) x.geometry.dispose(); }
}

export class Spirits {
  constructor(g) {
    this.g = g; this.group = new THREE.Group(); this.group.name = 'spirits'; g.scene.add(this.group); this.fx = []; this.orbs = []; this.held = [null, null];
    this.shrine = new Shrine(g, this); this.storm = new Storm(g, this);
    this.card = new Panel(0.84, 0.42, 1100); this.card.id = 'spiritCard'; this.card.interactive = false; this.card.draw = (p, c) => this.drawCard(p, c); this.card.mesh.visible = false; this.card.mesh.renderOrder = 60; g.scene.add(this.card.mesh); this.cardId = null; this.cardOrb = null; this.trigPulls = 0;
    this.refresh();
  }
  /** Old name kept for the HUD, missions and tests: every spirit out in the world (not in the shrine). */
  get list() { return this.orbs.filter((o) => o.state !== 'socket' && o.state !== 'back').map((o) => ({ id: o.id, pos: o.pos, root: o.root, state: o.state, collected: !!Save.data.spirits[o.id] })); }
  orbOf(id, states) { return this.orbs.find((o) => o.id === id && (!states || states.includes(o.state))); }

  /** A spot for each world spirit, from the generated city. */
  placeFor(id) {
    const g = this.g, C = g.cityData, blds = C.boxes.filter((b) => b.kind === 'bld' && !b.gone);
    switch (id) {
      case 'threadrunner': return new THREE.Vector3(LANDMARKS.launch.x + 5.5, CITY.HQ_ROOF + 1.0, LANDMARKS.launch.z - 3.5); // at gorilla head height
      case 'riftrunner': case 'mysticwarden': case 'chaosweaver': case 'shadowclaw': case 'chaosmerc': case 'voidfang': case 'infernowraith': { const k = HERO_IDS.indexOf(id) - 8; return new THREE.Vector3(LANDMARKS.launch.x - 3.5 + k * 1.5, CITY.HQ_ROOF + 1.0, LANDMARKS.launch.z + 3.5); } // 0.28: the seven new spirits, in a row along one side of the launch pad
      case 'dealer': return new THREE.Vector3(LANDMARKS.launch.x - 5.5, CITY.HQ_ROOF + 1.0, LANDMARKS.launch.z - 3.5); // on the HQ roof with the other starting spirits (0.26)
      case 'redline': return new THREE.Vector3(LANDMARKS.launch.x - 5.5, CITY.HQ_ROOF + 1.0, LANDMARKS.launch.z + 3.5); // across the launch pad from the first spirit
      case 'aetherion': { // the roof of the tallest tower in Luma Heights (off-centre if a spire sits in the middle)
        const b = blds.filter((q) => q.district === 'neon').sort((a, q) => q.y1 - a.y1)[0]; const spire = C.roof.spires.find((s) => Math.abs(s.x - (b.x0 + b.x1) / 2) < 1 && Math.abs(s.z - (b.z0 + b.z1) / 2) < 1 && Math.abs(s.y - b.y1) < 1);
        return spire ? new THREE.Vector3(b.x0 + 3.5, b.y1 + 1.1, b.z0 + 3.5) : new THREE.Vector3((b.x0 + b.x1) / 2, b.y1 + 1.1, (b.z0 + b.z1) / 2);
      }
      case 'tempestforge': { // just above the tip of the highest spire in the city (only during a storm)
        const s = C.roof.spires.slice().sort((a, q) => q.y + q.h - (a.y + a.h))[0]; if (s) return new THREE.Vector3(s.x, s.y + s.h + 1.6, s.z);
        const b = blds.sort((a, q) => q.y1 - a.y1)[0]; return new THREE.Vector3((b.x0 + b.x1) / 2, b.y1 + 6, (b.z0 + b.z1) / 2);
      }
    }
    return new THREE.Vector3(0, CITY.HQ_ROOF + 1, 0);
  }
  /** Make the world match the save: city spirits you haven't picked up, spirits you found but haven't placed, the shrine's sockets. */
  refresh() {
    for (const id of LIVE_SPIRITS) if (!Save.data.found[id] && !this.orbOf(id)) this.makeOrb(id, 'world', this.placeFor(id), { pillar: HEROES[id].spirit.source !== 'secret' && HERO_IDS.indexOf(id) < 8 }); // (0.28: the seven new spirits stand in a row on the HQ roof: no beacon each)
    for (const id of Save.unplaced()) if (!this.orbOf(id, ['world', 'free', 'follow', 'held'])) this.makeOrb(id, 'free', this.shrine.arrival(id), { k: FOLLOW_K });
    this.shrine.sync();
  }
  nearest() { let best = null, bd = 1e9; const h = this.g.rig.head; for (const o of this.orbs) { if (o.state === 'socket' || o.state === 'back' || o.state === 'held') continue; const d = o.pos.distanceTo(h); if (d < bd) { bd = d; best = o; } } return best; }
  nearestDist() { const s = this.nearest(); return s ? s.pos.distanceTo(this.g.rig.head) : 0; }
  holding(i) { return !!this.held[i]; }
  makeOrb(id, state, pos, opts) { const o = new Orb(this, id, state, pos, opts); this.orbs.push(o); return o; }
  removeOrb(o) { if (!o) return; for (let i = 0; i < 2; i++) if (this.held[i] === o) this.held[i] = null; o.dispose(); const k = this.orbs.indexOf(o); if (k >= 0) this.orbs.splice(k, 1); }

  // ---------------------------------------------------------------- sources of new spirits
  /** A spirit you earned (enemy, challenge, boss, event) appears at `pos` and floats over to you. */
  earn(id, pos, why) {
    const g = this.g, d = HEROES[id]; if (!d || Save.data.found[id] || Save.data.spirits[id] || this.orbOf(id)) return null;
    Save.findSpirit(id); const o = new Orb(this, id, 'follow', pos, { k: FOLLOW_K }); this.orbs.push(o);
    g.fx.flash(pos, o.hex, 5, 0.35); g.fx.burst(pos, o.rar.color, 40, 7, 0.08, 0.9); g.fx.ring(pos, UP, o.rar.color, 4, 0.6); g.sfx.play('collect', pos, 1); g.sfx.play('spirit' + o.n, pos, 1);
    g.hud && g.hud.toast(`${o.rar.name.toUpperCase()} SPIRIT: ${d.name.toUpperCase()}  ${why || ''}  Grab it (grip) and take it to the HQ shrine`, o.rar.color, 6);
    return o;
  }
  onEnemyDown(e) {
    if (e.kind === 'titan') { const p = e.pos.clone(); p.y = Math.max(2, p.y); setTimeout(() => this.earn('earthshatter', p, '(boss spirit)'), 2200); return; }
    if (Save.data.found.razorback || Save.data.spirits.razorback) return;
    Save.data.wildKills = (Save.data.wildKills || 0) + 1; const chance = e.kind === 'brute' || e.kind === 'ram' ? 0.2 : 0.035;
    if (Math.random() < chance || Save.data.wildKills >= 30) this.earn('razorback', e.pos.clone().setY(Math.max(1.4, e.pos.y + 1)), '(it broke free!)');
  }
  onMissionWon(m) { if (m && m.id === 'bank') this.earn('bastion', this.g.rig.head.clone().add(_a.copy(this.g.rig.headDir).setY(0).normalize().multiplyScalar(3)), '(challenge reward)'); }
  /** Back at HQ: spirits you found but didn't carry home drift back to the shrine. */
  onHub() {
    for (const o of this.orbs) if ((o.state === 'free' || o.state === 'follow' || o.state === 'world') && Save.data.found[o.id] && !Save.data.spirits[o.id]) { o.dropDecor(); o.state = 'free'; o.k = FOLLOW_K; o.home.copy(this.shrine.arrival(o.id)); o.pos.copy(o.home); }
    this.refresh();
  }

  // ---------------------------------------------------------------- hands: grab, hold, release (before the hero reads the controllers)
  preUpdate(dt) {
    const g = this.g, inp = g.input, rig = g.rig, live = g.mode === 'world' && !g.paused && !g.menuOpen && !(g.player && g.player.dead);
    for (let i = 0; i < 2; i++) {
      const h = inp.hands[i], w = rig.hands[i];
      if (this.held[i] && (!h.pGrip || !w.present || !live)) this.release(i);
      else if (!this.held[i] && live && h.gripDown && w.present) { const o = this.grabTarget(w.pos); if (o) this.grab(o, i); }
      if (this.held[i]) { // the hand is busy: no powers. Its trigger transforms you into the spirit you hold
        const o = this.held[i], down = h.trigger > 0.6; if (down && !o.trigWas && live) this.triggerTransform(o, i); o.trigWas = down || (o.trigWas && h.trigger > 0.25); h.busy();
      }
    }
  }
  grabTarget(p) {
    const hub = this.g.mode === 'world' && this.g.atHQ(); let best = null, bd = 1e9;
    for (const o of this.orbs) { if (o.state === 'held' || ((o.state === 'socket' || o.state === 'back') && !hub)) continue; const d = o.pos.distanceTo(p) - ORB_R * o.kNow; if (d < GRAB_R && d < bd) { bd = d; best = o; } }
    return best;
  }
  grab(o, i) {
    const g = this.g, d = HEROES[o.id]; o.origin = o.state === 'socket' || o.state === 'back' ? 'shrine' : 'field'; o.state = 'held'; o.hand = i; this.held[i] = o; o.dropDecor(); o.trigWas = true; // (a trigger already held when you grab does not count: let go and pull it again)
    g.input.pulse(i, 0.7, 90); g.sfx.play('pickup', o.pos, 0.6);
    if (o.origin === 'field' && Save.findSpirit(o.id)) { // the first time: it's yours now
      g.sfx.play('collect', o.pos, 1); g.sfx.play('spirit' + o.n, o.pos, 1); g.fx.flash(o.pos, o.hex, 4, 0.3); g.fx.burst(o.pos, o.rar.color, 30, 5, 0.07, 0.7); g.input.pulse(i, 1, 250);
      g.hud && g.hud.toast(`YOU FOUND A ${o.rar.name.toUpperCase()} SPIRIT: ${d.name.toUpperCase()}. Carry it to the Spirit Shrine at HQ`, o.rar.color, 6);
      this.fx.push(new Swirl(g, o.pos, o.hex, 0.8));
    }
  }
  release(i) {
    const g = this.g, o = this.held[i]; if (!o) return; this.held[i] = null; o.hand = -1;
    const sk = g.mode === 'world' && g.atHQ(o.pos) ? this.shrine.socketAt(o.pos) : null;
    if (sk && sk.id === o.id) { this.place(o); return; }
    if (sk && sk.id !== o.id) { g.sfx.play('deny', o.pos, 0.4); g.hud && g.hud.toast(`That socket is for ${HEROES[sk.id].name}. ${HEROES[o.id].name}'s glows`, 0xff9a6b, 3); }
    if (o.origin === 'shrine') { o.state = 'back'; return; }
    o.state = 'free'; o.home.copy(o.pos); g.sfx.play('hover', o.pos, 0.3);
  }
  /** Into its socket: collects the hero the first time (a real celebration), otherwise just puts it back. */
  place(o) {
    const g = this.g, d = HEROES[o.id], top = this.shrine.top(o.id); const twin = this.orbs.find((q) => q !== o && q.id === o.id && (q.state === 'socket' || q.state === 'back'));
    if (twin) this.removeOrb(twin);
    o.state = 'socket'; o.origin = 'shrine'; o.home.copy(top); const fresh = Save.collectSpirit(o.id);
    g.input.pulse(0, 0.6, 120); g.input.pulse(1, 0.6, 120); g.sfx.play('socket', top, 0.9);
    if (fresh) {
      g.sfx.play('collect', top, 1); g.sfx.play('spirit' + o.n, top, 1); g.sfx.play('levelup', null, 0.6); g.fx.flash(top, o.hex, 6, 0.4); g.fx.ring(top, UP, o.rar.color, 3.5, 0.6); g.fx.burst(top, o.rar.color, 50, 6, 0.08, 1);
      this.shrine.celebrate(o.id); const n = Save.collected().length;
      g.hud && g.hud.toast(`SPIRIT COLLECTED: ${d.name.toUpperCase()} (${o.rar.name})  ${n} / ${HERO_IDS.length}`, o.rar.color, 5);
      if (g.hub) { g.hub.heroSel = o.id; g.hub.setAvatar(); g.hub.flash(`${d.name} joined your collection! Take the spirit out (grip) and pull the trigger to transform.`); }
    }
    this.shrine.sync(); g.hub && g.hub.con.invalidate(); Save.commit();
  }
  /** Holding a spirit with the grip and pulling that hand's trigger: transform (only spirits taken from the shrine). */
  triggerTransform(o, i) {
    const g = this.g, d = HEROES[o.id]; this.trigPulls = (this.trigPulls || 0) + 1;
    if (o.origin !== 'shrine') { g.sfx.play('deny', o.pos, 0.4); g.hud && g.hud.toast(`Set ${d.name}'s spirit in its shrine socket first. Then hold it and pull the trigger to transform`, 0xff9a6b, 3.5); return false; }
    if (g.tfPending) return false;
    if (g.hero && g.hero.id === o.id) { g.sfx.play('deny', o.pos, 0.4); g.hud && g.hud.toast(`You are ${d.name} already`, 0xff9a6b, 2); return false; }
    if (!g.transform(o.id)) return false;
    this.held[i] = null; o.hand = -1; o.state = 'back'; g.input.pulse(i, 1, 200); return true;
  }
  /** Hand-held spirit pressed to the chest (only ones taken from the shrine): transform. */
  checkAbsorb(o, i) {
    const g = this.g; if (o.origin !== 'shrine' || g.tfPending || !g.hero || g.hero.id === o.id) return;
    _a.copy(g.player.c).addScaledVector(_b.copy(g.rig.headDir).setY(0).normalize(), 0.12);
    if (o.pos.distanceTo(_a) > CHEST_R) return;
    if (g.transform(o.id)) { this.held[i] = null; o.hand = -1; o.state = 'back'; g.input.pulse(i, 1, 200); }
  }

  // ---------------------------------------------------------------- per frame: animation, ghosts, chimes, the inspect card, the storm
  update(dt) {
    const g = this.g, live = g.mode === 'world' || g.mode === 'menu', hub = live && g.atHQ(); this.group.visible = live;
    for (let i = this.fx.length - 1; i >= 0; i--) if (!this.fx[i].update(dt)) { this.fx[i].end(); this.fx.splice(i, 1); }
    this.shrine.update(dt); this.storm.update(dt);
    if (!live) { this.card.mesh.visible = false; return; }
    const head = g.rig.head; let inspect = null;
    for (const o of this.orbs) {
      o.t += dt; let want = o.k;
      if (o.state === 'world' || o.state === 'free') { o.pos.copy(o.home); o.pos.y += Math.sin(o.t * 1.6) * 0.1 * o.k; }
      else if (o.state === 'follow') { // earned: floats just in front of you, a little below eye level
        _a.copy(g.rig.headDir).setY(0); if (_a.lengthSq() < 1e-4) _a.set(0, 0, -1); _a.normalize(); _b.copy(head).addScaledVector(_a, 0.95).add(_c.set(0.25, -0.25 + Math.sin(o.t * 1.6) * 0.06, 0));
        if (o.pos.distanceTo(_b) > 30) o.pos.copy(_b); else o.pos.lerp(_b, 1 - Math.exp(-2.5 * dt));
      } else if (o.state === 'held') { // cupped in the palm (palm = -X on the right hand, +X on the left)
        const w = g.rig.hands[o.hand], s = o.hand ? 1 : -1; o.pos.copy(g.player.handVis(o.hand)).add(_a.set(-0.075 * s, -0.01, -0.02).applyQuaternion(w.quat)); want = HELD_K;
        inspect = o; // its cards show for as long as you hold it
        this.checkAbsorb(o, o.hand);
      } else if (o.state === 'socket') { o.pos.copy(o.home); o.pos.y += Math.sin(o.t * 1.4) * 0.025; want = SOCKET_K; }
      else if (o.state === 'back') { o.pos.lerp(o.home, 1 - Math.exp(-6 * dt)); want = SOCKET_K; if (o.pos.distanceTo(o.home) < 0.02) o.state = 'socket'; }
      o.kNow += (want - o.kNow) * Math.min(1, dt * 10); o.root.scale.setScalar(o.kNow);
      o.root.visible = o.state === 'socket' || o.state === 'back' ? hub : true;
      o.ringA.rotation.set(o.t * 0.9, o.t * 0.6, 0); o.ringB.rotation.set(-o.t * 0.7, 0, o.t * 1.1); if (o.ringC) o.ringC.rotation.set(o.t * 1.6, -o.t * 1.2, o.t * 0.4); o.core.scale.setScalar(1 + Math.sin(o.t * 5) * 0.15);
      const d = o.pos.distanceTo(head);
      if (o.pillar) { o.pillar.material.opacity = Math.min(0.16, 0.04 + d / 900); o.pillar.visible = d > 6; }
      else if (o.state === 'world') o.root.visible = d < 90; // (0.28: a spirit with no beacon is not drawn from further off than you could make it out)
      if (!o.root.visible) continue;
      // the ghost of the hero inside, only when you are close enough to see it
      // (0.27.4: the ghost is a whole hero model, about 15,000 triangles and a dozen draw calls. It used to be built for every spirit within 70 m,
      // which on the headquarters roof was all of them at once: 75 draw calls and 100,000 triangles. Now: within 24 m out in the world, 7 m on the shelf)
      const gr = o.state === 'socket' || o.state === 'back' ? 7 : 24;
      if (d < gr && !o.ghost) { o.ghost = ghostAvatar(o.id, o.hex, 2); o.ghost.body.setScale(0.66 * (o.id === 'earthshatter' ? 0.85 : 1)); o.ghost.group.position.y = -0.27; o.root.add(o.ghost.group); }
      else if (d > gr + 5 && o.ghost) { o.ghost.dispose(); o.ghost = null; }
      if (o.ghost) { o.ghost.group.rotation.y = o.t * 0.8; o.ghost.update(dt, { state: 'pose' }); }
      const big = o.state === 'world' || o.state === 'free' || o.state === 'follow';
      if (big && d < 80 && Math.random() < 0.25 * o.kNow) g.fx.sparkAt(o.pos.x + (Math.random() - 0.5) * 0.9 * o.kNow, o.pos.y - 0.4 * o.kNow, o.pos.z + (Math.random() - 0.5) * 0.9 * o.kNow, 0, 0.8 + Math.random(), 0, o.rar.rank >= 2 && Math.random() < 0.5 ? o.rar.color : o.hex, 0.05, 1.2, -0.2, 1);
      o.chimeT -= dt; const range = (HEROES[o.id].spirit.source === 'secret' && o.state === 'world') ? 14 : 28;
      if (big && d < range && o.chimeT <= 0) { o.chimeT = 2.6; g.sfx.play('spirit' + o.n, o.pos, Math.min(0.7, 0.25 + (range - d) / (range * 1.4))); }
      if (d > 3 && _a.copy(o.pos).sub(head).dot(g.rig.headDir) < -0.3 * d) o.root.visible = false; // (0.27.4: not drawn while it is behind you; nothing in it is culled by the renderer)
    }
    // the inspect card: next to the spirit you're looking at closely, facing you
    const card = this.card; card.mesh.visible = !!inspect;
    if (inspect) {
      const key = inspect.id + inspect.origin + (g.hero ? g.hero.id : '') + Save.hero(inspect.id).level + ':' + Math.round(Save.hero(inspect.id).xp); if (this.cardId !== key) { this.cardId = key; this.cardOrb = inspect; card.invalidate(); }
      card.mesh.position.copy(inspect.pos).addScaledVector(_a.copy(head).sub(inspect.pos).normalize(), 0.07); card.mesh.position.y += 0.05; card.mesh.lookAt(head); card.refresh(); // centred on the spirit, a little toward you, facing you: the cards sit either side of it
    }
  }
  /** The cards beside a held spirit. Left: rarity, name, health, XP. Right: level, role, stats. Under it: what to do. The middle is left clear for the spirit. */
  drawCard(p, c) {
    const o = this.cardOrb; if (!o) return; const g = this.g, id = o.id, d = HEROES[id], r = rarityOf(id), W = p.cw, H = p.ch, prof = Save.hero(id), lv = prof.level, need = Save.xpNeeded(id);
    const hp = Math.round(d.stats.hp * (1 + (lv - 1) * T.xp.hpPerLevel)), glow = hexs(d.colors.glow);
    // left
    plate(c, 70, 44, 190, 58, 'rgba(6,8,18,0.86)'); ink(c, r.name, 104, 74, 44, hexs(r.color), { maxW: 150 });
    plate(c, 6, 122, 276, 124, 'rgba(6,8,18,0.86)'); ink(c, d.name, 58, 156, 46, '#ffffff', { maxW: 216 });
    slantBar(c, 34, 186, 226, 24, 1, '#3dff7a', 5); ink(c, 'HP ' + hp, 150, 198, 20, '#ffffff', { align: 'center', lw: 4 });
    slantBar(c, 26, 216, 190, 18, lv >= T.xp.levelCap ? 1 : prof.xp / need, '#49a8ff', 4); ink(c, lv >= T.xp.levelCap ? 'MAX' : `EXP ${Math.round(prof.xp)}/${need}`, 24, 262, 22, '#ffffff', { lw: 4 });
    // right
    const x = W - 286;
    plate(c, x + 20, 44, 230, 62, 'rgba(6,8,18,0.86)'); ink(c, 'LV', x + 56, 80, 24, '#b9c4e6', { lw: 4 }); ink(c, String(lv), x + 92, 76, 52, '#ffffff'); ink(c, d.title || '', x + 150, 80, 20, glow, { maxW: 92, lw: 4 });
    plate(c, x + 4, 122, 262, 56, 'rgba(6,8,18,0.86)'); ink(c, 'ROLE', x + 34, 152, 20, '#b9c4e6', { lw: 4 }); ink(c, d.role || '', x + 90, 150, 28, '#ff5a6e', { maxW: 164, lw: 5 });
    plate(c, x - 8, 194, 262, 52, 'rgba(6,8,18,0.86)'); ink(c, 'HP', x + 14, 222, 20, '#ff5a6e', { lw: 4 }); ink(c, String(hp), x + 44, 220, 28, '#ffffff', { lw: 5 }); ink(c, 'EN', x + 104, 222, 20, '#3dff7a', { lw: 4 }); ink(c, String(d.stats.energy), x + 134, 220, 28, '#ffffff', { lw: 5 });
    ink(c, 'DMG', x + 184, 222, 20, '#49a8ff', { lw: 4 }); ink(c, String(d.stats.dmg), x + 228, 220, 28, '#ffffff', { lw: 5, maxW: 40 });
    // under the spirit: what to do with it
    const cur = g.hero && g.hero.id === id, line = o.origin !== 'shrine' ? 'Carry it to its socket in the HQ shrine' : cur ? 'You are this hero' : 'PULL THE TRIGGER TO TRANSFORM';
    plate(c, W / 2 - 190, 4, 360, 46, 'rgba(6,8,18,0.86)'); ink(c, line, W / 2 + 2, 28, 30, o.origin === 'shrine' && !cur ? THEME.gold : '#b9c4e6', { align: 'center', maxW: 330, lw: 5 });
  }
  /** The transformation effect: the spirit of the new form circles you, dives into your chest, flash. `onHit` runs at the dive. */
  transformFx(id, onHit) { const fx = new TransformFx(this.g, id, onHit); this.fx.push(fx); return fx; }
}

/** Sparks spiralling from a point into the player's chest. */
class Swirl {
  constructor(g, from, hex, dur) { this.g = g; this.from = from.clone(); this.hex = hex; this.t = 0; this.dur = dur; }
  update(dt) {
    const g = this.g; this.t += dt; const k = Math.min(1, this.t / this.dur); const to = g.player.c;
    for (let i = 0; i < 4; i++) { const f = Math.min(1, k + i * 0.05), a = f * 14 + i * 1.6, r = (1 - f) * 1.2; _a.copy(this.from).lerp(to, f); _a.x += Math.cos(a) * r; _a.z += Math.sin(a) * r; _a.y += Math.sin(f * Math.PI) * 0.6; g.fx.sparkAt(_a.x, _a.y, _a.z, 0, 0, 0, this.hex, 0.07, 0.3, 0, 1); }
    return this.t < this.dur;
  }
  end() {}
}

const RAY_GEO = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
/** The spirit glows, energy rises around you, the hero's silhouette circles you and dives into your chest; flash, then `onHit`. */
class TransformFx {
  constructor(g, id, onHit) {
    this.g = g; this.id = id; this.onHit = onHit; this.t = 0; this.hit = false; this.rayT = 0; this.rubble = false; const d = HEROES[id];
    this.rayPool = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(RAY_GEO, new THREE.MeshBasicMaterial({ color: 0xffe14a, fog: false })); m.visible = false; m.frustumCulled = false; m.renderOrder = 45; m.userData = { a: 0, r0: 0.6, t: 0, len: 1, w: 0.04 }; g.scene.add(m); return m; }); this.hex = id === 'monkey' ? 0xffd24a : d.colors.glow;
    this.ghost = ghostAvatar(id, this.hex); this.ghost.body.setScale(0.5); g.scene.add(this.ghost.group); this.start = Math.atan2(g.rig.headDir.x, g.rig.headDir.z);
    g.sfx.play('transform', null, 0.9); g.sfx.play(id === 'monkey' ? 'spiritm' : 'spirit' + Math.max(0, HERO_IDS.indexOf(id)), null, 0.6); g.input.pulse(0, 0.4, 600); g.input.pulse(1, 0.4, 600);
  }
  /** Comic focus lines: yellow streaks in front of you that shoot outward from the middle of your view. (Rays that left your own body
   *  would point straight away from your eyes and could not be seen; a game that cuts to a camera in front of you can show those.) */
  moveRays(dt) {
    const g = this.g, f = g.rig.headDir, r = _b.crossVectors(f, UP); if (r.lengthSq() < 1e-4) r.set(1, 0, 0); r.normalize(); const u = _c.crossVectors(r, f), life = 0.3;
    for (const m of this.rayPool) { if (!m.visible) continue; const q = m.userData; q.t += dt; if (q.t >= life) { m.visible = false; continue; }
      const inner = q.r0 + q.t * 3.2, len = q.len * Math.min(1, q.t / 0.07), w = q.w * (1 - q.t / life * 0.7), cs = Math.cos(q.a), sn = Math.sin(q.a);
      _a.set(r.x * cs + u.x * sn, r.y * cs + u.y * sn, r.z * cs + u.z * sn); m.position.copy(g.rig.head).addScaledVector(f, 2.6).addScaledVector(_a, inner); m.quaternion.setFromUnitVectors(UP, _a); m.scale.set(w, len, w); }
  }
  update(dt) {
    const g = this.g, c = g.player.c, T = 0.85; this.t += dt; const k = Math.min(1, this.t / T); this.moveRays(dt);
    if (!this.hit) {
      const a = this.start + k * Math.PI * 2.2, r = 1.25 * (1 - k * k), y = 0.25 + Math.sin(k * Math.PI) * 0.35;
      this.ghost.group.position.set(c.x + Math.sin(a) * r, c.y - 0.4 + y, c.z + Math.cos(a) * r); this.ghost.group.rotation.y = a + Math.PI; this.ghost.update(dt, { state: 'pose' });
      g.fx.sparkAt(this.ghost.group.position.x, this.ghost.group.position.y + 0.4, this.ghost.group.position.z, 0, 0.3, 0, this.hex, 0.06, 0.35, 0, 1);
      // rays shooting out all round you (solid yellow streaks, as in a comic), and rubble thrown up from the ground
      this.rayT -= dt; if (this.rayT <= 0) { this.rayT = 0.03; const m = this.rayPool.find((q) => !q.visible); if (m) { const q = m.userData; q.a = Math.random() * Math.PI * 2; q.r0 = 0.4 + Math.random() * 0.5; q.t = 0; q.len = 0.6 + Math.random() * 1.1; q.w = 0.03 + Math.random() * 0.035; m.material.color.setHex(Math.random() < 0.8 ? 0xffe14a : 0xffffff); m.visible = true; g.spirits.rays = (g.spirits.rays || 0) + 1; } }
      if (!this.rubble && k > 0.15) { this.rubble = true; g.fx.debrisRing(_a.set(c.x, g.collision.groundHeight(c.x, c.z, c.y) + 0.05, c.z), 0x3c4658, 8, 3, 5, _a.y); }
      // a column of energy rising around you
      for (let i = 0; i < 3; i++) { const b = Math.random() * Math.PI * 2, rr = 0.45 + Math.random() * 0.2; g.fx.sparkAt(c.x + Math.cos(b) * rr, c.y - 0.5, c.z + Math.sin(b) * rr, 0, 1.6 + Math.random() * 1.5, 0, this.hex, 0.05, 0.6, -0.5, 1); }
      if (k >= 1) {
        this.hit = true; this.ghost.group.visible = false; g.fx.flash(c, this.hex, 3.5, 0.3); g.fx.ring(c, UP, this.hex, 2.6, 0.45); g.fx.ring(c, _a.copy(g.rig.headDir), 0xffffff, 1.6, 0.35); g.fx.burst(c, this.hex, 36, 5, 0.08, 0.6);
        g.input.pulse(0, 1, 160); g.input.pulse(1, 1, 160); g.player.shake = Math.max(g.player.shake, 0.25); try { this.onHit && this.onHit(); } catch (e) { g.reportError && g.reportError(e); }
        this.glowT = 0.45;
      }
      return true;
    }
    // the new hands fade in with a glow
    this.glowT -= dt; if (g.hero) for (let i = 0; i < 2; i++) { const w = g.rig.hands[i]; if (w.present && Math.random() < 0.6) g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (Math.random() - 0.5), Math.random(), (Math.random() - 0.5), this.hex, 0.05, 0.3, 0, 1); const s = 1 - Math.max(0, this.glowT) / 0.45 * 0.5; if (g.hero.gloves[i]) g.hero.gloves[i].scale.setScalar(s); }
    if (this.glowT <= 0 && g.hero) for (const gl of g.hero.gloves) gl.scale.setScalar(1);
    return this.glowT > 0;
  }
  end() { this.ghost.dispose(); for (const m of this.rayPool) { this.g.scene.remove(m); m.material.dispose(); } if (this.g.hero) for (const gl of this.g.hero.gloves) gl.scale.setScalar(1); }
}
