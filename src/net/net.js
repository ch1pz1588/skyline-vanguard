// Multiplayer (online co-op, up to ~4 players).
//
// Who simulates what:
//  - Every player simulates their own body and weapons and sends their pose ~15x/second (head, hands, velocity).
//  - The player who pressed DEPLOY is the mission HOST. Only the host runs enemy AI and the mission director. It sends enemy snapshots ~10x/second
//    plus a small mission-state message (objective, beacons, hostages) twice a second.
//  - Guests send damage hits to the host. Enemy bullets and shockwaves are announced to everyone and each player's own copy only checks whether it hit THEM,
//    so you are never hurt by something you could not see.
//  - Kill rewards (XP, credits, ultimate charge) and mission rewards go to every player in the squad.
// The "squad leader" (lowest peer id) is the only one who may deploy while a squad is connected, so two people never start two different missions at once.
import * as THREE from 'three';
import { connect } from './transport.js';
import { HEROES } from '../data/heroes.js';
import { MISSION_BY_ID } from '../data/content.js';
import { Settings } from '../core/settings.js';
import { Save } from '../core/save.js';
import { makeAvatar } from '../heroes/avatar.js';
import { KIND_ORDER } from '../enemies/enemy.js';

const _v = new THREE.Vector3(), _lp = new THREE.Vector3(), _rp = new THREE.Vector3(), _lq = new THREE.Quaternion(), _rq = new THREE.Quaternion();
const r2 = (n) => Math.round(n * 100) / 100;
const MAX_HIT = 6000, STATUSES = new Set(['slow', 'burn', 'poison', 'mark', 'weak', 'fear', 'lift', 'freeze', 'shock']);
/** A three-number list from another machine, or null when it is not one (not numbers, or longer than max). */
function saneVec(v, max) { if (!Array.isArray(v) || v.length !== 3) return null; for (const n of v) if (typeof n !== 'number' || !Number.isFinite(n)) return null; return Math.hypot(v[0], v[1], v[2]) <= max ? v : null; }
const HOST_ONLY = new Set(['snap', 'kill', 'eshot', 'shock', 'mstate', 'mend']); // only the mission host may send these

/** Finger poses to send: thumb, index and middle curl of each hand, 0..9. */
/** Where the things a giant holds are (0.27.5), so the other players can draw them in his hands: { c: [left, right] }, each null or [x, y, z]. Nothing when he holds nothing. */
function carryOf(H) { const h = H && H.held; if (!h || (!h[0] && !h[1])) return null; return { c: h.map((m) => m ? [r2(m.position.x), r2(m.position.y), r2(m.position.z)] : null) }; }
function fingersOf(H) { if (!H || !H.hands) return null; const out = []; for (const h of H.hands) { out.push(Math.round(h.curls[0] * 9), Math.round(h.curls[1] * 9), Math.round(h.curls[2] * 9)); } return out; }
/** Which held props are away: 1 = right-hand prop (hammer) thrown, 2 = left-arm prop (shield) thrown. */
export function propsOf(H) { if (H && H.propBits) return H.propBits(); if (!H || !H.basic || H.basic.inHand === undefined) return 0; return H.basic.inHand ? 0 : (H.basic.hand === 0 ? 2 : 1); }
export class Net {
  constructor(g) {
    this.g = g; this.status = 'offline'; this.room = ''; this.id = null; this.conn = null; this.error = ''; this.peers = new Map(); this.hostId = null; this.live = null;
    this.poseT = 0; this.snapT = 0; this.mT = 0; this.fxT = 0; this.fxSent = 0; this.rejected = 0; this.bSig = ''; this.relay = new URLSearchParams(location.search).get('net');
  }
  /** Lowest id of everybody connected: the only player who may deploy missions while in a squad. */
  get leaderId() { let low = this.id; for (const k of this.peers.keys()) if (k < low) low = k; return low; }
  get isLeader() { return !this.id || this.leaderId === this.id; }
  /** Who runs the enemies right now, if it is not me: the host of the mission being played, otherwise the squad leader (who runs the open world's roaming demons).
   *  0.27.5: outside a mission this was nobody, so a guest threw away everything the leader sent about enemies: a guest's open world had no demons in it at all. */
  get runner() { if (this.hostId) return this.hostId === this.id ? null : this.hostId; const l = this.leaderId; return l && l !== this.id ? l : null; }
  /** True when this machine runs the enemies (solo, in the hub, or hosting the current mission). */
  get isHost() { return this.g.enemies.auth; }

