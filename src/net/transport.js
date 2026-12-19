// Two interchangeable ways to talk to other players. Both give: { id, send(type, data, to?), leave() } and call hooks.
//  - trystero: serverless WebRTC. Players find each other through public Nostr relays and then connect directly (no server of ours).
//  - relay:    a plain WebSocket relay (used by the automated tests: ?net=ws://127.0.0.1:PORT).
import { joinRoom } from 'trystero';

const APP_ID = 'skyline-vanguard-v1';

export async function connect(room, hooks, relayUrl = null) {
  if (relayUrl) return connectRelay(room, hooks, relayUrl);
  const r = joinRoom({ appId: APP_ID }, 'sv-' + room);
  const act = r.makeAction('sv');
  act.onMessage((m, ctx) => hooks.message(ctx.peerId, m));
  r.onPeerJoin((c) => hooks.join(c.peerId));
  r.onPeerLeave((c) => hooks.leave(c.peerId));
  r.onError && r.onError((e) => hooks.error && hooks.error(e.message || String(e)));
  // Never leave the Squad tab stuck on "Connecting...": give up with a readable message after 12 seconds.
  let self;
  try { self = await withTimeout(Promise.resolve(r.getSelf()), 12000, 'The matchmaking relays did not answer. Check your Wi-Fi and try again.'); } catch (e) { try { r.leave(); } catch (x) { /* ignore */ } throw e; }
  // act.send returns a promise; a peer that just left makes it reject, which must not become an unhandled error.
  const send = (type, data, to) => { try { const p = act.send({ t: type, d: data }, to ? { target: to } : {}); if (p && typeof p.catch === 'function') p.catch(() => { /* peer gone */ }); } catch (e) { /* peer gone */ } };
  return { id: self.peerId, kind: 'trystero', send, leave: () => { try { const p = r.leave(); if (p && typeof p.catch === 'function') p.catch(() => { /* already left */ }); } catch (e) { /* already left */ } } };
}

function withTimeout(promise, ms, message) {
  return new Promise((resolve, reject) => { const t = setTimeout(() => reject(new Error(message)), ms); promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); }); });
}

function connectRelay(room, hooks, url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url); const id = 'p' + Math.random().toString(36).slice(2, 8); const peers = new Set();
    ws.onopen = () => { ws.send(JSON.stringify({ k: 'join', room, id })); resolve({ id, kind: 'relay', send: (type, data, to) => ws.readyState === 1 && ws.send(JSON.stringify({ k: 'msg', room, id, to: to || null, m: { t: type, d: data } })), leave: () => ws.close() }); };
    ws.onerror = () => reject(new Error('relay connection failed'));
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data);
      if (m.k === 'peers') { for (const p of m.ids) if (p !== id && !peers.has(p)) { peers.add(p); hooks.join(p); } }
      else if (m.k === 'join' && m.id !== id && !peers.has(m.id)) { peers.add(m.id); hooks.join(m.id); }
      else if (m.k === 'leave') { peers.delete(m.id); hooks.leave(m.id); }
      else if (m.k === 'msg') hooks.message(m.id, m.m); };
    ws.onclose = () => { for (const p of peers) hooks.leave(p); };
  });
}
