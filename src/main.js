// Entry point: boots the renderer, shows the attract-mode city flyover behind the launch page, and starts VR on demand.
import { Game } from './game/game.js';
import { initLanding, runChecks, setEnter, setProgress, hideLanding, env } from './web/landing.js';

const canvas = document.getElementById('gl');
const params = new URLSearchParams(location.search);
let game = null;

function recordError(m) {
  try {
    const list = JSON.parse(localStorage.getItem('sv/errors') || '[]'); list.push({ t: new Date().toISOString().slice(11, 19), m: String(m).slice(0, 300) });
    localStorage.setItem('sv/errors', JSON.stringify(list.slice(-20)));
  } catch (e) { /* storage blocked */ }
  if (game) game.reportError(m);
}
window.addEventListener('error', (e) => recordError(`${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}`));
window.addEventListener('unhandledrejection', (e) => recordError('promise: ' + (e.reason && e.reason.message || e.reason)));

async function boot() {
  const checks = await runChecks();
  initLanding(async () => {
    setEnter(false, 'Starting VR…');
    try { await game.enterVR(); hideLanding(true); } catch (e) { recordError(e && e.message || e); setEnter(true, 'Could not start VR: ' + (e && e.message || e)); }
  });
  if (!checks.gl2) { setEnter(false, 'This browser cannot draw the game (no WebGL 2).'); return; }
  setProgress(0.15);
  game = new Game(canvas, { test: params.has('test') });
  game.onExitVR = () => { hideLanding(false); setEnter(true, 'Welcome back. Press Enter VR to jump in again.'); };
  window.__SV = game.debugApi();
  await game.init((f) => setProgress(0.15 + f * 0.85));
  setProgress(1);
  game.startAttract();
  if (checks.vrOk) setEnter(true, env.isQuest ? 'Put on your headset if you have not already, then press Enter VR.' : 'Press Enter VR to start.');
  else setEnter(false, env.isPhone ? 'This phone cannot run VR. Send the game to your Quest with the button above.' : 'VR is not available in this browser.');
  if (params.has('test')) window.__SV.ready = true;
}
boot().catch((e) => { recordError(e && e.stack || e); setEnter(false, 'Something went wrong while loading: ' + (e && e.message || e)); });
