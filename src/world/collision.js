// Axis-aligned box world used for everything physical: buildings (player + enemies + projectiles) and the ground.
// Boxes are filed in a 2D grid so queries only look at nearby boxes (the open world has thousands). The ground is the terrain
// (world/terrain.js: flat at y = 0 in the city, hills and mountains outside; none far away or inside underground caverns).
// Brute-force over a flat Float32Array is plenty fast for a few hundred boxes and has zero allocations per query.

// Sphere-cast helpers: a ray against the rounded edges and corners of a box grown by r. F keeps the nearest hit.
const _F = { t: 0, hit: false, nx: 0, ny: 0, nz: 0 };
function corner(F, ox, oy, oz, dx, dy, dz, r, cx, cy, cz) {
  const mx = ox - cx, my = oy - cy, mz = oz - cz, bq = mx * dx + my * dy + mz * dz, c = mx * mx + my * my + mz * mz - r * r;
  if (c < 0) return; const disc = bq * bq - c; if (disc < 0) return;
  const t = -bq - Math.sqrt(disc); if (t < 0 || t > F.t) return;
  F.t = t; F.hit = true; F.nx = (mx + dx * t) / r; F.ny = (my + dy * t) / r; F.nz = (mz + dz * t) / r;
}
/** Cylinder of radius r around the box edge parallel to X at (y = ey, z = ez), only between x0 and x1. */
function cylX(F, ox, oy, oz, dx, dy, dz, r, x0, x1, ey, ez) {
  const my = oy - ey, mz = oz - ez, a = dy * dy + dz * dz; if (a < 1e-12) return;
  const bq = my * dy + mz * dz, c = my * my + mz * mz - r * r; if (c < 0) return; const disc = bq * bq - a * c; if (disc < 0) return;
  const t = (-bq - Math.sqrt(disc)) / a; if (t < 0 || t > F.t) return; const x = ox + dx * t; if (x < x0 || x > x1) return;
  F.t = t; F.hit = true; F.nx = 0; F.ny = (my + dy * t) / r; F.nz = (mz + dz * t) / r;
}
function cylY(F, ox, oy, oz, dx, dy, dz, r, y0, y1, ex, ez) {
  const mx = ox - ex, mz = oz - ez, a = dx * dx + dz * dz; if (a < 1e-12) return;
  const bq = mx * dx + mz * dz, c = mx * mx + mz * mz - r * r; if (c < 0) return; const disc = bq * bq - a * c; if (disc < 0) return;
  const t = (-bq - Math.sqrt(disc)) / a; if (t < 0 || t > F.t) return; const y = oy + dy * t; if (y < y0 || y > y1) return;
  F.t = t; F.hit = true; F.nx = (mx + dx * t) / r; F.ny = 0; F.nz = (mz + dz * t) / r;
}
function cylZ(F, ox, oy, oz, dx, dy, dz, r, z0, z1, ex, ey) {
  const mx = ox - ex, my = oy - ey, a = dx * dx + dy * dy; if (a < 1e-12) return;
  const bq = mx * dx + my * dy, c = mx * mx + my * my - r * r; if (c < 0) return; const disc = bq * bq - a * c; if (disc < 0) return;
  const t = (-bq - Math.sqrt(disc)) / a; if (t < 0 || t > F.t) return; const z = oz + dz * t; if (z < z0 || z > z1) return;
  F.t = t; F.hit = true; F.nx = (mx + dx * t) / r; F.ny = (my + dy * t) / r; F.nz = 0;
}

