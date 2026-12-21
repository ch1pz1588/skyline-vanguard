// Turns the pure city layout into Quest-friendly meshes: a sunny superhero city. About 20 draw calls in all: buildings, roof props,
// billboards and their frames, street trees, cars, lamps, traffic lights, the ground, the sky and the big wheel. No real-time lights
// or shadows: facades are drawn procedurally from world position (brick, stone or glass, shop fronts with awnings, cornices), the
// shadows the buildings throw on the streets are baked once into a texture, and the clouds are one small tiling texture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './citygen.js';
import { Rng } from '../core/util.js';
import { buildBillboards } from './billboards.js';
import { buildTower } from './tower.js';
import CAR from './models/car.js';
import { blobShadows } from './blob.js';

export const FOG_HEX = 0xb4cde8;
export const FOG_DENSITY = 0.0017;
export const SUN = new THREE.Vector3(0.40, 0.82, 0.32).normalize();
const fogRGB = new THREE.Color(FOG_HEX);
const FOG_SRGB = new THREE.Vector3(((FOG_HEX >> 16) & 255) / 255, ((FOG_HEX >> 8) & 255) / 255, (FOG_HEX & 255) / 255);
export const WHEEL = { x: -96, z: 408, r: 28, hub: 34 };            // the big wheel just south of the city

/** Uniforms shared by every custom material so one assignment moves them all. uDay: 1 = sunny day, 0 = night (set per region). */
export const shared = {
  uFogColor: { value: FOG_SRGB }, uFogDensity: { value: FOG_DENSITY }, uSun: { value: SUN }, uTime: { value: 0 }, uDay: { value: 1 },
};
/** The scene's two lights, so the world can move them between day and night. */
export const LIGHTS = { hemi: null, sun: null };

const COMMON_VERT = /* glsl */ `
varying vec3 vWorld; varying vec3 vNormal; varying vec3 vCol; flat varying vec3 vSeed; varying float vDepth; flat varying vec4 vBox;
#ifdef BLD
attribute vec2 aStyle; flat varying vec2 vStyle;
#endif
attribute vec3 aTint;
void main() {
  mat4 im = mat4(1.0); vec3 ic = vec3(1.0);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    ic = instanceColor;
  #endif
  #ifdef BLD
    vStyle = aStyle;
  #endif
  vec4 wp = modelMatrix * im * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * mat3(im) * normal);
  vCol = ic * aTint;
  vSeed = im[3].xyz;
  vec3 sc = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
  vBox = vec4(sc, im[3].y - sc.y * 0.5);
  gl_Position = projectionMatrix * viewMatrix * wp;
  vDepth = gl_Position.w;
}`;

