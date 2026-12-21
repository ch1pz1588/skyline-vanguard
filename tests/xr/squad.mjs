// Two real game pages talk through a local relay: squad join, mission launch, mirrored enemies, hit forwarding, kill rewards, avatars, mission end.
import { launch, sleep } from './harness.mjs';
import { startRelay } from '../net/relay.mjs';
const OUT = '/tmp/claude-0/s/024235900649/scratchpad/';
const relay = await startRelay(); const q = `?test=1&net=ws://127.0.0.1:${relay.port}`;
const A = await launch({ iwer: false, width: 480, height: 270, query: q }), B = await launch({ iwer: false, width: 480, height: 270, query: q });
for (const t of [A, B]) { await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 }); await t.page.evaluate(() => { for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = 'none'; } }); }
const ev = (t, f, a) => t.page.evaluate(f, a);
const pump = async (n, per = 6) => { for (let i = 0; i < n; i++) { await Promise.all([A, B].map((t) => ev(t, (k) => window.__SV.step(k), per))); await sleep(25); } };
let fails = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails++; };
const hold = (t) => ev(t, () => { const g = window.__SV.game; g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.3, 1.3, -0.3], q: [0, 0, 0, 1] }, right: { p: [0.3, 1.3, -0.3], q: [0, 0, 0, 1] } }; });
await Promise.all([A, B].map(hold)); await Promise.all([A, B].map((t) => ev(t, () => window.__SV.hub('monkey'))));
await ev(A, () => { window.__SV.game.settings.set('name', 'Alpha'); }); await ev(B, () => { window.__SV.game.settings.set('name', 'Bravo'); });
const [ja, jb] = await Promise.all([ev(A, () => window.__SV.join('ROOM')), ev(B, () => window.__SV.join('ROOM'))]);
check('both connected', ja && jb && ja.status === 'connected' && jb.status === 'connected', JSON.stringify([ja, jb]));
await pump(20);
const na = await ev(A, () => window.__SV.net()), nb = await ev(B, () => window.__SV.net());
check('each sees one peer with a name and pose', na.peers.length === 1 && nb.peers.length === 1 && na.peers[0].name === 'Bravo' && nb.peers[0].name === 'Alpha' && na.peers[0].pose && nb.peers[0].pose, JSON.stringify([na.peers, nb.peers]));
const lead = na.id < nb.id ? A : B, other = lead === A ? B : A; console.log('leader =', lead === A ? 'A(Alpha)' : 'B(Bravo)');
check('only the leader may deploy', await ev(lead, () => window.__SV.game.net.isLeader) && !(await ev(other, () => window.__SV.game.net.isLeader)));
// avatars visible to each other in the hub
await t_shot(A, 'squad-hub-A');
async function t_shot(t, name) { await sleep(200); await t.page.screenshot({ path: OUT + name + '.png' }); }
// squad mates who go back to HQ arrive on different spots (activities themselves start wherever everyone is)
await Promise.all([A, B].map((t) => ev(t, () => window.__SV.game.goHub()))); await pump(6);
const pos = await Promise.all([A, B].map((t) => ev(t, () => { const r = window.__SV.game.rig.head; return [r.x, r.z]; })));
check('squad mates returning to HQ arrive apart', Math.hypot(pos[0][0] - pos[1][0], pos[0][1] - pos[1][1]) > 0.8, JSON.stringify(pos));
// ---- deploy ----
await ev(lead, () => window.__SV.game.startMission('bank')); await pump(25);
const L = await ev(lead, () => { const g = window.__SV.game; return { mode: g.mode, state: g.missions.state, auth: g.enemies.auth, n: g.enemies.count, mission: g.missions.active && g.missions.active.id }; });
const G = await ev(other, () => { const g = window.__SV.game; return { mode: g.mode, state: g.missions.state, auth: g.enemies.auth, n: g.enemies.count, mission: g.missions.active && g.missions.active.id, obj: g.missions.objective, hostId: g.net.hostId }; });
check('leader hosts the activity (in the shared world)', L.mode === 'world' && L.auth === true && L.n >= 5, JSON.stringify(L));
check('other player was pulled in as a guest', G.mode === 'world' && G.state === 'guest' && G.auth === false && G.mission === 'bank', JSON.stringify(G));
// ---- one player opens their pause menu: the shared world keeps running, only their own controls stop ----
await ev(other, () => window.__SV.game.setPaused(true));
const e0 = await ev(other, () => window.__SV.game.enemies.list.filter((e) => e.alive).map((e) => [e.pos.x, e.pos.z])); await pump(30);
const pz = await ev(other, () => { const g = window.__SV.game; return { paused: g.paused, menu: g.menuOpen, blocked: g.player.inputBlocked, pauseShown: g.pause.isOpen }; });
const e1 = await ev(other, () => window.__SV.game.enemies.list.filter((e) => e.alive).map((e) => [e.pos.x, e.pos.z]));
const movedE = e0.some((p, i) => e1[i] && Math.hypot(p[0] - e1[i][0], p[1] - e1[i][1]) > 0.05); const hostP = await ev(lead, () => window.__SV.game.paused);
check('a squad mate\'s pause menu does not freeze the shared world, and since 0.28 it does not stop them moving either (their attacks are off while it is open: update9)', !pz.paused && pz.menu && !pz.blocked && pz.pauseShown && movedE && !hostP, JSON.stringify({ pz, movedE, hostP }));
await ev(other, () => window.__SV.game.setPaused(false)); await pump(4);
check('guest mirrors the host enemies', Math.abs(G.n - L.n) <= 1 && G.n >= 5, `host ${L.n} / guest ${G.n}`);
check('guest sees the host objective', typeof G.obj === 'string' && G.obj.length > 3, G.obj);
// peers see each other's heads close to the truth
const seen = await ev(lead, () => window.__SV.net().peers[0].pos); const truth = pos[lead === A ? 1 : 0]; check('remote head position tracks the real one', Math.hypot(seen[0] - truth[0], seen[2] - truth[1]) < 0.6, JSON.stringify({ seen, truth }));
// ---- guest damages an enemy: host must lose the HP ----
const target = await ev(other, () => { const g = window.__SV.game; const e = g.enemies.list.find((q) => q.kind === 'thug'); return e ? { id: e.id } : null; });
const hp0 = await ev(lead, (id) => window.__SV.game.enemies.byId.get(id).hp, target.id);
await ev(other, (id) => { const g = window.__SV.game; g.enemies.byId.get(id).hurt(30, null, 1, {}); }, target.id); await pump(10);
const hp1 = await ev(lead, (id) => window.__SV.game.enemies.byId.get(id).hp, target.id); check('guest hit reaches the host enemy', hp0 - hp1 > 25, `hp ${hp0} -> ${hp1}`);
const hpG = await ev(other, (id) => { const e = window.__SV.game.enemies.byId.get(id); return e.hp / e.maxHp; }, target.id); check('...and the guest copy shows the lower health', hpG < 0.99, 'frac ' + hpG.toFixed(2));
// ---- guest kills it: both get rewards ---- (0.23: 5000, was 9999: the host now refuses a single hit of more than 6000 as impossible)
const k0 = await Promise.all([A, B].map((t) => ev(t, () => window.__SV.game.net && JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).stats.kills)));
await ev(other, (id) => { window.__SV.game.enemies.byId.get(id).hurt(5000, null, 1, {}); }, target.id); await pump(14);
const k1 = await Promise.all([A, B].map((t) => ev(t, () => JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).stats.kills)));
check('kill is paid to both players', k1[0] === k0[0] + 1 && k1[1] === k0[1] + 1, JSON.stringify({ before: k0, after: k1 }));
const gone = await Promise.all([lead, other].map((t) => ev(t, (id) => !window.__SV.game.enemies.byId.has(id), target.id))); check('dead enemy removed on both', gone[0] && gone[1]);
// ---- enemy fire is simulated on both machines ----
const sh = await ev(lead, () => { const g = window.__SV.game; const e = g.enemies.list.find((q) => q.kind === 'thug' || q.kind === 'drone'); const before = g.projectiles.active; g.enemies.enemyShot({ kind: 'ebolt', pos: g.rig.head.clone().add({ x: 0, y: 0, z: -30, clone() { return this; } }) && e.pos.clone(), vel: new (g.camera.position.constructor)(0, 0, 10), dmg: 5, life: 3, hex: 0xff0000 }); return { before, after: g.projectiles.active }; });
await pump(3); const remoteActive = await ev(other, () => window.__SV.game.projectiles.active); check('enemy bolt appears on the guest too', remoteActive >= 1, 'active=' + remoteActive);
await t_shot(other, 'squad-guest-view'); await t_shot(lead, 'squad-host-view');
// ---- finish: host completes, guest is paid and sent home ----
const c0 = await Promise.all([A, B].map((t) => ev(t, () => JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).stats.missions)));
await ev(lead, () => window.__SV.game.missions.complete()); await pump(10);
const gs = await ev(other, () => { const g = window.__SV.game; return { state: g.missions.state, credits: g.hero && JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).stats.missions }; });
check('guest got the mission-complete payout', gs.credits === c0[other === A ? 0 : 1] + 1, JSON.stringify({ gs, c0 }));
for (let i = 0; i < 12; i++) { await pump(4); await sleep(500); } // the 5.5 s "return to HQ" timer runs in real time
const modes = await Promise.all([A, B].map((t) => ev(t, () => { const g = window.__SV.game; return [g.mode, !!g.missions.active]; }))); check('the activity ends for both and they stay in the open world', modes.every((m) => m[0] === 'world' && !m[1]), JSON.stringify(modes));
// ---- host leaving mid-activity ends it for the guest ----
await ev(lead, () => window.__SV.game.startMission('swarm')); await pump(20);
check('second mission started', (await ev(other, () => window.__SV.game.missions.state)) === 'guest');
await ev(lead, () => window.__SV.leave()); for (let i = 0; i < 8; i++) { await ev(other, () => window.__SV.step(6)); await sleep(400); }
const gm = await ev(other, () => { const g = window.__SV.game; return { mode: g.mode, state: g.missions.state, peers: g.net ? g.net.peers.size : -1 }; }); check('the guest\'s activity ends when the host disconnects (still in the world)', gm.mode === 'world' && gm.state !== 'guest' && gm.peers === 0, JSON.stringify(gm));
const errs = [A, B].flatMap((t, i) => t.errors.map((e) => `${'AB'[i]}: ${e.split('\n')[0]}`).concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall/.test(l)).map((l) => `${'AB'[i]}: ${l}`)));
check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 6)));
console.log(fails ? `\n${fails} CHECK(S) FAILED` : '\nALL CHECKS PASSED'); await A.close(); await B.close(); relay.close(); process.exit(fails ? 1 : 0);
