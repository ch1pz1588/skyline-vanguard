// The settings rows, shared by the pause menu, the VR main menu and the HQ console, so every place changes the same options.
import { Settings } from '../core/settings.js';
import { BODY } from '../game/player.js';

const pct = (v) => `${Math.round(v * 100)}%`;
const near = (vals, v) => vals.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(vals[b] - v) ? i : b), 0);
const step = (k, vals, d) => { const i = near(vals, Settings.get(k)); Settings.set(k, vals[Math.max(0, Math.min(vals.length - 1, i + d))]); };
const cycle = (k, vals) => { const i = near(vals, Settings.get(k)); Settings.set(k, vals[(i + 1) % vals.length]); };

/** Rows: { id, label, value, minus?, plus?, act? (a tap on the value) }. */
export function settingsRows(g) {
  const S = Settings, push = [0.7, 0.85, 1, 1.15, 1.3, 1.5], vol = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], adj = [-0.15, -0.12, -0.09, -0.06, -0.03, 0, 0.03, 0.06, 0.09, 0.12, 0.15];
  const vig = [0, 0.35, 0.7, 1], vigN = ['Off', 'Low', 'Medium', 'High'], q = ['auto', 'low', 'med', 'high'], qN = ['Auto', 'Low', 'Medium', 'High'], hap = [0, 0.5, 1], hapN = ['Off', 'Low', 'Full'];
  const tilt = [-30, -25, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25, 30], tl = S.get('aimTilt') || 0, tiltN = !tl ? 'Level' : `${Math.abs(tl)}° ${tl > 0 ? 'higher' : 'lower'}`;
  const turnN = S.get('turn') === 'smooth' ? 'Smooth' : `Snap ${S.get('snapDeg')}°`;
  const ga = S.get('groundAdj') || 0, gaN = Math.abs(ga) < 0.005 ? 'Auto' : `${ga < 0 ? 'Closer' : 'Farther'} ${Math.round(Math.abs(ga) * 100)} cm`;
  return [
    { id: 'push', label: 'Movement sensitivity', value: pct(S.get('pushPower')), minus: () => step('pushPower', push, -1), plus: () => step('pushPower', push, 1) },
    { id: 'ground', label: 'Ground for your hands', value: gaN, minus: () => step('groundAdj', adj, -1), plus: () => step('groundAdj', adj, 1) },
    { id: 'calib', label: `Body height ${Math.round(BODY.rest * 100)} cm${g.standH ? ` (you: ${Math.round(g.standH * 100)} cm)` : ''}`, value: g.heightCal ? 'Measuring…' : 'RECALIBRATE', act: () => g.calibrateHeight() },
    { id: 'turn', label: 'Turning', value: turnN, act: () => { if (S.get('turn') === 'smooth') { S.set('turn', 'snap'); S.set('snapDeg', 30); } else if (S.get('snapDeg') < 45) S.set('snapDeg', 45); else S.set('turn', 'smooth'); } },
    { id: 'vig', label: 'Comfort vignette', value: vigN[near(vig, S.get('vignette'))], act: () => cycle('vignette', vig) },
    { id: 'vol', label: 'Sound volume', value: pct(S.get('volume')), minus: () => step('volume', vol, -1), plus: () => step('volume', vol, 1) },
    { id: 'music', label: 'Music volume', value: pct(S.get('music')), minus: () => step('music', vol, -1), plus: () => step('music', vol, 1) },
    { id: 'gfx', label: 'Graphics', value: qN[Math.max(0, q.indexOf(S.get('quality')))], act: () => { S.set('quality', q[(Math.max(0, q.indexOf(S.get('quality'))) + 1) % 4]); g.applyQuality && g.applyQuality(); } },
    { id: 'hap', label: 'Controller vibration', value: hapN[near(hap, S.get('haptics'))], act: () => cycle('haptics', hap) },
    { id: 'aim', label: 'Aim assist', value: S.get('aimAssist') ? 'On' : 'Off', act: () => S.set('aimAssist', !S.get('aimAssist')) },
    { id: 'tilt', label: 'Aim height (where shots go)', value: tiltN, minus: () => step('aimTilt', tilt, -1), plus: () => step('aimTilt', tilt, 1) },
    { id: 'fps', label: 'Show frame rate', value: S.get('showFps') ? 'On' : 'Off', act: () => S.set('showFps', !S.get('showFps')) },
    { id: 'stick', label: 'Stick walking (accessibility)', value: S.get('stickMove') ? 'On' : 'Off', act: () => S.set('stickMove', !S.get('stickMove')) },
    { id: 'all', label: 'All heroes unlocked (testing)', value: S.get('unlockAll') ? 'On' : 'Off (find spirits)', act: () => S.set('unlockAll', !S.get('unlockAll')) },
  ];
}

/** Draw the rows into a panel area as two columns; buttons get ids prefixed with `pre`. */
export function drawSettings(p, g, x, y, w, pre, { rowH = 74, size = 30, cols = 2, gap = 14 } = {}) {
  const rows = settingsRows(g), cw = (w - gap * (cols - 1)) / cols, per = Math.ceil(rows.length / cols);
  rows.forEach((r, k) => {
    const cx = x + Math.floor(k / per) * (cw + gap), cy = y + (k % per) * rowH, bh = rowH - 12;
    p.rect(cx, cy, cw, bh, 'rgba(20,30,60,0.75)', 14, THEME_LINE);
    p.text(r.label, cx + 16, cy + bh / 2, { size: size * 0.86, color: '#cfe0ff', maxW: cw * 0.5 });
    const vx = cx + cw * 0.53, vw = cw * 0.47 - 10;
    if (r.minus) {
      const sb = Math.min(bh - 12, 58); // small square - and + buttons, the value between them
      p.btn(pre + r.id + '-', vx, cy + (bh - sb) / 2, sb, sb, '–', r.minus, { size: size * 1.2 });
      p.text(r.value, vx + vw / 2, cy + bh / 2, { size: size * 0.95, align: 'center', weight: 700, maxW: vw - 2 * sb - 12 });
      p.btn(pre + r.id + '+', vx + vw - sb, cy + (bh - sb) / 2, sb, sb, '+', r.plus, { size: size * 1.2 });
    } else p.btn(pre + r.id, vx, cy + 6, vw, bh - 12, r.value, r.act, { size: size * 0.88 });
  });
  return y + per * rowH;
}
const THEME_LINE = '#3d5a9e';
