// Billboards and signs for the daytime city. One canvas atlas of made-up brands is drawn once at startup, and every panel in the
// city samples it: big ads on facades, ads on frames on low rooftops, and tall stacked-letter signs on walls. All panels are
// one merged mesh (one draw call) and all of their frames and posts another. Every brand here is invented for this game.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../core/util.js';

const AW = 2048, AH = 2048;                    // atlas size
const WW = 512, WH = 256;                      // a wide cell (16 of them, 4 x 4, in the top half)
const TW = 204, TH = 1024;                     // a tall cell (10 of them across the bottom half)
const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

// ------------------------------------------------------------------------------------------------------- drawing helpers
function grad(x, w, h, a, b, vertical = true) { const g = vertical ? x.createLinearGradient(0, 0, 0, h) : x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); }
/** Text that fits in maxW, centred on (cx, cy). */
function text(x, s, cx, cy, maxW, size, fill, stroke = null, lw = 0, font = FONT, italic = false) {
  let fs = size; x.font = `${italic ? 'italic ' : ''}900 ${fs}px ${font}`; const w = x.measureText(s).width; if (w > maxW) { fs = Math.floor(fs * maxW / w); x.font = `${italic ? 'italic ' : ''}900 ${fs}px ${font}`; }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (stroke) { x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = stroke; x.strokeText(s, cx, cy); }
  x.fillStyle = fill; x.fillText(s, cx, cy);
}
function burst(x, cx, cy, r, n, fill, stroke) {
  x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.62 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fillStyle = fill; x.fill(); if (stroke) { x.lineWidth = 6; x.strokeStyle = stroke; x.stroke(); }
}
const circle = (x, cx, cy, r, fill) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); };
function rrect(x, rx, ry, w, h, r, fill) { x.beginPath(); x.moveTo(rx + r, ry); x.arcTo(rx + w, ry, rx + w, ry + h, r); x.arcTo(rx + w, ry + h, rx, ry + h, r); x.arcTo(rx, ry + h, rx, ry, r); x.arcTo(rx, ry, rx + w, ry, r); x.closePath(); x.fillStyle = fill; x.fill(); }
function border(x, w, h, c, lw = 10) { x.lineWidth = lw; x.strokeStyle = c; x.strokeRect(lw / 2, lw / 2, w - lw, h - lw); }
function halftone(x, w, h, c, step = 14) { x.fillStyle = c; for (let y = 0; y < h; y += step) for (let i = 0; i < w; i += step) { x.beginPath(); x.arc(i + ((y / step) % 2) * step / 2, y, step * 0.22, 0, Math.PI * 2); x.fill(); } }

