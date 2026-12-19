// The real thing as far as a PC-less sandbox can get: Meta's IWER emulates a Quest 3 + Touch controllers, the game starts a genuine WebXR session,
// reads the emulated controllers, clicks the HQ console with a controller ray, deploys, jumps, and runs under the XR frame loop.
import { launch, sleep } from './harness.mjs';
const OUT = '/tmp/claude-0/s/024235900649/scratchpad/';
const t = await launch({ iwer: true, width: 640, height: 360, stereo: false, query: '?test=1' });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 });
let fails = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a);
const r = await ev(async () => { try { await window.__SV.game.enterVR(); return { ok: true }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
check('enterVR() starts a WebXR session', r.ok, r.err || ''); if (!r.ok) { console.log(t.errors, t.logs.slice(-8)); await t.close(); process.exit(1); }
await sleep(1500);
const s0 = await ev(() => { const g = window.__SV.game; return { presenting: g.renderer.xr.isPresenting, mode: g.mode, title: g.title.panel.mesh.visible, frames: g.frames, L: g.input.left.present, R: g.input.right.present, modeR: g.input.right.mode }; });
check('presenting, at the VR main menu', s0.presenting && s0.mode === 'menu' && s0.title, JSON.stringify(s0));
check('both emulated controllers are read', s0.L && s0.R && s0.modeR === 'controller');
const f1 = s0.frames; await sleep(1000); const f2 = (await ev(() => window.__SV.game.frames)); check('XR frame loop is running', f2 - f1 > 3, `${f2 - f1} frames/s in software GL`);
// move the emulated right controller and see the game's hand follow (room-local -> world, turned with the body)
await ev(() => { const c = window.__xrdev.controllers.right; c.position.set(0.5, 1.4, -0.4); });
await sleep(600); const hp = await ev(() => { const g = window.__SV.game, w = g.rig.hands[1].pos.clone().sub(g.rig.pos); w.applyAxisAngle(new w.constructor(0, 1, 0), -g.rig.yaw); return [w.x, w.y, w.z].map((v) => +v.toFixed(2)); }); check('game hand follows the emulated controller (grip offset allowed)', Math.abs(hp[0] - 0.5) < 0.12 && Math.abs(hp[2] + 0.4) < 0.15, JSON.stringify(hp));
/** Aim the emulated right controller's ray at a button (panel path from the game, button id) and pull the trigger. */
async function rayClick(path, id) {
  // (aimed twice: the ray starts a little away from the grip, so the second pass aims from where the first one put the ray's start)
  const aimOnce = (start) => ev(([path, id, start]) => {
    const g = window.__SV.game, p = path.split('.').reduce((o, k) => o && o[k], g); if (!p || !p.mesh.visible) return null; p.refresh && p.refresh(); const b = p.buttons.find((q) => q.id === id); if (!b) return null;
    const V = g.camera.position.constructor, v = new V((b.x + b.w / 2) / p.ppm - p.w / 2, p.h / 2 - (b.y + b.h / 2) / p.ppm, 0); p.mesh.updateMatrixWorld(true); p.mesh.localToWorld(v);
    v.sub(g.rig.pos).applyAxisAngle(new V(0, 1, 0), -g.rig.yaw); const from = start ? new V(...start) : new V(0.25, 1.25, -0.25); const d = v.clone().sub(from).normalize();
    const q = new g.camera.quaternion.constructor().setFromUnitVectors(new V(0, 0, -1), d); const c = window.__xrdev.controllers.right; c.position.set(0.25, 1.25, -0.25); c.quaternion.set(q.x, q.y, q.z, q.w); return true;
  }, [path, id, start]);
  if (!(await aimOnce(null))) return null; await sleep(500);
  const rayStart = await ev(() => { const g = window.__SV.game, w = g.rig.hands[1].rpos.clone().sub(g.rig.pos); w.applyAxisAngle(new w.constructor(0, 1, 0), -g.rig.yaw); return [w.x, w.y, w.z]; }); await aimOnce(rayStart); await sleep(500);
  await ev(() => window.__xrdev.controllers.right.updateButtonValue('trigger', 1)); await sleep(350); await ev(() => window.__xrdev.controllers.right.updateButtonValue('trigger', 0)); await sleep(800); return true;
}
const clicked = await rayClick('title.panel', 'play');
const s1 = await ev(() => { const g = window.__SV.game; return { mode: g.mode, hq: g.atHQ(), title: g.title.panel.mesh.visible, rest: +window.__SV.state().rest.toFixed(2) }; });
check('trigger click on PLAY (controller ray) enters the open world on the HQ roof', clicked && s1.mode === 'world' && s1.hq && !s1.title, JSON.stringify(s1));
check('your body height was measured from the headset (hands reach the ground)', s1.rest > 0.6 && s1.rest < 0.7, String(s1.rest));
// walk up to the City Patrol giver (teleport next to it) and accept its activity with the ray
await ev(() => { const g = window.__SV.game, gv = g.activities.givers.find((v) => v.m.id === 'patrol'); g.player.teleport(gv.x, gv.y + 0.05, gv.z + 2.2, 0); }); await sleep(1200);
await rayClick('activities.panel', 'actgo');
const s2 = await ev(() => { const g = window.__SV.game; return { mode: g.mode, mission: g.missions.active && g.missions.active.id, hud: g.hud.group.visible }; });
check('trigger click on a giver\'s ACCEPT starts the activity in the world', s2.mode === 'world' && s2.mission === 'patrol' && s2.hud, JSON.stringify(s2));
// Gorilla-style movement through the real XR input path: plant both controllers on the roof, sweep them back, the body moves forward
const C = (l, r) => ev((a) => { const d = window.__xrdev.controllers; d.left.position.set(...a[0]); d.right.position.set(...a[1]); }, [l, r]);
await C([-0.25, 1.1, -0.35], [0.25, 1.1, -0.35]); await sleep(300);
const p0 = await ev(() => { const g = window.__SV.game; return [g.rig.head.x, g.rig.head.y, g.rig.head.z]; });
for (let k = 1; k <= 6; k++) { const y = 1.1 - k * 0.0833; await C([-0.25, y, -0.4], [0.25, y, -0.4]); await sleep(60); } await sleep(300); // lower the hands onto the roof
let planted = false; for (let i = 0; i < 10 && !planted; i++) { planted = await ev(() => window.__SV.game.player.planted); if (!planted) await sleep(120); } // (the XR loop runs in real time: poll a moment)
for (let k = 1; k <= 10; k++) { await C([-0.25, 0.6, -0.4 + k * 0.065], [0.25, 0.6, -0.4 + k * 0.065]); await sleep(60); }
const p1 = await ev(() => { const g = window.__SV.game; return [g.rig.head.x, g.rig.head.y, g.rig.head.z]; }); const moved = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
check('controllers on the ground plant the hands (XR input)', planted === true);
check('sweeping planted hands back moves the body forward (XR input)', moved > 0.35, `moved ${moved.toFixed(2)} m`);
await C([-0.25, 1.1, 0.25], [0.25, 1.1, 0.25]); await sleep(500);
// push down hard and let go: a jump
for (let k = 1; k <= 6; k++) { const y = 1.1 - k * 0.0667; await C([-0.25, y, -0.3], [0.25, y, -0.3]); await sleep(60); } await sleep(500); const y0 = await ev(() => window.__SV.game.rig.head.y); // standing on the hands
await ev(() => { window.__SV.peak = 0; window.__SV.stop = false; const g = window.__SV.game; const f = () => { window.__SV.peak = Math.max(window.__SV.peak, g.rig.head.y); if (!window.__SV.stop) requestAnimationFrame(f); }; f(); });
for (let k = 1; k <= 4; k++) { await C([-0.25, 0.7 - k * 0.1, -0.3], [0.25, 0.7 - k * 0.1, -0.3]); await sleep(30); } // a quick 40 cm push
await C([-0.25, 1.35, -0.3], [0.25, 1.35, -0.3]); await sleep(900);
const peak = await ev(() => { window.__SV.stop = true; return window.__SV.peak; }); check('pushing down fast and letting go jumps you above the push (XR input)', peak > y0 + 0.4 + 0.12, `standing ${y0.toFixed(2)} peak ${peak.toFixed(2)} (push 0.40)`);
// Tether: out in the open air beside the HQ, aim the right controller at a facade and pull the trigger (all through the XR input path)
await ev(() => { const g = window.__SV.game; g.settings.set('unlockAll', true); g.transform('threadrunner', { instant: true }); g.player.teleport(0, 56, 40, Math.PI); }); // a hero with thread lines
const searchAim = () => ev(() => {
  const g = window.__SV.game; if (g.rig.head.y < 45) { g.player.teleport(0, 56, 40, Math.PI); g.player.vel.set(0, 0, 0); return null; } // (back up if it fell past the facades: the XR loop runs in real time)
  const o = g.rig.hands[1].pos, col = g.collision; let best = null, bestScore = -1e9; const yaw = g.rig.yaw;
  for (let yd = -70; yd <= 70; yd += 5) for (let pd = -5; pd <= 40; pd += 5) {
    const yw = yd * Math.PI / 180 + yaw + Math.PI, pt = pd * Math.PI / 180; const d = [Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)];
    const h = col.raycast(o.x, o.y, o.z, d[0], d[1], d[2], 90); if (!h || h.t < 14 || h.t > 60 || h.y < o.y - 2 || h.i < 0) continue; const score = -Math.abs(h.t - 28) - Math.abs(yd) * 0.1; if (score > bestScore) { bestScore = score; best = { d, t: h.t }; }
  }
  if (!best) return null; const c = Math.cos(-yaw), sn = Math.sin(-yaw); const lx = best.d[0] * c + best.d[2] * sn, lz = -best.d[0] * sn + best.d[2] * c, ly = best.d[1];
  const w = 1 - lz, cx = ly, cy = -lx, m = Math.hypot(cx, cy, w); const ctl = window.__xrdev.controllers.right; const hp = [o.x - g.rig.pos.x, o.y - g.rig.pos.y, o.z - g.rig.pos.z]; ctl.position.set(...hp); ctl.quaternion.set(cx / m, cy / m, 0, w / m); ctl.updateButtonValue('trigger', 1); return { dist: +best.t.toFixed(1), y: +g.rig.head.y.toFixed(1) };
});
let aimInfo = null; for (let i = 0; i < 25 && !aimInfo; i++) { aimInfo = await searchAim(); if (!aimInfo) await sleep(200); }
await sleep(700); const s4 = await ev(() => { const g = window.__SV.game; const L = g.hero.lines[1]; return { on: L.on, attached: L.attached, len: +L.len.toFixed(1), speed: +g.player.speed.toFixed(1) }; }); await ev(() => window.__xrdev.controllers.right.updateButtonValue('trigger', 0));
check('Threadrunner: trigger fires a thread line that attaches to a building (XR input)', !!aimInfo && s4.attached, JSON.stringify({ aimInfo, s4 }));
const info = await ev(() => { const g = window.__SV.game; return { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, fps: Math.round(g.fps), ipd: g.rig.halfIpd }; }); console.log('INFO render:', JSON.stringify(info));
await ev(() => window.__SV.game.setPaused(true)); await sleep(300); check('pause menu opens under XR', (await ev(() => window.__SV.game.pause.isOpen)) === true);
await ev(() => window.__SV.game.session.end()); await sleep(800); const s5 = await ev(() => { const g = window.__SV.game; return { presenting: g.renderer.xr.isPresenting, mode: g.mode }; }); check('ending the session returns to the landing page state', !s5.presenting && s5.mode === 'attract', JSON.stringify(s5));
const errs = t.errors.map((e) => e.split('\n')[0]).concat(t.logs.filter((l) => /^(error|warning)/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall|ReadPixels|GL Driver Message/.test(l))); check('no page errors or warnings', errs.length === 0, JSON.stringify(errs.slice(0, 8)));
console.log(fails ? `\n${fails} CHECK(S) FAILED` : '\nALL CHECKS PASSED'); await t.close(); process.exit(fails ? 1 : 0);
