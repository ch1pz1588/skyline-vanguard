// Enemies are demons: Gloomwing (kind 'drone': flies, telegraphed shots), Imp ('thug': patrols, sees/hears you, spits fire bursts),
// Brute ('brute': charges, slams, throws rocks), and since 0.27 Ramhorn ('ram': a heavy that charges and throws you back) and Hexer ('hexer': a
// caster that keeps away, blinks and sends a slow orb after you). The kind ids stay as they were, because saves, missions and the network use them.
// AI only runs where `mgr.auth` is true (solo play or the squad host). Everyone else just draws what the host sends.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, CITY_ONLY } from '../config/tuning.js';
import { Save } from '../core/save.js';
import { clamp, rand, damp } from '../core/util.js';
import { geometryFor, demonMaterial, wingGeometry } from './models.js';
import { blobShadows } from '../world/blob.js';

const _uw = new THREE.Vector3(), _uw2 = new THREE.Vector3();
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _push = { x: 0, y: 0, z: 0 };
const WHITE = new THREE.Color(0xffffff);
const STATUS_KEYS = ['slow', 'burn', 'poison', 'mark', 'weak', 'fear', 'lift', 'freeze', 'shock'];
export const KIND_ORDER = ['drone', 'thug', 'brute', 'titan', 'dummy', 'ram', 'hexer', 'warlord', 'matron', 'grub']; // (network ids: only ever append)
/** What players call each kind. */
export const KIND_NAMES = { drone: 'Gloomwing', thug: 'Imp', brute: 'Brute', ram: 'Ramhorn', hexer: 'Hexer', grub: 'Shuffler', warlord: 'Kragmaw', matron: 'Hex Matron', titan: 'Foundry Titan', dummy: 'Training Dummy', crystal: 'Chip Crystal' };
const LOD_NEAR = 4.5, LOD_FAR = 17, DIE_TIME = 0.26; // metres: the full mesh only within arm's reach, half the triangles out to LOD_FAR, a quarter beyond
const EYE_GEO = new THREE.SphereGeometry(0.15, 14, 10), PUPIL_MAT = new THREE.MeshBasicMaterial({ color: 0x120004, fog: false });
const BAR_BG = new THREE.SpriteMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthTest: false, fog: false });

