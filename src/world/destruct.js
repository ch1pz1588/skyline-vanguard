// 0.27: the parts of the city that can be wrecked.
//
// CARS. Every car in the traffic is solid now: one box in the collision world that moves with it, so you can stand on it, lean on it and
// climb over it, demons walk round it and shots stop at it. A car has health. When it runs out the car blows up (the blast hurts demons
// near it), its box leaves the collision world, a burnt shell lies there for a while, and a new car drives in from the edge of the city
// later.
//
// BUILDINGS. A building can come down if nothing the game needs is fixed to it: no chip crystal, no treasure chest, no bounce pad, not the
// bank. Its roof units, tanks, spires and aerials, its billboards and signs, and the canopies over its doors, go with it. It sinks into a low field of
// rubble you can walk over, and its walls leave the collision world at once. It stays down until the game is reloaded.
//
// THE SAFE AREA. Nothing within T.destruct.safeR metres of the headquarters (where you start) can be damaged: a hit there shows SAFE ZONE.
//
// HOW ATTACKS REACH THEM. Three ways, so no hero needs code of its own:
//   - anything that hurts "every enemy within r metres" (EnemyManager.inRadius: explosions, slams, shock waves, fields) also reaches the
//     cars and buildings within r, through a stand-in object that looks like an enemy to the caller (Wreck, below);
//   - a shot that stops on a car or a wall damages it (Projectiles.impact -> hitAt);
//   - a punch, or a swing of a held weapon, whose hand or head is travelling INTO a side wall or the side of a car at punchSpeed or more
//     (Combat.melee -> punch). Hands landing on top of things do not count, or walking on a roof would knock the building down.
// Aimed beams (the ones that use EnemyManager.rayHit) do not damage them: the stand-ins are not in the enemy list, so nothing can lock on
// to a building, web it, or mistake it for a demon.
import * as THREE from 'three';
import { Enemy } from '../enemies/enemy.js';
import { T } from '../config/tuning.js';
import { clamp, rand } from '../core/util.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _o = new THREE.Object3D(), _c = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), UP = new THREE.Vector3(0, 1, 0);
const CAR = { hx: 0.98, hz: 2.22, h: 1.5 }, MAX_HUSK = 16, MAX_RUBBLE = 640;
const inFoot = (b, x, z, m) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m;

/** What an attack's callback is handed in place of a demon: it has everything an enemy has, and passes the damage on to the car or building. */
class Wreck extends Enemy {
  build() { this.local = true; this.passive = true; this.wreck = true; this.heavy = true; this.unaware = false; this.body.visible = false; this.rec = null; this.sys = null; this.barY = 0.9; }
  /** Always answers 0 ("nothing was dealt"), so hitting a wall never fills the ultimate meter, builds a combo or heals anyone. */
  hurt(dmg, src, mult = 1) { if (this.rec && this.sys) this.sys.damage(this.rec, dmg * mult, src); return 0; }
  die() {} applyStatus() {} stunFor() {} throwAt() {} ai() {} stunned() {} update() {} remoteHit() {} summon() {}
}

/** 0.28: a burnt-out car, made from the real car model: the roof crushed and sagging to one corner, the nose pushed in, the panels dented, the paint
 *  burnt off to soot with rust and bare metal showing and some of the old colour left low down. One shared shape; each wreck is tinted by its own paint. */
