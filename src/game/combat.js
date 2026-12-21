// Projectiles, explosions and punches. Projectiles are pooled and drawn as two instanced meshes (streaks and orbs) = 2 draw calls total.
import * as THREE from 'three';
import { cardTexture } from '../heroes/cardtex.js';
import { T } from '../config/tuning.js';
import { clamp } from '../core/util.js';

const MAXP = 180;
// kind -> look + who it can hurt. owner: p = player's (hurts enemies), e = enemy's (hurts the local player), a = another player's (cosmetic here)
const KINDS = {
  bolt: { orb: false, size: [0.05, 0.05, 0.9], owner: 'p', r: 0.1 },
  pulse: { orb: true, oval: true, size: [0.085, 0.085, 0.24], owner: 'p', r: 0.2 }, // a palm cannon's blob of energy, stretched along its flight
  ally: { orb: false, size: [0.05, 0.05, 0.9], owner: 'a', r: 0 },
  missile: { orb: false, size: [0.14, 0.14, 0.6], owner: 'p', r: 0.3 },
  ebolt: { orb: true, size: [0.2, 0.2, 0.2], owner: 'e', r: 0.2 },
  rock: { orb: true, size: [0.6, 0.5, 0.55], owner: 'e', r: 0.55 },
  emissile: { orb: false, size: [0.17, 0.17, 0.75], owner: 'e', r: 0.35 },
  // player ability shapes (abilities.js picks one per power)
  porb: { orb: true, size: [0.16, 0.16, 0.16], owner: 'p', r: 0.22 },
  arrow: { orb: false, size: [0.03, 0.03, 0.85], owner: 'p', r: 0.12 },
  shard: { orb: false, size: [0.09, 0.09, 0.5], owner: 'p', r: 0.16 },
  blade: { orb: false, size: [0.3, 0.03, 0.3], owner: 'p', r: 0.26 },
  web: { orb: true, size: [0.13, 0.13, 0.13], owner: 'p', r: 0.22 },
  // 0.27.3: Dealer's thrown card is a real card: it flies edge-on, spinning flat like a thrown playing card, with a small halo. acard is the same
  // card as another player sees it (no damage of its own: the thrower's game does the damage)
  card: { orb: true, card: true, size: [0.04, 0.04, 0.04], owner: 'p', r: 0.2 }, acard: { orb: true, card: true, size: [0.04, 0.04, 0.04], owner: 'a', r: 0 },
};
export const PROJ_KINDS = KINDS;
const _cs = new THREE.Vector3(), _cu = new THREE.Vector3(), _cn = new THREE.Vector3(), _cx = new THREE.Vector3(), _cm = new THREE.Matrix4(), UPV = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1), _o = new THREE.Object3D(), _c = new THREE.Color(), _d = new THREE.Vector3(), _d2 = new THREE.Vector3(), _q = new THREE.Quaternion();

