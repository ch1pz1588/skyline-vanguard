// Player options that live outside the save file's progression data. Persisted separately so "Reset progress" keeps comfort settings.
const KEY = 'skyline-vanguard/settings/v1';
const DEFAULTS = {
  quality: 'auto',        // auto | low | med | high
  turn: 'snap',           // snap | smooth
  snapDeg: 30,
  vignette: 0.7,          // comfort vignette strength 0..1
  moveRef: 'head',        // head | hand
  flightMode: 'hands',    // hands (aim fists) | stick
  aimAssist: true,
  aimTilt: 0,             // degrees: tips every hand's aim up (+) or down (-) from where the controller points
  hands: true,            // use hand tracking when available
  volume: 0.8,
  music: 0.5,
  haptics: 1,
  seated: false,
  showFps: false,
  stickMove: false,       // accessibility: walk with the left stick in missions (movement is hand-driven by default)
  pushPower: 1,           // multiplier for hand jumps (1 = Gorilla Tag's own numbers)
  unlockAll: true,        // every hero unlocked from the start, to test them all (turn off to unlock heroes by finding their spirits)
  name: '',
};
let cur = { ...DEFAULTS };
try { const raw = JSON.parse(localStorage.getItem(KEY) || 'null'); if (raw) cur = { ...DEFAULTS, ...raw }; } catch (e) { /* storage blocked */ }
const listeners = new Set();
export const Settings = {
  defaults: DEFAULTS,
  get(k) { return cur[k]; },
  all() { return cur; },
  set(k, v) { cur[k] = v; try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) { /* ignore */ } listeners.forEach((f) => f(k, v)); },
  onChange(f) { listeners.add(f); return () => listeners.delete(f); },
};