export class Enemy {
  constructor(mgr, kind, id, level, pos, o = {}) {
    this.mgr = mgr; this.g = mgr.g; this.kind = kind; this.id = id; this.level = level; this.cfg = T.enemy[kind];
    const C = this.cfg; this.maxHp = this.hp = C.hp * (kind === 'titan' || C.boss ? T.enemy.bossHpMul : T.enemy.hpMul) * (1 + T.enemy.levelScale * (level - 1)); this.dmgMul = 1 + T.enemy.dmgScale * (level - 1);
    // (0.19: every enemy has more health: hpMul. 0.22: the note above sat in the middle of this line from 0.19 to 0.21 and cut off dmgMul, so every enemy hit did NaN damage)
    this.radius = C.radius; this.pos = pos.clone(); this.vel = new THREE.Vector3(); this.alive = true; this.stun = 0; this.t = Math.random() * 10; this.yaw = 0;
    this.ballistic = false; this.impactDmg = 0; this.hurtFlash = 0; this.heavy = false; this.invulnerable = false; this.aware = false; this.unaware = true; this.shownBar = 0;
    this.sph = [{ x: 0, y: 0, z: 0, r: this.radius, m: 1 }]; this.nSph = 1;
    this.mat = demonMaterial(); this.lod = 0;
    this.group = new THREE.Group(); this.body = new THREE.Mesh(geometryFor(kind, 0), this.mat); this.group.add(this.body); this.group.position.copy(pos);
    this.sn = { pos: pos.clone(), yaw: 0, hp: this.hp }; // last host snapshot (clients interpolate towards it)
    // status effects from hero powers (host-side): seconds left + strength
    this.st = { slow: 0, slowK: 0, burn: 0, burnDps: 0, poison: 0, poisonDps: 0, mark: 0, markK: 0, weak: 0, weakK: 0, fear: 0, lift: 0, freeze: 0, shock: 0, shockDmg: 0 }; this.dot = 0; this.dotT = 0; this.shockT = 0; this.fearFrom = new THREE.Vector3();
    this.barFill = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff4d5e, transparent: true, depthTest: false, fog: false })); this.bar = new THREE.Sprite(BAR_BG);
    this.barGroup = new THREE.Group(); for (const s of [this.bar, this.barFill]) { s.renderOrder = 26; s.visible = false; this.barGroup.add(s); } this.barFill.center.set(0, 0.5); mgr.group.add(this.barGroup);
    this.barY = this.radius + 0.55; this.barW = Math.max(0.9, this.radius * 1.6);
    this.build && this.build();
    if (o.elite && ELITE_KINDS.has(kind)) this.makeElite();
    if (RISE_KINDS.has(kind) && !o.noRise) this.summon();
    this.updateSpheres();
  }
  /** Demons arrive through a summoning circle: a dark violet ring on the ground, a whoosh, and the demon rising out of it (about half a
   *  second, during which it does not attack). */
  summon() {
    const g = this.g, fy = this.kind === 'drone' ? this.pos.y - 0.6 : this.pos.y - (this.feetOff || 0.9); this.riseT = RISE;
    g.fx.ring(_v.set(this.pos.x, fy + 0.06, this.pos.z), Y_UP, this.elite ? 0xffc43a : 0x8a3aff, this.radius * 2.6, 0.7); g.fx.ring(_v, Y_UP, 0x2a0a3a, this.radius * 1.6, 0.9);
    for (let i = 0; i < 5; i++) g.fx.puff(this.pos.x + (Math.random() - 0.5) * this.radius, fy + 0.2, this.pos.z + (Math.random() - 0.5) * this.radius, 0, 1.2, 0, 0x2a1238, this.radius * 0.9, 0.9, 2.2, 0.6);
    if (this.pos.distanceTo(g.rig.head) < 45) g.sfx.play('summon', this.pos, 0.55, this.kind === 'brute' ? 0.7 : 1);
  }
  /** A rare Elite demon: bigger, tougher (2.5x health), hits harder, wears a golden crown of fire and pays three times the chips. */
  makeElite() {
    this.elite = true; this.maxHp *= ELITE.hp; this.hp = this.maxHp; this.dmgMul *= ELITE.dmg; this.group.scale.setScalar(ELITE.scale); this.radius *= ELITE.scale; if (this.feetOff) this.feetOff *= ELITE.scale; for (const s of this.sph) s.r *= ELITE.scale; this.barY *= ELITE.scale; this.barW *= 1.2;
    this.crown = new THREE.Mesh(CROWN_GEO, CROWN_MAT); this.crown.position.y = this.kind === 'drone' ? 0.55 : this.kind === 'brute' ? 1.95 : this.kind === 'hexer' ? 2.0 : this.kind === 'ram' ? 1.2 : 0.95; this.group.add(this.crown); this.barFill.material.color.setHex(0xffc43a);
  }
  updateSpheres() { const s = this.sph[0]; s.x = this.pos.x; s.y = this.pos.y; s.z = this.pos.z; }
  get height() { return this.radius; }

  /** Damage from the player or an ally. Clients forward it to the host. Returns the damage actually dealt (for numbers/ult charge). */
  hurt(dmg, src, mult = 1, o = {}) {
    if (!this.alive || dmg <= 0) return 0; const g = this.g;
    if (this.invulnerable) { g.fx.number(_v.copy(this.pos).setY(this.pos.y + this.radius + 0.4), 'SHIELDED', 0x8ad8ff, 0.3); g.fx.burst(src || this.pos, 0x8ad8ff, 5, 3, 0.05, 0.3); return 0; }
    const total = dmg * mult * (this.st.mark > 0 ? 1 + this.st.markK : 1); const crit = mult > 1, col = crit ? 0xffd24a : o.dot ? 0xffa060 : 0xffffff;
    g.fx.number(_v.copy(this.pos).setY(this.pos.y + this.radius + 0.5), String(Math.round(total)) + (crit ? '!' : ''), col, crit ? 0.46 : o.dot ? 0.26 : 0.33);
    if (!o.dot && (this.splashT || 0) < g.time) { this.splashT = g.time + 0.06; g.fx.hitSplash(src && src.distanceTo(this.pos) < this.radius + 1.5 ? src : _w.copy(this.pos).setY(this.pos.y + 0.2), crit); }
    if (!o.dot && g.comic) g.comic.hit(this, total, crit, src);
    this.hurtFlash = 1;
    if (!this.mgr.auth) { this.mgr.net && this.mgr.net.sendHit(this.id, total, o.knock); return total; }
    this.hp -= total; this.shownBar = 4; this.onHurt(total, src, o);
    if (o.knock && !this.heavy) { this.vel.add(o.knock); }
    if (this.hp <= 0) this.die(o);
    return total;
  }
  /** Host-side application of a hit message from a squad mate. */
  remoteHit(total, knock, fromId) { if (!this.alive || !this.mgr.auth || this.invulnerable) return; this.hp -= total; this.hurtFlash = 1; this.shownBar = 4; this.onHurt(total, null, {}); if (knock && !this.heavy) this.vel.set(knock[0], knock[1], knock[2]); if (this.hp <= 0) this.die({ fromId }); }
  onHurt() { this.aware = true; this.unaware = false; }
  stunFor(t) { if (!this.mgr.auth) { this.mgr.net && this.mgr.net.sendStun(this.id, t); return; } this.stun = Math.max(this.stun, t); }
  /**
   * Status effects: slow (power = 0..0.9 speed loss), burn / poison (power = damage per second), mark (power = extra damage taken),
   * weak (power = less damage dealt), fear (runs from `from`), lift (floats up, helpless), freeze (frozen solid), shock (jolts: power = damage per jolt).
   */
  applyStatus(k, dur, power = 0, from = null) {
    if (!this.alive || this.invulnerable) return; if (!this.mgr.auth) { this.mgr.net && this.mgr.net.sendStatus(this.id, k, dur, power); return; }
    const S = this.st; if (!(k in S)) return; S[k] = Math.max(S[k], dur);
    if (k === 'slow') S.slowK = Math.max(S.slowK, Math.min(0.9, power)); else if (k === 'burn') S.burnDps = Math.max(S.burnDps, power); else if (k === 'poison') S.poisonDps = Math.max(S.poisonDps, power);
    else if (k === 'mark') S.markK = Math.max(S.markK, power); else if (k === 'weak') S.weakK = Math.max(S.weakK, Math.min(0.8, power)); else if (k === 'shock') S.shockDmg = Math.max(S.shockDmg, power);
    else if (k === 'fear') this.fearFrom.copy(from || this.g.rig.head); else if (k === 'freeze' || k === 'lift') this.stun = Math.max(this.stun, dur);
    if (this.heavy && (k === 'lift' || k === 'freeze')) { S[k] = Math.min(S[k], dur * 0.35); this.stun = Math.min(this.stun, dur * 0.35); } // brutes and bosses shrug it off faster
  }
  /** Ticks statuses (host). Returns the time scale the AI should run at (slows). */
  tickStatus(dt) {
    const S = this.st, g = this.g; let any = false;
    for (const k of STATUS_KEYS) if (S[k] > 0) { S[k] -= dt; any = true; if (S[k] <= 0) { S[k] = 0; if (k === 'slow') S.slowK = 0; else if (k === 'burn') S.burnDps = 0; else if (k === 'poison') S.poisonDps = 0; else if (k === 'mark') S.markK = 0; else if (k === 'weak') S.weakK = 0; else if (k === 'shock') S.shockDmg = 0; else if (k === 'lift') this._liftBase = undefined; } }
    if (!any) return 1;
    const dps = (S.burn > 0 ? S.burnDps : 0) + (S.poison > 0 ? S.poisonDps : 0);
    if (dps > 0) { this.dot += dps * dt; this.dotT -= dt; if (this.dotT <= 0) { this.dotT = 0.5; const d = this.dot; this.dot = 0; this.hurt(d, null, 1, { fromPlayer: true, dot: true }); if (!this.alive) return 1; } }
    if (S.shock > 0) { this.shockT -= dt; if (this.shockT <= 0) { this.shockT = 0.7; this.stun = Math.max(this.stun, 0.22); if (S.shockDmg) this.hurt(S.shockDmg, null, 1, { fromPlayer: true, dot: true }); g.fx.burst(this.pos, 0xfff27a, 5, 4, 0.05, 0.25); if (!this.alive) return 1; } }
    if (S.lift > 0) { this.vel.y = Math.max(this.vel.y, this.pos.y < this.liftTop() ? 3.2 : 0); this.vel.x *= 0.9; this.vel.z *= 0.9; this.pos.addScaledVector(this.vel, dt); this.stun = Math.max(this.stun, 0.1); }
    if (S.fear > 0) { _v.copy(this.pos).sub(this.fearFrom); _v.y = 0; const l = _v.length() || 1; this.vel.x += (_v.x / l) * 9 * dt; this.vel.z += (_v.z / l) * 9 * dt; this.stun = Math.max(this.stun, 0.1); }
    if (S.freeze > 0) this.stun = Math.max(this.stun, 0.1);
    return S.slow > 0 ? 1 - S.slowK : 1;
  }
  liftTop() { return (this._liftBase ?? (this._liftBase = this.pos.y)) + 3; }
  statusTint() {
    const S = this.st, e = this.mat.emissive; if (S.freeze > 0) { e.r = Math.max(e.r, 0.15); e.g = Math.max(e.g, 0.4); e.b = Math.max(e.b, 0.75); return; }
    if (S.burn > 0) { const f = 0.35 + Math.sin(this.t * 25) * 0.15; e.r = Math.max(e.r, f); e.g = Math.max(e.g, f * 0.4); }
    if (S.poison > 0) { e.g = Math.max(e.g, 0.4); e.r = Math.max(e.r, 0.1); }
    if (S.shock > 0 && Math.sin(this.t * 40) > 0.6) { e.r = Math.max(e.r, 0.6); e.g = Math.max(e.g, 0.6); }
    if (S.mark > 0) e.r = Math.max(e.r, 0.25 + Math.sin(this.t * 8) * 0.2);
    if (S.slow > 0) { e.b = Math.max(e.b, 0.3); }
    if (S.lift > 0) { e.r = Math.max(e.r, 0.3); e.b = Math.max(e.b, 0.5); }
  }
  /** Launch the enemy through the air; it takes `dmg` and damages others it hits on landing (Tether's throw). */
  throwAt(v, dmg) { if (!this.mgr.auth) { this.mgr.net && this.mgr.net.sendThrow(this.id, v, dmg); return; } this.vel.copy(v); this.ballistic = true; this.impactDmg = dmg; this.stun = Math.max(this.stun, 0.5); this.thrownT = 0; }
  die(o = {}) {
    if (!this.alive) return; this.alive = false; const g = this.g;
    const big = this.kind === 'brute' ? 2.2 : this.kind === 'ram' ? 1.9 : this.kind === 'titan' ? 7 : this.isBoss ? 4.5 : 1; g.fx.demonPop(this.pos, big, this.kind === 'drone' ? 0xff3a6a : this.kind === 'thug' ? 0xb060ff : this.kind === 'hexer' ? 0x3affc8 : this.kind === 'ram' ? 0xc8d0e8 : 0xff6a2a);
    g.sfx.play('pop', this.pos, this.kind === 'drone' ? 0.7 : 0.9, this.kind === 'brute' ? 0.7 : this.kind === 'drone' ? 1.2 : 1);
    this.bar.visible = this.barFill.visible = false; this.dieT = 0; if (g.comic && this.pos.distanceTo(g.rig.head) < 30) g.comic.ko(this);
    if (!o.remote) this.mgr.onKill && this.mgr.onKill(this, o); // remote = the host told us it died: rewards come with its kill message
  }
  dispose() { this.group.parent && this.group.parent.remove(this.group); this.barGroup.parent && this.barGroup.parent.remove(this.barGroup); this.mat.dispose(); this.barFill.material.dispose(); }

  // ---- shared helpers ----
  /** Ground under a walker's feet. If its feet have sunk below the surface (a slope, a shove, a low spawn) it finds the surface above
   *  them instead, so it climbs back out rather than dropping out of the world. -1e9 when there is no ground at all. */
  groundUnder(step) { const col = this.g.collision, feet = this.pos.y - this.feetOff; let gy = col.groundHeight(this.pos.x, this.pos.z, feet + step, 0); if (gy < -1e8) gy = col.groundHeight(this.pos.x, this.pos.z, feet + 3, 0); return gy; }
  /** 0.24: is the straight step from here to (x, z) clear of walls at body height (with the body's own width ahead of it)? */
  wallFree(x, z) { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d < 1e-6) return true; const r = this.radius * 0.85, y = this.pos.y + 0.15; return this.g.collision.clear(this.pos.x, y, this.pos.z, x + dx / d * r, y, z + dz / d * r); }
  /**
   * 0.24: one step on foot at this.vel. Buildings are as solid for walkers as they are for you. A blocked step slides along the wall, and the
   * walker then keeps going along that wall (the side it was leaning to, the same side each time) for a moment, which takes it round the
   * corner of the building: it follows the wall until the way it wants to go is open again. If the wall-following way is shut as well
   * (an inside corner) it turns round and follows the wall the other way. A single refused step starts nothing, so a shove still moves it.
   */
  walkStep(dt) { this.walkStep0(dt); this.unwall(); }
  /** 0.28.1: the step test above looks only straight ahead, so a wide body sliding along a wall at an angle could end up half inside it (a brute's
   *  middle was found 5 cm from building walls). After each step the body is pushed back out sideways, to 60% of its radius (the outer part of a body
   *  may brush a wall; a brute still fits between a lamp post and a shop front): never up or down, so a walker on a kerb stays on it. */
  /** How far the body would have to be pushed sideways to stand at (x, z) without overlapping anything. */
  overlap(x, z) { const p = _uw.set(x, this.pos.y + 0.15, z); if (!this.g.collision.pushSphere(p, this.radius * 0.6)) return 0; return Math.hypot(p.x - x, p.z - z); }
  unwall() { const p = _uw.copy(this.pos); p.y += 0.15; if (this.g.collision.pushSphere(p, this.radius * 0.6)) { this.pos.x = p.x; this.pos.z = p.z; this.unwalled = (this.unwalled || 0) + 1; } }
  walkStep0(dt) {
    const v = this.vel, sp = Math.hypot(v.x, v.z); if (sp < 1e-4) return;
    const px = this.pos.x, pz = this.pos.z, nx = px + v.x * dt, nz = pz + v.z * dt, here = this.overlap(px, pz), ok = (x, z) => this.stepTo(x, z) >= 0 && this.wallFree(x, z) && this.overlap(x, z) <= here + 0.01; // (0.28.1: and the whole body fits there, not just the line ahead of its middle: a step may get it out of something, never more than a centimetre further in)
    if (ok(nx, nz)) { this.pos.x = nx; this.pos.z = nz; this.stuckT = 0; this.detT = 0; return; } // the way it wants to go (or is knocked) is open: any detour is over
    // 0.28.1: not open, but the body can slide: find which way the thing it runs into pushes it back, and step along that surface instead (along a wall,
    // round a corner), as long as that still gets it on its way. (Not while it is already following a wall round a building: the detour carries it.)
    if (!(this.detT > 0) && this.stepTo(nx, nz) >= 0) { const q = _uw2.set(nx, this.pos.y + 0.15, nz); if (this.g.collision.pushSphere(q, this.radius * 0.6)) {
      let ex = q.x - nx, ez = q.z - nz; const el = Math.hypot(ex, ez);
      if (el > 1e-6) { ex /= el; ez /= el; const vn = v.x * ex + v.z * ez; let tx = v.x - vn * ex, tz = v.z - vn * ez; const tl = Math.hypot(tx, tz);
        if (vn < 0 && tl > 0.05 * sp) { const L = sp * dt; tx = tx / tl * L; tz = tz / tl * L; const sx = px + tx, sz = pz + tz;
          if (tx * v.x + tz * v.z > 0 && this.stepTo(sx, sz) >= 0 && this.overlap(sx, sz) <= here + 0.01 && this.g.collision.clear(px, q.y, pz, sx, q.y, sz)) { this.pos.x = sx; this.pos.z = sz; this.stuckT = 0; this.slid = (this.slid || 0) + 1; return; } } } } }
    this.blockedN = (this.blockedN || 0) + 1; this.stuckT = (this.stuckT || 0) + dt; if (!this.detSide) this.detSide = Math.random() < 0.5 ? -1 : 1;
    if (this.detT > 0) { // following the wall round the building
      const s = Math.max(sp, this.cfg.speed * 0.7), dx = px + this.detX * s * dt, dz = pz + this.detZ * s * dt;
      if (ok(dx, dz)) { this.pos.x = dx; this.pos.z = dz; return; }
      // 0.28.1: something small in the way along the wall (a lamp post a metre off a shop front): squeeze in toward the wall and past it before giving up on this way
      const wx = this.detX ? 0 : Math.sign(v.x), wz = this.detZ ? 0 : Math.sign(v.z), q = s * dt * 0.7;
      if ((wx || wz) && ok(dx + wx * q, dz + wz * q)) { this.pos.x = dx + wx * q; this.pos.z = dz + wz * q; this.squeezed = (this.squeezed || 0) + 1; return; }
      if ((wx || wz) && ok(px + wx * q, pz + wz * q)) { this.pos.x = px + wx * q; this.pos.z = pz + wz * q; this.squeezed = (this.squeezed || 0) + 1; return; }
      this.detSide = -this.detSide; this.detX = -this.detX; this.detZ = -this.detZ; return; // that way is shut too (an inside corner): back the other way
    }
    const okX = Math.abs(v.x) > 0.05 && ok(nx, pz), okZ = Math.abs(v.z) > 0.05 && ok(px, nz);
    if (okX && (!okZ || Math.abs(v.x) >= Math.abs(v.z))) this.pos.x = nx; else if (okZ) this.pos.z = nz;
    if (this.stuckT < 0.15) return; // (one refused step is not a wall to walk round: a shove into a kerb, say)
    const bx = !ok(px + Math.sign(v.x || 1) * 0.3, pz), bz = !ok(px, pz + Math.sign(v.z || 1) * 0.3);
    if (bx && !bz) { this.detX = 0; this.detZ = Math.abs(v.z) > sp * 0.35 ? Math.sign(v.z) : this.detSide; }
    else if (bz && !bx) { this.detZ = 0; this.detX = Math.abs(v.x) > sp * 0.35 ? Math.sign(v.x) : this.detSide; }
    else if (Math.abs(v.x) >= Math.abs(v.z)) { this.detX = -Math.sign(v.x || 1); this.detZ = 0; } else { this.detZ = -Math.sign(v.z || 1); this.detX = 0; }
    this.detT = 1;
  }
  lineOfSight(tp) { return this.g.collision.clear(this.pos.x, this.pos.y + 0.3, this.pos.z, tp.x, tp.y, tp.z); }
  faceYaw(dx, dz, k, dt) { const want = Math.atan2(-dx, -dz); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (1 - Math.exp(-k * dt)); }
  /** Move a point-mass through the world with wall sliding. Returns collision mask. */
  slide(dt, r = this.radius) {
    this.pos.addScaledVector(this.vel, dt); const m = this.g.collision.pushSphere(this.pos, r, _push);
    if (m) { const l = Math.hypot(_push.x, _push.y, _push.z); if (l > 1e-4) { const vn = (this.vel.x * _push.x + this.vel.y * _push.y + this.vel.z * _push.z) / l; if (vn < 0) this.vel.addScaledVector(_push, -vn / l); } }
    return m;
  }
  shoot(kind, from, dir, speed, dmg, o = {}) { if (this.st.weak > 0) dmg *= 1 - this.st.weakK; this.mgr.enemyShot({ kind, pos: from, vel: _w.copy(dir).multiplyScalar(speed), dmg, life: o.life || 4, hex: o.hex || 0xff4a5a, aoe: o.aoe || 0, home: o.home || null, homeTurn: o.homeTurn || 0 }); }
  aimAt(tg, from, speed, lead = 0.6) { // direction to a (predicted) target
    const d = from.distanceTo(tg.pos); const t = d / speed * lead; _v.copy(tg.pos).addScaledVector(tg.vel, t); _v.y -= 0.15; return _v.sub(from).normalize();
  }

  update(dt) {
    if (!this.alive) return; this.t += dt; this.hurtFlash = Math.max(0, this.hurtFlash - dt * 7);
    this.mat.emissive.setScalar(this.hurtFlash * 0.7);
    if (this.elite) { const p = 0.5 + Math.sin(this.t * 4) * 0.5; this.mat.emissive.r += 0.08 + 0.1 * p; this.mat.emissive.g += 0.05 + 0.06 * p; this.crown.rotation.y += dt * 1.6; if (Math.random() < dt * 8) this.g.fx.sparkAt(this.crown.getWorldPosition(_w).x + (Math.random() - 0.5) * 0.3, _w.y, _w.z + (Math.random() - 0.5) * 0.3, 0, 1.2, 0, 0xffc43a, 0.05, 0.5, -1, 1); }
    if (this.riseT > 0) { // rising out of the summoning circle
      this.riseT -= dt; this.body.scale.setScalar(1); this.body.position.y = 0; this.updateSpheres(); this.sync(dt); // (its own idle motion first, then the rise on top)
      if (this.riseT > 0) { const k = 1 - this.riseT / RISE, e = 1 - (1 - k) * (1 - k); this.body.position.y -= (1 - e) * (this.kind === 'drone' ? 0.6 : 1.4); this.body.scale.multiplyScalar(0.3 + 0.7 * e); }
      return;
    }
    if (this.mgr.auth) {
      const k = this.tickStatus(dt); if (!this.alive) return; this.statusTint();
      if (this.stun > 0) this.stun -= dt;
      if (this.ballistic) this.flyStep(dt); else if (this.stun <= 0) this.ai(dt * k); else this.stunned(dt);
    } else this.interp(dt);
    this.updateSpheres(); this.sync(dt);
  }
  stunned(dt) { this.vel.multiplyScalar(Math.max(0, 1 - 4 * dt)); this.slide(dt); }
  flyStep(dt) {
    this.thrownT += dt; this.vel.y -= 15 * dt; this.pos.addScaledVector(this.vel, dt);
    const sp = this.vel.length(); const m = this.g.collision.pushSphere(this.pos, this.radius, _push);
    if (m || this.thrownT > 6) {
      this.ballistic = false; this.stun = Math.max(this.stun, this.kind === 'drone' ? 0.8 : 1.6);
      if (sp > 6 && this.impactDmg > 0) { this.g.fx.burst(this.pos, 0xffe0a0, 12, 5); this.g.sfx.play('hit', this.pos, 0.9); this.hurt(this.impactDmg, null, 1, {}); this.mgr.inRadius(this.pos, 3.2, (e) => { if (e !== this) e.hurt(this.impactDmg * 0.6, this.pos, 1, { knock: _w.set(this.vel.x, 2, this.vel.z).multiplyScalar(0.3), fromPlayer: true }); }); }
      this.vel.set(0, 0, 0);
    }
  }
  interp(dt) { this.pos.lerp(this.sn.pos, 1 - Math.exp(-14 * dt)); let d = this.sn.yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (1 - Math.exp(-12 * dt)); this.hp = this.sn.hp; }
  sync(dt) {
    this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    const dist = this.pos.distanceTo(this.g.rig.head), want = dist < LOD_NEAR ? 0 : dist < LOD_FAR ? 2 : 1; let lod = this.lod;
    if (want !== lod) { const edge = want === 0 || lod === 0 ? LOD_NEAR : LOD_FAR; if (Math.abs(dist - edge) > (edge === LOD_NEAR ? 0.8 : 2)) lod = want; } // (a little hysteresis, so it never flickers)
    if (lod !== this.lod && this.kind !== 'dummy' && !this.rival && !this.noLod) { this.lod = lod; this.body.geometry = geometryFor(this.kind, lod); }
    const show = this.hp < this.maxHp && this.alive; this.shownBar = Math.max(0, this.shownBar - dt);
    const vis = show && this.shownBar > 0 && dist < 70;
    this.bar.visible = this.barFill.visible = vis;
    if (vis) {
      const f = clamp(this.hp / this.maxHp, 0, 1), w = this.barW, R = this.g.rig.headRight; const bx = this.pos.x, by = this.pos.y + this.barY, bz = this.pos.z;
      this.bar.position.set(bx, by, bz); this.bar.scale.set(w + 0.05, 0.12, 1);
      this.barFill.position.set(bx - R.x * w / 2, by - R.y * w / 2, bz - R.z * w / 2); this.barFill.scale.set(Math.max(0.001, w * f), 0.075, 1);
    }
  }
}

