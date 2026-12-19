// Every hero, every power: for each roster hero start a mission, put enemies in front, use the basic attack (triggers), then fire
// specials 1-3 and the ultimate. Reports page errors per hero and any power that did nothing observable.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
const only = process.argv[2] ? process.argv[2].split(',') : null;
const res = await t.page.evaluate(async (only) => {
  const S = window.__SV, g = S.game, out = [];
  const list = only || g.heroIds();
  const inj = (o = {}) => { g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.22, 1.35, -0.35], q: [0, 0, 0, 1], ...(o.left || {}) }, right: { p: [0.22, 1.35, -0.35], q: [0, 0, 0, 1], ...(o.right || {}) } }; };
  const spot = { x: -259, z: -288 };
  for (const id of list) {
    const r = { id, errors: [], dead: [] }; const e0 = g.errors.length;
    try {
      S.start(id, 'patrol'); g.missions.stop(); inj(); g.player.teleport(spot.x, 0, spot.z, 0); S.step(5);
      const arena = (close) => { g.enemies.clear(); g.projectiles.clearAll(); S.spawn('thug', 0, -0.2, close ? -1.3 : -6); S.spawn('thug', -2.5, -0.2, -9); S.spawn('drone', 2.5, 0.3, -9); for (const e of g.enemies.list) e.stunFor(4); S.step(2); }; // stunned so they hold still while we measure
      const hpSum = () => g.enemies.list.reduce((a, e) => a + (e.alive ? e.hp : 0), 0) - g.enemies.list.filter((e) => !e.alive).length * 1000;
      const snap = () => ({ hp: hpSum(), live: g.hero.live ? g.hero.live.length : 0, pos: g.rig.head.clone(), php: g.player.hp, st: g.enemies.list.some((e) => Object.entries(e.st || {}).some(([k, v]) => !k.endsWith('K') && !k.endsWith('Dps') && !k.endsWith('Dmg') && v > 0)), buffs: (g.hero.buffs || []).length + (g.hero.stealthT > 0 ? 1 : 0) + (g.hero.landing || g.hero.dashT > 0 || g.hero.zipTo ? 1 : 0) });
      const did = (a, b) => b.hp < a.hp - 0.5 || b.live > 0 || b.pos.distanceTo(a.pos) > 0.8 || b.st || b.buffs > 0 || b.php > a.php + 1 || g.enemies.decoys.length > 0;
      // basic attack: hold both triggers, then a throw-like motion (a hammer is held with the grip instead, and let go mid-throw)
      const gr = g.hero.def.basic && g.hero.def.basic.t === 'hammer' ? 1 : 0;
      arena(true); g.player.hp = g.player.maxHp * 0.5; let a = snap(); inj({ left: { trigger: 1 }, right: { trigger: 1, grip: gr } }); S.step(20);
      for (let k = 0; k < 6; k++) { inj({ left: { trigger: 1, p: [-0.22, 1.35, -0.35 - k * 0.08] }, right: { trigger: 1, grip: gr, p: [0.22, 1.35, -0.35 - k * 0.08] } }); S.step(1); }
      for (let k = 6; k < 9; k++) { inj({ left: { p: [-0.22, 1.35, -0.35 - k * 0.08] }, right: { p: [0.22, 1.35, -0.35 - k * 0.08] } }); S.step(1); } // let go mid-throw
      inj({ left: { p: [-0.22, 1.35, -1.1] }, right: { p: [0.22, 1.35, -1.1] } }); S.step(25);
      if (g.hero.def.basic && g.hero.def.basic.t === 'bow') { // real archery: hold the bow, nock at the bow hand, draw back, let go
        const L = [-0.05, 1.4, -0.55]; inj({ left: { p: L, trigger: 1 }, right: { p: [0.0, 1.4, -0.45] } }); S.step(3); inj({ left: { p: L, trigger: 1 }, right: { p: [0.0, 1.4, -0.45], trigger: 1 } }); S.step(3);
        for (let k = 1; k <= 10; k++) { inj({ left: { p: L, trigger: 1 }, right: { p: [0.0, 1.4, -0.45 + k * 0.05], trigger: 1 } }); S.step(1); } inj({ left: { p: L, trigger: 1 }, right: { p: [0.0, 1.4, 0.05] } }); S.step(30); inj(); }
      S.step(2); r.basic = did(a, snap());
      // (heroes with no button specials have their kits covered by aetherion.mjs, heroes.mjs and brawlers.mjs; slot 4 = a special ultimate)
      for (const slot of [...(g.hero.def.noButtons ? [] : (g.hero.specials || [1, 2, 3]).map((_, k) => k + 1)), 0, ...(g.hero.def.u2 ? [4] : [])]) { arena(); g.player.teleport(spot.x, 0, spot.z, 0); g.player.hp = g.player.maxHp * 0.5; S.step(2); a = snap(); if (g.hero.specials || slot === 0) S.cast(slot); else { const k = slot === 3 ? { left: { a: true } } : { right: slot === 1 ? { a: true } : { b: true } }; inj(k); S.step(2); inj(); } S.step(4); const mid = snap(); S.step(70); const b = snap(); if (!did(a, mid) && !did(a, b)) r.dead.push(slot === 0 ? 'ult' : slot === 4 ? 'ult2' : 's' + slot); if (g.hero.cleanup) { g.hero.cleanup(); } }
    } catch (e) { r.errors.push(String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
    for (const m of g.errors.slice(e0)) r.errors.push(String(m).slice(0, 200));
    out.push(r);
  }
  return out;
}, only);
let bad = 0, dead = 0;
for (const r of res) { const okb = r.basic !== false; if (r.errors.length) bad++; dead += r.dead.length + (okb ? 0 : 1); if (r.errors.length || r.dead.length || !okb) console.log(`${r.errors.length ? 'FAIL' : 'NOTE'} ${r.id}: ${!okb ? 'basic did nothing; ' : ''}${r.dead.length ? 'no visible effect: ' + r.dead.join(',') + '; ' : ''}${r.errors.join(' || ')}`); }
// Tempest Forge's body is the player's own 3D model (assets/tempestforge.glb), bound to the game's skeleton
if (!only || only.includes('tempestforge')) {
  await t.page.evaluate(() => Promise.race([window.__SV.modelsReady(), new Promise((r) => setTimeout(r, 15000))])); // (this page has been busy for minutes: let the texture finish decoding)
  const mb = await t.page.evaluate(() => {
    const S = window.__SV, g = S.game; S.hub('tempestforge'); g.hub.heroSel = 'tempestforge'; g.hub.avatarKey = ''; g.hub.setAvatar(); S.step(10); const b = g.hub.avatar.body, m = b.model; if (!m) return { model: false }; b.setMaterial(null); // (a hero you have not unlocked is shown as a dark silhouette: look at the real thing)
    const geo = m.geometry, V = g.rig.head.constructor, tris = geo.index.count / 3, img = m.material.map && m.material.map.image, sw = geo.attributes.skinWeight, si = geo.attributes.skinIndex; let bad = 0; for (let i = 0; i < sw.count; i++) { const w = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i); if (Math.abs(w - 1) > 0.01) bad++; }
    // an armour vertex on the right forearm, and a cloak vertex behind the shoulders: raise the right arm and see which moves
    const pos = geo.attributes.position, fore = b.names.foreR, chest = b.names.chest; let iArm = -1, iCloak = -1; for (let i = 0; i < pos.count && (iArm < 0 || iCloak < 0); i++) { if (iArm < 0 && si.getX(i) === fore && sw.getX(i) > 0.95) iArm = i; if (iCloak < 0 && si.getX(i) === chest && sw.getX(i) > 0.95 && pos.getZ(i) > 0.12) iCloak = i; }
    const at = (i) => m.getVertexPosition(i, new V()).applyMatrix4(m.matrixWorld); b.animate(0.016, { state: 'idle', float: false }); g.scene.updateMatrixWorld(true); const a0 = at(iArm), c0 = at(iCloak);
    b.b.upperR.rotation.z = 1.6; g.scene.updateMatrixWorld(true); const a1 = at(iArm), c1 = at(iCloak);
    return { model: true, tris, verts: pos.count, tex: !!img && img.complete && img.naturalWidth, shown: m.visible, bones: m.skeleton.bones.length, shared: m.skeleton === b.mesh.skeleton, bad, cut: geo.userData.cut, armMoved: +a0.distanceTo(a1).toFixed(2), cloakMoved: +c0.distanceTo(c1).toFixed(3), fingers: b.fingers.R.length };
  });
  const ok = mb.model && mb.shown && mb.tris > 26000 && mb.tris < 33354 && mb.tex === 1024 && mb.shared && mb.bad === 0 && mb.cut > 1500 && mb.armMoved > 0.25 && mb.cloakMoved < 0.01 && mb.fingers === 5;
  console.log(`${ok ? 'PASS' : 'FAIL'} Tempest Forge's body is the player's 3D model: textured, on the game's skeleton, its hands replaced by jointed ones; an arm moves its armour and leaves the cloak hanging  ${JSON.stringify(mb)}`); if (!ok) bad++;
  // 0.13.5: the model's look. Its glow lines are blue (the file has them violet), its helm has a painted visor that turns with the head and
  // is not drawn on a silhouette, and the hammer and hands are in the armour's colours with the same blue glow
  const lk = await t.page.evaluate(() => {
    const S = window.__SV, g = S.game, b = g.hub.avatar.body, m = b.model, V = g.rig.head.constructor; b.setMaterial(null);
    const px = (img, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
    const count = (d) => { let lit = 0, blue = 0, violet = 0; for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], bb = d[i + 2]; if (bb < 150 || bb < r * 1.6) continue; if (r > gg + 12) violet++; else if (gg > r * 1.5) blue++; lit++; } return { lit, blue, violet }; };
    const base = count(px(m.material.map.image, 512, 512)), em = m.material.emissiveMap, glow = em && em !== m.material.map ? count(px(em.image, 512, 512)) : null;
    const f = b.face, out = { base, glow, face: !!f }; if (!f) return out;
    out.faceShown = f.visible; out.faceTris = f.geometry.index.count / 3; out.faceShared = f.skeleton === b.mesh.skeleton;
    // the visor's painting: an eye is bright blue, the brow over it is bronze, and the two halves mirror each other
    const fc = f.material.map.image, W = fc.width, H = fc.height, box = f.geometry.userData.box, rd = (cv) => { const d = cv.getContext('2d').getImageData(0, 0, W, H).data; return (x, y) => { const i = (Math.round((1 - (y - box[2]) / (box[3] - box[2])) * H) * W + Math.round((x - box[0]) / (box[1] - box[0]) * W)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }; }, at = rd(fc), lit = rd(f.material.emissiveMap.image);
    out.eyeR = lit(0.031, 0.633); out.eyeL = lit(-0.031, 0.633); out.eyePaint = at(0.031, 0.633); out.brow = at(0.04, 0.665); out.ridge = at(0, 0.68); out.corner = at(0.097, 0.538); out.plate = at(0.03, 0.575); out.litElsewhere = lit(0.03, 0.59);
    // the eyes are small: how much of the painting glows at all
    { const d = f.material.emissiveMap.image.getContext('2d').getImageData(0, 0, W, H).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++; out.eyeShare = +(n / (W * H)).toFixed(4); }
    // it turns with the head: a visor vertex and the helm vertex nearest it move together when the head bone turns
    const fp = f.geometry.attributes.position, mp = m.geometry.attributes.position; let near = 0, nd = 1e9; const v0 = new V().fromBufferAttribute(fp, 0), q = new V(); for (let i = 0; i < mp.count; i++) { const dd = q.fromBufferAttribute(mp, i).distanceToSquared(v0); if (dd < nd) { nd = dd; near = i; } }
    const wf = () => f.getVertexPosition(0, new V()).applyMatrix4(f.matrixWorld), wm = () => m.getVertexPosition(near, new V()).applyMatrix4(m.matrixWorld); g.scene.updateMatrixWorld(true); const f0 = wf(), m0 = wm(); b.b.head.rotation.y += 0.7; g.scene.updateMatrixWorld(true); const f1 = wf(), m1 = wm(); b.b.head.rotation.y -= 0.7;
    out.faceMoved = +f0.distanceTo(f1).toFixed(3); out.faceOff = +Math.abs(f0.distanceTo(m0) - f1.distanceTo(m1)).toFixed(4); out.faceLift = +Math.sqrt(nd).toFixed(4);
    b.setMaterial(g.hub.avatar.body.mesh.material.clone()); out.hiddenOnPlain = !f.visible; b.setMaterial(null); out.backAfter = f.visible;
    // the hammer: navy and bronze, its glowing parts blue, none violet
    const hg = b.props.hammer.geometry, hc = hg.attributes.color, gl = hg.attributes.aGlow; let glowN = 0, glowBlue = 0, navy = 0, bronze = 0; for (let i = 0; i < hc.count; i++) { const r = hc.getX(i), gg = hc.getY(i), bb = hc.getZ(i); if (gl.getX(i) > 0.5) { glowN++; if (bb > r * 2 && bb > gg && gg > r) glowBlue++; } else if (bb > r * 1.5 && bb > gg) navy++; else if (r > gg && gg > bb * 1.5) bronze++; }
    hg.computeBoundingBox(); out.hammer = { glowN, glowBlue, navy, bronze, verts: hc.count, tris: (hg.index ? hg.index.count : hc.count) / 3, len: +(hg.boundingBox.max.z - hg.boundingBox.min.z).toFixed(3), head: +(hg.boundingBox.max.y - hg.boundingBox.min.y).toFixed(3) };
    out.handStyle = b.spec ? b.spec.style : (g.hub.avatar.spec && g.hub.avatar.spec.style);
    return out;
  });
  const blueEye = (c) => c[2] > 200 && c[1] > 150 && c[0] < c[2] * 0.95, lok = lk.base.violet < lk.base.blue * 0.03 && lk.base.blue > 1500 && lk.glow && lk.glow.violet < 20 && lk.glow.blue > 1500
    && lk.face && lk.faceShown && lk.faceShared && lk.faceTris > 120 && blueEye(lk.eyeR) && blueEye(lk.eyeL) && lk.eyePaint[2] < 150 && lk.brow[0] > lk.brow[2] * 1.6 && lk.ridge[0] > lk.ridge[2] * 1.6 && lk.corner[3] < 40 && lk.litElsewhere[3] < 40 && lk.eyeShare > 0.004 && lk.eyeShare < 0.03
    && lk.faceMoved > 0.05 && lk.faceOff < 0.002 && lk.faceLift < 0.006 && lk.hiddenOnPlain && lk.backAfter
    && lk.hammer.glowN > 40 && lk.hammer.glowBlue === lk.hammer.glowN && lk.hammer.navy > 100 && lk.hammer.bronze > 100 && lk.hammer.tris < 6000;
  console.log(`${lok ? 'PASS' : 'FAIL'} Tempest Forge's look: glow lines blue not violet, a painted visor (two small blue eyes under a bronze brow, nothing else lit) that turns with the head and is not drawn on a silhouette, a navy and bronze hammer glowing the same blue  ${JSON.stringify(lk)}`); if (!lok) bad++;
}
const pe = t.errors.map((e) => e.split('\n')[0]); if (pe.length) { console.log('FAIL page errors: ' + JSON.stringify(pe.slice(0, 5))); bad++; }
console.log(`\nheroes tested: ${res.length}, with errors: ${bad}, powers with no visible effect: ${dead}`);
console.log(bad ? 'FAILED' : 'ALL PASSED'); await t.close(); process.exit(bad ? 1 : 0);
