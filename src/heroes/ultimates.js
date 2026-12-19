// Ultimates (hold Y when the meter is full) and passives for roster heroes.
// ULTS[t](H, u) -> live object or null. PASSIVES[t] = hooks the hero calls: dmg, hit, hurt, tick, regen, lethal, launch, impact, melee, energy.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { el, SPECIALS, aimDir, aimPoint, groundUnder, handOrigin } from './abilities.js';
import { Strikes, Vortex, Channel, Orbit, Ally, Wave, strike, glowMat } from './powers.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
class Fortress {
  constructor(H, u) { const g = H.g; this.H = H; this.u = u; this.t = u.dur || 8; this.r = u.radius || 8; this.c = g.player.c.clone(); this.c.y = g.player.floorY;
    this.m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), glowMat(H.pal.glow, 0.13, THREE.DoubleSide)); this.w = new THREE.Mesh(this.m.geometry, glowMat(H.pal.glow, 0.5)); this.w.material = this.w.material.clone(); this.w.material.wireframe = true;
    for (const m of [this.m, this.w]) { m.scale.setScalar(this.r); m.position.copy(this.c); m.frustumCulled = false; m.renderOrder = 18; g.scene.add(m); }
    g.sfx.play('confirm', this.c, 1, 0.5); g.fx.ring(this.c, Y, H.pal.glow, this.r, 0.6); H.inFortress = 0; }
  update(dt) { const H = this.H, g = H.g; this.t -= dt; if (this.t <= 0) return false; const k = 1 + Math.sin(g.time * 3) * 0.01; this.m.scale.setScalar(this.r * k); this.w.scale.setScalar(this.r * k); this.w.rotation.y += dt * 0.2;
    H.inFortress = g.player.c.distanceTo(this.c) < this.r ? 0.8 : 0;
    g.projectiles.near(this.c, this.r + 1.5, 'e', (s) => { if (s.p.distanceTo(this.c) > this.r + 0.4) return; _n.copy(s.p).sub(this.c).normalize(); if (s.v.dot(_n) > 0) return; g.fx.burst(s.p, H.pal.glow, 6, 3, 0.05, 0.25); g.projectiles.reflect(s, _a.copy(s.v).multiplyScalar(-1.2), 1.6); H.blocked && H.blocked(s.dmg || 8); });
    return true; }
  end() { for (const m of [this.m, this.w]) m.parent && m.parent.remove(m); this.H.inFortress = 0; }
}
const Y = new THREE.Vector3(0, 1, 0);
const live = (u, end) => ({ update: u, end: end || (() => {}) });
function enemiesNear(H, r) { const out = []; const c = H.g.player.c; for (const e of H.g.enemies.list) if (e.alive && e.pos.distanceTo(c) < r) out.push(e); out.sort((a, b) => a.pos.distanceTo(c) - b.pos.distanceTo(c)); return out; }
function noTargets(H) { H.g.hud && H.g.hud.toast('NO TARGETS IN RANGE', 0xff6b6b, 0.9); }