// ------------------------------------------------------------------------------------------------ Drone
export class Drone extends Enemy {
  build() {
    this.eye = new THREE.Mesh(EYE_GEO, new THREE.MeshBasicMaterial({ color: 0xff3040, fog: false })); this.eye.position.set(0, -0.08, -0.33); this.group.add(this.eye);
    const pupil = new THREE.Mesh(EYE_GEO, PUPIL_MAT); pupil.position.set(0, 0, -0.128); pupil.scale.set(0.2, 0.72, 0.16); this.eye.add(pupil); // a slit pupil
    this.wmat = demonMaterial(); this.wmat.side = THREE.DoubleSide; this.wmat.emissive = this.mat.emissive; // (shares the body's hurt flash and status tints)
    this.wings = [1, -1].map((side) => { const w = new THREE.Mesh(wingGeometry(), this.wmat); w.position.set(side * 0.27, 0.08, 0.06); w.scale.x = side; this.group.add(w); return w; });
    this.flap = Math.random() * 6;
    this.orbit = this.pos.clone(); this.retarget = 0; this.fireT = rand(0.8, 2.2); this.tele = 0; this.hum = Math.random();
  }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg, col = this.g.collision;
    if (tg) {
      this.retarget -= dt; const tooClose = this.pos.distanceTo(tg.pos) < 6;
      if (this.retarget <= 0 || tooClose) {
        this.retarget = rand(2, 4.5); const a = Math.random() * 6.283, d = rand(11, 21); this.orbit.set(tg.pos.x + Math.cos(a) * d, tg.pos.y + rand(0.8, 3.6), tg.pos.z + Math.sin(a) * d);
        let tries = 0; while (col.inside(this.orbit.x, this.orbit.y, this.orbit.z, 1.5) && tries++ < 10) { const a2 = Math.random() * 6.283, d2 = rand(5, 16); this.orbit.set(tg.pos.x + Math.cos(a2) * d2, tg.pos.y + rand(0.8, 3.6), tg.pos.z + Math.sin(a2) * d2); } if (col.inside(this.orbit.x, this.orbit.y, this.orbit.z, 1.5)) this.orbit.y += 12;
      }
    }
    _v.copy(this.orbit).sub(this.pos); const dist = _v.length(); const sp = Math.min(C.speed, dist * 1.4);
    if (dist > 0.1) _v.multiplyScalar(sp / dist); else _v.set(0, 0, 0); _v.y += Math.sin(this.t * 2.1) * 0.4;
    this.vel.lerp(_v, 1 - Math.exp(-2.6 * dt)); this.slide(dt, this.radius);
    if (tg) this.faceYaw(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z, 8, dt);
    // shoot: telegraph (eye brightens for 0.55 s) so the player can see it coming and dodge
    this.fireT -= dt;
    const MV = T.enemy.moves;
    if (this.dive > 0) { // 0.27.4, the dive: straight at where you were when it began; get out of its line
      this.dive -= dt; this.vel.copy(this.diveDir).multiplyScalar(MV.diveSpeed); this.slide(dt, this.radius); let hit = false; for (const q of this.mgr.targets) if (!q.dead && q.pos.distanceTo(this.pos) < 1.8) hit = true;
      if (hit) { this.mgr.shockwave(this.pos.x, this.pos.y - 0.8, this.pos.z, 2.4, MV.diveDmg * this.dmgMul, 1.3); this.dives = (this.dives || 0) + 1; this.dive = 0; }
      if (this.dive <= 0) { this.retarget = 0; this.fireT = C.fire * rand(0.9, 1.4); this.vel.multiplyScalar(0.3); this.eye.material.color.setHex(0xff3040); this.eye.scale.setScalar(1); } return; }
    if (tg && !tg.hidden && this.tele <= 0 && this.fireT <= 0 && this.pos.distanceTo(tg.pos) < 65 && this.lineOfSight(tg.pos)) { const dd = this.pos.distanceTo(tg.pos); this.mode = dd > MV.fanRange ? 'fan' : dd < MV.diveRange && this.lastMode !== 'dive' ? 'dive' : 'bolt'; this.lastMode = this.mode; this.tele = this.mode === 'dive' ? MV.diveWarn : 0.55; this.tele0 = this.tele; this.g.sfx.play('warn', this.pos, 0.2); this.g.sfx.play('shriek', this.pos, 0.4, 0.9 + Math.random() * 0.3); }
    if (this.tele > 0) {
      this.tele -= dt; const k = 1 - this.tele / (this.tele0 || 0.55); this.eye.material.color.setRGB(1, 0.2 + k * 0.7, this.mode === 'dive' ? 0.2 + k * 0.8 : 0.2 + k * 0.5); this.eye.scale.setScalar(1 + k * (this.mode === 'dive' ? 1.3 : 0.8));
      if (this.tele <= 0 && tg && this.mode === 'dive') { this.dive = MV.diveTime; this.diveDir = (this.diveDir || new THREE.Vector3()).copy(tg.pos).sub(this.pos).normalize(); this.g.sfx.play('whoosh', this.pos, 0.7, 1.4); }
      else if (this.tele <= 0 && tg && this.mode === 'fan') { for (const a of [-0.16, 0, 0.16]) { const dir = this.aimAt(tg, this.pos, C.boltSpeed, 0.7).clone().applyAxisAngle(Y_UP, a); this.shoot('ebolt', this.pos, dir, C.boltSpeed, C.damage * 0.8 * this.dmgMul); } this.fans = (this.fans || 0) + 1; this.g.sfx.play('shot', this.pos, 0.6, 0.8); this.fireT = C.fire * rand(1, 1.5); this.eye.material.color.setHex(0xff3040); this.eye.scale.setScalar(1); }
      else if (this.tele <= 0 && tg) { const dir = this.aimAt(tg, this.pos, C.boltSpeed, 0.7).clone(); this.shoot('ebolt', this.pos, dir, C.boltSpeed, C.damage * this.dmgMul); this.g.sfx.play('shot', this.pos, 0.5); this.fireT = C.fire * rand(0.8, 1.4); this.eye.material.color.setHex(0xff3040); this.eye.scale.setScalar(1); }
    }
  }
  stunned(dt) { this.vel.y -= 6 * dt; this.vel.multiplyScalar(Math.max(0, 1 - 2 * dt)); this.slide(dt); this.group.rotation.z = Math.sin(this.t * 20) * 0.2; }
  sync(dt) {
    super.sync(dt); this.group.rotation.z = this.stun > 0 ? Math.sin(this.t * 24) * 0.25 : damp(this.group.rotation.z, 0, 6, dt);
    { this.flap += dt * (this.stun > 0 ? 6 : 11 + Math.min(6, this.vel.length() * 0.6)); const f = Math.sin(this.flap), a = 0.2 + f * 0.62; this.wings[0].rotation.z = a; this.wings[1].rotation.z = -a; this.body.position.y = -f * 0.03; }
  }
  dispose() { super.dispose(); this.wmat.dispose(); this.eye.material.dispose(); }
}

