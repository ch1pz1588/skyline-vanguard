// Characters for everyone else to see: squad mates, the HQ pedestal, spirit ghosts. Floating busts built by heroes/rig.js from each
// hero's `look` string (data/heroes.js), for example 'storm cape:short sh:pads emb:anvil glove:gauntlet held:hammer bulk:1.25':
// first word = head (runner hood, aether, storm, golem, knight, boar, or a plain mask); acc = head accessory; cape; sh = shoulders;
// emb = chest emblem; glove = glove style (also what you see on your own hands); bulk = body size; lines = glowing suit lines.
// pat = which armour plates take the trim colour.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HEROES } from '../data/heroes.js';
import { buildBody, specFor, shade, mix, SKIN_TONES, MONKEY_ACC, ghostMaterial, silhouetteMaterial, charMaterial } from './rig.js';
import { attachHeld, showHeld, disposeHeld } from './heldprops.js';

export function hashId(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const EMB = new Map();
export function emblemGeo(type) {
  if (EMB.has(type)) return EMB.get(type); const s = new THREE.Shape(), r = 0.06; let geo;
  const poly = (pts) => { s.moveTo(pts[0][0] * r, pts[0][1] * r); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0] * r, pts[i][1] * r); s.closePath(); return new THREE.ShapeGeometry(s); };
  switch (type) {
    case 'diamond': geo = new THREE.CircleGeometry(r, 4); break; case 'triangle': geo = new THREE.CircleGeometry(r, 3).rotateZ(Math.PI / 2); break; case 'hex': geo = new THREE.CircleGeometry(r, 6); break;
    case 'ring': geo = new THREE.RingGeometry(r * 0.6, r, 24); break; case 'eye': geo = new THREE.CircleGeometry(r, 20).scale(1.4, 0.6, 1); break;
    case 'star': { const p = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? 0.45 : 1; p.push([Math.cos(a) * k, Math.sin(a) * k]); } geo = poly(p); break; }
    case 'bolt': geo = poly([[0.2, 1], [-0.5, -0.05], [0, -0.05], [-0.2, -1], [0.5, 0.15], [0, 0.15]]); break;
    case 'chevron': geo = poly([[-1, 0.5], [0, -0.3], [1, 0.5], [1, 0.05], [0, -0.75], [-1, 0.05]]); break;
    case 'cross': geo = poly([[-0.25, 1], [0.25, 1], [0.25, 0.25], [1, 0.25], [1, -0.25], [0.25, -0.25], [0.25, -1], [-0.25, -1], [-0.25, -0.25], [-1, -0.25], [-1, 0.25], [-0.25, 0.25]]); break;
    case 'wave': geo = poly([[-1, -0.2], [-0.5, 0.4], [0, -0.2], [0.5, 0.4], [1, -0.2], [1, -0.6], [0.5, 0], [0, -0.6], [-0.5, 0], [-1, -0.6]]); break;
    case 'flame': geo = poly([[0, 1], [0.35, 0.3], [0.6, 0.5], [0.55, -0.5], [0, -1], [-0.55, -0.5], [-0.6, 0.5], [-0.35, 0.3]]); break;
    case 'leaf': geo = poly([[0, 1], [0.55, 0.2], [0.35, -0.6], [0, -1], [-0.35, -0.6], [-0.55, 0.2]]); break;
    case 'crescent': { s.absarc(0, 0, r, Math.PI * 0.25, Math.PI * 1.75, false); s.absarc(r * 0.45, 0, r * 0.8, Math.PI * 1.6, Math.PI * 0.4, true); geo = new THREE.ShapeGeometry(s); break; }
    case 'knot': { const a = new THREE.Shape(); const h1 = new THREE.Path(), h2 = new THREE.Path(); s.absellipse(-r * 0.42, 0, r * 0.62, r * 0.82, 0, Math.PI * 2, false); h1.absellipse(-r * 0.42, 0, r * 0.3, r * 0.5, 0, Math.PI * 2, true); s.holes.push(h1);
      a.absellipse(r * 0.42, 0, r * 0.62, r * 0.82, 0, Math.PI * 2, false); h2.absellipse(r * 0.42, 0, r * 0.3, r * 0.5, 0, Math.PI * 2, true); a.holes.push(h2); geo = mergeGeometries([new THREE.ShapeGeometry(s, 16), new THREE.ShapeGeometry(a, 16)]); break; }
    case 'hexcore': { const hx = (k) => { const q = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + i * Math.PI / 3; q.push([Math.cos(a) * k * r, Math.sin(a) * k * r]); } return q; }; // a hexagonal core: a ring and a centre
      const o = hx(1), hi = hx(0.64), c = hx(0.38); s.moveTo(o[0][0], o[0][1]); for (const q of o.slice(1)) s.lineTo(q[0], q[1]); s.closePath(); const hole = new THREE.Path(); hole.moveTo(hi[0][0], hi[0][1]); for (const q of hi.slice(1)) hole.lineTo(q[0], q[1]); hole.closePath(); s.holes.push(hole);
      const cs = new THREE.Shape(); cs.moveTo(c[0][0], c[0][1]); for (const q of c.slice(1)) cs.lineTo(q[0], q[1]); cs.closePath(); geo = mergeGeometries([new THREE.ShapeGeometry(s), new THREE.ShapeGeometry(cs)]); break; }
    case 'wing': geo = poly([[0, -0.35], [0.35, 0.05], [1.05, 0.4], [0.75, -0.05], [1.0, -0.15], [0.45, -0.45], [0, -0.85], [-0.45, -0.45], [-1.0, -0.15], [-0.75, -0.05], [-1.05, 0.4], [-0.35, 0.05]]); break;
    case 'mjolnir': geo = poly([[-0.12, 0.95], [0.12, 0.95], [0.12, 0.1], [0.45, 0.05], [0.95, -0.9], [0, -0.72], [-0.95, -0.9], [-0.45, 0.05], [-0.12, 0.1]]); break; // a Norse hammer amulet
    case 'anvil': geo = poly([[-1, 0.55], [0.75, 0.55], [1.05, 0.3], [0.45, 0.15], [0.3, -0.2], [0.55, -0.55], [-0.55, -0.55], [-0.3, -0.2], [-0.4, 0.15], [-1, 0.25]]); break;
    case 'quake': geo = poly([[-0.1, 1], [0.25, 0.35], [-0.05, 0.1], [0.4, -0.45], [0.15, -1], [-0.1, -0.4], [0.12, -0.15], [-0.35, 0.3]]); break;
    case 'crest': geo = poly([[-0.8, 0.85], [0.8, 0.85], [0.8, 0.0], [0.5, -0.55], [0, -1], [-0.5, -0.55], [-0.8, 0.0]]); break;
    case 'fang': { const mk = (sx) => { const sh = new THREE.Shape(), q = [[0.12, 0.85], [0.72, 0.85], [0.6, 0.1], [0.36, -0.95], [0.2, 0.05]]; sh.moveTo(q[0][0] * r * sx, q[0][1] * r); for (let i = 1; i < q.length; i++) sh.lineTo(q[i][0] * r * sx, q[i][1] * r); sh.closePath(); return new THREE.ShapeGeometry(sh); }; geo = mergeGeometries([mk(1), mk(-1)]); break; }
    default: geo = new THREE.CircleGeometry(r, 24);
  }
  EMB.set(type, geo); return geo;
}
/** 'helmet acc:crest emb:bolt' -> { helm: 'helmet', acc: 'crest', emb: 'bolt', ... } */
export function parseLook(str = '') {
  const L = { helm: 'mask', acc: '', cape: '', sh: '', emb: 'circle', glove: 'fist', bulk: 1, lines: false, cracks: false, crystals: false, pat: null, hands: 1, held: '', arm: '' };
  for (const t of String(str).split(/\s+/).filter(Boolean)) { const [k, v] = t.split(':'); if (v === undefined) { if (k === 'lines' || k === 'cracks' || k === 'crystals') L[k] = true; else L.helm = k; } else if (k === 'bulk' || k === 'hands') L[k] = parseFloat(v) || 1; else if (k === 'pat') L.pat = parseInt(v, 10) || 0; else L[k] = v; }
  return L;
}
const HAIR = [0x2a1d14, 0x4a2f1c, 0x8a5a2b, 0xd8b26a, 0x1c1c22, 0xb83a2a, 0xe8e8f0];
/** Colours, costume and glove style for a hero in a palette. */
export function heroSpec(heroId, pal) {
  const d = HEROES[heroId] || HEROES.tether; const look = parseLook(d.look); const h = hashId(heroId);
  return specFor(look, pal || d.palettes[0], { emblem: look.emb === 'none' ? null : emblemGeo(look.emb), pattern: look.pat ?? (h % 7), seed: h >>> 4, skinTone: SKIN_TONES[(h >>> 4) % SKIN_TONES.length], hair: HAIR[(h >>> 9) % HAIR.length] });
}
// ---------------------------------------------------------------- the monkey (everyone's starting form)
export const MONKEY_FURS = [
  { id: 'cocoa', name: 'Cocoa', fur: 0x6b4226, skin: 0xe8bf95 }, { id: 'ginger', name: 'Ginger', fur: 0xb5642a, skin: 0xf2cfa3 }, { id: 'ash', name: 'Ash', fur: 0x5a5a64, skin: 0xd9c2b0 },
  { id: 'midnight', name: 'Midnight', fur: 0x23222c, skin: 0xb9a090 }, { id: 'snow', name: 'Snow', fur: 0xe8e4dc, skin: 0xf3c9b8 }, { id: 'golden', name: 'Golden', fur: 0xd9a43a, skin: 0xf6dcb0 },
  { id: 'bubblegum', name: 'Bubblegum', fur: 0xf27fb2, skin: 0xffe0ea }, { id: 'mint', name: 'Mint', fur: 0x4fc9a0, skin: 0xe0fff2 }, { id: 'cosmic', name: 'Cosmic', fur: 0x5b3cc4, skin: 0xd8c8ff },
];
export const ACC_COLORS = [0xff4f6a, 0x4ea3ff, 0xffd24a, 0x62e870, 0xb48cff, 0xffffff, 0x222630];
export const MONKEY_ACC_NAMES = { none: 'Nothing', cap: 'Ball cap', headphones: 'Headphones', bandana: 'Bandana', crown: 'Crown', glasses: 'Sunglasses', flower: 'Flower', propeller: 'Propeller cap', bow: 'Bow' };
export { MONKEY_ACC };
/** cos = { fur: index into MONKEY_FURS, acc: accessory id, accColor: index into ACC_COLORS } */
export function monkeySpec(cos) {
  cos = cos || {}; const f = MONKEY_FURS[cos.fur | 0] || MONKEY_FURS[0];
  return { kind: 'monkey', fur: f.fur, skin: f.skin, cuff: shade(f.fur, 0.85), glow: 0xffd24a, style: 'none', acc: MONKEY_ACC.includes(cos.acc) ? cos.acc : 'none', accColor: ACC_COLORS[cos.accColor | 0] ?? ACC_COLORS[0], look: {} };
}
export function specOf(heroId, pal, cos) { return heroId === 'monkey' ? monkeySpec(cos) : heroSpec(heroId, pal); }