  async join(room) {
    this.room = room; this.status = 'connecting'; const g = this.g; g.hub && g.hub.con.invalidate();
    try {
      this.conn = await connect(room, { join: (id) => this.onJoin(id), leave: (id) => this.onLeave(id), message: (id, m) => this.onMessage(id, m), error: (e) => { this.error = e; } }, this.relay);
      this.id = this.conn.id; this.status = 'connected'; g.enemies.net = this; this.sendHello();
      g.hub && g.hub.flash(`Joined squad ${room}`);
    } catch (e) { this.status = 'offline'; this.error = String((e && e.message) || e); g.hub && g.hub.flash('Could not connect: ' + this.error); }
    g.hub && g.hub.con.invalidate();
  }
  leave() {
    try { this.conn && this.conn.leave(); } catch (e) { /* already gone */ }
    for (const p of this.peers.values()) this.dropPeer(p); this.peers.clear(); this.status = 'offline'; this.hostId = null; this.live = null; this.g.enemies.net = null;
  }
  send(t, d, to) { if (this.conn && this.status === 'connected') this.conn.send(t, d, to); }

  // ---- peers ----
  onJoin(id) {
    if (this.peers.has(id)) return;
    this.peers.set(id, { id, name: '', heroId: 'monkey', cos: null, curls: { L: [0.25, 0.16, 0.2, 0.24, 0.28], R: [0.25, 0.16, 0.2, 0.24, 0.28] }, heroName: '', level: 1, pal: 0, avatar: null, avKey: '', head: new THREE.Vector3(0, -500, 0), target: null, vel: new THREE.Vector3(), yaw: 0, hidden: false, inMission: false, last: performance.now() });
    this.sendHello(id); this.g.hub && (this.g.hub.con.invalidate(), this.g.hub.flash('A player joined your squad'));
  }
  onLeave(id) {
    const p = this.peers.get(id); if (p) { this.dropPeer(p); this.peers.delete(id); }
    const g = this.g; if (id === this.hostId) { this.hostId = null; this.live = null; if (g.mode === 'world' && g.missions.state === 'guest') g.missions.guestEnd({ ok: false }); }
    g.hub && g.hub.con.invalidate();
  }
  dropPeer(p) { if (p.avatar) { p.avatar.dispose(); p.avatar = null; p.avKey = ''; } }
  sendHello(to) { const id = Save.data.form || 'monkey', h = Save.hero(id); this.send('hello', { name: Settings.get('name') || 'Hero', hero: id, level: h.level, pal: h.palette, cos: Save.data.monkey }, to); }
  ensureAvatar(p) {
    const def = HEROES[p.heroId] || HEROES.monkey, pal = def.palettes[p.pal] || def.palettes[0], key = p.heroId + ':' + p.pal + ':' + p.name + ':' + (p.heroId === 'monkey' ? JSON.stringify(p.cos) : '');
    if (p.avatar && p.avKey === key) return p.avatar; if (p.avatar) this.dropPeer(p);
    p.avatar = makeAvatar(p.heroId, pal, { name: p.name || 'Hero', cos: p.cos, farLod: 1 }); p.avKey = key; this.g.scene.add(p.avatar.group); return p.avatar;
  }

