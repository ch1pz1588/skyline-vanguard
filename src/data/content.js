// Missions, achievements, items and cosmetics. Pure data: adding a mission = add an entry here and handle its `kind` in game/missions.js.
/** Activities: optional things to do in the open world. Each has a place (at: x, z; y is the ground there unless given) and someone
 *  (or something) there that offers it. Walk up and accept, or ignore it and keep exploring. Nothing here is a level to load. */
import { CITY_ONLY } from '../config/tuning.js';
import { LANDMARKS } from '../world/citygen.js';
export const MISSIONS = [
  { id: 'training', name: 'Training Gym', kind: 'training', diff: 0, minLevel: 1, credits: 150, xp: 200, at: [-1.7, -0.6], y: 130, giver: 'Coach Vega', region: 'city', blurb: 'Swing on bars, bounce on pads, climb the tower and test your powers on target dummies. Unlimited energy; your ultimate stays charged.' },
  { id: 'patrol', name: 'City Patrol', kind: 'patrol', diff: 1, minLevel: 1, credits: 120, xp: 160, at: [36, 66], giver: 'Officer Reyes', region: 'city', blurb: 'Demons break through all over the city: imp packs, gloomwing swarms, a brute on the loose. Stop three attacks.' },
  { id: 'bank', name: 'Bank Heist', kind: 'heist', diff: 2, minLevel: 1, credits: 260, xp: 320, at: [-108, -60], giver: 'Bank Manager Holt', region: 'city', blurb: 'A pack of imps is looting Meridian Trust Bank, on the street and the roof. Clear them out.' },
  // 0.24: two more city missions. count: demons to defeat. waves / relayHp: the defence.
  { id: 'purge', name: 'Demon Purge', kind: 'eliminate', diff: 2, minLevel: 1, credits: 300, xp: 380, at: [108, -108], site: [180, -180], count: 14, giver: 'Captain Ishii', region: 'city', blurb: 'A demon nest has opened two blocks east of here. Follow the red beam there and defeat fourteen demons.' }, // (at: where the captain stands; site: where the fight is)
  { id: 'relay', name: 'Hold the Relay', kind: 'defend', diff: 3, minLevel: 2, credits: 420, xp: 520, at: [-36, 252], waves: 4, relayHp: 100, giver: 'Engineer Tala', region: 'city', blurb: 'The city signal relay is under attack. Four waves of demons are coming for it: stop them before they tear it down.' },
  { id: 'swarm', name: 'Gloomwing Swarm', kind: 'survival', diff: 3, minLevel: 3, credits: 380, xp: 480, at: [108, -36], giver: 'Midtown Watch', region: 'city', blurb: 'Five waves of gloomwings pour out over Midtown. Hold out.' },
  { id: 'hostage', name: 'Cargo Yard Rescue', kind: 'rescue', diff: 3, minLevel: 4, credits: 420, xp: 520, at: [-180, 132], giver: 'Dock Chief Ama', region: 'city', blurb: 'Demons hold three hostages at Harbor Cargo Yard. Beat the demons, then free each hostage.' },
  // 0.27.3: two boss quests in the city (enemies/bosses.js). at: where the quest giver stands; site: where the boss is; boss: its enemy kind
  { id: 'warlord', name: 'The Wall-Breaker', kind: 'boss', boss: 'warlord', bossName: 'Kragmaw the Wall-Breaker', diff: 4, minLevel: 1, credits: 900, xp: 1100, at: [-108, -180], site: [-252, -252], giver: 'Sergeant Duarte', region: 'city', blurb: 'A horned giant is knocking the north-west corner of the city flat. He warns before every blow: watch the rings on the street, stay out of them, and step aside when he lowers his head to charge.' },
  { id: 'matron', name: 'The Hex Matron', kind: 'boss', boss: 'matron', bossName: 'the Hex Matron', diff: 4, minLevel: 1, credits: 900, xp: 1100, at: [36, -180], site: [36, -252], giver: 'Archivist Noor', region: 'city', blurb: 'A masked caster drifts over the north road and will not let anyone near. Her orbs flare before each spell: a fan of bolts, a ring to jump, or slow seekers. Close the distance and she blinks away.' },
  // 0.28: eight more quests in the city. Two ordinary ones, a quest that sends you right across the map, three hard ones (hard: true: tougher
  // demons, more of them, more waves) and two new boss quests. Rewards are the existing chips and XP.
  { id: 'sweep', name: 'Shuffler Sweep', kind: 'eliminate', diff: 1, minLevel: 1, credits: 180, xp: 240, at: [180, 36], site: [252, 108], count: 10, easy: true, giver: 'Shopkeeper Lin', region: 'city', blurb: 'Shufflers have wandered into the east shops. They are slow and weak: a good first job. Follow the red beam and clear out ten.' },
  { id: 'market', name: 'Night Market Raid', kind: 'eliminate', diff: 2, minLevel: 1, credits: 320, xp: 400, at: [-180, -36], site: [-252, 36], count: 18, giver: 'Stallholder Bex', region: 'city', blurb: 'Demons are turning over the market on the west side. Follow the red beam and defeat eighteen.' },
  { id: 'crosstown', name: 'Cross-Town Emergency', kind: 'tour', diff: 3, minLevel: 2, credits: 560, xp: 700, at: [36, 180], sites: [[180, 252], [252, -36], [-180, -252], [-252, 108]], giver: 'Dispatcher Rao', region: 'city', blurb: 'Four calls at once, at four corners of the city. Go to each beam in turn and clear the demons there. Each stop is worse than the last.' },
  { id: 'deepnest', name: 'The Deep Nest', kind: 'eliminate', diff: 5, minLevel: 4, hard: true, credits: 820, xp: 1020, at: [252, -108], site: [252, -252], count: 30, giver: 'Scout Imani', region: 'city', blurb: 'HARD. The biggest nest yet, in the north-east corner: brutes, ramhorns and hexers, thirty in all, up to seven at a time.' },
  { id: 'lastsignal', name: 'Last Signal', kind: 'defend', diff: 5, minLevel: 4, hard: true, credits: 860, xp: 1060, at: [-252, 180], waves: 7, relayHp: 80, giver: 'Engineer Pau', region: 'city', blurb: 'HARD. The last working relay, already damaged. Seven waves are coming for it, with ramhorns from the third and brutes from the fifth.' },
  { id: 'blacksky', name: 'Black Sky', kind: 'survival', diff: 5, minLevel: 5, hard: true, waves: 8, credits: 820, xp: 1020, at: [180, 180], giver: 'Rooftop Watch', region: 'city', blurb: 'HARD. Eight waves from above and below, bigger each time. Hold out.' },
  { id: 'hexqueen', name: 'Queen of Hexes', kind: 'boss', boss: 'matron', bossName: 'the Hex Matron and her court', diff: 5, minLevel: 4, hard: true, lvlUp: 2, escorts: ['hexer', 'hexer', 'drone', 'drone', 'drone'], credits: 1300, xp: 1600, at: [108, 108], site: [108, 180], giver: 'Archivist Noor', region: 'city', blurb: 'HARD BOSS. The Hex Matron is back, stronger, and she has brought hexers and gloomwings with her.' },
  { id: 'twins', name: 'Twin Calamity', kind: 'boss', boss: 'warlord', second: 'matron', bossName: 'Kragmaw and the Hex Matron', diff: 6, minLevel: 5, hard: true, lvlUp: 1, credits: 1900, xp: 2300, at: [-36, -108], site: [-108, 252], giver: 'Commander Voss', region: 'city', blurb: 'HARD BOSS. Both of them, at once, in the south-west. One on the ground, one in the air. Bring friends.' },
  { id: 'titan', name: 'The Sleeper in the Foundry', kind: 'boss', diff: 5, minLevel: 6, credits: 1200, xp: 1600, at: [814, 120], giver: 'A sealed gate', region: 'volcano', hidden: true, blurb: 'Something huge sleeps behind this gate on Mount Cinder. Wake it and fight the three-phase Foundry Titan.' },
  { id: 'labdefense', name: 'Defend the Lab', kind: 'survival', diff: 3, minLevel: 2, credits: 400, xp: 500, at: [712, -676], giver: 'Dr. Okafor', region: 'lab', blurb: 'Gloomwings are swarming Helix Research Campus. Hold them off for five waves.' },
  { id: 'icepeak', name: 'Frostfang Summit Run', kind: 'race', diff: 2, minLevel: 1, credits: 300, xp: 380, at: [-12, -1048], giver: 'Mountain Guide Sora', region: 'ice', time: 240, blurb: 'Climb to the highest peak through the glowing rings before time runs out. Hands, bars, flight: anything goes.' },
  { id: 'alienhunt', name: 'Crystal Core Hunt', kind: 'collect', diff: 2, minLevel: 1, credits: 320, xp: 400, at: [628, 744], giver: 'Xeno-researcher Pell', region: 'alien', time: 300, blurb: 'Six glowing cores fell around the crash site. Gravity is weak here: jump high and grab them all.' },
  { id: 'undervault', name: 'Vault Breach', kind: 'clear', diff: 3, minLevel: 3, credits: 450, xp: 540, at: [-648, 548], giver: 'Agent Kade', region: 'under', blurb: 'Demons have taken over the Undervault. Go down the ramp and clear every hall.' },
  { id: 'veilrift', name: 'Close the Rifts', kind: 'survival', diff: 4, minLevel: 4, credits: 600, xp: 760, at: [6008, 10], y: 300, giver: 'The Watcher', region: 'dimension', blurb: 'Demons pour out of rifts in The Veil. Survive five waves on the islands.' },
];
// city only (0.17): the missions out in the regions are gone, and the Titan's sealed gate is at Foundry Plaza in the city
if (CITY_ONLY) for (let i = MISSIONS.length - 1; i >= 0; i--) { const m = MISSIONS[i]; if (m.id === 'titan') { m.at = [LANDMARKS.foundry.x, LANDMARKS.foundry.z]; m.region = 'city'; } else if (m.region !== 'city') MISSIONS.splice(i, 1); }
export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export const ACHIEVEMENTS = [
  { id: 'spirit1', name: 'Spirit Seeker', text: 'Find your first hero spirit', stat: 'spirits', target: 1, reward: 100 },
  { id: 'spirit6', name: 'Full Roster', text: 'Find all six hero spirits', stat: 'spirits', target: 6, reward: 1000 },
  { id: 'shift', name: 'Shapeshifter', text: 'Transform 25 times', stat: 'transforms', target: 25, reward: 200 },
  { id: 'first', name: 'First Blood', text: 'Defeat your first demon', stat: 'kills', target: 1, reward: 50 },
  { id: 'k50', name: 'Demon Hunter', text: 'Defeat 50 demons', stat: 'kills', target: 50, reward: 150 },
  { id: 'k250', name: 'Street Legend', text: 'Defeat 250 demons', stat: 'kills', target: 250, reward: 500 },
  { id: 'drone20', name: 'Skeet Shooter', text: 'Shoot down 20 gloomwings', stat: 'drones', target: 20, reward: 150 },
  { id: 'brute5', name: 'Giant Slayer', text: 'Defeat 5 brutes', stat: 'brutes', target: 5, reward: 250 },
  { id: 'dist5k', name: 'Skyline Runner', text: 'Travel 5,000 m through the city', stat: 'distance', target: 5000, reward: 200 },
  { id: 'dist50k', name: 'Marathon Hero', text: 'Travel 50,000 m through the city', stat: 'distance', target: 50000, reward: 800 },
  { id: 'miss1', name: 'On Duty', text: 'Complete a mission', stat: 'missions', target: 1, reward: 100 },
  { id: 'miss10', name: 'Dedicated', text: 'Complete 10 missions', stat: 'missions', target: 10, reward: 600 },
  { id: 'boss1', name: 'Titan Toppler', text: 'Defeat the Foundry Titan', stat: 'bosses', target: 1, reward: 1000 },
  { id: 'bounce50', name: 'Bounce House', text: 'Bounce off pads 50 times', stat: 'bounces', target: 50, reward: 150 },
  { id: 'bars50', name: 'Bar Star', text: 'Swing from a bar and fly 50 times', stat: 'barSwings', target: 50, reward: 200 },
  { id: 'trained', name: 'Graduate', text: 'Finish every Training Gym task', stat: 'trainings', target: 1, reward: 150 },
  { id: 'swing', name: 'Web Slinger', text: 'Attach 100 filaments', stat: 'swings', target: 100, reward: 200 },
  { id: 'take10', name: 'Shadow Work', text: 'Take down 10 enemies silently', stat: 'takedowns', target: 10, reward: 300 },
  { id: 'xp5k', name: 'Experienced', text: 'Earn 5,000 XP', stat: 'xp', target: 5000, reward: 400 },
];

