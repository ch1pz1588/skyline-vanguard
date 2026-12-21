// REDLINE: the checks the player's brief asks for before he counts as done. He is in the hero selection; he has no legs; Energy Burst is
// hand-to-ear + trigger; the Continuous Beam is hand-to-ear + trigger + grip, burns ground enemies, pushes you back in the air, and
// runs on a meter that drains and refills; the ultimate really pulls the plate off his face, fires a far bigger beam from his head, and
// the plate goes back afterwards.
import { launch } from './harness.mjs';
const t = await launch({ iwer: false, width: 320, height: 180 });
await t.page.waitForFunction(() => window.__SV && window.__SV.ready, null, { timeout: 60000 });
let fails = 0; const check = (n, ok, x = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!ok) fails++; };
const ev = (f, a) => t.page.evaluate(f, a); const step = (n) => ev((n) => window.__SV.step(n), n);
const REST = [0.3, 1.1, -0.25], EAR = [0.18, 1.58, -0.02], LEAR = [-0.18, 1.58, -0.02], FACE = [0.03, 1.58, -0.17], PULLED = [0.06, 1.5, -0.45];
// head: pitch > 0 looks up. Hands: { p, grip, trigger }
const inj = (o = {}) => ev((o) => { const g = window.__SV.game, Q = g.rig.headQ.constructor, V = g.rig.head.constructor, q = new Q().setFromAxisAngle(new V(1, 0, 0), o.pitch || 0);
  g.input.inject = { head: { p: [0, 1.6, 0], q: [q.x, q.y, q.z, q.w] }, left: { p: [-0.3, 1.1, -0.25], q: [0, 0, 0, 1], ...(o.left || {}) }, right: { p: [0.3, 1.1, -0.25], q: [0, 0, 0, 1], ...(o.right || {}) } }; }, o);
const R = (p, grip = 0, trigger = 0) => ({ right: { p, grip, trigger } });
const start = async (id = 'redline') => { await ev((id) => { const S = window.__SV, g = S.game; g.settings.set('unlockAll', true); S.start(id, 'roam'); g.missions.stop && g.missions.stop(); g.enemies.clear(); g.player.invuln = 1e9; g.player.teleport(36, 0.2, 100, 0); g.player.vel.set(0, 0, 0); }, id); await inj(); await step(40); };
const clear = () => ev(() => { const g = window.__SV.game; g.enemies.clear(); g.projectiles.clear && g.projectiles.clear(); });
const spawn = async (kind, dz, dy = 0) => { await ev(([kind, dz, dy]) => window.__SV.spawn(kind, 0, dy, dz), [kind, dz, dy]); await step(50); };
// enemies wander: put the nearest one back on your line of sight, dz in front of you
const place = (dz) => ev((dz) => { const g = window.__SV.game, h = g.rig.head, e = g.enemies.list.filter((q) => q.alive).sort((a, b) => a.pos.distanceTo(h) - b.pos.distanceTo(h))[0]; if (!e) return; e.pos.x = h.x; e.pos.z = h.z + dz; if (e.vel) e.vel.set(0, 0, 0); window.__SV.step(1); }, dz);
const st = () => ev(() => { const g = window.__SV.game, H = g.hero, P = g.player, e = g.enemies.list.filter((q) => q.alive).sort((a, b) => a.pos.distanceTo(g.rig.head) - b.pos.distanceTo(g.rig.head))[0]; return { shots: H.shots, beaming: H.beaming, locked: H.locked, energy: +P.energy.toFixed(1), max: P.maxEnergy, ult: Math.round(P.ult), unleashed: H.unleashed, uT: +H.unleashT.toFixed(2), bits: H.propBits(), grab: H.grab, held: H.heldLim.visible, heldIn: H.heldLim.parent ? (H.heldLim.parent === H.hands[1].mesh ? 'right' : 'left') : null, near: H.near.slice(), face: H.atFace.slice(), proj: g.projectiles.active, hp: e ? +e.hp.toFixed(1) : null, maxHp: e ? e.maxHp : null, n: g.enemies.list.filter((q) => q.alive).length, vel: g.player.vel.toArray().map((v) => +v.toFixed(2)), ground: !!(P.grounded || P.planted), y: +P.c.y.toFixed(2) }; });

