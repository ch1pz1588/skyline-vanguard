// VANGUARD TOWER: the headquarters dressed as the city's landmark (0.21). The player asked for a famous film tower as the spawn; that
// design is not ours to copy, so this one is the game's own: the glass shaft that was already there (citygen.js: the 'hq' box, with the
// whole rooftop exactly as before) gains four steel corner pylons with lit seams and pointed caps, a square halo deck round the top,
// two lit belts, the Vanguard emblem (a chevron in a hexagon) on every face, and a hologram of that emblem turning above the roof with
// a beam of light going up from it. Solid parts collide (you can stand on the halo); lights and the hologram do not.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './citygen.js';

const R = CITY.HQ_ROOF, STEEL = [0.17, 0.2, 0.28], DARK = [0.1, 0.12, 0.17], PALE = [0.72, 0.78, 0.88], GLOW = 0x6fe6ff;
export const TOWER = { name: 'Vanguard Tower', pylonIn: 14.6, pylonOut: 18.6, pylonTop: R + 9, capTop: R + 15, haloY0: R - 20, haloY1: R - 16.5, haloIn: 21, haloOut: 24, holoY: R + 26 };

/** A solid part for the city's plain surface material (vertex tint in aTint). */
function tint(g, c) { g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('aTint', new THREE.BufferAttribute(a, 3)); return g; }
const box = (x0, y0, z0, x1, y1, z1, c) => tint(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c);
const lit = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return g; };

/** The emblem: a hexagon with a chevron in it, and the tower's name under it. White and cyan on clear. */
function emblemTexture(renderer) {
  const W = 512, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const hex = (r) => { x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6, px = 256 + Math.cos(a) * r, py = 256 + Math.sin(a) * r; if (k) x.lineTo(px, py); else x.moveTo(px, py); } x.closePath(); };
  hex(236); x.fillStyle = 'rgba(8,16,34,0.88)'; x.fill(); x.lineJoin = 'round'; x.lineWidth = 22; x.strokeStyle = '#6fe6ff'; x.stroke(); hex(196); x.lineWidth = 6; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.stroke();
  x.lineCap = 'round'; x.lineWidth = 56; x.strokeStyle = '#ffffff'; x.beginPath(); x.moveTo(142, 150); x.lineTo(256, 356); x.lineTo(370, 150); x.stroke(); // the chevron
  x.lineWidth = 20; x.strokeStyle = '#ffd24a'; x.beginPath(); x.moveTo(196, 136); x.lineTo(256, 244); x.lineTo(316, 136); x.stroke(); // a smaller one inside it
  x.fillStyle = '#eaf8ff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 92px system-ui, sans-serif'; x.fillText('VANGUARD', 256, 580, 500);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1; return t;
}