// Equipment: two slots per hero. `mods` use the same keys as skill mods plus dmg / hp / energy / speed / cdr.
export const RARITY = [
  { id: 'common', name: 'Common', color: 0xb8c0d0, mul: 1, w: 60 }, { id: 'rare', name: 'Rare', color: 0x4ea3ff, mul: 1.6, w: 28 },
  { id: 'epic', name: 'Epic', color: 0xb35cff, mul: 2.3, w: 10 }, { id: 'legend', name: 'Legendary', color: 0xffb02e, mul: 3.2, w: 2 },
];
export const ITEM_TEMPLATES = [
  { slot: 0, name: 'Power Core', mods: { eDmg: 0.06 } }, { slot: 0, name: 'Plating Core', mods: { eHp: 0.08 } },
  { slot: 0, name: 'Capacitor Core', mods: { eEnergy: 0.08 } }, { slot: 1, name: 'Servo Module', mods: { eSpeed: 0.04 } },
  { slot: 1, name: 'Cooling Module', mods: { eCdr: 0.05 } }, { slot: 1, name: 'Overclock Module', mods: { eDmg: 0.04, eSpeed: 0.02 } },
];
export const SLOT_NAMES = ['Core', 'Module'];
const MOD_NAMES = { eDmg: 'damage', eHp: 'health', eEnergy: 'energy', eSpeed: 'speed', eCdr: 'cooldown speed' };
export const modText = (mods) => Object.entries(mods).map(([k, v]) => `+${Math.round(v * 100)}% ${MOD_NAMES[k] || k}`).join('  ');