export const ULTS = {
  /** Lightning (or fire, ice...) keeps striking enemies around you. */
  storm(H, u) { const E = el(u.el || 'storm'); let t = u.dur || 6, k = 0; H.g.player.invuln = Math.max(H.g.player.invuln, 1);
    return live((dt) => { t -= dt; k -= dt; if (k <= 0) { k = u.rate || 0.22; const list = enemiesNear(H, u.radius || 32); if (list.length) { const e = list[Math.floor(Math.random() * Math.min(list.length, 6))]; const top = _a.copy(e.pos).setY(e.pos.y + 30); H.g.fx.flashBeam(top, e.pos, 0.12, E.hex, 0.18); H.g.fx.flashBeam(top, e.pos, 0.04, 0xffffff, 0.12); H.g.sfx.play(E.sfx || 'zap', e.pos, 0.8); strike(H, e, (u.dmg || 45) * H.pow(u), e.pos, E); H.g.fx.burst(e.pos, E.hex, 10, 5, 0.08, 0.3); } } return t > 0; }); },
  /** One enormous blast (and an aftershock) all around you. */
  cataclysm(H, u) { const g = H.g; SPECIALS.nova(H, { ...u, dmg: u.dmg || 160, radius: u.radius || 18, knock: 18, lift: u.lift !== false }); g.player.invuln = Math.max(g.player.invuln, 1.2); g.player.shake = 1; let t = 0.8;
    return live((dt) => { t -= dt; if (t <= 0) { SPECIALS.nova(H, { ...u, dmg: (u.dmg || 160) * 0.5, radius: (u.radius || 18) * 1.3, knock: 10 }); return false; } return true; }); },
  /** Homing shots at every enemy around you. */
  barrage(H, u) { const list = enemiesNear(H, u.range || 85); if (!list.length) { noTargets(H); return null; } let n = u.count || 16, t = 0, i = 0;
    return live((dt) => { t -= dt; while (t <= 0 && n > 0) { t += (u.dur || 2) / (u.count || 16); n--; const e = list[i++ % list.length]; const hand = i % 2; const o = handOrigin(H, hand, _a); _b.copy(H.g.rig.hands[hand].dir).addScaledVector(Y, 0.4).normalize();
      H.g.projectiles.fire({ kind: u.kind || 'missile', pos: o, vel: _b.multiplyScalar(40), dmg: (u.dmg || 40) * H.pow(u), aoe: u.aoe ?? 3, life: 3, hex: el(u.el).hex, home: e.alive ? e : null, homeTurn: 5, knock: 6 }); H.g.sfx.play('missile', o, 0.4); } return n > 0; }); },
  /** Transform: double damage, faster, tougher, glowing giant fists. */
  avatar(H, u) { const g = H.g; H.addBuff({ dur: u.dur || 9, dmg: u.dmg ?? 1, speed: u.speed ?? 0.5, armor: u.armor ?? 0.5, rate: 0.5, hex: el(u.el).hex, big: true }); g.player.invuln = Math.max(g.player.invuln, 1.5); SPECIALS.nova(H, { ...u, dmg: 60, radius: 8, knock: 14 }); g.player.heal(g.player.maxHp * 0.3); return null; },
  /** A huge beam from both hands held together. */
  megabeam(H, u) { H.g.player.invuln = Math.max(H.g.player.invuln, 1); return new Channel(H, { ...u, dur: u.dur || 4, dps: u.dps || 230, width: u.width || 0.9, range: 130, hex: el(u.el).hex, el: el(u.el) }, u.from || 'both', 1); },
  /** A collapsing gravity well where you point. */
  blackhole(H, u) { const o = handOrigin(H, 1, new THREE.Vector3()), at = aimPoint(H, o, aimDir(H, 1, 10, 60, _b), u.range || 40, new THREE.Vector3()); return new Vortex(H, { ...u, dur: u.dur || 6, radius: u.radius || 16, dps: u.dps || 70, force: u.force || 14, burst: u.burst || 220, hex: el(u.el || 'void').hex, el: el(u.el || 'void') }, at); },
  /** Everything around you freezes in time. */
  timestop(H, u) { const g = H.g; let n = 0; g.enemies.inRadius(g.player.c, u.radius || 45, (e) => { e.applyStatus('freeze', u.dur || 5, 0); e.applyStatus('mark', u.dur || 5, 0.3); n++; }); g.projectiles.clearAll('e'); g.fx.ring(g.player.c, Y, 0xbfe6ff, u.radius || 45, 1); g.fx.flash(g.player.c, 0xffffff, 8, 0.3); g.sfx.play('charge', null, 1, 0.4); if (!n) noTargets(H); return null; },
  /** Many sky strikes around where you point. */
  meteorshower(H, u) { const o = handOrigin(H, 1, new THREE.Vector3()), at = groundUnder(H, aimPoint(H, o, aimDir(H, 1, 10, 80, _b), 80, new THREE.Vector3())); const items = []; const n = u.count || 14;
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (u.spread || 26); items.push({ t: 0.6 + (u.dur || 4) * k / n, at: at.clone().add(_a.set(Math.cos(a) * d, 0, Math.sin(a) * d)), dmg: (u.dmg || 80) * H.pow(u), r: u.radius || 5, style: u.style || 'meteor' }); }
    return new Strikes(H, { hex: el(u.el || 'fire').hex, el: el(u.el || 'fire') }, items); },
  /** A squad of summoned allies. */
  army(H, u) { return SPECIALS.summon(H, { ...u, count: u.count || 4, dur: u.dur || 18, dmg: u.dmg || 16 }, { o: H.g.player.c, d: H.g.rig.headDir, hand: 1 }); },
  /** Leap from enemy to enemy, slamming each one. */
  rampage(H, u) { const list = enemiesNear(H, u.range || 45).slice(0, u.targets || 6); if (!list.length) { noTargets(H); return null; } const g = H.g, P = g.player; let i = 0, t = 0.15; P.invuln = Math.max(P.invuln, list.length * 0.45 + 1);
    return live((dt) => { t -= dt; if (t > 0) return true; t = 0.42; const e = list[i++]; if (e && e.alive) { _a.copy(e.pos).sub(P.c); _a.y += 2; g.rig.moveBy(_a.x, _a.y, _a.z); P.c.add(_a); g.rig.resetTracking(); P.clearContacts(); P.vel.set(0, -6, 0); H.landingBlast({ dmg: u.dmg || 110, radius: u.radius || 5, el: u.el }, u); } return i < list.length; }); },
  /** Strike every nearby enemy at blinding speed. */
  blitz(H, u) { const list = enemiesNear(H, u.range || 45).slice(0, u.targets || 8); if (!list.length) { noTargets(H); return null; } const g = H.g, E = el(u.el || 'storm'); let i = 0, t = 0.12; g.slowmo(0.35, 1.6); g.player.invuln = Math.max(g.player.invuln, 2);
    return live((dt) => { t -= dt; if (t > 0) return true; t = 0.07; const e = list[i++]; if (e && e.alive) { g.fx.flashBeam(g.player.c, e.pos, 0.06, E.hex, 0.3); g.fx.explosion(e.pos, 1.6, E.hex); strike(H, e, (u.dmg || 90) * H.pow(u), e.pos, E, { knock: _a.copy(e.pos).sub(g.player.c).normalize().multiplyScalar(10) }); g.sfx.play('hit', e.pos, 0.9); } return i < list.length; }); },
  /** Mark every enemy in sight, then strike them all at once. */
  judgement(H, u) { const list = enemiesNear(H, u.radius || 45); if (!list.length) { noTargets(H); return null; } const E = el(u.el || 'light'); for (const e of list) { e.applyStatus('mark', 3, 0.3); H.g.fx.ring(e.pos, Y, E.hex, 1.6, 0.8); }
    return new Strikes(H, { hex: E.hex, el: E }, list.map((e, k) => ({ t: (u.delay || 1.3) + k * 0.05, at: e.pos.clone(), dmg: (u.dmg || 140) * H.pow(u), r: 2.2, style: 'bolt' }))); },
  /** A wall of water (or earth, or fire) rolling forward. */
  tsunami(H, u) { const g = H.g, c = groundUnder(H, g.player.c, new THREE.Vector3()), d = _a.copy(g.rig.headDir).setY(0).normalize(), r = _b.set(-d.z, 0, d.x); const waves = [];
    for (let k = -2; k <= 2; k++) waves.push(new Wave(H, { dmg: u.dmg || 120, width: 3.2, range: u.range || 50, speed: u.speed || 28, hex: el(u.el || 'water').hex, el: el(u.el || 'water'), slot: 0, ult: true }, c.clone().addScaledVector(r, k * 3.5), d));
    return live((dt) => { let any = false; for (const w of waves) if (!w.done) { if (w.update(dt)) any = true; else w.done = true; } return any; }); },
  /** Pulse after pulse of fire around you. */
  inferno(H, u) { let n = u.pulses || 4, t = 0; H.g.player.invuln = Math.max(H.g.player.invuln, 1); return live((dt) => { t -= dt; if (t <= 0 && n > 0) { t = 0.55; n--; SPECIALS.nova(H, { ...u, dmg: u.dmg || 70, radius: u.radius || 10, knock: 9 }); } return n > 0; }); },
  /** A storm of blades around you. */
  bladestorm(H, u) { return new Orbit(H, { ...u, count: u.count || 8, radius: u.radius || 2.4, dur: u.dur || 8, dmg: u.dmg || 30, hex: el(u.el || 'metal').hex, el: el(u.el) }); },

  /** Earthshatter: leap high, then come down like a meteor; the landing levels everything around you, with an aftershock. */
  worldbreaker(H, u) { const g = H.g, P = g.player; P.clearContacts(); P.vel.set(P.vel.x * 0.3, 15, P.vel.z * 0.3); P.invuln = Math.max(P.invuln, 3);
    g.sfx.play('roar', P.c, 1, 0.7); g.fx.burst(P.c, el(u.el || 'earth').hex, 24, 6, 0.1, 0.5); let t = 0, down = false, after = -1;
    return live((dt) => { t += dt; if (!down && (P.vel.y < 2 || t > 0.9)) { down = true; P.vel.y = -42; H.landing = { dmg: u.dmg || 230, radius: u.radius || 22, el: u.el || 'earth', a: H.ult, huge: true }; }
      if (down && !H.landing && after < 0) { after = 0.45; g.fx.debrisAt(P.c, 0x8a7a6a, 26, 14); P.shake = Math.max(P.shake, 1.2); }
      if (after > 0) { after -= dt; if (after <= 0) { const c = _a.set(P.c.x, P.floorY + 0.2, P.c.z); g.fx.ring(c, Y, 0xff8a3d, (u.radius || 22) * 1.15, 0.7); g.sfx.play('stomp', c, 1.2, 0.6); g.enemies.inRadius(c, (u.radius || 22) * 1.15, (e) => { strike(H, e, (u.dmg || 230) * 0.35 * H.pow(u), c, el(u.el || 'earth'), { knock: _b.copy(e.pos).sub(c).setY(2).normalize().multiplyScalar(10) }); }); return false; } }
      return t < 5; }); },
  /** Bastion: a golden dome where you stand. Enemy shots that reach it fly back at their owners; people inside take far less damage. */
  fortress(H, u) { return new Fortress(H, u); },};
