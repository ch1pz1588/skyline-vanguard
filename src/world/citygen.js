// Procedural city layout. PURE DATA (no Three.js) so it runs in Node tests and is identical on every client:
// the same seed always produces the same city, which is what lets friends share one world with no map download.
import { Rng } from '../core/util.js';

export const CITY = {
  SEED: 1337,
  BLOCKS: 9,      // 9 x 9 blocks
  PITCH: 72,      // block centre to block centre
  HALF: 25,       // half-size of a block (50 m), streets are the remaining 22 m
  LOT_HALF: 22,   // buildings stay 3 m inside the block edge (sidewalk)
  EXTENT: 336,    // half-size of the paved area
  HQ_ROOF: 130,
};

export const DISTRICTS = {
  old:  { name: 'Old Quarter',  walls: [[0.66, 0.34, 0.26], [0.72, 0.47, 0.34], [0.80, 0.68, 0.54], [0.56, 0.30, 0.25]], h: [26, 78], spire: 0.35 },
  mid:  { name: 'Midtown',      walls: [[0.86, 0.80, 0.68], [0.80, 0.74, 0.64], [0.72, 0.72, 0.75], [0.90, 0.86, 0.77]], h: [38, 112], spire: 0.12 },
  neon: { name: 'Luma Heights', walls: [[0.84, 0.87, 0.91], [0.58, 0.64, 0.72], [0.40, 0.46, 0.54], [0.90, 0.90, 0.93]], h: [58, 150], spire: 0.28 },
};

export const blockCenter = (i, j) => ({ x: (i - 4) * CITY.PITCH, z: (j - 4) * CITY.PITCH });
export const districtOfBlock = (i) => (i <= 2 ? 'old' : i >= 6 ? 'neon' : 'mid');
export function districtAt(x) { const i = Math.round(x / CITY.PITCH) + 4; return districtOfBlock(Math.max(0, Math.min(8, i))); }

/** Named places the missions use. Coordinates are world metres, y is the top surface where relevant. */
export const LANDMARKS = (() => {
  const bank = blockCenter(2, 3), yard = blockCenter(1, 6), foundry = blockCenter(7, 6);
  return {
    hq: { x: 0, z: 0, roofY: CITY.HQ_ROOF, half: 15 },
    launch: { x: 0, y: CITY.HQ_ROOF, z: 11.5 },         // launch pad on the HQ roof, faces +z
    bank: { x: bank.x, z: bank.z, name: 'Meridian Trust Bank' },
    yard: { x: yard.x, z: yard.z, name: 'Harbor Cargo Yard' },
    foundry: { x: foundry.x, z: foundry.z, name: 'Foundry Plaza' },
  };
})();