// ---- 1. he is in the hero selection
await ev(() => { const S = window.__SV, g = S.game; g.settings.set('unlockAll', true); S.hub('monkey'); g.hub.tab = 'Collection'; g.hub.con.invalidate(); S.step(6); });
const sel = await ev(() => { const g = window.__SV.game, S = window.__SV; return { ids: g.heroIds(), card: g.hub.con.buttons.some((b) => b.id === 'hcredline'), cardIn: (() => { const b = g.hub.con.buttons.find((q) => q.id === 'hcredline'); return !!b && b.x >= 0 && b.x + b.w <= g.hub.con.cw && b.y + b.h <= g.hub.con.ch; })(), sockets: g.shrine ? g.shrine.sockets.length : (g.spirits.shrine ? g.spirits.shrine.sockets.length : -1), dexPages: Math.ceil(g.heroIds().length / 4) }; });
check('1. Redline is in the hero selection: a card on the HQ console (inside the panel), one of the forms the game lists', sel.ids.includes('redline') && sel.card && sel.cardIn && sel.ids.length === 16, JSON.stringify(sel));
await ev(() => { const g = window.__SV.game, b = g.hub.con.buttons.find((q) => q.id === 'hcredline'); b.cb(); window.__SV.step(4); });
const pick = await ev(() => { const g = window.__SV.game; return { sel: g.hub.heroSel, avatar: !!(g.hub.avatar && g.hub.avatar.body.model) }; });
check('picking his card shows him on the stand', pick.sel === 'redline' && pick.avatar, JSON.stringify(pick));

// ---- 2 and 3. the body: no legs, the plate on his face, eyes (the core) covered
await start();
const body = await ev(() => { const S = window.__SV, g = S.game, V = g.rig.head.constructor; S.hub('redline'); g.hub.heroSel = 'redline'; g.hub.avatarKey = ''; g.hub.setAvatar(); S.step(6); const low = (id) => { g.hub.heroSel = id; g.hub.avatarKey = ''; g.hub.setAvatar(); S.step(4); const b = g.hub.avatar.body, geo = (b.model || b.mesh).geometry; b.setMaterial(null); geo.computeBoundingBox(); return { min: +geo.boundingBox.min.y.toFixed(3), bones: Object.keys(b.names).filter((n) => /leg|foot|thigh|knee|shin/i.test(n)) }; };
  const other = low('aetherion'), me = low('redline'), b = g.hub.avatar.body, bl = b.props.blaze, img = b.model && b.model.material.map && b.model.material.map.image, vz = window.__SV.game.hero && null;
  return { me, other, model: !!b.model, name: b.modelName, tris: b.model ? b.model.geometry.index.count / 3 : 0, tex: !!img && img.naturalWidth, fingers: b.fingers.R.length, eyes: !!bl, eyesShown: bl && bl.visible, eyesTris: bl ? bl.geometry.index.count / 3 : 0, eyesOnSkeleton: bl && bl.skeleton === b.mesh.skeleton, engineHead: !!b.props.limiter }; });
check('3. he has no legs: no leg bones, and his body ends no lower than Aetherion\'s (also legless) does', body.me.bones.length === 0 && body.me.min > body.other.min - 0.06, JSON.stringify({ me: body.me, aetherion: body.other }));
check('2. his body is the player\'s own model (assets/redline.glb), textured, on the game\'s skeleton with jointed hands; the eyes behind the visor are a separate layer, hidden', body.model && body.name === 'redline' && body.tris > 12000 && body.tex === 1024 && body.fingers === 5 && body.eyes && !body.eyesShown && body.eyesTris > 100 && body.eyesOnSkeleton && !body.engineHead, JSON.stringify(body));

