// The basics every form builds on, as the player's HERO x HERO recording shows them: one finger (group) per button; the monkey has no
// powers (A, B, X do nothing); Y brings up the hero tablet in the left hand, worked by a fingertip or by pointing and pulling the
// trigger; a spirit held with the grip shows its cards, and pulling that hand's trigger transforms you.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n);
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, LP = [-0.28, 1.25, -0.4], RP = [0.28, 1.25, -0.4];
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: LP, q: [0, 0, 0, 1], ...left }, right: { p: RP, q: [0, 0, 0, 1], ...right } });
const roomOf = (w) => ev((w) => { const g = window.__SV.game; const v = new g.camera.position.constructor(w[0], w[1], w[2]); g.rig.group.updateMatrixWorld(true); g.rig.group.worldToLocal(v); return v.toArray(); }, w);
const hub = async (id) => { await ev((id) => { const S = window.__SV, g = S.game; g.settings.set('unlockAll', true); S.hub(id); g.player.invuln = 1e9; if (g.dex.open) g.dex.show(false); }, id); await inj(); await step(20); };

// ================================================================= fingers: one per button
await hub('monkey');
const curls = async (r) => { await inj(r); await step(3); return ev(() => window.__SV.game.input.hands[1].curls.map((v) => +v.toFixed(2))); };
const open = await curls({}), grip = await curls({ grip: 1 }), trig = await curls({ trigger: 1 }), thumb = await curls({ thumbTouch: true });
check('the grip closes your last three fingers and nothing else', grip[2] > 0.85 && grip[3] > 0.85 && grip[4] > 0.85 && grip[1] < 0.15 && grip[0] < 0.2, JSON.stringify({ open, grip }));
check('the trigger closes your pointing finger and nothing else', trig[1] > 0.85 && trig[2] < 0.2 && trig[4] < 0.3 && trig[0] < 0.2, JSON.stringify(trig));
check('resting your thumb on a button closes your thumb and nothing else', thumb[0] > 0.5 && thumb[1] < 0.15 && thumb[2] < 0.2 && open[0] < 0.2, JSON.stringify(thumb));

// ================================================================= the monkey: no powers
const m0 = await ev(() => { const g = window.__SV.game; return { casts: g.hero.casts, live: g.hero.live.length, en: g.player.energy, rows: g.hero.hudRows().length }; });
for (const [r, l] of [[{ a: true }, {}], [{ b: true }, {}], [{}, { a: true }]]) { await inj(r, l); await step(4); await inj(); await step(8); }
const m1 = await ev(() => { const g = window.__SV.game; g.player.addUlt(60); return { casts: g.hero.casts, live: g.hero.live.length, en: g.player.energy, ult: g.player.ult, dex: g.dex.open, proj: g.projectiles.active }; });
check('the monkey: A, B and X do nothing (no power cast, no energy used, no ultimate meter)', m0.rows === 0 && m1.casts === m0.casts && m1.live === 0 && m1.en === m0.en && m1.ult === 0 && m1.proj === 0 && !m1.dex, JSON.stringify({ m0, m1 }));

// ================================================================= Y: the hero tablet
const dex = () => ev(() => { const g = window.__SV.game, d = g.dex, V = g.rig.head.constructor, lh = g.player.handVis(0), n = new V(0, 0, 1).applyQuaternion(d.group.quaternion), to = g.rig.head.clone().sub(d.group.position);
  return { open: d.open, vis: d.group.visible, page: d.page, sel: d.sel, first: d.first, taps: d.taps, hand: +d.group.position.distanceTo(lh).toFixed(2), facing: +(n.dot(to.normalize())).toFixed(2), far: +to.length().toFixed(2), btns: d.panel.buttons.map((b) => b.id) }; });
