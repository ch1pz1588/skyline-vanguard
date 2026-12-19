// The pause menu: opened by clicking both thumbsticks, by the wrist button, or automatically when the Quest's own menu button hides the
// game; it freezes a solo game, blocks every ability and movement while open (and until the buttons are let go), and its pages work:
// Resume, Characters & Spirits, Map & Travel, Settings (values change), Controls, Return to HQ and Main menu (then PLAY again).
import { open, checker } from './vr.mjs';
const C = checker(), check = C.check;
const { ev, step, st, inj, click, shot, pageErrors, t } = await open();
const S = () => ev(() => window.__SV.state());
await ev(() => { window.__SV.hub('monkey'); window.__SV.game.transform('threadrunner', { instant: true }); }); await inj(); await step(10);
// ---- both sticks
st.left.click = true; st.right.click = true; await inj(); await step(2); st.left.click = false; st.right.click = false; await inj(); await step(2);
let p = await ev(() => { const g = window.__SV.game; return { open: g.pause.isOpen, paused: g.paused, menu: g.menuOpen, page: g.pause.page, hud: g.hud.group.visible }; });
check('clicking both thumbsticks opens the pause menu and freezes a solo game', p.open && p.paused && p.menu && p.page === 'main', JSON.stringify(p));
await shot('pause-main');
// ---- nothing fires and nothing moves while it is open
const before = await ev(() => { const g = window.__SV.game; return { pos: g.rig.head.toArray(), shots: g.projectiles.pool.filter((q) => q.on && q.cfg.owner !== 'e').length, lines: g.hero.lines ? g.hero.lines.map((l) => l.on) : [], hero: g.hero.id, energy: g.player.energy }; });
for (let k = 0; k < 20; k++) { st.left = { p: [-0.3, 1.0 - k * 0.02, -0.3 + k * 0.03], q: [0, 0, 0, 1], trigger: 1, grip: 1, a: k % 2 === 0, sy: 1 }; st.right = { p: [0.3, 1.0 - k * 0.02, -0.3 + k * 0.03], q: [0, 0, 0, 1], grip: 1, b: true, sx: 1 }; await inj(); await step(1); }
const after = await ev(() => { const g = window.__SV.game; return { pos: g.rig.head.toArray(), shots: g.projectiles.pool.filter((q) => q.on && q.cfg.owner !== 'e').length, lines: g.hero.lines ? g.hero.lines.map((l) => l.on) : [], hero: g.hero.id, energy: g.player.energy }; });
const still = Math.hypot(after.pos[0] - before.pos[0], after.pos[2] - before.pos[2]) < 0.01;
check('while it is open, triggers, grips, buttons and sticks fire no ability and move nothing', still && after.shots === before.shots && !after.lines.some(Boolean) && after.hero === before.hero && after.energy >= before.energy - 0.01, JSON.stringify({ before, after }));
st.left = { p: [-0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; st.right = { p: [0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; await inj(); await step(2);
// ---- Resume, and the guard against buttons still held from the menu
await click('pause.panel', 'resume', { hold: true }); await step(6); // the menu closes on the press; the trigger stays squeezed
const g1 = await ev(() => { const g = window.__SV.game; return { open: g.pause.isOpen, paused: g.paused, guard: g.inputGuard, line: g.hero.lines ? g.hero.lines[1].on : false }; });
check('RESUME closes it; a trigger still held from the menu does nothing until it is let go', !g1.open && !g1.paused && g1.guard && !g1.line, JSON.stringify(g1));
st.right.trigger = 0; await inj(); await step(3); check('...and then the controls work again', (await ev(() => window.__SV.game.inputGuard)) === false);
// ---- the wrist button
st.left = { p: [-0.15, 1.25, -0.42], q: [0, 0, 0, 1] }; st.right = { p: [0.2, 1.2, -0.3], q: [0, 0, 0, 1] }; await inj(); await step(3);
for (let i = 0; i < 4; i++) {
  const d = await ev(() => { const g = window.__SV.game, b = g.pause.wrist.mesh.position, r = g.rig.hands[1], tip = r.pos.clone().addScaledVector(r.dir, 0.075), dw = b.clone().sub(tip); dw.applyAxisAngle(new dw.constructor(0, 1, 0), -g.rig.yaw); return [dw.x, dw.y, dw.z, g.pause.wrist.mesh.visible]; });
  if (!d[3]) break; st.right.p = [st.right.p[0] + d[0], st.right.p[1] + d[1], st.right.p[2] + d[2]]; await inj(); await step(2);
}
await step(40); // (keep the finger there a moment)
p = await ev(() => { const g = window.__SV.game; return { open: g.pause.isOpen, paused: g.paused }; });
check('touching the MENU button on your left wrist with your right finger opens it', p.open && p.paused, JSON.stringify(p));
st.left = { p: [-0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; st.right = { p: [0.3, 1.3, -0.2], q: [0, 0, 0, 1] }; await inj(); await step(2);
// ---- pages
await click('pause.panel', 'set'); let pg = await ev(() => window.__SV.game.pause.page); await shot('pause-settings');
const m0 = await ev(() => window.__SV.game.settings.get('music')); const sOk = await click('pause.panel', 'psmusic-'); const m1 = await ev(() => window.__SV.game.settings.get('music'));
const v0 = await ev(() => window.__SV.game.settings.get('pushPower')); await click('pause.panel', 'pspush+'); const v1 = await ev(() => window.__SV.game.settings.get('pushPower'));
const q0 = await ev(() => window.__SV.game.settings.get('quality')); await click('pause.panel', 'psgfx'); const q1 = await ev(() => window.__SV.game.settings.get('quality'));
const vg0 = await ev(() => window.__SV.game.settings.get('vignette')); await click('pause.panel', 'psvig'); const vg1 = await ev(() => window.__SV.game.settings.get('vignette'));
check('Settings: music volume, movement sensitivity, graphics and comfort change from the menu', pg === 'settings' && sOk && m1 < m0 && v1 > v0 && q1 !== q0 && vg1 !== vg0, JSON.stringify({ pg, m0, m1, v0, v1, q0, q1, vg0, vg1 }));
const sv = await ev(() => { const d = JSON.parse(localStorage.getItem('skyline-vanguard/settings/v1') || localStorage.getItem('skyline-vanguard/settings') || '{}'); return d.music; }); check('...and are saved', sv === m1, JSON.stringify({ sv, m1 }));
await click('pause.panel', 'pback'); await click('pause.panel', 'ctl'); pg = await ev(() => window.__SV.game.pause.page); await shot('pause-controls'); check('Controls page', pg === 'controls', pg);
await click('pause.panel', 'pback'); await click('pause.panel', 'map'); pg = await ev(() => window.__SV.game.pause.page); await shot('pause-map'); check('Map & Travel page', pg === 'map', pg);
await click('pause.panel', 'pback'); await click('pause.panel', 'chars'); pg = await ev(() => window.__SV.game.pause.page); await shot('pause-chars');
await click('pause.panel', 'tfaetherion'); await step(80);
const tf = await ev(() => { const g = window.__SV.game; return { page: g.pause.page, open: g.pause.isOpen, hero: g.hero.id }; });
check('Characters & Spirits: TRANSFORM turns you into that hero and closes the menu', pg === 'chars' && !tf.open && tf.hero === 'aetherion', JSON.stringify(tf));
// ---- Return to HQ
await ev(() => { const g = window.__SV.game; g.player.teleport(120, g.collision.groundHeight(120, -40, 1e4) + 0.05, -40, 0); }); await step(4); await ev(() => window.__SV.game.setPaused(true)); await step(2);
await click('pause.panel', 'hq'); await step(4); check('RETURN TO HQ takes you home', await ev(() => { const g = window.__SV.game; return g.atHQ() && !g.pause.isOpen && g.mode === 'world'; }));
// ---- the Quest's own menu button: the game is hidden behind Meta's menu, so it pauses itself and the menu is there when you come back
await ev(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { value: false, configurable: true }); }); await step(2);
check('when the Quest menu button hides the game, it pauses with its menu open', await ev(() => { const g = window.__SV.game; return g.pause.isOpen && g.paused; }));
// ---- Main menu and back
await click('pause.panel', 'mm'); pg = await ev(() => window.__SV.game.pause.page); await click('pause.panel', 'mmyes'); await step(4);
const mm = await ev(() => { const g = window.__SV.game; return { confirm: true, mode: g.mode, title: g.title.panel.mesh.visible, hud: g.hud.group.visible }; });
check('MAIN MENU (after a confirm) goes back to the title menu', pg === 'confirm' && mm.mode === 'menu' && mm.title && !mm.hud, JSON.stringify({ pg, mm }));
await shot('title-menu');
await click('title.panel', 'play'); await step(4); check('PLAY from the title menu goes back into the world', await ev(() => { const g = window.__SV.game; return g.mode === 'world' && g.atHQ(); }));
// ---- outside the world (title menu) the both-sticks click does nothing
await ev(() => window.__SV.game.goMenu()); await step(2); st.left.click = true; st.right.click = true; await inj(); await step(2); st.left.click = false; st.right.click = false; await inj(); await step(2);
check('at the title menu the pause combo does nothing', await ev(() => { const g = window.__SV.game; return !g.pause.isOpen && g.mode === 'menu'; }));
const bad = pageErrors(); check('no page errors', bad.length === 0, JSON.stringify(bad.slice(0, 6)));
console.log(C.fails ? `\n${C.fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(C.fails ? 1 : 0);