// ------------------------------------------------------------------------------------------------ Thug
export class Thug extends Enemy {
  build() {
    this.home = this.pos.clone(); this.state = 'idle'; this.wander = new THREE.Vector3(); this.wanderT = 0; this.fireT = rand(0.5, 1.5); this.burst = 0; this.burstT = 0; this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = rand(1, 2.5); this.lost = 0;
    this.sph[0].r = 0.62; this.radius = 0.62; this.barY = 1.2; this.feetOff = 0.9;
  }
  /** Ground level under (x,z) reachable from the current feet height, or -1 if that step is a cliff. */
  stepTo(x, z) { const feet = this.pos.y - this.feetOff; const gy = this.g.collision.groundHeight(x, z, feet + 0.5, 0); return feet - gy > 0.9 ? -1 : gy; }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg; const col = this.g.collision;
    // perception
    let sees = false;
    if (tg && !tg.hidden) { const d = this.pos.distanceTo(tg.pos); if ((d < T.enemy.hearRange && !tg.sneaking) || (d < T.enemy.sightRange && this.lineOfSight(tg.pos))) sees = true; }
    if (sees) { if (this.state !== 'alert') { this.g.sfx.play('imp', this.pos, 0.55, 0.9 + Math.random() * 0.25); this.g.sfx.play('alarm', this.pos, 0.12); } this.state = 'alert'; this.aware = true; this.unaware = false; this.lost = 0; }
    else if (this.state === 'alert') { this.lost += dt; if (this.lost > 5) { this.state = 'idle'; this.unaware = true; } }
    let wantX = 0, wantZ = 0;
    if (this.state === 'idle') {
      this.wanderT -= dt; if (this.wanderT <= 0) { this.wanderT = rand(2, 5); const a = Math.random() * 6.283, r = rand(0, 7); this.wander.set(this.home.x + Math.cos(a) * r, 0, this.home.z + Math.sin(a) * r); }
      _v.set(this.wander.x - this.pos.x, 0, this.wander.z - this.pos.z); const d = _v.length(); if (d > 0.6) { _v.multiplyScalar(1 / d); wantX = _v.x * C.speed * 0.45; wantZ = _v.z * C.speed * 0.45; this.faceYaw(_v.x, _v.z, 6, dt); }
    } else if (tg) {
      _v.set(tg.pos.x - this.pos.x, 0, tg.pos.z - this.pos.z); const d = _v.length() || 1; _v.multiplyScalar(1 / d); this.faceYaw(_v.x, _v.z, 9, dt);
      this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(1, 2.8); this.strafe = -this.strafe; }
      let fwd = 0; if (d > 24) fwd = 1; else if (d < 9) fwd = -1;
      wantX = (_v.x * fwd + -_v.z * this.strafe * 0.7) * C.speed; wantZ = (_v.z * fwd + _v.x * this.strafe * 0.7) * C.speed;
      // 0.27.4: a clawing swipe when you are right on top of it (it stops backing off to do it), and a lobbed fire bomb when you are far off or behind cover
      const MV = T.enemy.moves; this.swipeCd = (this.swipeCd || 0) - dt; this.lobCd = (this.lobCd ?? rand(2, 5)) - dt;
      if (this.swipe > 0) { this.swipe -= dt; wantX = wantZ = 0; if (this.swipe <= 0) { this.swipes = (this.swipes || 0) + 1; this.mgr.shockwave(this.pos.x + _v.x * 1.2, this.pos.y - this.feetOff, this.pos.z + _v.z * 1.2, 2.6, MV.swipeDmg * this.dmgMul, 0.9); this.g.sfx.play('whoosh', this.pos, 0.5, 1.5); } }
      else if (d < MV.swipeRange && this.swipeCd <= 0 && this.burst <= 0 && Math.abs(tg.pos.y - this.pos.y) < 2.4) { this.swipe = MV.swipeWarn; this.swipeCd = MV.swipeCd; this.g.sfx.play('imp', this.pos, 0.5, 1.3); }
      else if (this.lobCd <= 0 && this.burst <= 0 && !tg.hidden && d < 48 && (d > MV.lobRange || !this.lineOfSight(tg.pos))) { this.lobCd = MV.lobCd * rand(0.8, 1.3); this.lobs = (this.lobs || 0) + 1; this.fireT = Math.max(this.fireT, 1.2);
        const lead = d / 16; this.mgr.blastLater(tg.pos.x + tg.vel.x * lead * 0.5, tg.pos.y - 1.2 < this.pos.y - this.feetOff + 6 ? this.g.collision.groundHeight(tg.pos.x, tg.pos.z, tg.pos.y + 0.5, 0) : tg.pos.y - 1.2, tg.pos.z + tg.vel.z * lead * 0.5, MV.lobR, MV.lobDmg * this.dmgMul, Math.max(1, lead), 1, 0xff8a2a); this.g.sfx.play('shot', this.pos, 0.5, 0.5); this.g.fx.burst(_w.set(this.pos.x, this.pos.y + 0.6, this.pos.z), 0xff8a2a, 8, 5, 0.06, 0.4); }
      // burst fire
      this.fireT -= dt;
      if (this.burst <= 0 && this.fireT <= 0 && !tg.hidden && d < 60 && this.lineOfSight(tg.pos)) { this.burst = 3; this.burstT = 0; this.fireT = C.fire * rand(0.9, 1.5); }
      if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.17; this.burst--; const o = _w.set(this.pos.x, this.pos.y + 0.35, this.pos.z); const dir = this.aimAt(tg, o, C.boltSpeed, 0.8).clone(); dir.x += rand(-0.03, 0.03); dir.y += rand(-0.03, 0.03); dir.z += rand(-0.03, 0.03); dir.normalize(); this.shoot('ebolt', o.clone(), dir, C.boltSpeed, C.damage * this.dmgMul); this.g.sfx.play('shot', this.pos, 0.35); } }
    }
    // move on foot, never walking off ledges
    const k = 1 - Math.exp(-8 * dt); this.vel.x += (wantX - this.vel.x) * k; this.vel.z += (wantZ - this.vel.z) * k;
    this.walkStep(dt); // (0.24: on foot, never off a ledge, never through a wall, and round the building when one is in the way)
    const gy2 = this.groundUnder(0.5); if (gy2 > -1e8) this.pos.y = damp(this.pos.y, gy2 + this.feetOff, 18, dt);
  }
  stunned(dt) { this.vel.multiplyScalar(Math.max(0, 1 - 5 * dt)); const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt; if (this.stepTo(nx, nz) >= 0) { this.pos.x = nx; this.pos.z = nz; } }
  sync(dt) {
    super.sync(dt); const sp = Math.hypot(this.vel.x, this.vel.z), w = Math.min(1, sp / 2); this.body.position.y = Math.abs(Math.sin(this.t * 9)) * 0.05 * w;
    this.body.rotation.z = this.stun > 0 ? Math.sin(this.t * 22) * 0.12 : Math.sin(this.t * 9) * 0.09 * w; this.body.rotation.x = this.ballistic ? 1.1 : this.swipe > 0 ? 0.5 * (1 - this.swipe / T.enemy.moves.swipeWarn) : this.burst > 0 ? -0.12 : 0; // (rears back while it spits fire; leans in for a swipe)
    this.body.scale.set(1 + Math.sin(this.t * 2.6) * 0.012, 1 - Math.sin(this.t * 2.6) * 0.018, 1);
  }
}

