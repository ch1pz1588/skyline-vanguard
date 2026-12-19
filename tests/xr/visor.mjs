// Aetherion's own head-up display (the visor, from the player's drawing): compass on top, energy bar in the middle, health / ultimate /
// XP and level at the bottom, brackets at the sides. The other heroes keep the comic cluster.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n);
const inj = (yaw = 0, pitch = 0) => ev(([yaw, pitch]) => { const g = window.__SV.game, Q = g.rig.headQ.constructor, V = g.rig.head.constructor, q = new Q().setFromAxisAngle(new V(0, 1, 0), -yaw).multiply(new Q().setFromAxisAngle(new V(1, 0, 0), pitch));
  g.input.inject = { head: { p: [0, 1.6, 0], q: [q.x, q.y, q.z, q.w] }, left: { p: [-0.3, 1.1, -0.25], q: [0, 0, 0, 1] }, right: { p: [0.3, 1.1, -0.25], q: [0, 0, 0, 1] } }; }, [yaw, pitch]);
const start = async (id) => { await ev((id) => { const S = window.__SV, g = S.game; g.settings.set('unlockAll', true); S.start(id, 'roam'); g.missions.stop && g.missions.stop(); g.enemies.clear(); g.player.invuln = 1e9; g.player.teleport(36, 0.2, 100, 0); g.player.vel.set(0, 0, 0); }, id); await inj(); await step(40); };
const state = () => ev(() => { const g = window.__SV.game, h = g.hud, v = h.visor; return { visor: !!v, shown: !!(v && v.group.visible && h.group.visible), comic: h.vitals.mesh.visible, hero: g.hero.id }; });

await start('tempestforge'); const s0 = await state(); await start('aetherion'); const s1 = await state();
check('Aetherion has the visor and not the comic cluster; Tempest Forge has the comic cluster and no visor', s1.visor && s1.shown && !s1.comic && s0.comic && !s0.shown, JSON.stringify({ tempest: s0, aetherion: s1 }));

// where everything sits: on a sphere 1.05 m round your head, compass above, cluster below and facing you, lines inside your view
const lay = await ev(() => { const g = window.__SV.game, v = g.hud.visor, V = g.rig.head.constructor, head = g.rig.head, dir = g.rig.headDir, up = g.rig.headUp, right = g.rig.headRight; g.scene.updateMatrixWorld(true);
  const ang = (w) => { const d = w.clone().sub(head), l = d.length(); d.multiplyScalar(1 / l); return { az: Math.atan2(d.dot(right), d.dot(dir)) * 180 / Math.PI, el: Math.asin(d.dot(up)) * 180 / Math.PI, r: l }; };
  const pos = v.lines.geometry.attributes.position; let maxAz = 0, maxEl = 0, minEl = 0, rMin = 9, rMax = 0; for (let i = 0; i < pos.count; i++) { const a = ang(new V().fromBufferAttribute(pos, i).applyMatrix4(v.lines.matrixWorld)); maxAz = Math.max(maxAz, Math.abs(a.az)); maxEl = Math.max(maxEl, a.el); minEl = Math.min(minEl, a.el); rMin = Math.min(rMin, a.r); rMax = Math.max(rMax, a.r); }
  const cm = v.cluster.mesh, cw = cm.getWorldPosition(new V()), ca = ang(cw), n = new V(0, 0, 1).applyQuaternion(cm.getWorldQuaternion(new g.rig.headQ.constructor())), facing = n.dot(head.clone().sub(cw).normalize());
  const cp = v.compass.geometry.attributes.position; let cEl = 0, cAz = 0; for (let i = 0; i < cp.count; i++) { const a = ang(new V().fromBufferAttribute(cp, i).applyMatrix4(v.compass.matrixWorld)); cEl += a.el / cp.count; cAz = Math.max(cAz, Math.abs(a.az)); }
  return { tris: pos.count / 3, maxAz: +maxAz.toFixed(1), maxEl: +maxEl.toFixed(1), minEl: +minEl.toFixed(1), r: [+rMin.toFixed(3), +rMax.toFixed(3)], cluster: { el: +ca.el.toFixed(1), az: +ca.az.toFixed(1), r: +ca.r.toFixed(2), facing: +facing.toFixed(3), halfH: +(v.cluster.h / 2 / 1.05 * 180 / Math.PI).toFixed(1) }, compass: { el: +cEl.toFixed(1), az: +cAz.toFixed(1) }, depth: [v.lines.material.depthTest, v.cluster.mesh.material.depthTest, v.compass.material.depthTest, v.energy.material.depthTest] }; });