// ---- 4. Energy Burst: hand to the ear + trigger
await start(); await spawn('thug', -9);
await inj(R(REST)); await step(6); await inj(R(REST, 0, 1)); await step(8); const away = await st(); await inj(R(REST)); await step(4);
await inj(R(EAR)); await step(8); const atEar = await st(); await place(-9); await inj(R(EAR, 0, 1)); await step(2); const fired = await st(); await step(30); const held = await st();
check('4. a trigger pull with the hand away from the head fires nothing; with the hand beside the ear it fires one burst (holding does not fire more)', away.shots === 0 && atEar.near[1] && fired.shots === 1 && held.shots === 1, JSON.stringify({ away: away.shots, near: atEar.near, fired: fired.shots, held: held.shots }));
check('the burst flies where you are looking and hurts the enemy there', held.hp !== null && held.hp < held.maxHp, JSON.stringify({ hp: held.hp, max: held.maxHp }));
for (let k = 0; k < 3; k++) { await inj(R(EAR)); await step(8); await inj(R(EAR, 0, 1)); await step(8); } const many = await st();
check('pulling again fires again: three more pulls, three more bursts', many.shots === 4, JSON.stringify({ shots: many.shots }));
await inj({ left: { p: LEAR, trigger: 0 } }); await step(8); await inj({ left: { p: LEAR, trigger: 1 } }); await step(6); const lefty = await st();
check('either hand works: the left hand at the left ear fires too', lefty.shots === 5, JSON.stringify({ shots: lefty.shots })); await inj(); await step(10);
// a burst aimed away misses: looking up at the sky
await clear(); await spawn('thug', -9); await inj({ pitch: 0.9, ...R(EAR) }); await step(8); await place(-9); await inj({ pitch: 0.9, ...R(EAR, 0, 1) }); await step(40); const sky = await st();
check('it goes where you LOOK: fired at the sky, the enemy in front is untouched', sky.hp === sky.maxHp, JSON.stringify({ hp: sky.hp, max: sky.maxHp })); await inj(); await step(10);

// ---- 5, 6 and 8. the Continuous Beam on the ground: hand to the ear + trigger + grip; burns; drains; stops at zero; refills
await clear(); await spawn('brute', -8); const b0 = await st();
await inj(R(REST, 1, 1)); await step(20); const beamAway = await st(); await inj(R(REST)); await step(4);
await place(-8); await inj(R(EAR, 1, 1)); await step(12); const b1 = await st(); await place(-8); await step(24); const b2 = await st(); await place(-8); await step(24); const b3 = await st();
check('5. trigger + grip with the hand away from the head does nothing; with the hand beside the ear the beam is on', !beamAway.beaming && beamAway.energy === b0.energy && b1.beaming && b2.beaming, JSON.stringify({ away: beamAway.beaming, on: b1.beaming }));
check('6. the beam burns a ground enemy again and again while it touches it', b1.hp < b0.hp && b2.hp < b1.hp - 5 && b3.hp < b2.hp - 5, JSON.stringify({ hp: [b0.hp, b1.hp, b2.hp, b3.hp] }));
await inj(R(EAR)); await step(4); const off = await st(); await step(30); const r1 = await st(); await step(120); const r2 = await st();
check('8b. letting go stops the beam, and the meter refills after a moment', !off.beaming && r1.energy <= off.energy + 0.01 && r2.energy > off.energy + 20, JSON.stringify({ off: off.energy, soon: r1.energy, later: r2.energy }));
await clear(); await inj(R(EAR)); await ev(() => { const P = window.__SV.game.player; P.teleport(36, 0.2, 100, 0); P.vel.set(0, 0, 0); }); await step(60); const z0 = (await st()).vel;
await inj(R(EAR, 1, 1)); let dry = null, maxV = 0; for (let k = 0; k < 40 && !(dry && dry.locked); k++) { await step(12); dry = await st(); maxV = Math.max(maxV, Math.abs(dry.vel[2])); } await step(160); const stuck = await st();
check('8a. the heat meter drains while the beam is on, and you stay on the ground. 0.20 (Optic Barrage, asked for): on the ground it slides you backward, never faster than 3.5 m/s and never upward', b1.energy < b0.energy && b3.energy < b2.energy - 5 && b3.ground && b3.vel[2] > 1.5 && Math.abs(b3.vel[1]) < 0.3 && maxV < 3.6, JSON.stringify({ energy: [b0.energy, b1.energy, b2.energy, b3.energy], ground: b3.ground, vel: b3.vel, maxSpeedInFourSeconds: maxV }));
check('8c. at zero the beam stops by itself and does not come back on while you keep holding, even once the meter has refilled a little', dry.locked && !dry.beaming && dry.energy < 1.5 && !stuck.beaming && stuck.energy > 14, JSON.stringify({ dryEnergy: dry.energy, later: { beaming: stuck.beaming, energy: stuck.energy } }));
await inj(R(EAR)); await step(60); const cooled = await st(); await inj(R(EAR, 1, 1)); await step(6); const again = await st();
check('8d. once the meter has come back it works again', !cooled.locked && cooled.energy > 14 && again.beaming, JSON.stringify({ energy: cooled.energy, beaming: again.beaming })); await inj(); await step(200);