// ------------------------------------------------------------------------------------------------------- the ads (512 x 256)
const WIDE = [
  ['chipchop', (x, w, h) => { // a burger joint
    grad(x, w, h, '#e8321e', '#ff8a1c'); halftone(x, w, h, 'rgba(255,255,255,0.08)');
    const bx = 400, by = 132; rrect(x, bx - 78, by - 62, 156, 50, 40, '#f2a93b'); x.fillStyle = '#5fbf3a'; x.fillRect(bx - 82, by - 14, 164, 12); rrect(x, bx - 80, by - 4, 160, 30, 10, '#6b3a1e'); rrect(x, bx - 76, by + 24, 152, 34, 16, '#f2a93b');
    for (let i = 0; i < 6; i++) circle(x, bx - 50 + i * 20, by - 46 + (i % 2) * 8, 3, '#fff3c4');
    text(x, 'CHIP CHOP', 170, 100, 300, 74, '#ffe14a', '#5a1208', 12); text(x, 'BURGERS FIT FOR HEROES', 170, 176, 300, 30, '#fff');
  }],
  ['volt', (x, w, h) => { // an energy drink
    grad(x, w, h, '#0b2a6b', '#11a7c9', false); rrect(x, 46, 40, 96, 180, 22, '#d9f6ff'); rrect(x, 54, 52, 80, 156, 16, '#0f5fd0');
    x.beginPath(); x.moveTo(104, 66); x.lineTo(72, 134); x.lineTo(96, 134); x.lineTo(80, 196); x.lineTo(122, 116); x.lineTo(98, 116); x.closePath(); x.fillStyle = '#c6ff3a'; x.fill();
    text(x, 'VOLT ROCKET', 330, 104, 320, 64, '#c6ff3a', '#06204a', 10, FONT, true); text(x, 'FLY HIGHER', 330, 178, 300, 40, '#fff');
  }],
  ['daily', (x, w, h) => { // the city newspaper
    x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, w, h); text(x, 'THE SKYLINE DAILY', w / 2, 40, 460, 38, '#111', null, 0, 'Georgia, "Times New Roman", serif');
    x.fillStyle = '#111'; x.fillRect(24, 66, w - 48, 4); text(x, 'DEMONS SPOTTED', w / 2, 112, 470, 58, '#d01818'); text(x, 'DOWNTOWN!', w / 2, 168, 470, 58, '#d01818');
    x.fillStyle = '#b8b2a4'; for (let i = 0; i < 3; i++) x.fillRect(40, 206 + i * 14, w - 80, 6);
  }],
  ['pizza', (x, w, h) => { // pizza delivery
    grad(x, w, h, '#3b0f6b', '#a02fd0'); for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(110, 128, 30 + i * 22, 0, Math.PI * 2); x.strokeStyle = `rgba(255,170,255,${0.35 - i * 0.06})`; x.lineWidth = 8; x.stroke(); }
    x.beginPath(); x.moveTo(60, 70); x.lineTo(160, 70); x.lineTo(110, 200); x.closePath(); x.fillStyle = '#ffcf4a'; x.fill(); x.fillStyle = '#c8501e'; x.fillRect(60, 62, 100, 14);
    for (const [px, py] of [[95, 100], [125, 105], [110, 140]]) circle(x, px, py, 9, '#d22a22');
    text(x, 'PIZZA PORTAL', 350, 104, 300, 60, '#ffcf4a', '#2a0846', 10); text(x, 'HOT FROM ANY DIMENSION', 350, 176, 300, 28, '#fff');
  }],
  ['bam', (x, w, h) => { // a comic shop
    x.fillStyle = '#ffe23a'; x.fillRect(0, 0, w, h); halftone(x, w, h, 'rgba(230,60,30,0.22)', 16); burst(x, 130, 128, 112, 12, '#e8241c', '#111');
    text(x, 'BAM!', 130, 128, 170, 72, '#fff', '#111', 10); text(x, 'COMICS', 370, 96, 240, 66, '#1a2a8a', '#fff', 8); text(x, 'ISSUE #100 OUT NOW', 370, 170, 250, 28, '#111');
    border(x, w, h, '#111', 12);
  }],
  ['skywheel', (x, w, h) => { // the big wheel by the south road
    grad(x, w, h, '#ff6fa8', '#ffb347'); x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(110, 128, 88, 0, Math.PI * 2); x.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(110, 128); x.lineTo(110 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); x.lineWidth = 3; x.stroke(); circle(x, 110 + Math.cos(a) * 88, 128 + Math.sin(a) * 88, 9, i % 2 ? '#22c3d6' : '#ffe14a'); }
    text(x, 'RIDE THE', 350, 80, 280, 40, '#fff'); text(x, 'SKYWHEEL', 350, 136, 300, 66, '#fff', '#c2185b', 10); text(x, 'OPEN EVERY DAY', 350, 196, 260, 26, '#5a1030');
  }],
  ['monkey', (x, w, h) => { // a moving company
    grad(x, w, h, '#2f8f3e', '#8fd14f'); circle(x, 110, 132, 84, '#7a4a2a'); circle(x, 34, 120, 26, '#7a4a2a'); circle(x, 186, 120, 26, '#7a4a2a'); circle(x, 110, 150, 58, '#e8c49a');
    circle(x, 86, 118, 12, '#1b1b1b'); circle(x, 134, 118, 12, '#1b1b1b'); circle(x, 90, 114, 4, '#fff'); circle(x, 138, 114, 4, '#fff');
    x.beginPath(); x.arc(110, 160, 26, 0.15 * Math.PI, 0.85 * Math.PI); x.lineWidth = 6; x.strokeStyle = '#4a2a14'; x.stroke();
    text(x, 'MONKEY MOVERS', 360, 100, 290, 50, '#fff', '#1d4a20', 8); text(x, 'WE SWING IT, YOU BRING IT', 360, 172, 290, 24, '#fffbe0');
  }],
  ['gloom', (x, w, h) => { // demon removal
    grad(x, w, h, '#0e0a1a', '#5a2a9a'); circle(x, 110, 132, 64, '#2a1840'); x.beginPath(); x.moveTo(66, 92); x.lineTo(56, 40); x.lineTo(92, 78); x.moveTo(154, 92); x.lineTo(164, 40); x.lineTo(128, 78); x.fillStyle = '#2a1840'; x.fill();
    circle(x, 88, 124, 10, '#ff3a6a'); circle(x, 132, 124, 10, '#ff3a6a'); x.lineWidth = 16; x.strokeStyle = '#ff2a2a'; x.beginPath(); x.arc(110, 128, 92, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.moveTo(46, 64); x.lineTo(174, 192); x.stroke();
    text(x, 'GLOOMBUSTERS', 360, 96, 290, 50, '#e6ccff', '#000', 6); text(x, 'DEMON REMOVAL 24/7', 360, 156, 290, 30, '#fff'); text(x, 'CALL 555-0199', 360, 200, 290, 30, '#ff7ab0');
  }],
  ['luma', (x, w, h) => { // luxury towers
    grad(x, w, h, '#0a7d8c', '#7fe0e8'); x.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [bx, bw, bh] of [[20, 40, 120], [64, 34, 170], [102, 46, 140], [152, 30, 200], [186, 44, 110], [234, 38, 150]]) x.fillRect(bx, h - bh, bw, bh);
    text(x, 'LUMA HEIGHTS', 380, 92, 240, 46, '#06343a'); text(x, 'LIVE ABOVE IT ALL', 380, 150, 240, 26, '#fff', '#06343a', 4);
  }],
  ['gym', (x, w, h) => { // a gym
    grad(x, w, h, '#1a1a1a', '#5a0e0e'); x.fillStyle = '#cfcfcf'; x.fillRect(40, 120, 150, 16); rrect(x, 30, 84, 26, 88, 6, '#e23a2a'); rrect(x, 174, 84, 26, 88, 6, '#e23a2a'); rrect(x, 14, 96, 18, 64, 5, '#e23a2a'); rrect(x, 198, 96, 18, 64, 5, '#e23a2a');
    text(x, 'BRUTE FORCE', 368, 94, 270, 54, '#fff', '#e23a2a', 6); text(x, 'GYM', 368, 152, 200, 50, '#e23a2a'); text(x, 'LIFT LIKE A GIANT', 368, 206, 270, 24, '#ddd');
  }],
  ['hero', (x, w, h) => { // a city poster for a local hero
    grad(x, w, h, '#0f2e7a', '#2f6fe0'); x.save(); x.translate(110, 128); x.strokeStyle = '#47ffb0'; x.lineWidth = 4;
    for (let r = 20; r <= 92; r += 24) { x.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI * 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 92, Math.sin(a) * 92); x.stroke(); } x.restore();
    text(x, 'HERO OF THE MONTH', 360, 66, 280, 30, '#ffe14a'); text(x, 'THREAD', 360, 124, 280, 56, '#fff', '#0a1a4a', 8); text(x, 'RUNNER', 360, 184, 280, 56, '#47ffb0', '#0a1a4a', 8);
  }],
  ['snack', (x, w, h) => { // crisps
    for (let i = -4; i < 12; i++) { x.fillStyle = i % 2 ? '#ffd21e' : '#ff4a1e'; x.beginPath(); x.moveTo(i * 60, 0); x.lineTo(i * 60 + 60, 0); x.lineTo(i * 60 + 160, h); x.lineTo(i * 60 + 100, h); x.closePath(); x.fill(); }
    rrect(x, 40, 30, 130, 196, 18, '#1e5ad0'); text(x, 'CRUNCH', 105, 128, 110, 28, '#ffd21e'); text(x, 'SNACK ATTACK!', 350, 108, 300, 54, '#fff', '#8a1000', 10); text(x, 'CRUNCH LIKE A HERO', 350, 180, 290, 28, '#1a1a1a');
  }],
  ['nimbus', (x, w, h) => { // an airline
    grad(x, w, h, '#4aa8ff', '#d8f0ff'); for (const [cx, cy, r] of [[80, 190, 40], [130, 200, 50], [190, 192, 36], [420, 60, 30], [460, 54, 38]]) circle(x, cx, cy, r, 'rgba(255,255,255,0.9)');
    x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(150, 100, 100, 18, -0.15, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(150, 100); x.lineTo(110, 40); x.lineTo(132, 40); x.lineTo(186, 96); x.fill(); x.fillStyle = '#e83a5a'; x.beginPath(); x.moveTo(60, 110); x.lineTo(40, 70); x.lineTo(70, 74); x.lineTo(84, 104); x.fill();
    text(x, 'NIMBUS AIR', 380, 112, 230, 48, '#0b3a7a'); text(x, 'FLY THE FRIENDLY SKIES', 380, 166, 230, 22, '#0b3a7a');
  }],
  ['cab', (x, w, h) => { // a taxi company
    x.fillStyle = '#ffcc1a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) for (let r = 0; r < 2; r++) { x.fillStyle = (i + r) % 2 ? '#111' : '#ffcc1a'; x.fillRect(i * 16, 200 + r * 16, 16, 16); }
    text(x, 'SPEEDY CAB', w / 2, 86, 460, 80, '#111'); text(x, 'YELLOW MEANS GO  ·  555-0142', w / 2, 160, 460, 28, '#111');
  }],
  ['bank', (x, w, h) => { // the bank on the Old Quarter square
    x.fillStyle = '#0f1f44'; x.fillRect(0, 0, w, h); border(x, w, h, '#e2b84a', 14); x.lineWidth = 3; x.strokeStyle = '#e2b84a'; x.strokeRect(26, 26, w - 52, h - 52);
    text(x, 'SKYLINE SAVINGS', w / 2, 104, 440, 58, '#f3d27a'); text(x, 'BANK  ·  EST. 1921', w / 2, 170, 400, 34, '#f3d27a');
  }],
  ['radio', (x, w, h) => { // a radio station
    grad(x, w, h, '#ff2a8a', '#7a1aff', false); for (let i = 0; i < 18; i++) { const bh = 30 + Math.abs(Math.sin(i * 1.7)) * 120; x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(20 + i * 27, h - bh - 10, 18, bh); }
    text(x, 'TOWER TUNES', w / 2, 90, 460, 64, '#fff', '#3a0a5a', 8); text(x, '99.1 FM', w / 2, 164, 300, 50, '#ffe14a', '#3a0a5a', 6);
  }],
];
// ------------------------------------------------------------------------------------------------------- the tall signs (204 x 1024)
const TALL = [['HOTEL', '#c81e1e', '#fff'], ['NOODLES', '#ffd21e', '#c81e1e'], ['ARCADE', '#5a1aa0', '#3affff'], ['CINEMA', '#1a3aa0', '#ffe14a'], ['DINER', '#e8f4ff', '#d01a4a'],
  ['BURGERS', '#e8321e', '#ffe14a'], ['JAZZ', '#111111', '#ff7ab0'], ['GYM', '#1e8a3a', '#fff'], ['24 HRS', '#ff7a00', '#111'], ['TOYS', '#22b8d6', '#fff']];