export class Projectiles {
  constructor(g) {
    this.g = g;
    this.pool = Array.from({ length: MAXP }, (_, i) => ({ i, on: false, kind: 'bolt', cfg: KINDS.bolt, p: new THREE.Vector3(), v: new THREE.Vector3(), prev: new THREE.Vector3(), life: 0, dmg: 0, aoe: 0, hex: 0xffffff, home: null, homeTurn: 0, speed: 0, warned: false, ownerId: null, mult: 1, trailT: 0, knock: 0, onHit: null, pierce: 0, grav: 0, scale: 1, lastHit: null, tag: null }));
    this.next = 0;
    const mk = (geo) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), MAXP); m.frustumCulled = false; m.renderOrder = 17; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; };
    this.streak = mk(new THREE.BoxGeometry(1, 1, 1)); this.orb = mk(new THREE.SphereGeometry(1, 10, 8));
    this.cardM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cardTexture(), side: THREE.DoubleSide, fog: false }), MAXP); this.cardM.frustumCulled = false; this.cardM.renderOrder = 16; this.cardM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.cardM.visible = false; this.cardsOn = 0;
    _o.scale.setScalar(0); _o.updateMatrix(); for (let i = 0; i < MAXP; i++) { this.streak.setMatrixAt(i, _o.matrix); this.orb.setMatrixAt(i, _o.matrix); this.cardM.setMatrixAt(i, _o.matrix); this.streak.setColorAt(i, _c.setHex(0xffffff)); this.orb.setColorAt(i, _c); this.cardM.setColorAt(i, _c); }
    g.scene.add(this.streak, this.orb, this.cardM); this.active = 0; this.streak.visible = this.orb.visible = false; // drawn only while something is flying
  }
  /** Fire one projectile. o: { kind, pos, vel, dmg, life, aoe, hex, home, homeTurn, mult, knock } */
  fire(o) {
    let s = null; for (let k = 0; k < MAXP; k++) { const c = this.pool[(this.next + k) % MAXP]; if (!c.on) { s = c; this.next = (c.i + 1) % MAXP; break; } }
    if (!s) return null;
    s.on = true; s.kind = o.kind; s.cfg = KINDS[o.kind]; s.p.copy(o.pos); s.prev.copy(o.pos); s.v.copy(o.vel); s.speed = o.vel.length(); s.life = o.life || 3; s.dmg = o.dmg || 0; s.aoe = o.aoe || 0;
    s.hex = o.hex || 0xffffff; s.home = o.home || null; s.homeTurn = o.homeTurn || 0; s.warned = false; s.mult = o.mult || 1; s.knock = o.knock || 0; s.trailT = 0;
    s.onHit = o.onHit || null; s.pierce = o.pierce || 0; s.grav = o.grav || 0; s.scale = o.scale || 1; s.lastHit = null; s.tag = o.tag || null;
    const m = s.cfg.orb ? this.orb : this.streak; m.setColorAt(s.i, _c.setHex(s.hex)); m.instanceColor.needsUpdate = true; this.active++; m.visible = true;
    s.look = o.look || 0; if (s.cfg.card) { this.cardM.setColorAt(s.i, s.look === 2 ? _c.setRGB(1, 0.84, 0.42) : s.look === 1 ? _c.setRGB(1, 0.82, 0.93) : _c.setRGB(1, 1, 1)); this.cardM.instanceColor.needsUpdate = true; this.cardM.visible = true; this.cardsOn++; }
    if (!o.remote && s.cfg.owner === 'p' && this.g.net) this.g.net.sendShot(o.pos, o.vel, s.hex, s.cfg.card ? { k: 1, sc: s.scale, lk: s.look, life: s.life } : null); // squad mates see your shots
    return s;
  }
  /** An enemy projectile caught by a shield: it becomes ours and flies back. */
  reflect(s, vel, dmgMul = 1.5) { s.kind = 'bolt'; s.cfg = KINDS.bolt; s.v.copy(vel); s.speed = vel.length(); s.dmg *= dmgMul; s.home = null; s.life = 2; this.streak.setColorAt(s.i, _c.setHex(s.hex)); this.streak.instanceColor.needsUpdate = true; _o.scale.setScalar(0); _o.updateMatrix(); this.orb.setMatrixAt(s.i, _o.matrix); }
  /** Calls cb(projectile) for live projectiles of `owner` within r of p. */
  near(p, r, owner, cb) { const r2 = r * r; for (const s of this.pool) if (s.on && s.cfg.owner === owner && s.p.distanceToSquared(p) < r2) cb(s); }
  kill(s) { s.on = false; s.home = null; s.onHit = null; _o.scale.setScalar(0); _o.updateMatrix(); this.streak.setMatrixAt(s.i, _o.matrix); this.orb.setMatrixAt(s.i, _o.matrix); if (s.cfg.card) { this.cardM.setMatrixAt(s.i, _o.matrix); this.cardM.instanceMatrix.needsUpdate = true; this.cardsOn--; if (this.cardsOn <= 0) { this.cardsOn = 0; this.cardM.visible = false; } } this.dirty = true; this.active--; }
  clearAll(owner) { for (const s of this.pool) if (s.on && (!owner || s.cfg.owner === owner)) this.kill(s); this.streak.instanceMatrix.needsUpdate = this.orb.instanceMatrix.needsUpdate = this.cardM.instanceMatrix.needsUpdate = true; }

  update(dt) {
    if (this.active <= 0 && (this.streak.visible || this.orb.visible)) { this.active = 0; this.streak.visible = this.orb.visible = false; }
    const g = this.g, col = g.collision, en = g.enemies, fx = g.fx, rig = g.rig, P = g.player; let any = false, anyCard = false;
    for (const s of this.pool) {
      if (!s.on) continue; any = true; const cfg = s.cfg;
      s.prev.copy(s.p);
      // steering
      if (s.home) {
        const tgt = s.home.isPlayer ? rig.head : (s.home.alive ? s.home.pos : null);
        if (!tgt) s.home = null; else {
          _d.copy(tgt).sub(s.p); const dist = _d.length(); if (dist > 0.01) { _d.multiplyScalar(1 / dist);
            const cur = s.v.clone().multiplyScalar(1 / Math.max(s.speed, 1e-3)); const k = clamp(s.homeTurn * dt, 0, 1); cur.lerp(_d, k).normalize(); s.v.copy(cur).multiplyScalar(s.speed); }
        }
      }
      if (s.grav) s.v.y -= s.grav * dt;
      s.p.addScaledVector(s.v, dt); s.life -= dt;
      const dx = s.p.x - s.prev.x, dy = s.p.y - s.prev.y, dz = s.p.z - s.prev.z; const len = Math.hypot(dx, dy, dz) || 1e-6; const ix = dx / len, iy = dy / len, iz = dz / len;
      let hitPos = null, hitEnemy = null, hitPlayer = false, maxT = len;
      const wh = col.raycast(s.prev.x, s.prev.y, s.prev.z, ix, iy, iz, len);
      if (wh) { maxT = wh.t; hitPos = _d.set(wh.x, wh.y, wh.z); }
      if (cfg.owner === 'p') {
        const eh = en.rayHit(s.prev.x, s.prev.y, s.prev.z, ix, iy, iz, maxT, cfg.r * s.scale);
        if (eh && eh.enemy === s.lastHit) { /* already pierced this one */ }
        else if (eh) {
          hitEnemy = eh.enemy; hitPos = _d.set(s.prev.x + ix * eh.t, s.prev.y + iy * eh.t, s.prev.z + iz * eh.t); s.mult = Math.max(s.mult, eh.mult);
          if (s.pierce > 0 && !s.aoe) { // piercing shots keep going
            s.pierce--; s.lastHit = hitEnemy; const dealt = hitEnemy.hurt(s.dmg, hitPos, s.mult, { knock: _d2.set(ix, 0.1, iz).multiplyScalar(s.knock || 0), fromPlayer: true });
            if (dealt > 0) { g.hero && g.hero.onHit(hitEnemy, dealt, s); fx.burst(hitPos, s.hex, 6, 4, 0.06, 0.3); } if (s.onHit) s.onHit(hitEnemy, hitPos, s); hitEnemy = null; hitPos = wh ? _d.set(wh.x, wh.y, wh.z) : null;
          }
        }
      } else if (cfg.owner === 'e') {
        if (!P.dead && g.mode === 'world') {
          // closest approach of the segment to the head and chest spheres
          const sz = g.hero && g.hero.bodySize ? g.hero.bodySize() : 1;
          const t = segSphere(s.prev, ix, iy, iz, maxT, rig.head, 0.24 * sz + cfg.r) ?? segSphere(s.prev, ix, iy, iz, maxT, P.c, 0.34 * sz + cfg.r);
          if (t !== null) { hitPlayer = true; hitPos = _d.set(s.prev.x + ix * t, s.prev.y + iy * t, s.prev.z + iz * t); }
          else if (!s.warned && g.hero) { const th = threatTime(s, rig.head); if (th > 0 && th < 0.7) { s.warned = true; g.hero.threat(s, th); } }
        }
      }
      if (hitPos) { this.impact(s, hitPos, hitEnemy, hitPlayer, ix, iy, iz); continue; }
      if (s.life <= 0) { if (s.aoe > 0) this.impact(s, s.p, null, false, ix, iy, iz); else this.kill(s); continue; }
      // visuals
      const m = cfg.orb ? this.orb : this.streak; _o.position.copy(s.p); _o.scale.set(cfg.size[0] * s.scale, cfg.size[1] * s.scale, cfg.size[2] * s.scale);
      if (cfg.orb && !cfg.oval) { _o.quaternion.identity(); const pulse = 1 + Math.sin(g.time * 30 + s.i) * 0.12; _o.scale.multiplyScalar(pulse); }
      else { _q.setFromUnitVectors(Z, _d.set(ix, iy, iz)); _o.quaternion.copy(_q); }
      _o.updateMatrix(); m.setMatrixAt(s.i, _o.matrix);
      if (cfg.card) { // the card itself: nearly flat, edge toward where it is going, spinning about its own face
        const f = _d.set(ix, iy, iz), side = _cs.crossVectors(f, UPV); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); const up = _cu.crossVectors(side, f).normalize();
        const nrm = _cn.copy(up).multiplyScalar(0.9).addScaledVector(side, 0.44).normalize(), a1 = _cs.crossVectors(nrm, f).normalize(), a2 = _cu.crossVectors(a1, nrm), ph = g.time * 26 + s.i * 1.7, cs = Math.cos(ph), sn = Math.sin(ph), w = 0.15 * s.scale, hh = 0.225 * s.scale;
        _cm.makeBasis(_d.copy(a1).multiplyScalar(cs).addScaledVector(a2, sn).multiplyScalar(w), _cx.copy(a2).multiplyScalar(cs).addScaledVector(a1, -sn).multiplyScalar(hh), nrm).setPosition(s.p); this.cardM.setMatrixAt(s.i, _cm); anyCard = true; }
      s.trailT -= dt; if (s.trailT <= 0) { s.trailT = s.kind === 'missile' || s.kind === 'emissile' ? 0.03 : 0.045; if (s.kind === 'missile' || s.kind === 'emissile') { fx.smokeTrail(s.p, 0.35, 0.8); fx.trail(s.p, 0xffc070, 0.25, 0.15); } else if (cfg.owner !== 'a') fx.trail(s.p, s.hex, 0.09, 0.14); }
    }
    if (any) { this.streak.instanceMatrix.needsUpdate = true; this.orb.instanceMatrix.needsUpdate = true; } if (anyCard) this.cardM.instanceMatrix.needsUpdate = true;
  }

  impact(s, pos, enemy, hitPlayer, ix, iy, iz) {
    const g = this.g, fx = g.fx; const hex = s.hex; const owner = s.cfg.owner; const P = g.player;
    if (s.aoe > 0) {
      g.combat.explode(pos, s.aoe, s.dmg, { owner, hex, knock: s.knock || 8, direct: enemy, mult: s.mult });
      if (s.onHit && owner === 'p') s.onHit(enemy, pos, s);
    } else {
      fx.burst(pos, hex, owner === 'a' ? 5 : 9, owner === 'e' ? 4 : 5, 0.07, 0.35); fx.flash(pos, hex, 0.9, 0.1);
      if (enemy) { const dealt = enemy.hurt(s.dmg, pos, s.mult, { knock: _d2.set(ix, 0.1, iz).multiplyScalar(s.knock || 0), fromPlayer: true }); if (dealt > 0) { g.sfx.play('hit', pos, 0.5); g.hero && g.hero.onHit(enemy, dealt, s); } }
      if (s.onHit && owner === 'p') s.onHit(enemy, pos, s);
      if (hitPlayer) { P.damage(s.dmg, s.prev); }
      if (!enemy && !hitPlayer) { g.sfx.play('crack', pos, 0.25); if (owner !== 'e' && g.destruct) g.destruct.hitAt(pos, s.dmg * (s.mult || 1)); }
    }
    this.kill(s);
  }
}