check('the visor is drawn as light line geometry on a sphere 1.05 m round your head, all inside ±40° sideways', lay.tris > 600 && lay.tris < 3000 && lay.maxAz < 40 && lay.maxAz > 28 && lay.r[0] > 1.045 && lay.r[1] < 1.055 && lay.depth.every((d) => d === false), JSON.stringify(lay));
check('the compass is above your line of sight; the health/ultimate/level cluster is below it, in the middle, facing you', lay.compass.el > 14 && lay.compass.el < 23 && lay.compass.az < 16 && lay.cluster.el < -20 && lay.cluster.el - lay.cluster.halfH > -37 && lay.cluster.el + lay.cluster.halfH < -11 && Math.abs(lay.cluster.az) < 1 && lay.cluster.facing > 0.99, JSON.stringify({ compass: lay.compass, cluster: lay.cluster }));

// the compass: north is -z, east is +x; it slides as you turn and nothing is repainted for it
const comp = async (yaw) => { await inj(yaw); await step(50); return ev(() => { const v = window.__SV.game.hud.visor; return { h: +v.heading.toFixed(1), off: +v.compassTex.offset.x.toFixed(4), ver: v.compassTex.version, cl: v.cluster.tex.version }; }); };
const cN = await comp(0), cE = await comp(Math.PI / 2), cS = await comp(Math.PI), cW = await comp(-Math.PI / 2), cB = await comp(0);
const near = (a, b) => Math.abs(((a - b + 540) % 360) - 180) < 1.5;
check('the compass reads N facing -z, E facing +x, S and W behind and left, and slides its strip to match', near(cN.h, 0) && near(cE.h, 90) && near(cS.h, 180) && near(cW.h, 270) && Math.abs(cE.off - (90 / 360 - 0.125)) < 0.005 && Math.abs(cW.off - (270 / 360 - 0.125)) < 0.005, JSON.stringify({ cN, cE, cS, cW }));
check('turning your head repaints nothing on the visor (the compass picture is uploaded once; the cluster is left alone)', cB.ver === cN.ver && cB.cl === cN.cl, JSON.stringify({ before: cN, after: cB }));
// and it comes with your head: after a turn the cluster is still straight below your line of sight
const follow = await ev(() => { const g = window.__SV.game, S = window.__SV, v = g.hud.visor, V = g.rig.head.constructor, Q = g.rig.headQ.constructor, q = new Q().setFromAxisAngle(new V(0, 1, 0), -1.1); g.input.inject = { ...g.input.inject, head: { p: [0, 1.6, 0], q: [q.x, q.y, q.z, q.w] } }; S.step(60); g.scene.updateMatrixWorld(true);
  const d = v.cluster.mesh.getWorldPosition(new V()).sub(g.rig.head).normalize(); return { az: +(Math.atan2(d.dot(g.rig.headRight), d.dot(g.rig.headDir)) * 180 / Math.PI).toFixed(1), el: +(Math.asin(d.dot(g.rig.headUp)) * 180 / Math.PI).toFixed(1) }; });
check('the visor turns with your head', Math.abs(follow.az) < 1.5 && follow.el < -20, JSON.stringify(follow)); await inj(0); await step(40);

// the energy bar: the filling follows the energy; amber when there is not enough for a boost; red and flashing while hover is locked out
const en = await ev(() => { const S = window.__SV, g = S.game, P = g.player, H = g.hero, v = g.hud.visor, pos = v.energy.geometry.attributes.position; const topY = () => { let y = -9; for (let i = 0; i < pos.count; i++) y = Math.max(y, pos.getY(i)); return +y.toFixed(4); }, botY = () => { let y = 9; for (let i = 0; i < pos.count; i++) y = Math.min(y, pos.getY(i)); return +y.toFixed(4); };
  const hold = (f) => { for (let k = 0; k < 6; k++) { P.energy = P.maxEnergy * f; S.step(1); } return { f: +v.energyF.toFixed(2), top: topY(), bot: botY(), col: v.energy.material.color.getHexString() }; };
  const full = hold(1), half = hold(0.5), low = hold(0.02); H.depleted = true; const out = []; for (let k = 0; k < 40; k++) { P.energy = P.maxEnergy * 0.02; H.depleted = true; S.step(1); out.push(v.energy.material.color.getHexString()); } H.depleted = false; P.energy = P.maxEnergy; S.step(4);
  return { full, half, low, outCols: [...new Set(out)], lowIs: H.energyLow.toString().length > 0, back: v.energy.material.color.getHexString() }; });
