// Smoke test: every hero + every enemy kind runs for a few simulated seconds with button mashing and nothing throws.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
const inj = (o) => t.page.evaluate((o) => { window.__SV.game.input.inject = o; }, o);
const step = (n) => t.page.evaluate((n) => window.__SV.step(n), n);
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const mash = (k, extra = {}) => ({ head, left: { p: [-0.25, 1.3, -0.35], q: [0, 0, 0, 1], trigger: k % 2, grip: (k >> 1) % 2, a: k % 5 === 0, b: k % 7 === 0, sx: 0, sy: (k % 3) - 1 }, right: { p: [0.25, 1.3, -0.35], q: [0, 0, 0, 1], trigger: (k + 1) % 2, grip: (k >> 2) % 2, a: k % 4 === 0, b: k % 6 === 0 }, ...extra });
// boss phases
await t.page.evaluate(() => { window.__SV.start('aetherion', 'titan'); });
for (let phase = 1; phase <= 3; phase++) {
  await step(180); const b = await t.page.evaluate((phase) => { const g = window.__SV.game; const e = g.enemies.list.find((x) => x.kind === 'titan'); if (!e) return null; const r = { phase: e.phase, hp: Math.round(e.hp), max: Math.round(e.maxHp), inv: e.invulnerable, enemies: g.enemies.count, proj: g.projectiles.active }; e.hp = e.maxHp * (phase === 1 ? 0.6 : 0.3); return r; }, phase);
  console.log('titan', JSON.stringify(b));
}
await step(300);
await t.page.evaluate(() => { const g = window.__SV.game; const e = g.enemies.list.find((x) => x.kind === 'titan'); if (e) { e.invulnerable = false; e.hurt(1e9, null, 1, {}); } });
await step(60); console.log('after titan kill', await t.page.evaluate(() => ({ nightjar: window.__SV.game.hero && JSON.stringify(Object.keys(window.__SV.game.enemies.list)), unlocked: JSON.parse(localStorage.getItem('skyline-vanguard/save/v1') || '{}').heroes?.nightjar?.unlocked })));
const bad = t.errors.concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource/.test(l)));
console.log('page errors:', bad.slice(0, 8)); await t.close();