// ------------------------------------------------------------------------------------------------ Brute
export class Brute extends Enemy {
  build() {
    this.heavy = true; this.state = 'chase'; this.slamT = 0; this.slamCool = 2; this.rockT = rand(2, 4); this.feetOff = 1.45; this.barY = 2.3; this.barW = 1.6;
    this.sph[0].r = 1.0; this.radius = 1.0; this.sph.push({ x: 0, y: 0, z: 0, r: 0.7, m: 1 }); this.nSph = 2;
  }
  updateSpheres() { const a = this.sph[0], b = this.sph[1]; a.x = this.pos.x; a.y = this.pos.y; a.z = this.pos.z; if (b) { b.x = this.pos.x; b.y = this.pos.y + 0.9; b.z = this.pos.z; } }
  stepTo(x, z) { const feet = this.pos.y - this.feetOff; const gy = this.g.collision.groundHeight(x, z, feet + 0.6, 0); return feet - gy > 1.2 ? -1 : gy; }
  onHurt() { this.aware = true; this.unaware = false; }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg; const col = this.g.collision;
    let wantX = 0, wantZ = 0;
    if (tg) {
      _v.set(tg.pos.x - this.pos.x, 0, tg.pos.z - this.pos.z); const d = _v.length() || 1; _v.multiplyScalar(1 / d); const dy = tg.pos.y - this.pos.y;
      this.faceYaw(_v.x, _v.z, 6, dt);
      if (this.state === 'chase') {
        if (d > 3.8 || dy > 6) { wantX = _v.x * C.speed; wantZ = _v.z * C.speed; }
        this.slamCool -= dt; if (d < 4.6 && dy < 4 && this.slamCool <= 0 && this.lineOfSight(tg.pos)) { this.state = 'slam'; this.slamT = 0.9; this.g.sfx.play('roar', this.pos, 0.7); }
        // can't reach a flying player: lob rocks
        this.rockT -= dt; if (this.rockT <= 0 && d > 6 && d < 50 && this.lineOfSight(tg.pos) && !tg.hidden) { this.rockT = rand(2.6, 4); const o = _w.set(this.pos.x, this.pos.y + 1.5, this.pos.z).clone(); const dir = this.aimAt(tg, o, 24, 0.9).clone(), three = this.hp < this.maxHp * 0.55 && d > 12 && !this.lastThree; this.lastThree = three; // (0.27.4: hurt and at range it throws three at once, a spread you have to move out of; never twice running)
          if (three) { this.barrages = (this.barrages || 0) + 1; this.rockT += 1.2; for (const a of [-0.2, 0.2]) this.shoot('rock', o.clone(), dir.clone().applyAxisAngle(Y_UP, a), 24, C.damage * 0.6 * this.dmgMul, { hex: 0xb0a090, life: 4 }); }
          this.shoot('rock', o.clone(), dir, 24, C.damage * 0.8 * this.dmgMul, { hex: 0xb0a090, life: 4 }); this.g.sfx.play('whoosh', this.pos, 0.6, 0.6); }
      } else if (this.state === 'slam') {
        this.slamT -= dt; this.body.position.y = Math.sin(this.slamT * 10) * 0.05;
        if (this.slamT <= 0) { this.state = 'chase'; this.slamCool = rand(2.4, 3.6); this.mgr.shockwave(this.pos.x, this.pos.y - this.feetOff, this.pos.z, 6.5, C.damage * this.dmgMul); }
      }
    }
    const k = 1 - Math.exp(-6 * dt); this.vel.x += (wantX - this.vel.x) * k; this.vel.z += (wantZ - this.vel.z) * k;
    this.walkStep(dt); // (0.24: on foot, never off a ledge, never through a wall, and round the building when one is in the way)
    const gy2 = this.groundUnder(0.6); if (gy2 > -1e8) this.pos.y = damp(this.pos.y, gy2 + this.feetOff, 14, dt);
  }
  stunned(dt) { this.vel.multiplyScalar(Math.max(0, 1 - 6 * dt)); }
  sync(dt) {
    super.sync(dt); this.group.scale.y = (this.elite ? ELITE.scale : 1) * (this.state === 'slam' ? 1 + (0.9 - this.slamT) * 0.12 : 1); this.mat.emissive.r = Math.max(this.mat.emissive.r, this.state === 'slam' ? 0.4 : 0);
    const br = Math.sin(this.t * 1.9); this.body.scale.set(1 + br * 0.015, 1 - br * 0.01, 1 + br * 0.02); this.body.rotation.z = Math.sin(this.t * 6.2) * 0.03 * Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 3);
  }
}

// ------------------------------------------------------------------------------------------------ Shuffler (0.27.4)
/** The easy one: it waddles straight at you, slowly. When it is close enough it leans back for 0.8 s (and squeaks), then butts you: a little
 *  damage and a small shove. That is everything it does. It has very little health. */
export class Grub extends Enemy {
  build() { this.home = this.pos.clone(); this.feetOff = 0.78; this.barY = 1.0; this.sph[0].r = 0.42; this.radius = 0.42; this.wind = 0; this.cool = rand(0.3, 1); this.butts = 0; }
  stepTo(x, z) { const feet = this.pos.y - this.feetOff; const gy = this.g.collision.groundHeight(x, z, feet + 0.5, 0); return feet - gy > 0.9 ? -1 : gy; }
  onHurt() { this.aware = true; this.unaware = false; }
  netFlags() { return this.wind > 0 ? 1 : 0; }
  applyFlags(f) { if (f & 1) { if (this.wind <= 0) this.wind = this.cfg.windup; } else this.wind = 0; }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg; let wantX = 0, wantZ = 0; this.cool -= dt;
    if (tg && !tg.hidden) {
      _v.set(tg.pos.x - this.pos.x, 0, tg.pos.z - this.pos.z); const d = _v.length() || 1; _v.multiplyScalar(1 / d); this.faceYaw(_v.x, _v.z, 5, dt); this.aware = true; this.unaware = false;
      if (this.wind > 0) { this.wind -= dt; if (this.wind <= 0) { this.cool = rand(2, 3); this.butts++; if (d < C.reach + 0.6 && Math.abs(tg.pos.y - this.pos.y) < 2.2) this.mgr.shockwave(this.pos.x - Math.sin(this.yaw) * 0.6, this.pos.y - this.feetOff, this.pos.z - Math.cos(this.yaw) * 0.6, 2.2, C.damage * this.dmgMul, 0.6); this.vel.x = -Math.sin(this.yaw) * 5; this.vel.z = -Math.cos(this.yaw) * 5; } }
      else if (d < C.reach && this.cool <= 0 && Math.abs(tg.pos.y - this.pos.y) < 2.2) { this.wind = C.windup; this.g.sfx.play('imp', this.pos, 0.4, 1.7); }
      else if (d > C.reach * 0.8) { wantX = _v.x * C.speed; wantZ = _v.z * C.speed; }
    }
    const k = 1 - Math.exp(-6 * dt); if (this.wind <= 0 || this.wind > 0.05) { this.vel.x += (wantX - this.vel.x) * k; this.vel.z += (wantZ - this.vel.z) * k; }
    this.walkStep(dt); const gy2 = this.groundUnder(0.5); if (gy2 > -1e8) this.pos.y = damp(this.pos.y, gy2 + this.feetOff, 16, dt);
  }
  stunned(dt) { this.wind = 0; this.vel.multiplyScalar(Math.max(0, 1 - 5 * dt)); }
  sync(dt) {
    super.sync(dt); const sp = Math.hypot(this.vel.x, this.vel.z), w = Math.min(1, sp / 1.5), k = this.wind > 0 ? 1 - this.wind / this.cfg.windup : 0;
    this.body.rotation.z = this.stun > 0 ? Math.sin(this.t * 22) * 0.14 : Math.sin(this.t * 7) * 0.16 * w; this.body.position.y = Math.abs(Math.sin(this.t * 7)) * 0.04 * w;
    this.body.rotation.x = this.ballistic ? 1.1 : damp(this.body.rotation.x, k > 0 ? 0.45 * k : 0, 14, dt); this.body.scale.set(1 + Math.sin(this.t * 3) * 0.02, 1 - Math.sin(this.t * 3) * 0.03, 1);
  }
}

// ------------------------------------------------------------------------------------------------ Ramhorn (0.27)
/** A heavy melee demon. It walks at you, stops, lowers its head (a 0.85 s warning: a roar, a beep and its horns glowing), then charges in a
 *  straight line much faster than it walks. If the charge reaches you, you are hurt and thrown a long way back. It cannot turn while it
 *  charges: step aside and it runs past, and if it runs into a wall it stands dazed. Either way it needs a breather before the next one. */