await inj({}, { b: true }); await step(2); await inj(); await step(6); let d = await dex();
check('Y: the hero tablet appears in your left hand, its screen turned toward your face', d.open && d.vis && d.hand < 0.4 && d.facing > 0.6 && d.page === 'list' && d.btns.includes('hmonkey') && d.btns.includes('hthreadrunner'), JSON.stringify(d));
/** World position of a tablet button's middle, `off` metres in front of the glass. */
const btnAt = (id, off) => ev(([id, off]) => { const g = window.__SV.game, p = g.dex.panel, b = p.buttons.find((q) => q.id === id); if (!b) return null; g.dex.group.updateMatrixWorld(true); const V = g.rig.head.constructor; return new V((b.x + b.w / 2) / p.ppm - p.w / 2, p.h / 2 - (b.y + b.h / 2) / p.ppm, off).applyMatrix4(p.mesh.matrixWorld).toArray(); }, [id, off]);
/** Put the right index fingertip at a world point (the tip is 8.5 cm along the hand's pointing direction). */
const tipTo = async (w, n = 2) => { const r = await roomOf(w); await inj({ p: [r[0], r[1], r[2] + 0.085] }); await step(n); };
const tap = async (id) => { const out = await btnAt(id, 0.07), on = await btnAt(id, 0.004); await tipTo(out, 3); await tipTo(on, 2); await tipTo(out, 3); };
await tap('hthreadrunner'); d = await dex();
check('touching a hero\'s card with your right index finger opens that hero\'s page', d.page === 'hero' && d.sel === 'threadrunner' && d.taps === 1 && d.btns.includes('back'), JSON.stringify(d));
const backOut = await btnAt('back', 0.07); await tipTo(backOut, 3); await tipTo(await btnAt('back', 0.004), 2); await step(8); const stay = await dex();
check('a finger left resting on the glass presses once, not over and over', stay.page === 'list' && stay.taps === 2, JSON.stringify(stay));
await tipTo(backOut, 3);
// point and pull the trigger, as Aetherion: the tablet takes the click and the cannon stays quiet
await inj(); await step(4); await ev(() => { window.__SV.transform('aetherion'); }); await step(10);
const aimAt = async (id, extra = {}) => { const w = await btnAt(id, 0); const q = await ev((w) => { const g = window.__SV.game, V = g.rig.head.constructor, Q = g.rig.headQ.constructor, r = g.rig.hands[1]; const dir = new V(w[0], w[1], w[2]).sub(r.rpos).normalize(); const local = dir.applyQuaternion(g.rig.group.getWorldQuaternion(new Q()).invert()); const qq = new Q().setFromUnitVectors(new V(0, 0, -1), local); return [qq.x, qq.y, qq.z, qq.w]; }, w); await inj({ q, ...extra }); await step(2); };
await inj({ p: [0.3, 1.4, -0.05] }); await step(3); await aimAt('next', { p: [0.3, 1.4, -0.05] }); await aimAt('next', { p: [0.3, 1.4, -0.05] }); const shots0 = await ev(() => window.__SV.game.projectiles.active); await aimAt('next', { p: [0.3, 1.4, -0.05], trigger: 1 }); await step(6); d = await dex(); const shots1 = await ev(() => window.__SV.game.projectiles.active);
const slid = await (async () => { const o = await btnAt('prev', 0.003); const far = [o[0] + 0.6, o[1], o[2]]; const n0 = (await dex()).taps; await inj(); await step(2); await tipTo(far, 2); for (let k = 1; k <= 6; k++) await tipTo([far[0] - 0.1 * k, o[1], o[2]], 1); return (await dex()).taps - n0; })();
check('pointing at the tablet and pulling the trigger presses the button, and that hand fires nothing meanwhile', d.first === 4 && d.taps === 3 && shots1 === shots0, JSON.stringify({ first: d.first, taps: d.taps, shots0, shots1, btns: d.btns }));
check('a fingertip sliding onto the glass from the side presses nothing (a press comes down from in front)', slid === 0, 'taps: ' + slid);
await inj(); await step(4); await inj({}, { b: true }); await step(2); await inj(); await step(4); d = await dex();
check('Y again puts the tablet away (it works as a hero too)', !d.open && !d.vis, JSON.stringify(d));
const heroPage = await ev(() => { const g = window.__SV.game, d = g.dex; d.show(true); d.sel = 'tempestforge'; d.page = 'hero'; d.panel.invalidate(); window.__SV.step(2); const c = d.panel.ctx.getImageData(0, 0, d.panel.cw, d.panel.ch).data; let lit = 0; for (let i = 0; i < c.length; i += 4 * 97) if (c[i] + c[i + 1] + c[i + 2] > 380) lit++; d.show(false); return lit; });
check('a hero\'s page is drawn (title, stats and its list of controls)', heroPage > 150, 'bright samples: ' + heroPage);

