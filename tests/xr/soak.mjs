// Soak: every form played for 36 s of game time by random hands, buttons and head turns, among enemies that fight back (no invulnerability).
// Looks for what the scripted suites cannot: crashes, error reports, numbers going bad (NaN health was shipped in 0.19 to 0.21), leaving the world.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180, query: '?test=1&traffic=1' }); // (0.27: with the traffic's hitboxes on, as in the real game)
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const heroes = process.argv[2] ? process.argv[2].split(',') : ['monkey', 'threadrunner', 'aetherion', 'tempestforge', 'earthshatter', 'bastion', 'razorback', 'redline', 'dealer'];
for (const id of heroes) {
  const r = await t.page.evaluate(([id, seed]) => { const S = window.__SV, g = S.game; let s = seed; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    g.settings.set('unlockAll', true); S.start(id, 'patrol'); g.player.teleport(-259, 0, -288, 0); g.player.vel.set(0, 0, 0); g.errors.length = 0; const warn = []; const cw = console.warn, ce = console.error; console.warn = (...a) => warn.push(a.map(String).join(' ').slice(0, 160)); console.error = (...a) => warn.push('E ' + a.map(String).join(' ').slice(0, 160));
    const bad = []; const fin = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
    const H = [{ p: [-0.25, 1.2, -0.3], t: [-0.25, 1.2, -0.3], b: {} }, { p: [0.25, 1.2, -0.3], t: [0.25, 1.2, -0.3], b: {} }]; let yaw = 0, pitch = 0, deaths = 0, lowY = 1e9, minHp = 1e9, wasDead = false, respawns = 0, badMul = 0;
    const Q = g.rig.headQ.constructor, V = g.rig.head.constructor, E = new (g.camera.rotation.constructor)();
    for (let k = 0; k < 2600; k++) {
      if (k % 400 === 0) { for (const [kind, x, z] of [['thug', 2, -6], ['drone', -3, -7], ['brute', 0, -10], ['thug', -5, 3]]) S.spawn(kind, x, 0, z); }
      if (k % 700 === 350) g.player.ult = 100;
      for (let i = 0; i < 2; i++) { const h = H[i]; if (rnd() < 0.08) { const sx = i ? 1 : -1; h.t = [sx * (0.05 + rnd() * 0.5), 0.5 + rnd() * 1.4, -0.75 + rnd() * 0.85]; if (rnd() < 0.25) h.t = [sx * 0.18, 1.58, -0.02]; if (rnd() < 0.15) h.t = [sx * 0.04, 1.3 + rnd() * 0.3, -0.35]; }
        const sp = 0.03 + rnd() * 0.07; for (let j = 0; j < 3; j++) { const d = h.t[j] - h.p[j]; h.p[j] += Math.max(-sp, Math.min(sp, d)); }
        if (rnd() < 0.05) h.b.grip = rnd() < 0.5 ? 1 : 0; if (rnd() < 0.05) h.b.trigger = rnd() < 0.5 ? 1 : 0; h.b.a = rnd() < 0.01; h.b.b = rnd() < 0.01; if (rnd() < 0.004) { h.b.grip = 1; h.b.trigger = 1; H[1 - i].b.grip = 1; H[1 - i].b.trigger = 1; } }
      if (rnd() < 0.02) { yaw += (rnd() - 0.5) * 1.2; pitch = (rnd() - 0.5) * 1.4; } E.set(pitch, yaw, 0, 'YXZ'); const q = new Q().setFromEuler(E);
      g.input.inject = { head: { p: [0, 1.6, 0], q: [q.x, q.y, q.z, q.w] }, left: { p: H[0].p.slice(), q: [0, 0, 0, 1], ...H[0].b }, right: { p: H[1].p.slice(), q: [0, 0, 0, 1], ...H[1].b } };
      try { S.step(1); } catch (e) { bad.push('THROW@' + k + ' ' + String(e.stack || e).slice(0, 500)); break; }
      const P = g.player; if (!fin(P.c) || !fin(P.vel) || !Number.isFinite(P.hp) || !Number.isFinite(P.energy) || !Number.isFinite(P.ult)) { bad.push('NaN player@' + k + ' ' + JSON.stringify({ c: fin(P.c), v: fin(P.vel), hp: P.hp, en: P.energy, ult: P.ult, max: P.maxHp, dead: P.dead })); break; }
      for (const e of g.enemies.list) if (!fin(e.pos) || !Number.isFinite(e.hp)) { bad.push('NaN enemy@' + k + ' ' + e.kind); break; } if (bad.length) break;
      lowY = Math.min(lowY, P.c.y); minHp = Math.min(minHp, P.hp); if (P.dead) { deaths++; } if (wasDead && !P.dead) respawns++; wasDead = P.dead; for (const e of g.enemies.list) if (!(e.passive || Number.isFinite(e.dmgMul) && e.dmgMul > 0)) badMul++; if (P.c.y < -30 || Math.abs(P.c.x) > 700 || Math.abs(P.c.z) > 700) { bad.push('out of world@' + k + ' ' + P.c.toArray().map((v) => Math.round(v))); g.player.teleport(-259, 0, -288, 0); }
    }
    console.warn = cw; console.error = ce;
    return { id, bad, hurt: minHp < g.player.maxHp, died: deaths > 0, respawns, badMul, errs: g.errors.slice(0, 4), warn: [...new Set(warn)].slice(0, 5), lowY: +lowY.toFixed(1), dead: deaths > 0, pos: g.player.c.toArray().map((v) => Math.round(v)), enemies: g.enemies.list.length, live: g.hero.live ? g.hero.live.length : 0 }; }, [id, 12345 + id.length * 77 + (+process.argv[3] || 0)]);
  // (the respawn after a knock-out runs on a 3 s real-time timer, which stepped time does not move: wait for it)
  if (r.dead) { await new Promise((ok) => setTimeout(ok, 3700)); r.backUp = await t.page.evaluate(() => { const g = window.__SV.game; window.__SV.step(2); return !g.player.dead && g.player.hp > 0 && g.player.hp === g.player.maxHp; }); }
  check(`${id}: 36 s of random play among enemies: no crash, no error report, no bad numbers, never out of the world; enemy hits take real health; after a knock-out you are back on your feet with full health 3 s later`, r.bad.length === 0 && r.errs.length === 0 && r.hurt && r.badMul === 0 && (!r.dead || r.backUp), JSON.stringify(r));
}
check('no page errors', t.errors.length === 0, JSON.stringify(t.errors.slice(0, 3).map((e) => e.slice(0, 300))));
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
