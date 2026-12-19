// First-person screenshots in the real game (no headset): your hands and arms for a few heroes and finger states.
// node tests/visual/fp.mjs [outDir]   -> fp-<n>.png per shot
import { launch, sleep } from '../xr/harness.mjs';
const OUT = process.argv[2] || '/tmp/claude-0/s/024235900649/scratchpad/vis/';
const t = await launch({ iwer: false, width: 800, height: 600 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
await t.page.evaluate(() => { for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = 'none'; } });
const shots = JSON.parse(process.argv[3] || 'null') || [
  ['threadrunner', {}, {}, 'relaxed'], ['threadrunner', { grip: 1, thumbTouch: true }, { trigger: 1, indexTouch: true }, 'grip + web sign'],
  ['aetherion', { trigger: 1 }, { trigger: 1 }, 'repulsors (open palms)'], ['earthshatter', { grip: 1, trigger: 1, thumbTouch: true }, { grip: 1, thumbTouch: true }, 'fists'],
  ['tempestforge', { trigger: 1 }, { grip: 1, trigger: 0, thumbTouch: true }, 'point + fist'], ['razorback', { grip: 1 }, { grip: 1 }, 'spell hands'],
];
let n = 0;
for (const [hero, L, R, label] of shots) {
  await t.page.evaluate(([hero, L, R]) => {
    const S = window.__SV, g = S.game; if (!g.hero || g.hero.id !== hero || g.mode !== 'mission') S.start(hero, 'patrol');
    g.player.teleport(0, 118, 40, 0); g.enemies.clear && g.enemies.clear();
    const a = -0.62, q = [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
    g.input.inject = { head: { p: [0, 1.6, 0], q }, left: { p: [-0.2, 1.22, -0.42], q: [0, 0, 0, 1], ...L }, right: { p: [0.2, 1.22, -0.42], q: [0, 0, 0, 1], ...R } };
    S.step(20);
  }, [hero, L, R]);
  await sleep(300); n++; await t.page.screenshot({ path: `${OUT}fp-${n}.png` }); console.log(n, hero, label);
}
console.log('errors', t.errors.slice(0, 5)); await t.close();