  // ---- per frame ----
  update(dt) {
    if (this.status !== 'connected') return; const g = this.g, rig = g.rig, M = g.missions;
    this.poseT -= dt;
    if (this.poseT <= 0) {
      this.poseT = 1 / 15; const h = rig.head, l = rig.hands[0], r = rig.hands[1], yaw = Math.atan2(-rig.headDir.x, -rig.headDir.z), V = g.player.vel; const lp = g.player.handVis(0).clone(), rp = g.player.handVis(1).clone();
      this.send('pose', { h: [r2(h.x), r2(h.y), r2(h.z), r2(yaw)], l: l.present ? [r2(lp.x), r2(lp.y), r2(lp.z), r2(l.quat.x), r2(l.quat.y), r2(l.quat.z), r2(l.quat.w)] : null,
        r: r.present ? [r2(rp.x), r2(rp.y), r2(rp.z), r2(r.quat.x), r2(r.quat.y), r2(r.quat.z), r2(r.quat.w)] : null, v: [r2(V.x), r2(V.y), r2(V.z)], hid: g.hero && g.hero.hidden ? 1 : 0, hp: Math.round(g.player.hp / Math.max(1, g.player.maxHp) * 100), m: g.mode === 'world' ? 1 : 0, f: fingersOf(g.hero), x: propsOf(g.hero), ...carryOf(g.hero), ...(Math.abs(rig.size - 1) > 0.01 ? { z: r2(rig.size) } : null), ...(g.hero && g.hero.heldBits && g.hero.heldBits() ? { w: g.hero.heldBits() } : null) });
    }
    // 0.23: the effects my hero made since the last send (fx.js queues them), twenty times a second at most
    this.fxT -= dt; const Q = g.fx.netOut;
    if (Q.length && this.fxT <= 0) { this.fxT = 0.05; if (this.peers.size) { this.send('fx', Q.map((e) => e.map((v) => (typeof v === 'number' ? r2(v) : v)))); this.fxSent += Q.length; } Q.length = 0; } else if (Q.length > 40) Q.length = 40;
    if (g.mode === 'world' && g.enemies.auth && M.state !== 'guest') { // I am the mission host
      this.snapT -= dt;
      // 0.28.1: a demon that has not changed since the last send is left out; once a second every demon is sent (a key frame), which is also how the other
      // players learn that one has gone. With 24 demons in a fight this was 8.9 KB a second from the squad leader.
      if (this.snapT <= 0) { this.snapT = 0.1; this.snapN = (this.snapN || 0) + 1; const key = this.snapN % 10 === 1, last = this.snapLast || (this.snapLast = new Map()), out = [], seen = new Set();
        for (const e of g.enemies.list) { if (!e.alive || e.local) continue; const row = [e.id, KIND_ORDER.indexOf(e.kind) + (e.elite ? 16 : 0), r2(e.pos.x), r2(e.pos.y), r2(e.pos.z), r2(e.yaw), Math.round(e.hp / e.maxHp * 1000), e.netFlags ? e.netFlags() : 0, e.level, e.netExtra ? e.netExtra() : 0], sig = row.join(); seen.add(e.id); if (!key && last.get(e.id) === sig) continue; last.set(e.id, sig); out.push(row); }
        if (key) for (const id of [...last.keys()]) if (!seen.has(id)) last.delete(id);
        if (key || out.length) this.send('snap', key ? out : { p: out }); }
      this.mT -= dt;
      if (this.mT <= 0) { this.mT = 0.5; this.send('mstate', { id: M.active && M.active.id, obj: M.objective, sub: M.sub, st: M.state, b: M.beaconBeams.map((b) => [r2(b.mesh.position.x), r2(b.mesh.position.z), b.hex || 0xffd24a]), hs: M.hostages.map((h) => [r2(h.m.position.x), r2(h.m.position.z), h.free ? 1 : 0]) }); }
    }
    if (this.live && performance.now() - this.live.t > 3500) { this.live = null; g.hub && g.hub.con.invalidate(); }
    // remote avatars: smooth towards the latest pose
    const k = 1 - Math.exp(-22 * dt), now = performance.now(); this.clockT = (this.clockT || 0) + dt;
    for (const p of this.peers.values()) {
      if (!p.target || now - p.last > 8000) { if (p.avatar) p.avatar.group.visible = false; continue; }
      const av = this.ensureAvatar(p); av.group.visible = true; const t = p.target;
      // 0.28.1: where they are NOW, not where they were when the last pose left them: the pose is carried forward along its velocity for the time since
      // it arrived (at most 0.2 s, so a lost packet does not send a body flying off). Poses come 15 times a second; a player flying at 30 m/s was drawn
      // 2 m behind where they really were, now about 0.2 m. Their hands are carried by the same amount, so the body does not stretch.
      const lead = Math.min(0.2, Math.max(0, this.clockT - (p.recvT || this.clockT))), ox = (+t.v[0] || 0) * lead, oy = (+t.v[1] || 0) * lead, oz = (+t.v[2] || 0) * lead; p.lead = lead;
      if (p.head.y < -400) p.head.set(t.h[0] + ox, t.h[1] + oy, t.h[2] + oz); else p.head.lerp(_v.set(t.h[0] + ox, t.h[1] + oy, t.h[2] + oz), k);
      p.yaw += Math.atan2(Math.sin(t.h[3] - p.yaw), Math.cos(t.h[3] - p.yaw)) * k; p.vel.set(t.v[0], t.v[1], t.v[2]);
      const lp = t.l ? _lp.set(t.l[0] + ox, t.l[1] + oy, t.l[2] + oz) : null, rp = t.r ? _rp.set(t.r[0] + ox, t.r[1] + oy, t.r[2] + oz) : null, lq = t.l ? _lq.set(t.l[3], t.l[4], t.l[5], t.l[6]) : null, rq = t.r ? _rq.set(t.r[3], t.r[4], t.r[5], t.r[6]) : null;
      if (t.f && t.f.length === 6) { const c = p.curls; for (let k = 0; k < 2; k++) { const o = k ? c.R : c.L, b = k * 3; o[0] = t.f[b] / 9; o[1] = t.f[b + 1] / 9; o[2] = t.f[b + 2] / 9; o[3] = Math.min(1, o[2] + 0.03); o[4] = Math.min(1, o[2] + 0.06); } }
      av.setFar(p.head.distanceToSquared(g.rig.head) > (av.isFar ? 11 * 11 : 15 * 15)); // beyond about 15 m another player is drawn with half the triangles (back to full inside 11 m)
      const props = av.body.props; if (props.hammer) props.hammer.visible = !((t.x | 0) & 1); if (props.shield) props.shield.visible = !((t.x | 0) & 2); if (props.blaze) props.blaze.visible = !!((t.x | 0) & 4); if (props.limiter) props.limiter.visible = !((t.x | 0) & 4);
      const big = +t.z > 0 ? Math.min(5, Math.max(0.5, +t.z)) : ((t.x | 0) & 32) ? 4 : p.heroId === 'earthshatter' ? 3 : 1; if (av.body.scale !== big) av.body.setScale(big); // (0.28: any hero's size is sent with the pose: Voidfang's Monster Form) // (Gamma Overload: he is bigger for everyone)
      av.showHeld((t.w | 0) & 63); // (0.28.1: the blades, pistols and shield in their hands)
      av.pose(p.head, p.yaw, lp, lq, rp, rq, { vel: p.vel, curls: p.curls, dt, fly: p.heroId === 'tempestforge' && Math.hypot(p.vel.x, p.vel.y, p.vel.z) > 6 && !t.g }); // (Aetherion boosts and hovers upright, tilting with his speed)
    }
  }

