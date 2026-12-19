// Contact sheets of the procedural characters (no XR): node tests/visual/sheet.mjs <scene.js> <out.png>
// scene.js is a page script; it can use window.SV_VIS (THREE, RIG, HEROES, ...) and must call SV_VIS.sheet(...).
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const dir = path.join(root, 'dist-test'); fs.mkdirSync(dir, { recursive: true });
await esbuild.build({ entryPoints: [path.join(root, 'tests/visual/entry.js')], bundle: true, format: 'iife', outfile: path.join(dir, 'visual.js'), logLevel: 'warning', target: ['chrome110'], define: { __BUILD__: '{"version":"vis","time":"0"}' } });
fs.writeFileSync(path.join(dir, 'visual.html'), '<!doctype html><html><body style="margin:0;background:#111"><script src="visual.js"></script></body></html>');
const [sceneFile, out] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1800, height: 1200 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e.stack || e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('file://' + path.join(dir, 'visual.html'));
await page.waitForFunction(() => !!window.SV_VIS);
const code = fs.readFileSync(sceneFile, 'utf8');
const res = await page.evaluate(code).catch((e) => { errors.push(String(e)); return null; });
if (res && typeof res === 'object') console.log(JSON.stringify(res));
const el = await page.$('#sheet'); if (el) { await el.screenshot({ path: out }); console.log('wrote', out); } else console.log('no sheet');
if (errors.length) console.log('ERRORS', errors.slice(0, 5).join('\n'));
await browser.close();
