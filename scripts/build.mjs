// Cloud build: no Unity, no PC. `node scripts/build.mjs` makes everything in dist/.
//   dist/index.html            multi-file site for the Pages Actions artifact
//   dist/game.js               the bundled game
//   dist/skyline-vanguard.html ONE self-contained file (easy to upload from an iPhone)
//   dist/artifact.html         the same single file as a fragment for the Claude Artifact viewer
//   index.html                 same launch page for Pages configured to serve the repository root
// Pass --test to also bundle the IWER Quest emulator into dist-test/ for the automated headset tests.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const build = { version: pkg.version, time: stamp };
const out = (f) => path.join(root, 'dist', f);
fs.mkdirSync(out(''), { recursive: true });

const res = await esbuild.build({
  entryPoints: [path.join(root, 'src/main.js')], bundle: true, minify: !process.argv.includes('--dev'), format: 'iife', target: ['chrome110'],
  outfile: out('game.js'), define: { __BUILD__: JSON.stringify(build) }, legalComments: 'eof', // keep the MIT notices (Three.js, Trystero, GorillaLocomotion) in the shipped game metafile: true, logLevel: 'warning',
});
let js = fs.readFileSync(out('game.js'), 'utf8');

const landing = fs.readFileSync(path.join(root, 'src/web/landing.html'), 'utf8');
const [headPart, bodyPart] = landing.split('<!--body-->');
const wrap = (script) => `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${headPart}</head><body>${bodyPart}\n${script}\n</body></html>\n`;
fs.writeFileSync(out('index.html'), wrap(`<script src="game.js?v=${encodeURIComponent(stamp)}"></script>`));
fs.writeFileSync(path.join(root, 'index.html'), wrap(`<script src="dist/game.js?v=${encodeURIComponent(stamp)}"></script>`));
const inline = `<script>${js.replace(/<\/script/gi, '<\\/script')}</script>`;
fs.writeFileSync(out('skyline-vanguard.html'), wrap(inline));
fs.writeFileSync(out('artifact.html'), `${headPart}${bodyPart}\n${inline}\n`);
fs.writeFileSync(out('.nojekyll'), '');
const kb = (f) => (fs.statSync(out(f)).size / 1024).toFixed(0) + ' KB';
console.log(`built ${pkg.version} @ ${stamp}: game.js ${kb('game.js')}, single-file ${kb('skyline-vanguard.html')}`);

if (process.argv.includes('--test')) {
  fs.mkdirSync(path.join(root, 'dist-test'), { recursive: true });
  await esbuild.build({ entryPoints: [path.join(root, 'node_modules/iwer/lib/index.js')], bundle: true, format: 'iife', globalName: 'IWER', outfile: path.join(root, 'dist-test/iwer.js'), logLevel: 'warning', target: ['chrome110'] });
  console.log('built dist-test/iwer.js');
}