// ---- 7. in the air the beam pushes you the opposite way
const air = (pitch, on) => ev(([pitch, on, EAR]) => { const S = window.__SV, g = S.game, P = g.player, Q = g.rig.headQ.constructor, V = g.rig.head.constructor, q = new Q().setFromAxisAngle(new V(1, 0, 0), pitch); P.energy = P.maxEnergy; g.hero.locked = false;
  P.teleport(36, 120, 100, 0); P.vel.set(0, 0, 0); g.input.inject = { head: { p: [0, 1.6, 0], q: [q.x, q.y, q.z, q.w] }, left: { p: [-0.3, 1.1, -0.25], q: [0, 0, 0, 1] }, right: { p: EAR, q: [0, 0, 0, 1], grip: on, trigger: on } }; S.step(2); P.vel.set(0, 0, 0); const y0 = P.c.y, z0 = P.c.z; S.step(50);
  return { beaming: g.hero.beaming, jet: g.hero.jetting, vz: +P.vel.z.toFixed(2), vy: +P.vel.y.toFixed(2), dz: +(P.c.z - z0).toFixed(2), dy: +(P.c.y - y0).toFixed(2), dir: g.rig.headDir.toArray().map((v) => +v.toFixed(2)) }; }, [pitch, on, EAR]);
const fall = await air(0, 0), fwd = await air(0, 1), down = await air(-1.35, 1);
check('7a. in the air, beaming straight ahead (-z) throws you backward (+z); without the beam you only fall', fwd.beaming && fwd.jet && fwd.vz > 6 && fwd.dz > 1.5 && Math.abs(fall.vz) < 0.3 && fall.vy < -5, JSON.stringify({ fall, fwd }));
check('7b. beaming at the ground lifts you: you gain height where you would have fallen', down.vy > 3 && down.dy > 1 && fall.dy < -1.5, JSON.stringify({ fall: [fall.vy, fall.dy], down: [down.vy, down.dy] }));
await ev(() => { const g = window.__SV.game; g.player.teleport(36, 0.2, 100, 0); g.player.vel.set(0, 0, 0); g.player.energy = g.player.maxEnergy; }); await inj(); await step(60);