export class CollisionWorld {
  constructor(capacity = 2048) {
    this.n = 0;
    this.b = new Float32Array(capacity * 6); // x0,y0,z0,x1,y1,z1
    this.meta = [];
    this.hit = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, i: -1 }; // reused result object
    this.cells = new Map(); this.CS = 24; this.stamp = new Uint32Array(capacity); this.qid = 0; this.cand = new Int32Array(4096); this.nc = 0;
    this.terrain = null; // { h(x,z) height or -1e9, n(x,z,out) normal, solid(x,y,z) false inside caverns }
  }
  key(ix, iz) { return (ix + 32768) * 65536 + (iz + 32768); }
  /** Collect the boxes whose grid cells overlap [x0,x1]x[z0,z1] into this.cand (each once). Returns the count. */
  gather(x0, z0, x1, z1) {
    const CS = this.CS, a = Math.floor(x0 / CS), b = Math.floor(x1 / CS), c = Math.floor(z0 / CS), d = Math.floor(z1 / CS); let n = 0;
    if (++this.qid > 4e9) { this.qid = 1; this.stamp.fill(0); } const q = this.qid, st = this.stamp;
    if ((b - a + 1) * (d - c + 1) > 4000) { for (let i = 0; i < this.n; i++) { if (n >= this.cand.length) this.grow(); this.cand[n++] = i; } return (this.nc = n); }
    for (let ix = a; ix <= b; ix++) for (let iz = c; iz <= d; iz++) {
      const arr = this.cells.get(this.key(ix, iz)); if (!arr) continue;
      for (let k = 0; k < arr.length; k++) { const i = arr[k]; if (st[i] === q) continue; st[i] = q; if (n >= this.cand.length) this.grow(); this.cand[n++] = i; }
    }
    return (this.nc = n);
  }
  grow() { const c = new Int32Array(this.cand.length * 2); c.set(this.cand); this.cand = c; }
  /** Terrain height under (x,z) for a point at height y: -1e9 where there is none (off the map, or y inside a cavern). */
  th(x, z, y = 1e9) { const T = this.terrain; if (!T) return 0; return T.solid(x, y, z) ? T.h(x, z) : -1e9; }
  add(x0, y0, z0, x1, y1, z1, meta = null) {
    if ((this.n + 1) * 6 > this.b.length) { const nb = new Float32Array(this.b.length * 2); nb.set(this.b); this.b = nb; }
    const o = this.n * 6; const b = this.b;
    b[o] = x0; b[o + 1] = y0; b[o + 2] = z0; b[o + 3] = x1; b[o + 4] = y1; b[o + 5] = z1;
    this.meta.push(meta);
    if (this.n >= this.stamp.length) { const s2 = new Uint32Array(this.stamp.length * 2); s2.set(this.stamp); this.stamp = s2; }
    const CS = this.CS; for (let ix = Math.floor(x0 / CS); ix <= Math.floor(x1 / CS); ix++) for (let iz = Math.floor(z0 / CS); iz <= Math.floor(z1 / CS); iz++) { const k = this.key(ix, iz); let arr = this.cells.get(k); if (!arr) this.cells.set(k, (arr = [])); arr.push(this.n); }
    return this.n++;
  }
  /** 0.27: move or resize box i (a car driving along, a building coming down). It is re-filed in the grid when it crosses a cell's edge. */
  set(i, x0, y0, z0, x1, y1, z1) {
    const o = i * 6, b = this.b, CS = this.CS, f = Math.floor;
    const a0 = f(b[o] / CS), a1 = f(b[o + 3] / CS), c0 = f(b[o + 2] / CS), c1 = f(b[o + 5] / CS), n0 = f(x0 / CS), n1 = f(x1 / CS), m0 = f(z0 / CS), m1 = f(z1 / CS);
    b[o] = x0; b[o + 1] = y0; b[o + 2] = z0; b[o + 3] = x1; b[o + 4] = y1; b[o + 5] = z1;
    if (a0 === n0 && a1 === n1 && c0 === m0 && c1 === m1) return;
    for (let ix = a0; ix <= a1; ix++) for (let iz = c0; iz <= c1; iz++) { const arr = this.cells.get(this.key(ix, iz)); if (arr) { const k = arr.indexOf(i); if (k >= 0) arr.splice(k, 1); } }
    for (let ix = n0; ix <= n1; ix++) for (let iz = m0; iz <= m1; iz++) { const k = this.key(ix, iz); let arr = this.cells.get(k); if (!arr) this.cells.set(k, (arr = [])); arr.push(i); }
  }
  /** 0.27: take box i out of the world (it stays in the list, far below everything, so the other boxes keep their numbers). */
  disable(i) { this.set(i, 0, -9e5, 0, 0.01, -9e5 + 0.01, 0.01); }
  /**
   * Ray vs all boxes + ground plane (y=0). Returns the shared hit object or null.
   * Rays that start inside a box ignore that box (so you can't get trapped by your own web).
   */
  raycast(ox, oy, oz, dx, dy, dz, maxT = 1e9) {
    const b = this.b; const h = this.hit;
    let best = maxT; let bi = -2; let bnx = 0, bny = 0, bnz = 0;
    const ix = dx !== 0 ? 1 / dx : 1e30, iy = dy !== 0 ? 1 / dy : 1e30, iz = dz !== 0 ? 1 / dz : 1e30;
    const gt = this.terrainRay(ox, oy, oz, dx, dy, dz, best); if (gt !== null) { best = gt; bi = -1; const N = this.tn(ox + dx * gt, oz + dz * gt); bnx = N.x; bny = N.y; bnz = N.z; }
    const L = Math.min(maxT, 600), nc = this.gather(Math.min(ox, ox + dx * L), Math.min(oz, oz + dz * L), Math.max(ox, ox + dx * L), Math.max(oz, oz + dz * L)), cand = this.cand;
    for (let ci = 0; ci < nc; ci++) {
      const i = cand[ci], o = i * 6;
      let t1 = (b[o] - ox) * ix, t2 = (b[o + 3] - ox) * ix;
      let tmin = t1 < t2 ? t1 : t2, tmax = t1 < t2 ? t2 : t1; let ax = 0; // axis 0=x
      t1 = (b[o + 1] - oy) * iy; t2 = (b[o + 4] - oy) * iy;
      const ymin = t1 < t2 ? t1 : t2, ymax = t1 < t2 ? t2 : t1;
      if (ymin > tmin) { tmin = ymin; ax = 1; } if (ymax < tmax) tmax = ymax;
      t1 = (b[o + 2] - oz) * iz; t2 = (b[o + 5] - oz) * iz;
      const zmin = t1 < t2 ? t1 : t2, zmax = t1 < t2 ? t2 : t1;
      if (zmin > tmin) { tmin = zmin; ax = 2; } if (zmax < tmax) tmax = zmax;
      if (tmax < 0 || tmin > tmax || tmin < 0 || tmin >= best) continue;
      best = tmin; bi = i; bnx = bny = bnz = 0;
      if (ax === 0) bnx = dx > 0 ? -1 : 1; else if (ax === 1) bny = dy > 0 ? -1 : 1; else bnz = dz > 0 ? -1 : 1;
    }
    if (bi === -2) return null;
    h.t = best; h.x = ox + dx * best; h.y = oy + dy * best; h.z = oz + dz * best; h.nx = bnx; h.ny = bny; h.nz = bnz; h.i = bi;
    return h;
  }
  /**
   * Sweep a sphere of radius r from (ox,oy,oz) along the UNIT direction (dx,dy,dz) for up to maxD metres, like Unity's Physics.SphereCast:
   * boxes the sphere already overlaps at the start are ignored. Exact for boxes (faces, rounded edges and corners) and the ground plane.
   * Returns the shared hit { distance, x,y,z (contact point on the surface), nx,ny,nz (surface normal), i } or null.
   */
  sphereCast(ox, oy, oz, dx, dy, dz, r, maxD) {
    const b = this.b, h = this.shit || (this.shit = { distance: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, i: -1 });
    let best = maxD, bi = -2, nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0; // cx.. = point on the surface that the sphere touches
    const tc = this.terrainCast(ox, oy, oz, dx, dy, dz, r, best); if (tc) { best = tc.t; bi = -1; nx = tc.nx; ny = tc.ny; nz = tc.nz; cx = ox + dx * best - nx * r; cy = oy + dy * best - ny * r; cz = oz + dz * best - nz * r; }
    const ex = ox + dx * maxD, ey = oy + dy * maxD, ez = oz + dz * maxD; // swept bounds for a cheap reject
    const sx0 = Math.min(ox, ex) - r, sx1 = Math.max(ox, ex) + r, sy0 = Math.min(oy, ey) - r, sy1 = Math.max(oy, ey) + r, sz0 = Math.min(oz, ez) - r, sz1 = Math.max(oz, ez) + r;
    const ix = dx !== 0 ? 1 / dx : 1e30, iy = dy !== 0 ? 1 / dy : 1e30, iz = dz !== 0 ? 1 / dz : 1e30, r2 = r * r;
    const F = _F, nc = this.gather(sx0, sz0, sx1, sz1), cand = this.cand;
    for (let ci = 0; ci < nc; ci++) {
      const i = cand[ci], o = i * 6;
      const x0 = b[o], y0 = b[o + 1], z0 = b[o + 2], x1 = b[o + 3], y1 = b[o + 4], z1 = b[o + 5];
      if (x1 < sx0 || x0 > sx1 || y1 < sy0 || y0 > sy1 || z1 < sz0 || z0 > sz1) continue;
      // already overlapping at the start: ignored (Unity behaviour)
      const qx = ox < x0 ? x0 : ox > x1 ? x1 : ox, qy = oy < y0 ? y0 : oy > y1 ? y1 : oy, qz = oz < z0 ? z0 : oz > z1 ? z1 : oz;
      if ((ox - qx) ** 2 + (oy - qy) ** 2 + (oz - qz) ** 2 < r2) continue;
      // ray against the box grown by r
      let t1 = (x0 - r - ox) * ix, t2 = (x1 + r - ox) * ix; let tn = Math.min(t1, t2), tf = Math.max(t1, t2);
      t1 = (y0 - r - oy) * iy; t2 = (y1 + r - oy) * iy; tn = Math.max(tn, Math.min(t1, t2)); tf = Math.min(tf, Math.max(t1, t2));
      t1 = (z0 - r - oz) * iz; t2 = (z1 + r - oz) * iz; tn = Math.max(tn, Math.min(t1, t2)); tf = Math.min(tf, Math.max(t1, t2));
      if (tf < 0 || tn > tf || tn > best) continue;
      const t0 = Math.max(0, tn), px = ox + dx * t0, py = oy + dy * t0, pz = oz + dz * t0;
      const u = (px < x0 ? 1 : 0) | (py < y0 ? 2 : 0) | (pz < z0 ? 4 : 0), v = (px > x1 ? 1 : 0) | (py > y1 ? 2 : 0) | (pz > z1 ? 4 : 0), m = u | v;
      if (tn >= 0 && (m === 1 || m === 2 || m === 4)) { // face region: the grown box is exact here
        best = tn; bi = i; nx = m === 1 ? (u ? -1 : 1) : 0; ny = m === 2 ? (u ? -1 : 1) : 0; nz = m === 4 ? (u ? -1 : 1) : 0;
        cx = px - nx * r; cy = py - ny * r; cz = pz - nz * r; continue;
      }
      if (!m) continue;
      // edge or corner region: the sphere can only first touch a rounded edge (cylinder) or a corner (sphere). Testing all 12 + 8 is exact.
      F.t = best; F.hit = false;
      cylX(F, ox, oy, oz, dx, dy, dz, r, x0, x1, y0, z0); cylX(F, ox, oy, oz, dx, dy, dz, r, x0, x1, y1, z0); cylX(F, ox, oy, oz, dx, dy, dz, r, x0, x1, y0, z1); cylX(F, ox, oy, oz, dx, dy, dz, r, x0, x1, y1, z1);
      cylY(F, ox, oy, oz, dx, dy, dz, r, y0, y1, x0, z0); cylY(F, ox, oy, oz, dx, dy, dz, r, y0, y1, x1, z0); cylY(F, ox, oy, oz, dx, dy, dz, r, y0, y1, x0, z1); cylY(F, ox, oy, oz, dx, dy, dz, r, y0, y1, x1, z1);
      cylZ(F, ox, oy, oz, dx, dy, dz, r, z0, z1, x0, y0); cylZ(F, ox, oy, oz, dx, dy, dz, r, z0, z1, x1, y0); cylZ(F, ox, oy, oz, dx, dy, dz, r, z0, z1, x0, y1); cylZ(F, ox, oy, oz, dx, dy, dz, r, z0, z1, x1, y1);
      for (let k = 0; k < 8; k++) corner(F, ox, oy, oz, dx, dy, dz, r, k & 1 ? x1 : x0, k & 2 ? y1 : y0, k & 4 ? z1 : z0);
      if (F.hit && F.t <= best) { best = F.t; bi = i; nx = F.nx; ny = F.ny; nz = F.nz; cx = ox + dx * best - nx * r; cy = oy + dy * best - ny * r; cz = oz + dz * best - nz * r; }
    }
    if (bi === -2) return null;
    h.distance = best; h.x = cx; h.y = cy; h.z = cz; h.nx = nx; h.ny = ny; h.nz = nz; h.i = bi;
    return h;
  }
  /** True when a straight segment is clear of every box (line-of-sight test). */
  clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az; const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return true;
    const r = this.raycast(ax, ay, az, dx / len, dy / len, dz / len, len);
    return r === null;
  }
  /** Height of the highest box top or ground under (x,z) that is at or below yMax + slack (-1e9 when there is nothing below). */
  groundHeight(x, z, yMax, slack = 0.6) {
    const b = this.b; let g = this.th(x, z, yMax); if (g > yMax + slack) g = -1e9; const nc = this.gather(x, z, x, z), cand = this.cand;
    for (let ci = 0; ci < nc; ci++) {
      const i = cand[ci], o = i * 6;
      if (x < b[o] || x > b[o + 3] || z < b[o + 2] || z > b[o + 5]) continue;
      const top = b[o + 4];
      if (top <= yMax + slack && top > g) g = top;
    }
    return g;
  }
  /**
   * Pushes a sphere (center c = {x,y,z}) out of boxes and the ground. Mutates c.
   * Returns a bitmask: 1 = touched ground/top surface, 2 = touched a wall/ceiling. Fills `out` with the summed push normal.
   */
  pushSphere(c, r, out = null) {
    const b = this.b; let mask = 0; let nx = 0, ny = 0, nz = 0;
    if (this.terrain) { const T = this.terrain; if (T.solid(c.x, c.y, c.z)) { const h = T.h(c.x, c.z); if (h > -1e8 && c.y - r < h + 2) { const N = this.tn(c.x, c.z), d = (c.y - h) * N.y; if (d < r) { const e = r - d; c.x += N.x * e; c.y += N.y * e; c.z += N.z * e; nx += N.x; ny += N.y; nz += N.z; mask |= N.y > 0.6 ? 1 : 2; } } } }
    else if (c.y - r < 0) { c.y = r; mask |= 1; ny += 1; }
    const nc = this.gather(c.x - r, c.z - r, c.x + r, c.z + r), cand = this.cand;
    for (let ci = 0; ci < nc; ci++) {
      const i = cand[ci], o = i * 6;
      const x0 = b[o], y0 = b[o + 1], z0 = b[o + 2], x1 = b[o + 3], y1 = b[o + 4], z1 = b[o + 5];
      if (c.x < x0 - r || c.x > x1 + r || c.y < y0 - r || c.y > y1 + r || c.z < z0 - r || c.z > z1 + r) continue;
      const px = c.x < x0 ? x0 : c.x > x1 ? x1 : c.x;
      const py = c.y < y0 ? y0 : c.y > y1 ? y1 : c.y;
      const pz = c.z < z0 ? z0 : c.z > z1 ? z1 : c.z;
      let dx = c.x - px, dy = c.y - py, dz = c.z - pz; const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r * r) continue;
      if (d2 > 1e-10) {
        const d = Math.sqrt(d2); const inv = 1 / d; const push = r - d;
        const ux = dx * inv, uy = dy * inv, uz = dz * inv; // unit contact normal
        c.x += ux * push; c.y += uy * push; c.z += uz * push;
        nx += ux; ny += uy; nz += uz; mask |= uy > 0.6 ? 1 : 2;
      } else { // centre is inside the box: leave through the nearest face
        const pen = [c.x - x0, x1 - c.x, c.y - y0, y1 - c.y, c.z - z0, z1 - c.z]; let mi = 0;
        for (let k = 1; k < 6; k++) if (pen[k] < pen[mi]) mi = k;
        const e = pen[mi] + r;
        if (mi === 0) { c.x -= e; nx -= 1; mask |= 2; } else if (mi === 1) { c.x += e; nx += 1; mask |= 2; }
        else if (mi === 2) { c.y -= e; ny -= 1; mask |= 2; } else if (mi === 3) { c.y += e; ny += 1; mask |= 1; }
        else if (mi === 4) { c.z -= e; nz -= 1; mask |= 2; } else { c.z += e; nz += 1; mask |= 2; }
      }
    }
    if (out) { out.x = nx; out.y = ny; out.z = nz; }
    return mask;
  }
  /** Is the point inside any box? (used to keep spawns out of walls) */
  inside(x, y, z, pad = 0) {
    const b = this.b; const h = this.th(x, z, y); if (h > -1e8 && y < h - pad) return true; const nc = this.gather(x - pad, z - pad, x + pad, z + pad), cand = this.cand;
    for (let ci = 0; ci < nc; ci++) { const o = cand[ci] * 6;
      if (x > b[o] - pad && x < b[o + 3] + pad && y > b[o + 1] - pad && y < b[o + 4] + pad && z > b[o + 2] - pad && z < b[o + 5] + pad) return true; }
    return false;
  }
  // ---- terrain ----
  /** Terrain surface normal at (x,z) (shared result). */
  tn(x, z) { const o = this._tn || (this._tn = { x: 0, y: 1, z: 0 }); if (this.terrain) this.terrain.n(x, z, o); else { o.x = 0; o.y = 1; o.z = 0; } return o; }
  /** Signed distance from a point to the terrain surface, measured along the normal (big when there is no terrain there). */
  tsd(x, y, z) { const T = this.terrain; if (!T) return y; if (!T.solid(x, y, z)) return 1e9; const h = T.h(x, z); if (h < -1e8) return 1e9; return (y - h) * this.tn(x, z).y; }
  /** First distance along a ray where it goes below the terrain, or null. */
  terrainRay(ox, oy, oz, dx, dy, dz, maxT) {
    if (!this.terrain) { if (dy < 0 && oy > 0) { const t = -oy / dy; return t < maxT ? t : null; } return null; }
    let t = 0, prev = this.tsd(ox, oy, oz); if (prev <= 0) return null; const lim = Math.min(maxT, 900);
    while (t < lim) {
      const st = Math.max(0.4, Math.min(prev * 0.6, 12)); const t2 = Math.min(lim, t + st), d = this.tsd(ox + dx * t2, oy + dy * t2, oz + dz * t2);
      if (d <= 0) { let a = t, b2 = t2; for (let k = 0; k < 14; k++) { const m = (a + b2) / 2; if (this.tsd(ox + dx * m, oy + dy * m, oz + dz * m) > 0) a = m; else b2 = m; } return b2 < maxT ? b2 : null; }
      if (d > 5e8) return null; t = t2; prev = d;
    }
    return null;
  }
  /** Sphere sweep against the terrain: like sphereCast (a sphere already touching at the start is ignored). */
  terrainCast(ox, oy, oz, dx, dy, dz, r, maxD) {
    if (!this.terrain) { if (dy < 0 && oy > r) { const t = (oy - r) / -dy; if (t <= maxD) return { t, nx: 0, ny: 1, nz: 0 }; } return null; }
    const d0 = this.tsd(ox, oy, oz); if (d0 <= r || d0 > 5e8) return null; if (d0 - r > maxD + 1) return null;
    let t = 0, prev = d0;
    while (t < maxD) {
      const st = Math.max(r * 0.5, (prev - r) * 0.8); const t2 = Math.min(maxD, t + st), d = this.tsd(ox + dx * t2, oy + dy * t2, oz + dz * t2);
      if (d <= r) { let a = t, b2 = t2; for (let k = 0; k < 10; k++) { const m = (a + b2) / 2; if (this.tsd(ox + dx * m, oy + dy * m, oz + dz * m) > r) a = m; else b2 = m; } const N = this.tn(ox + dx * a, oz + dz * a); const o = this._tc || (this._tc = {}); o.t = a; o.nx = N.x; o.ny = N.y; o.nz = N.z; return o; }
      if (t2 >= maxD) break; t = t2; prev = d;
    }
    return null;
  }
}
