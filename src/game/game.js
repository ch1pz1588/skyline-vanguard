// The Game owns the renderer, the scene and every subsystem, and runs the per-frame update.
// Modes: 'attract' (landing page flyover, no VR), 'menu' (the main menu inside VR), 'world' (the open world: HQ, city and every region;
// activities such as missions run inside it and never change the mode).
import * as THREE from 'three';
import { Settings } from '../core/settings.js';
import { ResScaler } from '../core/resscale.js';
import { Save } from '../core/save.js';
import { Sfx } from '../core/audio.js';
import { Input } from '../core/input.js';
import { T } from '../config/tuning.js';
import { clamp, smoothstep, rad } from '../core/util.js';
import { Rig } from './rig.js';
import { Player } from './player.js';
import { Fx } from './fx.js';
import { Projectiles, Combat } from './combat.js';
import { EnemyManager } from '../enemies/enemy.js';
import { Titan } from '../enemies/titan.js';
import { Warlord, Matron } from '../enemies/bosses.js';
import { CollisionWorld } from '../world/collision.js';
import { generateCity, LANDMARKS } from '../world/citygen.js';
import { Spirits } from '../world/spirits.js';
import { Props, GYM } from '../world/props.js';
import { PauseMenu } from '../ui/pause.js';
import { World, REGIONS } from '../world/world.js';
import { Activities } from './activities.js';
import { TitleMenu } from '../ui/title.js';
import { setBodyHeight, setBodySize, bodyCal, BODY } from './player.js';
import { MISSION_BY_ID, MASTERY, MISSIONS } from '../data/content.js';
import { buildCityMeshes, installLights, shared, WHEEL } from '../world/city.js';
import { prebuild as prebuildEnemies } from '../enemies/models.js';
import { Chips } from './chips.js';
import { setCharEnv } from '../heroes/rig.js';
import { preloadModels, modelsReady } from '../heroes/modelbody.js';
import { Crystals } from '../world/crystals.js';
import { Chests } from '../world/chests.js';
import { Arena } from './arena.js';
import { Comic } from './comic.js';
import { ELITE } from '../enemies/enemy.js';
import { makeHero } from '../heroes/registry.js';
import { Missions } from './missions.js';
import { Hud } from '../ui/hud.js';
import { Hub, HUB_SPAWN } from '../ui/hub.js';
import { Mirror } from '../world/mirror.js';
import { Dex } from '../ui/dex.js';
import { Net } from '../net/net.js';
import { Gestures } from '../core/gestures.js';
import { HERO_IDS, FORM_IDS, HEROES } from '../data/heroes.js';
import { Destruction } from '../world/destruct.js';
import { Civilians } from '../world/civilians.js';
import { ultSignature } from '../heroes/ultfx.js';

