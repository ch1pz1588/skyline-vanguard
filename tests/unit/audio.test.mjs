// Every sound is made in code. This renders each one the way the game does and checks it is a usable sound: finite, loud enough to
// hear, not pinned against the limits, and (for one-shots) silent by its last sample so it cannot end on a click.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
const { _BANK, _LOOPS, _SR } = await import('../../src/core/audio.js');

const { renderSound } = await import('../../src/core/audio.js');
const render = (make) => { const [d, f] = make(); let bad = 0; const n0 = Math.floor(d * _SR); for (let i = 0; i < n0; i += 7) if (!Number.isFinite(f(i / _SR, i))) bad++; // (a fresh copy for the finite check: recipes carry filter state)
  const ch = renderSound(make), n = ch.length; let peak = 0, sq = 0, over = 0; for (const v of ch) { peak = Math.max(peak, Math.abs(v)); sq += v * v; if (Math.abs(v) > 1) over++; } return { d, n, peak, rms: Math.sqrt(sq / n), over: over / n, bad, last: Math.abs(ch[n - 1]) }; };
const NEW = ['repulsor', 'blast', 'web', 'webhit', 'whoosh', 'hit', 'explosion', 'cannon', 'stomp', 'shot', 'zap', 'clank', 'land'];

test('every sound renders: no NaN, audible, mostly inside the limits', () => {
  for (const k in _BANK) { const r = render(_BANK[k]); assert.equal(r.bad, 0, k + ' has non-finite samples'); assert.ok(r.peak > 0.15 && r.rms > 0.02, `${k} is too quiet (peak ${r.peak.toFixed(2)}, rms ${r.rms.toFixed(3)})`); assert.equal(r.over, 0, `${k} clips`); }
  for (const k in _LOOPS) { const r = render(_LOOPS[k]); assert.equal(r.bad, 0, k); assert.ok(r.peak > 0.1 && r.over === 0, `${k} loop: peak ${r.peak.toFixed(2)}`); }
});
test('the rebuilt sounds are full but not clipped, and end in silence', () => {
  for (const k of NEW) { const r = render(_BANK[k]); assert.ok(r.peak > 0.5 && r.peak <= 0.951, `${k} peak ${r.peak.toFixed(2)}`); assert.ok(r.rms > 0.07, `${k} is thin (rms ${r.rms.toFixed(3)})`); assert.ok(r.last < 0.02, `${k} ends at ${r.last.toFixed(3)}`); }
});
if (process.env.SV_SOUND_TABLE) for (const k of [...NEW, 'tap', 'pop', 'hurt']) { const r = render(_BANK[k]); console.log(k.padEnd(10), 'peak', r.peak.toFixed(2), 'rms', r.rms.toFixed(3), 'clip%', (r.over * 100).toFixed(2), 'last', r.last.toFixed(3)); }