function tallSign(x, w, h, word, bg, fg) {
  x.fillStyle = bg; x.fillRect(0, 0, w, h); border(x, w, h, fg, 10);
  const letters = word.split(''), n = letters.length, step = (h - 80) / n;
  letters.forEach((ch, i) => { if (ch !== ' ') text(x, ch, w / 2, 40 + step * (i + 0.5), w - 50, Math.min(150, step * 0.92), fg, 'rgba(0,0,0,0.35)', 6); });
  for (let i = 0; i < 12; i++) { circle(x, 14, 30 + i * ((h - 60) / 11), 5, fg); circle(x, w - 14, 30 + i * ((h - 60) / 11), 5, fg); }
}

let _atlas = null;
/** The atlas texture (drawn once). */
export function billboardAtlas(renderer) {
  if (_atlas) return _atlas;
  const c = document.createElement('canvas'); c.width = AW; c.height = AH; const x = c.getContext('2d');
  x.fillStyle = '#222'; x.fillRect(0, 0, AW, AH);
  WIDE.forEach(([, draw], i) => { x.save(); x.translate((i % 4) * WW, Math.floor(i / 4) * WH); x.beginPath(); x.rect(0, 0, WW, WH); x.clip(); draw(x, WW, WH); x.restore(); });
  TALL.forEach(([word, bg, fg], i) => { x.save(); x.translate(i * TW, AH / 2); x.beginPath(); x.rect(0, 0, TW, TH); x.clip(); tallSign(x, TW, TH, word, bg, fg); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;
  _atlas = t; return t;
}
export const WIDE_IDS = WIDE.map((w) => w[0]);
// (each picture is read 3 pixels inside its own edge: from far away the graphics card blends neighbouring pixels of the sheet, and with less than that a line of the picture next door showed along the edge. 0.19)
const UX = 3 / AW, UY = 3 / AH;
const wideUV = (i) => { const px = (i % 4) * WW, py = Math.floor(i / 4) * WH; return [px / AW + UX, 1 - (py + WH) / AH + UY, (px + WW) / AW - UX, 1 - py / AH - UY]; };
const tallUV = (i) => { const px = i * TW, py = AH / 2; return [px / AW + UX, 1 - (py + TH) / AH + UY, (px + TW) / AW - UX, 1 - py / AH - UY]; };

/** A vertical quad centred at c, facing (nx, 0, nz), w wide and h tall, showing the atlas rectangle uv = [u0, v0, u1, v1]. */
function quad(cx, cy, cz, nx, nz, w, h, uv) {
  const rx = nz * w / 2, rz = -nx * w / 2, hh = h / 2; const [u0, v0, u1, v1] = uv;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([cx - rx, cy - hh, cz - rz, cx + rx, cy - hh, cz + rz, cx + rx, cy + hh, cz + rz, cx - rx, cy + hh, cz - rz], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]); return g;
}
/** A box for the frames (vertex tint in aTint, for the city's plain surface material). */
function frameBox(x0, y0, z0, x1, y1, z1, c = [0.2, 0.21, 0.23]) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.deleteAttribute('uv');
  const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('aTint', new THREE.BufferAttribute(a, 3)); return g;
}

