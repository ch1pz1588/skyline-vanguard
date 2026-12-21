// All sound is synthesised in code at start-up (no audio files to download or license). Positional via HRTF panners.
import { Settings } from './settings.js';

const SR = 24000;
const rnd = () => Math.random() * 2 - 1;
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) * d));
// Building blocks for sounds with some body to them (a sine sweep plus white noise sounds like an old arcade machine):
/** Noise through a resonant band-pass whose centre can move: the air in a whoosh, the crack of an impact. Call it once per sample with (hz, damping). */
const band = () => { let lo = 0, bp = 0; return (f, q = 0.7) => { const k = 2 * Math.sin(Math.PI * Math.min(0.16, f / SR)), hi = rnd() - lo - q * bp; bp += k * hi; lo += k * bp; return bp; }; };
/** Noise with the highs rolled off (k: 0..1, smaller = darker): rumble, thuds, wet splats. */
const dark = (k) => { let a = 0; return () => (a += (rnd() - a) * k); };
/** A tone whose pitch can move without clicking (the phase is carried from sample to sample). Call it once per sample with hz. */
const tone = () => { let ph = 0; return (f) => Math.sin((ph += (6.283 * f) / SR)); };
const fade = (t, d) => Math.min(1, (d - t) * 60); // ease the last few milliseconds out, so nothing ends on a click

