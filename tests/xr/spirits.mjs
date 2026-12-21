// Monkey start; physical hero spirits (grab, inspect, carry, place in the HQ shrine, press to your chest to transform); earned spirits
// (enemies, boss, challenge, storm event) and rarities; transformation; the collection screen; the upgrade path for 0.2 saves.
import { launch, sleep } from './harness.mjs';
let fails = 0; const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? '  ' + info : ''}`); if (!ok) fails++; };
const t = await launch({ iwer: false, width: 480, height: 270 });
const ev = (fn, arg) => t.page.evaluate(fn, arg);
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
const step = (n) => ev((n) => window.__SV.step(n), n);
const head = { p: [0, 1.6, 0], q: [0, 0, 0, 1] };
const roomOf = (w) => ev((w) => { const g = window.__SV.game; const v = new g.camera.position.constructor(w[0], w[1], w[2]); g.rig.group.updateMatrixWorld(true); g.rig.group.worldToLocal(v); return v.toArray(); }, w);
const orbs = () => ev(() => window.__SV.orbs());
const orb = async (id, states) => (await orbs()).find((o) => o.id === id && (!states || states.includes(o.state)));
const saved = () => ev(() => JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')) || {});
const inj = (right = {}, left = {}) => ev((o) => { window.__SV.game.input.inject = o; }, { head, left: { p: [-0.25, 1.2, -0.3], q: [0, 0, 0, 1], ...left }, right: { p: [0.25, 1.2, -0.3], q: [0, 0, 0, 1], ...right } });

// ---- a brand-new player
await ev(() => { localStorage.clear(); window.__SV.game.hub && 0; }); await t.page.reload(); await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
await ev(() => { window.__SV.game.settings.set('unlockAll', false); window.__SV.hub(); }); await inj(); await step(5); // the spirit hunt (every hero is unlocked by default)
let s = await ev(() => { const g = window.__SV.game; return { form: g.hero.id, spirits: window.__SV.spirits(), hands: g.hero.hands.map((h) => h.mesh.skeleton.bones.length), monkeyHands: g.hero.spec.kind }; });
check('new players start as the monkey', s.form === 'monkey' && s.monkeyHands === 'monkey', JSON.stringify({ form: s.form }));
check('first-person hands are rigged with fingers (16 bones each)', s.hands.every((n) => n === 16), JSON.stringify(s.hands));
const pill = await ev(() => window.__SV.game.spirits.orbs.map((o) => [o.id, !!o.pillar, o.rar.name]));
check('the city starts with two visible spirits (Threadrunner, common, and since 0.15 Redline, rare, each with a light pillar) and one hidden (Aetherion, epic, no pillar)', s.spirits.length === 11 && s.spirits.every((x) => x.state === 'world' && !x.collected) && JSON.stringify(pill.filter((x) => x[0] !== 'monkey')).includes('["threadrunner",true,"Common"]') && JSON.stringify(pill).includes('["aetherion",false,"Epic"]') && JSON.stringify(pill).includes('["redline",true,"Rare"]') && JSON.stringify(pill).includes('["dealer",true,"Epic"]'), JSON.stringify(pill)); // (0.26: and Dealer, epic, on the HQ roof)
const deny = await ev(() => { const g = window.__SV.game; return g.transform('threadrunner', { instant: true }); });
check('you cannot transform into a hero whose spirit you have not found', deny === false);

// ---- finger curls follow the controller
await inj({ trigger: 1, grip: 1, thumbTouch: true }); await step(20);
const fist = await ev(() => window.__SV.game.hero.hands[1].curls.map((c) => +c.toFixed(2))); await inj(); await step(20);
const open = await ev(() => window.__SV.game.hero.hands[1].curls.map((c) => +c.toFixed(2)));
check('squeezing trigger + grip curls every finger; letting go opens the hand', fist.every((c) => c > 0.55) && open.slice(1).every((c) => c < 0.4), JSON.stringify({ fist, open }));

// ---- the HQ-roof spirit: touching it does nothing; squeeze the grip on it to pick it up
const sp = s.spirits.find((x) => x.id === 'threadrunner'); await ev((sp) => { const g = window.__SV.game; g.player.teleport(sp.pos[0], sp.pos[1] - 1.0, sp.pos[2] + 1.4, 0); }, sp); await inj(); await step(3);
for (let k = 0; k <= 12; k++) { await inj({ p: [0.0, 1.75, -0.3 - k * 0.06] }); await step(1); }
let o1 = await orb('threadrunner'); const sv0 = await saved();
check('touching a spirit no longer collects it by itself', o1.state === 'world' && !(sv0.found || {}).threadrunner && !(sv0.spirits || {}).threadrunner, JSON.stringify(o1));
const at = await roomOf(o1.pos); await inj({ p: at }); await step(2); await inj({ p: at, grip: 1 }); await step(3);
o1 = await orb('threadrunner'); let sv = await saved(); const masked = await ev(() => ({ held: window.__SV.game.input.hands[1].gripHeld, raw: window.__SV.game.input.hands[1].pGrip }));
check('squeezing the grip with your hand on it picks it up (found, saved, not yet collected)', o1.state === 'held' && o1.hand === 1 && sv.found.threadrunner === true && !sv.spirits.threadrunner, JSON.stringify({ o1, found: sv.found }));
check('a hand holding a spirit gives the hero no grip or trigger (no accidental powers)', masked.raw === true && masked.held === false, JSON.stringify(masked));
await inj({ p: [0.25, 1.2, -0.3], grip: 1 }); await step(4); const card = await ev(() => { const sp = window.__SV.game.spirits; return { vis: sp.card.mesh.visible, id: sp.cardOrb && sp.cardOrb.id, gap: +sp.card.mesh.position.distanceTo(sp.cardOrb.pos).toFixed(2) }; });
check('while you hold it, its cards show beside it (rarity, name, health, XP, level, role, stats)', card.vis && card.id === 'threadrunner' && card.gap < 0.12, JSON.stringify(card));
// carry it to the Spirit Shrine (beside the console) and let go over its socket
const sock = await ev(() => window.__SV.socket('threadrunner')); await ev((f) => { const g = window.__SV.game; g.player.teleportHead(f[0], f[1] - 0.1, f[2] + 0.5, 0); }, sock.front); await inj({ grip: 1 }); await step(3);
const beam = await ev(() => window.__SV.game.spirits.shrine.socket('threadrunner').beam.visible); check('carrying a spirit lights a beam over its socket', beam === true);
const at2 = await roomOf(sock.top); await inj({ p: at2, grip: 1 }); await step(3); await inj({ p: at2 }); await step(3);
o1 = await orb('threadrunner'); sv = await saved();
check('letting go over its socket collects the hero (and saves)', o1.state === 'socket' && sv.spirits.threadrunner === true && sv.quick === 'threadrunner', JSON.stringify({ o1, spirits: sv.spirits, quick: sv.quick }));

// ---- hold the right stick click: transformation (spirit circles, dives in, then the swap)
await ev(() => { window.__SV.game.player.hp = window.__SV.game.player.maxHp * 0.5; });
await inj({ click: true }); await step(40); const mid = await ev(() => ({ id: window.__SV.game.hero.id, pending: window.__SV.game.tfPending }));
await inj(); await step(70); const tf = await ev(() => { const g = window.__SV.game; return { id: g.hero.id, hp: g.player.hp / g.player.maxHp, form: JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).form }; });
check('holding the right stick click transforms into the hero after the spirit effect', mid.id === 'monkey' && mid.pending === 'threadrunner' && tf.id === 'threadrunner' && tf.form === 'threadrunner', JSON.stringify({ mid, tf }));
check('the transformation keeps your share of health', Math.abs(tf.hp - 0.5) < 0.05, tf.hp.toFixed(2));
const quick = await ev(async () => { const g = window.__SV.game; g.input.inject.right.click = true; window.__SV.step(5); g.input.inject.right.click = false; window.__SV.step(100); return g.hero.id; });
check('a quick click does not transform (only a hold does)', quick === 'threadrunner', quick);
await inj({ click: true }); await step(40); await inj(); await step(70);
check('holding it again returns you to the monkey', (await ev(() => window.__SV.game.hero.id)) === 'monkey');
await ev((f) => { const g = window.__SV.game; g.player.teleportHead(f[0], f[1] - 0.1, f[2] + 0.5, 0); }, sock.front); await inj(); await step(3);
const at3 = await roomOf(sock.top); await inj({ p: at3 }); await step(2); await inj({ p: at3, grip: 1 }); await step(3); const tk = await orb('threadrunner');
for (let k = 1; k <= 8; k++) { const f = k / 8; await inj({ p: [at3[0] + (0.075 - at3[0]) * f, at3[1] + (1.26 - at3[1]) * f, at3[2] + (-0.12 - at3[2]) * f], grip: 1 }); await step(1); } // to the chest
const mid2 = await ev(() => window.__SV.game.tfPending); await inj(); await step(90); const ab = await ev(() => window.__SV.game.hero.id); const tb = await orb('threadrunner');
check('taking the spirit out of the shrine and pressing it to your chest transforms you; it flies back to its socket', tk.state === 'held' && tk.origin === 'shrine' && mid2 === 'threadrunner' && ab === 'threadrunner' && tb.state === 'socket', JSON.stringify({ tk: tk.state, mid2, ab, back: tb.state }));
await ev(() => window.__SV.game.transform('monkey', { instant: true }));

// ---- earned spirits: a wild one breaks free from enemies (guaranteed by the 30th), the boss drops one, a challenge gives one
await ev(() => window.__SV.start('monkey', 'patrol')); await ev(() => window.__SV.game.enemies.clear()); await inj(); await step(5);
const wild = await ev(() => { const g = window.__SV.game; let n = 0; for (; n < 40 && !g.spirits.orbOf('razorback'); n++) g.spirits.onEnemyDown({ kind: 'drone', pos: g.rig.head.clone().add(new g.camera.position.constructor(0, 0, -6)) }); return n; });
await step(60); let rz = await orb('razorback'); sv = await saved();
check('a wild spirit breaks free from defeated enemies (by the 30th at the latest) and floats over to you', wild <= 30 && rz && rz.state === 'follow' && sv.found.razorback === true, JSON.stringify({ wild, rz }));
const atR = await roomOf(rz.pos); await inj({ p: atR }); await step(1); await inj({ p: atR, grip: 1 }); await step(3); rz = await orb('razorback');
await ev(() => window.__SV.game.goHub()); await inj({ grip: 1 }); await step(3); const rzh = await orb('razorback');
const sockR = await ev(() => window.__SV.socket('razorback')); await ev((f) => { const g = window.__SV.game; g.player.teleportHead(f[0], f[1] - 0.1, f[2] + 0.5, 0); }, sockR.front); await inj({ grip: 1 }); await step(3);
const atR2 = await roomOf(sockR.top); await inj({ p: atR2, grip: 1 }); await step(3); await inj({ p: atR2 }); await step(3); sv = await saved();
check('you can carry it home through the trip back to HQ and place it', rz.state === 'held' && rzh.state === 'held' && sv.spirits.razorback === true, JSON.stringify({ rz: rz.state, rzh: rzh.state, spirits: sv.spirits }));
await ev(() => window.__SV.start('monkey', 'patrol')); await ev(() => window.__SV.game.enemies.clear()); await inj(); await step(5);
await ev(() => { const g = window.__SV.game; g.spirits.onMissionWon({ id: 'bank' }); g.spirits.onEnemyDown({ kind: 'titan', pos: g.rig.head.clone().add(new g.camera.position.constructor(4, 0, -8)) }); }); await sleep(2600); await step(5);
const bz = await orb('bastion'), es = await orb('earthshatter'); const rar = await ev(() => ['bastion', 'earthshatter'].map((id) => window.__SV.game.spirits.orbOf(id).rar.name));
check('winning the Bank Heist gives the rare Bastion Zero spirit; the Foundry Titan drops the legendary Earthshatter spirit', bz && bz.state === 'follow' && es && es.state === 'follow' && rar.join() === 'Rare,Legendary', JSON.stringify({ bz: bz && bz.state, es: es && es.state, rar }));
// leave them behind: they drift back to the shrine
await ev(() => window.__SV.game.goHub()); await inj(); await step(3); const home = await ev(() => ['bastion', 'earthshatter'].map((id) => { const g = window.__SV.game, o = g.spirits.orbOf(id), f = g.spirits.shrine.socket(id).front; return [o.state, +o.pos.distanceTo(f).toFixed(2)]; }));
check('spirits you leave behind wait for you in front of their sockets at HQ', home.every((h) => h[0] === 'free' && h[1] < 0.2), JSON.stringify(home));
// the wrong socket refuses it
const sockB = await ev(() => window.__SV.socket('bastion')), sockE = await ev(() => window.__SV.socket('earthshatter'));
await ev((f) => { const g = window.__SV.game; g.player.teleportHead(f[0], f[1] - 0.1, f[2] + 0.5, 0); }, sockB.front); await inj(); await step(3); const ob = await orb('bastion'); const atB = await roomOf(ob.pos); await inj({ p: atB }); await step(1); await inj({ p: atB, grip: 1 }); await step(3);
const atE = await roomOf(sockE.top); await inj({ p: atE, grip: 1 }); await step(3); await inj({ p: atE }); await step(3); const wrong = await orb('bastion'); sv = await saved();
check('a spirit does not go into another hero\'s socket', wrong.state === 'free' && !sv.spirits.bastion, JSON.stringify({ wrong: wrong.state, spirits: sv.spirits }));
// the storm event brings the mythic spirit, and takes it away again if nobody catches it
await ev(() => window.__SV.start('monkey', 'roam')); await inj(); await step(5); await ev(() => window.__SV.storm(true)); await step(30);
const st1 = await ev(() => { const g = window.__SV.game, o = g.spirits.orbOf('tempestforge'); return { on: g.spirits.storm.on, state: o && o.state, rar: o && o.rar.name, dome: +g.spirits.storm.dome.material.opacity.toFixed(2) }; });
await ev(() => window.__SV.storm(false)); await step(5); const st2 = await ev(() => !!window.__SV.game.spirits.orbOf('tempestforge'));
check('a thunderstorm event brings the mythic Tempest Forge spirit to the highest spire, and it leaves with the storm', st1.on && st1.state === 'world' && st1.rar === 'Mythic' && st1.dome > 0.05 && !st2, JSON.stringify({ st1, after: st2 }));
await ev(() => window.__SV.game.goHub()); await inj(); await step(3);


// ---- the collection screen
await ev(() => { const g = window.__SV.game; g.hub.tab = 'Collection'; g.hub.heroSel = 'aetherion'; g.hub.setAvatar(); g.hub.con.invalidate(); }); await step(3);
const col = await ev(() => { const g = window.__SV.game, h = g.hub; h.con.refresh(); const btns = h.con.buttons.map((b) => b.id); return { sil: h.avatar.body.mesh.material.customProgramCacheKey && h.avatar.body.mesh.material.customProgramCacheKey(), open: h.avatarOpen, btns: btns.filter((b) => /^hc|^tf|^qk|^roam/.test(b)) }; });
check('heroes you have not collected show a dark spirit silhouette on the pedestal', col.open === false && col.sil === 'sv-sil', JSON.stringify(col));
check('the collection lists the monkey and all six heroes', ['hcmonkey', 'hcthreadrunner', 'hcaetherion', 'hctempestforge', 'hcearthshatter', 'hcbastion', 'hcrazorback'].every((b) => col.btns.includes(b)) && col.btns.includes('roam'), JSON.stringify(col.btns));
await ev(() => { const g = window.__SV.game; g.hub.heroSel = 'threadrunner'; g.hub.setAvatar(); g.hub.con.invalidate(); }); await step(3);
const col2 = await ev(() => { const h = window.__SV.game.hub; h.con.refresh(); return { open: h.avatarOpen, btns: h.con.buttons.map((b) => b.id).filter((b) => /^tf|^qk/.test(b)) }; });
check('found heroes show in colour with a TRANSFORM button', col2.open === true && col2.btns.includes('tfthreadrunner'), JSON.stringify(col2));

// ---- monkey cosmetics
await ev(() => { const g = window.__SV.game; g.hub.tab = 'Locker'; g.hub.heroSel = 'monkey'; g.hub.con.invalidate(); }); await step(3);
const cos = await ev(() => { const g = window.__SV.game, h = g.hub; h.con.refresh(); const k = h.con.buttons.map((b) => b.id); const fire = (id) => { const x = h.con.buttons.find((b) => b.id === id); if (x) x.cb(); h.con.refresh(); }; fire('fur4'); fire('accpropeller'); fire('ac2'); return { keys: k.filter((x) => /^fur|^acc|^ac\d/.test(x)).length, save: JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')).monkey }; });
check('the Locker changes the monkey\'s fur and accessories', cos.keys >= 9 + 9 + 7 && cos.save.fur === 4 && cos.save.acc === 'propeller' && cos.save.accColor === 2, JSON.stringify(cos));

// ---- upgrading a 0.2 save: Tether and Lumen progress carries over as collected spirits
const mig = await ev(() => {
  const old = { v: 1, credits: 777, selected: 'nightjar', heroes: { tether: { unlocked: true, xp: 10, level: 7, sp: 2, skills: { reach: 1 }, palette: 2, owned: [0, 2], equip: [null, null] }, lumen: { unlocked: true, level: 3 }, nightjar: { unlocked: true, level: 9 }, blurline: { unlocked: true } }, items: [], stats: { kills: 5 } };
  localStorage.setItem('skyline-vanguard/save/v1', JSON.stringify(old)); return true; });
await t.page.reload(); await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
const m = await ev(() => { const g = window.__SV.game, d = JSON.parse(localStorage.getItem('skyline-vanguard/save/v1')) || {}; return { form: g.hero.id, spirits: d.spirits, tr: d.heroes && d.heroes.threadrunner && d.heroes.threadrunner.level, credits: d.credits, kills: d.stats && d.stats.kills, nightjar: !!(d.heroes && d.heroes.nightjar), v: d.v }; });
check('a 0.2 save upgrades: Threadrunner and Aetherion collected, levels and credits kept, old heroes dropped', m.form === 'monkey' && m.spirits && m.spirits.threadrunner && m.spirits.aetherion && m.tr === 7 && m.credits === 777 && m.kills === 5 && !m.nightjar, JSON.stringify(m));

// ---- a fresh start: every hero is unlocked straight away, and the right-stick hold or the pause menu reaches them
await ev(() => localStorage.clear()); await t.page.reload(); await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
await ev(() => window.__SV.hub()); await inj(); await step(5);
const u = await ev(() => { const g = window.__SV.game; g.setPaused(true); g.pause.page = 'chars'; g.pause.panel.invalidate(); g.pause.panel.refresh(); const tf = g.pause.panel.buttons.filter((b) => /^tf/.test(b.id) && b.enabled !== false).map((b) => b.id); g.setPaused(false); return { def: g.settings.get('unlockAll'), quick: g.quickHero(), tf }; });
check('every hero is unlocked from the start (Settings: All heroes unlocked = On) and the pause menu can transform into each', u.def === true && u.quick === 'threadrunner' && ['threadrunner', 'aetherion', 'tempestforge', 'earthshatter', 'bastion', 'razorback'].every((h) => u.tf.includes('tf' + h)), JSON.stringify(u));
for (let k = 0; k < 40; k++) { await inj({ click: true }); await step(1); } await inj(); await step(90); // hold the right stick click, then let the transformation finish
const tfQ = await ev(() => { const g = window.__SV.game; return g.hero.id; }); let tfAll = [];
for (const id of ['aetherion', 'tempestforge', 'earthshatter', 'bastion', 'razorback', 'threadrunner']) tfAll.push(await ev((id) => { const g = window.__SV.game; g.transform(id, { instant: true }); return g.hero.id; }, id));
check('holding the right stick click turns a new player into Threadrunner, and every hero is a transform away', tfQ === 'threadrunner' && tfAll.join() === 'aetherion,tempestforge,earthshatter,bastion,razorback,threadrunner', JSON.stringify({ tfQ, tfAll }));
const re = await ev(() => { const g = window.__SV.game; g.transform('bastion', { instant: true }); return true; }); await t.page.reload(); await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
const qk = await ev(() => window.__SV.game.quickHero()); check('your last hero is remembered after a reload', re && qk === 'bastion', JSON.stringify({ qk }));

const errs = t.errors.map((e) => e.split('\n')[0]).concat(t.logs.filter((l) => /^error/i.test(l) && !/ERR_TUNNEL|Failed to load resource|GPU stall/.test(l))); check('no page errors', errs.length === 0, JSON.stringify(errs.slice(0, 5)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
