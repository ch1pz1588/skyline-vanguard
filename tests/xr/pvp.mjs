// Battle Hub: two real game pages in a squad (local relay). Travel, start a battle, hits between players (through the stand-ins),
// knockouts and the score, ring-outs off the island, the end of the battle and its rewards. Plus the solo arena trial.
import { launch, sleep } from './harness.mjs';
import { startRelay } from '../net/relay.mjs';
const relay = await startRelay(); const q = `?test=1&net=ws://127.0.0.1:${relay.port}`;
const A = await launch({ iwer: false, width: 480, height: 270, query: q }), B = await launch({ iwer: false, width: 480, height: 270, query: q });
for (const t of [A, B]) { await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 90000 }); await t.page.evaluate(() => { for (const sel of ['main', '.veil']) { const el = document.querySelector(sel); if (el) el.style.display = 'none'; } }); }
const ev = (t, f, a) => t.page.evaluate(f, a);
const pump = async (n, per = 6) => { for (let i = 0; i < n; i++) { await Promise.all([A, B].map((t) => ev(t, (k) => window.__SV.step(k), per))); await sleep(25); } };
let fails = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails++; };
const hold = (t) => ev(t, () => { const g = window.__SV.game; g.input.inject = { head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, left: { p: [-0.3, 1.3, -0.3], q: [0, 0, 0, 1] }, right: { p: [0.3, 1.3, -0.3], q: [0, 0, 0, 1] } }; });
await Promise.all([A, B].map(hold)); await Promise.all([A, B].map((t) => ev(t, () => window.__SV.hub('threadrunner'))));
await ev(A, () => { window.__SV.game.settings.set('name', 'Alpha'); }); await ev(B, () => { window.__SV.game.settings.set('name', 'Bravo'); });
const [ja, jb] = await Promise.all([ev(A, () => window.__SV.join('ARENA')), ev(B, () => window.__SV.join('ARENA'))]);
check('both connected', ja && jb && ja.status === 'connected' && jb.status === 'connected');
await pump(20);

// solo-style travel from the console's map page
await ev(A, () => window.__SV.game.arena.travel()); await pump(4);
const ta = await ev(A, () => { const g = window.__SV.game, a = g.arena; return { inside: a.inside(g.rig.head), y: +g.rig.head.y.toFixed(1), here: a.here }; });
check('the Battle Hub button flies you to the arena island', ta.inside && ta.here && ta.y > 299, JSON.stringify(ta));

// start a battle from A: both are pulled in, scores at zero, stand-ins appear
const sa = await ev(A, () => { const g = window.__SV.game; g.arena.startBattle(); return !!g.arena.match; }); await pump(12);
const st = await Promise.all([A, B].map((t) => ev(t, () => { const g = window.__SV.game, M = g.arena.match; return { live: !!(M && M.live), inside: g.arena.inside(g.rig.head), players: M ? M.players.size : 0, rivals: g.enemies.list.filter((e) => e.rival).length, banner: g.arena.banner() && g.arena.banner().title }; })));
check('a battle starts for both players and pulls both onto the island', sa && st.every((s) => s.live && s.inside && s.players === 2), JSON.stringify(st));
check('each player gets a stand-in for the other (hits land on it)', st.every((s) => s.rivals === 1), JSON.stringify(st.map((s) => s.rivals)));
await pump(30); // (everyone is protected for a moment after the battle starts)
check('the HUD shows the battle clock and scores', st.every((s) => /BATTLE/.test(s.banner || '')), JSON.stringify(st.map((s) => s.banner)));

