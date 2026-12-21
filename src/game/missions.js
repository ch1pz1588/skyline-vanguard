// The mission director (host / solo only). Spawns enemies, tracks objectives, pays out rewards.
// Mission kinds (see data/content.js): roam (free roam), training (the HQ gym), patrol (random crimes), heist, survival (waves), rescue, boss.
import * as THREE from 'three';
import { T } from '../config/tuning.js';
import { MISSION_BY_ID, rollItem } from '../data/content.js';
import { LANDMARKS, CITY, randomStreetPoint } from '../world/citygen.js';
import { Save } from '../core/save.js';
import { Rng, clamp, rand, randInt } from '../core/util.js';
import { GYM } from '../world/props.js';
import { feetOf } from '../enemies/enemy.js';

const _v = new THREE.Vector3();
const rng = new Rng((Math.random() * 4294967296) >>> 0);
/** The Training Gym checklist. goal = how many (bounces, damage...). */
export const TRAINING = [
  { id: 'bounce', text: 'Bounce on a pad', goal: 3, hint: 'The glowing squares behind the console: land on one or slap it.' },
  { id: 'swing', text: 'Swing from a bar and let go to fly', goal: 1, hint: 'Bounce off the pad in front of the blue bar, hold a grip near it, swing, let go.' },
  { id: 'monkey', text: 'Cross the monkey bars without landing', goal: 1, hint: 'Hang from the first gold rung, then go hand over hand to the last one.' },
  { id: 'climb', text: 'Climb to the top of the tower', goal: 1, hint: 'Grip the coloured holds and climb; pull up on the rail at the top.' },
  { id: 'hit', text: 'Hit the target dummies', goal: 300, hint: 'Punch or shoot them. They get back up.' },
  { id: 'abil', text: 'Become a hero and use three of its powers', goal: 3, hint: 'Hold a spirit from the shrine and pull the trigger. Press Y for the hero tablet: it lists every control.' },
  { id: 'ult', text: 'Use your hero\'s ultimate', goal: 1, hint: 'It is always charged here. The hero tablet (Y) says how to fire it.' },
];

export class Missions {
  constructor(g) {
    this.g = g; this.active = null; this.state = 'idle'; this.t = 0; this.objective = ''; this.sub = ''; this.beacons = []; this.targets = []; this.level = 1; this.events = 0; this.eventT = 20; this.wave = 0; this.waveWait = 0;
    this.hostages = []; this.boss = null; this.boss2 = null; this.endT = 0; this.kills = 0; this.group = new THREE.Group(); g.scene.add(this.group); this.beaconBeams = []; this.squad = false;
  }
  get running() { return this.state === 'running'; }
  start(id) {
    const g = this.g; this.stop(); const m = MISSION_BY_ID[id]; if (!m) return; g.enemies.auth = true; this.active = m; this.state = 'running'; this.t = 0; this.kills = 0; this.events = 0; this.eventT = 15; this.wave = 0; this.waveWait = 3; this.boss = null; this.boss2 = null; this.hostages = []; this.targets = []; this.endT = 0;
    this.level = clamp(g.hero.level + Math.max(0, m.diff - 2), 1, T.xp.levelCap); this.setObjective(m.name);
    this.loc = m.at ? { x: m.at[0], z: m.at[1], y: m.y !== undefined ? m.y : Math.max(m.region === 'under' ? -40 : 0, g.collision.groundHeight(m.at[0], m.at[1], m.region === 'under' ? -36 : 1e4)) } : null; this.leashT = 0;
    if (m.region === 'under') this.loc = { x: -730, z: 760, y: -40 }; // (the fight is down in the halls, not at the cave mouth)
    g.hud && g.hud.toast(m.name.toUpperCase(), 0xffffff, 1.4);
    if (!Save.data.seenIntro) { // first mission ever: show the three most useful controls
      Save.data.seenIntro = true; Save.commit(); const c = g.hero.def.controls; [c[0], c[1], 'Menu: the button on your left wrist, or click both thumbsticks'].forEach((t, i) => setTimeout(() => { if (g.mode === 'world' && g.hud) g.hud.toast(t, 0x7fd8ff, 6); }, 1800 + i * 500));
    }
    ({ roam: () => { this.setObjective('Free roam: find the hero spirits'); }, training: () => this.startTraining(), patrol: () => { this.setObjective('Patrol the city. Demon attacks will appear.'); }, heist: () => this.startHeist(), survival: () => { this.setObjective('Survive the drone swarm'); }, rescue: () => this.startRescue(), boss: () => this.startBoss(), race: () => this.startRace(), collect: () => this.startCollect(), clear: () => this.startClear(), eliminate: () => this.startEliminate(), defend: () => this.startDefend(), tour: () => this.startTour() })[m.kind]();
  }
  /** A squad member joins the host's mission: no spawning here, the host's enemies and objective are mirrored over the network. */
  startGuest(id) {
    const m = MISSION_BY_ID[id]; if (!m) return; this.stop(); this.g.enemies.auth = false; this.active = m; this.state = 'guest'; this.t = 0; this.setObjective(m.name, 'Joined the squad mission');
    if (m.kind === 'training') this.startTraining(false);
    this.g.hud && this.g.hud.toast(m.name.toUpperCase(), 0xffffff, 1.4);
  }
  stop() {
    if (this.df && this.df.mesh) { const m = this.df.mesh; m.parent && m.parent.remove(m); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } this.df = null; this.el = null;
    clearTimeout(this.endTimer); this.train = null; this.g.props && this.g.props.board.invalidate(); this.g.enemies.auth = this.g.worldHost ? this.g.worldHost() : true; this.state = 'idle'; this.active = null; this.clearBeacons(); this.hostageGroupClear(); this.boss = null; this.boss2 = null; this.g.enemies.clearActivity(); this.g.projectiles && this.g.projectiles.clearAll(); this.clearExtras(); this.loc = null;
  }
  setObjective(a, b = '') { this.objective = a; this.sub = b; }

