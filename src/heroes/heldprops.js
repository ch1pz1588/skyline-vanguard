// 0.28.1: things the newer heroes hold in their hands (cutlasses, katanas, pistols, a shield of light), built once here and used three ways: in
// your own hands, on the mirror's copy of you, and on your body as other players see it. Before this they were only in your own hands, so the
// mirror and the rest of the squad saw a Chaos Mercenary swinging nothing.
import * as THREE from 'three';
import { glowMat } from './powers.js';

const lam = (hex) => new THREE.MeshLambertMaterial({ color: hex });
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** A blade: grip at the hand, the edge running forward and up. len metres; curve > 0 bends it like a cutlass; glow: a lit edge. y: the grip's height in the hand. */
export function buildBlade(len, hex, guard, curve = 0, glow = 0, y = -0.012) {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(0.012, 0.05, len, 1, 1, 8); geo.translate(0, 0, -len / 2 - 0.06);
  if (curve) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const t = clamp01(-p.getZ(i) / len); p.setY(i, p.getY(i) * (1 - 0.55 * t * t) + curve * t * t); } geo.computeVertexNormals(); }
  g.add(new THREE.Mesh(geo, lam(hex))); const gd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.022), lam(guard)); gd.position.z = -0.055; g.add(gd);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.15, 8).rotateX(Math.PI / 2), lam(0x1a1a1e)); hl.position.z = 0.02; g.add(hl);
  if (glow) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, len * 0.92).translate(0, -0.026, -len / 2 - 0.06), glowMat(glow, 0.9)); g.add(e); }
  g.position.set(0, y, 0); g.rotation.x = 0.85; g.visible = false; g.userData.len = len + 0.06; return g;
}
export function buildPistol(hex, glow, y = -0.012) {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.19), lam(hex)); b.position.set(0, 0.03, -0.1); g.add(b);
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.1, 0.04), lam(0x1a1a1e)); h.position.set(0, -0.02, -0.02); h.rotation.x = 0.25; g.add(h);
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), glowMat(glow, 0.9)); m.position.set(0, 0.03, -0.2); g.add(m); g.position.set(0, y, 0); g.visible = false; return g;
}
export function buildDisc(glow, trim, y = -0.012) {
  const m = new THREE.Group(), d = new THREE.Mesh(new THREE.CircleGeometry(0.46, 28), glowMat(glow, 0.22, THREE.DoubleSide)), r = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 6, 36), glowMat(trim, 0.95)), r2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.008, 6, 6), glowMat(glow, 0.9));
  m.add(d, r, r2); m.userData.spin = r2; m.position.set(0, y, -0.42); m.visible = false; return m;
}
/** What each hero holds, and the bit for each piece in its heldBits(): bit k for the left hand, bit k + 1 for the right. */
export const HELD = {
  riftrunner: [['blade', (S) => buildBlade(0.62, 0xc8d0e0, 0x8a5cff, 0.07, S.glow)]],
  chaosmerc: [['blade', () => buildBlade(0.78, 0xdfe4ea, 0xe0a81e, 0.03)], ['pistol', (S) => buildPistol(0x2a2c30, S.glow)]],
  mysticwarden: [['disc', (S) => buildDisc(S.glow, S.trim)]],
};
/** Put a hero's held things on a body's hand bones (hidden until shown with showHeld). */
export function attachHeld(body, heroId, spec) {
  const kit = HELD[heroId]; if (!kit || !body || !body.bones || !body.names) return null; const held = []; const ox = 0.02 + 0.006; // (HAND.ox + 0.006: from the grip to the hand bone, as for the hammer)
  kit.forEach(([name, make], k) => { for (let s = 0; s < 2; s++) { const m = make(spec); const bone = body.bones[s ? body.names.handR : body.names.handL]; if (!bone) continue; m.position.x = s ? -ox : ox; m.position.y -= 0.084; bone.add(m); held[k * 2 + s] = m; m.name = 'held-' + name + (s ? 'R' : 'L'); } });
  body.held = held; return held;
}
/** Show the held things whose bits are set. */
export function showHeld(body, bits) { const h = body && body.held; if (!h) return; for (let k = 0; k < h.length; k++) if (h[k]) h[k].visible = !!(bits & (1 << k)); }
export function disposeHeld(body) { const h = body && body.held; if (!h) return; for (const m of h) if (m) m.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); body.held = null; }