// A hits B's stand-in: B takes the damage on B's machine
const hb0 = await ev(B, () => window.__SV.game.player.hp);
const dealt = await ev(A, () => { const g = window.__SV.game, r = g.enemies.list.find((e) => e.rival); return r ? r.hurt(30, null, 1, {}) : -1; }); await pump(6);
const hb1 = await ev(B, () => window.__SV.game.player.hp);
check('a hit on the stand-in damages the other player (scaled for player fights)', dealt > 0 && hb1 < hb0 && Math.abs((hb0 - hb1) - dealt) < 6, JSON.stringify({ dealt, hb0, hb1 }));
// a real power: A's lock-on picks B's stand-in (not a crystal or nothing)
const pick = await ev(A, () => { const g = window.__SV.game, r = g.enemies.list.find((e) => e.rival); const o = g.rig.head.clone(), d = r.pos.clone().sub(o).normalize(); const e = g.hero.pickEnemy(o, d, 80, 20, false); return e ? e.kind : null; });
check('lock-on and aim assist target the other player in a battle', pick === 'rival', JSON.stringify(pick));
// knock B out with damage: A scores
await ev(A, () => { const g = window.__SV.game, r = g.enemies.list.find((e) => e.rival); for (let i = 0; i < 12; i++) r.hurt(60, null, 1, {}); }); await pump(10);
const ko = await Promise.all([A, B].map((t) => ev(t, () => { const g = window.__SV.game, M = g.arena.match, me = g.arena.myId(); return { mine: M.score.get(me), other: [...M.score.entries()].find(([k]) => k !== me)[1], dead: g.player.dead, koT: +g.arena.koT.toFixed(1), stats: g.__statsKo }; })));
check('a knockout counts for the attacker on both screens', ko[0].mine === 1 && ko[1].other === 1 && ko[1].mine === 0, JSON.stringify(ko));
await pump(60);
const back = await ev(B, () => { const g = window.__SV.game; return { dead: g.player.dead, hp: g.player.hp, inside: g.arena.inside(g.rig.head) }; });
check('the knocked-out player gets back up on the island', !back.dead && back.hp > 50 && back.inside, JSON.stringify(back));
// ring-out: A hits B, then B falls off the island: the knockout goes to A
await ev(A, () => { const g = window.__SV.game, r = g.enemies.list.find((e) => e.rival); r.hurt(10, null, 1, {}); }); await pump(4);
await ev(B, () => { const g = window.__SV.game, A0 = g.arena; g.player.teleport(45, 255, 520, 0); }); await pump(6);
const ro = await ev(A, () => { const g = window.__SV.game, M = g.arena.match; return M.score.get(g.arena.myId()); });
check('knocking someone off the island counts as a knockout', ro === 2, JSON.stringify(ro));
// the battle ends: rewards, record, stand-ins removed
const c0 = await Promise.all([A, B].map((t) => ev(t, () => window.__SV.save().credits)));
await ev(B, () => { const g = window.__SV.game; g.arena.match.end = g.time - 1; }); await pump(8);
const end = await Promise.all([A, B].map((t) => ev(t, () => { const g = window.__SV.game; return { live: g.arena.live(), rivals: g.enemies.list.filter((e) => e.rival).length, credits: window.__SV.save().credits, stats: window.__SV.stats(), result: g.arena.result && g.arena.result.text }; })));
check('when time runs out the battle ends for both, with chips for everyone (more for the winner)', end.every((e) => !e.live && e.rivals === 0) && end[0].credits - c0[0] === 400 && end[1].credits - c0[1] === 120, JSON.stringify(end.map((e) => [e.live, e.rivals, e.credits, e.result])));
check('your battle record is kept', end[0].stats.pvpWins === 1 && end[0].stats.pvpKos === 2 && end[1].stats.pvpMatches === 1 && end[1].stats.pvpDowns >= 2, JSON.stringify([end[0].stats.pvpWins, end[0].stats.pvpKos, end[1].stats.pvpMatches, end[1].stats.pvpDowns]));
// outside a battle, players cannot hurt each other
const hb2 = await ev(B, () => window.__SV.game.player.hp); await ev(A, () => { const g = window.__SV.game; g.arena.sendHit && g.arena.sendHit([...g.net.peers.keys()][0], 40, null); }); await pump(6);
const hb3 = await ev(B, () => window.__SV.game.player.hp);
check('no damage between players outside a battle', hb3 === hb2, JSON.stringify([hb2, hb3]));

// solo arena trial (A leaves the squad first)
await ev(B, () => window.__SV.leave()); await ev(A, () => window.__SV.leave()); await sleep(200);
await ev(A, () => { const g = window.__SV.game; g.arena.travel(); g.arena.startTrial(); });
for (let w = 0; w < 3; w++) { await ev(A, () => window.__SV.step(260)); await ev(A, () => { const g = window.__SV.game; for (const e of g.enemies.list) if (e.alive && !e.passive && !e.rival) e.hurt(99999, null, 1, {}); window.__SV.step(30); }); }
await ev(A, () => window.__SV.step(300));
const tr = await ev(A, () => { const g = window.__SV.game; return { trial: !!g.arena.trial, trials: window.__SV.stats().trials || 0, best: window.__SV.stats().trialBest || 0 }; });
check('the solo arena trial runs three waves of demons and pays out', !tr.trial && tr.trials === 1 && tr.best > 0, JSON.stringify(tr));

const errs = [...A.errors, ...B.errors].filter((e) => !/ERR_TUNNEL|fonts\.g|GPU stall/.test(e));
check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 4)));
await A.close(); await B.close(); relay.close && relay.close();
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