const RAM_STATES = ['stalk', 'wind', 'charge', 'recover'];
export class Ram extends Enemy {
  build() {
    this.heavy = true; this.state = 'stalk'; this.stT = 0; this.cool = rand(1, 2.4); this.dir = new THREE.Vector3(0, 0, -1); this.feetOff = 0.95; this.barY = 1.55; this.barW = 1.5; this.rams = 0; this.dazes = 0; this.charges = 0;
    this.sph[0].r = 0.95; this.radius = 0.95; this.sph.push({ x: 0, y: 0, z: 0, r: 0.6, m: 1 }); this.nSph = 2;
  }
  updateSpheres() { const a = this.sph[0], b = this.sph[1]; a.x = this.pos.x; a.y = this.pos.y; a.z = this.pos.z; if (b) { b.x = this.pos.x - Math.sin(this.yaw) * 1.05; b.y = this.pos.y; b.z = this.pos.z - Math.cos(this.yaw) * 1.05; } }
  stepTo(x, z) { const feet = this.pos.y - this.feetOff; const gy = this.g.collision.groundHeight(x, z, feet + 0.6, 0); return feet - gy > 1.2 ? -1 : gy; }
  onHurt() { this.aware = true; this.unaware = false; }
  netFlags() { return RAM_STATES.indexOf(this.state); }
  applyFlags(f) { this.state = RAM_STATES[f & 3]; }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg; let wantX = 0, wantZ = 0, acc = 6;
    if (this.state === 'stalk') {
      if (tg) {
        _v.set(tg.pos.x - this.pos.x, 0, tg.pos.z - this.pos.z); const d = _v.length() || 1; _v.multiplyScalar(1 / d); this.faceYaw(_v.x, _v.z, 5, dt);
        if (d > 5) { wantX = _v.x * C.speed; wantZ = _v.z * C.speed; }
        this.cool -= dt; this.stompCd = (this.stompCd || 0) - dt;
        if (d < T.enemy.moves.stompRange && this.stompCd <= 0 && Math.abs(tg.pos.y - this.pos.y) < 3) { const MV = T.enemy.moves; this.stompCd = MV.stompCd; this.cool = Math.max(this.cool, MV.stompWarn + 0.8); this.stomps = (this.stomps || 0) + 1; this.rear = MV.stompWarn; this.g.sfx.play('roar', this.pos, 0.5, 1.6); this.mgr.blastLater(this.pos.x, this.pos.y - this.feetOff, this.pos.z, MV.stompR, MV.stompDmg * this.dmgMul, MV.stompWarn, 1.4, 0xc8d0e8); } // (0.27.4: standing next to it is not safe any more)
        else if (this.cool <= 0 && d < C.chargeRange && Math.abs(tg.pos.y - this.pos.y) < 5 && !tg.hidden && this.lineOfSight(tg.pos)) { this.state = 'wind'; this.stT = C.windup; this.g.sfx.play('roar', this.pos, 0.6, 1.35); this.g.sfx.play('warn', this.pos, 0.25); }
      }
    } else if (this.state === 'wind') {
      if (tg) this.faceYaw(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z, 10, dt);
      this.stT -= dt;
      if (this.stT <= 0) { this.state = 'charge'; this.stT = C.chargeTime; this.charges++; this.dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.blockedN = 0; this.g.sfx.play('whoosh', this.pos, 0.8, 0.55); }
    } else if (this.state === 'charge') {
      this.stT -= dt; wantX = this.dir.x * C.charge; wantZ = this.dir.z * C.charge; acc = 16;
      const hx = this.pos.x + this.dir.x * 0.9, hz = this.pos.z + this.dir.z * 0.9; let hit = false;
      for (const t of this.mgr.targets) if (!t.dead && Math.hypot(t.pos.x - hx, t.pos.z - hz) < 1.7 && Math.abs(t.pos.y - this.pos.y) < 2.6) hit = true;
      if (hit) { this.rams++; this.state = 'recover'; this.stT = 1.3; this.vel.multiplyScalar(0.25); this.mgr.shockwave(this.pos.x, this.pos.y - this.feetOff, this.pos.z, 3.4, C.damage * this.dmgMul, C.knock); }
      else if (this.blockedN > 3) { this.dazes++; this.state = 'recover'; this.stT = 1.9; this.vel.set(0, 0, 0); this.g.fx.burst(_w.set(hx, this.pos.y, hz), 0xd8d0c0, 10, 4); this.g.sfx.play('hit', this.pos, 0.9, 0.7); }
      else if (this.stT <= 0) { this.state = 'recover'; this.stT = 1; }
    } else { this.stT -= dt; if (this.stT <= 0) { this.state = 'stalk'; this.cool = rand(2.2, 3.6); } }
    const k = 1 - Math.exp(-acc * dt); this.vel.x += (wantX - this.vel.x) * k; this.vel.z += (wantZ - this.vel.z) * k;
    this.walkStep(dt);
    const gy2 = this.groundUnder(0.6); if (gy2 > -1e8) this.pos.y = damp(this.pos.y, gy2 + this.feetOff, 14, dt);
  }
  stunned(dt) { this.vel.multiplyScalar(Math.max(0, 1 - 6 * dt)); if (this.state !== 'stalk') { this.state = 'stalk'; this.cool = Math.max(this.cool, 1.5); } }
  sync(dt) {
    super.sync(dt); const sp = Math.hypot(this.vel.x, this.vel.z), wind = this.state === 'wind', run = this.state === 'charge';
    this.rear = Math.max(0, (this.rear || 0) - dt); this.body.rotation.x = damp(this.body.rotation.x, this.rear > 0 ? 0.5 : wind ? -0.22 : run ? -0.1 : this.state === 'recover' ? 0.08 : 0, 9, dt);
    this.body.position.y = Math.abs(Math.sin(this.t * (run ? 16 : 7))) * 0.06 * Math.min(1, sp / 2) + (wind ? Math.sin(this.t * 30) * 0.015 : 0);
    this.body.rotation.z = this.stun > 0 || (this.state === 'recover' && this.stT > 1.3) ? Math.sin(this.t * 20) * 0.08 : 0;
    if (wind || run) { this.mat.emissive.r = Math.max(this.mat.emissive.r, wind ? 0.45 : 0.25); this.mat.emissive.g = Math.max(this.mat.emissive.g, wind ? 0.16 : 0.08); }
  }
}

// ------------------------------------------------------------------------------------------------ Hexer (0.27)
/** A ranged demon that keeps its distance. It backs away when you come within 17 m, strafes when you are at the range it likes, and when you
 *  get within 8 m it blinks: a puff of teal smoke and it is 13 to 19 m further off (once every 5 s). Its attack is one hex orb, cast with a
 *  1.1 s warning (the orb between its claws swells and whines): slow, it curves after you, and it bursts in a small blast. It has little health. */
const HEX = 0x3affc8;
export class Hexer extends Enemy {
  build() {
    this.home = this.pos.clone(); this.feetOff = 1.1; this.barY = 1.75; this.sph[0].r = 0.5; this.radius = 0.5; this.sph.push({ x: 0, y: 0, z: 0, r: 0.34, m: 1.5 }); this.nSph = 2;
    this.orb = new THREE.Mesh(EYE_GEO, new THREE.MeshBasicMaterial({ color: HEX, fog: false })); this.orb.position.set(0, 0.22, -0.56); this.orb.scale.setScalar(0.55); this.group.add(this.orb);
    this.fireT = rand(1.2, 2.4); this.tele = 0; this.blinkCd = rand(0.5, 1.5); this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = rand(1, 2.5); this.blinks = 0; this.casts = 0;
  }
  updateSpheres() { const a = this.sph[0], b = this.sph[1]; a.x = this.pos.x; a.y = this.pos.y - 0.2; a.z = this.pos.z; if (b) { b.x = this.pos.x; b.y = this.pos.y + 0.9; b.z = this.pos.z; } }
  stepTo(x, z) { const feet = this.pos.y - this.feetOff; const gy = this.g.collision.groundHeight(x, z, feet + 0.5, 0); return feet - gy > 0.9 ? -1 : gy; }
  onHurt() { this.aware = true; this.unaware = false; }
  netFlags() { return this.tele > 0 ? 1 : 0; }
  applyFlags(f) { if (f & 1) { if (this.tele <= 0) this.tele = this.cfg.cast; } else this.tele = 0; }
  /** Vanish and reappear further from the target, on open ground it could have walked to. */
  blink(tg) {
    const g = this.g, col = g.collision, feet = this.pos.y - this.feetOff, away = Math.atan2(this.pos.x - tg.pos.x, this.pos.z - tg.pos.z);
    for (let n = 0; n < 12; n++) {
      const a = away + rand(-1.3, 1.3), r = rand(13, 19), x = this.pos.x + Math.sin(a) * r, z = this.pos.z + Math.cos(a) * r, gy = col.groundHeight(x, z, feet + 3, 0);
      if (gy < -1e8 || Math.abs(gy - feet) > 2.5 || col.inside(x, gy + this.feetOff, z, 0.7) || (this.mgr.bounds && !this.mgr.bounds(x, z))) continue;
      for (let i = 0; i < 6; i++) g.fx.puff(this.pos.x + rand(-0.3, 0.3), this.pos.y + rand(-0.8, 0.8), this.pos.z + rand(-0.3, 0.3), 0, 1, 0, 0x1a6a5a, 0.7, 0.7, 2, 0.5);
      g.fx.ring(_w.set(this.pos.x, feet + 0.06, this.pos.z), Y_UP, HEX, 1.4, 0.4); g.sfx.play('summon', this.pos, 0.4, 1.8);
      this.pos.set(x, gy + this.feetOff, z); this.vel.set(0, 0, 0); this.sn.pos.copy(this.pos); this.blinkCd = this.cfg.blinkCd; this.blinks++;
      g.fx.ring(_w.set(x, gy + 0.06, z), Y_UP, HEX, 1.4, 0.4); for (let i = 0; i < 6; i++) g.fx.puff(x + rand(-0.3, 0.3), this.pos.y + rand(-0.8, 0.8), z + rand(-0.3, 0.3), 0, 1, 0, 0x1a6a5a, 0.7, 0.7, 2, 0.5);
      return true;
    }
    this.blinkCd = 1; return false;
  }
  ai(dt) {
    const tg = this.mgr.targetFor(this), C = this.cfg; let wantX = 0, wantZ = 0; this.blinkCd -= dt;
    if (tg && !tg.hidden) {
      _v.set(tg.pos.x - this.pos.x, 0, tg.pos.z - this.pos.z); const d = _v.length() || 1; _v.multiplyScalar(1 / d); this.faceYaw(_v.x, _v.z, 9, dt); this.aware = true; this.unaware = false;
      this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(1.2, 3); this.strafe = -this.strafe; }
      const fwd = d > C.far ? 1 : d < C.near ? -1 : 0, sp = (fwd < 0 ? 1 : 0.6) * C.speed * (this.tele > 0 ? 0.25 : 1), side = this.strafe * (fwd ? 0.35 : 0.7);
      wantX = (_v.x * fwd - _v.z * side) * sp; wantZ = (_v.z * fwd + _v.x * side) * sp;
      if (d < C.blinkAt && this.blinkCd <= 0 && this.tele <= 0) { this.blink(tg); return; }
      this.fireT -= dt;
      if (this.tele <= 0 && this.fireT <= 0 && d < 55 && this.lineOfSight(tg.pos)) { this.tele = C.cast; this.g.sfx.play('warn', this.pos, 0.2, 0.7); this.g.sfx.play('shriek', this.pos, 0.3, 0.55); }
      if (this.tele > 0) {
        this.tele -= dt;
        if (this.tele <= 0 && this.casts % 2 === 1) { const MV = T.enemy.moves, gy = this.g.collision.groundHeight(tg.pos.x, tg.pos.z, tg.pos.y + 0.5, 0); this.runes = (this.runes || 0) + 1; this.casts++; this.fireT = C.fire * rand(0.85, 1.3); // (0.27.4: a rune under your feet that erupts 1.2 s later: step off it)
          this.mgr.blastLater(tg.pos.x, gy > -1e8 && tg.pos.y - gy < 6 ? gy : tg.pos.y - 1.4, tg.pos.z, MV.runeR, MV.runeDmg * this.dmgMul, MV.runeWarn, 1, HEX); this.g.sfx.play('summon', this.pos, 0.4, 1.4); }
        else if (this.tele <= 0) { const o = _w.set(this.pos.x - Math.sin(this.yaw) * 0.6, this.pos.y + 0.25, this.pos.z - Math.cos(this.yaw) * 0.6).clone(); const dir = this.aimAt(tg, o, C.boltSpeed, 0.4).clone(); this.shoot('ebolt', o, dir, C.boltSpeed, C.damage * this.dmgMul, { hex: HEX, aoe: 2.4, life: 5, home: 'player', homeTurn: 1.1 }); this.g.sfx.play('shot', this.pos, 0.5, 0.6); this.fireT = C.fire * rand(0.85, 1.3); this.casts++; }
      }
    } else this.tele = 0;
    const k = 1 - Math.exp(-7 * dt); this.vel.x += (wantX - this.vel.x) * k; this.vel.z += (wantZ - this.vel.z) * k;
    this.walkStep(dt);
    const gy2 = this.groundUnder(0.5); if (gy2 > -1e8) this.pos.y = damp(this.pos.y, gy2 + this.feetOff, 12, dt);
  }
  stunned(dt) { this.tele = 0; this.vel.multiplyScalar(Math.max(0, 1 - 5 * dt)); const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt; if (this.stepTo(nx, nz) >= 0 && this.wallFree(nx, nz)) { this.pos.x = nx; this.pos.z = nz; } }
  sync(dt) {
    super.sync(dt); const k = this.tele > 0 ? 1 - this.tele / this.cfg.cast : 0;
    this.body.position.y = Math.sin(this.t * 2.2) * 0.07; this.body.rotation.x = this.ballistic ? 1.1 : -k * 0.14; this.body.rotation.z = this.stun > 0 ? Math.sin(this.t * 22) * 0.1 : Math.sin(this.t * 1.3) * 0.03;
    this.orb.position.y = 0.22 + this.body.position.y; this.orb.scale.setScalar(0.55 + k * 1.1 + Math.sin(this.t * 9) * 0.04); this.orb.material.color.setRGB(0.23 + k * 0.77, 1, 0.78 + k * 0.22);
    this.orb.visible = this.alive;
  }
  dispose() { super.dispose(); this.orb.material.dispose(); }
}