export function generateCity(seed = CITY.SEED) {
  const rng = new Rng(seed);
  const boxes = [];   // physical buildings (also instanced for rendering): {x0,y0,z0,x1,y1,z1,color,district,kind}
  const roof = { ac: [], tanks: [], spires: [], antennas: [], signs: [] };
  const cars = [], lamps = [], skyline = [], containers = [];

  const addBox = (x0, y0, z0, x1, y1, z1, color, district, kind = 'bld') => {
    const b = { x0, y0, z0, x1, y1, z1, color, district, kind }; boxes.push(b); return b;
  };
  const tint = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];

  function decorateRoof(b, district) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, top = b.y1; const D = DISTRICTS[district];
    const n = rng.int(1, 3);
    for (let k = 0; k < n && w > 8 && d > 8; k++) {
      const sx = rng.range(2, 4.5), sz = rng.range(2, 4.5), sy = rng.range(1.1, 2.4);
      roof.ac.push({ x: rng.range(b.x0 + sx, b.x1 - sx), y: top + sy / 2, z: rng.range(b.z0 + sz, b.z1 - sz), sx, sy, sz });
    }
    if (district !== 'neon' && rng.chance(0.4) && w > 10 && d > 10)
      roof.tanks.push({ x: rng.range(b.x0 + 4, b.x1 - 4), y: top, z: rng.range(b.z0 + 4, b.z1 - 4), r: rng.range(1.8, 2.6) });
    if (rng.chance(D.spire) && w > 12) {
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, base = Math.min(w, d) * rng.range(0.35, 0.6);
      roof.spires.push({ x: cx, y: top, z: cz, base, h: rng.range(9, 20) * (district === 'neon' ? 1.4 : 1) });
    } else if (rng.chance(0.5)) {
      roof.antennas.push({ x: rng.range(b.x0 + 2, b.x1 - 2), y: top, z: rng.range(b.z0 + 2, b.z1 - 2), h: rng.range(8, 26) });
    }
  }

  function addBuilding(x0, z0, x1, z1, district, special = null) {
    const D = DISTRICTS[district];
    const color = tint(rng.pick(D.walls), rng.range(0.85, 1.15));
    let h = special?.h ?? rng.range(D.h[0], D.h[1]);
    const tiers = district === 'neon' || h > 70 ? rng.int(1, 3) : 1;
    let cx0 = x0, cz0 = z0, cx1 = x1, cz1 = z1, y = 0, last = null;
    for (let t = 0; t < tiers; t++) {
      const th = t === 0 ? h : h * rng.range(0.18, 0.4);
      last = addBox(cx0, y, cz0, cx1, y + th, cz1, color, district); y += th;
      const wx = cx1 - cx0, wz = cz1 - cz0; if (wx < 14 || wz < 14) break;
      cx0 += wx * rng.range(0.12, 0.25); cx1 -= wx * rng.range(0.12, 0.25);
      cz0 += wz * rng.range(0.12, 0.25); cz1 -= wz * rng.range(0.12, 0.25);
    }
    decorateRoof(last, district);
    // tall signs bolted to a wall (drawn as stacked-letter signs by billboards.js)
    if (district !== 'old' && rng.chance(0.55)) {
      const face = rng.int(0, 3); const sh = rng.range(6, 14), sy = rng.range(10, Math.min(60, h - sh));
      const colors = [[0.1, 0.9, 1], [1, 0.2, 0.7], [1, 0.7, 0.15], [0.5, 1, 0.4]]; const col = rng.pick(colors);
      const midx = (x0 + x1) / 2, midz = (z0 + z1) / 2;
      const px = face === 0 ? x1 + 0.4 : face === 1 ? x0 - 0.4 : midx + rng.range(-6, 6);
      const pz = face === 2 ? z1 + 0.4 : face === 3 ? z0 - 0.4 : midz + rng.range(-6, 6);
      if (sy > 8) roof.signs.push({ x: px, y: sy, z: pz, sx: face < 2 ? 0.5 : 1.6, sy: sh, sz: face < 2 ? 1.6 : 0.5, color: col });
    }
  }

  for (let i = 0; i < CITY.BLOCKS; i++) {
    for (let j = 0; j < CITY.BLOCKS; j++) {
      const { x: cx, z: cz } = blockCenter(i, j); const district = districtOfBlock(i); const L = CITY.LOT_HALF;
      if (i === 4 && j === 4) { // HQ tower: the biggest, brightest thing in the city
        addBox(-15, 0, -15, 15, CITY.HQ_ROOF, 15, [0.42, 0.56, 0.78], 'mid', 'hq'); continue;
      }
      if (i === 2 && j === 3) { // bank: low, wide, golden
        addBox(cx - 20, 0, cz - 15, cx + 20, 22, cz + 15, [0.88, 0.8, 0.62], 'old', 'bank');
        roof.signs.push({ x: cx, y: 24, z: cz + 15.6, sx: 14, sy: 3, sz: 0.5, color: [1, 0.8, 0.3] });
        continue;
      }
      if (i === 7 && j === 6) { // foundry plaza: open arena ringed by chimneys
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          addBox(cx + sx * 21 - 2.5, 0, cz + sz * 21 - 2.5, cx + sx * 21 + 2.5, 58, cz + sz * 21 + 2.5, [0.56, 0.3, 0.24], 'neon', 'chimney');
        }
        continue;
      }
      if (i === 1 && j === 6) { // cargo yard: stacked shipping containers around a central lane
        const cols = [[0.75, 0.25, 0.2], [0.2, 0.4, 0.7], [0.85, 0.65, 0.15], [0.2, 0.55, 0.4], [0.5, 0.5, 0.55]];
        for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) {
          if (Math.abs(a) < 1 && Math.abs(c) < 1) continue; if (rng.chance(0.25)) continue;
          const x = cx + a * 9, z = cz + c * 8.4; const stack = rng.int(1, 3); const col = rng.pick(cols);
          addBox(x - 3.0, 0, z - 1.25, x + 3.0, 2.6 * stack, z + 1.25, col, 'old', 'container');
        }
        continue;
      }
      // ordinary block: 1, 2 or 4 lots
      const layout = rng.pick([1, 2, 2, 4, 4, 4]); const gap = 3;
      if (layout === 1) addBuilding(cx - L, cz - L, cx + L, cz + L, district);
      else if (layout === 2) {
        if (rng.chance(0.5)) { addBuilding(cx - L, cz - L, cx - gap / 2, cz + L, district); addBuilding(cx + gap / 2, cz - L, cx + L, cz + L, district); }
        else { addBuilding(cx - L, cz - L, cx + L, cz - gap / 2, district); addBuilding(cx - L, cz + gap / 2, cx + L, cz + L, district); }
      } else {
        const sx = rng.range(-5, 5), sz = rng.range(-5, 5);
        addBuilding(cx - L, cz - L, cx + sx - gap / 2, cz + sz - gap / 2, district); addBuilding(cx + sx + gap / 2, cz - L, cx + L, cz + sz - gap / 2, district);
        addBuilding(cx - L, cz + sz + gap / 2, cx + sx - gap / 2, cz + L, district); addBuilding(cx + sx + gap / 2, cz + sz + gap / 2, cx + L, cz + L, district);
      }
    }
  }

  // Traffic and street lights on the 22 m streets (street centres sit on odd multiples of 36 m).
  const streetCentres = []; for (let k = -9; k <= 9; k += 2) streetCentres.push(k * 36);
  const carCols = [[0.98, 0.76, 0.08], [0.98, 0.76, 0.08], [0.98, 0.76, 0.08], [0.85, 0.12, 0.1], [0.15, 0.35, 0.75], [0.9, 0.9, 0.92], [0.14, 0.14, 0.16], [0.78, 0.19, 0.12], [0.2, 0.55, 0.35]]; // a third yellow cabs; the eighth is the car model's own salmon red (0.18: was a fourth yellow)
  for (let n = 0; n < 150; n++) {
    const along = rng.range(-CITY.EXTENT + 10, CITY.EXTENT - 10); const lane = rng.pick([-8, -4.5, 4.5, 8]);
    const sc = rng.pick(streetCentres); const horiz = rng.chance(0.5);
    cars.push({ x: horiz ? along : sc + lane, z: horiz ? sc + lane : along, rot: horiz ? (lane > 0 ? 0 : Math.PI) : (lane > 0 ? Math.PI / 2 : -Math.PI / 2) + rng.range(-0.05, 0.05), color: rng.pick(carCols) });
  }
  // (0.27.3: a lamp post is only put up where it stands on a sidewalk. Every second post of the first row used to land 6 m from the middle of a
  // crossing street, in the road: 100 posts in all, the "random light pole in the middle of the street")
  const inRoad = (v) => streetCentres.some((c) => Math.abs(v - c) < 11);
  for (const sc of streetCentres) for (let a = -CITY.EXTENT; a <= CITY.EXTENT; a += 36) { if (!inRoad(a + 18)) lamps.push({ x: a + 18, z: sc + 11.4 }); if (!inRoad(a)) lamps.push({ x: sc - 11.4, z: a }); }
  // Distant skyline ring so the world doesn't just end.
  for (let n = 0; n < 160; n++) {
    const ang = rng.range(0, Math.PI * 2), r = rng.range(430, 760), h = rng.range(30, 170), w = rng.range(18, 50);
    skyline.push({ x: Math.cos(ang) * r, z: Math.sin(ang) * r, w, h, d: rng.range(18, 50), c: tint(rng.pick(DISTRICTS.mid.walls), 0.55) });
  }
  return { boxes, roof, cars, lamps, skyline, containers, seed };
}

/** Random street-level point (never inside a building) near a centre. Used by mission and event spawning. */
export function randomStreetPoint(rng, cx, cz, radius) {
  for (let tries = 0; tries < 40; tries++) {
    const ang = rng.range(0, Math.PI * 2), r = Math.sqrt(rng.next()) * radius;
    let x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r;
    // snap one axis onto the nearest street centre so the point lands on tarmac
    const sx = Math.round((x - 36) / 72) * 72 + 36, sz = Math.round((z - 36) / 72) * 72 + 36;
    if (Math.abs(x - sx) < Math.abs(z - sz)) x = sx + rng.range(-9, 9); else z = sz + rng.range(-9, 9);
    if (Math.abs(x) < CITY.EXTENT && Math.abs(z) < CITY.EXTENT) return { x, z };
  }
  return { x: cx, z: cz };
}