  // ---- outgoing events ----
  sendShot(pos, vel, hex, card = null) { if (this.status === 'connected' && this.peers.size) this.send('shot', { p: [r2(pos.x), r2(pos.y), r2(pos.z)], v: [r2(vel.x), r2(vel.y), r2(vel.z)], hex, ...(card || {}) }); }
  sendEShot(o) { if (this.status === 'connected' && this.peers.size) this.send('eshot', { k: o.kind, p: [r2(o.pos.x), r2(o.pos.y), r2(o.pos.z)], v: [r2(o.vel.x), r2(o.vel.y), r2(o.vel.z)], d: r2(o.dmg), l: o.life, h: o.hex, a: o.aoe || 0, home: o.home === 'player' || (o.home && o.home.isPlayer) ? 1 : 0, ht: o.homeTurn || 0 }); }
  sendHit(id, dmg, knock) { const to = this.runner; if (to) this.send('hit', { id, d: r2(dmg), k: knock ? [r2(knock.x), r2(knock.y), r2(knock.z)] : null }, to); }
  sendStun(id, t) { const to = this.runner; if (to) this.send('stun', { id, t }, to); }
  sendStatus(id, k, dur, pw) { const to = this.runner; if (to) this.send('stat', { id, k, d: dur, p: pw }, to); }
  sendThrow(id, v, dmg) { const to = this.runner; if (to) this.send('throw', { id, v: [r2(v.x), r2(v.y), r2(v.z)], d: r2(dmg) }, to); }
  sendKill(e) { if (this.status === 'connected' && this.peers.size) this.send('kill', { id: e.id, kind: e.kind, lv: e.level, el: e.elite ? 1 : 0, p: [r2(e.pos.x), r2(e.pos.y), r2(e.pos.z)] }); }
  sendWarn(x, y, z, r, delay, hex) { if (this.status === 'connected' && this.peers.size) this.send('warn', [r2(x), r2(y), r2(z), r2(r), r2(delay), hex]); }
  sendCarry(a) { if (this.status === 'connected' && this.peers.size) this.send('carry', a); }
  sendWreck(type, id, to) { if (this.status === 'connected' && this.peers.size) this.send('wreck', [type, id], to); }
  sendShock(x, y, z, r, dmg, knock = 1) { if (this.status === 'connected' && this.peers.size) this.send('shock', [r2(x), r2(y), r2(z), r, r2(dmg), knock]); }
  sendMissionStart(id) { this.hostId = this.id; this.send('mstart', { id }); }
  sendMissionEnd(d) { this.send('mend', d); this.hostId = null; }