export const ULT_TEXT = {
  worldbreaker: 'Leap and crash down: a huge quake, then an aftershock', fortress: 'Dome that throws enemy shots back; allies inside take 80% less damage',
  storm: 'Strikes keep raining on nearby enemies', cataclysm: 'Huge blast and aftershock around you', barrage: 'Homing barrage at every enemy around', avatar: 'Transform: double damage, speed and toughness',
  megabeam: 'Massive two-hand beam', blackhole: 'Black hole where you point', timestop: 'Freeze time around you', meteorshower: 'Sky strikes over a wide area', army: 'Summon a squad of allies',
  rampage: 'Leap from enemy to enemy, slamming each', blitz: 'Hit every nearby enemy at blinding speed', judgement: 'Mark all enemies, then strike them at once', tsunami: 'Giant wave rolls forward', inferno: 'Pulses of fire around you', bladestorm: 'A storm of blades around you',
};

const pulse = (H, hex) => { H.g.fx.burst(H.g.player.c, hex, 8, 2, 0.06, 0.3); };
export const PASSIVES = {
  charged: { text: 'Each hit adds a lightning charge (+8% damage, up to 5); a full charge makes your next hammer hit chain to 3 enemies', hit: (H, p) => { p.n = Math.min(5, (p.n || 0) + 1); p.t = H.g.time; if (p.n === 5 && !p.full) { p.full = true; H.g.sfx.play('charge', null, 0.6, 1.4); H.g.input.pulse(H.basic && H.basic.hand === 0 ? 0 : 1, 0.8, 80); } },
    dmg: (H, p) => 1 + 0.08 * (p.n || 0), tick: (H, p) => { if (p.n && H.g.time - p.t > 5) { p.n = 0; p.full = false; } if (p.n && Math.random() < p.n * 0.06) { const w = H.g.rig.hands[H.basic && H.basic.hand === 0 ? 0 : 1]; if (w.present) H.g.fx.sparkAt(w.pos.x, w.pos.y, w.pos.z, (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, 0xa8dcff, 0.05, 0.2, 0, 1); } } },
  fury: { text: 'Damage you deal and damage you take build rage: up to +50% strength, cooling off after a few quiet seconds', hurt: (H, p, d) => { p.rage = Math.min(100, (p.rage || 0) + d * 1.2); p.t = H.g.time; return d; },
    hit: (H, p, e, dealt) => { p.rage = Math.min(100, (p.rage || 0) + dealt * 0.12); p.t = H.g.time; },
    dmg: (H, p) => 1 + (p.rage || 0) / 200, tick: (H, p, dt) => { if (p.rage > 0 && H.g.time - (p.t || 0) > 3) p.rage = Math.max(0, p.rage - 6 * dt); } },
  blockcharge: { text: 'Blocking attacks builds defensive energy; when it is full your next Shield Strike, Rush or throw hits twice as hard and stuns' },
  explosive: { text: 'Staff hits in a row build explosive energy, up to 5: +12% damage and a bigger blast for each. A hit in rhythm (0.35 to 0.95 s after the last) is a timed hit: +50%' },
  momentum: { text: 'Heals 7% of the damage you deal, up to 8 health a second. Claw hits in a row also build momentum, up to 10: +6% damage and faster slashes for each' },
  regenerate: { text: 'Always healing, even in the middle of a fight', tick: (H, p, dt) => { const P = H.g.player; if (!P.dead && P.hp < P.maxHp) P.hp = Math.min(P.maxHp, P.hp + 2.6 * dt); } },
  speedDmg: { text: 'Hits harder the faster you move (+1.5% per m/s)', dmg: (H) => 1 + Math.min(0.45, H.g.player.speed * 0.015) },
  airDmg: { text: '+25% damage while airborne', dmg: (H) => (H.g.player.grounded || H.g.player.planted ? 1 : 1.25) },
  berserk: { text: '+50% damage below 35% health', dmg: (H) => (H.g.player.hp < H.g.player.maxHp * 0.35 ? 1.5 : 1) },
  regen: { text: 'Heals 2.5x faster', regen: () => 2.5 },
  lifesteal: { text: 'Heals 6% of the damage you deal', hit: (H, p, e, d) => H.g.player.heal(d * 0.06) },
  thorns: { text: 'Getting hit releases a burst that hurts nearby enemies', hurt: (H, p, d) => { if (H.g.time > (p.cd || 0)) { p.cd = H.g.time + 1; SPECIALS.nova(H, { dmg: 18, radius: 3.5, knock: 6, el: H.def.u.el, slot: 0 }); } return d; } },
  armor: { text: 'Takes 15% less damage', hurt: (H, p, d) => d * 0.85 },
  evade: { text: '25% chance to dodge a hit completely', hurt: (H, p, d) => { if (Math.random() < 0.25) { H.g.fx.number(H.g.rig.head.clone().addScaledVector(H.g.rig.headDir, 1.2), 'DODGE', 0x9fe8ff, 0.3); return 0; } return d; } },
  charge: { text: 'Ultimate charges 35% faster', init: (H) => { H.mods.charge = (H.mods.charge || 0) + 0.35; } },
  secondWind: { text: 'Once per mission, survive a deadly hit with 30% health', lethal: (H, p) => { if (p.used) return false; p.used = true; H.g.player.hp = H.g.player.maxHp * 0.3; H.g.player.invuln = 2; H.g.hud && H.g.hud.toast('SECOND WIND', 0x6dffa0, 1.2); return true; } },
  static: { text: 'Every 5th hit arcs to nearby enemies', hit: (H, p, e) => { p.n = (p.n || 0) + 1; if (p.n % 5 === 0 && e.alive) { const o = H.g.enemies.nearest(e.pos, 12, (x) => x !== e); if (o) { H.g.fx.flashBeam(e.pos, o.pos, 0.04, 0xfff27a, 0.2); strike(H, o, 20 * H.dmgMul(), o.pos, el('storm')); } } } },
  igniteHits: { text: 'Your hits set enemies on fire', hit: (H, p, e) => e.alive && e.applyStatus('burn', 2, 5 * H.dmgMul()) },
  frostHits: { text: 'Your hits chill enemies (slower)', hit: (H, p, e) => e.alive && e.applyStatus('slow', 2, 0.4) },
  venomHits: { text: 'Your hits poison enemies', hit: (H, p, e) => e.alive && e.applyStatus('poison', 3, 5 * H.dmgMul()) },
  markHits: { text: 'Your hits mark enemies (+15% damage taken)', hit: (H, p, e) => e.alive && e.applyStatus('mark', 3, 0.15) },
  heavy: { text: 'Punches +25%; landing hard sends out a shockwave', melee: () => 1.25, impact: (H, p, v, ny) => { if (ny > 0.5 && v > 15 && H.g.time > (p.cd || 0)) { p.cd = H.g.time + 1.5; H.landingBlast({ dmg: 20 + v * 1.5, radius: 3 + v * 0.12 }, { slot: 0 }); } } },
  fleet: { text: 'Movement powers 15% stronger', speed: () => 1.15 },
  battery: { text: 'Energy refills 40% faster', energy: () => 1.4 },
  stealthy: { text: 'Hidden from enemies while moving slowly on the ground', hidden: (H) => H.g.player.speed < 2.2 && H.g.player.grounded },
  momentumShield: { text: 'Takes 30% less damage while moving faster than 10 m/s', hurt: (H, p, d) => (H.g.player.speed > 10 ? d * 0.7 : d) },
  glider: { text: 'Hold both grips in the air to fall slowly', physics: (H) => { const P = H.g.player, inp = H.g.input; if (!P.grounded && !P.planted && inp.left.gripHeld && inp.right.gripHeld && P.handFree(0) && P.handFree(1) && P.vel.y < -3) { P.vel.y = Math.max(P.vel.y, -3); } } },
  adrenaline: { text: 'Each defeated enemy restores 15 energy', hit: (H, p, e) => { if (!e.alive) H.g.player.energy = Math.min(H.g.player.maxEnergy, H.g.player.energy + 15); } },
  rage: { text: 'Taking damage charges your ultimate', hurt: (H, p, d) => { H.g.player.addUlt(d * 0.3); return d; } },
  kinetic: { text: 'After a hand launch, your next hit within 1.5 s deals +60%', launch: (H, p, v) => { if (v > 5) { p.until = H.g.time + 1.5; pulse(H, 0xffffff); } }, dmg: (H, p) => (H.g.time < (p.until || 0) ? 1.6 : 1), hit: (H, p) => { p.until = 0; } },
};
