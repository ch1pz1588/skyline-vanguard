// The 2D launch page: capability checks, Enter VR button, settings, diagnostics. Runs on Quest Browser, desktop and iPhone.
import { Settings } from '../core/settings.js';

const $ = (id) => document.getElementById(id);
const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : { version: 'dev', time: 'dev' };

export const env = {
  isQuest: /OculusBrowser|Quest/i.test(navigator.userAgent),
  isQuest2: /Quest 2/i.test(navigator.userAgent),
  isPhone: /iPhone|iPad|Android/i.test(navigator.userAgent) && !/Quest/i.test(navigator.userAgent),
  framed: (() => { try { return window.self !== window.top; } catch (e) { return true; } })(),
};

function row(cls, title, detail) { return `<li class="${cls}"><span class="dot"></span><span><b>${title}</b>${detail ? `<small>${detail}</small>` : ''}</span></li>`; }

export async function runChecks() {
  const out = []; let vrOk = false;
  const secure = window.isSecureContext;
  out.push(row(secure ? 'ok' : 'no', secure ? 'Secure connection' : 'Not a secure page', secure ? '' : 'VR only works on https:// pages.'));
  let gl2 = false; try { gl2 = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { /* none */ }
  out.push(row(gl2 ? 'ok' : 'no', gl2 ? 'WebGL 2 graphics' : 'WebGL 2 missing', gl2 ? '' : 'This browser cannot draw the game.'));
  if (navigator.xr) {
    try { vrOk = await navigator.xr.isSessionSupported('immersive-vr'); } catch (e) { vrOk = false; }
    out.push(vrOk ? row('ok', 'Immersive VR ready', env.isQuest ? 'Meta Quest Browser detected.' : 'A headset or emulator is available.')
      : row('no', 'VR not available here', env.framed ? 'This page is inside a frame that blocks VR. Open it in its own tab in the Quest Browser.' : 'Open this page in the Meta Quest Browser on your headset.'));
  } else out.push(row('no', 'VR not available here', env.isPhone ? 'This is a phone. Use the button below to send the game to your Quest.' : 'Open this page in the Meta Quest Browser on your headset.'));
  const rtc = typeof RTCPeerConnection !== 'undefined';
  out.push(row(rtc ? 'ok' : 'maybe', rtc ? 'Multiplayer possible' : 'Multiplayer unavailable in this copy', rtc ? 'Friends join with a room code.' : 'This hosted copy blocks WebRTC. The GitHub Pages copy supports co-op.'));
  let store = false; try { localStorage.setItem('sv/t', '1'); store = localStorage.getItem('sv/t') === '1'; localStorage.removeItem('sv/t'); } catch (e) { /* blocked */ }
  out.push(row(store ? 'ok' : 'maybe', store ? 'Progress can be saved' : 'Progress will not be saved', store ? '' : 'Browser storage is blocked here, so the game forgets you when you leave.'));
  $('checks').innerHTML = out.join('');
  return { vrOk, gl2, secure, rtc, store };
}

export function initLanding(onEnter) {
  $('build').textContent = `Build ${BUILD.version} · ${BUILD.time}`;
  const q = $('quality'); q.value = Settings.get('quality'); q.onchange = () => Settings.set('quality', q.value);
  $('reset').onclick = () => { if ($('reset').dataset.armed) { try { localStorage.removeItem('skyline-vanguard/save/v1'); } catch (e) { /* ignore */ } location.reload(); } else { $('reset').dataset.armed = '1'; $('reset').textContent = 'Tap again to erase everything'; } };
  // "Send to my Quest" (Meta Web Launch) only makes sense from a normal page: inside the Claude viewer the address of this frame is not the address you opened.
  if (!env.isQuest && !env.framed) { const a = $('sendq'); a.hidden = false; a.href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.href.split('#')[0]); }
  if (env.framed) {
    const box = document.querySelector('#send-help > div');
    if (box) box.innerHTML = env.isQuest ? '<p>This copy is shown inside Claude, so it is solo only. Online co-op needs the GitHub Pages copy of the game, which opens in the Quest Browser on its own.</p>'
      : '<p>This copy is shown inside Claude. On your Quest, open the Quest Browser, go to <b>claude.ai/code/artifacts</b>, sign in and open <b>Skyline Vanguard</b>, then press Enter VR.</p><p>Online co-op needs the GitHub Pages copy of the game, which opens in the Quest Browser on its own.</p>';
  }
  $('enter').onclick = () => onEnter();
  window.addEventListener('error', () => showDiag());
  showDiag();
}
export function showDiag() {
  let last = null; try { last = JSON.parse(localStorage.getItem('sv/errors') || 'null'); } catch (e) { /* none */ }
  if (!last || !last.length) return;
  $('diag-note').textContent = `The game recorded ${last.length} problem${last.length > 1 ? 's' : ''}. Send this text to Claude if something broke:`;
  const pre = $('diag'); pre.hidden = false; pre.textContent = last.slice(-6).map((e) => `${e.t} ${e.m}`).join('\n');
}
export function setEnter(enabled, note) { $('enter').disabled = !enabled; if (note !== undefined) $('enter-note').textContent = note; }
export function setProgress(frac) { const bar = $('loadbar'); bar.hidden = frac >= 1; bar.firstElementChild.style.width = Math.round(frac * 100) + '%'; }
export function hideLanding(hidden) {
  for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = hidden ? 'none' : ''; }
}
