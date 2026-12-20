// The Battle Hub: a floating arena island high above the south of the city. In a squad, START BATTLE pulls everyone in for a 3-minute
// free-for-all (first to 5 knockouts wins; knocking someone off the edge counts too). Alone, ARENA TRIAL sends three waves of demons.
// How hits between players work: every other fighter gets an invisible stand-in "rival" in the local enemy list that follows their
// head and body, so every attack, beam, cone, chain and lock-on in the game hits them like it hits a demon. A hit on a stand-in is sent
// to that player, who takes the damage on their own machine and tells everyone when they are knocked out (and by whom).
import * as THREE from 'three';
import { Enemy, feetOf } from '../enemies/enemy.js';
import { Panel, Pointers, THEME } from '../ui/panel.js';
import { Save } from '../core/save.js';
import { Settings } from '../core/settings.js';
import { ARENA } from '../world/props.js';
import { T } from '../config/tuning.js';

export const PVP = { dur: 180, goal: 5, scale: 0.6, winChips: 400, playChips: 120, xp: 300, trialChips: 260, trialXp: 320 }; // scale: player-vs-player damage (fights last longer than demon fights)
const TRIAL = [[['grub', 3], ['thug', 2]], [['thug', 3], ['drone', 2], ['hexer', 1]], [['brute', 1], ['ram', 1], ['thug', 3]]];
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

/** Spawn slots around the edge, facing the middle. */
export function arenaSlot(i, n = 8) { const a = (i / n) * Math.PI * 2 + 0.3; return { x: ARENA.x + Math.sin(a) * 21, y: ARENA.y, z: ARENA.z + Math.cos(a) * 21, yaw: a + Math.PI }; }

// ------------------------------------------------------------------------------------------------ the stand-in for another player
export class Rival extends Enemy {
  build() {
    this.local = true; this.rival = true; this.heavy = true; this.unaware = false; this.aware = true; this.body.visible = false; this.peer = null; this.radius = 0.42; this.barY = 0.62; this.barW = 0.8;
    this.sph = [{ x: 0, y: 0, z: 0, r: 0.26, m: 1.25 }, { x: 0, y: 0, z: 0, r: 0.4, m: 1 }]; this.nSph = 2; // head (hits there count a little extra) and body
    this.barFill.material.color.setHex(0xffb03a);
  }
  updateSpheres() { const h = this.head || this.pos, a = this.sph[0], b = this.sph[1]; a.x = h.x; a.y = h.y; a.z = h.z; b.x = h.x; b.y = h.y - 0.55; b.z = h.z; }
  hurt(dmg, src, mult = 1, o = {}) {
    const A = this.g.arena; if (!this.alive || dmg <= 0 || !A.fighting(this.peer && this.peer.id)) return 0; const g = this.g, total = dmg * mult * PVP.scale;
    g.fx.number(_v.copy(this.pos).setY(this.pos.y + 0.75), String(Math.round(total)) + (mult > 1 ? '!' : ''), mult > 1 ? 0xffd24a : 0xffb03a, mult > 1 ? 0.42 : 0.32);
    if ((this.splashT || 0) < g.time) { this.splashT = g.time + 0.06; g.fx.hitSplash(src && src.distanceTo(this.pos) < 2 ? src : this.pos, mult > 1, 0xffb03a); }
    this.shownBar = 4; g.comic && g.comic.hit(this, total, mult > 1, src); A.sendHit(this.peer.id, total, o.knock || null); return total;
  }
  throwAt(v, dmg) { const A = this.g.arena; if (A.fighting(this.peer && this.peer.id)) A.sendHit(this.peer.id, dmg * PVP.scale, v); }
  applyStatus() {} stunFor() {} ai() {} stunned() {} die() {} remoteHit() {}
  update(dt) {
    const p = this.peer; if (!p || !p.head || p.head.y < -400) return; this.t += dt; this.head = this.head || new THREE.Vector3(); this.head.copy(p.head);
    this.pos.copy(p.head); this.pos.y -= 0.3; this.vel.copy(p.vel || _w.set(0, 0, 0)); this.hp = Math.max(1, ((p.target && p.target.hp) || 100) / 100 * this.maxHp);
    this.updateSpheres(); this.sync(dt);
  }
  sync(dt) { super.sync(dt); this.shownBar = Math.max(this.shownBar, 0.5); } // (an opponent's health always shows during a battle)
}