/**
 * Places every billboard and sign. Returns the panel mesh, the frame geometry (drawn with the city's plain material by the caller),
 * collision boxes for rooftop frames, and the list of placements (for tests).
 */
export function buildBillboards(city, renderer) {
  const rng = new Rng(9091), quads = [], frames = [], colliders = [], placed = [];
  const bankI = WIDE_IDS.indexOf('bank'), adPool = WIDE_IDS.map((_, i) => i).filter((i) => i !== bankI);
  let nextAd = rng.int(0, adPool.length - 1), nextTall = rng.int(0, TALL.length - 1);
  const ad = () => adPool[(nextAd++) % adPool.length], tall = () => (nextTall++) % TALL.length;
  // 1) the signs citygen placed on walls: tall stacked-letter signs, and the bank's name over its door
  for (const s of city.roof.signs) {
    if (s.sx > 4) { // the bank sign faces +z
      frames.push(frameBox(s.x - s.sx / 2, s.y - s.sy / 2, s.z - s.sz / 2, s.x + s.sx / 2, s.y + s.sy / 2, s.z + s.sz / 2, [0.55, 0.44, 0.2]));
      quads.push(quad(s.x, s.y, s.z + s.sz / 2 + 0.02, 0, 1, s.sx - 0.3, s.sy - 0.3, wideUV(bankI))); placed.push({ kind: 'bank', x: s.x, y: s.y, z: s.z, q: [quads.length - 1, quads.length], f: [frames.length - 1, frames.length], c: [] }); continue;
    }
    const alongZ = s.sx < s.sz, i = tall(); // panel thin in x: faces +x and -x
    frames.push(frameBox(s.x - s.sx / 2, s.y - s.sy / 2, s.z - s.sz / 2, s.x + s.sx / 2, s.y + s.sy / 2, s.z + s.sz / 2));
    for (const sg of [-1, 1]) {
      if (alongZ) quads.push(quad(s.x + sg * (s.sx / 2 + 0.02), s.y, s.z, sg, 0, s.sz - 0.12, s.sy - 0.12, tallUV(i)));
      else quads.push(quad(s.x, s.y, s.z + sg * (s.sz / 2 + 0.02), 0, sg, s.sx - 0.12, s.sy - 0.12, tallUV(i)));
    }
    placed.push({ kind: 'tall', x: s.x, y: s.y, z: s.z, q: [quads.length - 2, quads.length], f: [frames.length - 1, frames.length], c: [] });
  }
  // which boxes have another box on top of them (so rooftop billboards go only on real roofs)
  const covered = new Set();
  for (const a of city.boxes) for (const b of city.boxes) if (a !== b && Math.abs(b.y0 - a.y1) < 0.01 && b.x0 < a.x1 && b.x1 > a.x0 && b.z0 < a.z1 && b.z1 > a.z0) covered.add(a);
  const P = 72, near = (v, t) => Math.abs(v - t) < 0.6;
  const clashSign = (fx, fz, axisX, lo, hi, y0, y1) => city.roof.signs.some((s) => (axisX ? Math.abs(s.x - fx) < 1.2 && s.z + s.sz / 2 > lo && s.z - s.sz / 2 < hi : Math.abs(s.z - fz) < 1.2 && s.x + s.sx / 2 > lo && s.x - s.sx / 2 < hi) && s.y + s.sy / 2 > y0 && s.y - s.sy / 2 < y1);
  for (const b of city.boxes) {
    if (b.kind !== 'bld') continue;
    const cx = Math.round(((b.x0 + b.x1) / 2) / P) * P, cz = Math.round(((b.z0 + b.z1) / 2) / P) * P;
    // 2) big ads on street-facing walls of tall buildings
    if (b.y0 === 0 && b.y1 >= 26 && rng.chance(0.42)) {
      const faces = [];
      if (near(b.x1, cx + 22)) faces.push([b.x1, null, 1, 0]); if (near(b.x0, cx - 22)) faces.push([b.x0, null, -1, 0]);
      if (near(b.z1, cz + 22)) faces.push([null, b.z1, 0, 1]); if (near(b.z0, cz - 22)) faces.push([null, b.z0, 0, -1]);
      if (faces.length) {
        const [fx, fz, nx, nz] = rng.pick(faces), axisX = nx !== 0, len = axisX ? b.z1 - b.z0 : b.x1 - b.x0;
        const W = Math.min(18, len * 0.72), H = W / 2, top = Math.min(b.y1 - 4, 44), y = rng.range(10 + H / 2, Math.max(10 + H / 2, top - H / 2));
        const mid = axisX ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2, along = mid + rng.range(-1, 1) * (len - W) * 0.3;
        if (W >= 8 && y + H / 2 <= b.y1 - 2 && !clashSign(fx, fz, axisX, along - W / 2 - 0.5, along + W / 2 + 0.5, y - H / 2 - 0.5, y + H / 2 + 0.5)) {
          const px = axisX ? fx : along, pz = axisX ? along : fz;
          if (axisX) frames.push(frameBox(fx + (nx > 0 ? 0.02 : -0.32), y - H / 2 - 0.3, along - W / 2 - 0.3, fx + (nx > 0 ? 0.32 : -0.02), y + H / 2 + 0.3, along + W / 2 + 0.3));
          else frames.push(frameBox(along - W / 2 - 0.3, y - H / 2 - 0.3, fz + (nz > 0 ? 0.02 : -0.32), along + W / 2 + 0.3, y + H / 2 + 0.3, fz + (nz > 0 ? 0.32 : -0.02)));
          const i = ad(); quads.push(quad(px + nx * 0.34, y, pz + nz * 0.34, nx, nz, W, H, wideUV(i))); placed.push({ kind: 'wall', x: px, y, z: pz, ad: WIDE_IDS[i], q: [quads.length - 1, quads.length], f: [frames.length - 1, frames.length], c: [] });
        }
      }
    }
    // 3) ads standing on frames on low roofs, facing the street
    if (!covered.has(b) && b.y1 >= 14 && b.y1 <= 60 && rng.chance(0.3)) {
      const w = b.x1 - b.x0, d = b.z1 - b.z0; if (w < 14 || d < 14) continue;
      const ox = (b.x0 + b.x1) / 2 - cx, oz = (b.z0 + b.z1) / 2 - cz; let nx = 0, nz = 0;
      if (Math.abs(ox) >= Math.abs(oz)) nx = ox >= 0 ? 1 : -1; else nz = oz >= 0 ? 1 : -1;
      if (Math.abs(ox) < 2 && Math.abs(oz) < 2) nz = rng.chance(0.5) ? 1 : -1;
      const axisX = nx !== 0, len = axisX ? d : w, W = Math.min(14, len - 4), H = W / 2, base = b.y1 + 2.4, y = base + H / 2;
      const edge = axisX ? (nx > 0 ? b.x1 - 1.4 : b.x0 + 1.4) : (nz > 0 ? b.z1 - 1.4 : b.z0 + 1.4), mid = axisX ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2;
      const bx0 = axisX ? edge - 0.25 : mid - W / 2 - 0.2, bx1 = axisX ? edge + 0.25 : mid + W / 2 + 0.2, bz0 = axisX ? mid - W / 2 - 0.2 : edge - 0.25, bz1 = axisX ? mid + W / 2 + 0.2 : edge + 0.25;
      const hitsProp = city.roof.ac.some((a) => a.x + a.sx / 2 > bx0 - 0.6 && a.x - a.sx / 2 < bx1 + 0.6 && a.z + a.sz / 2 > bz0 - 0.6 && a.z - a.sz / 2 < bz1 + 0.6 && Math.abs(a.y - b.y1) < 4)
        || city.roof.tanks.some((t) => Math.abs(t.y - b.y1) < 1 && t.x + t.r > bx0 - 0.5 && t.x - t.r < bx1 + 0.5 && t.z + t.r > bz0 - 0.5 && t.z - t.r < bz1 + 0.5)
        || city.roof.spires.some((s) => Math.abs(s.y - b.y1) < 1 && Math.abs(s.x - (bx0 + bx1) / 2) < s.base / 2 + W / 2 && Math.abs(s.z - (bz0 + bz1) / 2) < s.base / 2 + W / 2);
      if (W < 8 || hitsProp) continue;
      const f0 = frames.length, c0 = colliders.length, q0 = quads.length;
      frames.push(frameBox(bx0, base - 0.2, bz0, bx1, base + H + 0.2, bz1, [0.24, 0.25, 0.28]));
      colliders.push([bx0, base - 0.2, bz0, bx1, base + H + 0.2, bz1]);
      for (const s of [-1, 1]) { // two posts under the board
        const pa = mid + s * W * 0.32, p0 = axisX ? [edge - 0.18, b.y1, pa - 0.18] : [pa - 0.18, b.y1, edge - 0.18], p1 = axisX ? [edge + 0.18, base, pa + 0.18] : [pa + 0.18, base, edge + 0.18];
        frames.push(frameBox(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], [0.3, 0.3, 0.32])); colliders.push([...p0, ...p1]);
      }
      const i = ad(); const px = axisX ? edge + nx * 0.27 : mid, pz = axisX ? mid : edge + nz * 0.27;
      quads.push(quad(px, y, pz, nx, nz, W, H, wideUV(i))); const roofAd = { kind: 'roof', x: px, y, z: pz, ad: WIDE_IDS[i], q: [q0, q0 + 2], f: [f0, frames.length], c: colliders.slice(c0) }; placed.push(roofAd);
      // the back of the board shows another ad to the roofs behind
      const j = ad(); quads.push(quad(axisX ? edge - nx * 0.27 : mid, y, axisX ? mid : edge - nz * 0.27, -nx, -nz, W, H, wideUV(j)));
    }
  }
  // The pictures hang 2 cm in front of their wall or frame. From a block away the depth buffer cannot tell 2 cm apart, so picture and wall
  // took turns being in front: the flicker. polygonOffset tells the graphics card to treat the pictures as nearer, at any distance (0.19)
  const mat = new THREE.MeshBasicMaterial({ map: billboardAtlas(renderer), fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const mesh = new THREE.Mesh(mergeGeometries(quads), mat); mesh.name = 'billboards'; mesh.frustumCulled = false;
  const offs = (list) => { const o = [0]; for (const q of list) o.push(o[o.length - 1] + q.attributes.position.count); return o; };
  return { mesh, frames: frames.length ? mergeGeometries(frames) : null, colliders, placed, qOff: offs(quads), fOff: offs(frames) };
}