// Building styles (aStyle.x): 0 brick, 1 stone office, 2 glass tower, 3 headquarters glass, 4 shipping container, 5 brick chimney.
const SURFACE_FRAG = /* glsl */ `
varying vec3 vWorld; varying vec3 vNormal; varying vec3 vCol; flat varying vec3 vSeed; varying float vDepth; flat varying vec4 vBox;
#ifdef BLD
flat varying vec2 vStyle;
#endif
uniform vec3 uFogColor; uniform float uFogDensity; uniform vec3 uSun; uniform float uWindows; uniform float uGlow; uniform float uNightGlow; uniform float uDay;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 skyRefl(vec3 r) {
  vec3 c = mix(vec3(0.76, 0.86, 0.95), vec3(0.27, 0.50, 0.86), smoothstep(0.0, 0.75, r.y));
  return mix(c, vec3(0.36, 0.36, 0.38), 1.0 - smoothstep(-0.25, 0.0, r.y));
}
vec3 brick(vec3 c, float u, float y) {
  float row = floor(y / 0.3), bu = u / 0.62 + 0.5 * mod(row, 2.0);
  float mortar = max(step(0.88, fract(y / 0.3)), step(0.94, fract(bu)));
  return c * (0.88 + 0.22 * hash(vec2(floor(bu), row))) * (1.0 - 0.24 * mortar);
}
void main() {
  vec3 n = normalize(vNormal);
  float hemi = n.y * 0.5 + 0.5, ndl = max(dot(n, uSun), 0.0);
  vec3 nightL = mix(vec3(0.20, 0.17, 0.30), vec3(0.50, 0.50, 0.70), hemi) + ndl * vec3(0.62, 0.50, 0.38);
  vec3 dayL = mix(vec3(0.52, 0.50, 0.48), vec3(0.80, 0.86, 0.95), hemi) + ndl * vec3(0.60, 0.54, 0.44);
  vec3 L = mix(nightL, dayL, uDay);
  vec3 col = vCol * L;
  col *= mix(mix(0.55, 1.0, smoothstep(0.0, 16.0, vWorld.y)), mix(0.8, 1.0, smoothstep(0.0, 5.0, vWorld.y)), uDay);
#ifdef BLD
  float style = vStyle.x, acc = vStyle.y;
  float top = vBox.w + vBox.y, hy = vWorld.y - vBox.w;
  if (n.y > 0.5) {                                   // flat roofs: light concrete slabs
    vec2 t = abs(fract(vWorld.xz / 3.0) - 0.5);
    vec3 roof = vec3(0.62, 0.61, 0.6) * (0.9 + 0.12 * hash(floor(vWorld.xz / 3.0))) * (1.0 - 0.1 * step(0.47, max(t.x, t.y)));
    col = mix(col, roof * L, style > 3.5 ? 0.0 : 0.85);
  } else if (n.y > -0.5 && style < 3.5) {
    float u = abs(n.x) > abs(n.z) ? vWorld.z : vWorld.x;
    vec3 V = normalize(cameraPosition - vWorld), R = reflect(-V, n);
    float fres = pow(1.0 - max(dot(V, n), 0.0), 3.0);
    vec3 glass = mix(vec3(0.15, 0.22, 0.32), skyRefl(R), 0.5 + 0.45 * fres) + vec3(1.0, 0.95, 0.85) * pow(max(dot(R, uSun), 0.0), 300.0) * 2.5;
    float fh = 3.6, sp = style < 0.5 ? 2.6 : style < 1.5 ? 3.2 : style < 2.5 ? 1.6 : 3.0;
    vec2 cell = vec2(floor(u / sp), floor(vWorld.y / fh)), f = vec2(fract(u / sp), fract(vWorld.y / fh));
    float win, frame; vec3 wall = col, trimC;
    // 0.28: window edges are as soft as one pixel, so a far wall settles to its average instead of shimmering as your head moves
    vec2 fw = vec2(fwidth(u / sp), fwidth(vWorld.y / fh)) * 0.75 + 1e-5;
#define BOXM(dx, hx, dy, hy) ((1.0 - smoothstep((hx) - fw.x, (hx) + fw.x, (dx))) * (1.0 - smoothstep((hy) - fw.y, (hy) + fw.y, (dy))))
    if (style < 0.5) {                               // brick: tall windows, white frames, stone lintels
      float wx = abs(f.x - 0.5), wy = abs(f.y - 0.5);
      win = BOXM(wx, 0.16, wy, 0.27);
      frame = BOXM(wx, 0.2, wy, 0.31) * (1.0 - win) + BOXM(wx, 0.24, abs(f.y - 0.85), 0.04);
      wall = brick(wall, u, vWorld.y); trimC = vec3(0.92, 0.9, 0.84) * L;
    } else if (style < 1.5) {                        // stone office: wide windows with a mullion, a ledge at every floor
      float wx = abs(f.x - 0.5), wy = abs(f.y - 0.52);
      win = BOXM(wx, 0.37, wy, 0.26);
      frame = BOXM(wx, 0.4, wy, 0.29) * (1.0 - win) + win * (1.0 - smoothstep(0.015 - fw.x, 0.015 + fw.x, abs(f.x - 0.5))) + (1.0 - smoothstep(0.07 - fw.y, 0.07 + fw.y, f.y));
      wall *= 0.95 + 0.07 * hash(floor(vec2(u / 1.6, vWorld.y / 0.9))); trimC = (vCol * 1.12 + 0.05) * L;
    } else if (style < 2.5) {                        // glass curtain wall: thin mullions, opaque spandrels
      win = smoothstep(0.18 - fw.y, 0.18 + fw.y, f.y) * smoothstep(0.05 - fw.x, 0.05 + fw.x, f.x) * (1.0 - smoothstep(0.95 - fw.x, 0.95 + fw.x, f.x));
      frame = 1.0 - win; trimC = wall; glass *= vec3(0.86, 0.97, 1.05);
    } else {                                         // headquarters: blue glass between bright fins
      win = smoothstep(0.08 - fw.x, 0.08 + fw.x, f.x) * smoothstep(0.1 - fw.y, 0.1 + fw.y, f.y);
      frame = 1.0 - win; trimC = vec3(0.86, 0.93, 1.0) * L; glass *= vec3(0.72, 0.9, 1.2);
    }
    // 0.28: windows sit back in the wall (a shadow under the lintel and down one side), and masonry is stained under every sill
    float recess = 1.0, streakM = 0.0;
    if (style < 0.5) { recess = (1.0 - 0.45 * smoothstep(0.69, 0.77, f.y)) * (1.0 - 0.28 * smoothstep(0.41, 0.34, f.x)); streakM = step(abs(f.x - 0.5), 0.2) * smoothstep(0.0, 0.19, f.y) * step(f.y, 0.19); }
    else if (style < 1.5) { recess = (1.0 - 0.45 * smoothstep(0.70, 0.78, f.y)) * (1.0 - 0.28 * smoothstep(0.2, 0.13, f.x)); streakM = step(abs(f.x - 0.5), 0.4) * smoothstep(0.07, 0.23, f.y) * step(f.y, 0.23); }
    wall *= 1.0 - 0.24 * streakM * clamp(1.0 - fwidth(u) / 0.14, 0.0, 1.0) * hash(vec2(floor(u / 0.16), cell.y * 7.0 + 3.0));
    float h = hash(cell + vSeed.xz * 0.37 + vSeed.y * 0.11);
    vec3 dayG = glass * (0.84 + 0.3 * h) * recess;
    if (style < 1.5) {
      dayG = mix(dayG, vec3(0.86, 0.8, 0.68) * L * 0.85, step(0.84, h) * 0.9);   // blinds down
      dayG = mix(dayG, vec3(0.06, 0.07, 0.09), step(h, 0.07) * 0.7);              // a window left open
    }
    float lit = step(0.46, h);
    vec3 warm = mix(vec3(1.0, 0.72, 0.38), vec3(0.55, 0.85, 1.0), step(0.72, hash(cell * 1.7 + vSeed.zx)));
    vec3 nightG = mix(vec3(0.025, 0.04, 0.075), warm * (1.0 + 0.4 * h), lit);
    col = mix(wall, trimC, clamp(frame, 0.0, 1.0));
    col = mix(col, mix(nightG, dayG, uDay), win);
    if (vBox.w < 0.5 && style < 2.5 && hy < 4.5) {   // street level: shops, each with its own colours
      bool sideX = abs(n.x) > abs(n.z);
      float ul = u - (sideX ? vSeed.z : vSeed.x), halfW = 0.5 * (sideX ? vBox.z : vBox.x);    // metres from the middle of this wall
      float bi = floor(u / 5.0), bf = fract(u / 5.0);
      float sh = hash(vec2(bi * 1.31 + vSeed.x * 0.173, vSeed.z * 0.119 + 7.0));             // one random number per shop
      vec3 shopC = sh < 0.2 ? vec3(0.78, 0.14, 0.12) : sh < 0.4 ? vec3(0.12, 0.48, 0.26) : sh < 0.6 ? vec3(0.14, 0.3, 0.66) : sh < 0.8 ? vec3(0.95, 0.7, 0.12) : vec3(0.08, 0.52, 0.58);
      vec3 base = wall * 0.82, lamp = vec3(1.0, 0.84, 0.6) * (1.0 - uDay) * 0.4;
      if (abs(ul) < 1.5 && halfW > 4.0 && hy < 3.0) {  // the way in: two glass doors in a dark frame, brass handles
        float dx = abs(ul);
        float fr = clamp(step(1.3, dx) + step(2.82, hy) + step(dx, 0.04) + step(abs(hy - 2.2), 0.03), 0.0, 1.0);
        col = mix(mix(vec3(0.06, 0.07, 0.09), glass, 0.3) + vec3(1.0, 0.85, 0.6) * 0.08 + lamp, vec3(0.1, 0.1, 0.11), fr);
        col = mix(col, vec3(0.82, 0.72, 0.4) * L, step(abs(dx - 0.17), 0.025) * step(abs(hy - 1.1), 0.24));
        col = mix(col, vec3(0.22, 0.22, 0.23) * L, step(hy, 0.14));
      } else if (hy < 0.5) col = base * 0.78;            // the low wall under the shop windows
      else if (hy < 2.9) {                              // the shop window: lit ceiling, stands of goods, glass in front
        float pillar = step(bf, 0.07) + step(0.93, bf), fr = step(bf, 0.09) + step(0.91, bf) + step(hy, 0.56) + step(2.84, hy);
        float dc = floor(u / 0.7), df = fract(u / 0.7), dh = 0.8 + 0.9 * hash(vec2(dc, bi + sh * 91.0));
        vec3 goods = mix(shopC, vec3(0.92, 0.88, 0.78), hash(vec2(dc * 3.1, sh * 51.0))) * 0.6;
        vec3 inside = vec3(1.0, 0.86, 0.62) * (0.1 + 0.2 * smoothstep(1.5, 2.9, hy)) + vec3(0.03, 0.035, 0.045);
        inside = mix(inside, goods, step(hy, dh) * step(0.14, df) * step(df, 0.86));
        col = mix(inside, skyRefl(R) * 0.9, 0.2 + 0.5 * fres) + lamp;
        col = mix(col, vec3(0.12, 0.12, 0.13), clamp(fr, 0.0, 1.0));
        col = mix(col, base, clamp(pillar, 0.0, 1.0));
      } else if (hy < 3.4) {                            // the name board over each shop (bars that read as lettering)
        float plate = step(0.1, bf) * step(bf, 0.9) * step(2.97, hy) * step(hy, 3.34);
        float lc = u / 0.3 + sh * 7.0;
        float letters = step(0.22, bf) * step(bf, 0.78) * step(abs(hy - 3.155), 0.09) * step(0.3, fract(lc)) * step(0.22, hash(vec2(floor(lc), bi)));
        col = mix(base, mix(shopC * 0.6, vec3(0.97, 0.95, 0.88), letters) * L, plate);
      } else {                                          // the awning: stripes and a scalloped edge
        float stripe = step(0.5, fract(u / 0.6)), edge = 3.4 + 0.11 * abs(sin(u * 5.236));
        vec3 aw = mix(shopC, sh > 0.5 ? vec3(0.96, 0.95, 0.9) : shopC * 0.78, stripe) * L;
        col = hy > 4.38 ? base * 0.62 : hy < edge ? base * 0.5 : aw * (0.8 + 0.2 * smoothstep(3.4, 4.4, hy));
      }
    }
    if (top - vWorld.y < 0.9) col = (style < 0.5 ? vec3(0.9, 0.88, 0.82) : style < 1.5 ? vCol * 0.8 : vCol * 0.72) * L;   // cornice
    else if (top - vWorld.y < 1.15) col *= 0.62;                                                                         // its shadow
  } else if (n.y > -0.5) {
    float u = abs(n.x) > abs(n.z) ? vWorld.z : vWorld.x;
    if (style < 4.5) col *= 0.84 + 0.16 * step(0.5, fract(u / 0.32));            // container: corrugated steel
    else col = brick(col, u, vWorld.y) * (1.0 - 0.55 * smoothstep(top - 10.0, top, vWorld.y)); // chimney: sooty brick
  }
#else
  if (uWindows > 0.5 && abs(n.y) < 0.5) {
    float u = abs(n.x) > abs(n.z) ? vWorld.z : vWorld.x;
    vec2 cell = vec2(floor(u / 3.0), floor(vWorld.y / 3.6)), f = vec2(fract(u / 3.0), fract(vWorld.y / 3.6));
    float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.24, f.y) * step(f.y, 0.76);
    float h = hash(cell + vSeed.xz * 0.37 + vSeed.y * 0.11);
    col = mix(col, mix(vec3(0.025, 0.04, 0.075), vec3(1.0, 0.72, 0.38) * (1.0 + 0.4 * h), step(0.46, h) * (1.0 - uDay)), win);
  }
#endif
  // 0.27.3: walls are a little darker where they meet the street (so buildings sit on the ground instead of floating on it), and a little
  // brighter high up, where more of the sky lights them
  if (abs(n.y) < 0.5) col *= (0.8 + 0.2 * smoothstep(0.0, 3.2, vWorld.y)) * (1.0 + 0.07 * smoothstep(20.0, 120.0, vWorld.y));
  col += vCol * (uGlow + uNightGlow * (1.0 - uDay));
  float fog = 1.0 - exp(-pow(vDepth * uFogDensity, 2.0));
  gl_FragColor = vec4(mix(col, uFogColor, clamp(fog, 0.0, 1.0)), 1.0);
}`;

export function surfaceMaterial({ windows = true, glow = 0, bld = false, nightGlow = 0 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: COMMON_VERT, fragmentShader: SURFACE_FRAG, defines: bld ? { BLD: '' } : {},
    uniforms: { ...shared, uWindows: { value: windows ? 1 : 0 }, uGlow: { value: glow }, uNightGlow: { value: nightGlow } },
  });
}