// ------------------------------------------------------------------------------------------------ the Battle Hub
export class Arena {
  constructor(g) {
    this.g = g; this.match = null; this.trial = null; this.rivals = new Map(); this.hitBy = null; this.here = false; this.koT = 0; this.endT = 0; this.result = null;
    g.enemies.register('rival', Rival);
    this.board = new Panel(2.4, 1.3, 560); this.board.id = 'arena'; this.board.draw = (p) => this.drawBoard(p);
    this.board.mesh.position.set(ARENA.x, ARENA.y + 2.3, ARENA.z - ARENA.half + 2.2); g.scene.add(this.board.mesh);
    this.pointers = new Pointers(g); this.pointers.add(this.board); this.boardT = 0;
  }
  /** Is p over the island (or just under its edge)? */
  inside(p) { return Math.abs(p.x - ARENA.x) < ARENA.half + 6 && Math.abs(p.z - ARENA.z) < ARENA.half + 6 && p.y > ARENA.y - 40 && p.y < ARENA.y + 60; }
  /** True while a battle is on and both you and `peerId` are fighting in it. */
  fighting(peerId) { const M = this.match; return !!(M && M.live && peerId && M.players.has(peerId) && M.players.has(this.myId())); }
  myId() { return this.g.net && this.g.net.id || 'me'; }
  live() { return !!(this.match && this.match.live); }
  /** Fly to the Battle Hub (from the HQ console). */
  travel() {
    const g = this.g; if (g.missions.active && g.missions.state !== 'idle') g.goHub(); g.missions.stop(); g.menuOpen = g.paused = false; g.pause && g.pause.close();
    const s = arenaSlot(g.squadSlot ? g.squadSlot().i : 0); g.hero.enter(); g.player.teleport(s.x, s.y, s.z, s.yaw); g.player.invuln = 1.5;
    g.hud && g.hud.toast('BATTLE HUB', 0xffb03a, 1.6); g.sfx.play('transform', null, 0.5); this.here = true;
  }
  // ---- squad battle ----
  startBattle() {
    const g = this.g, n = g.net; if (!n || n.status !== 'connected' || !n.peers.size) { g.hud && g.hud.toast('Battles need a squad: invite friends from the Squad tab', 0xff9a6b, 3); return; }
    const ids = [n.id, ...n.peers.keys()], seed = Math.floor(Math.random() * 1e6);
    const d = { t: 'start', ids, dur: PVP.dur, goal: PVP.goal, seed }; n.send('pvp', d); this.onNet(n.id, d);
  }
  onNet(from, d) {
    const g = this.g; if (!d || typeof d !== 'object') return;
    if (d.t === 'start' && Array.isArray(d.ids)) {
      if (g.mode !== 'world') return; const me = this.myId(); if (!d.ids.includes(me)) return;
      if (g.missions.active) g.missions.stop(); this.trialEnd(false); g.menuOpen = g.paused = false; g.pause && g.pause.close();
      const names = new Map(d.ids.map((id) => [id, id === me ? 'You' : ((g.net.peers.get(id) || {}).name || 'Hero')]));
      this.match = { id: d.seed || 0, live: true, players: new Set(d.ids), names, score: new Map(d.ids.map((id) => [id, 0])), end: g.time + (+d.dur || PVP.dur), goal: +d.goal || PVP.goal, host: from, starts: g.time };
      const i = d.ids.indexOf(me), s = arenaSlot((i + (d.seed || 0)) % 8); g.hero.enter(); g.player.teleport(s.x, s.y, s.z, s.yaw); g.player.invuln = 2; this.here = true;
      g.hud && g.hud.toast(`BATTLE!  First to ${this.match.goal} knockouts`, 0xffb03a, 2.4); g.sfx.play('roar', null, 0.6); Save.data.pvp = Save.data.pvp || {}; Save.commit();
    } else if (d.t === 'ko' && this.match && this.match.live && (d.m === undefined || d.m === this.match.id)) {
      const M = this.match; if (d.by && M.score.has(d.by)) M.score.set(d.by, M.score.get(d.by) + 1);
      const who = M.names.get(d.v) || 'Hero', by = d.by ? M.names.get(d.by) || 'Hero' : null;
      if (d.by === this.myId()) { Save.bump('pvpKos'); g.hud && g.hud.toast(`YOU KNOCKED OUT ${who.toUpperCase()}!`, 0xffd24a, 1.8); g.sfx.play('levelup', null, 0.5); }
      else if (d.v !== this.myId()) g.hud && g.hud.toast(by ? `${by} knocked out ${who}` : `${who} fell off the edge`, 0xffb03a, 1.6);
      if ([...M.score.values()].some((k) => k >= M.goal)) this.endMatch();
    } else if (d.t === 'end' && this.match && (d.m === undefined || d.m === this.match.id)) this.endMatch(false);
  }
  /** Damage you dealt to another fighter (sent to them; they apply it). */
  sendHit(peerId, dmg, knock) { const n = this.g.net; if (!n) return; n.send('pvphit', { d: Math.round(dmg * 10) / 10, k: knock ? [knock.x, knock.y, knock.z].map((x) => Math.round(x * 10) / 10) : null }, peerId); }
  /** Another fighter hit you. */
  onHit(from, d) {
    const g = this.g, P = g.player; if (!this.fighting(from) || !d || !(d.d > 0) || P.dead) return;
    const src = (g.net.peers.get(from) || {}).head; P.damage(Math.min(250, +d.d), src || null); this.hitBy = { id: from, t: g.time };
    if (Array.isArray(d.k)) P.vel.add(_v.set(+d.k[0] || 0, Math.min(8, +d.k[1] || 0), +d.k[2] || 0).multiplyScalar(0.6));
  }
  /** You were knocked out (by damage or by falling off). Returns true when the arena takes care of it. */
  onPlayerDown() {
    const g = this.g;
    if (this.live()) {
      const by = this.hitBy && g.time - this.hitBy.t < 6 ? this.hitBy.id : null; const d = { t: 'ko', v: this.myId(), by, m: this.match.id }; g.net && g.net.send('pvp', d); this.onNet(this.myId(), d);
      Save.bump('pvpDowns'); g.hud && g.hud.toast(by ? `KNOCKED OUT BY ${(this.match.names.get(by) || 'Hero').toUpperCase()}` : 'KNOCKED OUT', 0xff6b6b, 2); g.sfx.play('deny', null, 0.8); this.hitBy = null;
      this.koT = 2.4; return true;
    }
    if (this.trial || this.inside(g.rig.head)) { g.hud && g.hud.toast('KNOCKED OUT', 0xff6b6b, 1.6); this.koT = 2.4; return true; }
    return false;
  }
  respawnHere() { const g = this.g, s = arenaSlot(Math.floor(Math.random() * 8)), ult = g.player.ult; g.hero.enter(); g.player.ult = ult; g.player.teleport(s.x, s.y, s.z, s.yaw); g.player.invuln = 2.5; }
  /** The battle is over (time, a winner, or a player left). Whoever sees it first tells the others, in case clocks drift apart. */
  endMatch(tell = true) {
    const g = this.g, M = this.match; if (!M || !M.live) return; M.live = false; if (tell && g.net && g.net.status === 'connected') g.net.send('pvp', { t: 'end', m: M.id });
    const ranked = [...M.score.entries()].sort((a, b) => b[1] - a[1]), top = ranked[0][1], winners = ranked.filter((r) => r[1] === top && top > 0).map((r) => r[0]);
    const me = this.myId(), won = winners.length === 1 && winners[0] === me, chips = won ? PVP.winChips : PVP.playChips;
    Save.bump('pvpMatches'); if (won) Save.bump('pvpWins'); Save.data.credits += chips; g.reward(PVP.xp * (won ? 1.5 : 1), 0, null); g.chips.burst(_v.copy(g.rig.head).add(_w.set(0, 1.2, 0)), chips, { max: 16 });
    const line = ranked.map(([id, k]) => `${M.names.get(id)} ${k}`).join('   ');
    this.result = { text: winners.length === 1 ? `${M.names.get(winners[0]).toUpperCase()} ${winners[0] === me ? 'WIN' : 'WINS'}!` : 'DRAW!', line, t: 8 };
    g.hud && g.hud.toast(`${this.result.text}   ${line}   +${chips} chips`, won ? 0xffd24a : 0xffb03a, 5); g.sfx.play(won ? 'collect' : 'confirm', null, 0.8);
    for (const r of this.rivals.values()) g.enemies.remove(r); this.rivals.clear(); this.endT = 0;
  }
  // ---- solo trial ----
  startTrial() {
    const g = this.g; if (!g.enemies.auth) { g.hud && g.hud.toast('In a squad, the squad leader runs the trial', 0xff9a6b, 2); return; }
    if (g.missions.active) g.missions.stop(); this.trial = { wave: -1, wait: 2.5, t: 0, spawned: [] }; g.hud && g.hud.toast('ARENA TRIAL: 3 WAVES', 0xffb03a, 2); g.sfx.play('alarm', null, 0.4);
  }
  trialSpawn(w) {
    const g = this.g, T0 = this.trial, lvl = Math.max(1, Save.hero(Save.data.form || 'monkey').level + 1);
    for (const [kind, n] of TRIAL[w]) for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = 8 + Math.random() * 12, x = ARENA.x + Math.sin(a) * r, z = ARENA.z + Math.cos(a) * r, y = ARENA.y + (kind === 'drone' ? 6 + Math.random() * 4 : feetOf(kind));
      const e = g.enemies.spawn(kind, _v.set(x, y, z).clone(), lvl); if (e) { e.aware = true; e.unaware = false; e.state = e.state === 'idle' ? 'alert' : e.state; T0.spawned.push(e); g.fx.demonPop(_v.set(x, y, z), 0.8, 0xb060ff); }
    }
  }
  trialEnd(won) {
    const g = this.g, T0 = this.trial; if (!T0) return; this.trial = null; for (const e of T0.spawned) if (e.alive) g.enemies.remove(e);
    if (won) { Save.bump('trials'); Save.data.credits += PVP.trialChips; g.reward(PVP.trialXp, 0, null); g.chips.burst(_v.copy(g.rig.head).add(_w.set(0, 1.2, 0)), PVP.trialChips, { max: 14 }); g.hud && g.hud.toast(`TRIAL COMPLETE in ${Math.round(T0.t)} s   +${PVP.trialChips} chips`, 0x7dffa0, 4); g.sfx.play('levelup', null, 0.8);
      const best = Save.data.stats.trialBest || 0; if (!best || T0.t < best) Save.data.stats.trialBest = Math.round(T0.t); Save.commit(); }
  }
  // ---- every frame ----
  update(dt) {
    const g = this.g, head = g.rig.head, P = g.player; if (g.mode !== 'world') return;
    const inside = this.inside(head); if (inside) this.here = true;
    // falling off the island: a knockout in a battle (credited to whoever hit you last), otherwise just back on top
    if (this.here && head.y < ARENA.y - 28 && !P.dead && this.koT <= 0) { // (however far a hit sent you sideways)
      if (this.live()) { P.dead = true; this.onPlayerDown(); } else this.respawnHere(); // (outside a battle you are just put back on top: BACK TO HQ or fast travel are the ways down)
    }
    if (!inside && !this.live() && !this.trial && head.y < ARENA.y - 80) this.here = false;
    if (this.koT > 0) { this.koT -= dt; if (this.koT <= 0 && (this.live() || this.trial || this.here)) this.respawnHere(); }
    // battle: stand-ins for the other fighters, the clock
    const M = this.match;
    if (M && M.live) {
      const net = g.net; if (!net || net.status !== 'connected') { this.endMatch(); return; }
      for (const id of M.players) { if (id === this.myId()) continue; const p = net.peers.get(id); let r = this.rivals.get(id);
        if (!p) { if (r) { g.enemies.remove(r); this.rivals.delete(id); } M.players.delete(id); continue; }
        if (!r || !g.enemies.byId.has(r.id)) { r = g.enemies.spawn('rival', p.head.clone(), 1); if (r) { r.peer = p; this.rivals.set(id, r); } } }
      if (g.time >= M.end) this.endMatch();
      if (M.players.size < 2 && M.live) this.endMatch();
    }
    if (this.result) { this.result.t -= dt; if (this.result.t <= 0) this.result = null; }
    // trial waves
    const T0 = this.trial;
    if (T0) {
      T0.t += dt; const left = T0.spawned.filter((e) => e.alive).length;
      if (T0.wave >= 0 && left === 0 && T0.wait <= 0) { if (T0.wave >= TRIAL.length - 1) this.trialEnd(true); else T0.wait = 3; }
      if (T0.wait > 0) { T0.wait -= dt; if (T0.wait <= 0 && this.trial) { T0.wave++; T0.spawned = T0.spawned.filter((e) => e.alive); this.trialSpawn(T0.wave); g.hud && g.hud.toast(`WAVE ${T0.wave + 1} / ${TRIAL.length}`, 0xffb03a, 1.4); } }
      if (this.trial && !inside && head.y < ARENA.y - 80) this.trialEnd(false);
    }
    // the board (pointable when you are near it)
    const near = this.board.mesh.position.distanceTo(head) < 7; if (near) this.pointers.update();
    this.boardT -= dt; if (this.boardT <= 0 && (near || inside)) { this.boardT = 0.25; this.board.invalidate(); } this.board.refresh();
  }
  /** What the HUD's objective strip should say (null: nothing). */
  banner() {
    const M = this.match, g = this.g;
    if (M && M.live) { const left = Math.max(0, Math.ceil(M.end - g.time)); return { title: `BATTLE  ·  ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, sub: [...M.score.entries()].sort((a, b) => b[1] - a[1]).map(([id, k]) => `${M.names.get(id)} ${k}`).join('    ') + `    (first to ${M.goal})` }; }
    if (this.result) return { title: this.result.text, sub: this.result.line };
    if (this.trial) { const T0 = this.trial; return { title: `ARENA TRIAL  ·  wave ${Math.max(1, T0.wave + 1)} / ${TRIAL.length}`, sub: `${T0.spawned.filter((e) => e.alive).length} demons left    ${Math.round(T0.t)} s` }; }
    return null;
  }
  drawBoard(p) {
    const g = this.g, W = p.cw, H = p.ch, S = Save.data.stats, n = g.net, squad = n && n.status === 'connected' && n.peers.size > 0, M = this.match;
    p.rect(0, 0, W, H, 'rgba(14,10,26,0.94)', 34, '#ffb03a', 6);
    p.text('BATTLE HUB', 36, 70, { size: 64, weight: 700, color: '#ffb03a' }); p.text('Fight your squad, or test yourself against the demons', 36, 116, { size: 30, color: THEME.dim });
    if (M && M.live) {
      p.text('BATTLE ON', 36, 196, { size: 46, weight: 700, color: THEME.gold });
      [...M.score.entries()].sort((a, b) => b[1] - a[1]).forEach(([id, k], i) => p.text(`${i + 1}.  ${M.names.get(id)}   ${k} KO`, 56, 256 + i * 50, { size: 40, color: id === this.myId() ? THEME.gold : THEME.text }));
    } else {
      p.btn('battle', 36, 160, 620, 110, squad ? `START BATTLE  (${n.peers.size + 1} players)` : 'START BATTLE  (needs a squad)', () => this.startBattle(), { size: 40, fill: squad ? '#8a4a12' : null, enabled: squad });
      p.btn('trial', 36, 290, 620, 110, this.trial ? 'TRIAL RUNNING...' : 'ARENA TRIAL  (solo: 3 waves)', () => this.startTrial(), { size: 40, fill: '#1f6b3a', enabled: !this.trial && g.enemies.auth });
      p.btn('home', 36, 420, 620, 90, 'BACK TO HQ', () => { this.trialEnd(false); this.here = false; g.goHub(); }, { size: 36 });
      p.para(`Battles: ${PVP.dur / 60} minutes, first to ${PVP.goal} knockouts. Knock someone off the island and it counts as yours. Win: +${PVP.winChips} chips, play: +${PVP.playChips}.`, 36, 556, 640, { size: 26, color: THEME.dim, maxLines: 4 });
    }
    // your record
    p.rect(700, 160, W - 736, H - 196, 'rgba(255,176,58,0.08)', 24, '#5a3a14', 3); p.text('YOUR RECORD', 730, 214, { size: 40, weight: 700, color: '#ffb03a' });
    const rows = [['Battles won', S.pvpWins || 0], ['Battles played', S.pvpMatches || 0], ['Knockouts', S.pvpKos || 0], ['Times knocked out', S.pvpDowns || 0], ['Trials cleared', S.trials || 0], ['Best trial time', S.trialBest ? S.trialBest + ' s' : '-']];
    rows.forEach(([a, b], i) => { p.text(a, 730, 280 + i * 62, { size: 34, color: THEME.text }); p.text(String(b), W - 60, 280 + i * 62, { size: 34, weight: 700, align: 'right', color: THEME.gold }); });
  }
}
