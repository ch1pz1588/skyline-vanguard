// The mirror at HQ. You never see your own body in first person, so this is where you see your hero: stand in front of it and your
// reflection stands in it, moving as you move, with your hands where your hands are.
//
// It is not a second render of the world (that would cost a whole extra frame on a headset). The "reflection" is one more copy of your
// avatar, posed from your real head and hand positions exactly as another player would see you, and then drawn through a mirror
// transform: everything under `root` is flipped across the glass. So it is a true mirror image: raise your right hand and the hand on
// the right of the glass goes up; the hammer in your right hand is on that side too. Behind the frame is a plain booth for it to stand
// in. The copy is only built and drawn while you stand in front of the glass.
import * as THREE from 'three';
import { HEROES } from '../data/heroes.js';
import { Save } from '../core/save.js';
import { makeAvatar } from '../heroes/avatar.js';
import { HUB_SPAWN } from '../ui/hub.js';
import { propsOf } from '../net/net.js';

export const MIRROR = { x: HUB_SPAWN.x + 4.6, z: HUB_SPAWN.z + 0.9, w: 2.1, h: 2.35, deep: 3.5, reach: 3.3 }; // where it stands on the HQ roof (to your right as you arrive, facing back at you), its size, how far away it still shows you
const _n = new THREE.Vector3(), _a = new THREE.Vector3(), _f = new THREE.Vector3();