export function rollItem(rng, bonusTier = 0, minRarity = 0) {
  const rolls = RARITY.map((r, i) => r.w * (i >= 2 ? 1 + bonusTier * 1.5 : 1)); const tot = rolls.reduce((a, b) => a + b, 0); let x = rng() * tot, ri = 0;
  for (; ri < RARITY.length - 1; ri++) { if (x < rolls[ri]) break; x -= rolls[ri]; }
  ri = Math.max(ri, minRarity); const t = ITEM_TEMPLATES[Math.floor(rng() * ITEM_TEMPLATES.length)], r = RARITY[ri];
  const mods = {}; for (const k in t.mods) mods[k] = +(t.mods[k] * r.mul).toFixed(3);
  return { slot: t.slot, name: `${r.name} ${t.name}`, rarity: ri, mods };
}

/** Gift codes (typed on the HQ console's Codes tab). Each one works once per save. */
export const GIFT_CODES = {
  SKYLINE: { chips: 500, text: 'Welcome to Skyline City!' },
  DEMONHUNTER: { chips: 750, text: 'Happy hunting.' },
  MONKEYBUSINESS: { chips: 300, text: 'Ook ook!' },
  CRYSTALCLEAR: { chips: 400, text: 'Go and mine some more.' },
  VANGUARD10K: { chips: 10000, text: 'Tester pack: 10,000 chips.' },
};
/** Hero mastery: every MASTERY.kills defeats as a hero raises its mastery (up to MASTERY.max); each level adds MASTERY.dmg damage. */
export const MASTERY = { kills: 25, max: 10, dmg: 0.02 };
/** Chips to unlock a hero straight away from the Collection tab (instead of finding its spirit), by the spirit's rarity. */
export const HERO_PRICES = { common: 1000, rare: 2500, epic: 4000, legendary: 6000, mythic: 9000, secret: 12000 };
/** Treasure chests hidden around the world: chips inside, by where the chest is (harder to reach = more). */
export const CHEST_CHIPS = { city: 150, roof: 250, region: 300 };
