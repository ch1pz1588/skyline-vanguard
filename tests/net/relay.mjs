// A tiny WebSocket relay used ONLY by the automated multiplayer tests (the real game uses serverless WebRTC through Trystero).
import { WebSocketServer } from 'ws';
export function startRelay(port = 0) {
  const wss = new WebSocketServer({ port, host: '127.0.0.1' }); const rooms = new Map();
  wss.on('connection', (ws) => {
    let room = null, me = null;
    ws.on('message', (buf) => {
      let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
      if (m.k === 'join') { room = m.room; me = m.id; const r = rooms.get(room) || new Map(); rooms.set(room, r); ws.send(JSON.stringify({ k: 'peers', ids: [...r.keys()] })); for (const w of r.values()) w.send(JSON.stringify({ k: 'join', id: me })); r.set(me, ws); }
      else if (m.k === 'msg') { const r = rooms.get(m.room); if (!r) return; const out = JSON.stringify({ k: 'msg', id: m.id, m: m.m }); if (m.to) { const w = r.get(m.to); w && w.send(out); } else for (const [id, w] of r) if (id !== m.id) w.send(out); }
    });
    ws.on('close', () => { const r = rooms.get(room); if (!r) return; r.delete(me); for (const w of r.values()) w.send(JSON.stringify({ k: 'leave', id: me })); if (!r.size) rooms.delete(room); });
  });
  return new Promise((res) => wss.on('listening', () => res({ port: wss.address().port, close: () => wss.close() })));
}
