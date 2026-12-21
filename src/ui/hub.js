// The HQ rooftop: a holo-console with eight tabs (map, collection, skills, locker, daily, codes, squad, settings), a pedestal that shows
// the selected hero (or the dark silhouette of a spirit you have not found yet). HQ is a place in the open world: you can walk or jump off
// the roof into the city at any time. (The pause menu lives in ui/pause.js.)
import * as THREE from 'three';
import { Panel, Pointers, THEME } from './panel.js';
import { drawSettings } from './settingsui.js';
import { HEROES, HERO_IDS, FORM_IDS, LIVE_SPIRITS, SPIRIT_RARITY, SPIRIT_SOURCES } from '../data/heroes.js';
import { MISSIONS, ACHIEVEMENTS, RARITY, SLOT_NAMES, modText, GIFT_CODES, MASTERY } from '../data/content.js';
import { Save, skillChips } from '../core/save.js';
import { Settings } from '../core/settings.js';
import { LANDMARKS, CITY } from '../world/citygen.js';
import { makeAvatar, MONKEY_FURS, MONKEY_ACC, MONKEY_ACC_NAMES, ACC_COLORS } from '../heroes/avatar.js';
import { silhouetteMaterial } from '../heroes/rig.js';
import { fmt, clamp } from '../core/util.js';
import { T } from '../config/tuning.js';

const TABS = ['Map', 'Collection', 'Skills', 'Locker', 'Daily', 'Codes', 'Squad', 'Settings'];
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const KEYS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const HUB_SPAWN = { x: 0, y: CITY.HQ_ROOF, z: 5.5 };