  // ---- spawning helpers ----
  groundPos(cx, cz, r, kindY) { const p = randomStreetPoint(rng, cx, cz, r); return _v.set(p.x, kindY, p.z).clone(); }
  spawnGround(kind, cx, cz, r, lvl = this.level) {
    const ref = this.loc ? this.loc.y : 0, city = Math.max(Math.abs(cx), Math.abs(cz)) < 330 && ref > -1 && ref < 5; let x, z;
    if (city) { const p = randomStreetPoint(rng, cx, cz, r); x = p.x; z = p.z; } else { for (let k = 0; k < 8; k++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; x = cx + Math.cos(a) * d; z = cz + Math.sin(a) * d; if (!this.g.collision.inside(x, ref + 1.2, z, 0.6)) break; } }
    if (city) { x = clamp(x, -332, 332); z = clamp(z, -332, 332); } // (0.27: never outside the city's edge)
    // (0.27: and never inside something solid: a car, a lamp post, a bus shelter. Up to eight other street points are tried)
    if (city) for (let k = 0; k < 8 && this.g.collision.inside(x, ref + feetOf(kind), z, 0.7); k++) { const p = randomStreetPoint(rng, cx, cz, r); x = clamp(p.x, -332, 332); z = clamp(p.z, -332, 332); this.respawnTries = (this.respawnTries || 0) + 1; }
    const gy = this.g.collision.groundHeight(x, z, ref + 4), y = (gy > -1e8 ? gy : ref) + feetOf(kind);
    return this.tough(this.g.enemies.spawn(kind, _v.set(x, y, z).clone(), lvl));
  }
  /** 0.28: a quest's demons have 60% more health for each player beyond the first, so a squad does not walk through it. */
  tough(e) { const n = this.heads().length; if (e && n > 1 && !e.toughed) { e.toughed = n; const k = 1 + 0.6 * (n - 1); e.maxHp *= k; e.hp = e.maxHp; } return e; }
  spawnRoof(kind, box, lvl = this.level) { const x = rand(box.x0 + 3, box.x1 - 3), z = rand(box.z0 + 3, box.z1 - 3); return this.g.enemies.spawn(kind, _v.set(x, box.y1 + feetOf(kind), z).clone(), lvl); }
  spawnAir(cx, cz, r, lvl = this.level) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; const ref = this.loc ? this.loc.y : 0, p = _v.set(cx + Math.cos(a) * d, ref + (ref < -10 ? rand(4, 18) : rand(12, 36)), cz + Math.sin(a) * d).clone(); if (ref > -1 && ref < 5 && Math.max(Math.abs(cx), Math.abs(cz)) < 330) { p.x = clamp(p.x, -332, 332); p.z = clamp(p.z, -332, 332); } let n = 0; while (this.g.collision.inside(p.x, p.y, p.z, 1.5) && n++ < 10) p.y += 14; return this.g.enemies.spawn('drone', p, lvl); }
  beacon(x, z, y = 0, hex = 0xffd24a) { const b = this.g.fx.beam(); b.set(_v.set(x, y, z), new THREE.Vector3(x, y + 260, z), 1.0, hex, 0.33); b.hex = hex; this.beaconBeams.push(b); return b; }
  clearBeacons() { for (const b of this.beaconBeams) b.release(); this.beaconBeams.length = 0; }
  aliveCount() { return this.g.enemies.countKind(); } // (roaming enemies do not count: countKind skips them)

  // ---- mission setups ----
  startHeist() {
    const B = LANDMARKS.bank, g = this.g; this.beacon(B.x, B.z, 0); this.setObjective('Clear Meridian Trust Bank', 'Guards on the street and the roof');
    for (let i = 0; i < 5; i++) this.spawnGround('thug', B.x, B.z, 34); const bank = g.cityData.boxes.find((b) => b.kind === 'bank'); for (let i = 0; i < 2; i++) bank && this.spawnRoof('thug', bank); for (let i = 0; i < 2; i++) this.spawnAir(B.x, B.z, 40);
    this.stage = 1;
  }
  startRescue() {
    const Y = LANDMARKS.yard, g = this.g; this.beacon(Y.x, Y.z, 0, 0x6fe8ff); this.setObjective('Defeat the demons, then free the hostages', 'Walk up to a hostage when the area is clear');
    for (let i = 0; i < 6; i++) this.spawnGround('thug', Y.x, Y.z, 28); this.spawnGround('brute', Y.x, Y.z, 14); this.spawnGround('hexer', Y.x, Y.z, 30); for (let i = 0; i < 2; i++) this.spawnAir(Y.x, Y.z, 36);
    const spots = [[-12, -10], [14, -4], [-2, 14]]; this.hostageMat = this.hostageMat || new THREE.MeshBasicMaterial({ color: 0x6fe8ff, transparent: true, opacity: 0.8, fog: false });
    for (const [dx, dz] of spots) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.0, 4, 8), this.hostageMat); m.position.set(Y.x + dx, 1.0, Y.z + dz); this.group.add(m); this.hostages.push({ m, free: false, prog: 0 }); }
  }
  /** Guests: draw the host's hostages (the host decides when they are free). */
  mirrorHostages(list) {
    const g = this.g; this.hostageMat = this.hostageMat || new THREE.MeshBasicMaterial({ color: 0x6fe8ff, transparent: true, opacity: 0.8, fog: false }); this.freeMat = this.freeMat || new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.9, fog: false });
    while (this.hostages.length < list.length) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.0, 4, 8), this.hostageMat); this.group.add(m); this.hostages.push({ m, free: false, prog: 0 }); }
    list.forEach((a, i) => { const h = this.hostages[i]; h.m.position.set(a[0], 1.0 + Math.sin(g.time * 3) * 0.05, a[1]); h.free = !!a[2]; h.m.material = h.free ? this.freeMat : this.hostageMat; });
  }
  hostageGroupClear() { for (const h of this.hostages) this.group.remove(h.m); this.hostages = []; }
  startBoss() {
    const g = this.g, m = this.active;
    if (m.boss) { // 0.27.3: a boss quest in the city: one boss, at the quest's site (never a second one while it is alive)
      const [x, z] = m.site || m.at, gy = Math.max(0, g.collision.groundHeight(x, z, 60)); this.loc = { x, y: gy, z }; this.beacon(x, z, gy, 0xff7a2f); this.setObjective(`Defeat ${m.bossName}`, 'Follow the beam');
      const lv = clamp(this.level + (m.lvlUp || 0), 1, 30);
      if (!this.boss || !this.boss.alive) this.boss = this.tough(g.enemies.spawn(m.boss, _v.set(x, gy + (m.boss === 'matron' ? 4.2 : 3.6), z).clone(), lv));
      // 0.28: a boss quest can have a second boss (both must fall) and escorts that are there from the start
      this.boss2 = m.second ? this.tough(g.enemies.spawn(m.second, _v.set(x + 14, gy + (m.second === 'matron' ? 4.2 : 3.6), z + 6).clone(), lv)) : null;
      for (const k of m.escorts || []) { if (k === 'drone') this.spawnAir(x, z, 14, lv); else this.spawnGround(k, x, z, 14, lv); }
      return;
    }
    const W = g.world, far = !!(W && W.foundry), F = far ? W.foundry : LANDMARKS.foundry, y = far ? F.y : Math.max(0, g.collision.groundHeight(F.x, F.z, 1e4)); this.loc = { x: F.x, y, z: F.z }; this.beacon(F.x, F.z, y, 0xff7a2f); this.setObjective('Defeat the Foundry Titan', far ? 'Inside the Foundry on Mount Cinder' : 'At Foundry Plaza'); // (city only, 0.17: the Titan wakes at Foundry Plaza in the city)
    this.boss = g.enemies.spawn('titan', _v.set(F.x + 8, y + 8, F.z).clone(), clamp(this.level, 1, 30)); if (this.boss) this.boss.yaw = Math.PI / 2;
  }

  // ---- per-frame ----
  update(dt) {
    const g = this.g; if (this.state === 'guest' && this.train) { this.updateTraining(dt); return; }
    if (!this.running) return; this.t += dt; const m = this.active; const P = g.player;
    // fell out of the world / too far
    // leave an activity's area for 20 s and it is abandoned (patrols roam the whole city)
    if (this.loc && m.kind !== 'patrol' && m.kind !== 'training' && m.kind !== 'tour') { const d = Math.hypot(g.rig.head.x - this.loc.x, g.rig.head.z - this.loc.z); if (d > 420) { this.leashT += dt; if (this.leashT > 20) { g.hud && g.hud.toast('ACTIVITY ABANDONED: you left the area', 0xff9a6b, 3); if (g.net && g.net.status === 'connected' && g.net.peers.size) g.net.sendMissionEnd({ ok: false }); this.stop(); return; } } else this.leashT = 0; }
    switch (m.kind) {
      case 'roam': { const sp = g.spirits, carry = sp && (sp.held.some((o) => o && !Save.data.spirits[o.id]) || sp.orbs.some((o) => o.state === 'follow')), out = sp ? sp.list.filter((q) => q.state === 'world').length : 0;
        const title = sp && sp.storm.on ? 'Storm! A mythic spirit is above the highest spire' : carry ? 'Carry the spirit home: the Spirit Shrine at HQ' : out ? `Free roam: find the hero spirit${out > 1 ? 's' : ''} out here (${out})` : 'Free roam: no more spirits out here right now';
        this.setObjective(title, sp && sp.nearest() && !carry ? `Nearest spirit: ${Math.round(sp.nearestDist())} m` : ''); break; }
      case 'training': this.updateTraining(dt); break;
      case 'patrol': this.updatePatrol(dt); break;
      case 'heist': this.updateHeist(dt); break;
      case 'survival': this.updateSurvival(dt); break;
      case 'rescue': this.updateRescue(dt); break;
      case 'boss': this.updateBoss(dt); break;
      case 'race': this.updateRace(dt); break;
      case 'collect': this.updateCollect(dt); break;
      case 'clear': this.updateClear(dt); break;
      case 'eliminate': this.updateEliminate(dt); break;
      case 'defend': this.updateDefend(dt); break;
      case 'tour': this.updateTour(dt); break;
    }
  }
  updatePatrol(dt) {
    const g = this.g; this.eventT -= dt;
    if (this.eventT <= 0 && !this.event && !this.squadLocked) {
      this.eventT = T.mission.eventEvery; const p = g.rig.head; const a = Math.random() * 6.283, d = rand(60, T.mission.eventRadius); const x = clamp(p.x + Math.cos(a) * d, -CITY.EXTENT + 20, CITY.EXTENT - 20), z = clamp(p.z + Math.sin(a) * d, -CITY.EXTENT + 20, CITY.EXTENT - 20);
      const kind = pick3(); this.event = { x, z, kind, spawned: [], t: 0 }; this.beacon(x, z, 0, 0xff6b6b);
      if (kind === 'mugging') for (let i = 0; i < 4; i++) this.event.spawned.push(this.spawnGround('thug', x, z, 14));
      else if (kind === 'drones') for (let i = 0; i < 6; i++) this.event.spawned.push(this.spawnAir(x, z, 22));
      else if (kind === 'ram') { this.event.spawned.push(this.spawnGround('ram', x, z, 8)); for (let i = 0; i < 2; i++) this.event.spawned.push(this.spawnGround('hexer', x, z, 16)); }
      else { this.event.spawned.push(this.spawnGround('brute', x, z, 8)); for (let i = 0; i < 2; i++) this.event.spawned.push(this.spawnGround('thug', x, z, 12)); }
      g.hud && g.hud.toast('CRIME IN PROGRESS', 0xff6b6b, 1.2); g.sfx.play('alarm', null, 0.5);
    }
    if (this.event) {
      const left = this.event.spawned.filter((e) => e && e.alive).length; this.setObjective(`Stop the ${this.event.kind === 'drones' ? 'gloomwing swarm' : this.event.kind === 'brute' ? 'brute rampage' : this.event.kind === 'ram' ? 'ramhorn and its hexers' : 'imp pack'}`, `${left} enemies left`);
      if (left === 0) { this.clearBeacons(); this.event = null; this.events++; this.g.reward(120, 60, g.rig.head.clone()); this.g.hud && this.g.hud.toast(`ATTACK STOPPED (${this.events}/3)`, 0x7dffa0, 1); this.setObjective('Patrol the city. Demon attacks will appear.', `${this.events}/3 crimes stopped`); this.eventT = 12; if (this.events >= 3) this.complete(); }
    } else this.sub = `Next attack in ${Math.max(0, Math.ceil(this.eventT))} s  -  ${this.events}/3 stopped`;
  }
  // ---- 0.24: Enemy Elimination (go to the marked place, defeat `count` demons) and Area Defense (hold the relay through `waves` waves) ----
  /** Everybody's head: yours and your squad's. */
  heads() { const g = this.g, out = [g.rig.head]; if (g.net) for (const p of g.net.peers.values()) if (p.head && p.head.y > -400) out.push(p.head); return out; }
  startEliminate() { const st = this.active.site; if (st) this.loc = { x: st[0], z: st[1], y: Math.max(0, this.g.collision.groundHeight(st[0], st[1], 1e4)) }; const L = this.loc; this.el = { arrived: false, spawned: 0, total: this.active.count || 12 }; this.beacon(L.x, L.z, L.y, 0xff5a4a); this.setObjective(`Go to the demon nest`, 'Follow the red beam'); }
  updateEliminate(dt) {
    const g = this.g, E = this.el, L = this.loc; if (!E) return;
    if (!E.arrived) { let d = 1e9; for (const h of this.heads()) d = Math.min(d, Math.hypot(h.x - L.x, h.z - L.z)); this.setObjective('Go to the demon nest', `${Math.round(d)} m away: follow the red beam`); if (d > 45) return; E.arrived = true; g.hud && g.hud.toast('DEFEAT THE DEMONS', 0xff5a4a, 1.4); g.sfx.play('alarm', null, 0.4); }
    const alive = this.aliveCount(), done = E.spawned - alive;
    // they come a handful at a time, never more than six at once, until the whole count has appeared
    if (alive < (this.active.hard ? 5 : 4) && E.spawned < E.total) { const n = Math.min(3, E.total - E.spawned); for (let i = 0; i < n; i++) { const q = E.spawned, A = this.active, k = A.easy ? (q % 5 === 4 ? 'thug' : 'grub') : A.hard ? (q % 5 === 4 ? 'brute' : q % 5 === 1 ? 'ram' : q % 3 === 0 ? 'hexer' : q % 2 ? 'drone' : 'thug') : q % 7 === 6 ? 'brute' : q % 14 === 3 ? 'ram' : q % 5 === 4 ? 'hexer' : q % 3 === 2 ? 'drone' : q % 4 === 1 ? 'grub' : 'thug'; if (k === 'drone') this.spawnAir(L.x, L.z, 24); else this.spawnGround(k, L.x, L.z, 26); E.spawned++; } }
    this.setObjective(`${this.active.name}: ${done} / ${E.total} defeated`, `${alive} in the fight`);
    if (E.spawned >= E.total && alive === 0 && this.state === 'running') this.complete();
  }
  startDefend() {
    const g = this.g, L = this.loc, m = this.active; this.df = { hp: m.relayHp || 100, max: m.relayHp || 100, wave: 0, wait: 6, total: m.waves || 4, mesh: null };
    const grp = new THREE.Group(); grp.name = 'relay'; const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 5, 8), new THREE.MeshBasicMaterial({ color: 0x24324f })); post.position.y = 2.5; const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), new THREE.MeshBasicMaterial({ color: 0x5cd6ff })); lamp.position.y = 5.8; grp.add(post, lamp); grp.position.set(L.x, L.y, L.z); g.scene.add(grp); this.df.mesh = grp; this.df.lamp = lamp;
    this.beacon(L.x, L.z, L.y, 0x5cd6ff); this.setObjective('Hold the Relay', 'Get to the blue beam before the first wave');
  }
  updateDefend(dt) {
    const g = this.g, D = this.df, L = this.loc, m2 = this.active; if (!D || this.state !== 'running') return; const alive = this.aliveCount(); D.lamp.rotation.y += dt * 2;
    if (alive === 0) { D.wait -= dt; if (D.wait <= 0) {
      if (D.wave >= D.total) { this.complete(); return; } D.wave++; D.wait = 6; g.hud && g.hud.toast(`WAVE ${D.wave} / ${D.total}`, 0xffffff, 1.2); g.sfx.play('alarm', null, 0.4);
      const n = 3 + D.wave; for (let i = 0; i < n; i++) { const e = this.spawnGround('thug', L.x, L.z, 44); if (e) { e.home.set(L.x, e.home.y, L.z); e.forRelay = true; } } if (D.wave >= 2) for (let i = 0; i < D.wave; i++) this.spawnAir(L.x, L.z, 40); if (D.wave >= 2) this.spawnGround('hexer', L.x, L.z, 44); if (D.wave === 3 || (m2.hard && D.wave >= 3)) this.spawnGround('ram', L.x, L.z, 40); if (D.wave === D.total || (m2.hard && D.wave >= 5)) this.spawnGround('brute', L.x, L.z, 40);
    } }
    // demons that get to the relay tear at it: each one within 7 m takes 2% a second
    let at = 0; for (const e of g.enemies.list) { if (!e.alive || e.passive || e.ambient) continue; if (Math.hypot(e.pos.x - L.x, e.pos.z - L.z) < 7 && Math.abs(e.pos.y - L.y) < 8) at++; }
    if (at) { D.hp = Math.max(0, D.hp - at * 2 * dt); if (Math.random() < 0.2) g.fx.sparkAt(L.x + (Math.random() - 0.5) * 1.5, L.y + 1 + Math.random() * 4, L.z + (Math.random() - 0.5) * 1.5, 0, 2, 0, 0xff5a4a, 0.08, 0.5, 2, 1); }
    D.lamp.material.color.setHex(at ? 0xff5a4a : 0x5cd6ff);
    this.setObjective(`Hold the Relay: wave ${Math.max(1, D.wave)} of ${D.total}`, `Relay ${Math.ceil(D.hp / D.max * 100)}%   ${alive ? alive + ' demons left' + (at ? ' (' + at + ' AT THE RELAY)' : '') : D.wave >= D.total ? 'Holding...' : 'Next wave in ' + Math.max(0, Math.ceil(D.wait))}`);
    if (D.hp <= 0) this.fail('the relay was destroyed');
  }
  // ---- 0.28: a quest that sends you across the city: go to each beam in turn and clear what is there
  startTour() { this.tour = { k: 0, sites: this.active.sites, on: false }; this.tourGo(); }
  tourGo() { const g = this.g, T = this.tour, s = T.sites[T.k], gy = Math.max(0, g.collision.groundHeight(s[0], s[1], 1e4)); this.loc = { x: s[0], y: gy, z: s[1] }; this.clearBeacons(); this.beacon(s[0], s[1], gy, 0xffd24a); T.on = false; }
  updateTour(dt) {
    const g = this.g, T = this.tour, L = this.loc, N = T ? T.sites.length : 0, name = this.active.name; if (!T || this.state !== 'running') return;
    if (!T.on) { let d = 1e9; for (const h of this.heads()) d = Math.min(d, Math.hypot(h.x - L.x, h.z - L.z)); this.setObjective(`${name}: stop ${T.k + 1} of ${N}`, `${Math.round(d)} m away: follow the gold beam`); if (d > 40) return;
      T.on = true; g.hud && g.hud.toast(`STOP ${T.k + 1} OF ${N}: CLEAR THE DEMONS`, 0xffd24a, 1.6); g.sfx.play('alarm', null, 0.4); const n = 4 + T.k * 2;
      for (let i = 0; i < n; i++) { const k = i % 4 === 3 ? 'drone' : i % 5 === 2 ? 'hexer' : i % 3 === 1 ? 'grub' : 'thug'; if (k === 'drone') this.spawnAir(L.x, L.z, 20); else this.spawnGround(k, L.x, L.z, 22); } if (T.k >= 2) this.spawnGround('ram', L.x, L.z, 20); if (T.k === N - 1) this.spawnGround('brute', L.x, L.z, 20); return; }
    const alive = this.aliveCount(); this.setObjective(`${name}: stop ${T.k + 1} of ${N}`, `${alive} demons left here`);
    if (alive === 0) { T.k++; if (T.k >= N) { this.complete(); return; } g.hud && g.hud.toast(`STOP ${T.k} CLEAR. ON TO THE NEXT`, 0x7dffa0, 2); g.sfx.play('confirm', null, 0.7); this.tourGo(); }
  }
  /** Remember that a mission was won (the map ticks it). */
  markDone(id) { if (!id) return; Save.data.done = Save.data.done || {}; Save.data.done[id] = (Save.data.done[id] || 0) + 1; Save.commit(); }
  updateHeist(dt) {
    const left = this.aliveCount(); this.setObjective('Clear Meridian Trust Bank', `${left} enemies left`);
    if (this.stage === 1 && left <= 2) { this.stage = 2; const B = LANDMARKS.bank; this.spawnGround('brute', B.x, B.z, 10); this.g.hud && this.g.hud.toast('A BRUTE BREAKS OUT', 0xff6b6b, 1); this.g.sfx.play('roar', null, 0.6); }
    if (this.stage === 2 && left === 0) this.complete();
  }
  updateSurvival(dt) {
    const g = this.g; const left = this.aliveCount(); const p = this.loc || g.rig.head; const R = this.active && this.active.region === 'dimension' ? 16 : 1, NW = (this.active && this.active.waves) || 5, hard = !!(this.active && this.active.hard);
    if (left === 0) { this.waveWait -= dt; if (this.waveWait <= 0) {
      if (this.wave >= NW) { this.complete(); return; } this.wave++; this.waveWait = 5; const n = 3 + Math.min(this.wave, 6) * 2; g.hud && g.hud.toast(`WAVE ${this.wave} / ${NW}`, 0xffffff, 1.2); if (hard && this.wave >= 5) { this.spawnGround('ram', p.x, p.z, 40); this.spawnGround('hexer', p.x, p.z, 45); } if (hard && this.wave === NW) this.spawnGround('brute', p.x, p.z, 40);
      for (let i = 0; i < n; i++) this.spawnAir(p.x, p.z, R > 1 ? 30 : 55); if (this.wave >= 3) for (let i = 0; i < this.wave - 1; i++) this.spawnGround('thug', p.x, p.z, R > 1 ? R : 50); if (this.wave >= 2 && R === 1) this.spawnGround('hexer', p.x, p.z, 45); if (this.wave === 3 && R === 1) this.spawnGround('ram', p.x, p.z, 40); if (this.wave >= 4 && R === 1) this.spawnGround('brute', p.x, p.z, 40);
    } }
    this.setObjective(`${this.active.name} - wave ${Math.max(1, this.wave)} of ${NW}`, left ? `${left} enemies left` : `Next wave in ${Math.max(0, Math.ceil(this.waveWait))}`);
  }
  updateRescue(dt) {
    const g = this.g; const left = this.aliveCount(); const heads = [g.rig.head]; if (g.net) for (const p of g.net.peers.values()) if (p.head) heads.push(p.head); let freed = 0;
    for (const h of this.hostages) {
      h.m.position.y = 1.0 + Math.sin(g.time * 3) * 0.05; if (h.free) { freed++; continue; }
      const near = g.enemies.nearest(h.m.position, 12); const close = heads.some((hp) => Math.hypot(hp.x - h.m.position.x, hp.z - h.m.position.z) < 2.6 && Math.abs(hp.y - 1.6 - h.m.position.y + 1) < 4);
      if (close && !near) { h.prog += dt; g.input.pulse(0, 0.2, 30); if (h.prog >= 1.5) { h.free = true; h.m.material = new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.9, fog: false }); g.fx.ring(h.m.position, new THREE.Vector3(0, 1, 0), 0x7dffa0, 3, 0.6); g.sfx.play('confirm', h.m.position, 0.8); g.reward(60, 30, h.m.position.clone()); } } else h.prog = Math.max(0, h.prog - dt);
    }
    this.setObjective(left ? 'Defeat the demons' : 'Free the hostages', left ? `${left} enemies left   -   hostages freed ${freed}/3` : `Hostages freed ${freed}/3 (stand near each one)`);
    if (freed >= 3) this.complete();
  }
  updateBoss(dt) {
    const b0 = this.boss, b2 = this.boss2, b = b0 && b0.alive ? b0 : b2 && b2.alive ? b2 : b0; if (b0 && b2 && b0.alive && b2.alive) { this.setObjective(`Defeat ${this.active.bossName}`, `${b0.bossName ? 'Kragmaw' : 'First'} ${Math.ceil(b0.hp / b0.maxHp * 100)}%   -   Matron ${Math.ceil(b2.hp / b2.maxHp * 100)}%`); return; } if (b && b.alive) { this.setObjective(this.active.boss ? `Defeat ${this.active.bossName}` : 'Defeat the Foundry Titan', this.active.boss ? `${Math.ceil(b.hp / b.maxHp * 100)}% health left${b.phase === 2 ? '  -  ENRAGED' : ''}` : `Phase ${b.phase}`); } else if (this.boss && !this.boss.alive && this.state === 'running') { /* handled in onKill */ }
  }
  // ---- open-world activity kinds ----
  /** A course of glowing rings to fly, swing or climb through in order before the clock runs out. */
  startRace() {
    const g = this.g, m = this.active; this.course = g.activities ? g.activities.course(m.id) : []; this.raceIdx = 0; this.raceT = m.time || 180; this.extras = [];
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x7dffe0, transparent: true, opacity: 0.85, fog: false });
    for (const c of this.course) { const r = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.28, 8, 32), ringMat.clone()); r.position.copy(c); this.group.add(r); this.extras.push(r); }
    this.markNext(); this.setObjective(m.name, 'Go through the glowing rings in order');
  }
  markNext() { this.clearBeacons(); const c = this.course && this.course[this.raceIdx]; if (c) this.beacon(c.x, c.z, c.y - 2, 0x7dffe0); (this.extras || []).forEach((r, i) => { if (r.material) r.material.opacity = i === this.raceIdx ? 0.95 : i < this.raceIdx ? 0.12 : 0.4; }); }
  updateRace(dt) {
    const g = this.g, h = g.rig.head; this.raceT -= dt; const n = this.course.length; for (const r of this.extras || []) r.rotation.y += dt;
    const c = this.course[this.raceIdx]; if (c && h.distanceTo(c) < 6.5) { this.raceIdx++; g.sfx.play('socket', null, 0.6); g.fx.ring(c.clone(), new THREE.Vector3(0, 1, 0), 0x7dffe0, 5, 0.5); if (this.raceIdx >= n) { this.complete(); return; } this.markNext(); }
    this.setObjective(`${this.active.name}: ring ${Math.min(n, this.raceIdx + 1)} of ${n}`, `${Math.max(0, Math.ceil(this.raceT))} s left`);
    if (this.raceT <= 0) this.fail('out of time');
  }
  /** Glowing cores scattered around: touch each one (head or hand) to collect it. */
  startCollect() {
    const g = this.g, m = this.active; const spots = g.activities ? g.activities.cores(m.id) : []; this.cores = []; this.extras = this.extras || []; this.collectT = m.time || 0;
    const geo = new THREE.OctahedronGeometry(0.55, 0), mat = new THREE.MeshBasicMaterial({ color: 0x7affd8, fog: false });
    for (const p of spots) { const o = new THREE.Mesh(geo, mat); o.position.copy(p); this.group.add(o); this.extras.push(o); this.cores.push({ o, got: false }); this.beacon(p.x, p.z, p.y - 1, 0x7affd8); }
    this.setObjective(m.name, 'Touch each glowing core');
  }
  updateCollect(dt) {
    const g = this.g, P = g.player; let got = 0; const pts = [g.rig.head, P.handVis(0), P.handVis(1)];
    this.cores.forEach((c, i) => { if (c.got) { got++; return; } c.o.rotation.y += dt * 2; c.o.position.y += Math.sin(g.time * 3 + i) * 0.004;
      if (pts.some((p) => p.distanceTo(c.o.position) < 1.6)) { c.got = true; got++; c.o.visible = false; g.sfx.play('pickup', c.o.position, 0.7); g.fx.burst(c.o.position, 0x7affd8, 16, 4, 0.06, 0.5); const b = this.beaconBeams[i]; if (b) b.set(c.o.position, c.o.position, 0.01, 0x000000, 0); } });
    if (this.collectT > 0) { this.collectT -= dt; if (this.collectT <= 0 && got < this.cores.length) { this.fail('out of time'); return; } }
    this.setObjective(`${this.active.name}: ${got} of ${this.cores.length} cores`, this.collectT > 0 ? `${Math.ceil(this.collectT)} s left` : '');
    if (got >= this.cores.length) this.complete();
  }
  /** Clear every enemy out of a place (the Undervault's halls). */
  startClear() {
    const g = this.g, spots = g.activities ? g.activities.clearSpots(this.active.id) : []; this.loc = this.loc || { x: -730, y: -40, z: 760 };
    spots.forEach(([x, z, kind]) => { const y = this.loc.y + feetOf(kind); g.enemies.spawn(kind, _v.set(x, y, z).clone(), this.level); });
    this.beacon(this.loc.x, this.loc.z, this.loc.y, 0xffb84a); this.setObjective(this.active.name, 'Down the ramp into the halls');
  }
  updateClear() { const left = this.aliveCount(); this.setObjective(`${this.active.name}`, `${left} enemies left`); if (left === 0 && this.t > 1) this.complete(); }
  clearExtras() { for (const o of this.extras || []) this.group.remove(o); this.extras = []; this.cores = []; this.course = []; }
  // ---- the Training Gym ----
  startTraining(spawn = true) {
    const g = this.g, y = GYM.y;
    this.train = { tasks: TRAINING.map((t) => ({ ...t, n: 0, done: false })), used: new Set(), fr: {}, cross: null, prevUlt: 100, ultT: 0, done: false, key: '' };
    if (spawn) for (const d of GYM.dummies) { const e = g.enemies.spawn('dummy', _v.set(d.x, y + 0.98, d.z).clone(), this.level); if (e) e.yaw = Math.atan2(-(GYM.spawn.x - d.x), -(GYM.spawn.z - d.z)); }
    g.player.ult = 100; g.player.energy = g.player.maxEnergy; this.trainingObjective();
  }
  task(id) { return this.train && this.train.tasks.find((t) => t.id === id); }
  /** Progress on a checklist task (add = true adds n, otherwise n is the new value if higher). */
  progress(id, n, add = false) {
    const t = this.task(id); if (!t || t.done) return; t.n = add ? t.n + n : Math.max(t.n, n);
    if (t.n >= t.goal) { t.done = true; const g = this.g; g.hud && g.hud.toast(`DONE: ${t.text.toUpperCase()}`, 0x7dffa0, 2); g.sfx.play('socket', null, 0.5); g.input.pulse(0, 0.4, 60); g.input.pulse(1, 0.4, 60);
      if (this.train.tasks.every((q) => q.done)) this.trainingComplete(); }
  }
  trainingComplete() {
    const g = this.g, tr = this.train, m = this.active; if (tr.done) return; tr.done = true; const first = !(Save.data.stats.trainings > 0); Save.bump('trainings');
    this.payout(m, false, first ? 1 : 0.25); g.hud && g.hud.toast(first ? 'TRAINING COMPLETE! Keep practising, or leave from the pause menu' : 'TRAINING COMPLETE AGAIN', 0x7dffa0, 4);
  }
  /** Moves the player made (from game/player.js via game.moveEvent). */
  onMove(type, d) {
    if (!this.train) return;
    if (type === 'bounce') this.progress('bounce', 1, true);
    else if (type === 'release' && !d.forced && d.speed >= 3) this.progress('swing', 1);
  }
  onDummyHit(e, dmg) { if (this.train) this.progress('hit', dmg, true); }
  onDummyDown() {}
  updateTraining(dt) {
    const g = this.g, P = g.player, h = g.hero, tr = this.train; if (!tr) return;
    // a practice range: energy never runs out and the ultimate recharges a few seconds after it ends
    P.energy = P.maxEnergy;
    if (h && !h.ultActive && P.ult < 100) { tr.ultT += dt; if (tr.ultT > 4) { P.ult = 100; tr.ultT = 0; } } else tr.ultT = 0;
    if (tr.prevUlt >= 99 && P.ult < tr.prevUlt - 50) this.progress('ult', 1); tr.prevUlt = P.ult; // (the meter empties when it fires; its first hits refill it a little)
    // abilities: a cooldown starting (or a power switching on) means it was used. Three different ones in the same form.
    if (h && h.hudRows) { h.hudRows().forEach((r, k) => { const key = h.id + ':' + k, was = tr.fr[key]; if (was !== undefined && was >= 0.98 && r.frac < 0.98) tr.used.add(key); tr.fr[key] = r.frac; }); let best = 0; for (const id of new Set([...tr.used].map((u) => u.split(':')[0]))) best = Math.max(best, [...tr.used].filter((u) => u.startsWith(id + ':')).length); this.progress('abil', best); }
    if (g.props && g.props.onTower(g.rig.head)) this.progress('climb', 1);
    // monkey bars: hang from an end rung, then reach the rung at the other end without your body or a hand touching the floor
    const n = GYM.monkey.n, hooks = P.hook.filter((k) => k && k.bar.set === 'monkey'), ground = P.grounded || P.contacts.some((c) => c.touch && c.surf === 1 && c.p.y < GYM.y + 0.7);
    if (!tr.cross) { const e = hooks.find((k) => k.bar.idx === 0 || k.bar.idx === n - 1); if (e) tr.cross = { from: e.bar.idx, air: 0 }; }
    if (tr.cross) {
      if (ground) { if (tr.cross.air > 0.3) tr.cross = null; else tr.cross.air = 0; }
      else { tr.cross.air += dt; if (tr.cross.air > 0.3 && hooks.some((k) => k.bar.idx === n - 1 - tr.cross.from)) { this.progress('monkey', 1); tr.cross = null; } }
      if (tr.cross && !P.hanging && !hooks.length && tr.cross.air > 2.5) tr.cross = null; // fell off or wandered away
    }
    this.trainingObjective();
  }
  trainingObjective() {
    const tr = this.train, next = tr.tasks.find((t) => !t.done), done = tr.tasks.filter((t) => t.done).length;
    if (!next) this.setObjective('Training complete!', 'Keep practising, or leave from the pause menu (click both sticks)');
    else this.setObjective(`Training ${done}/${tr.tasks.length}: ${next.text}${next.goal > 1 ? ` (${Math.min(next.goal, Math.floor(next.n))}/${next.goal})` : ''}`, next.hint);
    const key = tr.tasks.map((t) => (t.done ? 'd' : Math.floor(t.n / (t.goal > 50 ? 25 : 1)))).join(',') + tr.done; if (key !== tr.key) { tr.key = key; this.g.props && this.g.props.board.invalidate(); }
  }
  onKill(e) {
    this.kills++; const g = this.g; g.spirits && g.spirits.onEnemyDown(e); // wild spirits, and the boss's spirit
    if (this.active && this.active.kind === 'boss' && (e.kind === 'titan' || e === this.boss || e === this.boss2 || e.kind === this.active.boss || e.kind === this.active.second)) { const other = e === this.boss2 || (this.active.second && e.kind === this.active.second && e !== this.boss) ? this.boss : this.boss2; if (this.active.second && other && other.alive) { g.hud && g.hud.toast('ONE DOWN. ONE TO GO', 0xff7a2f, 2); } else if (this.state === 'running') { setTimeout(() => this.complete(true), 2600); this.state = 'ending'; } }
    if (e.kind !== 'titan' && !e.isBoss && g.player && Math.random() < 0.12) { g.player.heal(g.player.maxHp * 0.12); g.fx.number(e.pos.clone().setY(e.pos.y + 1.8), '+HP', 0x7dffa0, 0.3); }
  }
  /** Knocked out: back on your feet at the nearest beacon you have found. Solo, a boss fight, race, hunt or vault breach fails. */
  onPlayerDown() {
    const g = this.g, a = this.active; g.hud && g.hud.toast('KNOCKED OUT', 0xff6b6b, 2); g.comic && g.comic.card('K.O.!', 'Back on your feet in a moment', 0xff3a3a); g.sfx.play('deny', null, 0.8); this.endT = 3; clearTimeout(this.endTimer);
    const keep = !a || this.state === 'guest' || g.inSquad || ['patrol', 'training', 'survival', 'heist', 'rescue'].includes(a.kind);
    if (keep) { const was = this.state; if (was === 'running') this.state = 'respawn'; this.endTimer = setTimeout(() => { if (g.mode === 'world') { g.respawn(); if (this.state === 'respawn') this.state = 'running'; } }, 2600); return; }
    this.state = 'failing'; this.endTimer = setTimeout(() => { if (this.state === 'failing') { this.fail('you were knocked out'); g.respawn(); } }, 3000);
  }
  fail(why = '') { const g = this.g; if (g.net && g.net.status === 'connected' && g.net.peers.size && this.state !== 'guest') g.net.sendMissionEnd({ ok: false }); this.stop(); g.hud && g.hud.toast('ACTIVITY FAILED' + (why ? ': ' + why : ''), 0xff6b6b, 3); }
  complete(boss = false) {
    const g = this.g, m = this.active; if (!m) return; this.clearBeacons(); this.state = 'complete'; this.markDone(m.id);
    this.payout(m, boss); g.comic && g.comic.card(boss ? 'BOSS DEFEATED!' : 'MISSION COMPLETE!', m.name, boss ? 0xff7a1a : 0x7dffa0); g.net && g.net.sendMissionEnd({ ok: true, id: m.id, boss }); g.spirits && g.spirits.onMissionWon(m); // challenge spirits
    setTimeout(() => { if (this.state === 'complete' || this.state === 'ending') this.stop(); }, 5500); // (you stay where you are: the world goes on)
  }
  /** Rewards for finishing a mission (every squad member runs this). */
  payout(m, boss, mul = 1) {
    const g = this.g, xp = Math.round(m.xp * mul), cr = Math.round(m.credits * mul); Save.bump('missions'); g.reward(xp, cr, g.rig.head.clone()); g.sfx.play('levelup', null, 0.8);
    let msg = `${m.name.toUpperCase()} COMPLETE  +${xp} XP  +${cr} chips`;
    if (m.kind !== 'patrol' && m.kind !== 'training') { const it = Save.addItem(rollItem(Math.random, m.diff * 0.4, boss ? 2 : 0)); msg += `   Loot: ${it.name}`; }
    g.hud && g.hud.toast(msg, 0x7dffa0, 4); Save.commit();
  }
  /** The host finished (or abandoned) the mission. */
  guestEnd(d) {
    const g = this.g; if (this.state !== 'guest' && this.state !== 'respawn') return; const m = MISSION_BY_ID[d.id] || this.active; this.clearBeacons();
    if (d.ok && m) { this.state = 'complete'; this.payout(m, !!d.boss); setTimeout(() => { if (this.state === 'complete') this.stop(); }, 5500); }
    else { g.hud && g.hud.toast('THE SQUAD\'S ACTIVITY ENDED', 0xff9a6b, 2); this.state = 'complete'; setTimeout(() => { if (this.state === 'complete') this.stop(); }, 1800); }
  }
}
const pick3 = () => ['mugging', 'drones', 'brute', 'ram'][randInt(0, 3)];