// ------------------------------------------------------------------------------------------------ Manager
// ------------------------------------------------------------------------------------------------ Training dummy
/** A target dummy for the training gym. It takes hits and wobbles, falls over when beaten and springs back up with full health.
 *  It never moves, never attacks and never really dies, so it gives no kill rewards, drops or spirit chances. */
export class Dummy extends Enemy {
  build() {
    this.home = this.pos.clone(); this.heavy = true; this.downT = 0; this.wob = 0; this.wobV = 0; this.tilt = 0;
    this.sph[0].r = 0.42; this.radius = 0.5; this.sph.push({ x: 0, y: 0, z: 0, r: 0.22, m: 1.5 }); this.nSph = 2; this.barY = 1.15; this.barW = 0.9;
    this.pivot = new THREE.Group(); this.pivot.position.y = -0.98; this.group.add(this.pivot); this.group.remove(this.body); this.body.position.y = 0.98; this.pivot.add(this.body);
  }
  updateSpheres() { const a = this.sph[0], b = this.sph[1]; a.x = this.pos.x; a.y = this.pos.y; a.z = this.pos.z; if (b) { b.x = this.pos.x; b.y = this.pos.y + 0.62; b.z = this.pos.z; } }
  hurt(dmg, src, mult = 1, o = {}) {
    if (this.downT > 0) return 0;
    const d = super.hurt(dmg, src, mult, { ...o, knock: null });
    if (d > 0) { this.wobV += Math.min(7, 1.5 + d / 12) * (Math.random() < 0.5 ? 1 : -1); const m = this.g.missions; m && m.onDummyHit && m.onDummyHit(this, d); }
    return d;
  }
  remoteHit(total, knock, fromId) { if (this.downT > 0) return; super.remoteHit(total, null, fromId); this.wobV += 2; }
  applyStatus(k, dur, power, from) { if (k === 'lift' || k === 'fear') return; super.applyStatus(k, dur, power, from); }
  throwAt() {}
  die() {
    if (this.downT > 0) return; this.downT = 2.6; this.hp = 0; this.st.burn = this.st.poison = this.st.shock = 0;
    this.g.fx.burst(this.pos, 0xffd24a, 14, 5, 0.06, 0.5); this.g.sfx.play('hit', this.pos, 0.7); const m = this.g.missions; m && m.onDummyDown && m.onDummyDown(this);
  }
  ai() { this.pos.copy(this.home); this.vel.set(0, 0, 0); }
  stunned() { this.ai(); }
  flyStep() { this.ballistic = false; this.ai(); }
  update(dt) {
    if (this.mgr.auth && this.downT > 0) { this.downT -= dt; if (this.downT <= 0) { this.downT = 0; this.hp = this.maxHp; this.g.fx.burst(this.pos, 0x7dffa0, 8, 3, 0.05, 0.4); this.g.sfx.play('socket', this.pos, 0.3); } }
    super.update(dt);
  }
  sync(dt) {
    super.sync(dt);
    const down = this.downT > 0 || (!this.mgr.auth && this.hp <= 1);
    this.wobV += (-this.wob * 60 - this.wobV * 5) * dt; this.wob += this.wobV * dt; // a springy wobble when hit
    this.tilt = damp(this.tilt, down ? 1.35 : 0, down ? 9 : 5, dt);              // lies down (backwards) while beaten
    this.pivot.rotation.x = this.tilt + this.wob * 0.25; this.pivot.rotation.z = this.wob * 0.12;
  }
}

// ------------------------------------------------------------------------------------------------ Chip crystal
/** A cluster of chip crystals to mine: every hit chips a few chips off, and breaking it bursts out a handful more. It never moves or
 *  attacks, is only on your own screen (never sent to the squad), is left out of mission counts and lock-ons, and grows back later. */
export class Crystal extends Enemy {
  build() {
    this.local = true; this.passive = true; this.heavy = true; this.unaware = false; this.radius = 0.8; this.sph[0].r = 0.78; this.barY = 1.55; this.barW = 1.1; this.wob = 0; this.hitT = 0;
    this.sph.push({ x: 0, y: 0, z: 0, r: 0.5, m: 1 }); this.nSph = 2; this.yaw = Math.random() * 6.283; this.yield = this.cfg.chips || 30; this.perHit = this.cfg.perHit || 2;
  }
  updateSpheres() { const a = this.sph[0], b = this.sph[1]; a.x = this.pos.x; a.y = this.pos.y + 0.1; a.z = this.pos.z; if (b) { b.x = this.pos.x; b.y = this.pos.y + 0.85; b.z = this.pos.z; } }
  hurt(dmg, src, mult = 1, o = {}) {
    if (!this.alive || dmg <= 0) return 0; const g = this.g, total = dmg * mult;
    g.fx.number(_v.copy(this.pos).setY(this.pos.y + 1.3), String(Math.round(total)), 0xd9a8ff, 0.3); this.hurtFlash = 1; this.hp -= total; this.shownBar = 5; this.wob = 1;
    g.fx.burst(src || _w.copy(this.pos).setY(this.pos.y + 0.6), 0xc08cff, 8, 4, 0.06, 0.4);
    if (this.hitT <= 0) { this.hitT = 0.12; g.sfx.play('crystal', this.pos, 0.7, 0.9 + Math.random() * 0.25); if (this.hp > 0 && this.perHit > 0) { Save.data.credits += this.perHit; g.chips.burst(_w.copy(this.pos).setY(this.pos.y + 0.7), this.perHit, { max: 2, up: 3 }); } }
    if (this.hp <= 0) this.die(o);
    return total;
  }
  die(o = {}) {
    if (!this.alive) return; this.alive = false; const g = this.g, p = _v.copy(this.pos).setY(this.pos.y + 0.5);
    g.fx.flash(p, 0xe8c8ff, 3, 0.2); g.fx.burst(p, 0xb46bff, 30, 6, 0.09, 0.8); g.fx.burst(p, 0xffd24a, 14, 4, 0.06, 0.7); g.fx.ring(p, Y_UP, 0xb46bff, 2.4, 0.35); g.fx.debrisRing(_w.copy(this.pos).setY(this.pos.y - 0.3), 0x8a52d8, 8, 0.5, 4, this.pos.y - 0.6, g.rig.head);
    g.sfx.play('shatter', this.pos, 0.9); this.bar.visible = this.barFill.visible = false;
    this.mgr.onKill && this.mgr.onKill(this, o);
  }
  applyStatus() {} stunFor() {} throwAt() {} ai() {} stunned() {}
  update(dt) {
    if (!this.alive) return; this.t += dt; this.hitT -= dt; this.hurtFlash = Math.max(0, this.hurtFlash - dt * 7); this.wob = Math.max(0, this.wob - dt * 3);
    this.mat.emissive.setRGB(this.hurtFlash * 0.6 + 0.05 + Math.sin(this.t * 2) * 0.03, this.hurtFlash * 0.45, this.hurtFlash * 0.7 + 0.08 + Math.sin(this.t * 2) * 0.04);
    this.updateSpheres(); this.sync(dt);
  }
  sync(dt) { super.sync(dt); const w = this.wob; this.body.rotation.z = Math.sin(this.t * 40) * 0.05 * w; this.body.rotation.x = Math.cos(this.t * 37) * 0.05 * w; const k = 1 - 0.18 * (1 - this.hp / this.maxHp); this.body.scale.setScalar(k); }
}