/** Each entry returns [durationSeconds, sampleFn(t, i) -> -1..1]. */
/** A soft bell chord, one root per spirit so you can tell them apart by ear. */
function spiritChord(n) { const root = [392, 440, 523, 587, 659, 784, 349, 466][n]; return [1.4, (t) => (Math.sin(6.283 * root * t) * 0.3 + Math.sin(6.283 * root * 1.5 * t) * 0.18 + Math.sin(6.283 * root * 2 * t) * 0.1 + Math.sin(6.283 * root * 3.01 * t) * 0.04) * env(t, 0.02, 1.8) * (1 + 0.2 * Math.sin(6.283 * 5 * t))]; }
/** Render one recipe to samples. A sound that would go past full scale is turned down as a whole to fit (never chopped flat, which crackles). */
export function renderSound(make) {
  const [d, f] = make(), n = Math.floor(d * SR), ch = new Float32Array(n); let peak = 0;
  for (let i = 0; i < n; i++) { const v = f(i / SR, i); ch[i] = Number.isFinite(v) ? v : 0; peak = Math.max(peak, Math.abs(ch[i])); }
  if (peak > 0.95) { const k = 0.95 / peak; for (let i = 0; i < n; i++) ch[i] *= k; }
  return ch;
}
const BANK = {
  // a palm cannon firing: a sharp crack of noise that hisses out over a third of a second, a tone falling through it, a low thump under it
  repulsor: () => { let lp = 0; return [0.42, (t) => { const n = rnd(); lp += (n - lp) * 0.35; const f = 2600 * Math.exp(-t * 16) + 240;
    return (n * 0.5 * env(t, 0.001, 55) + lp * 0.75 * env(t, 0.004, 9.5) + Math.sin(6.283 * f * t) * 0.34 * env(t, 0.002, 13) + Math.sin(6.283 * (118 - 85 * t) * t) * 0.75 * env(t, 0.004, 8)) * Math.min(1, (0.42 - t) * 30); }]; },
  // ...and landing: a burst of noise and a short low boom
  blast: () => { let lp = 0; return [0.32, (t) => { const n = rnd(); lp += (n - lp) * 0.22; return (lp * 1.1 * env(t, 0.001, 13) + n * 0.3 * env(t, 0.001, 40) + Math.sin(6.283 * (150 - 150 * t) * t) * 0.6 * env(t, 0.002, 12)) * Math.min(1, (0.32 - t) * 30); }]; },
  charge: () => [0.9, (t) => Math.sin(6.283 * (200 + 900 * t * t) * t) * 0.35 * Math.min(1, t * 4)],
  cannon: () => { const o = tone(), d = dark(0.14), b = band(); return [0.7, (t) => (rnd() * 0.6 * env(t, 0.0005, 80) + d() * 2.4 * env(t, 0.004, 7) + o(40 + 110 * Math.exp(-t * 12)) * 0.9 * env(t, 0.004, 5.5) + b(500 + 1200 * Math.exp(-t * 9), 0.9) * 0.6 * env(t, 0.002, 12)) * fade(t, 0.7)]; },
  // a web line leaving the wrist: a quick rising "thwip" of air with a thin tail
  web: () => { const b = band(), o = tone(), d = dark(0.6); return [0.26, (t) => (b(700 + 3100 * Math.min(1, t / 0.06) - 1500 * Math.max(0, t - 0.06) * 5, 0.5) * 1.5 * env(t, 0.003, 17) + o(600 + 5200 * Math.min(1, t / 0.055)) * 0.2 * env(t, 0.002, 42) + d() * 0.25 * env(t, 0.02, 14)) * fade(t, 0.26)]; },
  // ...and sticking: a short wet slap
  webhit: () => { const d = dark(0.22), o = tone(); return [0.14, (t) => (d() * 2.6 * env(t, 0.001, 34) + o(250 - 900 * t) * 0.45 * env(t, 0.001, 30) + rnd() * 0.2 * env(t, 0.0004, 200)) * fade(t, 0.14)]; },
  // something fast going past: air that rises and falls in pitch (not a hiss)
  whoosh: () => { const b = band(), d = dark(0.3); return [0.45, (t) => { const u = Math.sin(Math.PI * Math.min(1, t / 0.45)); return (b(450 + 2100 * u * u, 0.45) * 1.25 + d() * 0.35) * u * u; }]; },
  glaive: () => [0.35, (t) => (rnd() * 0.25 + Math.sin(6.283 * 2400 * t) * 0.12 * Math.sin(6.283 * 38 * t)) * Math.sin(Math.PI * Math.min(1, t / 0.35))],
  grapple: () => [0.3, (t) => (Math.sin(6.283 * (300 + 2000 * t) * t) * 0.35 + rnd() * 0.25) * env(t, 0.003, 12)],
  // a blow landing: a click, a hard slap of noise that drops in pitch, and a thump you feel
  hit: () => { const b = band(), o = tone(), d = dark(0.3); return [0.24, (t) => (rnd() * 0.5 * env(t, 0.0004, 240) + b(300 + 1700 * Math.exp(-t * 16), 0.8) * 1.7 * env(t, 0.001, 24) + o(52 + 120 * Math.exp(-t * 24)) * 0.95 * env(t, 0.002, 15) + d() * 0.5 * env(t, 0.002, 30)) * fade(t, 0.24)]; },
  crack: () => [0.12, (t) => (rnd() * 0.8 + Math.sin(6.283 * 1500 * t) * 0.3) * env(t, 0.001, 45)],
  explosion: () => { const b = band(), o = tone(), d = dark(0.09); return [1.3, (t) => (rnd() * 0.7 * env(t, 0.0005, 60) + d() * 3.4 * env(t, 0.006, 3.6) + o(34 + 52 * Math.exp(-t * 6)) * 0.85 * env(t, 0.01, 3) + b(150 + 650 * Math.exp(-t * 2.2), 1) * 0.8 * env(t, 0.01, 5)) * fade(t, 1.3)]; },
  missile: () => [0.5, (t) => (rnd() * 0.45 + Math.sin(6.283 * 90 * t) * 0.3) * Math.min(1, t * 20) * env(t, 0.05, 2.5)],
  hurt: () => [0.3, (t) => (Math.sin(6.283 * (90 - 40 * t) * t) * 0.9 + rnd() * 0.4) * env(t, 0.003, 11)],
  click: () => [0.05, (t) => Math.sin(6.283 * 1400 * t) * 0.5 * env(t, 0.001, 90)],
  hover: () => [0.03, (t) => Math.sin(6.283 * 2200 * t) * 0.25 * env(t, 0.001, 140)],
  confirm: () => [0.28, (t) => (Math.sin(6.283 * 660 * t) + Math.sin(6.283 * 990 * Math.max(0, t - 0.09))) * 0.3 * env(t, 0.003, 9)],
  deny: () => [0.2, (t) => Math.sin(6.283 * 130 * t) * 0.6 * env(t, 0.002, 12)],
  pickup: () => [0.4, (t) => (Math.sin(6.283 * 880 * t) + Math.sin(6.283 * 1320 * Math.max(0, t - 0.07)) + Math.sin(6.283 * 1760 * Math.max(0, t - 0.14))) * 0.25 * env(t, 0.003, 8)],
  levelup: () => [1.2, (t) => { const f = [523, 659, 784, 1047][Math.min(3, Math.floor(t / 0.13))]; return (Math.sin(6.283 * f * t) + 0.5 * Math.sin(6.283 * f * 2 * t)) * 0.28 * env(t, 0.004, 2.6); }],
  smoke: () => [0.7, (t) => rnd() * 0.35 * Math.sin(Math.PI * Math.min(1, t / 0.7))],
  roar: () => [1.6, (t) => Math.tanh((Math.sin(6.283 * (55 + 25 * Math.sin(6.283 * 4 * t)) * t) + rnd() * 0.6) * 2.2) * 0.8 * Math.sin(Math.PI * Math.min(1, t / 1.6)) ** 0.6],
  // something heavy hitting the ground: a deep thump, a rumble, grit thrown up
  stomp: () => { const o = tone(), d = dark(0.06), b = band(); return [0.8, (t) => (o(36 + 74 * Math.exp(-t * 14)) * 1.0 * env(t, 0.003, 5) + d() * 3.6 * env(t, 0.01, 6) + b(900, 1.2) * 0.45 * env(t, 0.002, 14)) * fade(t, 0.8)]; },
  shot: () => { const b = band(), o = tone(); return [0.16, (t) => (b(500 + 1900 * Math.exp(-t * 22), 0.7) * 1.5 * env(t, 0.001, 30) + o(700 - 2600 * t) * 0.28 * env(t, 0.001, 26)) * fade(t, 0.16)]; },
  // electricity: bright noise chopped into a buzz, a tone falling through it, the odd loud crackle
  zap: () => { const o = tone(), b = band(); return [0.34, (t) => { const buzz = Math.sin(6.283 * 96 * t) > 0 ? 1 : 0.25; return (b(2600 + 900 * Math.sin(t * 70), 0.9) * 1.1 * buzz * env(t, 0.002, 9) + o(1100 - 2300 * t) * 0.2 * env(t, 0.002, 12) + (Math.random() < 0.02 ? rnd() * 1.2 : 0) * env(t, 0.001, 7)) * fade(t, 0.34); }]; },
  alarm: () => [0.6, (t) => Math.sin(6.283 * (t % 0.3 < 0.15 ? 780 : 580) * t) * 0.25],
  warn: () => [0.12, (t) => Math.sin(6.283 * 1500 * t) * 0.35 * env(t, 0.002, 30)],
  // a spirit clicking into its shrine socket, thunder for the storm event, bounce pads and swing bars
  socket: () => [0.6, (t) => (Math.sin(6.283 * 523 * t) * 0.4 + Math.sin(6.283 * 784 * t) * 0.3 * env(t, 0.06, 6) + Math.sin(6.283 * 1046 * t) * 0.25 * env(t, 0.12, 5)) * env(t, 0.004, 4.5)],
  thunder: () => [2.6, (t) => { const n = rnd(); return (n * 0.9 * env(t, 0.004, 1.2) + Math.sin(6.283 * (45 - 10 * t) * t) * 0.5 * env(t, 0.05, 1.4)) * (0.6 + 0.4 * Math.sin(t * 13) * Math.sin(t * 5.3)); }],
  boing: () => [0.5, (t) => Math.sin(6.283 * (180 + 260 * Math.min(1, t * 6) - 120 * t) * t) * 0.6 * env(t, 0.003, 5)],
  // metal on metal or stone: ringing partials that are not in tune with each other, the high ones dying first
  clank: () => [0.4, (t) => { let v = rnd() * 0.5 * env(t, 0.0004, 160); for (const [f, a] of [[523, 0.3], [1187, 0.26], [1873, 0.2], [2791, 0.14], [3550, 0.1]]) v += Math.sin(6.283 * f * t) * a * Math.exp(-t * (7 + f / 220)); return v * fade(t, 0.4); }],
  // Gorilla-style hand taps: a short knock when a hand lands (one per hand so both can sound at once)
  tap: () => [0.12, (t) => (Math.sin(6.283 * (205 - 420 * t) * t) * 0.7 + Math.sin(6.283 * 540 * t) * 0.22 * env(t, 0.0005, 70) + rnd() * 0.42 * env(t, 0.0003, 170)) * env(t, 0.0008, 40)],
  tapb: () => [0.12, (t) => (Math.sin(6.283 * (225 - 420 * t) * t) * 0.7 + Math.sin(6.283 * 590 * t) * 0.22 * env(t, 0.0005, 70) + rnd() * 0.42 * env(t, 0.0003, 170)) * env(t, 0.0008, 40)],
  land: () => { const o = tone(), d = dark(0.15); return [0.35, (t) => (o(44 + 62 * Math.exp(-t * 20)) * 0.9 * env(t, 0.003, 10) + d() * 1.5 * env(t, 0.002, 22)) * fade(t, 0.35)]; },
  // spirits and transformations: a shimmering chord per spirit (note = its place in a pentatonic scale), a rising arpeggio when
  // you collect one, a swirling sweep and a deep boom when you transform. The monkey hoots and drums its chest.
  spirit0: () => spiritChord(0), spirit1: () => spiritChord(1), spirit2: () => spiritChord(2), spirit3: () => spiritChord(3), spirit4: () => spiritChord(4), spirit5: () => spiritChord(5), spirit6: () => spiritChord(6), spirit7: () => spiritChord(7), spirit8: () => spiritChord(1), spirit9: () => spiritChord(4), spirit10: () => spiritChord(7), spirit11: () => spiritChord(2), spirit12: () => spiritChord(0), spirit13: () => spiritChord(5), spirit14: () => spiritChord(3), spiritm: () => spiritChord(6),
  collect: () => [1.6, (t) => { const f = [523, 659, 784, 988, 1175, 1568][Math.min(5, Math.floor(t / 0.09))]; return (Math.sin(6.283 * f * t) * 0.35 + Math.sin(6.283 * f * 2.01 * t) * 0.12 + Math.sin(6.283 * f * 3 * t) * 0.05) * env(t, 0.004, 1.6); }],
  transform: () => [1.5, (t) => { const sweep = Math.sin(6.283 * (180 + 700 * t * t) * t) * 0.3 * Math.min(1, t * 3) * (t < 0.85 ? 1 : env(t - 0.85, 0.001, 8)); const boom = t > 0.85 ? (Math.sin(6.283 * (70 - 30 * (t - 0.85)) * (t - 0.85)) * 0.9 + rnd() * 0.25 * env(t - 0.85, 0.001, 20)) * env(t - 0.85, 0.003, 4) : 0; return sweep + boom + rnd() * 0.12 * Math.sin(Math.PI * Math.min(1, t / 0.9)); }],
  hoot: () => [0.7, (t) => { const k = t < 0.28 ? 0 : 1; const tt = k ? t - 0.32 : t; if (tt < 0) return 0; const f = (k ? 520 : 430) + 140 * Math.sin(Math.PI * Math.min(1, tt / 0.24)); return (Math.sin(6.283 * f * tt) * 0.5 + Math.sin(6.283 * f * 2 * tt) * 0.12 + rnd() * 0.04) * Math.sin(Math.PI * Math.min(1, tt / 0.26)); }],
  drum: () => [0.5, (t) => (Math.sin(6.283 * (95 - 50 * t) * t) * 0.9 + rnd() * 0.2 * env(t, 0.001, 30)) * env(t, 0.002, 9)],
  ult: () => [1.0, (t) => Math.sin(6.283 * (120 + 900 * t) * t) * 0.5 * Math.min(1, t * 6) * env(t, 0.1, 1.4)],
  // demons popping, chips (the currency) bursting out and being collected, chip crystals being hit and shattering
  pop: () => [0.42, (t) => Math.sin(6.283 * (330 - 560 * t) * t) * 0.6 * env(t, 0.002, 9) + rnd() * 0.42 * env(t, 0.001, 24) + Math.sin(6.283 * 85 * t) * 0.45 * env(t, 0.004, 11)],
  chip: () => [0.2, (t) => (Math.sin(6.283 * 1760 * t) * 0.3 + Math.sin(6.283 * 2637 * Math.max(0, t - 0.035)) * 0.26 * (t > 0.035 ? 1 : 0)) * env(t, 0.001, 20)],
  chips: () => [0.6, (t) => { let v = 0; const at = [0, 0.05, 0.11, 0.17, 0.25, 0.34], f = [2093, 2637, 2349, 3136, 2794, 3520]; for (let i = 0; i < 6; i++) { const u = t - at[i]; if (u > 0) v += Math.sin(6.283 * f[i] * u) * 0.17 * env(u, 0.001, 26); } return v; }],
  crystal: () => [0.4, (t) => (Math.sin(6.283 * 1245 * t) * 0.32 + Math.sin(6.283 * 1868 * t) * 0.24 + Math.sin(6.283 * 2490 * t) * 0.14) * env(t, 0.001, 9) + rnd() * 0.3 * env(t, 0.0005, 80)],
  shatter: () => [0.9, (t) => { let v = rnd() * 0.55 * env(t, 0.001, 9); const at = [0.02, 0.07, 0.13, 0.2, 0.3], f = [1568, 2093, 1760, 2349, 2637]; for (let i = 0; i < 5; i++) { const u = t - at[i]; if (u > 0) v += Math.sin(6.283 * f[i] * u) * 0.2 * env(u, 0.001, 14); } return v; }],
  // demon voices: an imp's cackle, a gloomwing's shriek, the dark whoosh of a demon being summoned
  imp: () => [0.62, (t) => { const s = Math.floor(t / 0.095), u = t - s * 0.095; if (s > 5 || u > 0.062) return 0; const f = 640 + s * 38 - u * 1900, e = Math.sin((Math.PI * u) / 0.062); return (Math.sin(6.283 * f * u) * 0.5 + Math.sin(6.283 * f * 2.01 * u) * 0.24 + rnd() * 0.26) * e * (1 - s * 0.12) * 0.75; }],
  shriek: () => [0.5, (t) => (Math.sin(6.283 * (1900 - 1600 * t) * t + 3 * Math.sin(6.283 * 38 * t)) * 0.38 + rnd() * 0.18) * env(t, 0.01, 4.2)],
  summon: () => [0.8, (t) => rnd() * 0.32 * Math.sin((Math.PI * t) / 0.8) + Math.sin(6.283 * (52 + 90 * t) * t) * 0.42 * env(t, 0.05, 3) + Math.sin(6.283 * (104 + 180 * t) * t) * 0.12 * env(t, 0.05, 3)],
  soul: () => [1.3, (t) => (Math.sin(6.283 * (440 + 220 * t) * t) * 0.25 + Math.sin(6.283 * (660 + 330 * t) * t) * 0.18 + rnd() * 0.12 * Math.sin(Math.PI * Math.min(1, t / 1.3))) * Math.sin(Math.PI * Math.min(1, t / 1.3))],
};
const LOOPS = {
  // something heavy spinning on the end of an arm: air beating nine times a second over a low hum (it loops without a seam)
  whirl: () => { const b = band(), d = dark(0.2); return [1, (t) => { const m = (0.5 + 0.5 * Math.sin(6.283 * 9 * t)) ** 2; return (b(520 + 520 * m, 0.5) * 0.9 + d() * 0.5) * (0.15 + 0.85 * m) + Math.sin(6.283 * 72 * t) * 0.16 * m; }]; },
  wind: () => { let a = 0, b = 0; return [2, () => { const n = rnd(); a += (n - a) * 0.08; b += (a - b) * 0.08; return b * 2.4; }]; },
  thruster: () => { let a = 0; return [1, (t) => { a += (rnd() - a) * 0.18; return a * 0.7 + Math.sin(6.283 * 110 * t) * 0.25 + Math.sin(6.283 * 165 * t) * 0.15; }]; },
  hum: () => [1, (t) => (Math.sin(6.283 * 110 * t) * 0.5 + Math.sin(6.283 * 112 * t) * 0.4 + Math.sin(6.283 * 220 * t) * 0.2 + rnd() * 0.06)],
  drone: () => [1, (t) => (Math.sin(6.283 * 180 * t) * 0.3 + Math.sin(6.283 * 183 * t) * 0.3 + rnd() * 0.05)],
  city: () => { let a = 0, b = 0; return [3, (t) => { a += (rnd() - a) * 0.01; b += (a - b) * 0.02; return b * 14 + Math.sin(6.283 * 55 * t) * 0.05; }]; },
};