function wreckGeometry(src) {
  const g = src.clone(), p = g.attributes.position, n = g.attributes.normal, N = p.count, col = new Float32Array(N * 3), old = g.attributes.color; let y1 = 0, z1 = 0;
  const hsh = (x, y, z) => { const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return h - Math.floor(h); };
  const ns = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz), l = (a, b, t) => a + (b - a) * t, c = (a, b, d) => hsh(ix + a, iy + b, iz + d); return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1; };
  for (let i = 0; i < N; i++) { y1 = Math.max(y1, p.getY(i)); z1 = Math.max(z1, Math.abs(p.getZ(i))); }
  for (let i = 0; i < N; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const hi = Math.max(0, y - y1 * 0.55) / (y1 * 0.45), d = ns(x * 2.2, y * 2.2, z * 2.2);
    y -= hi * y1 * (0.2 + 0.1 * Math.sin(x * 1.4 + 0.6) + 0.08 * Math.sin(z * 0.9));           // the roof, crushed and sagging
    if (z > z1 * 0.55) z = z1 * 0.55 + (z - z1 * 0.55) * 0.68;                                // the nose, pushed in
    if (n) { x -= n.getX(i) * 0.05 * d; y -= n.getY(i) * 0.03 * d; z -= n.getZ(i) * 0.05 * d; } // dents
    if (y < y1 * 0.16) y *= 0.55;                                                           // it sits on its rims
    p.setXYZ(i, x, y, z);
    const paint = old ? (old.getX(i) + old.getY(i) + old.getZ(i)) / 3 : 0.5, glass = paint < 0.12, r = ns(x * 1.1 + 9, y * 1.5, z * 0.8), low = 1 - Math.min(1, y / (y1 * 0.5));
    let c = [0.075, 0.07, 0.068]; const soot = 0.8 + 0.4 * d;
    if (!glass) { if (r > 0.28) c = [0.36, 0.17, 0.08]; else if (r < -0.42) c = [0.3, 0.3, 0.32]; else if (low > 0.45 && r > -0.1) c = [0.42, 0.42, 0.42]; }
    else c = [0.02, 0.02, 0.025];
    col[i * 3] = c[0] * soot; col[i * 3 + 1] = c[1] * soot; col[i * 3 + 2] = c[2] * soot;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
export class Destruction {
  constructor(g) {
    this.g = g; const D = T.destruct, city = g.city, col = g.collision; this.cars = []; this.blds = []; this.hot = new Set(); this.falling = []; this.count = { cars: 0, blds: 0, blocked: 0, respawned: 0 }; this.msgT = 0; this.wid = 9e6; this.rubbleN = 0; this.chunks = []; this.tossed = [];
    // (the older test suites put players and demons in the road and were written when cars had no hitbox: under ?test=1 the traffic stays
    // as it was, unless the page also asks for &traffic=1, which the 0.27 suite and the long soak test do)
    this.ghost = typeof location !== 'undefined' && /[?&]test=/.test(location.search) && !/[?&]traffic=1/.test(location.search);
    if (!this.ghost) city.drive.forEach((d, i) => { const r = { type: 'car', id: i, d, box: [0, 0, 0, 0, CAR.h, 0], hp: D.carHp, maxHp: D.carHp, dead: false, proxy: null, t: 0, ci: -1, hot: 0 }; this.carBox(r); r.ci = col.add(r.box[0], 0, r.box[2], r.box[3], CAR.h, r.box[5], { kind: 'car', rec: r }); this.cars.push(r); });
    const B = g.cityData.boxes, placed = (city.billboards && city.billboards.placed) || [], sites = [...(g.crystals ? g.crystals.sites : []), ...(g.chests ? g.chests.sites : [])];
    B.forEach((b, i) => { b.bi = i; });
    for (const b of B) {
      if (b.kind !== 'bld' || b.y0 !== 0 || b.ci === undefined) continue;
      const all = [b, ...B.filter((q) => q !== b && q.kind === 'bld' && q.y0 > 0 && inFoot(b, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, 0))], top = Math.max(...all.map((q) => q.y1));
      const ads = placed.filter((s) => inFoot(b, s.x, s.z, 1.2)); if (ads.some((s) => !s.q || s.kind === 'bank') || sites.some((s) => inFoot(b, s.x, s.z, 0.5))) continue;
      const own = new Set(); for (const s of ads) for (const c of s.c) if (c.ci !== undefined) own.add(c.ci);
      let fixed = false; // anything else solid fixed to it above the street (a bounce pad, a frame, the wheel)
      for (let k = 0; k < col.n && !fixed; k++) { const m = col.meta[k]; if ((m && (m.color || m.kind === 'car')) || own.has(k)) continue; const o = k * 6, q = col.b; if (q[o + 4] > 4 && q[o + 3] > b.x0 - 0.3 && q[o] < b.x1 + 0.3 && q[o + 5] > b.z0 - 0.3 && q[o + 2] < b.z1 + 0.3) fixed = true; }
      if (fixed) continue;
      const hp = D.bldHp + D.bldHpPerM * top, nx = clamp(0, b.x0, b.x1), nz = clamp(0, b.z0, b.z1);
      this.blds.push({ type: 'bld', id: this.blds.length, base: b, all, box: [b.x0, 0, b.z0, b.x1, top, b.z1], hp, maxHp: hp, ads, dead: false, proxy: null, fall: -1, hot: 0, safe: Math.hypot(nx, nz) < D.safeR });
    }
    this.husks = new THREE.InstancedMesh(city.carGeo, city.plainMat, MAX_HUSK); this.husks.count = 0; this.husks.frustumCulled = false; this.husks.name = 'carHusks'; for (let i = 0; i < MAX_HUSK; i++) this.husks.setColorAt(i, _c.setRGB(0.13, 0.12, 0.12));
    this.rubble = new THREE.InstancedMesh(city.unitGeo, city.plainMat, MAX_RUBBLE); this.rubble.count = 0; this.rubble.frustumCulled = false; this.rubble.name = 'rubble'; this.rubble.setColorAt(0, _c.setRGB(0.4, 0.4, 0.4));
    city.group.add(this.husks, this.rubble);
  }
  carBox(r) { const d = r.d, hx = d.horiz ? CAR.hz : CAR.hx, hz = d.horiz ? CAR.hx : CAR.hz, b = r.box; b[0] = d.x - hx; b[2] = d.z - hz; b[3] = d.x + hx; b[5] = d.z + hz; }
  /** The cars have moved (the traffic runs with the picture, not with the game's clock): move their boxes with them. */
  syncCars() { const col = this.g.collision; for (const r of this.cars) { if (r.dead) continue; this.carBox(r); const b = r.box; col.set(r.ci, b[0], 0, b[2], b[3], CAR.h, b[5]); } }
  dist(b, p) { return Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[3]), Math.max(b[1] - p.y, 0, p.y - b[4]), Math.max(b[2] - p.z, 0, p.z - b[5])); }
  isSafe(rec) { return rec.type === 'bld' ? rec.safe : Math.hypot(rec.d.x, rec.d.z) < T.destruct.safeR; }
  /** The stand-in for a car or building, placed at the point of it nearest to p. */
  proxy(rec, p) {
    let e = rec.proxy; if (!e) { e = rec.proxy = new Wreck(this.g.enemies, 'wreck', this.wid++, 1, _v.set(0, 0, 0)); e.rec = rec; e.sys = this; e.barW = rec.type === 'car' ? 1.3 : 2.4; e.maxHp = rec.maxHp; e.kindName = rec.type; }
    const b = rec.box; e.pos.set(clamp(p.x, b[0], b[3]), clamp(p.y, b[1], b[4]), clamp(p.z, b[2], b[5])); e.updateSpheres(); e.hp = rec.hp; e.alive = !rec.dead; return e;
  }
  /** Every car and building within r of p, as stand-ins (see EnemyManager.inRadius). Small radii are hand-to-hand moves: those go through punch(). */
  inRadius(p, r, cb) {
    if (r < T.destruct.minR) return;
    for (const list of [this.cars, this.blds]) for (const rec of list) { if (rec.dead) continue; const d = this.dist(rec.box, p); if (d <= r) cb(this.proxy(rec, p), d + 0.05); }
  }
  /** The car or building a shot has just stopped on at pos. */
  hitAt(pos, dmg) { for (const list of [this.cars, this.blds]) for (const rec of list) if (!rec.dead && this.dist(rec.box, pos) < 0.4) return this.damage(rec, dmg, pos); return 0; }
  /** The car or building whose SIDE a hand (or a weapon's head) at `at`, moving at `vel`, has just hit hard enough to count as a punch. */
  punch(at, vel) {
    const D = T.destruct;
    for (const list of [this.cars, this.blds]) for (const rec of list) {
      if (rec.dead) continue; const b = rec.box; if (at.y < b[1] || at.y > b[4] - 0.15) continue;
      const ox = Math.max(b[0] - at.x, at.x - b[3]), oz = Math.max(b[2] - at.z, at.z - b[5]), out = Math.max(ox, oz); if (out > D.reach || out < -0.35) continue;
      const into = ox >= oz ? (at.x < (b[0] + b[3]) / 2 ? vel.x : -vel.x) : (at.z < (b[2] + b[5]) / 2 ? vel.z : -vel.z);
      if (into >= D.punchSpeed) return rec;
    }
    return null;
  }
  damage(rec, dmg, src) {
    if (rec.dead || !(dmg > 0)) return 0; const g = this.g, b = rec.box;
    const p = src && src.isVector3 ? _w.set(clamp(src.x, b[0], b[3]), clamp(src.y, b[1], b[4]), clamp(src.z, b[2], b[5])) : _w.set((b[0] + b[3]) / 2, Math.min(b[4], 1.6), (b[2] + b[5]) / 2);
    if (this.isSafe(rec)) { this.count.blocked++; if (g.time > this.msgT) { this.msgT = g.time + 1.2; g.fx.number(_v.copy(p).setY(p.y + 0.6), 'SAFE ZONE', 0x8ad8ff, 0.3); } return 0; }
    rec.hp -= dmg; rec.hot = 4; this.hot.add(rec); const e = this.proxy(rec, p); e.shownBar = 4;
    if (g.time >= (rec.fxT || 0)) { rec.fxT = g.time + 0.1; g.fx.number(_v.copy(p).setY(p.y + 0.5), String(Math.round(dmg)), 0xd8d2c4, 0.3); g.fx.burst(p, rec.type === 'car' ? 0xffc46a : 0xb8b0a4, 8, 4, 0.07, 0.4); g.sfx.play(rec.type === 'car' ? 'hit' : 'crack', p, 0.6, rec.type === 'car' ? 0.7 : 0.55); }
    if (rec.hp <= 0) this.destroy(rec, true);
    return dmg;
  }
  /** Wreck it. tell: this player caused it (so the blast hurts demons and the rest of the squad is told). */
  destroy(rec, tell = false) {
    if (rec.dead) return; rec.dead = true; rec.hp = 0; const g = this.g, col = g.collision, D = T.destruct, city = g.city; this.hot.delete(rec);
    if (rec.proxy) { rec.proxy.alive = false; rec.proxy.bar.visible = rec.proxy.barFill.visible = false; }
    if (rec.type === 'car') {
      const d = rec.d, p = new THREE.Vector3(d.x, 0.8, d.z); d.dead = true; rec.t = D.carRespawn; col.disable(rec.ci); this.count.cars++;
      g.fx.explosion(p, 4.5, 0xffa040); g.fx.debrisRing(_v.set(d.x, 0.3, d.z), 0x30343a, 10, 0.8, 7, 0, g.rig.head); g.sfx.play('explosion', p, 1.1);
      for (let i = 0; i < 6; i++) g.fx.puff(d.x + rand(-1, 1), 1 + rand(0, 1), d.z + rand(-1, 1), 0, 2.2, 0, 0x202024, 1.2, 2.2, 2.6, 0.6);
      if (p.distanceTo(g.rig.head) < 30) g.player.shake = Math.max(g.player.shake, 0.4);
      if (tell) g.enemies.inRadius(p, D.carBlastR, (e, dist) => { e.hurt(D.carBlast * (1 - 0.5 * dist / D.carBlastR), p, 1, { knock: new THREE.Vector3(e.pos.x - p.x, 0, e.pos.z - p.z).normalize().multiplyScalar(9).setY(5), fromPlayer: true }); }, false);
    } else {
      const b = rec.base, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; rec.fall = 0; this.falling.push(rec); this.count.blds++;
      for (const q of rec.all) { q.gone = true; col.disable(q.ci); }
      for (const s of city.roofSets) { let any = false; s.items.forEach((it, k) => { if (inFoot(b, it.x, it.z, 0.6)) { s.mesh.setMatrixAt(k, ZERO); any = true; } }); if (any) s.mesh.instanceMatrix.needsUpdate = true; }
      for (const dr of city.doorParts) { if (!inFoot(b, dr.x, dr.z, 0.8) || dr.gone) continue; dr.gone = true; if (dr.col && dr.col.ci !== undefined) col.disable(dr.col.ci);
        const ch = city.furChunks.find((c) => c.k === dr.ck); if (ch) { const pos = ch.mesh.geometry.attributes.position; for (let v = dr.start; v < dr.start + dr.n; v++) pos.setXYZ(v, 0, -60, 0); pos.needsUpdate = true; } }
      const bbs = city.billboards, hide = (mesh, off, r) => { if (!mesh) return; const pos = mesh.geometry.attributes.position; for (let v = off[r[0]]; v < off[r[1]]; v++) pos.setXYZ(v, 0, -60, 0); pos.needsUpdate = true; };
      for (const s of rec.ads) { hide(bbs.mesh, bbs.qOff, s.q); hide(bbs.frameMesh, bbs.fOff, s.f); for (const c of s.c) if (c.ci !== undefined) col.disable(c.ci); }
      g.sfx.play('stomp', _v.set(cx, 2, cz), 1.5, 0.55); g.sfx.play('explosion', _v, 1.2, 0.5);
    }
    if (tell && g.net && g.net.sendWreck) g.net.sendWreck(rec.type === 'car' ? 0 : 1, rec.id);
  }
  // ---------------------------------------------------------------------------------------------- 0.27.4: picking things up and throwing them
  /** What a giant's hand at p could pick up within r: the nearest car or piece of rubble. Not in the safe area, and not through a wall (eye = his head). */
  grabbable(p, r, eye) {
    const col = this.g.collision; let best = null, bd = r;
    for (const rec of this.cars) { if (rec.dead || this.isSafe(rec)) continue; const d = this.dist(rec.box, p); if (d < bd) { best = { type: 'car', rec }; bd = d; } }
    for (const c of this.chunks) { if (c.taken) continue; const d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) - c.r; if (d < bd) { best = { type: 'rock', c }; bd = d; } }
    if (!best) return null;
    const car = best.type === 'car', tx = car ? best.rec.d.x : best.c.x, ty = car ? 1 : best.c.y + 0.4, tz = car ? best.rec.d.z : best.c.z, dx = tx - eye.x, dy = ty - eye.y, dz = tz - eye.z, L = Math.hypot(dx, dy, dz), k = Math.max(0, (L - (car ? 3.2 : 0.6)) / (L || 1));
    if (k > 0 && !col.clear(eye.x, eye.y, eye.z, eye.x + dx * k, eye.y + dy * k, eye.z + dz * k)) { this.blockedGrabs = (this.blockedGrabs || 0) + 1; return null; }
    return best;
  }
  /** One thing as an object of its own (the real car model in the car's own paint when it has loaded, a block in the rubble's colour), to hold or to throw. */
  solo(kind, col, sx = 1, sy = 1, sz = 1) { const city = this.g.city, sg = kind === 'car' && city.sedanGeo ? city.sedanGeo(col) : null, m = new THREE.InstancedMesh(sg || (kind === 'car' ? city.carGeo : city.unitGeo), city.plainMat, 1); m.setMatrixAt(0, _o.matrix.identity()); if (sg) m.setColorAt(0, _c.setRGB(1, 1, 1)); else m.setColorAt(0, _c.setRGB(col[0], col[1], col[2])); m.frustumCulled = false; m.scale.set(sx, sy, sz); return m; }
  /** Take a car or a piece of rubble out of the world. Returns the object to hold: its userData.info says what it is. */
  take(b, tell = true, hand = 0) {
    const g = this.g, D = T.destruct; let m;
    if (b.type === 'car') { const rec = b.rec, d = rec.d, cd = g.cityData.cars[rec.id], colr = cd && cd.color ? [cd.color[0], cd.color[1], cd.color[2]] : [0.78, 0.16, 0.14];
      rec.dead = true; d.dead = true; rec.t = D.carRespawn; rec.noHusk = true; rec.hp = rec.maxHp; g.collision.disable(rec.ci); this.hot.delete(rec); if (rec.proxy) { rec.proxy.alive = false; rec.proxy.bar.visible = rec.proxy.barFill.visible = false; }
      m = this.solo('car', colr); m.userData.info = { kind: 'car', id: rec.id, r: 2.3, dmg: D.carThrow, blast: D.carThrowR, col: colr, s: [1, 1, 1] }; }
    else { const c = b.c; c.taken = true; this.rubble.setMatrixAt(c.i, ZERO); this.rubble.instanceMatrix.needsUpdate = true; m = this.solo('rock', c.col, c.sx, c.sy, c.sz); m.userData.info = { kind: 'rock', id: c.i, r: c.r, dmg: D.rockThrow * Math.min(1.5, 0.6 + c.r / 2.5), blast: D.rockThrowR, col: c.col, s: [c.sx, c.sy, c.sz] }; }
    this.taken = (this.taken || 0) + 1; if (tell && g.net && g.net.sendCarry) { const I = m.userData.info; g.net.sendCarry([0, b.type === 'car' ? 0 : 1, I.id, hand ? 1 : 0, I.col, I.s]); }
    return m;
  }
  /** Throw it: from p at velocity v. onHit(point, info) is called where it lands (the thrower's game deals the damage). */
  toss(m, p, v, onHit = null, tell = true) {
    const g = this.g, I = m.userData.info; if (m.parent !== g.scene) g.scene.add(m); m.position.copy(p); this.tossed.push({ m, p: p.clone(), v: v.clone(), t: 0, r: I.r, I, onHit, spin: rand(2, 5) * (Math.random() < 0.5 ? -1 : 1) });
    if (tell && g.net && g.net.sendCarry) g.net.sendCarry([1, I.kind === 'car' ? 0 : 1, I.id, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2), I.col, I.s]);
  }
  /** Another player picked something up (a = [0, type, id, hand, colour, size]) or threw it (a = [1, type, id, px, py, pz, vx, vy, vz, colour, size]). `from` is that player. */
  remoteCarry(a, from = '') {
    if (!Array.isArray(a)) return; const car = a[1] === 0, id = a[2] | 0, H = this.peerHeld || (this.peerHeld = new Map());
    const cols = (c) => Array.isArray(c) ? [0, 1, 2].map((k) => Math.min(1, Math.max(0, +c[k] || 0))) : [0.5, 0.5, 0.5], sizes = (z) => Array.isArray(z) ? [0, 1, 2].map((k) => Math.min(6, Math.max(0.2, +z[k] || 1))) : [1, 1, 1];
    if (a[0] === 0) { // picked up: the car leaves this street too, and the thing is shown in that player's hand until it is thrown
      if (car) { const rec = this.cars[id]; if (rec && !rec.dead) this.take({ type: 'car', rec }, false).dispose(); }
      const key = from + ':' + (a[3] ? 1 : 0), old = H.get(key); if (old) { this.g.scene.remove(old); old.dispose(); }
      const col = cols(a[4]), s = sizes(a[5]), m = this.solo(car ? 'car' : 'rock', col, s[0], s[1], s[2]); m.userData.info = { kind: car ? 'car' : 'rock', id, r: car ? 2.3 : Math.max(s[0], s[2]) * 0.5 }; m.userData.from = from; m.userData.hand = a[3] ? 1 : 0; m.visible = false; this.g.scene.add(m); H.set(key, m); this.peerShown = (this.peerShown || 0) + 1; return; }
    for (const [key, m] of H) if (m.userData.from === from && m.userData.info.id === id && (m.userData.info.kind === 'car') === car) { this.g.scene.remove(m); m.dispose(); H.delete(key); } // (it has left that player's hand)
    const col = cols(a[9]), s = sizes(a[10]);
    const m = this.solo(car ? 'car' : 'rock', col, s[0], s[1], s[2]); m.userData.info = { kind: car ? 'car' : 'rock', id, r: car ? 2.3 : Math.max(s[0], s[2]) * 0.5, dmg: 0, blast: car ? T.destruct.carThrowR : T.destruct.rockThrowR, col, s };
    this.toss(m, _v.set(+a[3] || 0, +a[4] || 0, +a[5] || 0), _w.set(+a[6] || 0, +a[7] || 0, +a[8] || 0), null, false);
  }
  /** What other players are holding rides in front of their fist, as it does for them. Gone when they leave. */
  peerHeldTick(dt) {
    const g = this.g, H = this.peerHeld, net = g.net; if (!H || !H.size) return; const k = 1 - Math.exp(-18 * dt);
    for (const [key, m] of H) {
      const p = net && net.peers.get(m.userData.from), t = p && p.target, h = t && (m.userData.hand ? t.r : t.l);
      if (!p || !t || (performance.now() - p.last) > 8000) { g.scene.remove(m); m.dispose(); H.delete(key); continue; }
      if (!h) { m.visible = false; continue; }
      const I = m.userData.info, sz = ((t.x | 0) & 32) ? 4 : 3, c = Array.isArray(t.c) ? t.c[m.userData.hand] : null; _q.set(+h[3] || 0, +h[4] || 0, +h[5] || 0, +h[6] || 1).normalize();
      if (Array.isArray(c) && isFinite(c[0] + c[1] + c[2]) && Math.hypot(c[0] - h[0], c[1] - h[1], c[2] - h[2]) < 14) _v.set(c[0], c[1], c[2]); // (he says where it is: the way a hand points is not the way it is turned, so it cannot be worked out from his hand alone)
      else { _v.set(0, 0, -1).applyQuaternion(_q).multiplyScalar(I.r * 1.15 + 0.2 * sz); _v.add(_w.set(h[0], h[1], h[2])); }
      if (!m.visible) { m.visible = true; m.position.copy(_v); m.quaternion.copy(_q); } else { m.position.lerp(_v, k); m.quaternion.slerp(_q, k); }
    }
  }
  tossTick(dt) {
    const g = this.g, col = g.collision, D = T.destruct;
    for (let i = this.tossed.length - 1; i >= 0; i--) {
      const o = this.tossed[i]; o.t += dt; o.v.y -= D.tossG * dt; const sp = o.v.length() || 1e-6, wh = col.raycast(o.p.x, o.p.y, o.p.z, o.v.x / sp, o.v.y / sp, o.v.z / sp, sp * dt + o.r * 0.5); let hit = !!wh && o.t > 0.05;
      o.p.addScaledVector(o.v, dt); o.m.position.copy(o.p); o.m.rotation.x += o.spin * dt; o.m.rotation.z += o.spin * 0.6 * dt;
      if (!hit && o.t > 0.1) g.enemies.inRadius(o.p, o.r * 0.8, (e) => { if (!e.passive || e.civ) hit = true; }, false);
      if (!(hit || o.t > 8 || o.p.y < -3)) continue;
      const p = o.p.clone(); if (p.y < 0.3) p.y = 0.3; this.tossed.splice(i, 1); g.scene.remove(o.m); o.m.dispose(); this.landed = (this.landed || 0) + 1; this.lastLand = [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)];
      if (o.I.kind === 'car') { g.fx.explosion(p, o.I.blast * 0.8, 0xffa040); g.fx.debrisRing(_v.set(p.x, Math.max(0.3, p.y - 0.5), p.z), 0x30343a, 12, 0.9, 8, 0, g.rig.head); g.sfx.play('explosion', p, 1.2); for (let k = 0; k < 6; k++) g.fx.puff(p.x + rand(-1.5, 1.5), p.y + rand(0, 1.5), p.z + rand(-1.5, 1.5), 0, 2.4, 0, 0x202024, 1.4, 2.4, 2.8, 0.6); }
      else { g.fx.burst(p, 0xb8b0a4, 18, 7, 0.1, 0.5); g.fx.debrisAt(p, 0x8a8478, 9, 7, Math.max(0, p.y - 0.6)); g.fx.ring(_v.set(p.x, Math.max(0.1, p.y - 0.4), p.z), UP, 0xd8d2c4, o.I.blast, 0.35); g.sfx.play('stomp', p, 1.1, 0.8); }
      if (p.distanceTo(g.rig.head) < 40) g.player.shake = Math.max(g.player.shake, 0.4);
      if (o.onHit) o.onHit(p, o.I);
    }
  }
  /** Another player in the squad wrecked it. */
  remote(type, id) { const rec = (type ? this.blds : this.cars)[id | 0]; if (rec) this.destroy(rec, false); }
  /** The buildings that are down, for a player who has just joined. */
  downIds() { return this.blds.filter((r) => r.dead).map((r) => r.id); }
  /** One of a falling building's boxes, k of the way down (0 standing, 1 rubble). */
  placeBox(rec, q, k) {
    const D = T.destruct, m = this.g.city.blds, e = k * k, wob = (1 - k) * 0.22, sx = Math.sin(this.g.time * 43 + q.bi) * wob, sz = Math.cos(this.g.time * 37 + q.bi) * wob;
    if (q === rec.base) { const h = q.y1 + (D.rubble - q.y1) * e; _o.position.set((q.x0 + q.x1) / 2 + sx, h / 2, (q.z0 + q.z1) / 2 + sz); _o.scale.set(q.x1 - q.x0, h, q.z1 - q.z0); }
    else { const y0 = q.y0 * (1 - e), h = Math.max(0.001, (q.y1 - q.y0) * (1 - e)); _o.position.set((q.x0 + q.x1) / 2 + sx, y0 + h / 2, (q.z0 + q.z1) / 2 + sz); _o.scale.set(q.x1 - q.x0, h, q.z1 - q.z0); }
    _o.rotation.set(0, 0, 0); _o.updateMatrix(); m.setMatrixAt(q.bi, k >= 1 && q !== rec.base ? ZERO : _o.matrix); m.instanceMatrix.needsUpdate = true;
  }
  /** The fall is over: grey rubble where the building stood, a low slab to walk on and broken pieces lying on it. */
  settle(rec) {
    const g = this.g, D = T.destruct, b = rec.base, m = g.city.blds, st = g.city.bldStyles, col = g.collision;
    for (const q of rec.all) this.placeBox(rec, q, 1);
    m.setColorAt(b.bi, _c.setRGB(b.color[0] * 0.45 + 0.12, b.color[1] * 0.45 + 0.12, b.color[2] * 0.45 + 0.12)); m.instanceColor.needsUpdate = true; st.setX(b.bi, 5); st.needsUpdate = true;
    rec.slab = col.add(b.x0, 0, b.z0, b.x1, D.rubble, b.z1, { kind: 'rubble' });
    const n = clamp(Math.round((b.x1 - b.x0) * (b.z1 - b.z0) / 34), 8, 26);
    for (let i = 0; i < n && this.rubbleN < MAX_RUBBLE; i++) {
      const sx = rand(1.2, 4.2), sy = rand(0.5, 1.3), sz = rand(1.2, 4.2); _o.position.set(rand(b.x0 + 1.5, b.x1 - 1.5), D.rubble + sy * 0.25, rand(b.z0 + 1.5, b.z1 - 1.5)); _o.scale.set(sx, sy, sz); _o.rotation.set(rand(-0.25, 0.25), rand(0, 3.14), rand(-0.25, 0.25)); _o.updateMatrix();
      const f = rand(0.4, 0.75); this.chunks.push({ i: this.rubbleN, x: _o.position.x, y: _o.position.y, z: _o.position.z, sx, sy, sz, r: Math.max(sx, sz) * 0.5, col: [b.color[0] * f, b.color[1] * f, b.color[2] * f], taken: false }); this.rubble.setMatrixAt(this.rubbleN, _o.matrix); this.rubble.setColorAt(this.rubbleN, _c.setRGB(b.color[0] * f, b.color[1] * f, b.color[2] * f)); this.rubbleN++;
    }
    this.rubble.count = this.rubbleN; this.rubble.instanceMatrix.needsUpdate = true; this.rubble.instanceColor.needsUpdate = true;
  }
  update(dt) {
    const g = this.g, D = T.destruct, head = g.rig.head; this.syncCars();
    if (!this.wreckReady && g.city.sedanGeo) { const sg = g.city.sedanGeo([0.5, 0.5, 0.5]); if (sg) { this.husks.geometry = wreckGeometry(sg); this.wreckReady = true; } } if (this.tossed.length) this.tossTick(dt); this.peerHeldTick(dt);
    for (const rec of this.hot) { rec.hot -= dt; const e = rec.proxy; if (e) { e.hp = rec.hp; e.sync(dt); } if (rec.hot <= 0) { if (e) e.bar.visible = e.barFill.visible = false; this.hot.delete(rec); } }
    // falling buildings
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const rec = this.falling[i], b = rec.base; rec.fall += dt / D.fallTime; const k = Math.min(1, rec.fall);
      if (k >= 1) { this.falling.splice(i, 1); this.settle(rec); continue; }
      for (const q of rec.all) this.placeBox(rec, q, k);
      for (let n = 0; n < 3; n++) { const side = Math.random() < 0.5, u = Math.random(), x = side ? (Math.random() < 0.5 ? b.x0 : b.x1) : b.x0 + (b.x1 - b.x0) * u, z = side ? b.z0 + (b.z1 - b.z0) * u : (Math.random() < 0.5 ? b.z0 : b.z1); g.fx.puff(x, rand(0.5, 6), z, (x - (b.x0 + b.x1) / 2) * 0.12, 1.2, (z - (b.z0 + b.z1) / 2) * 0.12, 0x9a9488, 3.2, 2.4, 2.4, 0.5); }
      if (this.dist(rec.box, head) < 60) g.player.shake = Math.max(g.player.shake, 0.35);
    }
    // wrecked cars: a burnt shell for a while, then a new car drives in from the edge of the city
    let hn = 0;
    for (const r of this.cars) {
      if (!r.dead) continue; r.t -= dt; const d = r.d;
      if (!r.noHusk && r.t > D.carRespawn - D.husk && hn < MAX_HUSK) { const left = r.t - (D.carRespawn - D.husk), W = this.wreckReady; _o.position.set(d.x, left < 1 ? -(1 - left) * 1.4 : 0, d.z); _o.rotation.set(W ? 0.02 : 0.04, d.yaw + 0.12 + (r.id % 5 - 2) * 0.05, W ? 0.03 + (r.id % 3) * 0.02 : 0.07); _o.scale.set(1, W ? 1 : 0.82, 1); _o.updateMatrix();
        if (W) { const cc = g.cityData.cars[r.id], pc = cc && cc.color ? cc.color : [0.5, 0.5, 0.5]; this.husks.setColorAt(hn, _c.setRGB(0.55 + pc[0] * 1.1, 0.55 + pc[1] * 1.1, 0.55 + pc[2] * 1.1)); this.husks.instanceColor.needsUpdate = true; }
        this.husks.setMatrixAt(hn++, _o.matrix); if (Math.random() < dt * 3) g.fx.puff(d.x, 1.3, d.z, 0, 1.6, 0, 0x1c1c20, 0.9, 2, 2.2, 0.45); }
      if (r.t <= 0) { const lim = g.city.carLim, nx = d.horiz ? -lim * d.dir : d.x, nz = d.horiz ? d.z : -lim * d.dir; if (Math.hypot(nx - head.x, nz - head.z) < 50) { r.t = 3; continue; }
        d.x = nx; d.z = nz; d.v = d.speed; d.dead = false; r.dead = false; r.noHusk = false; r.hp = r.maxHp; if (r.proxy) r.proxy.alive = true; this.count.respawned++; }
    }
    if (hn !== this.husks.count || hn) { this.husks.count = hn; this.husks.instanceMatrix.needsUpdate = true; }
  }
}