  // ---- incoming ----
  onMessage(from, m) {
    if (!m || typeof m.t !== 'string') return; const g = this.g, d = m.d; let p = this.peers.get(from); if (!p) { this.onJoin(from); p = this.peers.get(from); } p.last = performance.now();
    if (HOST_ONLY.has(m.t) && from !== this.runner) return;
    switch (m.t) {
      case 'hello': if (g.destruct && !p.toldWrecks) { p.toldWrecks = true; for (const id of g.destruct.downIds()) this.sendWreck(1, id, from); }
        p.name = String(d.name || 'Hero').slice(0, 16); p.heroId = HEROES[d.hero] ? d.hero : 'monkey'; p.cos = d.cos && typeof d.cos === 'object' ? { fur: d.cos.fur | 0, acc: String(d.cos.acc || 'none').slice(0, 16), accColor: d.cos.accColor | 0 } : null; p.heroName = HEROES[p.heroId].name; p.level = d.level | 0; p.pal = d.pal | 0; g.hub && g.hub.con.invalidate(); break;
      case 'pose': if (!d || !Array.isArray(d.h) || !Array.isArray(d.v)) { this.rejected++; break; } p.target = d; p.recvT = this.clockT || 0; p.hidden = !!d.hid; p.inMission = !!d.m; break;
      case 'shot': if (d.k === 1) { g.projectiles.fire({ kind: 'acard', pos: _v.set(d.p[0], d.p[1], d.p[2]), vel: new THREE.Vector3(d.v[0], d.v[1], d.v[2]), life: Math.min(3, +d.life || 2.2), hex: d.hex, scale: Math.min(3, Math.max(0.5, +d.sc || 1)), look: d.lk | 0, remote: true }); break; }
        g.projectiles.fire({ kind: 'ally', pos: _v.set(d.p[0], d.p[1], d.p[2]), vel: new THREE.Vector3(d.v[0], d.v[1], d.v[2]), life: 1.2, hex: d.hex, remote: true }); break;
      case 'eshot': if (g.mode === 'world') g.projectiles.fire({ kind: d.k, pos: _v.set(d.p[0], d.p[1], d.p[2]), vel: new THREE.Vector3(d.v[0], d.v[1], d.v[2]), dmg: d.d, life: d.l, hex: d.h, aoe: d.a, home: d.home ? g.playerRef : null, homeTurn: d.ht, remote: true }); break;
      case 'warn': if (g.mode === 'world' && Array.isArray(d)) g.enemies.warn(+d[0] || 0, +d[1] || 0, +d[2] || 0, Math.min(40, +d[3] || 1), Math.min(4, +d[4] || 1), d[5] | 0); break;
      case 'carry': if (g.destruct) g.destruct.remoteCarry(d, from); break;
      case 'wreck': if (g.destruct && Array.isArray(d)) g.destruct.remote(d[0] ? 1 : 0, d[1] | 0); break;
      case 'shock': if (g.mode === 'world') g.combat.shockwave(new THREE.Vector3(d[0], d[1], d[2]), d[3], d[4], { knock: Math.min(3, Math.max(1, +d[5] || 1)) }); break;
      // (0.23: what a guest reports is checked by the host before it touches an enemy: real numbers only, and no bigger than any hero can do)
      case 'hit': { const e = g.enemies.byId.get(d.id), dm = +d.d, k = saneVec(d.k, 60); if (!(dm > 0 && dm <= MAX_HIT) || (d.k && !k)) { this.rejected++; break; } if (e && g.enemies.auth) e.remoteHit(dm, k, from); break; }
      case 'stun': { const e = g.enemies.byId.get(d.id), tt = +d.t; if (!(tt > 0 && tt <= 12)) { this.rejected++; break; } if (e && g.enemies.auth) e.stunFor(tt); break; }
      case 'stat': { const e = g.enemies.byId.get(d.id), du = +d.d, pw = +d.p || 0; if (!STATUSES.has(String(d.k)) || !(du > 0 && du <= 20) || !(pw >= 0 && pw <= 400)) { this.rejected++; break; } if (e && g.enemies.auth) e.applyStatus(String(d.k), du, pw); break; }
      case 'throw': { const e = g.enemies.byId.get(d.id), v = saneVec(d.v, 80), dm = +d.d; if (!v || !(dm >= 0 && dm <= MAX_HIT)) { this.rejected++; break; } if (e && g.enemies.auth) e.throwAt(_v.set(v[0], v[1], v[2]), dm); break; }
      case 'fx': if (g.mode === 'world') g.fx.replay(d, g.rig.head); break;
      case 'pvp': g.arena && g.arena.onNet(from, d); break;
      case 'pvphit': g.arena && g.arena.onHit(from, d); break;
      case 'snap': if (g.mode === 'world' && !g.enemies.auth) { if (Array.isArray(d)) this.applySnap(d, true); else if (d && Array.isArray(d.p)) this.applySnap(d.p, false); } break; // (an array: a key frame, every demon; { p }: only those that changed)
      case 'kill': { const e = g.enemies.byId.get(d.id); if (e && e.alive) e.die({ remote: true }); if (g.mode === 'world') g.rewardKill(d.kind, d.lv, new THREE.Vector3(d.p[0], d.p[1], d.p[2]), !!d.el); break; }
      case 'mstart': if (g.mode === 'world') { this.hostId = from; g.startMission(d.id, true); } break;
      case 'mstate': this.live = { id: d.id, host: from, t: performance.now() }; if (g.mode === 'world' && g.missions.state === 'guest') this.applyMState(d); else if (g.mode === 'world') g.hub.con.invalidate(); break;
      case 'mend': if (g.mode === 'world' && g.missions.state === 'guest') { if (d && d.ok && d.id) g.missions.markDone(String(d.id)); g.finishMissionAsGuest(d); } this.live = null; this.hostId = null; break;
    }
  }
  /** Join the mission the host is already playing (shown as a button in the HQ console). */
  joinLive() { const L = this.live; if (!L || this.g.mode !== 'world' || this.g.missions.active) return; this.hostId = L.host; this.g.startMission(L.id, true); }