const LOCAL_KINDS = new Set(['crystal', 'rival', 'chest']);
const ELITE_KINDS = new Set(['drone', 'thug', 'brute', 'ram', 'hexer']), RISE_KINDS = new Set(['drone', 'thug', 'brute', 'ram', 'hexer', 'grub']), RISE = 0.55;
/** How far a walker's body centre is above its feet (what to add to the ground height when placing one). */
export const FEET = { brute: 1.45, ram: 0.95, hexer: 1.1, grub: 0.78 };
export const feetOf = (kind) => FEET[kind] || 0.9;
/** Elite demons: chance per spawn, and how much bigger/tougher/harder-hitting/richer they are. */
export const ELITE = { chance: 0.08, hp: 2.5, dmg: 1.3, scale: 1.22, chips: 3 };
const CROWN_GEO = (() => { const parts = [new THREE.TorusGeometry(0.19, 0.028, 5, 16)]; parts[0].rotateX(Math.PI / 2); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, c = new THREE.ConeGeometry(0.045, 0.16, 5); c.translate(Math.cos(a) * 0.19, 0.08, Math.sin(a) * 0.19); parts.push(c); } return mergeGeometries(parts.map((q) => { q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; })); })(); // a little spiked crown
const CROWN_MAT = new THREE.MeshBasicMaterial({ color: 0xffc43a, side: THREE.DoubleSide, fog: false });
const Y_UP = new THREE.Vector3(0, 1, 0);
/** A treasure chest (see world/chests.js): any hit, or touching it, opens it. Never a target, never counted, only on your screen. */
export class Chest extends Enemy {
  build() { this.local = true; this.passive = true; this.heavy = true; this.unaware = false; this.radius = 0.5; this.sph[0].r = 0.5; this.barY = 1; this.open = false; this.yaw = this.yaw || 0; }
  hurt() { if (this.alive && !this.open && this.site) this.g.chests.open(this); return 0; }
  applyStatus() {} stunFor() {} throwAt() {} ai() {} stunned() {} die() {}
  update(dt) {
    if (!this.alive) return; this.t += dt; this.mat.emissive.setRGB(0.02 + (this.open ? 0 : 0.03 + Math.sin(this.t * 3) * 0.02), 0.012 + (this.open ? 0 : 0.015), 0);
    if (!this.open && Math.random() < dt * 3) this.g.fx.sparkAt(this.pos.x + (Math.random() - 0.5) * 0.8, this.pos.y + 0.25, this.pos.z + (Math.random() - 0.5) * 0.5, 0, 0.8, 0, 0xffd24a, 0.05, 0.9, -0.5, 1);
    this.updateSpheres(); this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
  }
}
const CLASSES = { drone: Drone, thug: Thug, brute: Brute, ram: Ram, hexer: Hexer, grub: Grub, dummy: Dummy, crystal: Crystal, chest: Chest }; // 'titan' is registered by the Game (it imports this file)
const SHADOW_MAX = 48, _sm = new THREE.Matrix4();
export class EnemyManager {
  constructor(g) {
    this.g = g; this.list = []; this.byId = new Map(); this.nextId = 1; this.auth = true; this.net = null; this.onKill = null; this.targets = []; this.tmpHit = { enemy: null, t: 0, mult: 1 };
    this.group = new THREE.Group(); this.group.name = 'enemies'; g.scene.add(this.group); this.registry = { ...CLASSES }; this.decoys = []; this.dying = []; this.localId = 1e6;
    this.shadows = blobShadows(SHADOW_MAX); this.shadows.name = 'enemyShadows'; g.scene.add(this.shadows); this.shadowT = 0; // 0.22: a soft shadow on the ground under every enemy
  }
  register(kind, cls) { this.registry[kind] = cls; }
  /** Is (x, z) inside the playable map? (The city-only map ends at the edge of the paving.) */
  bounds(x, z) { return !CITY_ONLY || Math.max(Math.abs(x), Math.abs(z)) < 332; }
  spawn(kind, pos, level = 1, id = 0, o = {}) {
    const E = this.registry[kind]; if (!E) return null; const local = LOCAL_KINDS.has(kind);
    if (o.elite === undefined && !id && this.auth && ELITE_KINDS.has(kind) && (!this.g.manual || this.elitesInTests)) o = { ...o, elite: Math.random() < ELITE.chance };
    const e = new E(this, kind, id || (local ? this.localId++ : this.nextId++), level, pos, o); this.list.push(e); this.byId.set(e.id, e); this.group.add(e.group); return e;
  }
  remove(e) { const i = this.list.indexOf(e); if (i >= 0) this.list.splice(i, 1); this.byId.delete(e.id); if (e.dieT !== undefined && e.kind !== 'titan' && e.kind !== 'dummy' && this.dying.length < 24) this.dying.push(e); else e.dispose(); }
  clear() { for (const e of this.list) e.dispose(); for (const e of this.dying) e.dispose(); this.list.length = 0; this.dying.length = 0; this.byId.clear(); this.decoys.length = 0; }
  /** A defeated demon swells, flashes and shrinks away in about a quarter of a second (it is already out of the fight). */
  tickDying(dt) {
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const e = this.dying[i]; e.dieT += dt; const k = e.dieT / DIE_TIME;
      if (k >= 1) { this.dying.splice(i, 1); e.dispose(); continue; }
      const s = k < 0.35 ? 1 + k * 0.7 : 1.245 * (1 - (k - 0.35) / 0.65) ** 1.6; e.group.scale.setScalar(Math.max(0.001, s)); e.mat.emissive.setRGB(1, 0.55 + k * 0.3, 1).multiplyScalar(1 - k * 0.5);
    }
  }
  /** Remove an activity's enemies and keep the roaming ones (e.ambient). */
  clearActivity() { for (const e of [...this.list]) if (!e.ambient) this.remove(e); }
  get count() { return this.list.length; }
  countKind(k, ambient = false) { let n = 0; for (const e of this.list) if (e.alive && !e.passive && (ambient || !e.ambient) && (!k || e.kind === k)) n++; return n; } // (roaming enemies are not part of an activity)
  /** Things enemies can attack: the local player and (in a squad) other players' avatars. */
  getTargets() {
    const g = this.g, T0 = this.targets; let n = 0; const lp = T0[n++] || (T0[n - 1] = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), hidden: false, sneaking: false, isLocal: true, isPlayer: true, id: 'me' });
    lp.pos.copy(g.rig.head); lp.vel.copy(g.player.vel); lp.hidden = !!(g.hero && g.hero.hidden); lp.sneaking = !!(g.hero && g.hero.sneaking); lp.dead = g.player.dead;
    if (g.net) for (const p of g.net.peers.values()) { if (!p.head || !p.target || !p.inMission) continue; const t = T0[n++] || (T0[n - 1] = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), hidden: false, sneaking: false, isLocal: false, id: '' }); t.pos.copy(p.head); t.vel.copy(p.vel || _v.set(0, 0, 0)); t.hidden = !!p.hidden; t.sneaking = false; t.isLocal = false; t.id = p.id; t.dead = false; }
    for (const d of this.decoys) T0[n++] = d; // holograms from hero powers (prio < 1 makes enemies prefer them)
    T0.length = n; return T0;
  }
  targetFor(e) { let best = null, bd = 1e9; for (const t of this.targets) { if (t.dead) continue; const d = t.pos.distanceToSquared(e.pos) * (t.hidden ? 4 : 1) * (t.prio || 1); if (d < bd) { bd = d; best = t; } } return best; }
  update(dt) {
    this.getTargets(); this.laterTick(dt);
    for (let i = this.list.length - 1; i >= 0; i--) { const e = this.list[i]; if (e.alive) e.update(dt); else { this.remove(e); } }
    if (this.dying.length) this.tickDying(dt);
    this.placeShadows();
  }
  /** A dark patch on the ground under each enemy within 70 m: as wide as the enemy, smaller and gone by 14 m up. The ground under a walker is its feet; under anything else it is looked up a few times a second. */
  placeShadows() {
    const S = this.shadows, g = this.g, h = g.rig.head, look = (this.shadowT = (this.shadowT + 1) % 8) === 0; let n = 0; S.visible = g.mode === 'world';
    if (S.visible) for (const e of this.list) {
      if (n >= SHADOW_MAX || !e.alive || e.kind === 'crystal' || e.kind === 'chest' || e.pos.distanceToSquared(h) > 4900) continue; let gy;
      if (e.feetOff && !e.ballistic && !(e.st.lift > 0)) gy = e.pos.y - e.feetOff; else { if (look || e._gy === undefined) { const q = g.collision.groundHeight(e.pos.x, e.pos.z, e.pos.y + 0.5, 0); e._gy = q > -1e8 ? q : null; } gy = e._gy; }
      if (gy === null || gy === undefined) continue; const up = e.pos.y - (e.feetOff || e.radius) - gy; if (up > 14) continue; const k = (e.radius || 0.6) * 2.5 * (1 - 0.6 * Math.min(1, Math.max(0, up) / 14));
      _sm.makeScale(k, 1, k).setPosition(e.pos.x, gy + 0.04, e.pos.z); S.setMatrixAt(n++, _sm);
    }
    S.count = n; S.instanceMatrix.needsUpdate = true;
  }
  /** Nearest enemy hit by a ray (with an extra `pad` radius), or null. */
  rayHit(ox, oy, oz, dx, dy, dz, maxT, pad = 0) {
    let bt = maxT, be = null, bm = 1;
    for (const e of this.list) {
      if (!e.alive) continue;
      for (let k = 0; k < e.nSph; k++) {
        const s = e.sph[k], r = s.r + pad; const cx = ox - s.x, cy = oy - s.y, cz = oz - s.z; const b = cx * dx + cy * dy + cz * dz; const c = cx * cx + cy * cy + cz * cz - r * r;
        if (c > 0 && b > 0) continue; const disc = b * b - c; if (disc < 0) continue; const t = Math.max(0, -b - Math.sqrt(disc)); if (t < bt) { bt = t; be = e; bm = s.m; }
      }
    }
    if (!be) return null; const h = this.tmpHit; h.enemy = be; h.t = bt; h.mult = bm; return h;
  }
  /** Calls cb(enemy, distance) for every live enemy whose body is within r of p, and (0.27, unless structs is false) for the cars and
   *  buildings within r, which are handed over as stand-ins that take damage like an enemy (world/destruct.js). */
  inRadius(p, r, cb, structs = true) {
    for (const e of this.list.slice()) {
      if (!e.alive) continue; let best = 1e9;
      for (let k = 0; k < e.nSph; k++) { const s = e.sph[k]; const d = Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z) - s.r; if (d < best) best = d; }
      if (best <= r) cb(e, Math.max(0, best));
    }
    if (structs && this.g.destruct) this.g.destruct.inRadius(p, r, cb);
  }
  nearest(p, maxD, pred) { let be = null, bd = maxD; for (const e of this.list) { if (!e.alive || e.passive || (pred && !pred(e))) continue; const d = e.pos.distanceTo(p) - e.radius; if (d < bd) { bd = d; be = e; } } return be; }
  /** Enemy projectile: fired locally and (in a squad) also announced so every player's copy hits only its own player. */
  enemyShot(o) { this.g.projectiles.fire({ ...o, pos: o.pos.clone(), vel: o.vel.clone(), home: o.home === 'player' ? this.g.playerRef : o.home }); if (this.net) this.net.sendEShot(o); }
  /** 0.27.4: a blast that is warned first: a ring grows on the ground for `delay` seconds (every player sees it), then it goes off. */
  blastLater(x, y, z, r, dmg, delay, knock = 1, hex = 0xff6a4a) { this.warn(x, y, z, r, delay, hex); if (this.net) this.net.sendWarn(x, y, z, r, delay, hex); (this.later || (this.later = [])).push({ x, y, z, r, dmg, t: delay, knock }); }
  warn(x, y, z, r, delay, hex) { const fx = this.g.fx, p = _v.set(x, y + 0.08, z); fx.ring(p, Y_UP, hex, r, delay); fx.ring(p, Y_UP, 0xffffff, r * 0.5, delay); this.warned = (this.warned || 0) + 1; }
  laterTick(dt) { const L = this.later; if (!L || !L.length) return; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t -= dt; if (q.t <= 0) { L.splice(i, 1); this.shockwave(q.x, q.y, q.z, q.r, q.dmg, q.knock); } } }
  shockwave(x, y, z, r, dmg, knock = 1) { const p = _v.set(x, y, z).clone(); this.g.combat.shockwave(p, r, dmg, { knock }); if (this.net) this.net.sendShock(x, y, z, r, dmg, knock); }
}
