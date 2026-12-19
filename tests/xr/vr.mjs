// Shared helpers for the headset tests that drive the game with injected controller poses (no real XR session).
import { launch, sleep } from './harness.mjs';
export { sleep };
export const OUT = '/tmp/claude-0/s/024235900649/scratchpad/';
export function checker() {
  const c = { fails: 0, check(n, ok, x = '') { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) c.fails++; } };
  return c;
}
/** A direction (from the controller to a target) as the controller's orientation (its -Z points at the target). */
export const qFromDir = (d) => { const [x, y, z] = d; const dot = -z; const cx = y, cy = -x, cz = 0; const w = 1 + dot; const l = Math.hypot(cx, cy, cz, w) || 1; return [cx / l, cy / l, cz / l, w / l]; };
/** Open the game page, wait until it is ready, and return helpers bound to it. */
export async function open(opts = {}) {
  const t = await launch({ iwer: false, width: 1280, height: 720, ...opts });
  await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 120000 });
  await t.page.evaluate(() => { for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = 'none'; } });
  const ev = (f, a) => t.page.evaluate(f, a);
  const step = (n) => ev((n) => window.__SV.step(n), n);
  const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
  const st = { right: { p: [0.3, 1.3, -0.2], q: [0, 0, 0, 1] }, left: { p: [-0.3, 1.3, -0.2], q: [0, 0, 0, 1] } };
  const inj = () => ev((o) => { window.__SV.game.input.inject = o; }, { head, ...st });
  /** Aim the right controller at a button on a panel (path from the game object, e.g. 'hub.con', 'pause.panel') and pull the trigger once. */
  async function click(path, id, { hold = false } = {}) {
    const tgt = await ev(([path, id]) => {
      const g = window.__SV.game, p = path.split('.').reduce((o, k) => o && o[k], g); if (!p || !p.mesh.visible) return null; p.refresh && p.refresh();
      const b = p.buttons.find((q) => q.id === id); if (!b) return null;
      const v = new g.camera.position.constructor((b.x + b.w / 2) / p.ppm - p.w / 2, p.h / 2 - (b.y + b.h / 2) / p.ppm, 0); p.mesh.updateMatrixWorld(true); p.mesh.localToWorld(v);
      const r = g.rig.group; r.updateMatrixWorld(true); r.worldToLocal(v); return [v.x, v.y, v.z, b.enabled];
    }, [path, id]);
    if (!tgt) { console.log('  (no button)', path, id); return false; }
    const P = st.right.p, d = [tgt[0] - P[0], tgt[1] - P[1], tgt[2] - P[2]]; const l = Math.hypot(...d); const dn = d.map((v) => v / l);
    st.right = { p: P, q: qFromDir(dn), trigger: 0 }; await inj(); await step(2);
    st.right = { p: P, q: qFromDir(dn), trigger: 1 }; await inj(); await step(1); if (hold) return tgt[3] !== false; // (hold: keep squeezing)
    st.right = { p: P, q: qFromDir(dn), trigger: 0 }; await inj(); await step(2);
    st.right = { p: [0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; return tgt[3] !== false;
  }
  async function shot(name) { await inj(); await step(3); await sleep(200); await t.page.screenshot({ path: OUT + name + '.png' }); }
  const pageErrors = () => t.errors.concat(t.logs.filter((l) => /^(error|warning: .*(three|webgl))/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall/.test(l)));
  return { t, ev, step, head, st, inj, click, shot, pageErrors };
}