/** Builds the tower's dressing. Returns { group, solid (geometry for the city's plain material), colliders, update(t), parts (for tests) }. */
export function buildTower(renderer) {
  const T = TOWER, solids = [], lights = [], colliders = [], group = new THREE.Group(); group.name = 'vanguardTower';
  const add = (x0, y0, z0, x1, y1, z1, c, hit = true) => { solids.push(box(x0, y0, z0, x1, y1, z1, c)); if (hit) colliders.push([x0, y0, z0, x1, y1, z1]); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x0 = Math.min(sx * T.pylonIn, sx * T.pylonOut), x1 = Math.max(sx * T.pylonIn, sx * T.pylonOut), z0 = Math.min(sz * T.pylonIn, sz * T.pylonOut), z1 = Math.max(sz * T.pylonIn, sz * T.pylonOut), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    add(x0, 0, z0, x1, T.pylonTop, z1, STEEL); // a corner pylon, street to above the roof
    add(Math.min(sx * T.pylonIn, sx * 20.6), 0, Math.min(sz * T.pylonIn, sz * 20.6), Math.max(sx * T.pylonIn, sx * 20.6), 7, Math.max(sz * T.pylonIn, sz * 20.6), DARK); // its foot
    solids.push(tint(new THREE.ConeGeometry((x1 - x0) / Math.SQRT2, T.capTop - T.pylonTop, 4, 1).rotateY(Math.PI / 4).translate(cx, (T.pylonTop + T.capTop) / 2, cz), PALE)); colliders.push([cx - 1, T.pylonTop, cz - 1, cx + 1, T.capTop - 2, cz + 1]); // its pointed cap
    add(Math.min(sx * 17.6, sx * 22), T.haloY0 + 0.4, Math.min(sz * 17.6, sz * 22), Math.max(sx * 17.6, sx * 22), T.haloY1 - 0.4, Math.max(sz * 17.6, sz * 22), STEEL); // the bracket that carries the halo
    // lit seams down the two outer faces, and a light on the tip
    const ox = sx * (T.pylonOut + 0.06), oz = sz * (T.pylonOut + 0.06);
    lights.push(lit(Math.min(ox, ox - sx * 0.1), 8, cz - 0.3, Math.max(ox, ox - sx * 0.1), T.pylonTop - 1, cz + 0.3), lit(cx - 0.3, 8, Math.min(oz, oz - sz * 0.1), cx + 0.3, T.pylonTop - 1, Math.max(oz, oz - sz * 0.1)));
    const tip = new THREE.OctahedronGeometry(0.9).translate(cx, T.capTop + 0.4, cz); tip.deleteAttribute('uv'); tip.deleteAttribute('normal'); lights.push(tip.index ? tip.toNonIndexed() : tip);
  }
  // the halo: a square deck round the tower, 20 m under the roof
  const a = T.haloIn, b = T.haloOut, y0 = T.haloY0, y1 = T.haloY1, ym = (y0 + y1) / 2;
  for (const s of [-1, 1]) { add(-b, y0, Math.min(s * a, s * b), b, y1, Math.max(s * a, s * b), PALE); add(Math.min(s * a, s * b), y0, -a, Math.max(s * a, s * b), y1, a, PALE);
    lights.push(lit(-b - 0.06, ym - 0.3, s * b - 0.06, b + 0.06, ym + 0.3, s * b + 0.06), lit(s * b - 0.06, ym - 0.3, -b - 0.06, s * b + 0.06, ym + 0.3, b + 0.06)); }
  // two lit belts on the shaft
  for (const y of [44, 86]) { add(-15.5, y, -15.5, 15.5, y + 2.4, 15.5, STEEL, false); lights.push(lit(-15.58, y + 0.9, -15.58, 15.58, y + 1.5, 15.58)); }
  const solid = mergeGeometries(solids);
  const glowMat = new THREE.MeshBasicMaterial({ color: GLOW, fog: true });
  const glow = new THREE.Mesh(mergeGeometries(lights.map((g) => (g.index ? g.toNonIndexed() : g))), glowMat); glow.name = 'towerLights'; glow.frustumCulled = false; group.add(glow);
  // the emblem on every face (hung 12 cm off the glass, drawn as nearer at any distance: the same cure as the billboards)
  const tex = emblemTexture(renderer), plateMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const plates = [];
  for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 18.75), plateMat); const ang = k * Math.PI / 2; m.position.set(Math.sin(ang) * 15.12, 96, Math.cos(ang) * 15.12); m.rotation.y = ang; m.name = 'towerEmblem'; group.add(m); plates.push(m); }
  // the hologram above the roof: the emblem (the hexagon only), turning, with a beam going up
  const hg = new THREE.PlaneGeometry(17, 17); const uv = hg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 0.2 + uv.getY(i) * 0.8); // (the top 512 of the 640 sheet)
  const holoMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const holo = new THREE.Mesh(hg, holoMat); holo.position.set(0, T.holoY, 0); holo.name = 'towerHologram'; holo.renderOrder = 6; group.add(holo);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, 300, 8, 1, true), new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.set(0, T.holoY + 160, 0); beam.name = 'towerBeam'; beam.renderOrder = 5; group.add(beam);
  const update = (t) => { holo.rotation.y = t * 0.35; holoMat.opacity = 0.72 + 0.1 * Math.sin(t * 2.3); beam.material.opacity = 0.13 + 0.04 * Math.sin(t * 1.7); };
  return { group, solid, colliders, update, parts: { plates, holo, beam, glow } };
}