/**
 * A character for others to see. pose() puts it under a player's head with its hands where their controllers are (IK); update()
 * animates it standing on its own (HQ pedestal, spirits). Bodies are rebuilt when the costume changes (rare, ~10 ms).
 */
export function makeAvatar(heroId, pal, { name = '', cos = null, material = null, lod = 0, farLod = -1 } = {}) {
  const g = new THREE.Group(); g.name = 'avatar-' + heroId; let body = null, tag = null, near = null, far = null; // far: a lighter copy for when the viewer is a long way off (farLod)
  const av = { group: g, heroId, body: null, tag: null, vel: new THREE.Vector3(), lastHead: new THREE.Vector3(), has: false, curls: null, state: 'idle', stateT: 0,
    build(p, c) {
      for (const b of [near, far]) if (b) { g.remove(b.group); disposeHeld(b); b.dispose(); }
      near = body = buildBody(specOf(heroId, p, c), { lod }); body.setScale(1); if (material) body.setMaterial(material); g.add(body.group); av.body = body; av.isFar = false; far = null;
      if (farLod >= 0 && !near.model) { far = buildBody(specOf(heroId, p, c), { lod: farLod }); far.setScale(1); if (material) far.setMaterial(material); far.group.visible = false; g.add(far.group); }
      { const sp = specOf(heroId, p, c); attachHeld(near, heroId, sp); if (far) attachHeld(far, heroId, sp); } // (0.28.1: blades, pistols, the shield disc)
    },
    /** Draw the lighter copy (true) or the full one (false). A full hero is 40,000 to 50,000 triangles; from across a street nobody can tell. */
    setFar(on) { if (!far || on === av.isFar) return; av.isFar = on; near.group.visible = !on; far.group.visible = on; body = on ? far : near; av.body = body; },
    setPalette(p) { av.build(p, cos); }, setCosmetics(c) { cos = c; av.build(pal, c); },
    setMaterial(m) { material = m; near.setMaterial(m); if (far) far.setMaterial(m); },
    /** Stand on its own and play a state ('idle', 'hero', 'pose', 'fly', 'run'...). */
    update(dt, st) { body.animate(dt, st || { state: 'idle' }); },
    emote(e, d) { body.play(e, d); },
    /** Follow a player: head world position + yaw, controller grip poses (null when not tracked), velocity and finger curls. */
    pose(headPos, yaw, lp, lq, rp, rq, extra = {}) {
      const dt = extra.dt || 1 / 72; const k = body.scale;
      _f.set(-Math.sin(yaw), 0, -Math.cos(yaw)); // facing
      g.position.set(headPos.x - _f.x * 0.05 * k, headPos.y - body.eyeHeight * k, headPos.z - _f.z * 0.05 * k); g.rotation.set(0, yaw, 0); g.updateMatrixWorld(true);
      const v = extra.vel || av.vel; const hs = Math.hypot(v.x, v.z), vy = v.y; const air = extra.air ?? Math.abs(vy) > 2.5;
      const state = extra.state || (extra.fly ? 'fly' : air ? 'air' : hs > 1.2 ? 'run' : 'idle');
      const ik = {}; if (lp && lq) ik.L = { p: lp, q: lq }; if (rp && rq) ik.R = { p: rp, q: rq };
      const vf = v.x * _f.x + v.z * _f.z, vr = v.x * -_f.z + v.z * _f.x, cl = (x, m) => Math.max(-m, Math.min(m, x)); // speed forward and to the right of where you face
      body.animate(dt, { state, speed: hs, ik: (ik.L || ik.R) ? ik : null, curls: extra.curls || null, spread: extra.spread || null, float: false, tilt: { pitch: -cl(vf * 0.03, 0.35), roll: -cl(vr * 0.035, 0.3) } });
    },
    /** Show what is in their hands (bits from the hero's heldBits()). */
    showHeld(bits) { showHeld(near, bits); showHeld(far, bits); },
    dispose() { for (const b of [near, far]) if (b) { disposeHeld(b); b.dispose(); } g.parent && g.parent.remove(g); },
  };
  av.build(pal, cos);
  if (name) { tag = makeTag(name, heroId === 'monkey' ? 0xffd24a : (pal ? pal.glow : 0xffffff)); tag.position.set(0, body.eyeHeight + 0.42, 0); g.add(tag); av.tag = tag; }
  return av;
}
const _f = new THREE.Vector3();
/** A see-through glowing ghost of a hero (spirits) or a dark silhouette (not found yet). */
/** lod 1: close up (the one you become, during a transformation); lod 2: the small glowing figure inside a spirit orb (a quarter of the triangles: six of them sit together at the HQ shrine). */
export function ghostAvatar(heroId, hex, lod = 1) { const av = makeAvatar(heroId, null, { material: ghostMaterial(hex), lod }); return av; }
export function silhouetteAvatar(heroId) { return makeAvatar(heroId, null, { material: silhouetteMaterial(), lod: 2 }); }
export { charMaterial };

const tagCache = new Map();
export function makeTag(text, hex = 0xffffff) {
  const key = text + hex; let tex = tagCache.get(key);
  if (!tex) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 96; const x = c.getContext('2d'); x.font = '700 50px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 9; x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(text, 192, 50); x.fillStyle = '#' + hex.toString(16).padStart(6, '0'); x.fillText(text, 192, 50);
    tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tagCache.set(key, tex);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false })); s.scale.set(0.9, 0.225, 1); s.renderOrder = 25; return s;
}
