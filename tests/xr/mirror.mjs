// The HQ mirror (your own hero, seen as a true mirror image) and a model hero's own forearms in first person.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? '  ' + extra : ''}`); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a);
await ev(() => window.__SV.modelsReady());
// stand somewhere at HQ (dx: metres in front of the glass, dz: along it), with the right hand at rp (room space)
const stand = (hero, dx, dz, rp = [0.1, 1.1, 0.28], steps = 30) => ev(([hero, dx, dz, rp, steps]) => {
  const S = window.__SV, g = S.game, V = g.rig.head.constructor, Q = g.rig.headQ.constructor, M = g.mirror; if (!g.hero || g.hero.id !== hero || g.mode !== 'world') S.hub(hero); g.player.invuln = 1e9;
  const q = new Q().setFromUnitVectors(new V(0, 0, -1), new V(1, 0, 0)); g.player.teleport(M.c.x - dx, M.c.y + 0.02, M.c.z + dz, 0); g.player.vel.set(0, 0, 0);
  g.input.inject = { head: { p: [0, 1.6, 0], q: [q.x, q.y, q.z, q.w] }, left: { p: [-0.1, 1.1, -0.28], q: [q.x, q.y, q.z, q.w] }, right: { p: rp, q: [q.x, q.y, q.z, q.w] } }; S.step(steps);
  const av = M.avatar, R = (p) => new V(2 * M.c.x - p.x, p.y, p.z), out = { showing: M.showing, built: !!av, key: M.key, hero: g.hero.id };
  if (av && M.showing) { g.scene.updateMatrixWorld(true); const b = av.body.b, hp = b.head.getWorldPosition(new V()), hr = b.handR.getWorldPosition(new V()), hl = b.handL.getWorldPosition(new V()), me = g.rig.head, mr = g.player.handVis(1), ml = g.player.handVis(0);
    out.headErr = +hp.distanceTo(R(me)).toFixed(2); out.rightErr = +hr.distanceTo(R(mr)).toFixed(2); out.leftErr = +hl.distanceTo(R(ml)).toFixed(2); out.behindGlass = hp.x > M.c.x; out.det = +M.root.matrixWorld.determinant().toFixed(2); out.model = !!av.body.model; out.tris = g.renderer.info.render.triangles; }
  return out;
}, [hero, dx, dz, rp, steps]);
const far = await stand('tempestforge', 6, 0);
check('away from the mirror there is no reflection (nothing is built or drawn for it)', !far.showing && !far.built, JSON.stringify(far));
const near = await stand('tempestforge', 1.7, 0);
check('in front of it your hero stands in the glass, as far behind it as you are in front', near.showing && near.behindGlass && near.headErr < 0.2 && near.hero === 'tempestforge', JSON.stringify(near));
check('it is a true mirror image (drawn through a flip), and for Tempest Forge it is the 3D model', near.det < -0.9 && near.model === true, JSON.stringify({ det: near.det, model: near.model }));
const up = await stand('tempestforge', 1.7, 0, [0.15, 1.85, 0.45]);
check('its hands are where your hands are: raise your right hand and the hand on that side of the glass goes up', up.rightErr < 0.2 && up.leftErr < 0.2, JSON.stringify({ right: up.rightErr, left: up.leftErr }));
const mk = await stand('monkey', 1.7, 0.3);
check('it follows whoever you are: change to the monkey and the monkey is in the mirror', mk.showing && mk.key.startsWith('monkey') && mk.model === false && mk.headErr < 0.2, JSON.stringify(mk));
const side = await stand('monkey', 1.7, 2.4);
check('step out to the side and the reflection goes', !side.showing, JSON.stringify(side));
const gone = await ev(() => { const S = window.__SV, g = S.game; S.step(72 * 21); return { built: !!g.mirror.avatar }; });
check('walk off and after a while the copy is let go of', !gone.built, JSON.stringify(gone));
const solid = await ev(() => { const g = window.__SV.game, M = g.mirror, h = g.collision.raycast(M.c.x - 2, M.c.y + 1, M.c.z, 1, 0, 0, 6); return { t: h ? +h.t.toFixed(2) : null }; });
check('the mirror is solid (you cannot walk into the glass)', solid.t !== null && solid.t > 1.7 && solid.t < 2.1, JSON.stringify(solid));
// first-person forearms
const arms = await ev(() => { const S = window.__SV, g = S.game; S.hub('tempestforge'); S.step(5); const f = g.hero.arms.arms[1].fore, a = { model: !!f.geometry.userData.shared, map: !!f.material.map, tris: f.geometry.index.count / 3 }; S.hub('bastion'); S.step(5); const f2 = g.hero.arms.arms[1].fore; return { tempest: a, aetherion: { model: !!f2.geometry.userData.shared, map: !!f2.material.map } }; });
check('in first person Tempest Forge wears his model\'s own forearms (a hero without a model of his own, Bastion here, keeps the built-in ones; the key is still called aetherion in this test)', arms.tempest.model && arms.tempest.map && arms.tempest.tris > 500 && !arms.aetherion.model && !arms.aetherion.map, JSON.stringify(arms));
const errs = t.errors.filter((e) => !/ERR_TUNNEL|fonts\.g|GPU stall/.test(e));
check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 3)));
await t.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