function segSphere(o, ix, iy, iz, maxT, c, r) { // first hit distance of a ray segment against a sphere, or null
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z; const b = ox * ix + oy * iy + oz * iz; const cc = ox * ox + oy * oy + oz * oz - r * r;
  if (cc > 0 && b > 0) return null; const disc = b * b - cc; if (disc < 0) return null; const t = Math.max(0, -b - Math.sqrt(disc)); return t <= maxT ? t : null;
}
/** Seconds until a projectile will pass within ~1.4 m of the target, or -1 if it won't. */
function threatTime(s, target) {
  const rx = target.x - s.p.x, ry = target.y - s.p.y, rz = target.z - s.p.z; const sp2 = s.v.lengthSq(); if (sp2 < 1) return -1;
  const t = (rx * s.v.x + ry * s.v.y + rz * s.v.z) / sp2; if (t < 0) return -1;
  const cx = s.p.x + s.v.x * t - target.x, cy = s.p.y + s.v.y * t - target.y, cz = s.p.z + s.v.z * t - target.z; return cx * cx + cy * cy + cz * cz < 1.96 ? t : -1;
}

/** Explosions and punches. */
export class Combat {
  constructor(g) { this.g = g; this.cool = [0, 0]; this._v = new THREE.Vector3(); }
  /** Area damage. owner 'p' hurts enemies (and not the player); owner 'e' hurts the local player. */
  explode(pos, radius, dmg, { owner = 'p', hex = 0xffa040, knock = 8, direct = null, mult = 1, silent = false } = {}) {
    const g = this.g, fx = g.fx; fx.explosion(pos, radius, hex); if (!silent) g.sfx.play('explosion', pos, clamp(radius / 4, 0.4, 1.4));
    const v = this._v;
    if (owner === 'p') {
      g.enemies.inRadius(pos, radius, (e, d) => {
        const f = 1 - clamp(d / radius, 0, 1) * 0.55; v.copy(e.pos).sub(pos); v.y += 0.6; v.normalize().multiplyScalar(knock * f);
        const dealt = e.hurt(dmg * f * (e === direct ? 1.25 : 1), pos, e === direct ? mult : 1, { knock: v, fromPlayer: true }); if (dealt > 0 && g.hero) g.hero.onHit(e, dealt, null);
      });
      const d = g.rig.head.distanceTo(pos); if (d < radius * 2) g.player.shake = Math.max(g.player.shake, clamp(1 - d / (radius * 2), 0, 0.5));
    } else {
      const P = g.player, head = g.rig.head; const d = Math.min(head.distanceTo(pos), P.c.distanceTo(pos)); const rr = radius + 0.3;
      if (d < rr) { const f = 1 - d / rr * 0.5; P.damage(dmg * f, pos); v.copy(P.c).sub(pos).normalize(); P.vel.addScaledVector(v, knock * f * 0.5); P.vel.y += knock * f * 0.2; }
      if (d < radius * 2.5) P.shake = Math.max(P.shake, clamp(1 - d / (radius * 2.5), 0, 0.7));
    }
  }
  /** Ring-shaped shockwave on the ground (brute slam, titan stomp). Hurts the local player if they are close to the ground inside the ring. */
  shockwave(pos, radius, dmg, { thick = 1.6, hex = 0xffb060, knock = 1 } = {}) {
    const g = this.g; g.fx.ring(pos, new THREE.Vector3(0, 1, 0), hex, radius, 0.45); g.fx.burst(pos, hex, 18, radius * 1.4, 0.1, 0.5); g.sfx.play('stomp', pos, 1.2);
    const head = g.rig.head, P = g.player; const dx = P.c.x - pos.x, dz = P.c.z - pos.z; const d = Math.hypot(dx, dz); const feet = P.floorY;
    if (d < radius + 0.3 && feet - pos.y < 2.4 && g.collision.clear(pos.x, pos.y + 0.8, pos.z, P.c.x, P.c.y, P.c.z)) { P.damage( // (0.24: a wall between you and the slam stops it)
      dmg * (1 - d / (radius + 1) * 0.4), pos);
      // 0.28: only a heavy blow throws you (a slam, a charge, a warned blast: 3.5 m or wider, or marked as a hard knock). Until now EVERY enemy blast threw the
      // player 2.5 m into the air, and since 0.27.4 that included a Shuffler's head-butt, an imp's swipe and a Gloomwing's dive: being tossed about by every
      // small hit is the shaking players felt. A light hit now gives a nudge along the ground and nothing else.
      const heavy = radius >= 3.5 || knock >= 1.5; this.lastKnock = knock; this.lastHeavy = heavy;
      if (heavy) { P.vel.y = Math.max(P.vel.y, knock > 1 ? 8.5 : 7); P.vel.x += dx / (d || 1) * 6 * knock; P.vel.z += dz / (d || 1) * 6 * knock; }
      else { P.vel.x += dx / (d || 1) * 1.2 * knock; P.vel.z += dz / (d || 1) * 1.2 * knock; } }
    if (head.distanceTo(pos) < radius * 3) P.shake = Math.max(P.shake, 0.6);
  }

