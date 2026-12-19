import { launch, sleep } from './harness.mjs';
const t = await launch({ iwer: false, width: 960, height: 540 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 }).catch((e) => console.log('not ready', e.message));
await sleep(1500);
await t.page.screenshot({ path: '/tmp/claude-0/s/024235900649/scratchpad/attract.png' });
const info = await t.page.evaluate(() => { const g = window.__SV.game; return { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, frames: g.frames, boxes: g.collision.n, gl: !!g.renderer.getContext() }; });
console.log(JSON.stringify(info)); console.log('errors:', t.errors.slice(0, 5)); console.log(t.logs.filter((l) => !l.startsWith('log')).slice(0, 8));
await t.close();
