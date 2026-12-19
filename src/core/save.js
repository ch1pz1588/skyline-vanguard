// Player progress. Everything lives in localStorage (so it works offline on the Quest) in one versioned JSON blob.
// Upgrading the game never wipes a save: `migrate()` fills in anything new with defaults.
import { HEROES, HERO_IDS, FORM_IDS, xpForLevel } from '../data/heroes.js';
import { T } from '../config/tuning.js';
import { GIFT_CODES, MASTERY, HERO_PRICES } from '../data/content.js';
import { dayKey } from './util.js';

const KEY = 'skyline-vanguard/save/v1';
const blankHero = (id) => ({ unlocked: id === 'monkey', xp: 0, level: 1, sp: 0, skills: {}, palette: 0, owned: [0], equip: [null, null], mk: 0 });
// 0.2 heroes whose progress carries over to the 0.3 roster (everyone had both, so returning players start with two spirits)
const CARRY = { tether: 'threadrunner', lumen: 'aetherion' };
export const blankSave = () => ({
  v: 3, credits: 300, selected: 'monkey', form: 'monkey', quick: null, created: Date.now(), playtime: 0,
  heroes: Object.fromEntries(FORM_IDS.map((id) => [id, blankHero(id)])),
  spirits: {}, spiritSeen: {}, found: {}, wildKills: 0, monkey: { fur: 0, acc: 'none', accColor: 0 }, // spirits = placed in the HQ shrine (collected); found = picked up
  items: [], nextItemId: 1,
  stats: { kills: 0, drones: 0, brutes: 0, bosses: 0, missions: 0, xp: 0, distance: 0, swings: 0, flights: 0, takedowns: 0, deaths: 0, raids: 0, spirits: 0, transforms: 0 },
  ach: {}, daily: null, seenIntro: false,
});

/** Chips to raise a skill from `rank` to rank + 1 (like the skill points it needs, bigger skills and higher ranks cost more). */
export function skillChips(def, rank) { return Math.round(((60 + 40 * def.cost) * (rank + 1)) / 10) * 10; }

