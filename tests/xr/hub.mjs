// HQ console, map, activity giver and HUD: scripted controller-ray clicks on the HQ console (every tab), a waypoint set from the Map tab,
// then an activity accepted from its giver out in the open world (no level select: the world is the game), and the HUD checked.
import { open, checker } from './vr.mjs';
const C = checker(), check = C.check;
const { ev, step, st, inj, click, shot, pageErrors, t } = await open();
await ev(() => window.__SV.hub('monkey')); await inj(); await step(5);
const s0 = await ev(() => { const g = window.__SV.game; return { mode: g.mode, hq: g.atHQ(), tab: g.hub.tab, con: g.hub.con.mesh.visible }; });
check('the game is one open world: you start on the HQ roof inside it', s0.mode === 'world' && s0.hq && s0.con, JSON.stringify(s0));
check('the console opens on the Map (no mission select)', s0.tab === 'Map', s0.tab);
await shot('hub-map');
for (const tab of ['Collection', 'Skills', 'Locker', 'Daily', 'Squad', 'Settings', 'Map']) { await click('hub.con', 'tab' + tab); await shot('hub-' + tab.toLowerCase()); const now = await ev(() => window.__SV.game.hub.tab); check('console tab ' + tab + ' opens by controller click', now === tab, 'now ' + now); }
const missionButtons = await ev(() => window.__SV.game.hub.con.buttons.filter((b) => /^go/.test(b.id)).length); check('there are no mission deploy buttons any more', missionButtons === 0, String(missionButtons));
await click('hub.con', 'cmwppatrol');
const wp = await ev(() => { const g = window.__SV.game; return g.waypoint && { id: g.waypoint.id, x: Math.round(g.waypoint.x), z: Math.round(g.waypoint.z) }; });
check('the Map tab sets a waypoint to an activity out in the city', wp && wp.id === 'patrol', JSON.stringify(wp));
await step(4); const hint = await ev(() => { const g = window.__SV.game; return { hud: g.hud.group.visible, line: g.hud.exploreLine || null }; });
check('the HUD is up while exploring', hint.hud, JSON.stringify(hint));
// health and powers: a head-up display in the lower part of your view that turns with your head (not on the wrist)
const hudAt = async () => ev(() => { const g = window.__SV.game, m = g.hud.vitals.mesh, h = g.rig.head, d = m.position.clone().sub(h); const ang = d.angleTo(g.rig.headDir) * 180 / Math.PI;
  const n = new m.position.constructor(0, 0, 1).applyQuaternion(m.quaternion), facing = -n.dot(d.clone().normalize()); const below = d.clone().normalize().dot(g.rig.headUp) < -0.2;
  const V = g.hud.vitals, px = V.ctx.getImageData(0, 0, V.cw, V.ch).data; let drawn = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 10) drawn++; // something is actually painted on it
  return { ang: +ang.toFixed(1), dist: +d.length().toFixed(2), facing: +facing.toFixed(2), below, vis: m.visible && g.hud.group.visible, drawn: drawn > V.cw * V.ch * 0.3 }; });
const hud1 = await hudAt(); await ev(() => { const g = window.__SV.game; g.input.inject = { ...g.input.inject, head: { p: [0, 1.6, 0], q: [0, Math.sin(0.6), 0, Math.cos(0.6)] } }; }); await step(40); const hud2 = await hudAt();
await ev(() => { const g = window.__SV.game; g.input.inject = { ...g.input.inject, head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] } }; }); await step(20);
check('health and powers are on a head-up display low in your view, facing you, and it follows when you turn your head', [hud1, hud2].every((q) => q.vis && q.drawn && q.ang > 15 && q.ang < 35 && q.facing > 0.95 && q.below && q.dist > 0.9 && q.dist < 1.4), JSON.stringify({ hud1, hud2 }));
// sending a panel's picture to the graphics card is slow on a headset: it only happens when something on the panel changes
const rd = await ev(() => { const S = window.__SV, g = S.game; S.step(40); const a = g.hud.redraws; S.step(144); const b = g.hud.redraws; g.player.hp -= 7; S.step(14); const c = g.hud.redraws; g.player.hp = g.player.maxHp; S.step(14); return { still: b - a, afterHit: c - b }; });
check('the head-up display is only redrawn when something on it changes (not once in 2 s standing still; redrawn when health changes)', rd.still === 0 && rd.afterHit >= 1, JSON.stringify(rd));
// walk up to the giver (teleport next to it) and accept from its panel
await ev(() => { const g = window.__SV.game, gv = g.activities.givers.find((v) => v.m.id === 'patrol'); g.player.teleport(gv.x, gv.y + 0.05, gv.z + 2.2, 0); }); await inj(); await step(12);
const near = await ev(() => { const g = window.__SV.game; return { near: g.activities.near && g.activities.near.m.id, panel: g.activities.panel.mesh.visible, wp: !!g.waypoint }; });
check('next to the giver its offer appears (and the waypoint clears)', near.near === 'patrol' && near.panel && !near.wp, JSON.stringify(near));
await shot('giver-panel');
const ok = await click('activities.panel', 'actgo'); await step(6);
const s = await ev(() => { const g = window.__SV.game, gv = g.activities.givers.find((v) => v.m.id === 'patrol'), h = g.rig.head; return { mode: g.mode, mission: g.missions.active && g.missions.active.id, state: g.missions.state, hud: g.hud.group.visible, fromGiver: Math.round(Math.hypot(h.x - gv.x, h.z - gv.z)) }; });
check('ACCEPT starts City Patrol right there in the world (no teleport, no level load)', ok && s.mode === 'world' && s.mission === 'patrol' && s.hud && s.fromGiver < 6, JSON.stringify(s));
await step(200); const en = await ev(() => window.__SV.game.enemies.count); check('the patrol\'s enemies arrive', en > 0, String(en));
await shot('mission-hud');
await click('activities.panel', 'actstop'); await step(3);
const st2 = await ev(() => { const g = window.__SV.game; return { active: !!g.missions.active, mode: g.mode }; }); check('ABANDON ends the activity and you stay in the world', !st2.active && st2.mode === 'world', JSON.stringify(st2));
const bad = pageErrors(); check('no page errors', bad.length === 0, JSON.stringify(bad.slice(0, 6)));
console.log(C.fails ? `\n${C.fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(C.fails ? 1 : 0);