// Background music moods: tempo, root note (MIDI), a chord progression (semitones above the root), arpeggio strength, pad waveform.
const MOODS = {
  menu: { bpm: 68, root: 50, prog: [[0, 7, 11, 16], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 19]] },
  hq: { bpm: 78, root: 53, prog: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], arp: 0.6 },
  city: { bpm: 96, root: 55, prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], arp: 1 },
  ruins: { bpm: 72, root: 50, prog: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]] },
  forest: { bpm: 70, root: 57, prog: [[0, 4, 7, 14], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 18]], arp: 0.5, wave: 'sine' },
  ice: { bpm: 60, root: 62, prog: [[0, 7, 14], [5, 12, 16], [3, 10, 15], [7, 14, 19]], wave: 'sine' },
  volcano: { bpm: 84, root: 45, prog: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 3, 7]], arp: 0.8, wave: 'sawtooth' },
  lab: { bpm: 104, root: 52, prog: [[0, 7, 10], [3, 7, 12], [5, 10, 12], [2, 7, 10]], arp: 1.2 },
  under: { bpm: 66, root: 46, prog: [[0, 3, 7], [3, 6, 10], [-2, 2, 5], [0, 3, 8]] },
  alien: { bpm: 64, root: 54, prog: [[0, 4, 8], [2, 6, 10], [4, 8, 12], [6, 10, 14]], arp: 0.7, wave: 'sine' },
  dimension: { bpm: 58, root: 47, prog: [[0, 3, 6], [1, 4, 8], [0, 3, 6], [-1, 3, 6]], wave: 'sine' },
  boss: { bpm: 128, root: 45, prog: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5]], arp: 2, wave: 'sawtooth' },
};

