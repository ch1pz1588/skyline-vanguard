// Spell gestures with scripted hands: grip + push fires a bolt, grip + circle raises a shield, both grips + spread opens portals,
// both grips + clap, and a hand pressed on a wall never casts. Also: levitation (both grips) and air-swimming.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n);
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: [-0.25, 1.3, -0.25], q: [0, 0, 0, 1], ...left }, right: { p: [0.25, 1.3, -0.25], q: [0, 0, 0, 1], ...right } });
const casts = () => ev(() => ({ casts: window.__SV.game.hero.casts, live: window.__SV.game.hero.live.length, ges: window.__SV.game.gestures.history.join(','), en: Math.round(window.__SV.game.player.energy), last: (window.__SV.game.hero.live[window.__SV.game.hero.live.length - 1] || {}).constructor?.name }));
const setup = async (id) => { await ev((id) => { const S = window.__SV, g = S.game; S.start(id, 'patrol'); g.missions.stop(); g.player.teleport(-259, 0, -288, 0); g.settings.set('unlockAll', true); }, id); await inj(); await step(10); };
// (No power is bound to a gesture any more: the monkey lost its Chest Pound in 0.13. Gestures are checked for recognition.)
// ---- slam: grip and chop a hand down fast is recognised
await setup('monkey'); let c0 = await casts(); await ev(() => { window.__SV.game.gestures.history.length = 0; });
await inj({ p: [0.25, 1.5, -0.35] }); await step(40); await inj({ grip: 1, p: [0.25, 1.5, -0.35] }); await step(4); for (let k = 1; k <= 6; k++) { await inj({ grip: 1, p: [0.25, 1.5 - k * 0.08, -0.35] }); await step(1); } await inj({ grip: 1, p: [0.25, 1.02, -0.35] }); await step(3);
let c1 = await casts(); check('grip + chop a hand down is recognised', c1.ges.includes('slam'), JSON.stringify(c1.ges));
await inj(); await step(10);
// ---- circle: grip and draw a loop in front of you is recognised
await setup('monkey'); await ev(() => { window.__SV.game.gestures.history.length = 0; }); await inj({ grip: 1 }); await step(2);
for (let k = 0; k <= 100; k++) { const a = k / 100 * Math.PI * 2.2; await inj({ grip: 1, p: [0.25 + Math.cos(a) * 0.14, 1.3 + Math.sin(a) * 0.14, -0.35] }); await step(1); }
c1 = await casts(); check('grip + draw a circle is recognised', c1.ges.includes('circle'), JSON.stringify(c1.ges));
await inj(); await step(10);
// ---- raise: grip one hand and sweep it up is detected (no power is bound to it since Tempest Forge took the Thunderlord kit)
await setup('monkey'); await ev(() => { window.__SV.game.gestures.history.length = 0; }); await inj({}, { p: [-0.25, 1.2, -0.35] }); await step(40); await inj({}, { grip: 1, p: [-0.25, 1.2, -0.35] }); await step(24); // (the hand starts clear of the floor and has been gripping for a third of a second: a hand that has just pushed off the ground does not count)
// (the whole sweep is stepped inside one call to the page, so the page's own frames cannot fall between its steps and slow the hand: 0.17)
await ev(() => { const S = window.__SV, g = S.game, base = g.input.inject; for (let k = 1; k <= 6; k++) { g.input.inject = { ...base, left: { ...base.left, grip: 1, p: [-0.25, 1.2 + k * 0.08, -0.35] } }; S.step(1); } g.input.inject = { ...base, left: { ...base.left, grip: 1, p: [-0.25, 1.7, -0.35] } }; S.step(3); });
c1 = await casts(); check('grip + sweep a hand up is recognised', c1.ges.includes('raise'), JSON.stringify(c1.ges));
await inj(); await step(10);
// ---- clap (Monkey): both grips, hands apart then smashed together
await setup('monkey'); c0 = await casts(); await inj({ p: [0.4, 1.3, -0.35] }, { p: [-0.4, 1.3, -0.35] }); await step(6); await inj({ grip: 1, p: [0.4, 1.3, -0.35] }, { grip: 1, p: [-0.4, 1.3, -0.35] }); await step(4);
for (let k = 1; k <= 5; k++) { await inj({ grip: 1, p: [0.4 - k * 0.075, 1.3, -0.35] }, { grip: 1, p: [-0.4 + k * 0.075, 1.3, -0.35] }); await step(1); }
c1 = await casts(); check('both grips + clap is recognised (the monkey has no powers, so nothing is cast)', c1.ges.includes('clap') && c1.casts === c0.casts && c1.live === 0, JSON.stringify(c1));
await inj(); await step(10);
// ---- spread: both grips thrown apart is detected (no power is bound to it in this roster)
await ev(() => { window.__SV.game.gestures.history.length = 0; }); await inj({ p: [0.06, 1.3, -0.3] }, { p: [-0.06, 1.3, -0.3] }); await step(40); await inj({ grip: 1, p: [0.06, 1.3, -0.3] }, { grip: 1, p: [-0.06, 1.3, -0.3] }); await step(4);
for (let k = 1; k <= 5; k++) { await inj({ grip: 1, p: [0.06 + k * 0.1, 1.3, -0.3] }, { grip: 1, p: [-0.06 - k * 0.1, 1.3, -0.3] }); await step(1); }
c1 = await casts(); check('both grips + spread is recognised', c1.ges.includes('spread'), JSON.stringify(c1.ges));
await inj(); await step(10);
// ---- a hand holding a wall never makes a gesture
await setup('monkey'); await ev(() => { const g = window.__SV.game; g.player.teleport(-265.1, 0, -288, Math.PI / 2); }); await inj(); await step(10);
c0 = await casts(); await ev(() => { window.__SV.game.gestures.history.length = 0; }); for (let k = 1; k <= 20; k++) { await inj({ p: [0.2, 1.5, -0.3 - k * 0.028] }); await step(1); } // reach the wall gently (a fast slap bounces you off it)
await inj({ grip: 1, p: [0.2, 1.5, -0.87] }); await step(2); let held = false;
for (let k = 1; k <= 5; k++) { await inj({ grip: 1, p: [0.2, 1.5 - k * 0.08, -0.87 - k * 0.02] }); await step(1); if (k === 1) held = await ev(() => window.__SV.game.player.contacts[1].touch); } // press in and chop down: a climbing stroke
await step(20); c1 = await casts(); check('a hand pressed on a wall climbs instead of making a gesture', held && c1.casts === c0.casts && !c1.ges.includes('slam'), JSON.stringify({ held, c0: c0.casts, c1: c1.casts, ges: c1.ges }));
await inj(); await step(5);
const errs = t.errors.map((e) => e.split('\n')[0]).concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall/.test(l))); check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 5)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