export class Mirror {
  constructor(g) {
    this.g = g; const y = HUB_SPAWN.y, M = MIRROR; this.c = new THREE.Vector3(M.x, y, M.z);
    this.n = new THREE.Vector3(-1, 0, 0); this.t = new THREE.Vector3(0, 0, 1); // n: out of the glass towards you (it faces west, back at the middle of the roof); t: along it
    const G = this.group = new THREE.Group(); G.name = 'mirror'; G.position.copy(this.c); G.rotation.y = Math.atan2(this.n.x, this.n.z); g.scene.add(G); // local +Z = out of the glass
    const dark = new THREE.MeshLambertMaterial({ color: 0x1a2247 }), gold = new THREE.MeshBasicMaterial({ color: 0xffd24a, fog: false }), box = (w, h, d, m, x, yy, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, yy, z); G.add(b); return b; };
    // the frame
    box(0.16, M.h + 0.2, 0.2, dark, -M.w / 2 - 0.08, M.h / 2 + 0.05, 0); box(0.16, M.h + 0.2, 0.2, dark, M.w / 2 + 0.08, M.h / 2 + 0.05, 0); box(M.w + 0.32, 0.18, 0.2, dark, 0, M.h + 0.14, 0);
    box(M.w + 0.32, 0.05, 0.22, gold, 0, M.h + 0.255, 0); box(0.04, M.h, 0.22, gold, -M.w / 2 - 0.005, M.h / 2 + 0.05, 0.005); box(0.04, M.h, 0.22, gold, M.w / 2 + 0.005, M.h / 2 + 0.05, 0.005);
    // the booth behind the glass: seen only from inside (through the frame); plain dark walls outside
    const inside = new THREE.Mesh(new THREE.BoxGeometry(M.w, M.h, M.deep), [0x33466f, 0x33466f, 0x3c5180, 0x0c1226, 0x2a3a5e, 0x2a3a5e].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide }))); inside.position.set(0, M.h / 2 + 0.05, -M.deep / 2); G.add(inside);
    const wall = (w, h, x, yy, z, ry, rx = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dark); p.position.set(x, yy, z); p.rotation.set(rx, ry, 0); G.add(p); };
    wall(M.deep, M.h, -M.w / 2 - 0.01, M.h / 2 + 0.05, -M.deep / 2, -Math.PI / 2); wall(M.deep, M.h, M.w / 2 + 0.01, M.h / 2 + 0.05, -M.deep / 2, Math.PI / 2); wall(M.w, M.h, 0, M.h / 2 + 0.05, -M.deep - 0.01, Math.PI); wall(M.w, M.deep, 0, M.h + 0.06, -M.deep / 2, 0, -Math.PI / 2);
    // a ring of light on the booth floor where the pavilion's ring would be reflected, and the glass itself: a faint sheen with two streaks
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 40), new THREE.MeshBasicMaterial({ color: 0x5cd6ff, side: THREE.DoubleSide, fog: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.07, -1.5); G.add(ring);
    const sheen = new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.07, depthWrite: false, fog: false, side: THREE.DoubleSide }), glass = new THREE.Mesh(new THREE.PlaneGeometry(M.w, M.h), sheen); glass.position.set(0, M.h / 2 + 0.05, 0.004); glass.renderOrder = 6; G.add(glass);
    for (const [x, w] of [[-0.45, 0.16], [-0.2, 0.05]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, M.h * 1.25), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false, fog: false })); s.position.set(x, M.h / 2 + 0.05, 0.006); s.rotation.z = -0.5; s.renderOrder = 7; s.scale.y = 0.62; G.add(s); }
    // everything under root is drawn flipped across the glass
    const R = this.root = new THREE.Group(); R.name = 'reflection'; R.matrixAutoUpdate = false; g.scene.add(R); const n = this.n, d = 2 * this.c.dot(n);
    this.flip = new THREE.Matrix4().set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, d * n.x, -2 * n.y * n.x, 1 - 2 * n.y * n.y, -2 * n.y * n.z, d * n.y, -2 * n.z * n.x, -2 * n.z * n.y, 1 - 2 * n.z * n.z, d * n.z, 0, 0, 0, 1);
    this.avatar = null; this.key = ''; this.showing = false; this.curls = { L: [0, 0, 0, 0, 0], R: [0, 0, 0, 0, 0] }; this.spread = { L: 0.4, R: 0.4 };
    // you cannot walk through it: the frame and the booth are solid
    g.collision && g.collision.add(M.x - 0.1, y, M.z - M.w / 2 - 0.18, M.x + M.deep + 0.05, y + M.h + 0.3, M.z + M.w / 2 + 0.18, { kind: 'prop' });
  }
  /** Is this point in front of the glass, close enough and between the frame's sides? (out: how far in front) */
  inFront(p) { const M = MIRROR, d = _a.copy(p).sub(this.c).dot(this.n), lat = _a.copy(p).sub(this.c).dot(this.t); return d > 0.25 && d < M.reach && Math.abs(lat) < M.w / 2 + 0.5; }
  drop() { if (this.avatar) { this.root.remove(this.avatar.group); this.avatar.dispose(); this.avatar = null; this.key = ''; } this.showing = false; }
  update(dt) {
    const g = this.g, H = g.hero, rig = g.rig, show = g.mode === 'world' && !!H && !g.player.dead && g.atHQ() && this.inFront(rig.head);
    if (!show) { if (this.avatar) { this.avatar.group.visible = false; this.away = (this.away || 0) + dt; if (this.away > 20) this.drop(); } this.showing = false; return; } // (kept for a little while after you walk off, then let go)
    this.away = 0; const id = H.id, h = Save.hero(id), D = HEROES[id], pal = D.palettes[h.palette] || D.palettes[0], cos = Save.data.monkey, key = id + ':' + h.palette + ':' + (id === 'monkey' ? JSON.stringify(cos) : '');
    if (key !== this.key) { this.drop(); this.avatar = makeAvatar(id, pal, { cos }); this.key = key; this.root.add(this.avatar.group); }
    const av = this.avatar; av.group.visible = true; this.showing = true; { const sz = rig.size || 1; if (av.body.scale !== sz) av.body.setScale(sz); } // (0.27.4: the size you really are: Gamma Breaker is 3, 4 in Overload)
    // pose it where you really are (the mirror transform must be off while its arms are solved), then flip it into the glass
    this.root.matrix.identity(); this.root.updateMatrixWorld(true);
    const l = rig.hands[0], r = rig.hands[1], yaw = Math.atan2(-rig.headDir.x, -rig.headDir.z), P = g.player;
    for (let i = 0; i < 2; i++) { const hd = H.hands && H.hands[i], k = i ? 'R' : 'L'; if (hd) { for (let j = 0; j < 5; j++) this.curls[k][j] = hd.curls[j]; this.spread[k] = hd.spread ?? 0.4; } }
    const bits = propsOf(H), props = av.body.props; if (props.hammer) props.hammer.visible = !(bits & 1); if (props.shield) props.shield.visible = !(bits & 2); if (props.blaze) props.blaze.visible = !!(bits & 4); if (props.limiter) { props.limiter.visible = !(bits & 4); props.limiter.userData.glow.material.opacity = Math.min(1, (H.heat || 0) * 0.9); } // (Redline: the plate off, the core blazing; its louvres glow with the heat)
    av.showHeld(H.heldBits ? H.heldBits() : 0); // (0.28.1: what is in your hands is in the reflection's hands too)
    av.pose(rig.head, yaw, l.present ? P.handVis(0) : null, l.present ? l.quat : null, r.present ? P.handVis(1) : null, r.present ? r.quat : null, { vel: P.vel, curls: this.curls, spread: this.spread, dt, air: !P.grounded && P.vel.length() > 3 });
    this.root.matrix.copy(this.flip); this.root.updateMatrixWorld(true);
  }
}