class AudioSystem {
  constructor() { this.ctx = null; this.buffers = {}; this.loops = {}; this.panners = []; this.pi = 0; this.ok = false; this.last = {}; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ctx = new AC({ latencyHint: 'interactive' });
      const ctx = this.ctx; this.master = ctx.createGain(); this.master.gain.value = Settings.get('volume');
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; this.master.connect(comp); comp.connect(ctx.destination); this.comp = comp;
      for (const k in BANK) { const ch = renderSound(BANK[k]), buf = ctx.createBuffer(1, ch.length, SR); buf.getChannelData(0).set(ch); this.buffers[k] = buf; }
      for (const k in LOOPS) { const ch = renderSound(LOOPS[k]), buf = ctx.createBuffer(1, ch.length, SR); buf.getChannelData(0).set(ch); this.buffers[k] = buf; }
      for (let i = 0; i < 14; i++) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 1.15; p.maxDistance = 400; p.connect(this.master); this.panners.push(p); }
      this.ok = true; Settings.onChange((k, v) => { if (k === 'volume' && this.master) this.master.gain.value = v; if (k === 'music' && this.mg) this.mg.gain.setTargetAtTime(v * 0.3, ctx.currentTime, 0.2); });
    } catch (e) { this.ok = false; }
  }
  /** Keep the 3D listener on the player's head. */
  listen(pos, fwd, up) {
    if (!this.ok) return; const l = this.ctx.listener;
    if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z; l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z; }
    else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  }
  play(name, pos = null, vol = 1, rate = 1) {
    if (!this.ok || !this.buffers[name]) return;
    const now = this.ctx.currentTime; if (this.last[name] && now - this.last[name] < 0.025) return; this.last[name] = now;
    const src = this.ctx.createBufferSource(); src.buffer = this.buffers[name]; src.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const g = this.ctx.createGain(); g.gain.value = vol; src.connect(g);
    if (pos) { const p = this.panners[this.pi++ % this.panners.length]; p.positionX ? (p.positionX.value = pos.x, p.positionY.value = pos.y, p.positionZ.value = pos.z) : p.setPosition(pos.x, pos.y, pos.z); g.connect(p); } else g.connect(this.master);
    src.start(); src.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } };
  }
  /** Looping sounds with live volume/pitch (wind, thrusters, beam hum). */
  loop(name, vol, rate = 1, pos = null) {
    if (!this.ok) return; let l = this.loops[name];
    if (!l) { if (!this.buffers[name]) return; const src = this.ctx.createBufferSource(); src.buffer = this.buffers[name]; src.loop = true; const g = this.ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(this.master); src.start(); l = this.loops[name] = { src, g }; }
    l.g.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.08); l.src.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.1);
  }
  /** Generated background music: soft chord pads, a bass note and (for some moods) an arpeggio, one bar at a time. mood = a key of MOODS
   *  (each region has one) or null for silence. Its volume is the Music volume setting, separate from sound effects. */
  music(mood) {
    if (!this.ok) return; const ctx = this.ctx;
    if (!this.mg) { this.mg = ctx.createGain(); this.mg.gain.value = Settings.get('music') * 0.3; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; this.mg.connect(lp); lp.connect(this.comp); this.nextBar = ctx.currentTime + 0.3; this.bar = 0; }
    const M = MOODS[mood]; if (!M) return; if (mood !== this.mood) { this.mood = mood; this.bar = 0; }
    if (ctx.currentTime + 0.25 < this.nextBar) return;
    const t0 = Math.max(this.nextBar, ctx.currentTime + 0.05), bar = 240 / M.bpm, ch = M.prog[this.bar % M.prog.length]; this.bar++; this.nextBar = t0 + bar;
    const hz = (n) => 440 * Math.pow(2, (M.root + n - 69) / 12);
    const note = (f, start, dur, vol, type = 'sine', att = 0.4) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(vol, start + att); g.gain.setTargetAtTime(0, start + dur - att * 0.5, att * 0.6);
      o.connect(g); g.connect(this.mg); o.start(start); o.stop(start + dur + att * 3); o.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } };
    };
    for (const n of ch) { note(hz(n + 12), t0, bar, 0.05, M.wave || 'triangle', bar * 0.25); note(hz(n + 12) * 1.004, t0, bar, 0.03, 'sine', bar * 0.3); }
    note(hz(ch[0]), t0, bar * 0.95, 0.11, 'sine', 0.05);
    if (M.arp) for (let k = 0; k < 8; k++) note(hz(ch[k % ch.length] + 24 + (k >= 4 ? 12 : 0) * (M.arp > 1 ? 1 : 0)), t0 + k * bar / 8, bar / 8 * 0.9, 0.035 * M.arp, 'square', 0.01);
  }
  silenceLoops() { for (const k in this.loops) this.loops[k].g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
}
export const Sfx = new AudioSystem();
/** For the unit tests: the raw sound recipes. */
export const _BANK = BANK, _LOOPS = LOOPS, _SR = SR;