const GROUND_FRAG = /* glsl */ `
varying vec3 vWorld; varying vec3 vNormal; varying vec3 vCol; flat varying vec3 vSeed; varying float vDepth; flat varying vec4 vBox;
uniform vec3 uFogColor; uniform float uFogDensity; uniform float uDay; uniform sampler2D uShadow; uniform vec3 uSun;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// (0.27.4) a painted line of half-width w about x = 0, as wide on screen as it really is: no stair-steps close up, no sparkle far off
float pline(float x, float w) { float aw = max(fwidth(x), 0.0005); return clamp((w - abs(x)) / aw + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / aw); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 p = vWorld.xz;
  // (0.27.4) pw: how many metres of street one pixel covers here. Every fine pattern (slab joints, bricks, speckle, dashes, zebra stripes)
  // fades to its average as pw nears its size, instead of flickering between light and dark as you move your head
  float pw = max(fwidth(p.x), fwidth(p.y));
  vec2 q = p - floor(p / 72.0 + 0.5) * 72.0; vec2 a = abs(q);
  float outside = step(${CITY.EXTENT.toFixed(1)}, max(abs(p.x), abs(p.y)));
  vec3 col;
  if (a.x <= 25.0 && a.y <= 25.0) {
    float m = max(a.x, a.y);
    if (m > 22.0) {                                         // sidewalk: concrete slabs and a kerb
      vec2 g = abs(fract(p / 1.5) - 0.5);
      float fs = 1.0 - smoothstep(0.2, 0.7, pw);
      col = vec3(0.72, 0.71, 0.68) * (0.98 + (0.08 * hash(floor(p / 1.5)) - 0.04) * fs) * (1.0 - 0.13 * mix(0.15, smoothstep(0.46 - pw, 0.46 + pw * 0.2, max(g.x, g.y)), fs));
      col = mix(col, vec3(0.58, 0.58, 0.6), step(24.6, m));
      col *= 0.88 + 0.12 * smoothstep(22.0, 22.9, m);        // (0.27.3) shade along the foot of the walls
    } else {                                                // plaza: red brick in a running bond
      float row = floor(p.y / 0.3), bx = p.x / 0.62 + 0.5 * mod(row, 2.0);
      float mortar = max(step(0.86, fract(p.y / 0.3)), step(0.93, fract(bx))), fb = 1.0 - smoothstep(0.04, 0.16, pw);
      col = mix(vec3(0.62, 0.37, 0.29) * (0.99 + (0.3 * hash(vec2(floor(bx), row)) - 0.15) * fb), vec3(0.66, 0.63, 0.58), mix(0.2, mortar, fb) * 0.85);
    }
  } else {                                                  // asphalt
    col = vec3(0.31, 0.32, 0.34) * (0.86 + 0.18 * vnoise(p * 0.6) + 0.03 + (0.06 * hash(floor(p * 4.0)) - 0.03) * (1.0 - smoothstep(0.05, 0.2, pw)));
    bool alongX = a.y > 25.0 && a.x <= 25.0; bool alongZ = a.x > 25.0 && a.y <= 25.0;
    if (alongX || alongZ) {
      float d = 36.0 - (alongX ? a.y : a.x), run = alongX ? p.x : p.y, along = alongX ? a.x : a.y, across = alongX ? p.y : p.x;
      float yellow = pline(d - 0.21, 0.11);
      float lines = max(mix(step(0.5, fract(run / 6.0)), 0.5, smoothstep(1.0, 3.0, pw)) * pline(d - 5.4, 0.1), pline(d - 10.2, 0.1));
      float zebra = step(19.0, along) * step(along, 23.8) * step(d, 10.4) * mix(smoothstep(0.5 - pw / 1.2, 0.5 + pw / 1.2, abs(fract(across / 1.2) - 0.5) * 2.0), 0.5, smoothstep(0.25, 0.7, pw));
      // (0.27.3) grime in the gutters, and two paler strips in each lane where the tyres run
      col *= (1.0 - 0.15 * smoothstep(8.8, 11.0, d)) * (1.0 + 0.05 * (exp(-pow((d - 2.8) / 0.55, 2.0)) + exp(-pow((d - 7.8) / 0.55, 2.0))));
      col = mix(col, vec3(0.95, 0.76, 0.16), yellow * 0.92);
      col = mix(col, vec3(0.9), max(lines, zebra) * 0.85);
    } else {                                                // a manhole cover in every crossing
      float mh = length(a - 36.0);
      col = mix(col, vec3(0.2, 0.2, 0.21), step(mh, 0.8) * (0.6 + 0.4 * step(0.5, fract(mh * 6.0))));
    }
  }
  col = mix(col, vec3(0.66, 0.66, 0.64), outside);
  float sh = texture2D(uShadow, (p + 344.0) / 688.0).r;    // baked shadows of the buildings and trees
  col *= mix(vec3(1.0), vec3(0.55, 0.61, 0.74), sh * uDay);
  // (0.27.4) the ground catches the light: looking along a street it takes on a little of the sky, and the sun glints off it where it is not in shadow
  { vec3 V = normalize(cameraPosition - vWorld); float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0), gl = pow(max(normalize(V + uSun).y, 0.0), 90.0);
    col = mix(col, vec3(0.74, 0.83, 0.96), fr * 0.38 * uDay); col += vec3(1.0, 0.95, 0.85) * gl * 0.22 * uDay * (1.0 - sh); }
  col *= mix(0.42, 1.1, uDay);
  float fog = 1.0 - exp(-pow(vDepth * uFogDensity, 2.0));
  gl_FragColor = vec4(mix(col, uFogColor, clamp(fog, 0.0, 1.0)), 1.0);
}`;

