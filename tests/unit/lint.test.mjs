// A note written in the middle of a line turns the rest of that line into a note too. That has cut off working code several times
// (0.19 to 0.21: enemy damage became NaN). This looks for statements sitting behind a "//" on a line that starts with code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Script } from 'node:vm';

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? (f === 'models' ? [] : walk(p)) : p.endsWith('.js') ? [p] : []; });
const CODE = /\/\/[^\n]*?[).:;]\s+(this\.[A-Za-z_.]+ [-+*]?= |this\.[A-Za-z_.]+\(|const [A-Za-z_{[][^;]* = |let [A-Za-z_]+ = |if \(|for \(const|return [a-z_(]|g\.[a-z]+\.[A-Za-z]+\(|P\.[A-Za-z.]+ [-+*]?= )/;

test('no code is hidden behind a mid-line note', () => {
  const hits = [];
  for (const f of walk('src')) readFileSync(f, 'utf8').split('\n').forEach((l, i) => { const s = l.trim(); if (s.startsWith('//') || s.startsWith('*') || s.startsWith('/*')) return; const k = l.indexOf(' // '); if (k >= 0 && CODE.test(l.slice(k))) hits.push(`${f}:${i + 1}: ${l.slice(k, k + 120)}`); });
  assert.deepEqual(hits, []);
});

test('distributed game bundle is valid JavaScript', () => {
  assert.doesNotThrow(() => new Script(readFileSync('dist/game.js', 'utf8'), { filename: 'dist/game.js' }));
});
