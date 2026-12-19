// Screenshots from a few camera spots (no XR): HQ from outside, launch pad, street level.
import { launch, sleep } from './harness.mjs';
const OUT = '/tmp/claude-0/s/024235900649/scratchpad/';
const t = await launch({ iwer: false, width: 960, height: 540 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
await t.page.evaluate(() => { for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = 'none'; } });
const spots = JSON.parse(process.argv[2] || '[]');
await t.page.evaluate(() => window.__SV.start('aetherion', 'patrol'));
for (const [name, x, y, z, yaw, pitch] of spots) {
  await t.page.evaluate(([x, y, z, yaw, pitch]) => { const g = window.__SV.game; g.player.teleport(x, y, z, yaw); const a = pitch / 2, q = [Math.sin(a), 0, 0, Math.cos(a)]; g.input.inject = { head: { p: [0, 1.6, 0], q }, left: null, right: null }; window.__SV.step(3); }, [x, y, z, yaw, pitch]);
  await sleep(500); await t.page.screenshot({ path: OUT + name + '.png' });
}
console.log('errors', t.errors.slice(0, 3)); await t.close();