const SKY_FRAG = /* glsl */ `
varying vec3 vWorld;
uniform vec3 uFogColor; uniform vec3 uSun; uniform float uDay; uniform float uTime; uniform sampler2D uClouds;
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vWorld);
  float h = clamp(d.y, -0.3, 1.0), s = max(dot(d, uSun), 0.0);
  // night
  vec3 hor = uFogColor * 1.25;
  vec3 night = mix(hor, vec3(0.17, 0.11, 0.30), smoothstep(0.0, 0.22, h)); night = mix(night, vec3(0.025, 0.035, 0.10), smoothstep(0.18, 0.75, h));
  night += vec3(1.0, 0.5, 0.22) * pow(s, 18.0) * 0.55 + vec3(1.0, 0.82, 0.55) * pow(s, 700.0) * 2.0;
  night += step(0.9968, h3(floor(d * 160.0))) * smoothstep(0.12, 0.45, h) * vec3(0.9, 0.95, 1.0);
  // day: deep blue overhead, pale at the horizon, a bright sun
  vec3 day = mix(mix(uFogColor, vec3(0.80, 0.89, 0.98), 0.45), vec3(0.20, 0.46, 0.88), pow(smoothstep(0.0, 0.9, h), 0.65));
  day += vec3(1.0, 0.95, 0.8) * (pow(s, 900.0) * 5.0 + pow(s, 14.0) * 0.22);
  vec3 col = mix(night, day, uDay);
  // fluffy clouds drifting slowly
  if (d.y > 0.0) {
    vec2 cp = d.xz / (d.y + 0.12);
    float c = texture2D(uClouds, cp * 0.15 + vec2(uTime * 0.0016, uTime * 0.0006)).r * 0.72 + texture2D(uClouds, cp * 0.42 + vec2(-uTime * 0.0011, uTime * 0.0013)).r * 0.38;
    float cov = smoothstep(0.5, 0.7, c) * smoothstep(0.0, 0.16, d.y);
    vec3 cc = mix(vec3(0.68, 0.72, 0.8), vec3(1.0), smoothstep(0.55, 0.85, c) * (0.78 + 0.22 * s));
    col = mix(col, mix(night * 0.55 + 0.03, cc, uDay), cov * 0.96);
  }
  // 0.27.1, the incursion: another world is breaking into the sky (this replaces the demon rift's swirling eye). A planet hangs over the
  // north-east of the city, so close that it is coming down through the air: the edge nearest the ground burns, fire streams back round its
  // sides, and shock rings spread out from it across the sky. It turns slowly. This is where the demons come from.
  vec3 pd = normalize(vec3(0.5, 0.52, -0.69));
  float pk = dot(d, pd);
  if (pk > 0.5) {
    vec3 t1 = normalize(cross(pd, vec3(0.0, 1.0, 0.0))), t2 = cross(t1, pd);
    vec2 lp = vec2(dot(d, t1), dot(d, t2)) / pk / 0.42;
    float r = length(lp), ang = atan(lp.y, lp.x);
    float low = clamp(0.5 - 0.5 * lp.y / max(r, 0.001), 0.0, 1.0);
    float flick = texture2D(uClouds, vec2(ang * 0.35 + uTime * 0.004, r * 0.6 - uTime * 0.03)).r;
    if (r < 1.0) {
      float z = sqrt(1.0 - r * r);
      vec3 n = normalize(lp.x * t1 + lp.y * t2 - z * pd);
      vec2 uv = lp / (1.0 + z) + vec2(uTime * 0.0012, 0.0);
      float land = texture2D(uClouds, uv * 0.33 + vec2(0.37, 0.11)).r, fine = texture2D(uClouds, uv * 1.1 + vec2(0.7, 0.2)).r, hgt = land * 0.75 + fine * 0.25;
      vec3 surf = mix(vec3(0.36, 0.11, 0.2), vec3(0.78, 0.4, 0.24), smoothstep(0.44, 0.54, hgt));
      surf = mix(surf, vec3(0.95, 0.72, 0.56), smoothstep(0.6, 0.78, hgt));
      float crack = exp(-pow((hgt - 0.51) / 0.012, 2.0)), storm = texture2D(uClouds, uv * 0.55 + vec2(-uTime * 0.002, 0.5)).r, ndl = max(dot(n, uSun), 0.0);
      surf = mix(surf, vec3(0.98, 0.86, 0.88), smoothstep(0.56, 0.76, storm) * 0.75);
      vec3 pc = surf * (0.7 + 0.6 * ndl) + vec3(1.0, 0.42, 0.1) * crack * (1.0 - 0.5 * ndl);
      pc *= 0.62 + 0.38 * z;
      pc += vec3(1.0, 0.36, 0.08) * pow(r, 6.0) * (0.15 + 1.3 * low * low) * (0.6 + 0.8 * flick);
      pc = mix(pc, col, uDay * (0.26 - 0.18 * low));
      col = mix(col, pc, smoothstep(1.0, 0.985, r));
    }
    float e = max(r - 1.0, 0.0), out1 = smoothstep(0.97, 1.0, r), up = smoothstep(0.0, 0.1, d.y);
    float fire = exp(-e / (0.05 + 0.16 * flick)) * (0.12 + 1.25 * low * low) + exp(-e / 0.5) * 0.1;
    col += (vec3(1.0, 0.5, 0.16) * fire * (0.7 + 0.6 * flick) + vec3(1.0, 0.2, 0.25) * exp(-e / 0.9) * 0.1) * out1;
    float p1 = fract(uTime * 0.045), p2 = fract(uTime * 0.045 + 0.5);
    float rings = exp(-pow((r - 1.05 - p1 * 1.5) / 0.02, 2.0)) * (1.0 - p1) + exp(-pow((r - 1.05 - p2 * 1.5) / 0.02, 2.0)) * (1.0 - p2);
    col += vec3(1.0, 0.75, 0.6) * rings * (0.25 + 0.75 * low) * 0.35 * up;
  }
  col = mix(col, uFogColor, 1.0 - smoothstep(-0.12, 0.03, d.y));
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * The player's sedan (assets/car.glb, cut down by scripts/import-car.py) painted one colour (0.18). Its bodywork takes `rgb`; glass,
 * chrome, tyres and lights keep the model's own colours. Every colour shares the same shape; only the colours differ.
 */
let SEDAN = null;
export function sedanGeo(rgb) {
  if (!CAR || typeof atob === 'undefined') return null;
  if (!SEDAN) { const bytes = (b) => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }, n8 = new Int8Array(bytes(CAR.nrm).buffer), nrm = new Float32Array(n8.length); for (let i = 0; i < n8.length; i++) nrm[i] = n8[i] / 127;
    SEDAN = { pos: new THREE.BufferAttribute(new Float32Array(bytes(CAR.pos).buffer), 3), nrm: new THREE.BufferAttribute(nrm, 3), col: bytes(CAR.col), paint: bytes(CAR.paint), n: CAR.verts }; smoothSedan(SEDAN); }
  const { n, col, paint, shade } = SEDAN, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { if (paint[i]) { const sh = shade[i] * 1.12; c[i * 3] = rgb[0] * sh; c[i * 3 + 1] = rgb[1] * sh; c[i * 3 + 2] = rgb[2] * sh; } else for (let k = 0; k < 3; k++) c[i * 3 + k] = col[i * 3 + k] / 255; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', SEDAN.pos); g.setAttribute('normal', SEDAN.nrm); g.setAttribute('aTint', new THREE.BufferAttribute(c, 3)); g.computeBoundingSphere(); return g; // (aTint: the city's own name for a vertex's colour)
}
/**
 * 0.22: the sedan was shaded one flat triangle at a time, and after being cut down to 4,000 triangles its panels looked crumpled. Here every
 * corner takes the average direction of the faces that meet at it (only those within 55 degrees of its own, so real edges such as the window
 * frames stay sharp), and the paint's light-and-dark is averaged the same way. The shape is unchanged; it only stops looking dented.
 */
function smoothSedan(S) {
  const P = S.pos.array, N = S.nrm.array, n = S.n, groups = new Map(), out = new Float32Array(n * 3), shade = new Float32Array(n);
  for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 250) + ',' + Math.round(P[i * 3 + 1] * 250) + ',' + Math.round(P[i * 3 + 2] * 250); let l = groups.get(k); if (!l) groups.set(k, l = []); l.push(i); }
  for (const l of groups.values()) for (const i of l) {
    let x = 0, y = 0, z = 0, s = 0, ns = 0; const ax = N[i * 3], ay = N[i * 3 + 1], az = N[i * 3 + 2];
    for (const j of l) { const bx = N[j * 3], by = N[j * 3 + 1], bz = N[j * 3 + 2]; if (ax * bx + ay * by + az * bz > 0.57) { x += bx; y += by; z += bz; } if (S.paint[j]) { s += S.col[j * 3] / 255; ns++; } }
    const d = Math.hypot(x, y, z) || 1; out[i * 3] = x / d; out[i * 3 + 1] = y / d; out[i * 3 + 2] = z / d; shade[i] = ns ? s / ns : 1;
  }
  S.nrm = new THREE.BufferAttribute(out, 3); S.shade = shade;
}
function tinted(geo, r, g, b) {
  const n = geo.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = b; }
  geo.setAttribute('aTint', new THREE.BufferAttribute(a, 3)); return geo;
}
export const tintedBox = (w, h, d, r = 1, g = 1, b = 1, x = 0, y = 0, z = 0) => tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), r, g, b);
const box = (w, h, d, c, x = 0, y = 0, z = 0) => { const g = tintedBox(w, h, d, c[0], c[1], c[2], x, y, z); g.deleteAttribute('uv'); return g; };

function instanced(geo, mat, items, fn) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length)); const o = new THREE.Object3D(); const c = new THREE.Color();
  items.forEach((it, i) => { fn(it, o, c); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c); });
  m.count = items.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; return m;
}

/** Tiling cloud noise (one channel, drawn once). */
function cloudTexture() {
  const S = 512, data = new Uint8Array(S * S), octs = [[4, 0.5], [8, 0.25], [16, 0.13], [32, 0.07], [64, 0.035]].map(([p, a], k) => { const r = new Rng(300 + k), g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = r.next(); return { p, a, g }; });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const o of octs) {
      const P = o.p, G = o.g, fx = x / S * P, fy = y / S * P, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const x0 = ix % P, x1 = (ix + 1) % P, y0 = (iy % P) * P, y1 = ((iy + 1) % P) * P, a = G[y0 + x0], b = G[y0 + x1], c = G[y1 + x0], d = G[y1 + x1];
      v += o.a * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
    }
    data[y * S + x] = Math.max(0, Math.min(255, (v / 0.985) * 255));
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** The shadows the sun throws from every box (and tree) onto the streets, drawn once into a one-channel texture. */
function bakeShadows(boxes, trees) {
  const S = 2048, W = 688, k = S / W, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.fillStyle = '#fff';
  const ox = -SUN.x / SUN.y, oz = -SUN.z / SUN.y;
  const hull = (pts) => { // convex hull (monotone chain)
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  };
  for (const b of boxes) {
    const pts = []; for (const h of [b.y0, b.y1]) for (const [px, pz] of [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]) pts.push([(px + ox * h + 344) * k, (pz + oz * h + 344) * k]);
    const hl = hull(pts); x.beginPath(); hl.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill();
  }
  x.globalAlpha = 0.85; for (const t of trees) { x.beginPath(); x.ellipse((t.x + ox * t.top + 344) * k, (t.z + oz * t.top + 344) * k, t.r * k, t.r * k * 0.9, 0, 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1;
  const c2 = document.createElement('canvas'); c2.width = c2.height = S; const x2 = c2.getContext('2d'); x2.filter = 'blur(2px)'; x2.drawImage(c, 0, 0);
  const px = x2.getImageData(0, 0, S, S).data, data = new Uint8Array(S * S); for (let i = 0; i < S * S; i++) data[i] = px[i * 4];
  const t = new THREE.DataTexture(data, S, S, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const ni = (g) => (g.index ? g.toNonIndexed() : g);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, open = false) => { const g = tinted(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(x, y + h / 2, z), c[0], c[1], c[2]); g.deleteAttribute('uv'); return g; };
const blob = (r, c, x, y, z, sy = 0.8) => { const g = tinted(new THREE.IcosahedronGeometry(r, 0).scale(1, sy, 1).translate(x, y, z), c[0], c[1], c[2]); g.deleteAttribute('uv'); return g; };

/** The way in on every street-facing wall of a ground-level building: the facade shader paints the doors, a canvas canopy hangs over them. */
function entrances(city) {
  const P = CITY.PITCH, L = CITY.LOT_HALF, out = [], near = (v, t) => Math.abs(v - t) < 0.6;
  for (const b of city.boxes) {
    if (b.kind !== 'bld' || b.y0 !== 0) continue;
    const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, cx = Math.round(mx / P) * P, cz = Math.round(mz / P) * P;
    if (b.z1 - b.z0 >= 8.4) { if (near(b.x1, cx + L)) out.push({ x: b.x1, z: mz, nx: 1, nz: 0 }); if (near(b.x0, cx - L)) out.push({ x: b.x0, z: mz, nx: -1, nz: 0 }); }
    if (b.x1 - b.x0 >= 8.4) { if (near(b.z1, cz + L)) out.push({ x: mx, z: b.z1, nx: 0, nz: 1 }); if (near(b.z0, cz - L)) out.push({ x: mx, z: b.z0, nx: 0, nz: -1 }); }
  }
  return out;
}

/**
 * Everything standing on the sidewalks, merged into one mesh: door canopies, benches, planters, cafe tables under umbrellas, hydrants,
 * mailboxes, bins, newspaper boxes and bus shelters. Deterministic, so every player sees the same street. Big pieces are solid.
 */
function streetFurniture(city, trees, doors) {
  const rng = new Rng(7373), geos = Array.from({ length: 9 }, () => []), colliders = [], doorParts = [], vn = new Array(9).fill(0), P = CITY.PITCH, taken = [], count = { canopy: 0, bench: 0, planter: 0, cafe: 0, hydrant: 0, mailbox: 0, bin: 0, news: 0, shelter: 0 }, places = {};
  for (const t of trees) taken.push([t.x, t.z, 1.5]); for (const l of city.lamps) taken.push([l.x, l.z, 0.9]);
  const free = (x, z, r) => !taken.some((q) => Math.abs(q[0] - x) < q[2] + r && Math.abs(q[1] - z) < q[2] + r) && !doors.some((e) => Math.abs(e.x - x) < 2.5 && Math.abs(e.z - z) < 2.5);
  /** Adds parts built in a local frame (+z points at the street, x runs along the kerb) at (x, z); solid = local boxes that block. */
  const put = (parts, x, z, yaw, solid = []) => {
    const ck = Math.max(0, Math.min(2, Math.floor((x + 324) / 216))) + 3 * Math.max(0, Math.min(2, Math.floor((z + 324) / 216))); // which ninth of the city
    const start = vn[ck]; for (const g of parts) { g.rotateY(yaw); g.translate(x, 0, z); const q = ni(g); geos[ck].push(q); vn[ck] += q.attributes.position.count; }
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (const [x0, y0, z0, x1, y1, z1] of solid) { const ax = x0 * c + z0 * sn, az = -x0 * sn + z0 * c, bx = x1 * c + z1 * sn, bz = -x1 * sn + z1 * c; colliders.push([x + Math.min(ax, bx), y0, z + Math.min(az, bz), x + Math.max(ax, bx), y1, z + Math.max(az, bz)]); }
    return { ck, start, n: vn[ck] - start };
  };
  const wood = [0.52, 0.34, 0.2], iron = [0.17, 0.18, 0.2], stone = [0.74, 0.73, 0.7], canvas = [[0.8, 0.15, 0.12], [0.14, 0.5, 0.27], [0.15, 0.3, 0.7], [0.95, 0.7, 0.12], [0.1, 0.52, 0.58]];
  const brolly = [[0.86, 0.16, 0.14], [0.97, 0.76, 0.12], [0.13, 0.42, 0.8], [0.16, 0.6, 0.36], [0.95, 0.94, 0.9], [0.95, 0.45, 0.6]], flower = [[0.95, 0.4, 0.5], [0.98, 0.8, 0.2], [0.85, 0.3, 0.85], [0.95, 0.95, 0.95]];
  // a sloping canvas canopy over each front door
  for (const e of doors) {
    const g = box(3.4, 0.1, 1.3, rng.pick(canvas)); g.rotateX(0.3); g.translate(0, 3.12, 0.63);
    const part = put([g, box(3.4, 0.26, 0.05, [0.95, 0.94, 0.9], 0, 2.86, 1.27)], e.x, e.z, Math.atan2(e.nx, e.nz), [[-1.7, 2.92, 0, 1.7, 3.34, 1.25]]); count.canopy++;
    doorParts.push({ x: e.x, z: e.z, ck: part.ck, start: part.start, n: part.n, col: colliders[colliders.length - 1] });
  }
  const bench = () => [box(1.7, 0.07, 0.46, wood, 0, 0.45, 0), box(1.7, 0.42, 0.06, wood, 0, 0.74, 0.21), box(0.08, 0.45, 0.4, iron, -0.72, 0.225, 0), box(0.08, 0.45, 0.4, iron, 0.72, 0.225, 0)];
  const planter = () => { const f = rng.pick(flower); return [box(1.5, 0.55, 0.8, stone, 0, 0.275, 0), blob(0.5, [0.26, 0.52, 0.24], -0.32, 0.78, 0, 0.75), blob(0.42, [0.32, 0.6, 0.28], 0.34, 0.74, 0.05, 0.75), blob(0.16, f, 0.05, 0.98, 0.1, 1), blob(0.14, f, -0.5, 1.05, -0.1, 1)]; };
  const cafeSet = (dx) => { const c = rng.pick(brolly); return [cyl(0.4, 0.4, 0.04, 6, [0.93, 0.93, 0.9], dx, 0.72, 0), box(0.06, 0.72, 0.06, iron, dx, 0.36, 0), box(0.34, 0.46, 0.34, wood, dx - 0.72, 0.23, 0), box(0.34, 0.46, 0.34, wood, dx + 0.72, 0.23, 0), box(0.05, 2.3, 0.05, iron, dx, 1.15, 0.5), (() => { const g = tinted(new THREE.ConeGeometry(1.15, 0.5, 6).translate(dx, 2.5, 0.5), c[0], c[1], c[2]); g.deleteAttribute('uv'); return g; })()]; };
  const hydrant = () => [cyl(0.12, 0.15, 0.5, 6, [0.84, 0.13, 0.1]), cyl(0.07, 0.12, 0.14, 6, [0.84, 0.13, 0.1], 0, 0.5, 0), box(0.42, 0.1, 0.1, [0.7, 0.7, 0.72], 0, 0.34, 0)];
  const mailbox = () => [box(0.5, 0.95, 0.46, [0.12, 0.3, 0.72], 0, 0.6, 0), box(0.5, 0.12, 0.46, [0.08, 0.2, 0.5], 0, 1.13, 0), box(0.36, 0.14, 0.3, iron, 0, 0.07, 0)];
  const bin = () => [cyl(0.27, 0.22, 0.82, 6, [0.11, 0.3, 0.2]), cyl(0.29, 0.29, 0.06, 6, iron, 0, 0.82, 0)];
  const news = () => [[0.85, 0.14, 0.12], [0.14, 0.34, 0.76], [0.96, 0.76, 0.1]].map((c, k) => box(0.42, 0.92, 0.38, c, (k - 1) * 0.5, 0.46, 0));
  const shelter = () => { const c = rng.pick(brolly); return [box(3.4, 0.08, 1.35, [0.82, 0.86, 0.9], 0, 2.46, 0.05), box(3.4, 1.95, 0.05, [0.86, 0.88, 0.9], 0, 1.3, -0.56), box(1.5, 1.1, 0.06, c, -0.7, 1.35, -0.52), box(0.08, 2.42, 0.08, iron, -1.62, 1.21, 0.62), box(0.08, 2.42, 0.08, iron, 1.62, 1.21, 0.62), box(2.2, 0.07, 0.4, wood, 0.3, 0.46, -0.3), box(0.07, 0.46, 0.36, iron, -0.7, 0.23, -0.3), box(0.07, 0.46, 0.36, iron, 1.3, 0.23, -0.3)]; };
  for (let i = 0; i < CITY.BLOCKS; i++) for (let j = 0; j < CITY.BLOCKS; j++) {
    const cx = (i - 4) * P, cz = (j - 4) * P, shops = !((i === 4 && j === 4) || (i === 2 && j === 3) || (i === 7 && j === 6) || (i === 1 && j === 6));
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const yaw = Math.atan2(nx, nz);
      const tryPut = (kind, make, d, r, solid) => {
        for (let k = 0; k < 4; k++) { const a = rng.range(-18, 18), x = nx ? cx + nx * d : cx + a, z = nz ? cz + nz * d : cz + a; if (!free(x, z, r)) continue; put(make(), x, z, yaw, solid); taken.push([x, z, r]); count[kind]++; (places[kind] || (places[kind] = [])).push([x, z, nx, nz]); return; }
      };
      if (shops && rng.chance(0.16)) tryPut('cafe', () => [...cafeSet(-1.5), ...cafeSet(1.5)], 23.3, 2.7, [[-1.9, 0, -0.4, -1.1, 0.76, 0.4], [1.1, 0, -0.4, 1.9, 0.76, 0.4], [-2.5, 2.3, -0.5, -0.5, 2.6, 1.5], [0.5, 2.3, -0.5, 2.5, 2.6, 1.5]]);
      if (rng.chance(0.07)) tryPut('shelter', shelter, 24.0, 2.0, [[-1.7, 2.4, -0.62, 1.7, 2.52, 0.72], [-1.7, 0.3, -0.6, 1.7, 2.3, -0.5]]);
      if (rng.chance(0.3)) tryPut('bench', bench, 24.2, 1.0, [[-0.85, 0, -0.23, 0.85, 0.5, 0.25]]);
      if (rng.chance(0.28)) tryPut('planter', planter, 24.3, 0.9, [[-0.75, 0, -0.4, 0.75, 0.6, 0.4]]);
      if (rng.chance(0.34)) tryPut('bin', bin, 24.5, 0.4);
      if (rng.chance(0.2)) tryPut('hydrant', hydrant, 24.55, 0.35);
      if (rng.chance(0.12)) tryPut('mailbox', mailbox, 24.45, 0.45);
      if (rng.chance(0.12)) tryPut('news', news, 24.5, 0.9);
    }
  }
  const chunks = geos.map((list, k) => (list.length ? { k, geo: mergeGeometries(list), cx: ((k % 3) - 1) * 216, cz: (Math.floor(k / 3) - 1) * 216 } : null)).filter(Boolean);
  return { chunks, colliders, count, places, doors: doorParts };
}

/** 0.28.1: a tree's crown: five clumps of leaves, each a lumpy ball, shaded by height (the light falls on the top, the inside and underside are in
 *  shade) with a little colour of its own per clump. White-ish vertex colours that the tree's own green multiplies. 100 triangles (the old crown was 72). */
function treeCrown() {
  const hs = (x, y, z) => { const h = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.55; return h - Math.floor(h); }, parts = [];
  const C = [[0, 0.05, 0, 0.82], [0.55, -0.12, 0.2, 0.55], [-0.5, -0.05, 0.3, 0.55], [0.1, -0.1, -0.55, 0.55], [0.05, 0.55, 0.05, 0.55]];
  C.forEach(([cx, cy, cz, r], k) => { const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position, nrm = g.attributes.normal, col = new Float32Array(p.count * 3), tint = 0.92 + 0.16 * hs(k, 1, 2);
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const L = Math.hypot(x, y, z) || 1, d = 1 + 0.2 * (hs(Math.round(x * 40) + k, Math.round(y * 40), Math.round(z * 40)) - 0.5); x *= d; y *= d; z *= d; p.setXYZ(i, x + cx, y + cy, z + cz);
      nrm.setXYZ(i, x / (L * d), y / (L * d), z / (L * d)); // (soft: each clump is lit as the ball it is, not facet by facet)
      const up = (y / L) * 0.5 + 0.5, wy = (y + cy + 0.9) / 1.9, light = (0.66 + 0.4 * up) * (0.8 + 0.22 * Math.min(1, Math.max(0, wy))) * tint; col[i * 3] = light * 0.96; col[i * 3 + 1] = light; col[i * 3 + 2] = light * 0.9; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g); });
  return mergeGeometries(parts);
}
/** The trunk: seven-sided (it was five), darker at the foot. */
function treeTrunk() {
  const parts = [new THREE.CylinderGeometry(0.15, 0.24, 1, 7, 1, true).translate(0, 0.5, 0)];
  const g = mergeGeometries(parts), p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = 0.6 + 0.4 * Math.min(1, p.getY(i) / 0.8); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
/** Street trees: in pits along the kerbs, about half the block sides. Deterministic so every player has the same ones. */
function streetTrees(city, doors) {
  const rng = new Rng(4242), out = [], P = CITY.PITCH, lamps = city.lamps;
  for (let i = 0; i < CITY.BLOCKS; i++) for (let j = 0; j < CITY.BLOCKS; j++) {
    const cx = (i - 4) * P, cz = (j - 4) * P;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!rng.chance(0.46)) continue;
      for (const t of [-15, 0, 15]) {
        const a = t + rng.range(-1.2, 1.2), x = nx ? cx + nx * 23.6 : cx + a, z = nz ? cz + nz * 23.6 : cz + a;
        if (Math.max(Math.abs(x), Math.abs(z)) > CITY.EXTENT - 14 || lamps.some((l) => Math.abs(l.x - x) < 3.5 && Math.abs(l.z - z) < 3.5) || doors.some((e) => Math.abs(e.x - x) < 3.4 && Math.abs(e.z - z) < 3.4)) continue;
        const s = rng.range(0.85, 1.2); out.push({ x, z, s, r: 2.1 * s, top: 6.2 * s, rot: rng.next() * 6.28, c: rng.int(0, 3) });
      }
    }
  }
  return out;
}

/** A cylinder from a to b (for the wheel's legs and spokes). */
function beam(a, b, r, seg = 6) { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); g.deleteAttribute('uv'); return g; }

export function buildCityMeshes(city, renderer = null) {
  const g = new THREE.Group(); g.name = 'city';
  const bldMat = surfaceMaterial({ windows: true, bld: true });
  const plainMat = surfaceMaterial({ windows: false });
  const out = { group: g, cars: null, carData: city.cars, sky: null, colliders: [], trees: null, billboards: null, wheel: null };

  // buildings (one draw call): each box carries its facade style and a shop colour
  const unit = tinted(new THREE.BoxGeometry(1, 1, 1), 1, 1, 1);
  const bldGeo = unit.clone(), styles = new Float32Array(Math.max(1, city.boxes.length) * 2), srng = new Rng(808);
  const colourKey = new Map();
  city.boxes.forEach((b, i) => {
    let st;
    if (b.kind === 'hq') st = 3; else if (b.kind === 'container') st = 4; else if (b.kind === 'chimney') st = 5; else if (b.kind === 'bank') st = 1;
    else { // tiers of one building share its colour, so they share its style too
      const key = b.color.join(',');
      if (!colourKey.has(key)) { const r = srng.next(), d = b.district; colourKey.set(key, d === 'old' ? (r < 0.75 ? 0 : 1) : d === 'neon' ? (r < 0.7 ? 2 : 1) : (r < 0.5 ? 1 : r < 0.75 ? 0 : 2)); }
      st = colourKey.get(key);
    }
    styles[i * 2] = st; styles[i * 2 + 1] = srng.next();
  });
  bldGeo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(styles, 2));
  const blds = instanced(bldGeo, bldMat, city.boxes, (b, o, c) => {
    o.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); o.scale.set(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0); o.rotation.set(0, 0, 0); c.setRGB(b.color[0], b.color[1], b.color[2]);
  }); blds.name = 'buildings'; g.add(blds); out.blds = blds; out.bldStyles = bldGeo.attributes.aStyle; out.unitGeo = unit; out.plainMat = plainMat;
  const roofSets = []; out.roofSets = roofSets; const addRoof = (items, mesh) => { roofSets.push({ items, mesh }); g.add(mesh); };
  // roof props
  addRoof(city.roof.ac, instanced(unit, plainMat, city.roof.ac, (a, o, c) => { o.position.set(a.x, a.y, a.z); o.scale.set(a.sx, a.sy, a.sz); o.rotation.set(0, 0, 0); c.setRGB(0.7, 0.71, 0.72); }));
  const tank = tinted(new THREE.CylinderGeometry(1, 1, 1, 10), 1, 1, 1);
  addRoof(city.roof.tanks, instanced(tank, plainMat, city.roof.tanks, (t, o, c) => { o.position.set(t.x, t.y + 3.4, t.z); o.scale.set(t.r, 3.4, t.r); o.rotation.set(0, 0, 0); c.setRGB(0.55, 0.36, 0.24); }));
  const spire = tinted(new THREE.ConeGeometry(0.5, 1, 4), 1, 1, 1); spire.translate(0, 0.5, 0);
  addRoof(city.roof.spires, instanced(spire, plainMat, city.roof.spires, (s, o, c) => { o.position.set(s.x, s.y, s.z); o.scale.set(s.base, s.h, s.base); o.rotation.set(0, Math.PI / 4, 0); c.setRGB(0.55, 0.62, 0.72); }));
  const ant = tinted(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), 1, 1, 1);
  addRoof(city.roof.antennas, instanced(ant, plainMat, city.roof.antennas, (a, o, c) => { o.position.set(a.x, a.y, a.z); o.scale.set(0.35, a.h, 0.35); o.rotation.set(0, 0, 0); c.setRGB(0.75, 0.75, 0.78); }));
  const blink = surfaceMaterial({ windows: false, glow: 0.6 });
  addRoof(city.roof.antennas, instanced(unit, blink, city.roof.antennas, (a, o, c) => { o.position.set(a.x, a.y + a.h, a.z); o.scale.set(0.7, 0.7, 0.7); o.rotation.set(0, 0, 0); c.setRGB(0.9, 0.1, 0.1); }));

  // billboards: big ads on walls and roofs, tall signs (the panels in one draw call, their frames in another)
  const bb = buildBillboards(city, renderer); out.billboards = bb; g.add(bb.mesh);
  if (bb.frames) { const fm = new THREE.Mesh(bb.frames, plainMat); fm.frustumCulled = false; fm.name = 'billboardFrames'; g.add(fm); bb.frameMesh = fm; }
  out.colliders.push(...bb.colliders);

  // 0.21: the headquarters is Vanguard Tower (tower.js): pylons, halo, belts, emblems and a hologram on the shaft that was already there
  const tw = buildTower(renderer); out.tower = tw; g.add(tw.group); { const tm = new THREE.Mesh(tw.solid, plainMat); tm.frustumCulled = false; tm.name = 'towerSteel'; tw.group.add(tm); }
  out.colliders.push(...tw.colliders);

  // street trees: low-poly crowns, trunks you can climb
  const doors = entrances(city); out.doors = doors;
  const trees = streetTrees(city, doors); out.trees = trees;
  const leafMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), barkMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const leafCols = [0x4f9a3a, 0x5aa845, 0x3f8a34, 0x6bb04c].map((h) => new THREE.Color(h)), bark = new THREE.Color(0x6b4a32);
  const crown = treeCrown(), trunk = treeTrunk(); // (0.28.1: a crown of leafy clumps, lit from above and dark underneath, instead of two faceted stones)
  const crowns = instanced(crown, leafMat, trees, (t, o, c) => { o.position.set(t.x, 4.6 * t.s, t.z); o.scale.set(2.1 * t.s, 1.8 * t.s, 2.1 * t.s); o.rotation.set(0, t.rot, 0); c.copy(leafCols[t.c]); });
  const trunks = instanced(trunk, barkMat, trees, (t, o, c) => { o.position.set(t.x, 0, t.z); o.scale.set(t.s, 3.6 * t.s, t.s); o.rotation.set(0, t.rot, 0); c.copy(bark); });
  crowns.name = 'treeCrowns'; trunks.name = 'treeTrunks'; g.add(crowns, trunks); const small = [crowns, trunks]; // small things: not drawn from far outside the city
  for (const t of trees) { out.colliders.push([t.x - 0.3, 0, t.z - 0.3, t.x + 0.3, 3.4 * t.s, t.z + 0.3], [t.x - 1.5 * t.s, 3.3 * t.s, t.z - 1.5 * t.s, t.x + 1.5 * t.s, 5.9 * t.s, t.z + 1.5 * t.s]); }

  // everything on the sidewalks, in one mesh
  const fur = streetFurniture(city, trees, doors); out.furniture = fur.count; out.furniturePlaces = fur.places;
  const furG = new THREE.Group(); furG.name = 'streetFurniture'; g.add(furG); out.colliders.push(...fur.colliders);
  const furChunks = fur.chunks.map((c) => { const m = new THREE.Mesh(c.geo, plainMat); furG.add(m); return { mesh: m, cx: c.cx, cz: c.cz, k: c.k }; }); out.furChunks = furChunks; out.doorParts = fur.doors; // (each culled on its own when out of view)

  // traffic: cars drive along their lanes (right-hand traffic) and wrap around at the city's edge
  const body = tinted(new THREE.BoxGeometry(1.9, 0.75, 4.4).translate(0, 0.62, 0), 1, 1, 1);
  const cabin = tinted(new THREE.BoxGeometry(1.65, 0.62, 2.3).translate(0, 1.3, -0.1), 0.2, 0.27, 0.36);
  const wheels = tinted(new THREE.BoxGeometry(2.0, 0.5, 3.4).translate(0, 0.25, 0), 0.05, 0.05, 0.06);
  const lights = tinted(new THREE.BoxGeometry(1.5, 0.16, 4.46).translate(0, 0.78, 0), 0.95, 0.93, 0.85);
  const carGeo = mergeGeometries([body, cabin, wheels, lights]);
  const sc = (v) => Math.round((v - 36) / 72) * 72 + 36, lim = CITY.EXTENT - 8;
  const drive = city.cars.map((cr) => {
    const horiz = Math.abs(Math.sin(cr.rot)) < 0.5, lane = horiz ? cr.z - sc(cr.z) : cr.x - sc(cr.x);
    const dir = horiz ? (lane > 0 ? 1 : -1) : (lane < 0 ? 1 : -1), speed = Math.abs(lane) > 6 ? 10 : 7.5;
    return { horiz, dir, speed, x: cr.x, z: cr.z, yaw: horiz ? dir * Math.PI / 2 : (dir > 0 ? 0 : Math.PI) };
  });
  // each colour of car is two sets of instances: the player's sedan for the cars near you, the plain box for the rest (0.18). The sedan is
  // 4,000 triangles and there are 150 cars, so only the handful within CAR_NEAR metres are drawn as the model
  const CAR_NEAR = 65, byCol = new Map(); city.cars.forEach((cr, i) => { const k = cr.color.join(); if (!byCol.has(k)) byCol.set(k, []); byCol.get(k).push(i); });
  const fleet = []; for (const list of byCol.values()) { const c0 = city.cars[list[0]].color, sg = sedanGeo(c0), lo = instanced(carGeo, plainMat, list, (i, o, c) => { c.setRGB(c0[0], c0[1], c0[2]); }), hi = sg ? instanced(sg, plainMat, list, (i, o, c) => { c.setRGB(1, 1, 1); }) : null;
    for (const m of [lo, hi]) if (m) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.name = 'cars'; g.add(m); small.push(m); } fleet.push({ list, color: c0, lo, hi }); }
  const cars = { name: 'cars', fleet, count: city.cars.length };
  const carShadows = blobShadows(city.cars.length, 2.9, 5.9); carShadows.name = 'carShadows'; g.add(carShadows); cars.shadows = carShadows; // 0.22: a soft shadow under every car
  const co = new THREE.Object3D();
  const placeCars = (p = null) => { let near = 0, sn = 0; for (const f of fleet) { let a = 0, b = 0; for (const i of f.list) { const d = drive[i]; if (d.dead) continue; co.position.set(d.x, 0.035, d.z); co.rotation.set(0, d.yaw, 0); co.scale.set(1, 1, 1); co.updateMatrix(); carShadows.setMatrixAt(sn++, co.matrix); co.position.y = 0; co.updateMatrix();
      if (f.hi && p && p.y < 90 && (d.x - p.x) * (d.x - p.x) + (d.z - p.z) * (d.z - p.z) < CAR_NEAR * CAR_NEAR) { f.hi.setMatrixAt(a++, co.matrix); near++; } else f.lo.setMatrixAt(b++, co.matrix); }
    f.lo.count = b; f.lo.instanceMatrix.needsUpdate = true; if (f.hi) { f.hi.count = a; f.hi.instanceMatrix.needsUpdate = true; } } cars.near = near; carShadows.count = sn; carShadows.instanceMatrix.needsUpdate = true; };
  placeCars(); out.cars = cars;
  out.drive = drive; out.carGeo = carGeo; out.carLim = lim; out.sedanGeo = sedanGeo;
  // cars in one lane keep their order: each follows the one ahead of it
  const lanes = new Map();
  for (const d of drive) { d.v = d.speed; const k = (d.horiz ? 'h' : 'v') + Math.round((d.horiz ? d.z : d.x) * 2); if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(d); }
  for (const list of lanes.values()) { list.sort((a, b) => (a.horiz ? a.x - b.x : a.z - b.z) * a.dir); list.forEach((d, i) => { d.ahead = list.length > 1 ? list[(i + 1) % list.length] : null; }); }

  // street lamps (unlit by day) and traffic lights at the corners of every crossing
  const pole = tinted(new THREE.BoxGeometry(0.22, 7.5, 0.22).translate(0, 3.75, 0), 0.32, 0.34, 0.38);
  const poles = instanced(pole, plainMat, city.lamps, (l, o, c) => { o.position.set(l.x, 0, l.z); o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); c.setRGB(1, 1, 1); }); g.add(poles); small.push(poles);
  const heads = instanced(tinted(new THREE.BoxGeometry(0.9, 0.22, 0.45), 1, 1, 1), surfaceMaterial({ windows: false, nightGlow: 1.6 }), city.lamps, (l, o, c) => { o.position.set(l.x, 7.55, l.z); o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); c.setRGB(0.9, 0.84, 0.7); }); g.add(heads); small.push(heads);
  const tl = [], streets = []; for (let k = -9; k <= 9; k += 2) streets.push(k * 36);
  for (const x of streets) for (const z of streets) for (const s of [-1, 1]) tl.push({ x: x + s * 11.6, z: z + s * 11.6, yaw: Math.atan2(s, -s) });
  const dark = [0.16, 0.17, 0.19];
  const lampQ = (c, y) => [1, -1].map((sg) => { const q = tinted(new THREE.PlaneGeometry(0.27, 0.27).rotateY(sg > 0 ? 0 : Math.PI).translate(3.9, y, sg * 0.215), c[0], c[1], c[2]); q.deleteAttribute('uv'); return q; });
  const tlGeo = mergeGeometries([box(0.2, 5.6, 0.2, dark, 0, 2.8, 0), box(4.2, 0.16, 0.16, dark, 2.1, 5.5, 0), box(0.42, 1.2, 0.42, dark, 3.9, 4.8, 0),
    ...lampQ([0.95, 0.12, 0.1], 5.2), ...lampQ([0.5, 0.36, 0.06], 4.82), ...lampQ([0.08, 0.45, 0.16], 4.44)]);
  const tls = instanced(tlGeo, plainMat, tl, (t, o, c) => { o.position.set(t.x, 0, t.z); o.rotation.set(0, t.yaw, 0); o.scale.set(1, 1, 1); c.setRGB(1, 1, 1); }); tls.name = 'trafficLights'; g.add(tls);
  for (const t of tl) out.colliders.push([t.x - 0.15, 0, t.z - 0.15, t.x + 0.15, 5.6, t.z + 0.15]);
  for (const l of city.lamps) out.colliders.push([l.x - 0.12, 0, l.z - 0.12, l.x + 0.12, 7.5, l.z + 0.12]); // 0.27: street lamp poles are solid (they had no collision)

  // ground (with the baked shadows)
  const shadow = bakeShadows(city.boxes, trees);
  const gm = new THREE.ShaderMaterial({ vertexShader: COMMON_VERT, fragmentShader: GROUND_FRAG, uniforms: { ...shared, uShadow: { value: shadow } } });
  const ground = new THREE.Mesh(tinted(new THREE.PlaneGeometry(688, 688).rotateX(-Math.PI / 2), 1, 1, 1), gm); ground.frustumCulled = false; ground.name = 'cityGround'; g.add(ground);

  // sky dome follows the camera
  const sm = new THREE.ShaderMaterial({ vertexShader: `varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w * 0.9999; }`, fragmentShader: SKY_FRAG, uniforms: { ...shared, uClouds: { value: cloudTexture() } }, side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), sm); sky.frustumCulled = false; sky.renderOrder = -10; out.sky = sky; g.add(sky);

  /** Moves the traffic: cars keep their distance and brake for a player standing in the road (p = the player's head). Turns the big wheel. */
  out.update = (dt, t, p = null, obs = null) => {
    for (const d of drive) {
      if (d.dead) continue;
      const pos = d.horiz ? d.x : d.z; let target = d.speed, ah = d.ahead, hops = 0; while (ah && ah.dead && hops++ < 8) ah = ah.ahead;
      if (ah && !ah.dead && ah !== d) { let gap = ((d.horiz ? ah.x : ah.z) - pos) * d.dir; if (gap < 0) gap += lim * 2; if (gap < 15) target = Math.max(0, (gap - 6.5) / 8.5) * d.speed; }
      if (p && p.y < 4.5) { const lat = d.horiz ? p.z - d.z : p.x - d.x, along = ((d.horiz ? p.x : p.z) - pos) * d.dir; if (Math.abs(lat) < 2.3 && along > -3 && along < 17) { target = along < 7.5 ? 0 : Math.min(target, d.speed * (along - 7.5) / 9.5); if (along < 4.2) d.v = Math.min(d.v, Math.max(0, along - 3) * 3); } }
      if (obs) for (const q of obs) { const lat = d.horiz ? q.z - d.z : q.x - d.x, along = ((d.horiz ? q.x : q.z) - pos) * d.dir; if (Math.abs(lat) < 2.2 && along > 0 && along < 15) { target = along < 7 ? 0 : Math.min(target, d.speed * (along - 7) / 8); if (along < 4.2) d.v = Math.min(d.v, Math.max(0, along - 3) * 3); } }
      d.v += (target - d.v) * Math.min(1, dt * 3.5); if (target === 0 && d.v < 0.25) d.v = 0;
      const np = pos + d.dir * d.v * dt, w = np > lim ? np - lim * 2 : np < -lim ? np + lim * 2 : np; if (d.horiz) d.x = w; else d.z = w;
    }
    placeCars(p); if (out.wheel) out.wheel.update(t); if (out.tower) out.tower.update(t);
    // what is worth drawing from here: street furniture only near you and not from high above; nothing small from far outside the city
    const high = !!p && p.y > 70, far = !!p && Math.max(Math.abs(p.x), Math.abs(p.z)) > 720;
    for (const c of furChunks) c.mesh.visible = !p || (!high && (p.x - c.cx) * (p.x - c.cx) + (p.z - c.cz) * (p.z - c.cz) < 250 * 250);
    tls.visible = !high && !far; for (const m of small) m.visible = !far;
  };
  /** The big wheel south of the city, standing on the ground at height y. */
  out.addWheel = (y) => { out.wheel = buildWheel(y); g.add(out.wheel.group); out.colliders.push(...out.wheel.colliders); return out.wheel; };
  return out;
}

/** A Ferris wheel: white frame on two A-frames, sixteen coloured gondolas that stay level as it turns. */
function buildWheel(gy) {
  const W = WHEEL, V = (x, y, z) => new THREE.Vector3(x, y, z), group = new THREE.Group(); group.name = 'skywheel'; group.position.set(W.x, gy, W.z);
  const white = new THREE.MeshLambertMaterial({ color: 0xf2f4f8 }), steel = new THREE.MeshLambertMaterial({ color: 0xc9d2dc });
  const legs = [];
  for (const s of [-1, 1]) for (const lx of [-1, 1]) legs.push(beam(V(lx * 15, 0, s * 6), V(0, W.hub, s * 2.2), 0.55, 8));
  legs.push(beam(V(0, W.hub, -2.6), V(0, W.hub, 2.6), 1.5, 12)); // the axle
  const base = new THREE.BoxGeometry(36, 1, 15).translate(0, 0.5, 0); base.deleteAttribute('uv'); legs.push(base);
  group.add(new THREE.Mesh(mergeGeometries(legs), steel));
  const rot = new THREE.Group(); rot.position.set(0, W.hub, 0); group.add(rot);
  const parts = []; const N = 16;
  for (const z of [-1.6, 1.6]) {
    const rim = new THREE.TorusGeometry(W.r, 0.42, 6, 64).translate(0, 0, z); rim.deleteAttribute('uv'); parts.push(rim);
    const inner = new THREE.TorusGeometry(W.r * 0.4, 0.3, 5, 32).translate(0, 0, z); inner.deleteAttribute('uv'); parts.push(inner);
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; parts.push(beam(V(0, 0, z * 0.6), V(Math.cos(a) * W.r, Math.sin(a) * W.r, z), 0.16, 4)); }
  }
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; parts.push(beam(V(Math.cos(a) * W.r, Math.sin(a) * W.r, -1.6), V(Math.cos(a) * W.r, Math.sin(a) * W.r, 1.6), 0.14, 4)); }
  rot.add(new THREE.Mesh(mergeGeometries(parts), white));
  // gondolas: a cabin and a roof, coloured per instance
  const cab = mergeGeometries([new THREE.BoxGeometry(2.4, 1.9, 2.6).translate(0, -2.3, 0), new THREE.BoxGeometry(2.8, 0.3, 3.0).translate(0, -1.25, 0), new THREE.CylinderGeometry(0.08, 0.08, 1.2, 4).translate(0, -0.6, 0)].map((q) => { q.deleteAttribute('uv'); return q; }));
  const cols = [0xff4a6a, 0x22c3d6, 0xffd21e, 0x7a5cff, 0x4fd16a, 0xff8a1c].map((h) => new THREE.Color(h));
  const gond = new THREE.InstancedMesh(cab, new THREE.MeshLambertMaterial({ color: 0xffffff }), N); gond.frustumCulled = false; group.add(gond);
  for (let i = 0; i < N; i++) gond.setColorAt(i, cols[i % cols.length]); gond.instanceColor.needsUpdate = true;
  const o = new THREE.Object3D();
  const update = (t) => {
    const ang = t * 0.045; rot.rotation.z = ang;
    for (let i = 0; i < N; i++) { const a = ang + (i / N) * Math.PI * 2; o.position.set(Math.cos(a) * W.r, W.hub + Math.sin(a) * W.r, 0); o.rotation.set(0, 0, 0); o.updateMatrix(); gond.setMatrixAt(i, o.matrix); }
    gond.instanceMatrix.needsUpdate = true;
  };
  update(0);
  const colliders = [[W.x - 18, gy - 1, W.z - 7.5, W.x + 18, gy + 1, W.z + 7.5]];
  return { group, update, colliders };
}

export function installLights(scene) {
  scene.fog = new THREE.FogExp2(fogRGB.getHex(), FOG_DENSITY);
  const hemi = new THREE.HemisphereLight(0xe2ecfb, 0x8a7d6c, 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.copy(SUN).multiplyScalar(100); scene.add(sun);
  LIGHTS.hemi = hemi; LIGHTS.sun = sun; return LIGHTS;
}