const _hv = new THREE.Vector3();
export class Hub {
  constructor(g) {
    this.g = g; this.group = new THREE.Group(); this.group.visible = false; g.scene.add(this.group); this.pointers = new Pointers(g);
    this.tab = 'Map'; this.heroSel = 'monkey'; this.page = 0; this.msg = ''; this.msgT = 0; this.codeIn = ''; this.confirmReset = false; this.avatar = null; this.avatarKey = '';
    this.con = new Panel(2.4, 1.35, 640); this.con.id = 'con'; this.con.draw = (p, c) => this.drawConsole(p, c);
    this.con.mesh.position.set(HUB_SPAWN.x, HUB_SPAWN.y + 0.86, HUB_SPAWN.z - 1.9); this.con.mesh.rotation.x = -0.06; this.group.add(this.con.mesh); // at gorilla eye height
    this.buildPavilion(); Save.listeners.add(() => this.con.invalidate());
  }
  buildPavilion() {
    const D = this.deco = new THREE.Group(); this.g.scene.add(D); const g = this.group, y = HUB_SPAWN.y;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: 0x0c1226 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, y + 0.03, 0); D.add(floor);
    const ring = (r, c, w = 0.12) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 64), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false })); m.rotation.x = -Math.PI / 2; m.position.set(0, y + 0.05, 0); D.add(m); };
    ring(9, 0x5cd6ff); ring(6.5, 0x2f55b8, 0.06); ring(3, 0x2f55b8, 0.05);
    // pillars around the pavilion (none where the gym's climbing tower stands)
    for (let i = 0; i < 10; i++) { if (i === 7) continue; const a = i / 10 * Math.PI * 2 + 0.3; const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.2, 0.4), new THREE.MeshLambertMaterial({ color: 0x1a2247 })); p.position.set(Math.cos(a) * 9.4, y + 1.6, Math.sin(a) * 9.4); D.add(p); const tip = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.25, 0.46), new THREE.MeshBasicMaterial({ color: 0x5cd6ff, fog: false })); tip.position.set(p.position.x, y + 3.25, p.position.z); D.add(tip); }
    const L = LANDMARKS.launch; const pad = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), new THREE.MeshBasicMaterial({ color: 0x0f1c3a })); pad.rotation.x = -Math.PI / 2; pad.position.set(L.x, y + 0.06, L.z - 1.2); D.add(pad);
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.18), new THREE.MeshBasicMaterial({ color: 0xffd24a, fog: false })); s.rotation.x = -Math.PI / 2; s.position.set(L.x, y + 0.07, L.z - 3.8 + i * 1.4); D.add(s); }
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.25, 24), new THREE.MeshLambertMaterial({ color: 0x1a2247 })); ped.position.set(3.1, y + 0.12, HUB_SPAWN.z - 2.6); g.add(ped);
    const pr = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.85, 40), new THREE.MeshBasicMaterial({ color: 0xffd24a, side: THREE.DoubleSide, fog: false })); pr.rotation.x = -Math.PI / 2; pr.position.set(3.1, y + 0.26, HUB_SPAWN.z - 2.6); g.add(pr);
    this.pedestalPos = new THREE.Vector3(3.1, y + 0.42, HUB_SPAWN.z - 2.6); // the bust floats above the pedestal
  }
  show() { this.group.visible = true; this.g.hud && this.g.hud.show(false); this.pointers.add(this.con); this.heroSel = Save.data.selected; this.page = 0; this.con.invalidate(); this.setAvatar(); this.msg = ''; }
  hide() { this.group.visible = false; this.pointers.remove(this.con); this.pointers.hideAll(); if (this.avatar) this.avatar.group.visible = false; }
  flash(m) { this.msg = m; this.msgT = 3.5; this.con.invalidate(); }

  setAvatar() {
    const id = this.heroSel, h = Save.hero(id), d = HEROES[id], pal = d.palettes[h.palette] || d.palettes[0], open = Save.isUnlocked(id, Settings.get('unlockAll'));
    const cos = Save.data.monkey; const key = id + ':' + h.palette + ':' + open + ':' + (id === 'monkey' ? JSON.stringify(cos) : '');
    if (key === this.avatarKey && this.avatar) { this.avatar.group.visible = true; return; }
    if (this.avatar) this.avatar.dispose(); this.avatar = makeAvatar(id, pal, { cos, material: open ? null : silhouetteMaterial() });
    this.avatar.body.setScale(id === 'earthshatter' ? 1.12 : 1.15); this.avatar.group.position.copy(this.pedestalPos); this.group.add(this.avatar.group); this.avatarKey = key; this.avatarOpen = open; this.avState = id === 'monkey' ? 'idle' : 'hero'; this.avEmoteT = 2;
  }

  update(dt) {
    const g = this.g; this.con.refresh();
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) { this.msg = ''; this.con.invalidate(); } }
    const near = (g.mode === 'world' || g.mode === 'menu') && g.atHQ() && g.rig.head.distanceTo(this.con.mesh.position) < 7 && !g.menuOpen && g.mode !== 'menu';
    if (near !== this.near) { this.near = near; if (!near) this.pointers.hideAll(); }
    if (g.mode === 'world' || g.mode === 'menu') {
      if (near) this.pointers.update(); const a = this.avatar, seen = !!a && this.group.visible && g.atHQ() && g.rig.head.distanceToSquared(a.group.getWorldPosition(_hv)) < 70 * 70;
      if (a) a.group.visible = seen; // (the bust on the pedestal is as heavy as a player: it is only drawn while you are at HQ)
      if (a && seen) { a.group.rotation.y = Math.sin(g.time * 0.5) * 0.6 + 0.35; a.group.position.y = this.pedestalPos.y;
        this.avEmoteT -= dt; if (this.avEmoteT <= 0 && this.avatarOpen) { this.avEmoteT = 5 + Math.random() * 4; a.emote(this.heroSel === 'monkey' ? ['beat', 'scratch', 'wave', 'hop'][Math.floor(Math.random() * 4)] : ['cheer', 'wave'][Math.floor(Math.random() * 2)], 1.6); if (this.heroSel === 'monkey') g.sfx.play('hoot', this.pedestalPos, 0.35, 1.1 + Math.random() * 0.3); }
        a.update(dt, { state: this.avatarOpen ? this.avState : 'pose' }); }
    }
  }

  // ---------------------------------------------------------------------------------------------- console
  drawConsole(p, c) {
    const g = this.g, W = p.cw, H = p.ch, hero = Save.hero(Save.data.selected);
    p.rect(0, 0, W, H, 'rgba(9,14,32,0.96)', 40, THEME.accent, 6);
    p.text('HQ CONSOLE', 36, 52, { size: 54, weight: 700, color: THEME.accent });
    p.text(`${HEROES[Save.data.selected].name}  LV ${hero.level}      ${fmt(Save.data.credits)} chips`, W - 36, 52, { size: 44, align: 'right', color: THEME.gold });
    const tw = Math.floor((W - 48 - (TABS.length - 1) * 10) / TABS.length); TABS.forEach((t, i) => p.btn('tab' + t, 24 + i * (tw + 10), 96, tw, 70, t, () => { this.tab = t; this.page = 0; this.confirmReset = false; }, { size: 36, sel: this.tab === t, fill: this.tab === t ? '#26438c' : null }));
    if (this.msg) p.text(this.msg, W / 2, 196, { size: 42, align: 'center', color: THEME.gold, weight: 700, maxW: W - 80 });
    ({ Map: () => this.tMap(p), Collection: () => this.tCollection(p), Skills: () => this.tSkills(p), Locker: () => this.tLocker(p), Daily: () => this.tDaily(p), Codes: () => this.tCodes(p), Squad: () => this.tSquad(p), Settings: () => this.tSettings(p) })[this.tab]();
  }

  /** The open world from headquarters: travel to beacons you found, point your waypoint at an activity. No levels to pick. */
  tMap(p) { this.g.drawMapPage(p, 24, 190, 1488, 660, 'cm'); }
  tCollection(p) {
    const g = this.g, all = Settings.get('unlockAll'), found = Save.collected().length;
    p.text(`Spirits in your shrine: ${found} / ${HERO_IDS.length}`, 36, 214, { size: 30, weight: 700, color: THEME.gold, maxW: 330 }); p.bar(380, 196, 190, 26, found / HERO_IDS.length, THEME.gold);
    p.text('Grab spirits, carry them home and set them in the Spirit Shrine (left of this console). Hold one and pull the trigger to transform.', 36, 254, { size: 24, color: THEME.dim, maxW: 860 });
    const wide = FORM_IDS.length > 8, per = wide ? 5 : 4, cw = wide ? 171 : 206, step = wide ? 177 : 218; // (0.26: nine forms: five to a row, narrower cards)
    // 0.28: sixteen forms: ten to a page, and a button to turn the page
    const pages = Math.ceil(FORM_IDS.length / 10); this.cpg = Math.min(this.cpg || 0, pages - 1);
    if (pages > 1) p.btn('hcpage', 600, 196, 290, 50, `MORE HEROES  ${this.cpg + 1} / ${pages}  >`, () => { this.cpg = ((this.cpg || 0) + 1) % pages; }, { size: 28 });
    FORM_IDS.slice(this.cpg * 10, this.cpg * 10 + 10).forEach((id, k) => {
      const d = HEROES[id], h = Save.hero(id), col = k % per, row = Math.floor(k / per), x = 24 + col * step + (row && FORM_IDS.length < 8 ? 109 : 0), y = 284 + row * 262, sel = this.heroSel === id, cur = Save.data.form === id, open = Save.isUnlocked(id, all);
      p.btn('hc' + id, x, y, cw, 248, '', () => { this.heroSel = id; this.setAvatar(); }, { sel, fill: sel ? '#26438c' : open ? THEME.panel : '#0b0f1e' });
      if (open) { p.rect(x + 10, y + 10, cw - 20, 120, hex(d.colors.suit), 14, hex(d.colors.glow), 3); p.rect(x + 10, y + 96, cw - 20, 34, hex(d.colors.trim), 0); p.ctx.beginPath(); p.ctx.arc(x + cw / 2, y + 62, 22, 0, 6.283); p.ctx.fillStyle = hex(d.colors.glow); p.ctx.fill(); }
      else { p.rect(x + 10, y + 10, cw - 20, 120, '#05070f', 14, '#2b3a6b', 3); p.text('?', x + cw / 2, y + 72, { size: 84, weight: 700, align: 'center', color: '#3c5aa8' }); }
      const rr = id !== 'monkey' && SPIRIT_RARITY[d.spirit.rarity];
      p.text(open ? d.name : 'Unknown spirit', x + cw / 2, y + 166, { size: 27, weight: 700, align: 'center', color: open ? hex(d.colors.glow) : '#6d7aa5', maxW: cw - 16 });
      p.text(rr ? rr.name.toUpperCase() + ' SPIRIT' : 'STARTING FORM', x + cw / 2, y + 198, { size: 20, weight: 700, align: 'center', color: rr ? hex(rr.color) : THEME.dim, maxW: cw - 16 });
      p.text(cur ? 'CURRENT FORM' : open ? (id === 'monkey' ? 'STARTING FORM' : `LV ${h.level}${Save.data.quick === id ? '  ·  QUICK' : ''}`) : (all ? 'TEST MODE' : 'LOCKED'), x + cw / 2, y + 230, { size: 21, align: 'center', weight: 700, color: cur ? THEME.good : open ? THEME.text : '#5d6b95' });
    });
    // detail card
    const id = this.heroSel, d = HEROES[id], h = Save.hero(id), x = 912, w = 600, open = Save.isUnlocked(id, all), cur = Save.data.form === id;
    p.rect(x, 180, w, 676, THEME.panel, 22, open ? hex(d.colors.glow) : '#2b3a6b', 4);
    if (!open) {
      const rr = SPIRIT_RARITY[d.spirit.rarity], src = SPIRIT_SOURCES[d.spirit.source];
      p.text('UNKNOWN SPIRIT', x + 22, 226, { size: 48, weight: 700, color: '#7d8fd0' }); p.text(`${rr.name.toUpperCase()}  ·  ${src}`, x + 22, 270, { size: 26, weight: 700, color: hex(rr.color), maxW: w - 44 });
      p.para((Save.data.found[id] ? 'Found! Carry it to its socket in the Spirit Shrine. ' : 'How to get it: ') + d.spirit.hint, x + 22, 310, w - 44, { size: 32, color: THEME.gold, maxLines: 4 });
      p.para('Squeeze the grip with your hand on a spirit to pick it up, bring it close to your face to inspect it, carry it home and let go over its socket. Spirits you leave behind drift back to HQ.', x + 22, 470, w - 44, { size: 26, color: THEME.dim, maxLines: 5 });
      const price = Save.heroPrice(id); p.btn('buyhero', x + 22, 716, w - 44, 58, `UNLOCK NOW FOR ${price.toLocaleString('en-US')} CHIPS`, () => { const err = Save.buyHero(id); if (err) { this.flash(err); g.sfx.play('deny', null, 0.5); return; } g.spirits && (g.spirits.removeOrb(g.spirits.orbOf(id)), g.spirits.refresh()); g.sfx.play('spirit0', null, 0.8); this.flash(`${d.name} unlocked!`); g.hud && g.hud.toast(`${d.name.toUpperCase()} UNLOCKED`, d.colors.glow, 2); this.con.invalidate(); }, { size: 30, fill: '#1f6b3a', enabled: Save.data.credits >= price });
      p.btn('roam', x + 22, 786, w - 44, 58, 'POINT ME AT A SPIRIT', () => { const sp = g.spirits && g.spirits.list.find((q) => q.state === 'world' && !Save.data.spirits[q.id]); if (sp) { g.waypoint = { id: 'spirit', name: 'Spirit', x: sp.pos.x, y: sp.pos.y, z: sp.pos.z }; g.hud && g.hud.toast('Waypoint set: follow the arrow', 0x5cd6ff); } else g.hud && g.hud.toast('No spirit out right now: ' + d.spirit.hint, 0xffd24a, 4); }, { size: 34, fill: '#1f6b3a' }); return;
    }
    p.text(d.name.toUpperCase(), x + 22, 222, { size: 50, weight: 700, color: hex(d.colors.glow), maxW: w - 44 }); p.text(d.title, x + 22, 262, { size: 28, color: THEME.dim, maxW: w - 44 });
    const rk = id !== 'monkey' && SPIRIT_RARITY[d.spirit.rarity]; p.text(`${d.role}  ·  Level ${h.level}${rk ? '  ·  ' + rk.name : ''}${id !== 'monkey' && !Save.data.spirits[id] ? '  ·  test unlock' : ''}`, x + 22, 296, { size: 26, color: rk ? hex(rk.color) : THEME.accent, maxW: w - 44 });
    const ms = Save.mastery(id), mk = h.mk || 0; p.text(ms >= MASTERY.max ? `MASTERY ${ms} (MAX)  ·  +${Math.round(ms * MASTERY.dmg * 100)}% damage` : `MASTERY ${ms}  ·  +${Math.round(ms * MASTERY.dmg * 100)}% damage  ·  next in ${MASTERY.kills - (mk % MASTERY.kills)} defeats`, x + 22, 326, { size: 22, weight: 700, color: '#c08cff', maxW: w - 44 });
    let yy = p.para(d.blurb, x + 22, 340, w - 44, { size: 23, maxLines: 3, color: THEME.text }) + 4;
    for (const l of d.controls) { if (yy > 700) break; yy = p.para('• ' + l, x + 22, yy, w - 44, { size: 21, maxLines: 2, lh: 1.1, color: THEME.dim }) + 2; }
    const bw = (w - 54) / 2;
    p.btn('tf' + id, x + 22, 786, bw, 58, cur ? 'CURRENT FORM' : id === 'monkey' ? 'BACK TO MONKEY' : 'TRANSFORM', () => { g.transform(id); this.setAvatar(); }, { size: 30, enabled: !cur, sel: cur, fill: cur ? null : '#1f6b3a' });
    if (id !== 'monkey') p.btn('qk' + id, x + 32 + bw, 786, bw, 58, Save.data.quick === id ? 'QUICK TRANSFORM' : 'SET AS QUICK', () => { Save.data.quick = id; Save.commit(); this.flash(`Hold the right stick click to turn into ${d.name}`); }, { size: 28, enabled: Save.data.quick !== id, sel: Save.data.quick === id });
    else p.btn('lockerm', x + 32 + bw, 786, bw, 58, 'CUSTOMISE', () => { this.tab = 'Locker'; this.page = 0; }, { size: 28 });
  }
  /** Hero picker for Skills and Locker: cycle through heroes you can play. */
  heroRow(p, y = 186) {
    const all = Settings.get('unlockAll'), ids = FORM_IDS.filter((id) => Save.isUnlocked(id, all)); if (!ids.includes(this.heroSel)) this.heroSel = Save.data.form;
    const i = Math.max(0, ids.indexOf(this.heroSel)), go = (k) => { this.heroSel = ids[(i + k + ids.length) % ids.length]; this.page = 0; this.setAvatar(); };
    p.btn('hrp', 24, y, 80, 62, '<', () => go(-1), { size: 36 }); p.text(HEROES[this.heroSel].name, 300, y + 32, { size: 40, weight: 700, align: 'center', color: hex(HEROES[this.heroSel].colors.glow), maxW: 370 }); p.btn('hrn', 496, y, 80, 62, '>', () => go(1), { size: 36 });
  }
  tSkills(p) {
    const g = this.g, id = this.heroSel, d = HEROES[id], h = Save.hero(id); this.heroRow(p); p.text(`Skill points: ${h.sp}`, 700, 222, { size: 46, color: h.sp ? THEME.gold : THEME.dim, weight: 700 }); p.btn('respec', 1240, 190, 250, 62, 'RESPEC', () => { const c = Save.respec(id); this.flash(`Skills refunded (+${c} chips)`); }, { size: 36 });
    d.skills.forEach((s, i) => {
      const col = i % 3, row = Math.floor(i / 3), x = 24 + col * 504, y = 270 + row * 190, w = 480, rank = h.skills[s.id] || 0; const locked = s.req.some((r) => !(h.skills[r] > 0)); const price = skillChips(s, rank), can = !locked && rank < s.max && h.sp >= s.cost && Save.data.credits >= price;
      p.rect(x, y, w, 176, locked ? '#0f1428' : THEME.panel, 18, rank >= s.max ? THEME.gold : can ? THEME.accent : THEME.line, can ? 4 : 3);
      p.text(s.name, x + 20, y + 32, { size: 38, weight: 700, color: locked ? '#5d6b95' : THEME.text, maxW: w - 150 }); for (let k = 0; k < s.max; k++) p.rect(x + w - 30 - (s.max - k) * 34, y + 14, 26, 26, k < rank ? THEME.gold : '#0a0f20', 6, THEME.line, 2);
      p.para(locked ? 'Needs: ' + s.req.map((r) => d.skills.find((q) => q.id === r).name).join(', ') : s.desc, x + 20, y + 60, w - 40, { size: 24, color: locked ? '#5d6b95' : THEME.dim, maxLines: 2, lh: 1.12 });
      p.btn('sk' + s.id, x + 20, y + 124, w - 40, 44, rank >= s.max ? 'MAXED' : `UPGRADE   ${s.cost} pt + ${price} chips`, () => { const e = Save.spendSkill(id, s.id); if (e) this.flash(e); else { g.hero && id === g.hero.id && (g.hero.prof = Save.hero(id), g.hero.mods = g.hero.computeMods()); this.g.sfx.play('pickup', null, 0.7); } }, { size: 30, enabled: can });
    });
  }

  tLocker(p) {
    const g = this.g, id = this.heroSel, d = HEROES[id], h = Save.hero(id); this.heroRow(p);
    if (id === 'monkey') { this.monkeyLocker(p); return; }
    p.text('Suit colours', 36, 290, { size: 40, weight: 700, color: THEME.accent });
    d.palettes.forEach((pal, i) => { const y = 316 + i * 118, own = h.owned.includes(i), on = h.palette === i; p.rect(24, y, 700, 106, THEME.panel, 16, on ? THEME.gold : THEME.line, on ? 5 : 3);
      [pal.suit, pal.trim, pal.glow].forEach((cc, k) => { p.ctx.beginPath(); p.ctx.arc(80 + k * 54, y + 53, 22, 0, 6.283); p.ctx.fillStyle = hex(cc); p.ctx.fill(); }); p.text(pal.name, 258, y + 53, { size: 42, weight: 700, maxW: 215 });
      p.btn('pal' + i, 480, y + 12, 232, 82, on ? 'EQUIPPED' : own ? 'EQUIP' : `BUY  ${pal.cost} chips`, () => { const e = Save.buyPalette(id, i); if (e) this.flash(e); else { this.avatarKey = ''; this.setAvatar(); if (g.hero && g.hero.id === id) g.setHero(id); } }, { size: 38, enabled: !on && (own || Save.data.credits >= pal.cost) }); });
    p.text('Equipment', 780, 290, { size: 40, weight: 700, color: THEME.accent });
    [0, 1].forEach((slot) => { const it = Save.item(h.equip[slot]), x = 780 + slot * 372, y = 316; p.rect(x, y, 360, 150, THEME.panel, 16, it ? hex(RARITY[it.rarity].color) : THEME.line, 4);
      p.text(SLOT_NAMES[slot], x + 18, y + 30, { size: 32, color: THEME.dim }); p.text(it ? it.name : 'Empty', x + 18, y + 72, { size: 34, weight: 700, maxW: 330, color: it ? hex(RARITY[it.rarity].color) : '#5d6b95' }); p.text(it ? modText(it.mods) : '', x + 18, y + 108, { size: 26, color: THEME.good, maxW: 330 });
      if (it) p.btn('un' + slot, x + 230, y + 8, 120, 40, 'REMOVE', () => { Save.equip(id, slot, null); this.refreshHero(id); }, { size: 24 }); });
    const inv = Save.data.items.filter((it) => !h.equip.includes(it.id)); const per = 4, pages = Math.max(1, Math.ceil(inv.length / per)); this.page = clamp(this.page, 0, pages - 1);
    if (!inv.length) p.text('No spare items. Complete missions to find loot.', 780, 560, { size: 32, color: THEME.dim });
    inv.slice(this.page * per, this.page * per + per).forEach((it, k) => { const y = 486 + k * 84; p.rect(780, y, 732, 76, THEME.panel, 14, hex(RARITY[it.rarity].color), 3); p.text(it.name, 800, y + 26, { size: 32, weight: 700, color: hex(RARITY[it.rarity].color), maxW: 380 }); p.text(modText(it.mods) + `  (${SLOT_NAMES[it.slot]})`, 800, y + 58, { size: 25, color: THEME.good, maxW: 430 }); p.btn('eq' + it.id, 1290, y + 8, 210, 60, 'EQUIP', () => { Save.equip(id, it.slot, it.id); this.refreshHero(id); }, { size: 34 }); });
    if (pages > 1) { p.btn('prev', 780, 830, 120, 50, '<', () => { this.page = (this.page + pages - 1) % pages; }, { size: 34 }); p.text(`${this.page + 1} / ${pages}`, 960, 855, { size: 32, align: 'center' }); p.btn('next', 1020, 830, 120, 50, '>', () => { this.page = (this.page + 1) % pages; }, { size: 34 }); }
  }
  /** The monkey's look: fur colour, an accessory and its colour. Free, change any time. */
  monkeyLocker(p) {
    const g = this.g, c = Save.data.monkey; const set = (k, v) => { c[k] = v; Save.commit(); this.avatarKey = ''; this.setAvatar(); if (g.hero && g.hero.id === 'monkey') g.setHero('monkey', true); g.net && g.net.sendHello(); };
    p.text('Fur', 36, 300, { size: 40, weight: 700, color: THEME.accent });
    MONKEY_FURS.forEach((f, i) => { const x = 36 + (i % 5) * 172, y = 326 + Math.floor(i / 5) * 128; p.btn('fur' + i, x, y, 160, 116, '', () => set('fur', i), { sel: c.fur === i });
      p.ctx.beginPath(); p.ctx.arc(x + 56, y + 46, 30, 0, 6.283); p.ctx.fillStyle = hex(f.fur); p.ctx.fill(); p.ctx.beginPath(); p.ctx.arc(x + 104, y + 46, 22, 0, 6.283); p.ctx.fillStyle = hex(f.skin); p.ctx.fill(); p.text(f.name, x + 80, y + 98, { size: 24, align: 'center', weight: 700 }); });
    p.text('Accessory', 920, 300, { size: 40, weight: 700, color: THEME.accent });
    MONKEY_ACC.forEach((a, i) => { const x = 920 + (i % 3) * 200, y = 326 + Math.floor(i / 3) * 90; p.btn('acc' + a, x, y, 188, 78, MONKEY_ACC_NAMES[a] || a, () => set('acc', a), { size: 26, sel: c.acc === a }); });
    p.text('Accessory colour', 36, 620, { size: 40, weight: 700, color: THEME.accent });
    ACC_COLORS.forEach((cc, i) => { const x = 36 + i * 124, y = 646; p.btn('ac' + i, x, y, 112, 90, '', () => set('accColor', i), { sel: c.accColor === i }); p.ctx.beginPath(); p.ctx.arc(x + 56, y + 45, 28, 0, 6.283); p.ctx.fillStyle = hex(cc); p.ctx.fill(); });
    p.para('Your monkey is what everyone sees when you are not in a hero form, in the HQ and in squads.', 920, 660, 590, { size: 28, color: THEME.dim, maxLines: 3 });
  }
  refreshHero(id) { const g = this.g; if (g.hero && g.hero.id === id) { g.hero.prof = Save.hero(id); g.hero.mods = g.hero.computeMods(); const P = g.player; P.maxHp = g.hero.maxHp(); P.hp = P.maxHp; P.maxEnergy = g.hero.maxEnergy(); P.energy = P.maxEnergy; } }

  tDaily(p) {
    p.text('Daily missions (reset at midnight)', 36, 222, { size: 40, weight: 700, color: THEME.accent }); Save.rollDaily(); const D = Save.data.daily;
    D.tasks.forEach((t, i) => { const y = 250 + i * 190, prog = Save.dailyProgress(t), done = prog >= t.target; p.rect(24, y, 720, 176, THEME.panel, 18, t.claimed ? '#2b6b45' : done ? THEME.gold : THEME.line, 4);
      p.text(t.text, 44, y + 40, { size: 40, weight: 700, maxW: 680 }); p.bar(44, y + 70, 680, 28, prog / t.target, done ? THEME.good : THEME.accent); p.text(`${prog} / ${t.target}`, 44, y + 128, { size: 34, color: THEME.dim });
      p.btn('dc' + i, 450, y + 100, 270, 62, t.claimed ? 'CLAIMED' : `CLAIM  ${t.reward} chips`, () => { if (Save.claimDaily(i)) { this.flash(`+${t.reward} chips`); this.g.sfx.play('pickup', null, 0.8); } }, { size: 36, enabled: done && !t.claimed }); });
    p.text('Achievements', 780, 222, { size: 40, weight: 700, color: THEME.accent }); const per = 4, pages = Math.ceil(ACHIEVEMENTS.length / per); this.page = clamp(this.page, 0, pages - 1);
    ACHIEVEMENTS.slice(this.page * per, this.page * per + per).forEach((a, k) => { const y = 250 + k * 118, v = Math.min(a.target, Math.floor(Save.data.stats[a.stat] || 0)), done = v >= a.target, claimed = !!Save.data.ach[a.id];
      p.rect(780, y, 732, 108, THEME.panel, 16, claimed ? '#2b6b45' : done ? THEME.gold : THEME.line, 3); p.text(a.name, 800, y + 30, { size: 38, weight: 700 }); p.text(a.text, 800, y + 66, { size: 26, color: THEME.dim, maxW: 440 }); p.bar(800, y + 84, 440, 14, v / a.target, THEME.accent);
      p.btn('ac' + a.id, 1270, y + 18, 230, 72, claimed ? 'CLAIMED' : `${a.reward} chips`, () => { Save.data.ach[a.id] = true; Save.data.credits += a.reward; Save.commit(); this.flash(`${a.name}: +${a.reward} chips`); this.g.sfx.play('pickup', null, 0.8); }, { size: 36, enabled: done && !claimed }); });
    p.btn('dprev', 780, 764, 110, 54, '<', () => { this.page = (this.page + pages - 1) % pages; }, { size: 30 }); p.text(`${this.page + 1} / ${pages}`, 960, 791, { size: 32, align: 'center' }); p.btn('dnext', 1030, 764, 110, 54, '>', () => { this.page = (this.page + 1) % pages; }, { size: 30 });
  }

  /** Gift codes: type one on the keypad and redeem it (each works once). */
  tCodes(p) {
    const g = this.g, W = p.cw; this.code = this.code || '';
    p.text('Gift codes', 36, 222, { size: 40, weight: 700, color: THEME.accent }); p.text('Type a code on the keys, then press REDEEM. Each code works once.', 36, 258, { size: 26, color: THEME.dim });
    p.rect(36, 278, 960, 92, '#070b18', 18, THEME.accent, 4); p.text(this.code ? this.code : 'TYPE A CODE', 62, 340, { size: 54, weight: 700, color: this.code ? THEME.gold : '#3c4a78', maxW: 900 });
    const rows = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], k = 92;
    rows.forEach((r, ri) => [...r].forEach((ch, ci) => p.btn('key' + ch, 36 + ci * (k + 4) + ri * 26, 390 + ri * (k + 6), k, k, ch, () => { if (this.code.length < 16) this.code += ch; g.sfx.play('click', null, 0.4); }, { size: 44 })));
    p.btn('kdel', 36 + 7 * (k + 4) + 3 * 26, 390 + 3 * (k + 6), 2 * k + 4, k, 'DEL', () => { this.code = this.code.slice(0, -1); }, { size: 38 });
    p.btn('kgo', 36, 390 + 4 * (k + 6), 600, 74, 'REDEEM', () => {
      const r = Save.redeem(this.code); this.flash(r.msg);
      if (r.ok) { g.sfx.play('collect', null, 0.8); g.chips && g.chips.burst(this.con.mesh.getWorldPosition(new THREE.Vector3()), r.chips, { max: 24, spread: 0.8 }); this.code = ''; } else { g.sfx.play('deny', null, 0.6); if (/already/.test(r.msg)) this.code = ''; }
    }, { size: 40, fill: '#1f6b3a', enabled: this.code.length > 0 });
    p.btn('kclr', 650, 390 + 4 * (k + 6), 346, 74, 'CLEAR', () => { this.code = ''; }, { size: 36 });
    // right: what you have redeemed
    const used = Object.keys(Save.data.codes || {}); p.rect(1030, 196, 482, 660, THEME.panel, 20, THEME.line, 3);
    p.text('Redeemed', 1054, 244, { size: 38, weight: 700, color: THEME.gold });
    if (!used.length) p.para('No codes yet. Codes come with updates and events.', 1054, 286, 434, { size: 26, color: THEME.dim, maxLines: 4 });
    used.slice(-10).forEach((c, i) => p.text(`${c}   +${(GIFT_CODES[c] || { chips: 0 }).chips}`, 1054, 292 + i * 44, { size: 30, color: THEME.text, maxW: 434 }));
  }

  tSquad(p) {
    const g = this.g, n = g.net; const st = n ? n.status : 'offline';
    if (typeof RTCPeerConnection === 'undefined' && !new URLSearchParams(location.search).get('net')) { // the copy hosted inside Claude blocks WebRTC
      p.text('Squad (online co-op)', 36, 222, { size: 44, weight: 700, color: THEME.accent });
      p.para('Online co-op is not available in this copy of the game: the page you opened blocks peer-to-peer connections. Open the GitHub Pages copy of Skyline Vanguard in the Quest Browser to play with friends. Everything else works here.', 36, 270, 1300, { size: 38, color: THEME.text, lh: 1.25 }); return;
    }
    p.text('Squad (online co-op)', 36, 222, { size: 44, weight: 700, color: THEME.accent }); p.text(`Name: ${Settings.get('name') || 'Hero'}`, 36, 280, { size: 38 });
    p.btn('rename', 440, 250, 270, 62, 'NEW NAME', () => { Settings.set('name', randomName()); if (g.net) g.net.sendHello(); }, { size: 34 });
    p.text(st === 'connected' ? `Connected: room ${n.room}` : st === 'connecting' ? `Connecting to room ${n.room}...` : 'Not in a squad', 36, 350, { size: 42, color: st === 'connected' ? THEME.good : THEME.dim, weight: 700 });
    if (n) { let y = 394; p.text(`1. ${Settings.get('name') || 'Hero'} (you${n.isLeader ? ', leader' : ''})`, 36, y, { size: 32 }); y += 40; for (const pr of n.peers.values()) { const hp = pr.target && pr.target.hp !== undefined ? `  ${pr.target.hp}% health` : '', where = pr.target ? (pr.inMission ? '' : '  (in a menu)') : '  (joining...)'; p.text(`${pr.name || 'Hero'}  -  ${pr.heroName || ''} LV ${pr.level || 1}${hp}${where}${pr.id === n.leaderId ? ' (leader)' : ''}`, 36, y, { size: 30, color: THEME.dim, maxW: 700 }); y += 40; if (y > 560) break; } }
    p.btn('quick', 36, 600, 330, 80, 'QUICK MATCH', () => g.joinSquad('PUBL'), { size: 40, enabled: st === 'offline' }); p.btn('host', 380, 600, 330, 80, 'HOST PRIVATE', () => g.joinSquad(randomCode()), { size: 40, enabled: st === 'offline' });
    p.btn('leave', 36, 700, 330, 80, 'LEAVE SQUAD', () => g.leaveSquad(), { size: 40, enabled: st !== 'offline' });
    p.para('Friends need the same web address. Use HOST PRIVATE, tell them the code, and they type it on the keypad.', 36, 800, 690, { size: 26, maxLines: 2 });
    p.text('Join with code', 800, 222, { size: 40, weight: 700, color: THEME.accent });
    for (let i = 0; i < 4; i++) { p.rect(800 + i * 96, 252, 84, 96, '#0a0f20', 14, THEME.accent, 3); p.text(this.codeIn[i] || '_', 842 + i * 96, 302, { size: 70, align: 'center', weight: 700, color: this.codeIn[i] ? THEME.text : '#40507e' }); }
    p.btn('join', 1200, 258, 300, 84, 'JOIN', () => { g.joinSquad(this.codeIn); this.codeIn = ''; }, { size: 46, enabled: this.codeIn.length === 4 && st === 'offline', fill: '#1f6b3a' });
    [...KEYS].forEach((k, i) => { const col = i % 8, row = Math.floor(i / 8); p.btn('k' + k, 800 + col * 90, 382 + row * 94, 82, 84, k, () => { if (this.codeIn.length < 4) this.codeIn += k; }, { size: 44 }); });
    p.btn('kbs', 800 + 7 * 90, 382 + 3 * 94, 82, 84, '<', () => { this.codeIn = this.codeIn.slice(0, -1); }, { size: 44 });
  }

  tSettings(p) {
    drawSettings(p, this.g, 24, 190, 1188, 'st', { rowH: 84, size: 28 }); // the same options as the pause menu
    p.rect(1236, 190, 276, 580, THEME.panel, 14, THEME.line); p.text('Info', 1256, 224, { size: 34, weight: 700, color: THEME.accent }); p.para(`Build ${typeof __BUILD__ !== 'undefined' ? __BUILD__.version + ' ' + __BUILD__.time.slice(0, 16) : 'dev'}`, 1256, 248, 240, { size: 22 }); p.para('Pause in a mission: click both thumbsticks. Move with your hands: push the ground, slap walls, grip to climb.', 1256, 300, 240, { size: 22, color: THEME.text, maxLines: 6 });
    const errs = (() => { try { return JSON.parse(localStorage.getItem('sv/errors') || '[]'); } catch (e) { return []; } })(); p.para(errs.length ? 'Last error: ' + errs[errs.length - 1].m : 'No errors recorded.', 1256, 470, 240, { size: 22, color: errs.length ? THEME.bad : THEME.good, maxLines: 14 });
    p.btn('reset', 24, 784, 520, 70, this.confirmReset ? 'TAP AGAIN TO ERASE ALL PROGRESS' : 'RESET PROGRESS', () => { if (this.confirmReset) { Save.reset(); this.confirmReset = false; this.g.setHero('monkey'); this.heroSel = 'monkey'; this.setAvatar(); this.flash('Progress erased'); } else this.confirmReset = true; }, { size: 36, fill: this.confirmReset ? '#7a1f2a' : '#3a2230' });
  }
}
const _f = new THREE.Vector3();
const NAMES1 = ['Swift', 'Silent', 'Solar', 'Iron', 'Neon', 'Storm', 'Lunar', 'Crimson', 'Azure', 'Rapid'], NAMES2 = ['Falcon', 'Comet', 'Raven', 'Spark', 'Titan', 'Ghost', 'Arrow', 'Nova', 'Wolf', 'Blaze'];
export const randomName = () => NAMES1[Math.floor(Math.random() * 10)] + NAMES2[Math.floor(Math.random() * 10)];
export const randomCode = () => Array.from({ length: 4 }, () => KEYS[Math.floor(Math.random() * KEYS.length)]).join('');
