// The roster: the monkey (everyone's starting form) and six superheroes you unlock by finding their spirits in the city.
// Threadrunner and Aetherion are hand-written classes; the others are KitHeroes (heroes/kithero.js) with their own subclasses
// for the parts that make them unique (hammer flight, shield arm, rage, lunges). Skill node `mods` are summed per rank into numbers
// the hero code reads with `this.mod('key')`. Costumes are original designs; `look` is read by heroes/rig.js (see heroes/avatar.js).
import { describe } from '../heroes/abilities.js';

const kitSkills = (s1, s2, s3, ult, extra = {}) => [
  { id: 'pow', name: extra.pow || 'Raw Power', desc: '+8% damage with everything per rank.', max: 3, cost: 1, req: [], mods: { dmg: 0.08 }, x: 0, y: 0 },
  { id: 's1', name: s1 + '+', desc: `+15% ${s1} power per rank.`, max: 3, cost: 1, req: ['pow'], mods: { s1: 0.15 }, x: 1, y: 0 },
  { id: 's2', name: s2 + '+', desc: `+15% ${s2} power per rank.`, max: 3, cost: 1, req: ['pow'], mods: { s2: 0.15 }, x: 2, y: 0 },
  { id: 'tough', name: extra.tough || 'Toughness', desc: '+8% maximum health per rank.', max: 3, cost: 1, req: [], mods: { hp: 0.08 }, x: 0, y: 1 },
  { id: 's3', name: s3 + '+', desc: `+15% ${s3} power per rank.`, max: 3, cost: 1, req: ['tough'], mods: { s3: 0.15 }, x: 1, y: 1 },
  { id: 'move', name: extra.move || 'Mobility', desc: '+8% movement power per rank.', max: 3, cost: 1, req: ['tough'], mods: { move: 0.08 }, x: 2, y: 1 },
  { id: 'focus', name: 'Focus', desc: '+10% faster cooldowns and +15 energy per rank.', max: 3, cost: 1, req: [], mods: { cdr: 0.1, energy: 15 }, x: 0, y: 2 },
  { id: 'ult', name: ult + '+', desc: `+20% ${ult} power and faster charge per rank.`, max: 2, cost: 2, req: ['focus'], mods: { ult: 0.2, charge: 0.1 }, x: 1, y: 2 },
];
const pal = (name, suit, trim, glow, cost) => ({ name, suit, trim, glow, cost });
/** 0.28: a tree for each of the seven new heroes: the shared spine (damage, health, the three moves, focus, the ultimate) with two skills only that hero has. */
const sevenSkills = (n, u1, u2) => { const k = kitSkills(n[0], n[1], n[2], n[3]); k[5] = { ...u1, max: 3, cost: 1, req: ['tough'], x: 2, y: 1 }; k.push({ ...u2, max: 2, cost: 2, req: ['ult'], x: 2, y: 2 }); return k; };