export const Save = {
  data: blankSave(),
  listeners: new Set(),
  load() {
    try { const raw = localStorage.getItem(KEY); if (raw) this.data = this.migrate(JSON.parse(raw)); } catch (e) { this.data = blankSave(); }
    this.rollDaily(); return this.data;
  },
  migrate(d) {
    const b = blankSave(); const old = d.heroes || {}; const out = { ...b, ...d, stats: { ...b.stats, ...(d.stats || {}) }, heroes: {}, spirits: { ...(d.spirits || {}) }, spiritSeen: { ...(d.spiritSeen || {}) }, found: { ...(d.found || {}), ...(d.spirits || {}) }, monkey: { ...b.monkey, ...(d.monkey || {}) } };
    if ((d.v || 1) < 3) { for (const [from, to] of Object.entries(CARRY)) if (old[from] && old[from].unlocked) { out.spirits[to] = true; old[to] = { ...old[from], palette: 0, owned: [0] }; } out.selected = 'monkey'; out.form = 'monkey'; out.quick = out.spirits.threadrunner ? 'threadrunner' : null; out.v = 3; }
    for (const id of FORM_IDS) out.heroes[id] = { ...blankHero(id), ...(old[id] || {}) };
    for (const id of HERO_IDS) out.heroes[id].unlocked = !!out.spirits[id]; out.heroes.monkey.unlocked = true;
    if (!HEROES[out.form] || !out.heroes[out.form].unlocked) out.form = 'monkey'; if (out.quick && !HEROES[out.quick]) out.quick = null; out.selected = out.form; // (quick is kept even if not collected: with every hero unlocked it is just your last hero)
    const keepIds = new Set(FORM_IDS); for (const it of out.items || []) if (it.hero && !keepIds.has(it.hero)) it.hero = null;
    return out;
  },
  commit() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* storage full or blocked: play on */ } this.listeners.forEach((f) => f()); },
  reset() { this.data = blankSave(); this.rollDaily(); this.commit(); },
  hero(id) { return this.data.heroes[id]; },
  /** Level-ups: returns how many levels were gained. Skill points come with each level. */
  addXp(id, amount) {
    const h = this.data.heroes[id]; if (!h) return 0; let gained = 0; h.xp += amount; this.data.stats.xp += amount;
    while (h.level < T.xp.levelCap && h.xp >= xpForLevel(h.level, T)) { h.xp -= xpForLevel(h.level, T); h.level++; h.sp++; gained++; }
    if (h.level >= T.xp.levelCap) h.xp = 0;
    return gained;
  },
  xpNeeded(id) { const h = this.data.heroes[id]; return h.level >= T.xp.levelCap ? 1 : xpForLevel(h.level, T); },
  spendSkill(id, skillId) {
    const h = this.data.heroes[id], def = HEROES[id].skills.find((s) => s.id === skillId); if (!def) return 'no such skill';
    const rank = h.skills[skillId] || 0;
    if (rank >= def.max) return 'Already maxed';
    if (def.req.some((r) => !(h.skills[r] > 0))) return 'Needs the skill before it first';
    if (h.sp < def.cost) return `Needs ${def.cost} skill point${def.cost > 1 ? 's' : ''}`;
    const chips = skillChips(def, rank); if (this.data.credits < chips) return `Needs ${chips} chips`;
    h.sp -= def.cost; this.data.credits -= chips; h.skills[skillId] = rank + 1; this.commit(); return null;
  },
  /** Refunds every skill point and every chip spent on this hero's skills. */
  respec(id) { const h = this.data.heroes[id]; let back = 0, chips = 0; for (const s of HEROES[id].skills) { const r = h.skills[s.id] || 0; back += r * s.cost; for (let k = 0; k < r; k++) chips += skillChips(s, k); } h.skills = {}; h.sp += back; this.data.credits += chips; this.commit(); return chips; },
  /** You picked a spirit up (it stops appearing where it came from, and waits for you at the HQ if you don't carry it home). */
  findSpirit(id) { if (!HEROES[id] || id === 'monkey' || this.data.found[id]) return false; this.data.found[id] = true; this.commit(); return true; },
  /** Found but not yet placed in the shrine. */
  unplaced() { return HERO_IDS.filter((id) => this.data.found[id] && !this.data.spirits[id]); },
  /** A hero spirit was placed in its shrine socket: the hero joins your collection (true if it is new). */
  collectSpirit(id) { if (!HEROES[id] || id === 'monkey' || this.data.spirits[id]) return false; this.data.found[id] = true; this.data.spirits[id] = true; this.data.heroes[id].unlocked = true; if (!this.data.quick) this.data.quick = id; this.bump('spirits'); this.commit(); return true; },
  collected() { return HERO_IDS.filter((id) => this.data.spirits[id]); },
  /** Unlocked = collected (or every hero in test mode). */
  isUnlocked(id, all) { return id === 'monkey' || !!this.data.spirits[id] || !!all; },
  buyPalette(id, i) { const h = this.data.heroes[id], p = HEROES[id].palettes[i]; if (h.owned.includes(i)) { h.palette = i; this.commit(); return null; } if (this.data.credits < p.cost) return `Needs ${p.cost} chips`; this.data.credits -= p.cost; h.owned.push(i); h.palette = i; this.commit(); return null; },
  addItem(item) { item.id = this.data.nextItemId++; this.data.items.push(item); if (this.data.items.length > 60) { const keep = new Set(Object.values(this.data.heroes).flatMap((h) => h.equip)); const i = this.data.items.findIndex((x) => !keep.has(x.id)); if (i >= 0) this.data.items.splice(i, 1); } return item; },
  item(id) { return this.data.items.find((i) => i.id === id) || null; },
  equip(heroId, slot, itemId) { const h = this.data.heroes[heroId]; for (const o of Object.values(this.data.heroes)) { const k = o.equip.indexOf(itemId); if (k >= 0 && itemId != null) o.equip[k] = null; } h.equip[slot] = itemId; this.commit(); },
  rollDaily() {
    const k = dayKey(); if (this.data.daily && this.data.daily.key === k) return;
    // Seeded by the date so everybody (and every device) sees the same three tasks that day.
    let s = 0; for (const ch of k) s = (s * 31 + ch.charCodeAt(0)) >>> 0; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const pool = [
      { type: 'kills', text: 'Defeat {n} enemies', n: [15, 30], reward: 120 }, { type: 'missions', text: 'Complete {n} missions', n: [1, 2], reward: 180 },
      { type: 'distance', text: 'Travel {n} m through the city', n: [1500, 3500], reward: 100 }, { type: 'brutes', text: 'Defeat {n} Brutes', n: [2, 4], reward: 160 },
      { type: 'xp', text: 'Earn {n} XP', n: [300, 700], reward: 140 }, { type: 'drones', text: 'Shoot down {n} gloomwings', n: [8, 16], reward: 110 },
    ];
    const picks = []; while (picks.length < 3) { const p = pool[Math.floor(r() * pool.length)]; if (!picks.includes(p)) picks.push(p); }
    this.data.daily = { key: k, tasks: picks.map((p) => { const n = Math.round(p.n[0] + (p.n[1] - p.n[0]) * r()); return { type: p.type, target: n, text: p.text.replace('{n}', n), reward: p.reward, base: this.data.stats[p.type] || 0, done: false, claimed: false }; }) };
    this.commit();
  },
  dailyProgress(t) { return Math.max(0, Math.min(t.target, Math.floor((this.data.stats[t.type] || 0) - t.base))); },
  claimDaily(i) { const t = this.data.daily.tasks[i]; if (!t || t.claimed || this.dailyProgress(t) < t.target) return false; t.claimed = true; this.data.credits += t.reward; this.commit(); return true; },
  /** Chips to unlock a hero without its spirit (by rarity). */
  heroPrice(id) { const sp = HEROES[id] && HEROES[id].spirit; return HERO_PRICES[sp ? sp.rarity : 'common'] || 3000; },
  /** Unlock a hero with chips: null when it worked, else why not. */
  buyHero(id) { if (!HEROES[id] || id === 'monkey') return 'Not a hero'; if (this.data.spirits[id]) return 'Already yours'; const c = this.heroPrice(id); if (this.data.credits < c) return `Needs ${c} chips`; this.data.credits -= c; this.collectSpirit(id); this.bump('heroesBought'); this.commit(); return null; },
  /** Redeem a gift code: { ok, msg, chips }. */
  redeem(raw) {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!code) return { ok: false, msg: 'Type a code first' };
    const c = GIFT_CODES[code]; if (!c) return { ok: false, msg: `"${code}" is not a code` };
    this.data.codes = this.data.codes || {}; if (this.data.codes[code]) return { ok: false, msg: 'You already used that code' };
    this.data.codes[code] = true; this.data.credits += c.chips; this.commit(); return { ok: true, msg: `${c.text}  +${c.chips} chips`, chips: c.chips };
  },
  /** Hero mastery level (0..MASTERY.max) from the defeats made as that hero. */
  mastery(id) { const h = this.data.heroes[id]; return h ? Math.min(MASTERY.max, Math.floor((h.mk || 0) / MASTERY.kills)) : 0; },
  /** One more defeat as this hero. Returns the new mastery level when it just went up, else 0. */
  masteryKill(id) { const h = this.data.heroes[id]; if (!h) return 0; const before = this.mastery(id); h.mk = (h.mk || 0) + 1; const now = this.mastery(id); return now > before ? now : 0; },
  bump(stat, n = 1) { this.data.stats[stat] = (this.data.stats[stat] || 0) + n; },
};