  applySnap(list, full = true) {
    const mgr = this.g.enemies, seen = new Set();
    for (const a of list) {
      const id = a[0]; seen.add(id); let e = mgr.byId.get(id);
      if (!e) { e = mgr.spawn(KIND_ORDER[a[1] & 15], _v.set(a[2], a[3], a[4]), a[8], id, { elite: a[1] >= 16 }); if (!e) continue; e.yaw = a[5]; e.pos.set(a[2], a[3], a[4]); e.sn.pos.copy(e.pos); }
      e.sn.pos.set(a[2], a[3], a[4]); e.sn.yaw = a[5]; e.sn.hp = a[6] / 1000 * e.maxHp; e.applyFlags && e.applyFlags(a[7]); e.applyExtra && e.applyExtra(a[9]);
    }
    if (full) for (const e of mgr.list) if (e.alive && !e.local && !seen.has(e.id)) e.alive = false; // vanished from the host's list without a kill message: just drop it (key frames only)
  }
  applyMState(d) {
    const g = this.g, M = g.missions; M.active = MISSION_BY_ID[d.id] || M.active; M.objective = d.obj; M.sub = d.sub;
    const sig = JSON.stringify(d.b); if (sig !== this.bSig) { this.bSig = sig; M.clearBeacons(); for (const b of d.b || []) M.beacon(b[0], b[1], 0, b[2]); }
    if (d.hs && d.hs.length) M.mirrorHostages(d.hs);
  }
}