export const HEROES = {
  monkey: {
    id: 'monkey', name: 'Monkey', title: 'Your starting form', form: true, noUlt: true, role: 'Explorer', look: '', colors: { suit: 0x6b4226, trim: 0xe8bf95, glow: 0xffd24a },
    blurb: 'Pure hand-powered movement: push off the ground and walls, climb anything, fling yourself across rooftops. The monkey has no powers of its own: find hero spirits, set them in the shrine, then hold one and pull the trigger to become that hero.',
    stats: { hp: 90, energy: 90, dmg: 0.8 },
    move: { kit: 'none' }, basic: { t: 'fists', melee: 1.1, dmg: 24 },
    s: [], // (0.13: the monkey's Banana Toss, Hoot, Chest Pound and Jungle Fury are gone. A, B and X do nothing, as on the monkey this game is modelled on)
    u: { n: '', t: 'none' }, p: { n: 'Nimble', t: 'fleet' },
    controls: ['Gorilla Tag movement: push the ground back to run, push down fast to jump, stroke down walls to climb', 'Grip: your last three fingers close. Trigger: your pointing finger closes. Thumb on a button: your thumb closes', 'Swing a fist into an enemy to punch', 'A, B, X: nothing', 'Y: the hero tablet (your collection and every hero\'s controls)', 'Hold a spirit from the shrine (grip) and pull that hand\'s trigger: become that hero', 'Passive Nimble: hand pushes 15% stronger'],
    palettes: [pal('Monkey', 0x6b4226, 0xe8bf95, 0xffd24a, 0)], skills: kitSkills('', '', '', '', { move: 'Long Arms' }).filter((k) => !['s1', 's2', 's3', 'ult'].includes(k.id)),
  },
  threadrunner: {
    id: 'threadrunner', name: 'Threadrunner', title: 'The Rooftop Courier', bespoke: true, noButtons: true, role: 'Swinger / Crowd control', align: 'hero', // (Webrunner's kit: everything on triggers and grips)
    look: 'runner cape:scarf emb:knot glove:spools pat:3 lines bulk:0.95', colors: { suit: 0x22262e, trim: 0x3fe0b0, glow: 0x9ffff0 },
    blurb: 'A parkour courier with thread launchers on both wrists. Swing between towers, grip and climb any wall, and tie enemies down before they know you are there.',
    stats: { hp: 105, energy: 110, dmg: 1 }, spirit: { rarity: 'common', source: 'world', hint: 'On the HQ rooftop, by the launch pad', note: 0 },
    controls: ['Web Shooters: grip (either hand). A web flies at that hand\'s crosshair; hold to keep firing. Each hit puts a web mark on the enemy (up to 3) and fills your Combo charge', 'Web Traversal: trigger (either hand). A web line goes to what that hand\'s crosshair is on; swing on it and let go of the trigger to let go. Two lines are better than one',
      'Pull: with a line out, squeeze that hand\'s grip and pull. On a building you reel yourself in; on an enemy you zip into it and its web marks (and marks on enemies near it) go off. A fuller Combo charge makes that blast bigger',
      "Spider's Domain (ultimate): when the meter is full, click the grip on both controllers. Webs fly out in every direction: every enemy within 16 m is trapped (cannot move for 4 s). For 8 s a zip into a trapped enemy does double damage", 'Web Slam: if a crosshair was on an enemy when you started the Domain you are locked in on it at once (else click both grips on a trapped enemy, once per Domain): swing your arms up to lift it and down hard to slam it, up to 5 times (3 on a boss)', 'Web marks slow an enemy more with each one (20%, 35%, 50%). Zips in a row, within 2.5 s of each other, hit 25% harder each (up to four)', 'A hand touching a wall grips the wall (hang on and pull yourself up); it does not shoot', 'Passive Thread Sense: shots about to hit you buzz your hands and hit softer'],
    palettes: [pal('Courier', 0x22262e, 0x3fe0b0, 0x9ffff0, 0), pal('Dusk', 0x2b1f3d, 0xff9f43, 0xffd29a, 400), pal('Arctic', 0xdfe7ef, 0x2f6fd6, 0x9fd0ff, 700), pal('Neon Night', 0x101014, 0xff3fb4, 0xff9ce0, 1100)],
    skills: [
      { id: 'reach', name: 'Long Reach', desc: '+12 m line range per rank.', max: 3, cost: 1, req: [], mods: { range: 12 }, x: 0, y: 0 },
      { id: 'momentum', name: 'Momentum', desc: '+10% reel speed and release boost per rank.', max: 3, cost: 1, req: ['reach'], mods: { reel: 0.1 }, x: 1, y: 0 },
      { id: 'slingshot', name: 'Slingshot', desc: 'Letting go at the bottom of a swing launches you harder.', max: 2, cost: 2, req: ['momentum'], mods: { boost: 0.05 }, x: 2, y: 0 },
      { id: 'sense', name: 'Sharper Sense', desc: 'Thread Sense warns earlier and softens warned hits by 10% more per rank.', max: 2, cost: 1, req: [], mods: { sense: 1 }, x: 0, y: 1 },
      { id: 'aerial', name: 'Aerial Combo', desc: '+18% zip-kick and web-shot damage in the air per rank.', max: 3, cost: 1, req: ['sense'], mods: { aerial: 0.18 }, x: 1, y: 1 },
      { id: 'burst', name: 'Chain Reaction', desc: '+25% reach and damage when web marks go off, per rank.', max: 2, cost: 2, req: ['aerial'], mods: { burst: 0.25 }, x: 2, y: 1 },
      { id: 'strong', name: 'Iron Web', desc: '+30% Web Slam damage per rank.', max: 3, cost: 1, req: [], mods: { throw: 0.3 }, x: 0, y: 2 },
      { id: 'charge', name: 'Hero Charge', desc: '+20% ultimate meter gain per rank.', max: 3, cost: 2, req: ['strong'], mods: { charge: 0.2 }, x: 1, y: 2 },
    ],
  },
  aetherion: {
    id: 'aetherion', name: 'Aetherion', title: 'The Sky Engine', bespoke: true, noButtons: true, hud: 'visor', role: 'Flier / Ranged', align: 'hero', // (his whole kit is on the grips and triggers)
    look: 'aether model:aetherion emb:none glove:disc gsuit:1 glovec:5a0d12 bulk:1.3 hands:1.25', colors: { suit: 0xc41e2a, trim: 0xd9dfe8, glow: 0x38b6ff }, // 0.25: his body is the player's own model (assets/aetherion.glb): a red and silver armoured bust with blue lights. Before: 'aether sh:lasers emb:hexcore glove:disc gsuit:1 pat:4 lines bulk:1.15 hands:1.4'
    blurb: 'A legless armoured flier with an energy cannon in each hand. Boost into the sky, hover on palm thrusters and finish with a storm of homing missiles.',
    stats: { hp: 120, energy: 420, dmg: 1 }, spirit: { rarity: 'epic', source: 'secret', hint: 'Hidden on the roof of the tallest tower in Luma Heights, to the east', note: 4 },
    controls: ['Repulsor Blasts: trigger (either hand) fires that hand\'s palm cannon (hold to keep firing). Each hand has its own crosshair, which only you see', 'In the air every shot is three bolts instead of one', 'Repulsor Blasts fire 30% faster and hit 15% harder in the air', 'Grip, then Trigger on one hand: Repulsor Flight (charges, then launches you up). Do it again in the air and the boost throws you forward, the way you are looking', 'Landing after a flight sends out a small energy shockwave', 'Hold Grip in the air after a boost: Hover (uses the energy bar; it refills on the ground or after a pause)',
      'Missile Barrage (ultimate): put your hands close together, hold both grips and both triggers; the big crosshair charges, and when it turns red, thrust both hands forward', 'Passive: energy refills fast on the ground'],
    palettes: [pal('Crimson', 0xc41e2a, 0xd9dfe8, 0x38b6ff, 0)], // (0.25: one palette, as with the other heroes whose body is a painted model; the three recolours could not repaint it)
    skills: [
      { id: 'dmg', name: 'Overcharged Cannons', desc: '+12% cannon damage per rank.', max: 4, cost: 1, req: [], mods: { bolt: 0.12 }, x: 0, y: 0 },
      { id: 'rate', name: 'Rapid Cycle', desc: '+10% fire rate per rank.', max: 3, cost: 1, req: ['dmg'], mods: { rate: 0.1 }, x: 1, y: 0 },
      { id: 'laser', name: 'Quick Charge', desc: 'The boost charges 15% faster per rank.', max: 3, cost: 2, req: ['rate'], mods: { charge: 0.15 }, x: 2, y: 0 },
      { id: 'thrust', name: 'Bigger Boost', desc: '+10% boost height per rank.', max: 3, cost: 1, req: [], mods: { speed: 0.1 }, x: 0, y: 1 },
      { id: 'core', name: 'Bigger Core', desc: '+20 maximum energy per rank.', max: 3, cost: 1, req: ['thrust'], mods: { energy: 20 }, x: 1, y: 1 },
      { id: 'missiles', name: 'Efficient Hover', desc: 'Hovering uses 15% less energy per rank.', max: 2, cost: 2, req: ['core'], mods: { hoverEff: 0.15 }, x: 2, y: 1 },
      { id: 'plate', name: 'Reinforced Frame', desc: '-8% damage taken per rank.', max: 3, cost: 1, req: [], mods: { armor: 0.08 }, x: 0, y: 2 },
      { id: 'lance', name: 'Longer Barrage', desc: '+0.8 s Missile Barrage per rank.', max: 2, cost: 2, req: ['plate'], mods: { lance: 0.8 }, x: 1, y: 2 },
    ],
  },
  tempestforge: {
    id: 'tempestforge', name: 'Tempest Forge', title: 'The Storm Smith', noButtons: true, role: 'Brawler / Storm', align: 'hero', // (the Thunderlord kit: grips, hand motion, Y and B)
    look: 'storm model:tempestforge cape:tattered capec:c91f26 sh:fur emb:none glove:plate glovec:131b3a fur:c6c2b8 pat:5 held:hammer bulk:1.3', colors: { suit: 0x122150, trim: 0x7a5c2a, glow: 0x49c0ff }, // (glovec and trim: the navy and bronze read off the model's own texture by the importer, darkened to come out the same once lit) // after the player's own model: navy armour with bronze trim and glowing seams, a winged helm, a red cape trimmed with white fur
    blurb: 'A smith who forged a hammer out of a thunderhead. Swing it, throw it, fly with it, crash down in Ragnarok, or become the storm.',
    stats: { hp: 130, energy: 120, dmg: 1 }, spirit: { rarity: 'mythic', source: 'event', hint: 'Only during a thunderstorm: it crackles above the highest spire. Storms roll in during Free Roam once you own three spirits', note: 5 },
    move: { kit: 'none', loco: { jumpMul: 1.25, maxJump: 8.5 } }, basic: { t: 'hammer', dmg: 40, speed: 31, range: 34, melee: 2.0, el: 'lightning' }, // (a heavy hammer: slower through the air, harder when it lands)
    s: [], u: { n: 'Ragnarok', t: 'lslam', el: 'lightning' }, u2: { n: 'Transformation' }, p: { n: 'Lightning Charge', t: 'charged' },
    controls: ['Mjolnir: squeeze the left or right grip and the hammer appears in that hand. Keep squeezing to hold it', 'Let go of the grip: the hammer leaves your hand the way your arm was moving. Hold still and it drops; swing your arm and let go, and you throw it. It lies where it lands', 'Squeeze a grip and HOLD it: the hammer flies into that hand from wherever it lies. Only click the grip and it flies past and falls', 'A trigger without the hammer does nothing', 'Hammer Swing: swing it into enemies; the head does the damage', 'Stormbreaker: hold the trigger of the hammer hand and the hammer twirls for as long as you hold it. While it twirls you can throw it, fly, or use the ultimate',
      'Hammer Throw: hold the trigger until the hammer has spun up (a click is not enough), then let go of the grip. It is flung hard where it points; you need not move your arm. It hits about twice as hard as a swing', 'A thrown hammer lies where it lands for as long as you like. Thrown at nothing, it is gone after about 70 m, and the next grip makes it appear in your hand', 'Squeeze a grip to call it back at any moment, even in mid-air. It hits what is in its way coming back too, so an enemy can be hit twice', 'Flight: spin the hammer up as for a throw (hold the trigger), then make the throw but do NOT let go of the grip. The hammer pulls you off and you follow it', 'In flight: point your arm to steer, reach further to go faster. Bend your arm or let it hang to land. Let go of the grip and you fall. It uses energy, and ends when you run out. Ram enemies hammer first',
      'Ragnarok (ultimate): when the meter is full, twirl it and raise your arm all the way up. You shoot up into the sky; swing the hammer down to crash onto where you look: a huge lightning blast that throws enemies back and leaves a lightning field on the ground for 5 s', 'Transformation (special ultimate): when the meter is full, hold both grips and both triggers with your hands together. Storm form for 18 s, with a second hammer in your other hand',
      'Push off the ground hard: lightning launch', 'Passive Lightning Charge: each hit adds a charge (+8% damage, up to 5); a full charge chains the next hammer hit'],
    palettes: [pal('Stormguard', 0x122150, 0x7a5c2a, 0x49c0ff, 0), pal('Sky Gold', 0x4d68b4, 0xe2c33c, 0x8fd8ff, 0), pal('Iron Gale', 0x4a4e56, 0x9fb4c8, 0xd8f0ff, 400), pal('Ember Anvil', 0x3a2620, 0xff8a3d, 0xffc07a, 700), pal('Aurora', 0x1f3a36, 0x7fffd4, 0xc8ffef, 1100)],
    skills: [
      { id: 'pow', name: 'Heavier Hammer', desc: '+8% damage with everything per rank.', max: 3, cost: 1, req: [], mods: { dmg: 0.08 }, x: 0, y: 0 },
      { id: 's1', name: 'Thunder Swing', desc: '+15% hammer swing damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s1: 0.15 }, x: 1, y: 0 },
      { id: 's2', name: 'Storm Throw', desc: '+15% hammer throw damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s2: 0.15 }, x: 2, y: 0 },
      { id: 'tough', name: 'Storm Hide', desc: '+8% maximum health per rank.', max: 3, cost: 1, req: [], mods: { hp: 0.08 }, x: 0, y: 1 },
      { id: 's3', name: 'Battering Ram', desc: '+15% ram damage per rank.', max: 3, cost: 1, req: ['tough'], mods: { s3: 0.15 }, x: 1, y: 1 },
      { id: 'move', name: 'Storm Rider', desc: '+8% flight speed per rank.', max: 3, cost: 1, req: ['tough'], mods: { move: 0.08 }, x: 2, y: 1 },
      { id: 'focus', name: 'Deep Storm', desc: '+15 energy and +2 s Transformation per rank.', max: 3, cost: 1, req: [], mods: { energy: 15, form: 2 }, x: 0, y: 2 },
      { id: 'ult', name: 'Ragnarok+', desc: '+20% Ragnarok power (the blast and its field) and faster ultimate charge per rank.', max: 2, cost: 2, req: ['focus'], mods: { ult: 0.2, charge: 0.1 }, x: 1, y: 2 },
      { id: 'surge', name: 'Storm Surge', desc: 'Energy comes back 12% faster per rank.', max: 3, cost: 1, req: ['ult'], mods: { regen: 0.12 }, x: 2, y: 2 }, // (0.27.4)
    ],
  },
  earthshatter: {
    id: 'earthshatter', name: 'Gamma Breaker', title: 'The Living Quake', role: 'Tank / Destruction', align: 'hero',
    look: 'golem sh:rocks emb:quake glove:stone cracks crystals bulk:1.7 hands:1.3', colors: { suit: 0x50565e, trim: 0x30353b, glow: 0x6dff3c }, // (0.27.2: black stone, gamma-green fire in the cracks, green crystal growing out of him)
    blurb: 'A walking mountain of black stone with gamma fire burning in its cracks and crystal growing from its shoulders. Every jump cracks the street and every punch moves a car. The more he gets hit, the angrier and stronger he gets.',
    stats: { hp: 180, energy: 100, dmg: 1.05 }, spirit: { rarity: 'legendary', source: 'boss', hint: 'Sealed inside the Foundry Titan. Defeat the boss to free it', note: 2 },
    move: { kit: 'leap', loco: { jumpMul: 1.85, maxJump: 15, hist: 6 } }, basic: { t: 'none', melee: 2.0, el: 'earth' }, // (0.28: jumps further and answers sooner: the push is averaged over 6 frames, not 8)
    noButtons: true, s: [], u: { n: 'Gamma Overload', t: 'quake', el: 'earth' }, p: { n: 'Unstoppable Rage', t: 'fury' }, // (0.20: the player's names; the id and the save stay 'earthshatter')
    controls: ['Push off the ground: huge jumps. Crouch for real + both grips, then let go: giant leap', 'Crushing Fists: hold a trigger and punch; a shockwave rolls ahead of your fist. Hits build rage',
      'Gamma Clap: hold both triggers (no grips) and clap your hands together: a pressure wave ahead, harder the closer they are. A full rage meter makes it far stronger',
      'Ground Pound: grip + trigger on a hand, then slam that hand into the ground', 'Earthquake Charge: hold both grips and both triggers, raise both hands, then slam both fists down',
      'Gamma Overload (ultimate): keep holding all four until the big crosshair turns red, bring both fists together and slam down: a huge slam, then 14 s bigger, tougher and hitting harder the longer you fight',
      'Passive Unstoppable Rage: damage you deal and take builds the rage meter, up to +50% strength'],
    palettes: [pal('Gamma', 0x50565e, 0x30353b, 0x6dff3c, 0), pal('Glacier', 0x8fa8b8, 0x5d7486, 0x9fe8ff, 400), pal('Obsidian', 0x3a3644, 0x24212c, 0xb05cff, 700), pal('Sandstone', 0xb89a70, 0x8a6f4d, 0xffd36b, 1100), pal('Magma', 0x6a5e55, 0x463d37, 0xff7a2a, 300)], // (0.27.2: Gamma is his own look now; the old Magma colours are still there to buy)
    skills: [
      { id: 'pow', name: 'Heavy Hands', desc: '+8% damage with everything per rank.', max: 3, cost: 1, req: [], mods: { dmg: 0.08 }, x: 0, y: 0 },
      { id: 's1', name: 'Crushing Fists+', desc: '+15% Crushing Fists damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s1: 0.15 }, x: 1, y: 0 },
      { id: 's2', name: 'Ground Pound+', desc: '+15% Ground Pound damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s2: 0.15 }, x: 2, y: 0 },
      { id: 'tough', name: 'Bedrock', desc: '+8% maximum health per rank.', max: 3, cost: 1, req: [], mods: { hp: 0.08 }, x: 0, y: 1 },
      { id: 's3', name: 'Clap and Quake+', desc: '+15% Gamma Clap and Earthquake Charge damage per rank.', max: 3, cost: 1, req: ['tough'], mods: { s3: 0.15 }, x: 1, y: 1 },
      { id: 'move', name: 'Mighty Legs', desc: '+8% jump and leap power per rank.', max: 3, cost: 1, req: ['tough'], mods: { move: 0.08 }, x: 2, y: 1 },
      { id: 'focus', name: 'Skyfall', desc: '+15 energy per rank. What a fall adds to the Earthquake is 25% bigger per rank.', max: 3, cost: 1, req: [], mods: { energy: 15, fall: 0.25 }, x: 0, y: 2 },
      { id: 'ult', name: 'Gamma Overload+', desc: '+20% Gamma Overload slam power, +3 s of Overload, and faster ultimate charge per rank.', max: 2, cost: 2, req: ['focus'], mods: { ult: 0.2, charge: 0.1, overload: 3 }, x: 1, y: 2 },
      { id: 'toss', name: 'Fastball', desc: 'Thrown cars and rubble hit 20% harder per rank.', max: 3, cost: 1, req: ['ult'], mods: { toss: 0.2 }, x: 2, y: 2 }, // (0.27.4)
    ],
  },
  bastion: {
    id: 'bastion', name: 'Bastion Zero', title: 'The Wall That Walks', role: 'Defender / Support', align: 'hero',
    look: 'knight emb:crest glove:gauntlet pat:4 arm:shield bulk:1.2 hands:1.15', colors: { suit: 0xa4b8e2, trim: 0xc9412f, glow: 0xf4f7ff }, // after the player's own drawing
    blurb: 'A silver-blue and red guardian with a kite shield on his right arm. Hold the line, throw the shield through a crowd, vault off it over anything, and call down a lightning hammer when it counts.',
    stats: { hp: 150, energy: 110, dmg: 1 }, spirit: { rarity: 'rare', source: 'challenge', hint: 'Challenge: win the Bank Heist mission', note: 1 },
    move: { kit: 'none', loco: { jumpMul: 1.3, maxJump: 9 } }, basic: { t: 'shieldthrow', dmg: 34, speed: 34, range: 32, melee: 1.4, el: 'force' },
    s: [{ n: 'Shield Throw', t: 'ricochet', b: 'throw', dmg: 30, bounces: 5, cd: 7, cost: 20 }], // (0.24: b 'throw' is no button: the throw is the arm motion in bastion.js. The A button no longer does anything)
    u: { n: "God's Arsenal", t: 'stand' }, p: { n: 'Unbreakable', t: 'blockcharge' }, // (0.20: the player's names)
    controls: ['Push with your hands to jump; push off with the shield arm to vault higher', 'Shield Bash: right trigger and swing the shield out or forward (light, fast)', 'Shield Block: hold the right grip (big barrier; shots bounce back at double damage)',
      'Shield Rush: right grip + right trigger, then thrust the shield forward', "God's Arsenal (ultimate): hold both grips and both triggers until the big crosshair turns red, then push both arms outward: a burst, then 14 s with a lightning hammer in your left hand",
      'In the Arsenal: Thunder Wave = left trigger + swing the hammer; Storm Breaker = left trigger + slam it on the ground; Divine Protection = half damage, and every shot the shield catches goes back as a lightning bolt',
      'Left trigger + grip: punch', 'Shield Throw: hold the right grip, pull your arm back, swing it forward and let go of the grip. The shield flies the way you threw it, bounces through up to 5 enemies and comes back', 'Passive Unbreakable: blocking builds defensive energy; full = your next strike hits double'],
    palettes: [pal('Zero Guard', 0xa4b8e2, 0xc9412f, 0xf4f7ff, 0), pal('Midnight Watch', 0x1e2230, 0x8a93a6, 0x7fc4ff, 400), pal('Sunguard', 0xe8e2cf, 0xc8963e, 0xfff0b0, 700), pal('Crimson Oath', 0x5a1620, 0x2a2a32, 0xff8a6b, 1100)],
    skills: [
      { id: 'pow', name: 'Heavy Shield', desc: '+8% damage with everything per rank.', max: 3, cost: 1, req: [], mods: { dmg: 0.08 }, x: 0, y: 0 },
      { id: 's1', name: 'Shield Bash+', desc: '+15% Shield Bash and Shield Throw damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s1: 0.15 }, x: 1, y: 0 },
      { id: 's2', name: 'Shield Rush+', desc: '+15% Shield Rush damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s2: 0.15 }, x: 2, y: 0 },
      { id: 'tough', name: 'Stalwart', desc: '+8% maximum health per rank.', max: 3, cost: 1, req: [], mods: { hp: 0.08 }, x: 0, y: 1 },
      { id: 's3', name: 'Iron Guard', desc: 'Shield Block uses 15% less energy per rank.', max: 3, cost: 1, req: ['tough'], mods: { s3: 0.15 }, x: 1, y: 1 },
      { id: 'move', name: 'Vaulter', desc: '+8% jump and vault power per rank.', max: 3, cost: 1, req: ['tough'], mods: { move: 0.08 }, x: 2, y: 1 },
      { id: 'focus', name: 'Storm Caller', desc: "+15 energy per rank. In God's Arsenal the storm reaches 4 m further and strikes 12% sooner per rank.", max: 3, cost: 1, req: [], mods: { energy: 15, storm: 1 }, x: 0, y: 2 },
      { id: 'ult', name: "God's Arsenal+", desc: "+20% God's Arsenal power, +2 s of it, and faster ultimate charge per rank.", max: 2, cost: 2, req: ['focus'], mods: { ult: 0.2, charge: 0.1, arsenal: 2 }, x: 1, y: 2 },
      { id: 'ricochet', name: 'Ricochet', desc: 'The thrown shield bounces to one more demon per rank.', max: 2, cost: 1, req: ['ult'], mods: { bounces: 1 }, x: 2, y: 2 }, // (0.27.4)
    ],
  },
  razorback: {
    id: 'razorback', name: 'Razorback', title: 'The Feral Tusk', role: 'Melee / Sustain', align: 'antihero',
    look: 'boar acc:mane sh:spikes emb:fang glove:talons pat:6 bulk:1.15', colors: { suit: 0x6b3a26, trim: 0xe8dcc0, glow: 0xff4b3a },
    blurb: 'A tusked brawler with three hooked bone claws on each hand. Climbs anything, never stays down for long, and turns into a blur of claws when cornered.',
    stats: { hp: 130, energy: 105, dmg: 1 }, spirit: { rarity: 'rare', source: 'enemies', hint: 'Wild spirit: it sometimes breaks free from defeated enemies (brutes most often)', note: 3 },
    move: { kit: 'crawl', loco: { jumpMul: 1.3, maxJump: 9, cling: true } }, basic: { t: 'talons', dmg: 20, el: 'force' },
    noButtons: true, s: [], u: { n: 'Berserker Unleashed', t: 'frenzy' }, p: { n: 'Healing Factor', t: 'momentum' }, // (0.20: the player's names)
    controls: ['Grip on a wall or ceiling: claws hold on, pull to climb', 'Triple Slash: hold a trigger and swipe: three claws, as fast as you can swing', "Predator's Pounce: grip + trigger on one hand, pull it back, then thrust it forward at an enemy: you launch at it and finish with four slashes through everyone close by",
      'Rending Combo: hold both grips and swipe left, right, left... (the fifth swipe rends)', 'Berserker Unleashed (ultimate): hold both grips and both triggers until the big crosshair turns red, cross your arms, then pull them apart: glowing claws, faster and harder slashes, more speed, 30% less damage taken',
      'Passive Healing Factor: 7% of the damage you deal heals you (up to 8 health a second). Claw hits in a row also build momentum, up to +60% damage'],
    palettes: [pal('Rust Tusk', 0x6b3a26, 0xe8dcc0, 0xff4b3a, 0), pal('Frostfang', 0x3c4a5a, 0xdfe8f0, 0x9fe8ff, 400), pal('Ashen', 0x2e2c2a, 0x8f8a80, 0xffb24a, 700), pal('Toxin', 0x24301e, 0xc8e86a, 0xb6ff3b, 1100)],
    skills: [
      { id: 'pow', name: 'Sharper Claws', desc: '+8% damage with everything per rank.', max: 3, cost: 1, req: [], mods: { dmg: 0.08 }, x: 0, y: 0 },
      { id: 's1', name: 'Triple Slash+', desc: '+15% Triple Slash damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s1: 0.15 }, x: 1, y: 0 },
      { id: 's2', name: 'Pounce+', desc: '+15% Predator Pounce damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s2: 0.15 }, x: 2, y: 0 },
      { id: 'tough', name: 'Thick Hide', desc: '+8% maximum health per rank.', max: 3, cost: 1, req: [], mods: { hp: 0.08 }, x: 0, y: 1 },
      { id: 's3', name: 'Rending+', desc: '+15% Rending Combo damage per rank.', max: 3, cost: 1, req: ['tough'], mods: { s3: 0.15 }, x: 1, y: 1 },
      { id: 'move', name: 'Long Leap', desc: '+8% climbing and jump power per rank. Predator Pounce reaches 4 m further and is ready 10% sooner per rank.', max: 3, cost: 1, req: ['tough'], mods: { move: 0.08, leap: 1 }, x: 2, y: 1 },
      { id: 'focus', name: 'Focus', desc: '+15 energy per rank.', max: 3, cost: 1, req: [], mods: { energy: 15 }, x: 0, y: 2 },
      { id: 'ult', name: 'Berserker+', desc: '+2 s Berserker Unleashed and faster ultimate charge per rank.', max: 2, cost: 2, req: ['focus'], mods: { frenzy: 2, charge: 0.1 }, x: 1, y: 2 },
      { id: 'heal', name: 'Fast Healer', desc: 'Healing Factor gives back 25% more of the damage he deals per rank.', max: 3, cost: 1, req: ['ult'], mods: { heal: 0.25 }, x: 2, y: 2 }, // (0.27.4)
    ],
  },
  dealer: {
    // 0.26. His body is the player's own model (assets/dealer.glb): a top-hatted armoured gambler in black, deep red and gold, with pink light.
    id: 'dealer', name: 'Dealer', title: 'The House Always Wins', role: 'Melee / Explosives', align: 'antihero',
    look: 'mask model:dealer emb:none glove:gauntlet glovec:141418 bulk:1.3 hands:1.25', colors: { suit: 0x17171b, trim: 0xc9a24a, glow: 0xff3fb4 },
    blurb: 'An armoured gambler in a top hat. His staff bursts pink on every hit, his cards are charged until they explode, and when the meter is full he deals the whole hand at once.',
    stats: { hp: 125, energy: 110, dmg: 1 }, spirit: { rarity: 'epic', source: 'world', hint: 'On the HQ rooftop, by the launch pad', note: 7 },
    move: { kit: 'none', loco: { jumpMul: 1.25, maxJump: 8.5 } }, basic: { t: 'none', melee: 1.2, el: 'force' },
    noButtons: true, s: [], u: { n: 'Royal Flush', t: 'quake', el: 'force' }, p: { n: 'Explosive Energy', t: 'explosive' },
    controls: ['Explosive Staff: hold the right grip and the staff is in your right hand. Swing it into enemies: every hit is a small pink blast',
      'Hits in a row build explosive energy (up to 5). A hit that lands in rhythm, about half a second after the last, is a timed hit: +50% and a bigger blast',
      'Kinetic Cards: hold the left trigger. A card appears in your left hand and charges for up to 1.4 s. Let go to throw it where the hand points, or flick it. It explodes on what it hits; a full charge is a much bigger blast',
      'Royal Flush (ultimate): hold both grips and both triggers until the big crosshair turns red, then thrust both hands forward: seven fully charged cards in a fan'],
    palettes: [pal('House Colours', 0x17171b, 0xc9a24a, 0xff3fb4, 0)],
    skills: [
      { id: 'pow', name: 'Loaded Dice', desc: '+8% damage with everything per rank.', max: 3, cost: 1, req: [], mods: { dmg: 0.08 }, x: 0, y: 0 },
      { id: 's1', name: 'Heavier Staff', desc: '+15% Explosive Staff damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s1: 0.15 }, x: 1, y: 0 },
      { id: 's2', name: 'Marked Cards', desc: '+15% Kinetic Card damage per rank.', max: 3, cost: 1, req: ['pow'], mods: { s2: 0.15 }, x: 2, y: 0 },
      { id: 'tough', name: 'Poker Face', desc: '+8% maximum health per rank.', max: 3, cost: 1, req: [], mods: { hp: 0.08 }, x: 0, y: 1 },
      { id: 'focus', name: 'Deep Pockets', desc: '+15 energy per rank.', max: 3, cost: 1, req: ['tough'], mods: { energy: 15 }, x: 1, y: 1 },
      { id: 'ult', name: 'High Roller', desc: '+20% Royal Flush damage and faster ultimate charge per rank.', max: 2, cost: 2, req: ['focus'], mods: { ult: 0.2, charge: 0.1 }, x: 2, y: 1 },
      { id: 'launch', name: 'Springboard', desc: 'Explosive Launch throws you 12% higher and further per rank.', max: 3, cost: 1, req: ['s1'], mods: { launch: 0.12 }, x: 0, y: 2 }, // (0.27.4)
      { id: 'quick', name: 'Quick Hands', desc: 'Cards charge 12% faster per rank.', max: 3, cost: 1, req: ['s2'], mods: { quick: 0.12 }, x: 1, y: 2 },
      { id: 'flush', name: 'Full House', desc: 'Royal Flush deals one more card per rank.', max: 2, cost: 2, req: ['ult'], mods: { flush: 1 }, x: 2, y: 2 },
    ],
  },
  redline: {
    // His body is the player's own model (assets/redline.glb, since 0.16): a blue and black armoured bust with yellow buckles and a
    // yellow-framed red visor. The visor holds his fire in. (Before 0.16 he had a built-in look, a firebox head: rig.js 'engine'.)
    id: 'redline', name: 'Redline', title: 'The Red Line', bespoke: true, noButtons: true, hud: 'optic', role: 'Ranged / Beam', align: 'hero',
    look: 'mask model:redline emb:none glove:gauntlet glovec:0b1f52 bulk:1.3 hands:1.25', colors: { suit: 0x1a4fb4, trim: 0xe0a51a, glow: 0xff4a1c },
    blurb: 'An armoured trooper whose visor holds back a furnace of red-orange energy. A hand to the side of his helmet lets a little out; pulling the visor off lets it all go.',
    stats: { hp: 115, energy: 100, dmg: 1 }, spirit: { rarity: 'rare', source: 'world', hint: 'On the HQ rooftop, across the launch pad from the first spirit', note: 6 },
    controls: ['Optic Blast: bring a hand up beside your ear and pull its trigger. A short red-orange bolt fires from your visor exactly where you are looking (no lock-on: aim it). Pull again for another',
      'Optic Barrage: hand beside your ear, hold trigger AND grip. The beam burns whatever it touches and uses the Optic Core meter; it stops when the meter is empty, and the meter refills when you stop',
      'The Barrage pushes you back: on the ground you slide backward; in the air it is a jet that throws you the opposite way to where you look (look down and fire to climb)',
      'Optic Overload (ultimate): reach up to your visor, hold grip AND trigger, and pull it off. One gigantic beam pours out where you look until it burns out: the longer an enemy stays in it the harder it burns, and it shoves them back. The visor goes back on by itself',
      'Passive: the meter refills faster on the ground'],
    palettes: [pal('Deep Blue', 0x1a4fb4, 0xe0a51a, 0xff4a1c, 0)],
    skills: [
      { id: 'burst', name: 'Hotter Blasts', desc: '+12% Optic Blast damage per rank.', max: 4, cost: 1, req: [], mods: { burst: 0.12 }, x: 0, y: 0 },
      { id: 'rate', name: 'Quick Valve', desc: 'Optic Blasts can follow each other 10% sooner per rank.', max: 3, cost: 1, req: ['burst'], mods: { rate: 0.1 }, x: 1, y: 0 },
      { id: 'beam', name: 'Focused Beam', desc: '+12% Optic Barrage damage per rank.', max: 3, cost: 2, req: ['rate'], mods: { beam: 0.12 }, x: 2, y: 0 },
      { id: 'tank', name: 'Bigger Boiler', desc: '+20 heat meter per rank.', max: 3, cost: 1, req: [], mods: { energy: 20 }, x: 0, y: 1 },
      { id: 'eff', name: 'Lean Burn', desc: 'The beam uses 12% less heat per rank.', max: 2, cost: 2, req: ['tank'], mods: { beamEff: 0.12 }, x: 1, y: 1 },
      { id: 'jet', name: 'Harder Kick', desc: '+10% beam thrust in the air per rank.', max: 3, cost: 1, req: ['tank'], mods: { jet: 0.1 }, x: 2, y: 1 },
      { id: 'plate', name: 'Boiler Plate', desc: '-8% damage taken per rank.', max: 3, cost: 1, req: [], mods: { armor: 0.08 }, x: 0, y: 2 },
      { id: 'ult', name: 'Longer Burn', desc: '+1 s Optic Overload per rank.', max: 2, cost: 2, req: ['plate'], mods: { unleash: 1 }, x: 1, y: 2 },
    ],
  },
  // ================================================================ 0.28: seven new heroes (heroes/seven.js). The briefs gave the moves and no buttons, so all seven
  // share one scheme: TRIGGER = first base attack, GRIP (or A) = second, TRIGGER + GRIP on one hand = charge, let go to fire, ALL FOUR then thrust = ultimate.
  riftrunner: {
    id: 'riftrunner', name: 'Rift Runner', title: 'The Shadowstep', role: 'Skirmisher / Teleport', align: 'antihero',
    look: 'rift emb:none glove:gauntlet glovec:1a1030 maskc:d8d0f0 pat:2 bulk:0.95', colors: { suit: 0x2a1a4a, trim: 0x8a5cff, glow: 0x45e6ff },
    blurb: 'Never where you last saw him. He steps through rifts to strike, fights with two cutlasses, and the blade on his tail picks off whatever gets close. Fast, hard to pin down, and easy to hurt.',
    stats: { hp: 85, energy: 110, dmg: 1 }, spirit: { rarity: 'epic', source: 'world', hint: 'On the HQ roof with the other new arrivals', note: 4 },
    move: { kit: 'none', loco: { jumpMul: 1.2 } }, basic: { t: 'none', dmg: 16, el: 'void' }, noButtons: true, s: [], u: { n: 'Dimensional Chaos', t: 'cataclysm' }, p: { n: 'Unpredictable', t: 'none' },
    controls: ['Shadow Punch: hold a TRIGGER and punch toward a demon up to 10 m away: you step through a rift to it and hit it', 'Rift Dash: press A: you step 8 m the way you are looking (1.2 s between dashes)',
      'Cutlasses: hold a GRIP and that hand holds a cutlass: swing it', 'Tail blade: by itself, every 1.4 s it stabs the nearest demon within 5 m that you can see',
      'Rift Strike (charge): hold TRIGGER + GRIP on one hand, point at a demon, let go: you step to it and strike, and it is knocked back. A longer charge reaches further and hits harder',
      'Dimensional Chaos (ultimate): hold both grips and both triggers until the big crosshair turns red, then thrust both hands forward: Rift Blitz, a strike on every demon near you, then back where you started',
      'Passive Unpredictable: after 3 rift steps your next attack does 60% more'],
    palettes: [pal('Riftlight', 0x2a1a4a, 0x8a5cff, 0x45e6ff, 0), pal('Ember Step', 0x3a1614, 0xff7a3a, 0xffd24a, 400), pal('Ghostline', 0xdfe6f2, 0x6a7aa0, 0x7dffe0, 800)],
    skills: sevenSkills(['Shadow Punch', 'Cutlasses', 'Rift Strike', 'Dimensional Chaos'], { id: 'blink', name: 'Long Step', desc: '+1.5 m to every rift step per rank.', mods: { blink: 1.5 } }, { id: 'edge', name: 'Sleight', desc: 'Unpredictable hits 20% harder per rank.', mods: { unpred: 0.2 } }),
  },
  mysticwarden: {
    id: 'mysticwarden', name: 'Mystic Warden', title: 'The Arcane Master', role: 'Caster / Control', align: 'hero',
    look: 'warden emb:none glove:gauntlet glovec:0f3a3a capec:0e5a58 trim2c:f2ead2 pat:1 bulk:1.05', colors: { suit: 0x124a4a, trim: 0xd9b24a, glow: 0x5affd0 },
    blurb: 'A keeper of doorways. Bolts from the hands, a shield of light, portals that send shots back where they came from, and a vortex that gathers a whole street into one place.',
    stats: { hp: 100, energy: 130, dmg: 1 }, spirit: { rarity: 'epic', source: 'world', hint: 'On the HQ roof with the other new arrivals', note: 5 },
    move: { kit: 'none' }, basic: { t: 'none', dmg: 12, el: 'light' }, noButtons: true, s: [], u: { n: 'Eye of Eternity', t: 'cataclysm' }, p: { n: 'Master of Dimensions', t: 'none' },
    controls: ['Mystic Bolts: hold a TRIGGER: bolts from that hand, five a second', 'Arcane Shield: hold a GRIP: a disc of light in front of that hand stops shots that reach it',
      'Portal Blast (charge): hold TRIGGER + GRIP on one hand: a portal opens in front of it. Aim the hand and let go: the blast goes through everything in a line',
      'Eye of Eternity (ultimate): hold both grips and both triggers until the big crosshair turns red, then thrust both hands forward: a vortex drags demons together, Crimson Bind holds them, Astral Barrage rains on them',
      'Passive Master of Dimensions: every 3 s a shot about to hit you goes into a small portal and comes out at whoever fired it'],
    palettes: [pal('Deepwater', 0x124a4a, 0xd9b24a, 0x5affd0, 0), pal('Dusk Saffron', 0x4a2a12, 0xf2c14a, 0xffe9a0, 400), pal('Moonstone', 0x2c3350, 0xc9d2e3, 0x9fb8ff, 800)],
    skills: sevenSkills(['Mystic Bolts', 'Arcane Shield', 'Portal Blast', 'Eye of Eternity'], { id: 'ward', name: 'Wide Ward', desc: 'The shield is 15% wider per rank.', mods: { ward: 0.15 } }, { id: 'redirect', name: 'Quick Portals', desc: 'Shots are sent back 0.5 s sooner per rank.', mods: { redirect: 0.5 } }),
  },
  chaosweaver: {
    id: 'chaosweaver', name: 'Chaos Weaver', title: 'The Unmaker', role: 'Caster / Telekinesis', align: 'antihero',
    look: 'weaver emb:none glove:gauntlet glovec:2a0a18 capec:7a1230 hair:2a0f14 skin:e0b090 pat:5 bulk:0.92', colors: { suit: 0x3a1024, trim: 0xb8324a, glow: 0xff2a4a },
    blurb: 'She holds things without touching them and lets go when it suits her. Red bolts, a ball of chaos that grows between her hands, and a grip that lifts demons and cars alike.',
    stats: { hp: 95, energy: 130, dmg: 1 }, spirit: { rarity: 'legendary', source: 'world', hint: 'On the HQ roof with the other new arrivals', note: 6 },
    move: { kit: 'none' }, basic: { t: 'none', dmg: 11, el: 'chaos' }, noButtons: true, s: [], u: { n: 'Reality Collapse', t: 'cataclysm' }, p: { n: 'Unstable Energy', t: 'none' },
    controls: ['Crimson Bolts: hold a TRIGGER: bolts from that hand, five a second', 'Telekinetic Grip: point at a demon or a car within 20 m and hold the GRIP: it lifts and follows your hand. Swing and let go to throw it',
      'Chaos Surge (charge): bring your hands together and hold BOTH TRIGGERS: a ball grows between them (up to 2 s). Let go: it flies where your hands point and bursts; longer charge, bigger burst',
      'Reality Collapse (ultimate): hold both grips and both triggers until the big crosshair turns red, then thrust both hands forward: Chaos Storm blasts everything near you, Telekinetic Prison holds it in the air, Reality Break throws it away',
      'Passive Unstable Energy: 8 bolt hits fill it; your next attack is half as strong again and bursts'],
    palettes: [pal('Bloodmoon', 0x3a1024, 0xb8324a, 0xff2a4a, 0), pal('Nightshade', 0x1c1430, 0x7a4ad0, 0xd070ff, 400), pal('Bone & Ash', 0xd8d2c8, 0x4a4650, 0xff6a3a, 800)],
    skills: sevenSkills(['Crimson Bolts', 'Telekinetic Grip', 'Chaos Surge', 'Reality Collapse'], { id: 'grip', name: 'Heavy Hand', desc: 'Thrown things hit 25% harder per rank.', mods: { grip: 0.25 } }, { id: 'unstable', name: 'Volatile', desc: 'The Unstable Energy burst is 1 m wider per rank.', mods: { unstable: 1 } }),
  },
  shadowclaw: {
    id: 'shadowclaw', name: 'Shadowclaw', title: 'The Night Hunter', role: 'Melee / Counter', align: 'hero',
    look: 'lynx emb:none glove:talons glovec:1a2238 maskc:c8ccd8 fur:d8d4c8 pat:6 bulk:1.08', colors: { suit: 0x1d2a4a, trim: 0xe0a030, glow: 0xffb02e },
    blurb: 'A hunter in a cat mask. Fast claws, a pounce you aim, and a guard that drinks in every hit and gives it back all at once.',
    stats: { hp: 115, energy: 105, dmg: 1 }, spirit: { rarity: 'epic', source: 'world', hint: 'On the HQ roof with the other new arrivals', note: 2 },
    move: { kit: 'crawl', loco: { jumpMul: 1.35, maxJump: 9, cling: true } }, basic: { t: 'talons', dmg: 15, el: 'force', melee: 2.1 }, noButtons: true, s: [], u: { n: "Panther's Wrath", t: 'cataclysm' }, p: { n: 'Kinetic Absorption', t: 'none' },
    controls: ['Kinetic Claws: hold a TRIGGER and swipe through a demon: light, fast slashes with either hand', 'Grip on a wall: the claws hold on, pull to climb',
      'Kinetic Counter: hold BOTH GRIPS with your wrists crossed: you take 70% less (up to 2.5 s). Uncross them: a burst throws back everything within 5 m, harder the more you soaked up',
      'Pounce Strike (charge): hold TRIGGER + GRIP on one hand, point where you want to go, let go: you spring that way; the first demon you reach takes the hit and is knocked back',
      "Panther's Wrath (ultimate): hold both grips and both triggers until the big crosshair turns red, then thrust both hands forward: Shadow Rush from demon to demon, a Kinetic Explosion, then Predator Mode for 10 s (faster, quicker claws, +50% claw damage)",
      'Passive Kinetic Absorption: 30% of the damage you take is stored (up to 100). It makes your next pounce, counter or ultimate up to twice as strong'],
    palettes: [pal('Midnight', 0x1d2a4a, 0xe0a030, 0xffb02e, 0), pal('Snowline', 0xcfd4dc, 0x5a6478, 0x7ddcff, 400), pal('Rosewood', 0x4a1c22, 0xd9a48a, 0xff6a5a, 800)],
    skills: sevenSkills(['Kinetic Claws', 'Kinetic Counter', 'Pounce Strike', "Panther's Wrath"], { id: 'absorb', name: 'Deep Reserves', desc: 'Stores 10% more of the damage you take per rank.', mods: { absorb: 0.1 } }, { id: 'predator', name: 'Long Hunt', desc: 'Predator Mode lasts 3 s longer per rank.', mods: { predator: 3 } }),
  },
  chaosmerc: {
    id: 'chaosmerc', name: 'Chaos Mercenary', title: 'Maximum Mayhem', role: 'Hybrid / Sustain', align: 'antihero',
    look: 'merc emb:none glove:gauntlet glovec:16181c trim2c:f2f2f2 pat:0 bulk:1.12', colors: { suit: 0xe0a81e, trim: 0x18a0a0, glow: 0x4affea },
    blurb: 'Two swords, two pistols, a bag of things that go off, and a body that will not stay hurt. Nobody knows what he will do next, him least of all.',
    stats: { hp: 120, energy: 110, dmg: 1 }, spirit: { rarity: 'rare', source: 'world', hint: 'On the HQ roof with the other new arrivals', note: 1 },
    move: { kit: 'none' }, basic: { t: 'none', dmg: 14, el: 'force' }, noButtons: true, s: [], u: { n: 'Maximum Mayhem', t: 'cataclysm' }, p: { n: 'Regenerative Healing', t: 'none' },
    controls: ['Quick Draw: pull a TRIGGER (grip open): a pistol in that hand fires a three-shot burst; hold it for burst after burst', 'Dual Katanas: hold a GRIP and that hand holds a katana: swing it. Both hands for two',
      'Explosive Surprise (charge): hold TRIGGER + GRIP on one hand: a bomb grows in it. Swing and let go to throw it; it goes off on the first thing it hits',
      'Maximum Mayhem (ultimate): hold both grips and both triggers until the big crosshair turns red, then thrust both hands forward: Blade Frenzy cuts everything round you, Bullet Storm fires in every direction, then you vanish in smoke and come out behind a demon',
      'Passive Regenerative Healing: you heal 0.6% of your health a second, 2% a second once you have not been hit for 4 s'],
    palettes: [pal('Hazard', 0xe0a81e, 0x18a0a0, 0x4affea, 0), pal('Grape Soda', 0x5a2a8a, 0xf26aa0, 0xffd24a, 400), pal('Static', 0x2a2c30, 0xe8e8e8, 0xff4a4a, 800)],
    skills: sevenSkills(['Quick Draw', 'Dual Katanas', 'Explosive Surprise', 'Maximum Mayhem'], { id: 'mag', name: 'Extended Mags', desc: '+1 shot in every burst per rank.', mods: { mag: 1 } }, { id: 'heal', name: 'Walk It Off', desc: 'You regenerate 25% faster per rank.', mods: { heal: 0.25 } }),
  },
  voidfang: {
    id: 'voidfang', name: 'Voidfang', title: 'The Living Dark', role: 'Bruiser / Reach', align: 'antihero',
    look: 'voidf emb:none glove:talons glovec:0a1418 cracks pat:0 bulk:1.5 hands:1.3', colors: { suit: 0x0f2228, trim: 0xd8e8e0, glow: 0x2affc8 },
    blurb: 'Something that wears a shape. Huge claws, tendrils that reach across a street and drag things back, and a form that swells when it is angry. Its biggest hits are slow, and you can see them coming.',
    stats: { hp: 150, energy: 100, dmg: 1 }, spirit: { rarity: 'legendary', source: 'world', hint: 'On the HQ roof with the other new arrivals', note: 0 },
    move: { kit: 'none', loco: { jumpMul: 1.1 } }, basic: { t: 'talons', dmg: 24, el: 'force', melee: 2.5 }, noButtons: true, s: [], u: { n: 'Symbiote Unleashed', t: 'cataclysm' }, p: { n: 'Living Symbiote', t: 'none' },
    controls: ['Symbiote Claws: hold a TRIGGER and swipe through a demon: heavy slashes', 'Tendril Whip: hold a GRIP and crack that hand like a whip: a tendril lashes 8 m the way you swung',
      'Tendril Launch (charge): hold TRIGGER + GRIP on one hand, point, let go: tendrils shoot out, seize up to five demons in front of you and drag them to you',
      'Symbiote Unleashed (ultimate): hold both grips and both triggers until the big crosshair turns red, then thrust both hands forward: Tendril Storm lashes everything round you, Devouring Grip drags the strongest one in and hurls it, then Monster Form for 12 s (bigger, +40% damage, more reach and knockback)',
      'Passive Living Symbiote: 5 hits in a row and your next attack reaches further and throws harder'],
    palettes: [pal('Abyss', 0x0f2228, 0xd8e8e0, 0x2affc8, 0), pal('Tar & Gold', 0x18140e, 0xe8d8b0, 0xffc02e, 400), pal('Pale Thing', 0xbfc8c8, 0x2a3438, 0xff4ab0, 800)],
    skills: sevenSkills(['Symbiote Claws', 'Tendril Whip', 'Tendril Launch', 'Symbiote Unleashed'], { id: 'reach', name: 'Long Tendrils', desc: '+2 m to the whip and the launch per rank.', mods: { reach: 2 } }, { id: 'monster', name: 'It Grows', desc: 'Monster Form lasts 3 s longer per rank.', mods: { monster: 3 } }),
  },
  infernowraith: {
    id: 'infernowraith', name: 'Inferno Wraith', title: 'The Lantern of Judgment', role: 'Mid-range / Control', align: 'antihero',
    look: 'wraith emb:none glove:gauntlet glovec:1c1c20 capec:2a2226 trim2c:6a6e78 cape:tattered pat:0 bulk:1.2', colors: { suit: 0x2c2a2e, trim: 0x4a4e58, glow: 0xff7a1e },
    blurb: 'An iron lantern where a head should be, and a fire in it that judges. Burning chains pull the guilty close; what happens next is brief.',
    stats: { hp: 125, energy: 115, dmg: 1 }, spirit: { rarity: 'legendary', source: 'world', hint: 'On the HQ roof with the other new arrivals', note: 3 },
    move: { kit: 'none' }, basic: { t: 'none', dmg: 18, el: 'fire' }, noButtons: true, s: [], u: { n: 'Judgment of the Damned', t: 'cataclysm' }, p: { n: 'Burning Spirit', t: 'none' },
    controls: ['Hellfire Punch: hold a TRIGGER and punch: a wave of fire rolls 10 m ahead of your fist', 'Chain Whip: hold a GRIP and crack that hand like a whip: a burning chain sweeps 7 m in front of you',
      'Infernal Chain (charge): hold TRIGGER + GRIP on one hand, point at a demon, let go: a chain flies to it and drags it to you. Longer charge, longer chain and a harder pull',
      'Judgment of the Damned (ultimate): hold both grips and both triggers until the big crosshair turns red, then thrust both hands forward: Hellfire Eruption, then Chain Judgment drags every demon near you in, then Flame Reaper spins burning chains round you',
      'Passive Burning Spirit: 6 hits fill it; your next attack lets out a burst of fire'],
    palettes: [pal('Forge Iron', 0x2c2a2e, 0x4a4e58, 0xff7a1e, 0), pal('Grave Light', 0x1e2a2c, 0x566a6c, 0x5affb0, 400), pal('Cold Flame', 0x20222e, 0x5a6080, 0x5aa0ff, 800)],
    skills: sevenSkills(['Hellfire Punch', 'Chain Whip', 'Infernal Chain', 'Judgment of the Damned'], { id: 'chain', name: 'Long Chain', desc: '+3 m to every chain per rank.', mods: { chain: 3 } }, { id: 'burnx', name: 'Hotter Fire', desc: 'The Burning Spirit burst is 25% stronger per rank.', mods: { burnx: 0.25 } }),
  },
};
/** The seven collectible heroes (in the order their spirits are easiest to reach; Redline was added last, in 0.15). The monkey is not collectible: it is the default form. */
export const HERO_IDS = ['threadrunner', 'bastion', 'earthshatter', 'razorback', 'aetherion', 'tempestforge', 'redline', 'dealer', 'riftrunner', 'mysticwarden', 'chaosweaver', 'shadowclaw', 'chaosmerc', 'voidfang', 'infernowraith'];
/** The seven added in 0.28. */
export const NEW_IDS = HERO_IDS.slice(8);
/** Spirit rarities: how hard each spirit is to get (colours shared with gear). */
export const SPIRIT_RARITY = {
  common: { name: 'Common', color: 0xc9d2e3, rank: 0 }, rare: { name: 'Rare', color: 0x4ea3ff, rank: 1 }, epic: { name: 'Epic', color: 0xb35cff, rank: 2 },
  legendary: { name: 'Legendary', color: 0xffb02e, rank: 3 }, mythic: { name: 'Mythic', color: 0xff3d7a, rank: 4 }, secret: { name: 'Secret', color: 0x7dffe0, rank: 5 },
};
/** Where each kind of spirit comes from (spirit.source in each hero). */
export const SPIRIT_SOURCES = { world: 'Found in the city', secret: 'Hidden in a secret place', enemies: 'Breaks free from defeated enemies', challenge: 'Reward for a challenge', boss: 'Dropped by a boss', event: 'Appears during a special event' };
/** Spirits that sit in the city from the start (the others are earned: enemies, challenges, the boss, events). */
export const LIVE_SPIRITS = ['threadrunner', 'aetherion', 'redline', 'dealer', 'riftrunner', 'mysticwarden', 'chaosweaver', 'shadowclaw', 'chaosmerc', 'voidfang', 'infernowraith'];
export const FORM_IDS = ['monkey', ...HERO_IDS];
for (const id of FORM_IDS) { const h = HEROES[id]; if (h.s) h.s = h.s.map((a) => ({ ...a, desc: a.desc || describe(a) })); }

/** XP needed to go from `level` to `level+1`. */
export function xpForLevel(level, T) { return Math.round(T.xp.base * Math.pow(level, T.xp.exp)); }