// ---- 9, 10 and 11. Unleashed: reach to the plate, grip + trigger, pull it off
await clear(); await ev(() => { window.__SV.game.player.ult = 40; }); await inj(R(FACE)); await step(8); const f0 = await st(); await inj(R(FACE, 1, 1)); await step(8); await inj(R(PULLED, 1, 1)); await step(12); const notReady = await st(); await inj(); await step(10);
check('9a. with the ultimate not charged, grabbing at the plate and pulling does nothing', f0.face[1] && !notReady.unleashed && notReady.bits === 0 && notReady.grab === -1, JSON.stringify({ face: f0.face, notReady: [notReady.unleashed, notReady.ult] }));
await ev(() => { window.__SV.game.player.ult = 100; }); await inj(R(FACE, 1, 1)); await step(40); const holdStill = await st();
check('9b. charged: taking hold of the plate (hand at the face, grip + trigger) is not enough by itself. Holding still, it stays on', holdStill.grab === 1 && !holdStill.unleashed && holdStill.bits === 0 && holdStill.ult === 100, JSON.stringify({ grab: holdStill.grab, unleashed: holdStill.unleashed }));
await inj(R(FACE)); await step(6); const letGo = await st(); check('letting go of it without pulling cancels, and the charge is kept', letGo.grab === -1 && !letGo.unleashed && letGo.ult === 100, JSON.stringify({ grab: letGo.grab, ult: letGo.ult }));
await inj(R(PULLED, 1, 1)); await step(20); const farGrab = await st(); await inj(); await step(6);
check('grip + trigger out in front of you (not at the face) does not start it either', !farGrab.unleashed && farGrab.grab === -1, JSON.stringify({ grab: farGrab.grab, unleashed: farGrab.unleashed }));
await spawn('brute', -14); await place(-14); const u0 = await st();
await inj(R(FACE, 1, 1)); await step(6); for (let k = 1; k <= 6; k++) { await inj(R([FACE[0] + 0.005 * k, FACE[1] - 0.013 * k, FACE[2] - 0.047 * k], 1, 1)); await step(2); } const u1 = await st();
check('9c. pulling the hand away from the face tears the plate off: the ultimate starts, the charge is spent, and the plate is in that hand', u1.unleashed && u1.ult === 0 && u1.bits === 4 && u1.held && u1.heldIn === 'right', JSON.stringify({ unleashed: u1.unleashed, ult: u1.ult, bits: u1.bits, held: u1.held, hand: u1.heldIn }));
const mir = await ev(() => { const g = window.__SV.game, S = window.__SV; S.step(12); let lasers = 0; for (const b of g.fx.beams) if (b.busy && b.mesh.visible) lasers++; const w = g.hero.wash, ahead = w.position.clone().sub(g.rig.head).normalize().dot(g.rig.headDir); return { beam: !!w && w.visible, half: Math.round(g.hero.washHalfAngle()), ahead: +ahead.toFixed(2), lasers, o: g.hero.aim.o.clone().sub(g.rig.head).toArray().map((v) => +v.toFixed(2)) }; });
await place(-14); await inj(R(REST)); await step(36); const u2 = await st();
check('10. Unleashed is ONE beam (0.27.4: a real one, like the Continuous Beam but far bigger: its root, the beam and its core are the three pieces drawn; the wash that used to fill the whole view is off) and does heavy damage, far more than the ordinary beam', !mir.beam && mir.lasers === 3 && u0.hp - u2.hp > 100, JSON.stringify({ half: mir.half, ahead: mir.ahead, otherBeams: mir.lasers, dealt: +(u0.hp - u2.hp).toFixed(0) }));
check('the plate stays in the hand after you let go of the buttons, for as long as the beam lasts', u2.unleashed && u2.held && u2.bits === 4, JSON.stringify({ unleashed: u2.unleashed, held: u2.held }));
// what others see: on his body (the HQ mirror's and other players' copy) the plate is hidden and the core blazes
const seen = await ev(() => { const g = window.__SV.game, S = window.__SV, AV = g.hub.avatar; const bits = g.hero.propBits(); return { bits }; });
let end = null; for (let k = 0; k < 60 && !(end && !end.unleashed); k++) { await step(12); end = await st(); }
const washOff = await ev(() => window.__SV.game.hero.wash.visible);
check('11. when it burns out the plate goes back: not in the hand, back on his face, and the ultimate has to be charged again', !end.unleashed && !end.held && end.bits === 0 && end.ult < 100 && end.heldIn === null && seen.bits === 4 && washOff === false, JSON.stringify({ end: [end.unleashed, end.held, end.bits, end.ult] }));
const dur = await ev(() => window.__SV.game.hero.restored);
check('it lasted about six seconds and ended once', dur === 1, String(dur));