export class Game {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.opts = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.test ? 1 : 2));
    this.renderer.xr.enabled = true; this.renderer.xr.setReferenceSpaceType('local-floor');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 3000);
    this.rig = new Rig(this.scene, this.camera);
    this.input = new Input(); this.collision = new CollisionWorld(); this.sfx = Sfx; this.settings = Settings;
    this.mode = 'attract'; this.time = 0; this.frames = 0; this.errors = []; this.onExitVR = null; this.paused = false;
    this.slowT = 0; this.slowScale = 1; this.fps = 0; this.frameMs = 0; this.playerRef = { isPlayer: true };
    this.hero = null; this.hud = null; this.net = null; this.missions = null; this.hub = null;
    window.addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'world') this.setPaused(true); });
    this.standH = 0; this.heightCal = null; this.inputGuard = false;
  }

  async init(progress = () => {}) {
    Save.load(); installLights(this.scene);
    this.cityData = generateCity();
    for (const b of this.cityData.boxes) b.ci = this.collision.add(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b);
    progress(0.4);
    this.city = buildCityMeshes(this.cityData, this.renderer); this.scene.add(this.city.group);
    for (const c of this.city.colliders) c.ci = this.collision.add(c[0], c[1], c[2], c[3], c[4], c[5], { kind: 'prop' }); // trees, rooftop billboards, traffic lights
    progress(0.5); await new Promise((r) => setTimeout(r, 0)); prebuildEnemies(); // sculpt every demon now, so no fight ever stalls on it
    progress(0.55); this.world = new World(this); this.worldRegions = REGIONS; this.waypoint = null; // the open world around the city
    { const w = this.city.addWheel(this.world.h(WHEEL.x, WHEEL.z)); for (const c of w.colliders) this.collision.add(c[0], c[1], c[2], c[3], c[4], c[5], { kind: 'prop' }); } // the big wheel south of the city
    this.fx = new Fx(this.scene); this.chips = new Chips(this); this.comic = new Comic(this); this.props = new Props(this); this.projectiles = new Projectiles(this); this.combat = new Combat(this); this.enemies = new EnemyManager(this); this.enemies.register('titan', Titan); this.enemies.register('warlord', Warlord); this.enemies.register('matron', Matron); this.player = new Player(this); this.missions = new Missions(this); this.gestures = new Gestures(this);
    this.enemies.onKill = (e, o) => this.onEnemyKilled(e, o);
    this.hud = new Hud(this); this.hub = new Hub(this); this.mirror = new Mirror(this); this.spirits = new Spirits(this); this.dex = new Dex(this); this.tfHold = 0; this.tfFired = false; this.tfPending = null;
    this.crystals = new Crystals(this); this.chests = new Chests(this); this.arena = new Arena(this); this.activities = new Activities(this); this.drawActivities = (p, x, y, w, h, pre) => this.activities.draw(p, x, y, w, h, pre);
    this.pause = new PauseMenu(this); this.title = new TitleMenu(this); this.applyBodyHeight(); Settings.onChange((k) => { if (k === 'groundAdj') this.applyBodyHeight(); });
    // menu text is drawn on canvases: once the web font arrives, redraw so it does not stay in the fallback font
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('600 40px "Barlow Condensed"'), document.fonts.load('700 40px "Barlow Condensed"')]).then(() => { this.hub.con.invalidate(); this.pause.panel.invalidate(); this.title.panel.invalidate(); this.hud.vitals.invalidate(); this.hud.main.invalidate(); }).catch(() => {});
    this.destruct = new Destruction(this); this.civs = new Civilians(this);
    progress(0.8); this.setHero(Save.data.form || 'monkey', true); this.warmShaders(); progress(1);
    if (modelsReady && modelsReady.then) modelsReady.then(() => this.warmShaders()).catch(() => {}); // (the model heroes' materials arrive a moment later)
  }
  /** 0.28.1: build every shader that something in the scene could need, now, instead of the first time it is drawn. Many things wait hidden until they
   *  are used (the fireballs, the beams, an ultimate's meshes), and drawing one for the first time made the game stop while its shader was built: up to
   *  46 ms in the emulator, more on a headset. Everything hidden is shown for the moment it takes to compile, then hidden again, in the same frame. */
  warmShaders() {
    const R = this.renderer; if (!R || !R.compile || !this.scene || !this.camera) return 0; const hid = []; const p0 = R.info && R.info.programs ? R.info.programs.length : 0;
    this.scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } });
    try { R.compile(this.scene, this.camera); } catch (e) { this.reportError && this.reportError(e); } finally { for (const o of hid) o.visible = false; }
    const made = (R.info && R.info.programs ? R.info.programs.length : 0) - p0; this.warmed = (this.warmed || 0) + made; return made;
  }
  heroIds() { return FORM_IDS; }
  get inSquad() { return !!(this.net && this.net.status === 'connected' && this.net.peers.size > 0); }
  settingsAim() { return Settings.get('aimAssist'); }
  slowmo(scale, dur) { this.slowScale = scale; this.slowT = dur; }

  resize() {
    if (this.renderer.xr.isPresenting) return;
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  startAttract() { this.mode = 'attract'; this.renderer.setAnimationLoop((t, f) => this.loop(t, f)); }
  qualityScale() {
    const q = Settings.get('quality');
    if (q === 'low') return 0.8; if (q === 'med') return 0.92; if (q === 'high') return 1.1;
    return /Quest 2/i.test(navigator.userAgent) ? 0.85 : 1.0;
  }

  async enterVR() {
    if (!navigator.xr) throw new Error('This browser has no WebXR.');
    this.sfx.unlock(); // browsers only allow audio after a tap; Enter VR is that tap
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor'] });
    this.renderer.xr.setFramebufferScaleFactor(this.qualityScale());
    await this.renderer.xr.setSession(session);
    try { this.renderer.xr.setFoveation(1); } catch (e) { /* not supported */ }
    // 72 frames a second is the pace this game is built for (and what its physics steps at). A headset that defaults to 90 or 120 has a
    // third less time for every frame; missing that makes the picture judder. (Graphics: High keeps the headset's own rate.)
    try { if (Settings.get('quality') !== 'high' && session.updateTargetFrameRate && session.supportedFrameRates && Array.from(session.supportedFrameRates).includes(72) && session.frameRate !== 72) session.updateTargetFrameRate(72).catch(() => {}); } catch (e) { /* not supported */ }
    setCharEnv(this.renderer); preloadModels(); // characters reflect a soft studio environment
    this.session = session; session.addEventListener('end', () => this.exitVR());
    // Quest keeps its menu/Meta button for its own system menu. When that menu covers the game the session is 'blurred': pause, so the
    // pause menu is waiting when you come back.
    session.addEventListener('visibilitychange', () => { if (session.visibilityState !== 'visible' && this.mode === 'world' && !this.menuOpen) this.setPaused(true); });
    this.camera.position.set(0, 0, 0); this.camera.quaternion.identity();
    if (this.mode === 'attract') this.goMenu();
  }
  exitVR() {
    this.session = null; this.leaveToAttract();
    this.camera.position.set(0, 0, 0); this.camera.quaternion.identity(); this.camera.updateProjectionMatrix(); this.resize();
    if (this.onExitVR) this.onExitVR();
  }
  leaveToAttract() {
    this.mode = 'attract'; this.leaveSquad(true); this.missions.stop(); this.enemies.clear(); this.projectiles.clearAll(); this.hub && this.hub.hide(); this.hud && this.hud.show(false);
    this.hero && this.hero.exit(); this.menuOpen = this.paused = false; this.sfx.silenceLoops && this.sfx.ok && this.sfx.silenceLoops();
    this.pause && this.pause.close(); this.title && this.title.hide();
  }

  // ---- heroes and modes ----
  setHero(id, silent) {
    if (this.hero) { this.hero.exit(); this.hero.dispose && this.hero.dispose(); }
    Save.data.selected = id; if (HEROES[id] && Save.isUnlocked(id, Settings.get('unlockAll'))) Save.data.form = id; this.hero = makeHero(this, id); if (!silent || this.mode !== 'attract') this.hero.enter(); else this.hero.exit();
    if (this.mode === 'attract') this.hero.exit(); Save.commit(); this.net && this.net.sendHello();
    if (this.ready || this.frames > 0) this.warmShaders(); // (the new hero's hidden pieces: its ultimate's first use no longer stops the game)
  }
  /**
   * Change form: the monkey or a hero you have collected. The spirit of the new form circles you and dives in, then the swap happens:
   * same place, same speed, same share of health and energy, same ultimate meter. o.instant skips the effect (tests).
   */
  /** The hero that holding the right stick click (or the pause menu) turns the monkey into: your last hero, else the first one you can use. */
  quickHero() { const all = Settings.get('unlockAll'), q = Save.data.quick; if (q && HEROES[q] && Save.isUnlocked(q, all)) return q; return HERO_IDS.find((id) => Save.isUnlocked(id, all)) || null; }
  transform(id, o = {}) {
    if (!id || !HEROES[id] || this.tfPending) return false; const all = Settings.get('unlockAll');
    if (!Save.isUnlocked(id, all)) { this.sfx.play('deny', null, 0.4); this.hud && this.hud.toast('Find that hero\'s spirit first', 0xff9a6b, 2); return false; }
    if (this.hero && this.hero.id === id) return false;
    const swap = () => {
      this.tfPending = null; const P = this.player, hp = P.hp / P.maxHp, en = P.energy / P.maxEnergy, ult = P.ult, vel = P.vel.clone(), inv = P.invuln;
      this.setHero(id, true); P.hp = Math.max(1, Math.ceil(hp * P.maxHp)); P.energy = en * P.maxEnergy; P.ult = ult; P.vel.copy(vel); P.invuln = Math.max(inv, 0.6);
      this.bodyFor(); if (id !== 'monkey') Save.data.quick = id; Save.bump('transforms'); Save.commit();
      if (this.hub) { this.hub.heroSel = id; this.hub.setAvatar(); this.hub.con.invalidate(); }
      if (this.mode === 'world') { if (id === 'monkey') this.hud && this.hud.toast('BACK TO MONKEY', 0xffd24a, 1.6); else this.comic.intro(HEROES[id].name.toUpperCase() + '!', HEROES[id].title, HEROES[id].colors.glow); }
    };
    if (o.instant || !this.spirits) { swap(); return true; }
    this.tfPending = id; this.spirits.transformFx(id, swap); return true;
  }
  // ---- the VR main menu and the open world ----
  /** The main menu inside VR (you stand on the HQ roof; your height is measured meanwhile). */
  goMenu() {
    if (this.missions && this.missions.active && this.missions.state !== 'guest' && this.net && this.net.status === 'connected' && this.net.peers.size) this.net.sendMissionEnd({ ok: false });
    this.mode = 'menu'; this.missions && this.missions.stop(); this.enemies.clear(); this.projectiles.clearAll(); this.menuOpen = this.paused = false; this.pause.close();
    this.hero.exit(); this.player.teleport(0, HUB_SPAWN.y, 9, Math.PI); this.hub.show(); this.hud && this.hud.show(false); this.calibrateHeight(); this.title.show();
  }
  /** PLAY / CONTINUE: into the open world at headquarters. */
  enterWorld() { this.title.hide(); Save.data.played = true; Save.commit(); this.goHub(); }
  /** Headquarters, inside the open world: the console, the Spirit Shrine and the gym. Any activity in progress ends. */
  goHub() {
    if (this.missions && this.missions.active && this.missions.state !== 'guest' && this.net && this.net.status === 'connected' && this.net.isHost && this.net.peers.size) this.net.sendMissionEnd({ ok: false }); // tell the squad the activity ended
    this.mode = 'world'; this.missions && this.missions.stop(); this.enemies.clearActivity ? this.enemies.clearActivity() : this.enemies.clear(); this.projectiles.clearAll(); this.menuOpen = this.paused = false; this.pause.close(); this.title.hide();
    const slot = this.squadSlot(); this.hero.enter(); this.bodyFor(); this.player.teleport(HUB_SPAWN.x + (slot.i - (slot.n - 1) / 2) * 1.1, HUB_SPAWN.y, HUB_SPAWN.z, 0); this.player.invuln = 0;
    this.hub.show(); this.spirits && this.spirits.onHub();
  }
  /** Accept an optional activity where you stand (from its giver). In a squad only the leader starts them; everyone joins in place. */
  startActivity(id) {
    const n = this.net, sq = n && n.status === 'connected'; if (sq && !n.isLeader) { this.hud && this.hud.toast('The squad leader starts activities', 0xff9a6b, 2); return false; }
    if (sq && n.peers.size) n.sendMissionStart(id); this.missions.start(id); this.waypoint = null; return true;
  }
  worldHost() { return this.activities ? this.activities.host() : true; }
  musicMood() { return this.world ? this.world.musicMood() : 'city'; }
  /** After a knock-out: the nearest beacon you have found (or headquarters). */
  respawnSpot() {
    const W = this.world, h = this.rig.head; if (!W) return this.padSpot(); let best = null, bd = 1e12;
    for (const b of W.beacons) { if (!W.found(b.id)) continue; const d = (b.x - h.x) ** 2 + (b.z - h.z) ** 2 + (b.y - h.y) ** 2 * 0.2; if (d < bd) { bd = d; best = b; } }
    if (!best || best.id === 'hq') return { x: HUB_SPAWN.x, y: HUB_SPAWN.y, z: HUB_SPAWN.z, yaw: 0 }; return { x: best.x + 4, y: best.y, z: best.z + 4, yaw: this.rig.yaw };
  }
  /** The pause menu's Map & Travel page (and the console's Map tab): regions, beacons to travel to, activities to head for. */
  drawMapPage(p, x, y, w, h, pre) {
    const W = this.world; if (!W) return; const regs = Save.data.regions || {}; const colW = (w - 20) / 2;
    p.text('FAST TRAVEL (beacons you have found)', x, y + 20, { size: 26, weight: 700, color: '#5cd6ff' });
    W.beacons.forEach((b, k) => { const ok = W.found(b.id), bx = x + (k % 2) * (colW + 20), by = y + 44 + Math.floor(k / 2) * 62; p.btn(pre + 'tv' + b.id, bx, by, colW, 54, ok ? b.name : `??? (find its beacon)`, () => { this.setPaused(false); W.travelTo(b.id); }, { size: 24, enabled: ok, fill: ok ? '#1f4a6b' : null }); });
    const yy = y + 44 + Math.ceil(W.beacons.length / 2) * 62 + 14; const n = Object.keys(REGIONS).filter((k) => regs[k]).length;
    p.text(`Regions explored: ${n} / ${Object.keys(REGIONS).length}    Treasure chests: ${this.chests ? this.chests.found() : 0} / ${this.chests ? this.chests.total : 0}`, x, yy + 16, { size: 24, color: '#ffd24a', maxW: w - 440 });
    p.btn(pre + 'arena', x + w - 420, yy - 14, 420, 52, 'BATTLE HUB  (PvP arena)', () => { this.setPaused(false); this.arena.travel(); }, { size: 26, fill: '#8a4a12' });
    const mapS = Math.min(430, h - (yy + 44 - y)); // 0.24: a real map of the city on the right, the activity list keeps the left
    if (this.drawActivities) this.drawActivities(p, x, yy + 40, w - mapS - 24, h - (yy + 40 - y), pre);
    this.drawCityMap(p, x + w - mapS, yy + 44, mapS);
  }
  /** 0.27.3: the menu's MAP page: the city map as large as the panel allows, what you are doing now, and every quest in a list (the same colours and
   *  ticks as the marks on the map). The travel buttons and the activity list are one button away. */
  drawQuestMap(p, x, y, w, h, pre, toTravel) {
    const s = Math.min(h, w - 290), M = this.missions, live = (M && M.active && M.active.kind !== 'roam' && M.active) || (this.net && this.net.live && MISSION_BY_ID[this.net.live.id]) || null, done = Save.data.done || {}, rx = x + s + 18, rw = w - s - 18;
    this.drawCityMap(p, x, y, s);
    p.text('ACTIVE QUEST', rx, y + 16, { size: 22, weight: 700, color: '#5cd6ff' });
    if (live) { p.text(live.name, rx, y + 44, { size: 23, weight: 700, maxW: rw }); p.para((M.objective || '') + (M.sub ? '  -  ' + M.sub : ''), rx, y + 58, rw, { size: 17, color: '#d7def5', maxLines: 3, lh: 1.15 }); }
    else p.para('None. Go to a mark on the map and talk to the quest giver standing there.', rx, y + 30, rw, { size: 17, color: '#8f9bc4', maxLines: 3, lh: 1.15 });
    let yy = y + 132; p.text('QUESTS  (diamond = boss)', rx, yy, { size: 20, weight: 700, color: '#5cd6ff' });
    for (const m of MISSIONS) { const at = m.site || m.at; if (!at || Math.abs(at[0]) > 350 || Math.abs(at[1]) > 350) continue; yy += 27; const col = m.kind === 'defend' ? '#5cd6ff' : m.kind === 'boss' ? '#ff7a1a' : m.kind === 'eliminate' || m.kind === 'heist' || m.kind === 'clear' ? '#ff5a4a' : '#ffd24a', on = live && live.id === m.id;
      p.ctx.fillStyle = col; p.ctx.beginPath(); if (m.kind === 'boss') { p.ctx.moveTo(rx + 8, yy - 14); p.ctx.lineTo(rx + 16, yy - 6); p.ctx.lineTo(rx + 8, yy + 2); p.ctx.lineTo(rx, yy - 6); } else p.ctx.arc(rx + 8, yy - 6, 6, 0, 6.283); p.ctx.fill();
      p.text((done[m.id] ? '✓ ' : '') + m.name + (on ? '  (active)' : ''), rx + 24, yy, { size: 18, weight: on ? 700 : 400, color: on ? '#ffffff' : done[m.id] ? '#7dffa0' : '#d7def5', maxW: rw - 24 }); }
    p.btn(pre + 'trv', rx, y + h - 54, rw, 50, 'TRAVEL & ACTIVITIES', toTravel, { size: 21, fill: '#1f4a6b' });
  }
  /**
   * The city from above: blocks, the tower, you, your squad, and every mission where it is. Each kind of mission has its own mark
   * (crossed swords = fight, shield = defend, skull = boss, ! = the rest); the one being played is ringed in white and labelled ACTIVE;
   * ones you have won carry a green tick.
   */
  drawCityMap(p, x, y, s) {
    const c = p.ctx, E = 350, sx = (wx) => x + (wx + E) / (2 * E) * s, sy = (wz) => y + (wz + E) / (2 * E) * s, M = this.missions, act = (M && M.active && M.active.id) || (this.net && this.net.live && this.net.live.id) || null, done = Save.data.done || {};
    p.rect(x, y, s, s, '#0a1224', 12, '#3a66c8', 3); c.fillStyle = '#16233f'; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) c.fillRect(sx(i * 72 - 24), sy(j * 72 - 24), 48 / (2 * E) * s, 48 / (2 * E) * s);
    c.fillStyle = '#5cd6ff'; c.fillRect(sx(-15), sy(-15), 30 / (2 * E) * s + 2, 30 / (2 * E) * s + 2); p.text('HQ', sx(0), sy(0) - 12, { size: 16, weight: 700, align: 'center', color: '#5cd6ff' });
    const marks = [];
    for (const m of MISSIONS) { const at0 = m.site || m.at, at = at0 && m.kind === 'training' ? [at0[0] + 30, at0[1] + 30] : at0; if (!at || Math.abs(at[0]) > E || Math.abs(at[1]) > E) continue; const mx = sx(at[0]), my = sy(at[1]), on = m.id === act, big = m.kind === 'boss', col = m.kind === 'defend' ? '#5cd6ff' : m.kind === 'boss' ? '#ff7a1a' : m.kind === 'eliminate' || m.kind === 'heist' || m.kind === 'clear' ? '#ff5a4a' : '#ffd24a';
      if (on) { c.beginPath(); c.arc(mx, my, big ? 25 : 21, 0, 6.283); c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.stroke(); }
      if (m.hard) { c.save(); c.setLineDash([5, 4]); c.beginPath(); c.arc(mx, my, big ? 30 : 20, 0, 6.283); c.strokeStyle = '#ff2a4a'; c.lineWidth = 3; c.stroke(); c.restore(); } // (0.28: a hard quest has a broken red ring round its marker)
      if (big) { c.beginPath(); for (let k = 0; k < 4; k++) { const a = k * 1.5708; c.lineTo(mx + Math.sin(a) * 19, my - Math.cos(a) * 19); } c.closePath(); c.fillStyle = '#060a16'; c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); } // (boss quests: a diamond, not a circle)
      else { c.beginPath(); c.arc(mx, my, 14, 0, 6.283); c.fillStyle = '#060a16'; c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); }
      c.beginPath(); c.arc(mx, my, 0.01, 0, 6.283); c.fillStyle = '#060a16'; c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3; c.lineCap = 'round';
      if (m.kind === 'defend') { c.beginPath(); c.moveTo(mx - 7, my - 7); c.lineTo(mx + 7, my - 7); c.lineTo(mx + 7, my + 1); c.lineTo(mx, my + 8); c.lineTo(mx - 7, my + 1); c.closePath(); c.fill(); }
      else if (m.kind === 'eliminate' || m.kind === 'heist' || m.kind === 'clear') { c.beginPath(); c.moveTo(mx - 7, my - 7); c.lineTo(mx + 7, my + 7); c.moveTo(mx + 7, my - 7); c.lineTo(mx - 7, my + 7); c.stroke(); }
      else if (m.kind === 'boss') { c.beginPath(); c.arc(mx, my - 2, 6, 0, 6.283); c.fill(); c.fillRect(mx - 4, my + 3, 8, 5); }
      else p.text('!', mx, my + 7, { size: 22, weight: 700, align: 'center', color: col });
      if (done[m.id]) { c.beginPath(); c.moveTo(mx + 6, my - 15); c.lineTo(mx + 11, my - 10); c.lineTo(mx + 19, my - 20); c.strokeStyle = '#7dffa0'; c.lineWidth = 4; c.stroke(); }
      const right = mx < x + s - 150; p.text(on ? m.name + '  ACTIVE' : m.name, mx + (right ? 22 : -22), my + 5, { size: s > 480 ? 17 : 15, weight: on || big ? 700 : 400, align: right ? 'left' : 'right', color: on ? '#ffffff' : '#b9c6ea', maxW: 150 }); marks.push({ id: m.id, kind: m.kind, boss: big, x: at[0], z: at[1], active: on, done: !!done[m.id] });
    }
    const dot = (h, col, label) => { if (!h || h.y < -400 || Math.abs(h.x) > E || Math.abs(h.z) > E) return; c.beginPath(); c.arc(sx(h.x), sy(h.z), 6, 0, 6.283); c.fillStyle = col; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke(); if (label) p.text(label, sx(h.x), sy(h.z) - 9, { size: 14, weight: 700, align: 'center', color: col }); };
    if (this.net) for (const pr of this.net.peers.values()) dot(pr.head, '#7dffa0', pr.name || 'Hero'); dot(this.rig.head, '#ffffff', 'YOU');
    p.text('N', x + s - 16, y + 20, { size: 16, weight: 700, align: 'center', color: '#5d6b95' }); this.mapMarks = marks;
  }
  /** Is a point on the HQ roof (the safe zone: no damage, no roaming enemies)? */
  atHQ(p = this.rig.head) { return Math.abs(p.x) < 15.5 && Math.abs(p.z) < 15.5 && p.y > HUB_SPAWN.y - 2 && p.y < HUB_SPAWN.y + 14; }
  // ---- body height: the ground has to be where your hands are ----
  /** Measure how tall you stand (the headset's height above your real floor) over a second or so, then set the body height. */
  calibrateHeight() { this.heightCal = { t: 0, ys: [] }; }
  updateHeight(dt) {
    const c = this.heightCal; if (!c) return; const y = this.input.head.p.y; if (y > 0.5 && y < 2.4) c.ys.push(y); c.t += dt;
    if (c.t > 1.2 && c.ys.length >= 20) { c.ys.sort((a, b) => a - b); this.standH = c.ys[c.ys.length >> 1]; this.heightCal = null; this.applyBodyHeight(); }
    else if (c.t > 8) { this.heightCal = null; this.applyBodyHeight(); }
  }
  /** Head height above the ground when resting: a relaxed arm reaches the ground with a little bend left to push with. */
  applyBodyHeight() {
    const base = this.standH ? clamp(0.374 * this.standH + 0.05, 0.45, 0.85) : 0.62;
    setBodyHeight(clamp(base + (Settings.get('groundAdj') || 0), 0.4, 0.9)); this.pause && this.pause.panel.invalidate(); this.title && this.title.panel.invalidate(); this.hub && this.hub.con.invalidate();
  }
  /** Where a player stands when a mission starts or after a respawn: the launch pad, spread out so squad mates do not overlap. */
  padSpot(id) {
    const s = this.squadSlot(), m = MISSION_BY_ID[id || (this.missions && this.missions.active && this.missions.active.id)];
    if (m && m.kind === 'training') return { x: GYM.spawn.x + (s.i - (s.n - 1) / 2) * 1.1, y: GYM.y, z: GYM.spawn.z, yaw: GYM.spawn.yaw }; // at the gym, facing it
    const L = LANDMARKS.launch; return { x: L.x + (s.i - (s.n - 1) / 2) * 1.2, y: L.y, z: L.z - 0.5, yaw: Math.PI };
  }
  /** A move the player made (bars, pads): stats, and the mission's checklist. */
  moveEvent(type, d) {
    if (type === 'bounce') Save.bump('bounces'); else if (type === 'release' && !d.forced && d.speed >= 3) Save.bump('barSwings');
    this.missions && this.missions.onMove(type, d);
  }
  /** My place (0..n-1) among the connected players, the same on every machine, so nobody spawns inside a squad mate. */
  squadSlot() { const n = this.net; if (!n || n.status !== 'connected') return { i: 0, n: 1 }; const ids = [n.id, ...n.peers.keys()].sort(); return { i: ids.indexOf(n.id), n: ids.length }; }
  /** Start a mission. In a squad only the host calls this directly; everybody else is pulled in with asGuest = true. */
  startMission(id = 'patrol', asGuest = false) {
    if (!asGuest && this.net && this.net.status === 'connected' && this.net.peers.size) this.net.sendMissionStart(id);
    this.mode = 'world'; this.menuOpen = this.paused = false; this.pause.close(); this.title.hide(); this.enemies.clear(); this.projectiles.clearAll();
    this.hero.enter(); this.bodyFor();
    if (!asGuest && MISSION_BY_ID[id] && MISSION_BY_ID[id].kind === 'training') { const s = this.padSpot(id); this.player.teleport(s.x, s.y, s.z, s.yaw); } // (other activities start where you accepted them; squad mates join wherever they are)
    if (asGuest) this.missions.startGuest(id); else this.missions.start(id);
  }
  /** Pause menu. In a squad the world keeps running (like any online game) and only your own controls stop; solo play really freezes. */
  setPaused(p) {
    if (this.mode !== 'world') { this.menuOpen = this.paused = false; return; }
    if (p === this.menuOpen) return; this.menuOpen = p; this.paused = p && !this.inSquad;
    if (p) { this.pause.open(); this.hub.pointers.hideAll(); } else { this.pause.close(); this.inputGuard = true; } // (after closing, buttons held from the menu do nothing until released)
  }
  /** A superhero landing (see Player): a crater ring, dust and flying chunks, a thump in both hands, and demons nearby get hurt and
   *  thrown back. Harder drops hit harder and wider. Skipped when the hero's own landing power already went off. */
  superLanding(v) {
    const H = this.hero, P = this.player; if (!H || (H.blastT && this.time - H.blastT < 0.25) || (H.slam && H.slam.down) || this.time - (this.landT || -9) < 0.6) return; this.landT = this.time;
    const k = Math.min(1, (v - T.player.landSpeed) / 16), r = 3.2 + k * 3, c = new THREE.Vector3(P.c.x, P.floorY + 0.15, P.c.z), hex = H.def.colors ? H.def.colors.glow : 0xffffff;
    this.fx.ring(c, new THREE.Vector3(0, 1, 0), hex, r, 0.45); this.fx.ring(c, new THREE.Vector3(0, 1, 0), 0xffffff, r * 0.55, 0.3); this.fx.burst(c, 0xd8d0c0, 16 + Math.round(k * 14), 4 + k * 5, 0.09, 0.6); this.fx.debrisRing(c, 0x6d6a78, 6 + Math.round(k * 8), r * 0.45, 4 + k * 4, P.floorY, this.rig.head);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; this.fx.puff(c.x + Math.cos(a) * 0.8, c.y, c.z + Math.sin(a) * 0.8, Math.cos(a) * (2 + k * 3), 0.6, Math.sin(a) * (2 + k * 3), 0x8a8478, 0.7 + k * 0.5, 1.1, 2.4, 0.5); }
    this.sfx.play('stomp', c, 0.6 + k * 0.5, 0.9 - k * 0.2); this.input.pulse(0, 0.7 + k * 0.3, 70); this.input.pulse(1, 0.7 + k * 0.3, 70); Save.bump('landings');
    let hit = 0; const dmg = (22 + 48 * k) * H.dmgMul();
    this.enemies.inRadius(c, r, (e) => { if (e.passive) return; const kb = e.pos.clone().sub(c).setY(0); const d = kb.length() || 1; kb.multiplyScalar((6 + 8 * k) / d).setY(4 + 3 * k); if (e.hurt(dmg * (1 - (d / r) * 0.5), c, 1, { knock: kb }) > 0) { hit++; e.stunFor(0.5 + k * 0.6); } });
    if (hit || k > 0.45) this.comic.word(c.clone().setY(c.y + 1.2), k > 0.6 ? 'KRA-KOOM!' : hit ? 'WHAM!' : 'THOOM!', 1.2 + k * 0.4);
  }
  onPlayerDown() { Save.bump('deaths'); if (this.arena && this.arena.onPlayerDown()) return; this.missions && this.missions.onPlayerDown ? this.missions.onPlayerDown() : this.respawn(); }
  respawn() { const s = this.respawnSpot ? this.respawnSpot() : this.padSpot(), ult = this.player.ult; this.hero.enter(); this.player.ult = ult; // (0.27: being knocked out does not empty the ultimate meter)
    this.bodyFor(); this.player.teleport(s.x, s.y, s.z, s.yaw); this.player.invuln = 3; }
  /** One body everywhere: Gorilla Tag's (your real arm length, no stretching, a short torso under your head). */
  bodyFor() { this.rig.reach = 1; }
  /** An enemy died (host/solo): pay out, then let the mission director and the squad know. */
  onEnemyKilled(e, o) {
    if (e.passive) { this.crystals && this.crystals.broken(e); return; } // a chip crystal (yours alone): chips, no kill
    this.rewardKill(e.kind, e.level, e.pos, e.elite);
    this.missions && this.missions.onKill && this.missions.onKill(e, o);
    this.net && this.net.sendKill(e, o);
  }
  /** Everybody in the squad gets the kill reward (host and guests run this). */
  rewardKill(kind, level, pos, elite = false) {
    Save.bump('kills'); if (kind === 'drone') Save.bump('drones'); if (kind === 'brute' || kind === 'ram') Save.bump('brutes'); if (kind === 'titan' || kind === 'warlord' || kind === 'matron') Save.bump('bosses'); if (elite) Save.bump('elites');
    const C = T.enemy[kind], m = elite ? ELITE.chips : 1; this.reward(C.xp * (1 + 0.1 * (level - 1)) * m, C.credits * m, pos);
    if (pos && C.credits > 0) this.chips.burst(pos, C.credits * m, { max: kind === 'titan' ? 40 : elite ? 22 : 14, spread: kind === 'titan' ? 4 : kind === 'brute' || kind === 'ram' ? 1.6 : 1 }); // the chips burst out of the demon and fly to you
    this.player.addUlt(kind === 'brute' || kind === 'ram' ? 14 : 7);
    const ml = this.hero && Save.masteryKill(this.hero.id); if (ml) { this.hud && this.hud.toast(`${this.hero.def.name.toUpperCase()} MASTERY ${ml}!  +${Math.round(ml * MASTERY.dmg * 100)}% damage`, 0xc08cff, 2.6); this.sfx.play('levelup', null, 0.6); }
  }
  finishMissionAsGuest(d) { this.missions.guestEnd(d); }

  // ---- squad (online co-op) ----
  async joinSquad(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); if (code.length !== 4) { this.hub && this.hub.flash('Codes have 4 letters or numbers'); return; }
    if (this.net && this.net.status !== 'offline') return; this.net = new Net(this); await this.net.join(code);
    if (this.net && this.net.status !== 'connected') this.net = null;
  }
  leaveSquad(silent = false) {
    const n = this.net; if (!n) return; n.leave(); this.net = null; this.enemies.net = null; this.enemies.auth = true;
    if (this.mode === 'world' && this.missions.state === 'guest') this.missions.stop();
    this.hub && this.hub.con.invalidate(); if (!silent) this.hub && this.hub.flash('Left the squad');
  }
  reward(xp, credits, at) {
    const id = this.hero.id; const levels = Save.addXp(id, xp); Save.data.credits += Math.round(credits);
    if (at) this.fx.number(at.clone().setY(at.y + 1.3), `+${Math.round(xp)} XP`, 0x6fe8ff, 0.3);
    if (levels > 0) { this.sfx.play('levelup', null, 0.9); if (this.mode === 'world' && this.comic) this.comic.card(`LEVEL ${Save.hero(id).level}!`, `+${levels} skill point${levels > 1 ? 's' : ''}  ·  ${this.hero.def.name}`, 0x6fe8ff); else this.hud && this.hud.toast(`LEVEL ${Save.hero(id).level}!  +${levels} skill point${levels > 1 ? 's' : ''}`, 0xffd24a); this.hero.mods = this.hero.computeMods(); const P = this.player; const f = P.hp / P.maxHp; P.maxHp = this.hero.maxHp(); P.hp = P.maxHp * Math.max(f, 0.6); P.maxEnergy = this.hero.maxEnergy(); }
    Save.commit();
  }

  // ---- frame loop ----
  loop(timeMs, frame) {
    const t = timeMs / 1000; let dt = Math.min(0.05, this.lastT ? t - this.lastT : 0.016); this.lastT = t;
    this.frameMs += (dt * 1000 - this.frameMs) * 0.05; this.fps = 1000 / Math.max(1, this.frameMs);
    this.autoRes(frame, this.rawDt(t));
    dt = this.clock(dt);
    if (this.manual) { /* tests drive update() themselves via __SV.step */ } else if (this.mode === 'attract') this.attract(dt); else this.update(dt, frame);
    if (this.city) { this.city.sky.position.copy(this.mode === 'attract' ? this.camera.getWorldPosition(_p) : this.rig.head); this.city.update(dt, this.time, this.mode === 'attract' ? null : this.rig.head, this.roadBlocks()); this.destruct && this.destruct.syncCars(); }
    this.renderer.render(this.scene, this.camera);
  }
  /** 0.27.3: open the menu straight at the map, or close it if the map is what is showing. */
  toggleMap() { if (this.menuOpen && this.pause.page === 'map') { this.setPaused(false); return; } if (!this.menuOpen) this.setPaused(true); this.pause.page = 'map'; this.pause.panel.invalidate(); this.mapOpens = (this.mapOpens || 0) + 1; }
  /** 0.27.3: make the player the size their hero is (Gamma Breaker: 3, and 4 in Gamma Overload; everyone else: 1). The body is scaled about the spot
   *  it stands on: the ground under you and where your head is over it stay put, your head rises, and your hands end up three times further out.
   *  Changing hero is a jump in size; the step up into Overload and back takes a quarter of a second. */
  sizeTick(dt) {
    const rig = this.rig, cur = rig.size, want = this.mode === 'world' && this.hero && this.hero.bodySize ? this.hero.bodySize() : 1; if (Math.abs(want - cur) < 1e-3) return;
    const next = Math.abs(want - cur) > 1.5 ? want : cur + clamp(want - cur, -dt * 4, dt * 4), d = next - cur, hl = this.input.head.p;
    _p.set(hl.x, 0, hl.z).applyAxisAngle(_up, rig.yaw); rig.group.position.x -= d * _p.x; rig.group.position.z -= d * _p.z; rig.group.position.y -= d * (hl.y - bodyCal());
    rig.size = next; setBodySize(next); this.player.applySize(next); rig.pose(this.input); rig.resetTracking(); this.player.syncC(); this.player.clearContacts(); this.sizeChanges = (this.sizeChanges || 0) + 1;
  }
  /** 0.27: the demons on foot near you, for the traffic to brake for (the same few objects are reused every frame). */
  roadBlocks() {
    const out = this._rb || (this._rb = []), h = this.rig.head; out.length = 0; if (this.mode !== 'world' || h.y > 60) return out;
    for (const e of this.enemies.list) { if (out.length >= 12) break; if (e.alive && (!e.passive || e.civ) && e.kind !== 'drone' && e.pos.y < 4 && Math.abs(e.pos.x - h.x) < 80 && Math.abs(e.pos.z - h.z) < 80) out.push(e.pos); }
    return out;
  }
  /** One frame of the clock. Slow motion slows the WORLD (enemies, shots, effects, cooldowns), never you: your hands and body always move by realDt.
   *  (Until 0.12.2 your hand speed was measured against the slowed clock, so during a freeze a gentle push read as a hard one.) */
  clock(dt) { this.realDt = dt; if (this.slowT > 0) { this.slowT -= dt; dt *= this.slowScale; if (this.slowT <= 0) this.slowScale = 1; } this.time += dt; this.frames++; shared.uTime.value = this.time; return dt; }
  rawDt(t) { const d = this.lastRaw ? t - this.lastRaw : 0; this.lastRaw = t; return d; }
  /** Graphics: Auto. Ask the headset to draw fewer pixels while frames are running late, and more again when there is room (core/resscale.js). */
  autoRes(frame, dt) {
    if (!frame || this.manual || !this.renderer.xr.isPresenting || Settings.get('quality') !== 'auto') { this.resScale = 1; return; }
    const ref = this.renderer.xr.getReferenceSpace(), pose = ref ? frame.getViewerPose(ref) : null; if (!pose || !pose.views.length || !pose.views[0].requestViewportScale) { this.resScale = 1; return; }
    const rs = this.res || (this.res = new ResScaler()), hz = (this.session && this.session.frameRate) || 72, s = rs.update(dt, 1 / hz); this.resScale = s;
    for (const v of pose.views) v.requestViewportScale(s);
  }
  attract(dt) {
    const a = this.time * 0.05, r = 170;
    this.rig.group.position.set(0, 0, 0); this.rig.group.rotation.set(0, 0, 0);
    this.camera.position.set(Math.cos(a) * r, 150 + Math.sin(a * 0.7) * 12, Math.sin(a) * r);
    this.camera.lookAt(0, 105, 0); this.camera.updateMatrixWorld(true);
  }

  update(dt, frame) {
    const inp = this.input, rig = this.rig, P = this.player, rdt = this.realDt > 0 ? this.realDt : dt; // rdt: real time (you); dt: world time (slowed in slow motion)
    inp.update(frame, this.renderer.xr.getReferenceSpace());
    const xr = this.renderer.xr.isPresenting;
    if (!xr) { this.camera.position.copy(inp.head.p); this.camera.quaternion.copy(inp.head.q); } // desktop/test view follows the injected head
    rig.update(inp, rdt, P.vel, xr ? this.renderer.xr.getCamera().cameras : null);
    if (this.mode === 'menu') { // the VR main menu: nothing moves, the panel takes the controller rays, your height is measured
      this.updateHeight(dt); rig.finishMove(inp); this.title.update(dt); this.hub.update(dt); this.fx.update(dt, rig.head, this.canvas.height || 800); this.props && this.props.update(dt);
      rig.setVignette(0, 0); this.sfx.listen(rig.head, rig.headDir, rig.headUp); this.sfx.music('menu'); this.audioTick(dt); return;
    }
    this.updateHeight(dt);
    // pause: click both thumbsticks (or the wrist button, or Quest's menu button: see enterVR)
    if ((inp.left.clickDown && inp.right.click) || (inp.right.clickDown && inp.left.click)) this.setPaused(!this.menuOpen);
    // 0.27.3: the map from anywhere: press the LEFT thumbstick in and let go (without the right one, which with it is still the menu). Again closes it
    if (inp.left.clickDown) this.mapArm = !inp.right.click; if (inp.right.click) this.mapArm = false;
    if (this.mapArm && !inp.left.click) { this.mapArm = false; if (this.mode === 'world') this.toggleMap(); }
    if (this.inputGuard && !inp.left.pTrigger && !inp.right.pTrigger && !inp.left.pGrip && !inp.right.pGrip && !inp.left.a && !inp.right.a && !inp.left.b && !inp.right.b) this.inputGuard = false;
    const blocked = this.menuOpen || this.inputGuard; // menu open (squad: the world still runs) or buttons still held from the menu
    if (blocked) for (const h of inp.hands) h.busy();
    // transform: hold the right thumbstick click (monkey <-> your quick-transform hero)
    if (inp.right.click && !inp.left.click && !this.menuOpen && this.mode === 'world') {
      this.tfHold += dt; if (this.tfHold > 0.2 && this.tfHold - dt <= 0.2) inp.pulse(1, 0.3, 40);
      if (this.tfHold >= 0.5 && !this.tfFired) { this.tfFired = true; const target = this.hero && this.hero.id !== 'monkey' ? 'monkey' : this.quickHero(); if (target) this.transform(target); else { this.hud && this.hud.toast('Find a hero spirit first', 0xff9a6b, 2); this.sfx.play('deny', null, 0.4); } }
    } else { this.tfHold = 0; this.tfFired = false; }
    if (this.mode === 'world' && rig.head.y < -150) this.respawn(); // fell out of the world
    if (!this.paused) {
      { const free = this.menuOpen && this.inSquad; this.player.inputBlocked = this.menuOpen && !free; if (!this.menuOpen || free) this.turn(rdt); } // (0.28: in a squad your menu does not stop the world, and it does not stop you moving either. Attacks stay off while it is open: hero.update and combat.melee check menuOpen)
      this.spirits && this.spirits.preUpdate(dt); // grabbing and holding spirits (a busy hand gives the hero no input)
      this.dex.preUpdate(); // Y: the hero tablet
      this.sizeTick(rdt); P.update(rdt); rig.finishMove(inp);
      { const u0 = P.ult; this.gestures.update(rdt); this.fx.scope++; try { this.hero.update(dt); if (u0 >= 100 && P.ult < 50 && !this.hero.def.noUlt && ultSignature(this, this.hero)) this.ultSigs = (this.ultSigs || 0) + 1; } finally { this.fx.scope--; } } this.combat.melee(dt); // (0.28: a full meter spent this frame is an ultimate starting: its opening signature)
      this.enemies.update(dt); this.projectiles.update(dt); this.destruct && this.destruct.update(dt);
      this.missions && this.missions.update(dt); this.activities && this.activities.update(dt); this.civs && this.civs.update(dt);
      this.spirits && this.spirits.update(dt);
      this.net && this.net.update(dt);
    } else rig.finishMove(inp);
    this.fx.update(dt, rig.head, this.canvas.height || 800); this.chips.update(dt); this.comic.update(dt); !this.paused && this.crystals.update(dt); !this.paused && this.chests.update(dt); !this.paused && this.arena.update(dt); this.props && this.props.update(dt); this.world && !this.paused && this.world.update(dt);
    this.hub && this.hub.update(dt); this.mirror && this.mirror.update(dt); this.dex.update(); this.hud && this.hud.update(dt); this.pause.update(dt); this.sfx.music(this.musicMood ? this.musicMood() : 'city');
    // comfort vignette grows with speed; red flash when hurt
    const comfort = this.mode === 'world' ? smoothstep(T.comfort.vignetteStart, T.comfort.vignetteFull, P.speed) * Settings.get('vignette') : 0;
    rig.setVignette(comfort, P.damageFlash);
    this.sfx.listen(rig.head, rig.headDir, rig.headUp); this.audioTick(dt);
  }
  audioTick(dt) {
    if (!this.sfx.ok) return; const P = this.player, v = P.speed;
    this.sfx.loop('wind', this.mode === 'world' ? clamp((v - 6) / 40, 0, 0.8) : 0, 0.7 + v / 60);
  }
  /** Snap or smooth turning with the right stick. The room rotates about the player's head so you never slide sideways. */
  turn(dt) {
    const R = this.input.right, rig = this.rig; if (this.hero && this.hero.usesRightStickTurn === false) return;
    if (Settings.get('turn') === 'snap') {
      if (!this._snapLatch && Math.abs(R.sx) > 0.7) { this._snapLatch = true; const a = -Math.sign(R.sx) * rad(Settings.get('snapDeg')); rig.rotateAround(rig.head.x, rig.head.z, a); this.player.onTurn(rig.head.x, rig.head.z, a); rig.pose(this.input); rig.resetTracking(); }
      else if (Math.abs(R.sx) < 0.4) this._snapLatch = false;
    } else if (Math.abs(R.sx) > 0.1) { const a = -R.sx * rad(110) * dt; rig.rotateAround(rig.head.x, rig.head.z, a); this.player.onTurn(rig.head.x, rig.head.z, a); rig.pose(this.input); rig.resetTracking(); }
  }

  reportError(m) { this.errors.push(String(m)); if (this.errors.length > 30) this.errors.shift(); }
  debugApi() {
    const g = this;
    return { game: g, ready: false,
      /** Deterministic fixed-step simulation for tests (no rendering). */
      step(n = 1, dt = 1 / 72) { g.manual = true; for (let i = 0; i < n; i++) { g.realDt = dt; g.time += dt; g.frames++; shared.uTime.value = g.time; g.update(dt, null); } return true; },
      /** The same, through the real frame clock: slow motion applies, as it does in the headset. */
      stepClock(n = 1, dt = 1 / 72) { g.manual = true; for (let i = 0; i < n; i++) g.update(g.clock(dt), null); return true; },
      /** Start an activity as if accepted at its giver (tests): go there first. */
      start(heroId = 'monkey', mission = 'patrol') { g.setHero(heroId); if (g.mode !== 'world') g.enterWorld(); const gv = g.activities && g.activities.givers.find((v) => v.m.id === mission); if (gv) g.player.teleport(gv.x, gv.y + 0.05, gv.z + 2.5, 0); g.startMission(mission); return true; },
      transform(id, instant = true) { return g.transform(id, { instant }); },
      spirits() { return g.spirits.list.map((s) => ({ id: s.id, pos: s.pos.toArray(), state: s.state, collected: s.collected })); },
      orbs() { return g.spirits.orbs.map((o) => ({ id: o.id, state: o.state, origin: o.origin, hand: o.hand, pos: o.pos.toArray().map((n) => +n.toFixed(3)), k: +o.kNow.toFixed(2) })); },
      socket(id) { const s = g.spirits.shrine.socket(id); return s && { top: s.top.toArray(), front: s.front.toArray() }; },
      collect(id) { const s = g.spirits.list.find((q) => q.id === id); if (!s) return false; g.player.teleportHead(s.pos.x, s.pos.y, s.pos.z + 1.2, 0); return true; },
      earn(id) { const h = g.rig.head; return !!g.spirits.earn(id, h.clone().add(new THREE.Vector3(0, 0.5, -3)), '(test)'); },
      /** Bars, pads and the gym (tests). */
      stats() { return { ...Save.data.stats }; },
      crystals(on = true) { g.crystals.testing = on; g.chests.testing = on; return on; },
      elites(on = true) { g.enemies.elitesInTests = on; return on; },
      save() { return { credits: Save.data.credits, codes: { ...(Save.data.codes || {}) }, mastery: Object.fromEntries(Object.keys(Save.data.heroes).map((id) => [id, Save.mastery(id)])) }; },
      props() { const p = g.props; return { bars: p.bars.map((b) => ({ set: b.set, idx: b.idx, a: b.a.toArray(), b: b.b.toArray() })), pads: p.pads.map((q) => ({ x: q.x, z: q.z, top: q.top, half: q.half, boost: q.boost, kind: q.kind })), gym: GYM }; },
      hooks() { const P = g.player; return P.hook.map((k) => k && { set: k.bar.set, idx: k.bar.idx, p: k.p.toArray().map((n) => +n.toFixed(3)), want: +k.want.toFixed(3) }); },
      training() { const t = g.missions.train; return t && { tasks: t.tasks.map((q) => ({ id: q.id, n: Math.floor(q.n), done: q.done })), done: t.done, cross: t.cross, objective: g.missions.objective }; },
      storm(on = true) { if (on) g.spirits.storm.start(); else g.spirits.storm.end(); return g.spirits.storm.on; },
      hub(heroId) { if (heroId) g.setHero(heroId); g.goHub(); return true; },
      modelsReady, // a promise: every 3D model's texture is decoded
      join(code) { return g.joinSquad(code).then(() => g.net ? { status: g.net.status, id: g.net.id } : null); },
      leave() { g.leaveSquad(); return true; },
      net() { const n = g.net; return n ? { status: n.status, id: n.id, host: n.isHost, peers: [...n.peers.values()].map((p) => ({ id: p.id, name: p.name, hero: p.heroId, level: p.level, pos: [p.head.x, p.head.y, p.head.z].map((v) => +v.toFixed(1)), pose: !!p.target })), error: n.error } : null; },
      /** Fire a hero's special (1..3), the ultimate (0) or nothing, bypassing cooldowns: used by the roster smoke test. */
      cast(slot) { const h = g.hero; if (!h) return false; if (slot === 0) { g.player.ult = 100; h.ultimate(); return true; } if (slot === 4) { if (!h.transform) return false; g.player.ult = 100; h.transform(); return true; } if (h.specials && h.specials[slot - 1]) { h.cast(h.specials[slot - 1], true); return true; } return false; },
      spawn(kind, dx = 0, dy = 0, dz = -15, level = 1) { const h = g.rig.head, p = new THREE.Vector3(h.x, h.y, h.z).add(new THREE.Vector3(dx, dy, dz)); return !!g.enemies.spawn(kind, p, level); },
      state() { const P = g.player, r = g.rig; return { mode: g.mode, hero: g.hero && g.hero.id, pos: [r.head.x, r.head.y, r.head.z].map((n) => +n.toFixed(2)), vel: [P.vel.x, P.vel.y, P.vel.z].map((n) => +n.toFixed(2)), speed: +P.speed.toFixed(2), grounded: P.grounded, planted: P.planted, touch: P.contacts.map((c) => (c.touch ? (c.glued ? 'glued' : 'touch') + c.surf : '-')), hp: P.hp, energy: P.energy, ult: P.ult, enemies: g.enemies.count, dist: P.stats.distance, ground: +g.collision.groundHeight(r.head.x, r.head.z, r.head.y).toFixed(2), launches: P.launches, lastLaunch: +P.lastLaunch.toFixed(2), hanging: P.hanging, bounces: P.bounces, rest: BODY.rest, standH: g.standH, menuOpen: !!g.menuOpen }; } };
  }
}
const _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