// ================================================================= hold a spirit and pull the trigger: transform
await hub('monkey');
const reach = async (id, btn = {}) => { const o = await ev((id) => { const S = window.__SV, g = S.game, s = S.socket(id); g.player.teleportHead(s.front[0], s.top[1] + 0.25, s.front[2] + 0.2, 0); S.step(4); const q = g.spirits.orbs.find((x) => x.id === id && x.state === 'socket'); return q && q.pos.toArray(); }, id); const r = await roomOf(o); await inj({ p: r, ...btn }); await step(2); return r; };
const sp = () => ev(() => { const g = window.__SV.game, s = g.spirits; return { held: s.held[1] && s.held[1].id, card: s.card.mesh.visible, pending: g.tfPending, hero: g.hero.id, pulls: s.trigPulls, rays: s.rays || 0 }; });
let r = await reach('tempestforge'); await inj({ p: r, grip: 1, trigger: 1 }); await step(4); await inj({ p: [0.2, 1.4, -0.45], grip: 1, trigger: 1 }); await step(6); let s = await sp();
check('gripping a spirit picks it up and its cards show for as long as you hold it', s.held === 'tempestforge' && s.card, JSON.stringify(s));
check('a trigger that was already held when you grabbed it does not transform you', s.pending === null && s.hero === 'monkey' && s.pulls === 0, JSON.stringify(s));
await inj({ p: [0.2, 1.4, -0.45], grip: 1 }); await step(3); await inj({ p: [0.2, 1.4, -0.45], grip: 1, trigger: 1 }); await step(2); s = await sp();
check('holding a shrine spirit and pulling that hand\'s trigger starts the transformation', s.pending === 'tempestforge' && s.pulls === 1 && s.held === null, JSON.stringify(s));
await inj(); await step(90); s = await sp(); const orbBack = await ev(() => window.__SV.game.spirits.orbs.filter((o) => o.id === 'tempestforge').map((o) => o.state).join(','));
check('...and you become that hero, with rays shooting out round you on the way; the spirit flies back to its socket', s.hero === 'tempestforge' && s.pending === null && s.rays >= 20 && orbBack === 'socket', JSON.stringify({ s, orbBack }));
r = await reach('tempestforge'); await inj({ p: r, grip: 1 }); await step(4); await inj({ p: [0.2, 1.4, -0.45], grip: 1, trigger: 1 }); await step(3); s = await sp();
check('pulling the trigger on the spirit of the hero you already are does nothing', s.pending === null && s.hero === 'tempestforge' && s.held === 'tempestforge', JSON.stringify(s));
await inj(); await step(30);
// a spirit that is not in the shrine yet cannot be used
await ev(() => { const S = window.__SV, g = S.game; g.settings.set('unlockAll', false); S.transform('monkey'); S.step(5); S.earn('razorback'); S.step(120); });
const fo = await ev(() => { const o = window.__SV.game.spirits.orbs.find((q) => q.id === 'razorback'); return o && { pos: o.pos.toArray(), state: o.state }; }); r = await roomOf(fo.pos); await inj({ p: r }); await step(2); await inj({ p: r, grip: 1 }); await step(4); await inj({ p: r, grip: 1, trigger: 1 }); await step(3); s = await sp();
check('a spirit you have not set in the shrine yet does not transform you (the game says what to do)', s.held === 'razorback' && s.pending === null && s.hero === 'monkey', JSON.stringify({ s, fo }));
await ev(() => window.__SV.game.settings.set('unlockAll', true)); await inj(); await step(10);

const errs = t.errors.map((e) => e.split('\n')[0]).concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource/.test(l)));
check('no page errors', errs.length === 0, errs.slice(0, 4).join(' | '));
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