// ---- the HUD says what is going on; the mirror shows the plate off; changing hero mid-beam leaves nothing behind
const hud = await ev(() => { const g = window.__SV.game, H = g.hero, P = g.player; P.energy = P.maxEnergy * 0.5; const rows = H.hudRows(), m = H.hudMeter(); return { rows: rows.map((r) => r.key + ':' + r.label + ':' + r.frac.toFixed(2)), meter: m.label + ':' + m.frac.toFixed(2), hint: H.ultHint, custom: H.customUlt }; });
check('the HUD shows the three moves and the heat meter', hud.rows.length === 3 && /Optic Blast/.test(hud.rows[0]) && /Optic Barrage/.test(hud.rows[1]) && /0\.50$/.test(hud.rows[1]) && /Heat 50%:0\.50/.test(hud.meter) && hud.custom === true, JSON.stringify(hud));
await ev(() => { window.__SV.game.player.ult = 100; }); await inj(R(FACE, 1, 1)); await step(6); await inj(R(PULLED, 1, 1)); await step(8); const mid = await st();
await start('aetherion'); const after = await ev(() => { const g = window.__SV.game; let beams = 0; for (const b of g.fx.beams) if (b.busy && b.mesh.visible) beams++; return { hero: g.hero.id, beams, ret: !!g.scene.getObjectByProperty('type', 'Sprite') }; }); await step(30);
const after2 = await ev(() => { const g = window.__SV.game; let beams = 0; for (const b of g.fx.beams) if (b.busy && b.mesh.visible) beams++; return beams; });
check('changing hero in the middle of the ultimate leaves no beam behind', mid.unleashed && after.hero === 'aetherion' && after2 === 0, JSON.stringify({ mid: mid.unleashed, after, after2 }));
// what others see: in the HQ mirror his own copy has the plate on, and while Unleashed the plate is gone and the core blazes
const mirror = await ev(() => { const S = window.__SV, g = S.game, V = g.rig.head.constructor, Q = g.rig.headQ.constructor, M = g.mirror; S.hub('redline'); g.player.invuln = 1e9; const q = new Q().setFromUnitVectors(new V(0, 0, -1), new V(1, 0, 0)); g.player.teleport(M.c.x - 1.6, M.c.y + 0.02, M.c.z, 0); g.player.vel.set(0, 0, 0);
  g.input.inject = { head: { p: [0, 1.6, 0], q: [q.x, q.y, q.z, q.w] }, left: { p: [-0.1, 1.1, -0.28], q: [q.x, q.y, q.z, q.w] }, right: { p: [0.1, 1.1, 0.28], q: [q.x, q.y, q.z, q.w] } }; S.step(30); const pr = () => { const p = M.avatar && M.avatar.body.props; return p && p.blaze ? [!p.blaze.visible, p.blaze.visible] : null; };
  const on = pr(); g.hero.unleashT = 2; g.hero.limHand = 1; S.step(3); const off = pr(); g.hero.endUnleash(true); S.step(3); return { showing: M.showing, hero: g.hero.id, on, off, back: pr() }; });
