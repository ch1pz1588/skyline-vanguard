// Test harness: serves dist/ and drives it in headless Chromium with software WebGL.
// Optionally installs IWER (Meta's Immersive Web Emulation Runtime) so the page sees a virtual Quest 3 and two Touch controllers.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };

export async function serve(dir = path.join(root, 'dist')) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}

export async function launch({ iwer = false, width = 800, height = 450, query = '?test=1', stereo = false, device = 'metaQuest3', dir = undefined } = {}) {
  const s = await serve(dir); // dir: serve some other folder than dist/ (single.mjs serves just the one-file build)
  const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-vsync'] });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const logs = []; const errors = [];
  page.on('console', (m) => { logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  if (iwer) {
    // Playwright runs init scripts inside a function scope, so the bundle's top-level `var IWER` would not be global: export it explicitly.
    await page.addInitScript({ content: fs.readFileSync(path.join(root, 'dist-test/iwer.js'), 'utf8') + '\n;window.IWER = IWER;' });
    await page.addInitScript(`(() => { const d = new IWER.XRDevice(IWER.${device}, { stereoEnabled: ${stereo} }); d.installRuntime({ forceInstall: true }); window.__xrdev = d; d.position.set(0, 1.6, 0); })();`);
  }
  await page.goto(s.url + '/index.html' + query, { waitUntil: 'load' });
  return { page, logs, errors, url: s.url, close: async () => { await browser.close(); s.close(); } };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