  /** Punches: any fast hand motion that ends inside an enemy hurts it. Works with controllers and tracked hands alike. */
  melee(dt) {
    const g = this.g, hero = g.hero; if (!hero || g.mode !== 'world' || g.menuOpen || g.inputGuard) return;
    for (let i = 0; i < 2; i++) {
      this.cool[i] -= dt; const w = g.rig.hands[i]; if (!w.present || this.cool[i] > 0) continue;
      const mp = hero.meleePoint ? hero.meleePoint(i) : null; // a held weapon strikes with its head, at the head's own speed
      const sz = g.rig.size || 1, sp = mp ? mp.sp : w.rel.length() / sz; if (sp < T.melee.minSpeed) continue; // (0.27.3: a giant's hand speed is counted in his own units, and his fist reaches further)
      const at = mp ? mp.p : w.pos; let best = null, bestD = 1e9;
      g.enemies.inRadius(at, mp ? mp.r : (T.melee.radius + 0.25) * sz, (e, d) => { if (d < bestD) { best = e; bestD = d; } }, false);
      if (!best) { // 0.27: no demon there. A punch (or a weapon's swing) into the side of a car or a wall damages that instead
        const st = g.destruct ? g.destruct.punch(at, mp ? this._v.copy(mp.dir).multiplyScalar(sp) : this._v.copy(w.rel).multiplyScalar(1 / sz)) : null;
        if (st) { this.cool[i] = T.melee.cooldown; const dealt = g.destruct.damage(st, Math.min(T.melee.maxDamage, T.melee.base + T.melee.perSpeed * sp) * hero.dmgMul() * (hero.meleeMul ? hero.meleeMul(i) : 1), at); if (dealt > 0) { this.wallHits = (this.wallHits || 0) + 1; g.input.pulse(i, 0.8, 70); g.sfx.play('hit', at, 0.7, 0.8); } }
        continue;
      }
      if (hero.beforeMelee && hero.beforeMelee(best)) { this.cool[i] = T.melee.cooldown; g.input.pulse(i, 0.6, 60); continue; }
      this.cool[i] = T.melee.cooldown * (hero.meleeCdMul ? hero.meleeCdMul(i) : 1); const aerial = g.player.grounded ? 0 : hero.mod('aerial');
      let dmg = Math.min(T.melee.maxDamage, T.melee.base + T.melee.perSpeed * sp) * hero.dmgMul() * (1 + aerial) * (hero.meleeMul ? hero.meleeMul(i) : 1); const dir = mp ? this._v.copy(mp.dir) : this._v.copy(w.rel).normalize();
      const dealt = best.hurt(dmg, at, 1, { knock: dir.clone().multiplyScalar((4 + sp * 0.9) * (hero.meleeKnock ? hero.meleeKnock(i) : 1)), fromPlayer: true }); // (a heavy weapon sends them further)
      const hard = !mp && sp > T.melee.hardSpeed; // a full-arm punch with a bare fist (a held weapon has its own weight: see the hero)
      g.input.pulse(i, hard ? 1 : clamp(0.4 + sp * 0.08, 0.4, 1), hard ? 110 : 70); g.fx.burst(at, 0xffffff, hard ? 14 : 8, hard ? 6 : 4, 0.06, 0.3); g.fx.flash(at, hero.pal.glow, hard ? 1.6 : 1.0, 0.1); g.sfx.play('hit', at, 0.8);
      if (hard) { g.sfx.play('stomp', at, clamp(0.2 + sp * 0.04, 0.3, 0.55), 1.35); g.fx.ring(at, dir, 0xffffff, 0.9, 0.18); if (dealt > 0 && (this.stopT || 0) <= g.time) { this.stopT = g.time + 0.5; this.hardHits = (this.hardHits || 0) + 1; g.slowmo && g.slowmo(0.2, 0.05); } }
      if (dealt > 0) { g.player.addUlt(2.5); hero.onHit(best, dealt, null); hero.onMelee && hero.onMelee(best, i, sp); }
    }
  }
}