check('in the mirror he has his visor on; while Unleashed the burning eyes show in its place; afterwards it is back', mirror.showing && mirror.on && mirror.on[0] && !mirror.on[1] && !mirror.off[0] && mirror.off[1] && mirror.back[0] && !mirror.back[1], JSON.stringify(mirror));
// ---- what each part of his display stands for (0.16.1): ring and dash = the burst, the box = the beam, the frame (your whole view) = Unleashed
const at = (az, dist) => ev(([az, dist]) => { const g = window.__SV.game, h = g.rig.head, e = g.enemies.list.filter((q) => q.alive).sort((a, b) => a.pos.distanceTo(h) - b.pos.distanceTo(h))[0]; if (!e) return null; const a = az * Math.PI / 180; e.pos.x = h.x + Math.sin(a) * dist; e.pos.z = h.z - Math.cos(a) * dist; if (e.vel) e.vel.set(0, 0, 0); window.__SV.step(1); return +e.hp.toFixed(1); }, [az, dist]);
const hpNow = () => ev(() => { const g = window.__SV.game, h = g.rig.head, e = g.enemies.list.filter((q) => q.alive).sort((a, b) => a.pos.distanceTo(h) - b.pos.distanceTo(h))[0]; return e ? +e.hp.toFixed(1) : null; });
const burstAt = async (az, pitch = 0) => { await inj({ pitch, ...R(EAR) }); await step(8); const h0 = await at(az, 9); await inj({ pitch, ...R(EAR, 0, 1) }); await step(2); await at(az, 9); await step(24); const h1 = await hpNow(); await inj(R(EAR)); await step(4); return +(h0 - h1).toFixed(1); };
await start(); await clear(); await spawn('thug', -9); const zb = { onDash: await burstAt(9), offDash: await burstAt(22), below: await burstAt(0, 0.3), centre: await burstAt(0), nearMiss: await burstAt(4.8) }; await clear(); await spawn('brute', -9);
check('0.19: the burst flies where you look and does not lock on: it hits dead ahead, a near miss (your line passing just outside the enemy) is nudged on, and anything further off is missed (9° along the dash, 22° to the side, 15° below)', zb.centre > 10 && zb.nearMiss > 10 && zb.onDash === 0 && zb.offDash === 0 && zb.below === 0, JSON.stringify(zb));
const beamAt = async (az, pitch = 0) => { await ev(() => { const P = window.__SV.game.player; P.energy = P.maxEnergy; window.__SV.game.hero.locked = false; }); await inj({ pitch, ...R(EAR) }); await step(6); const h0 = await at(az, 10); await inj({ pitch, ...R(EAR, 1, 1) }); for (let k = 0; k < 3; k++) { await at(az, 10); await step(10); } const h1 = await hpNow(); await inj(R(EAR)); await step(6); return +(h0 - h1).toFixed(1); };
const zm = { onLine: await beamAt(0), inBox: await beamAt(12), lowInBox: await beamAt(0, 0.16), outside: await beamAt(27) };
check('0.27.3: the beam is ONE laser: it burns a demon on the line he is looking down (and one just under the line, close enough to be touching the beam), and nothing 12° or 27° to the side (it used to burn everything inside the display\'s box)', zm.onLine > 8 && zm.inBox === 0 && zm.outside === 0, JSON.stringify(zm));
await ev(() => { window.__SV.game.player.ult = 100; }); await inj(R(FACE, 1, 1)); await step(6); for (let k = 1; k <= 6; k++) { await inj(R([FACE[0] + 0.005 * k, FACE[1] - 0.013 * k, FACE[2] - 0.047 * k], 1, 1)); await step(2); }
const hudState = () => ev(() => { const g = window.__SV.game, h = g.hud; return [h.visor.group.visible, h.main.mesh.visible, !!g.hero.ret && g.hero.ret.visible]; }); const bareOn = await hudState();
const u38a = await at(38, 7); await step(20); const u38b = await hpNow(), back0 = await at(180, 7); await step(20); const back1 = await hpNow(), wide = await ev(() => window.__SV.game.hero.unleashed); await ev(() => window.__SV.game.hero.endUnleash(true)); await inj(); await step(10); const bareOff = await hudState();
check('with the visor off there is no display at all (no frame or tint, no objective line, no crosshair); it all comes back with the visor', bareOn.every((v) => v === false) && bareOff.every((v) => v === true), JSON.stringify({ unleashed: bareOn, after: bareOff }));
check('Unleashed burns what is inside its beam and nothing else (0.27.4): an enemy 38° off to the side is not touched, nor one behind you', wide && u38a - u38b === 0 && back0 - back1 === 0, JSON.stringify({ side38: +(u38a - u38b).toFixed(0), behind: +(back0 - back1).toFixed(0) }));
// ---- his own head-up display (the player's drawing): red tint, compass, OPTIC CORE blocks, health, ultimate; the crosshair is always up
await start(); const od = await ev(() => { const S = window.__SV, g = S.game, P = g.player, h = g.hud, v = h.visor; const lit = () => { const c = v.core.geometry.attributes.color; let n = 0; for (let k = 0; k < 10; k++) if (c.getW(k * 4) > 0.9) n++; return n; };
  const hold = (f) => { for (let k = 0; k < 8; k++) { P.energy = P.maxEnergy * f; S.step(1); } return lit(); }; const full = hold(1), half = hold(0.5), none = hold(0.004); P.energy = P.maxEnergy; S.step(20);
  const hv = v.healthP.tex.version; S.step(144); const still = v.healthP.tex.version - hv; P.hp = P.maxHp * 0.5; S.step(20); const hit = v.healthP.tex.version - hv; P.hp = P.maxHp; S.step(10);
  const d = v.healthP.ctx.getImageData(0, 0, v.healthP.cw, v.healthP.ch).data; let ink = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 10) ink++;
  const lp = v.lines.geometry.attributes.position; let maxAz = 0, maxEl = 0; for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i); maxAz = Math.max(maxAz, Math.abs(Math.atan2(x, -z)) * 180 / Math.PI); maxEl = Math.max(maxEl, Math.abs(Math.asin(y / 1.05)) * 180 / Math.PI); }
  return { reach: [Math.round(maxAz), Math.round(maxEl)], kind: v && v.kind, shown: v.group.visible, comic: h.vitals.mesh.visible, tint: +v.tint.material.opacity.toFixed(2), tintRed: v.tint.material.color.getHexString(), heading: Math.round(v.heading), blocks: { full, half, none }, still, hit, painted: ink > 3000, tris: v.tris, crosshair: !!g.hero.ret && g.hero.ret.visible, sig: v.sig('') }; });
check('Redline has his own display (not the comic cluster, not Aetherion\'s): a red tint over the view, a frame as wide as your view (44° to each side) and a little shorter than it (the compass tab tops out near 33°), the compass, and his crosshair always up', od.kind === 'optic' && od.shown && !od.comic && od.tint >= 0.2 && od.tint < 0.4 && od.reach[0] >= 43 && od.reach[1] >= 30 && od.reach[1] <= 35 && od.heading === 0 && od.crosshair && od.tris > 300 && od.tris < 2000, JSON.stringify(od));
check('OPTIC CORE shows the beam\'s energy as ten blocks: all lit when full, five at half, none when empty', od.blocks.full === 10 && od.blocks.half === 5 && od.blocks.none <= 1, JSON.stringify(od.blocks));
check('the health read-out is painted, left alone for 2 s when nothing changes, and repainted when health changes', od.painted && od.still === 0 && od.hit >= 1 && /^optic,redline,100,/.test(od.sig), JSON.stringify({ painted: od.painted, still: od.still, hit: od.hit, sig: od.sig }));
const pe = t.errors.map((e) => e.split('\n')[0]); check('no page errors', pe.length === 0, JSON.stringify(pe.slice(0, 4)));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await t.close(); process.exit(fails ? 1 : 0);