check('the energy bar empties from the top as energy is used', en.full.f === 1 && en.half.f === 0.5 && en.full.top > en.half.top + 0.03 && en.half.top > en.low.top + 0.03 && Math.abs(en.full.bot - en.low.bot) < 0.004, JSON.stringify({ full: en.full, half: en.half, low: en.low }));
check('the bar is blue, amber when there is not enough energy for a boost, and flashes red while hover is locked out', en.low.col === 'ffb03a' && en.full.col !== 'ffb03a' && en.outCols.length === 2 && en.outCols.includes('ff4a4a') && en.back === en.full.col, JSON.stringify({ full: en.full.col, low: en.low.col, out: en.outCols }));

// the painted cluster: health arch, ultimate hexagon, XP bar; repainted only when one of them changes
const px = (hp, ult, xp) => ev(([hp, ult, xp]) => { const S = window.__SV, g = S.game, P = g.player, v = g.hud.visor, C = v.cluster; for (let k = 0; k < 30; k++) { P.hp = P.maxHp * hp; P.ult = ult; g.hero.prof.xp = Math.round(xp * 100); S.step(1); }
  const d = C.ctx.getImageData(0, 0, C.cw, C.ch).data, at = (x, y) => { const i = (Math.round(y) * C.cw + Math.round(x)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }, cx = C.cw / 2, R = 182, arc = (deg) => at(cx + Math.cos(deg * Math.PI / 180) * R, 266 + Math.sin(deg * Math.PI / 180) * R);
  return { left: arc(215), mid: arc(262), right: arc(325), hexLow: at(cx, 322 + 40), hexHigh: at(cx, 322 - 40), xpL: at(cx - 140, 452), xpR: at(cx + 140, 452), ver: C.tex.version, sig: v.sig(''), need: 0 }; }, [hp, ult, xp]);
const blue = (c) => c[2] > 170 && c[2] > c[0] * 1.5 && c[3] > 200, dark = (c) => c[0] < 40 && c[1] < 60 && c[2] < 90 && c[3] > 100, red = (c) => c[0] > 200 && c[1] < 190 && c[3] > 200, gold = (c) => c[0] > 220 && c[1] > 180 && c[2] < 210;
const p1 = await px(1, 0, 0), p2 = await px(0.5, 60, 0.5), p3 = await px(0.2, 100, 0.5);
check('at full health the whole arch is lit, the hexagon is empty and the cluster says 100%', blue(p1.left) && blue(p1.mid) && blue(p1.right) && dark(p1.hexLow) && dark(p1.hexHigh) && /,100,0,/.test(p1.sig), JSON.stringify(p1));
check('at half health the arch is lit on the left half only; at 60% charge the hexagon is filled low and empty high', blue(p2.left) && dark(p2.right) && blue(p2.hexLow) && dark(p2.hexHigh) && /,5[01],60,/.test(p2.sig), JSON.stringify(p2));
check('at low health the arch turns red; a full ultimate turns the hexagon gold', red(p3.left) && dark(p3.right) && gold(p3.hexLow) && gold(p3.hexHigh), JSON.stringify(p3));
const still = await ev(() => { const S = window.__SV, g = S.game, P = g.player, v = g.hud.visor; for (let k = 0; k < 30; k++) { P.hp = P.maxHp; P.ult = 40; S.step(1); } const a = v.cluster.tex.version, r0 = g.hud.redraws; for (let k = 0; k < 144; k++) { P.hp = P.maxHp; P.ult = 40; P.energy = P.maxEnergy * (0.3 + 0.004 * k); S.step(1); } const b = v.cluster.tex.version; for (let k = 0; k < 20; k++) { P.hp = P.maxHp * 0.8; P.ult = 40; S.step(1); } return { still: b - a, afterHit: v.cluster.tex.version - b }; });
check('the cluster is not repainted in 2 s of standing still, even while the energy bar moves; it is repainted when health changes', still.still === 0 && still.afterHit >= 1, JSON.stringify(still));

// changing hero swaps the display
await start('tempestforge'); const s2 = await state(); const drawn = await ev(() => { const V = window.__SV.game.hud.vitals, d = V.ctx.getImageData(0, 0, V.cw, V.ch).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 10) n++; return n > V.cw * V.ch * 0.3; });
check('going back to another hero brings the comic cluster back, painted, and hides the visor', s2.comic && !s2.shown && drawn, JSON.stringify({ s2, drawn }));
const pe = t.errors.map((e) => e.split('\n')[0]); check('no page errors', pe.length === 0, JSON.stringify(pe.slice(0, 4)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
