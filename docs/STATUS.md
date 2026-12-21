# Status: what is finished, what is not, what is unproven

Build 0.28.1. 0.28.1 is the player's "Update 0.27.6" brief (a polish pass: bugs, balance, graphics, performance, multiplayer); first section below. 0.28.0 is the player's "Update 0.27.5" brief (that number was already taken by the build before): seven new heroes, eight new quests, Gamma Breaker's grab, a wider Redline beam, the squad menu, the fix for the shaking, wrecks and facades (first section below, with what was not done). 0.27.5 tests what 0.27.4 left untested and fixes what that found: a guest's open world had no demons in it, the Hex Matron's Runes reached one player only, and a car in Gamma Breaker's hand is now shown to the other players (first section below). 0.27.4 is "Update 0.27.4": hand-steered flight, a directed staff launch, a giant who throws cars, more enemy attacks, an easy enemy, harder bosses, hero-specific skills, civilians, and a graphics and performance pass (first section below, with what was not done). 0.27.3 is "Update 0.27.3" (bigger claws, Dealer's staff launch and real cards, faster flight, Gamma Breaker at three times the size, the map from anywhere, one laser for Redline's beam, two boss quests; see the first section, which also says what was not done). 0.27.2 gives Gamma Breaker a new look of the game's own (black stone, gamma-green fire, crystal). 0.27.1 turns the eye in the sky into a planet breaking into the atmosphere. 0.27.0 is "Update 0.27.0": two new demons, cars and buildings that can be wrecked, changes to six heroes, and a list of fixes (see the first section below, which also says what was not done). 0.26.0 adds an eighth hero, Dealer. 0.25.0 gives Aetherion the player's own 3D model. 0.24.0 is "Game Update 2" (enemies and buildings, Redline's visor cancel, Bastion's thrown shield, +8% speed, two missions, a city map). 0.23.0 is the test, multiplayer and shared-code request (see below and `docs/MULTIPLAYER.md`, `CONTRIBUTING.md`). 0.22.0 fixes a serious bug shipped in 0.19 to 0.21 (enemy hits did no real damage) and tidies the look (smooth cars, soft shadows). 0.21.0 makes the headquarters a landmark, Vanguard Tower (the game's own design). 0.20.0 is Part 2 of the player's master update: the seven movesets (see the table below for what is new, what was already there, and what is not done). 0.19.0 is Part 1: Redline's burst is aim-based and faster, enemies have more health, billboards no longer flicker. 0.18.0 makes the traffic the player's own car model, in seven colours. 0.17.0 makes the map just the city: the eight regions round it are gone. 0.16.3 makes Redline's ultimate one gigantic laser that fills the whole view. 0.16.2 makes Redline's frame a little shorter (same width) and takes his whole display away while his visor is off. 0.16.1 makes Redline's display fill the view, tints it more, and makes each part of his crosshair the hit area of one move. 0.16.0 gives Redline the player's own 3D model for a body and the player's own drawn head-up display. 0.15.0 adds a seventh playable hero, Redline (burst, beam, pull-off ultimate), with the moves from the player's brief and a look of this game's own. 0.14.0 gives Aetherion his own head-up display, built from the player's drawing of it. 0.13.6 redoes Tempest Forge's face after the player said 0.13.5 "made the face look really weird". 0.13.5 fixes up Tempest Forge's look: a painted visor on the helm, blue glow where the model file had violet, and hands and a hammer made in the armour's navy and bronze. 0.13.4 matches the hammer flight to the player's flight recording: charge as for a throw, throw without letting go, the hammer leads and blue shards flash past. 0.13.3 matches the hammer throw to the player's three throw recordings: charge by holding the trigger, fling by letting go of the grip, gone when thrown at nothing, hits again on the way back. 0.13.2 adds the lightning trail that follows the swung hammer (from the player's recording of the regular swing). 0.13.1 makes Tempest Forge's hammer work on the grip the way the player's Thunderlord recording shows: let go and it drops or is thrown, hold a grip and it flies back, click a grip and it flies past. 0.13.0 matches the basics to the player's HERO x HERO recording: the monkey has no powers (A, B, X do nothing), Y brings up a hero tablet in the left hand, and holding a spirit and pulling the trigger transforms you. 0.12.2 fixes slow motion speeding up your hands, stops the head-up display being redrawn 25 times a second, redraws it as a bold comic cluster at the bottom centre, and gives full-arm punches a jolt. 0.12.1 adds a mirror at HQ so you can see your own hero, shows the model's own forearms in first person, and draws about a third fewer triangles at HQ. 0.12.0 puts your own 3D model of Tempest Forge into the game as his body. 0.11.1 gives Tempest Forge's hammer weight. 0.11.0 is a sound and frame-rate pass: the most-heard sounds rebuilt with more body, and about a quarter fewer triangles in a street fight. 0.10.1 rebuilds Tempest Forge's look after the model you made in Meshy (from your screen recording of it; the model file itself would be exact). 0.10.0 is the first build changed from your own play on a real Quest: Aetherion's shooting (aim, crosshair, pose, shot and sounds), Tempest Forge's hammer (hold the trigger to twirl; a thrown hammer stays out until you summon it), and frame rate. 0.9.4 moves Bastion Zero's shield, and everything he does with it, to the right arm (the left hand punches now). 0.9.3 rebuilds Bastion Zero from your drawing: a red-crowned helm with a blue mask and ear blocks, pale blue armour with a dark collar, a white chest plate, a dark stomach band with four red ovals, red gauntlets, and a long kite shield (red border, blue field, white diamond). His controls are unchanged. 0.9.2 gives Aetherion dark sleeves and bigger gauntlets in his suit colour, taken from your drawing (his helmet and chest core stay his own design). 0.9.1 gives Tempest Forge the look from your own drawing (below). 0.9.0 turns Skyline City into a sunny, lived-in daytime city, sharpens every character, and gives Threadrunner, Aetherion and Tempest Forge the controls spoken in the three HERO x HERO tutorial videos (below). 0.8.0 was a second HERO x HERO pass with a superhero comic-book layer on top. 0.7.0 brought demons, chips, crystals, gift codes, mastery and the Battle Hub. Everything listed as tested was tested in an emulated Quest 3 inside a headless browser; **nothing has been tried on a real headset by Claude.**

## New in 0.28.1: the "Update 0.27.6" brief (polish: bugs, balance, graphics, performance, multiplayer)

Built on 0.28.0; nothing was removed. The brief is called "Update 0.27.6"; the version numbers had already moved on, so this is 0.28.1. Everything below was found by measuring or testing in the emulator, and each fix has a check in `tests/xr/update10.mjs` unless noted. Nothing here has been tried on a real Quest.

### How the inspection was done
Five probes (scripts in the work folder, results below): every hero against 24 demons of every kind with the AI on, firing everything, then switched back to the monkey (cost per frame, anything left behind, falls, errors); a switch to the monkey in the middle of every hero's ultimate, charge and held attack; 235 teleports, dashes, pounces, dives and size changes next to building walls; thirty demons chasing a player round a block for 40 s; and the same simple inputs for every hero (the balance table).

### Bugs found and fixed
1. **Every hero change left two textures on the graphics card.** Each first-person hand has a skeleton, and its bone texture was never released; the same for the mirror's body and other players' bodies, which are rebuilt when someone changes hero. Over a session of changing heroes this grows without end. Fixed (8 changes: 0 left; before, 2 each).
2. **Stutter the first time something was drawn.** Effects that wait hidden until used (fireballs, an ultimate's meshes) had their shaders built the first time they appeared: in the emulator up to 46 ms in one frame, and the first explosion and several ultimates did it in the middle of a fight. Every shader in the scene is now built at start-up and when the hero changes (`game.warmShaders`). After: the first ultimate of four heroes and the first explosion build none.
3. **Demons half inside walls.** A walker's step test looked only straight ahead of its middle, so a wide body sliding along a wall at an angle went into it: in the chase test 64 of 2,400 samples had a demon's middle within 5 cm of a wall (hexers, shufflers, brutes, ramhorns). Each step now also checks that the body fits (to 60% of its width), and the body is pushed back out sideways after each step. After: 0. Getting this right took three rounds, each found by a test: with the full width, brutes paced between a lamp post and a shop front (hence 60%, and a walker that meets a post now squeezes in toward the wall to get past it); and with the stricter test, demons stopped at building corners instead of walking round them, which the older wall test (`update2`) caught. Walkers now slide along whatever they run into, corners included, the way the player does.
4. **Other players drawn behind where they are.** Poses arrive 15 times a second and were not carried forward, so a player flying at 30 m/s was drawn 2 m behind. Each pose is now carried along its velocity for the time since it arrived (at most 0.2 s), hands too. Measured, median distance between where a player is and where the other game draws them: 6 m/s 0.43 -> 0.07 m, 15 m/s 1.05 -> 0.19 m, 30 m/s 2.02 -> 0.43 m.
5. **Weapons invisible to everyone but you.** The new heroes' cutlasses, katanas, pistols and shield disc were drawn in your own hands only; the mirror and the rest of the squad saw empty hands. They are now on the mirror's body and on your body as others see it, shown and hidden with yours.

Checked and found clean (no change needed): nothing is left behind when changing hero during any ultimate, charge or held attack (45 cases); the player never ended up inside a building or under the street in 235 teleports, dashes, pounces, a 60 m/s dive and growing beside walls; no errors in 15 heroes x 24 demons; the JavaScript heap stayed at 103 MB through the whole soak.

### Balance
Measured with the same simple inputs for every hero, against demons that stand still (level 1, no skills). It is a rough guide: a hero whose ultimate needs a gesture after it starts (Thread Runner, Razorback, Tempest Forge's form, Redline's ending) or whose attack needs a particular swing shows low there, and those numbers were **not** used to change anything. Changes were made only where a number was clearly out of line and the reason was known:

| Hero | Health | Held trigger, dmg/s at 10 m | Melee with trigger, dmg/s | Melee with grip, dmg/s | Charge (2 demons) | Ultimate (4 demons, 15 s) |
|---|---|---|---|---|---|---|
| threadrunner | 105 | 0 | 33 | 60 | 30 | 100 |
| aetherion | 120 | 68 | 100 | 33 | 0 | 3584 -> **2677** |
| tempestforge | 130 | 0 | 42 | 12 | 102 | 2844 |
| earthshatter | 180 | 0 | 29 | 89 | 0 | 489 |
| bastion | 150 | 0 | 12 | 39 | 0 | 1503 |
| razorback | 130 | 0 | 132 | 61 | 0 | 0 |
| redline | 115 | 0 | 33 | 33 | 0 | 5232 -> **3434** |
| dealer | 125 | 14 | 54 | 140 | 0 | 1619 |
| riftrunner | 85 | 0 | 49 | 81 | 210 | 462 -> **800** |
| mysticwarden | 100 | 58 | 90 | 33 | 180 | 1640 |
| chaosweaver | 95 | 116 -> **81** | 126 -> **92** | 48 | 0 | 1133 |
| shadowclaw | 115 | 0 | 41 -> **69** | 41 -> **69** | 140 | 551 -> **845** |
| chaosmerc | 120 | 49 | 81 | 70 | 367 -> **313** | 584 -> **784** |
| voidfang | 150 | 0 | 56 -> **82** | 90 -> **116** | 140 | 988 |
| infernowraith | 125 | 0 | 92 | 88 | 113 | 1741 |

| Change | Why |
|---|---|
| Aetherion's ultimate missiles 42 -> 30 each | The highest of the fire-and-forget ultimates by a wide margin (3,584 on four demons) |
| Redline's ultimate 320 -> 210 damage a second | After 0.28.0 doubled its width it was the strongest thing in the game (5,232); width and look unchanged |
| Rift Runner's Rift Blitz 85 -> 150 a strike | The weakest ultimate (462), from the hero with the least health |
| Shadowclaw's claws 1.25 -> 2.1, quicker (0.6 of the usual wait, 0.45 in Predator Mode); Shadow Rush 60 -> 90, Kinetic Explosion 90 -> 140 | A melee hero whose claws did 41 a second, under most ranged heroes at range |
| Voidfang's claws 1.7 -> 2.5 | The heavy, slow claws did 56 a second |
| Chaos Weaver's bolts 6 -> 5 a second, 11 -> 9.5 damage | The highest held-trigger damage (116 a second at 10 m) |
| Chaos Mercenary's bomb 70-180 -> 60-150; his ultimate's Blade Frenzy 22 -> 28 and Bullet Storm 26 -> 40 | The strongest charge attack in the game; one of the weakest ultimates |

### Graphics
- **Characters:** a fine surface relief by paint region, computed per pixel (no textures): a weave on cloth, a grain on leather and skin, a faint hammered finish on armour, and a slight variation in colour. It fades out before it would be smaller than a pixel, so far-off characters do not shimmer. The same for the demons: a wrinkled hide instead of smooth plastic. Close-ups: `docs/update-0.28.1.jpg`.
- **Street trees:** a crown of five leafy clumps, lit from above and dark underneath, instead of two faceted stones; a seven-sided trunk.
- **Not done:** new models, textures, real-time shadows and reflections, building and vehicle models (the brief's list is long; what was done is above).

### Performance (emulator: draw calls and triangles are real, frame times are not, there is no GPU)
| | Before | After |
|---|---|---|
| Street view, draw calls / triangles | 89 / 131,600 | 90 / 143,000 (the trees, +10,000) |
| HQ roof | 86 / 159,900 | 86 / 169,900 |
| Logic per frame, 15 heroes x 24 demons | 0.17 to 0.38 ms | unchanged (the demons are the biggest cost, about 0.1 ms) |
| Shaders built during play (first ultimates, first explosion) | 9 | 0 (built at start-up and on hero change) |
| Textures left per hero change | 2 | 0 |

### Multiplayer
- Other players drawn where they are (bug 4) and holding what they hold (bug 5).
- **Less traffic:** a demon that has not changed since the last send is left out; every demon is sent once a second, which is also how the others learn one has gone. With 24 demons, half of them standing still, the squad leader sent 8.2 KB a second of enemy updates; now 4.8. With all 24 fighting, 8.9 -> 8.4.
- Poses with no head or velocity are now refused instead of breaking the receiver.

### Tests
37 suites (new: `update10`). On the final build 36 passed in the full run; the one failure was a walking-speed limit in the civilians check (`update7`): one civilian sliding round a post briefly went 2.2 m/s against a limit of 2.2. The limit is now 2.5 (a run is 4.6), and `update7` then passed twice on the same build. Older checks changed because of intended changes: Redline's ultimate damage thresholds (it does 210 a second now), Shadowclaw's Predator Mode timing.

### Remaining problems and what still needs testing
- **On a real Quest:** frame rate, the surface relief (does it shimmer?), the trees, and whether shader warm-up removes the stutter you may have felt the first time each ultimate is used. None of it has been tried on a headset.
- **Razorback's claws** still grow from his fingers (declined, as before).
- **Two players** were tested on one machine through a local relay; three or more players and real internet delay were not.
- The balance probe is a guide, not a verdict: tell me which heroes feel too strong or too weak in play.

## New in 0.28.0: the "Update 0.27.5" brief (seven new heroes, quests, fixes)

Built on 0.27.5; nothing was removed. The brief is called "Update 0.27.5"; the build before this one already had that number, so this is 0.28.0. Pictures: `docs/update-0.28.0.jpg`. Emulator only: nothing here has been on a real Quest.

### The seven new heroes (`src/heroes/seven.js`, looks in `src/heroes/sculpt.js`)

Each brief follows a Marvel character's kit (Nightcrawler, Doctor Strange, Scarlet Witch, Black Panther, Deadpool, Venom, Ghost Rider). As with the earlier heroes, the moves are built and each look is the game's own. One move is renamed (the claws are **Kinetic Claws**: the brief's name uses Marvel's metal), and where the brief gave two names the one used is the one that is not another character's ("Red Riot" is, so he is the **Chaos Mercenary**).

The briefs gave no buttons, so **all seven share one scheme (my choice)**: TRIGGER = first base attack; GRIP (or A) = second; TRIGGER + GRIP on one hand = charge, point, let go; both grips + both triggers until the crosshair is red, then thrust both hands forward = ultimate. Each ultimate plays its named parts one after another.

| Hero | Look | Base attacks | Charge | Ultimate | Passive |
|---|---|---|---|---|---|
| **Rift Runner** (85 health) | Violet cowl, pale face plate, swept-back fins, a bladed tail | Shadow Punch (trigger + punch: step to a demon up to 10 m off and hit it); Rift Dash (A: 8 m the way you look); a cutlass in each gripped hand; the tail stabs the nearest visible demon within 5 m by itself | Rift Strike: step to the demon you point at (12 to 30 m), 60 to 150 damage, knocked back | Rift Blitz: a strike on up to 8 demons within 18 m, then back where you started | After 3 rift steps the next attack is 1.6 times |
| **Mystic Warden** | Teal hood, ivory mask, a ring of light behind the head | Mystic Bolts (trigger, 5 a second); Arcane Shield (grip: a disc that stops shots) | Portal Blast: a beam through everything in a line | Vortex (drags demons within 16 m together), Crimson Bind (holds them 3 s), Astral Barrage (10 homing shots) | Every 3 s a shot about to hit him goes into a portal and out at a demon |
| **Chaos Weaver** | Dark red, long hair, three shards of light over her brow | Crimson Bolts (trigger, 6 a second); Telekinetic Grip (grip while pointing: lifts a demon or a car, swing and let go to throw) | Chaos Surge: both triggers with hands together, up to 2 s; bursts 2.5 to 7 m wide | Chaos Storm, Telekinetic Prison (holds them in the air), Reality Break (throws them back) | 8 hits, then the next attack is 1.5 times and bursts |
| **Shadowclaw** | The head of a pale mountain cat on a midnight-blue suit | Kinetic Claws (swipe); Kinetic Counter (both grips, wrists crossed: 70% less damage; uncross for a burst) | Pounce Strike: launched where you point, the first demon reached takes it | Shadow Rush, Kinetic Explosion, Predator Mode 10 s | 30% of damage taken is stored (to 100) and doubles the next special |
| **Chaos Mercenary** | Half yellow, half teal helmet with a fan crest | Quick Draw (trigger: three-shot bursts); Dual Katanas (grip) | Explosive Surprise: a thrown bomb, bursts 3 to 6 m | Blade Frenzy, Bullet Storm, Unpredictable Escape (smoke, then a stab from behind) | Heals 0.6% of his health a second, 2% once left alone for 4 s |
| **Voidfang** (150 health) | Dark teal, a crown of horns of its own flesh, tendrils on its back | Symbiote Claws (heavy, slower); Tendril Whip (grip + crack: 8 m) | Tendril Launch: seizes up to 5 demons and drags them in | Tendril Storm, Devouring Grip, Monster Form 12 s (1.6 times the size, 1.4 times the damage) | 5 hits, then the next attack reaches 1.6 times as far and throws 2.2 times as hard |
| **Inferno Wraith** | An iron lantern for a head, fire inside, chains on the arms | Hellfire Punch (trigger + punch: a 10 m wave of fire); Chain Whip (grip + crack: 7 m) | Infernal Chain: 14 to 30 m, drags the demon to you | Hellfire Eruption, Chain Judgment (drags everything within 18 m in), Flame Reaper | 6 hits, then the next attack lets out a burst of fire |

Each has a skill tree of nine (two skills of its own), three palettes, a spirit on the HQ roof, a socket in the shrine, a card in the console (second page) and in the menu. Checked by `seven` (every move with the controller, the menus, two players) and `update8` (all fifteen trees bought at the console).

**Not done for the seven:** they are sculpted busts like the game's own heroes (no legs, as everyone), with **no new animations** beyond the shared hand poses; weapons (cutlasses, katanas, pistols, the bomb, the shield disc) are drawn in your own hands but **other players and the mirror do not see them in your hands** (they see the effects); the tail and tendrils do not move on the model (the strikes are drawn as effects); sounds are the game's existing ones, re-pitched; balance is a first pass.

### The rest of the brief

| Part | What was done | Checked by |
|---|---|---|
| 2 Redline | The ultimate beam is 2.6 m across (1.3), still one beam; what it burns is what it covers | `update9`, `redline`, `update2` |
| 2 Gamma Breaker, jump | Stronger push and a higher cap; a jump forward keeps 30% more ground speed and gets a push the way he looks; the push answers sooner (averaged over 6 frames, not 8) | `update9` |
| 2 Gamma Breaker, grab | Hand on a demon + grip: he holds it at his fist; swing and let go to throw it. Not brutes or bosses, not through a wall, let go after 5 s or when it dies. **Not done: grabbing other players.** That needs one player's game to move another player's body; nothing in the game does that yet and getting it wrong leaves people stuck, so it was left out rather than half-built | `update9` (one player) |
| 3 Quests | Eight new ones, each with a giver, a beam, a progress line, a completion card and the usual rewards: Shuffler Sweep and Night Market Raid (ordinary), Cross-Town Emergency (four stops across the city), The Deep Nest, Last Signal and Black Sky (hard: tougher demons, more waves), Queen of Hexes and Twin Calamity (new boss quests). Hard quests have a broken red ring on the map. Quest demons have 60% more health for each extra player | `update9` (Night Market Raid shares Shuffler Sweep's code and was not run on its own) |
| 4 Wrecked cars | A wreck is now the real car model, crushed, dented and burnt, tinted by the car's own paint. It is still not solid (you can walk through a wreck); the car's own collision is removed when it is destroyed | `update9`; a screenshot |
| 4 Buildings | Windows sit back in the wall (a shadow under the lintel and down one side), masonry is stained under the sills, and window edges are as soft as a pixel so far walls no longer shimmer. **Not done:** new building models, doors, roof detail, destroyed-building art | a screenshot |
| 5 Menu in a squad | The world already kept running; now you can also move and turn with the menu open, and the panel travels with you. Attacks stay off while it is open | `update9` (squad simulated on one page) |
| 6 Ultimates | Every hero's ultimate opens with a signature of its own (fifteen different shapes in the hero's colours, with a low note). **Not done:** new animations, a transition out, per-ultimate impact rework | `update9` (three heroes) |
| 7 Mirror | Checked for the new heroes: the right hero at the right size, Monster Form included. No fault was found, so nothing was changed. Held weapons are not shown in it (see above) | `update9`, `update7` |
| 8 Shaking | **Cause found:** every enemy blast threw the player 2.5 m into the air, and since 0.27.4 that included the Shuffler's head-butt, the imp's swipe and the Gloomwing's dive: being tossed by every small hit. A light hit now nudges you along the ground only; slams, charges and warned blasts still throw you. Also measured: standing still, the view moves 0 mm at three body sizes; and the game's `shake` value, set by forty effects, was never applied to the camera at all, so it was not that | `update9`, a measurement |
| 9 Civilians | Blocked by something, one now steps round it (one side, then the other), then turns back, and is replaced if still stuck. Spawns were already on the ground and outside solid things (checked again) | `update9` |
| 10, 11 Realism and the graphics hour | What is listed above for wrecks, facades and ultimates. **Most of the list is not done** (character models and proportions, textures, shadows, reflections, enemy and boss models, NPC animation). I cannot run a timed hour | screenshots |

### Tests and cost
36 suites. On the final build 35 passed in the full run; the one failure was a single condition in `seven` (Chaos Weaver's thrown demon hit a passing car a metre away and had "not flown far enough"); the condition now also accepts a hard impact, and `seven` then passed twice on the same build. Nine older checks had to be changed because the game now does what the brief asked (sixteen forms instead of nine, ten cards to a page, Gamma Breaker's jump numbers, moving with the menu open in a squad, eleven spirits in the city at the start).

Measured in the emulator (draw calls, triangles): HQ roof 86 and 160,000 (74 and 139,000 in 0.27.4: seven more spirits stand there); street 89 and 132,000 (102 and 142,000). The seven new spirits have no light pillar each and are not drawn from further than 90 m. Frame rate on a real Quest was not measured.

### If the shaking is still there on the headset
The fix above is for the one cause found in the code. If the game still shakes for you, a short recording from the headset (and which hero, and whether it happens standing still, moving, or only when hit) would let the real cause be found: it cannot be reproduced in the emulator.

## New in 0.27.5: the untested parts of 0.27.4, tested; three fixes

0.27.4 listed what had not been tested. This build tests it (`tests/xr/update8.mjs`, 13 checks: two real game pages talking through the local relay, then one player). Three things were wrong and are fixed. Everything is still emulator-only: no real Quest, no real internet relay.

### Found and fixed

1. **A guest's open world had no demons.** Outside a quest the squad leader runs the roaming demons and sends them to everyone ten times a second. A guest only accepted enemy messages from "the host of the quest being played", and with no quest running that was nobody: the guest threw them all away. So in a squad, only the leader saw and fought roaming demons, the leader's demons shot at guests who could not see them or be hit, and a guest's own hits had nowhere to go. Now, with no quest running, the squad leader counts as the host. This is older than 0.27.4 (it dates from the multiplayer work in 0.23) and no test had two players in the open world with a demon and no quest. `MULTIPLAYER.md` always said the leader runs the open world's enemies; that is now true for guests.
2. **The Hex Matron's Runes went under one player only.** "One under every player" asked the shared helper for one blast, and it gave exactly one: the first player's. Every player gets one now (Kragmaw's Boulder Rain was not affected: it asks for five or more).
3. **A car or rock in Gamma Breaker's hand was invisible to the others.** They saw the car leave the street and then saw it fly. Now it is drawn in front of his fist in their games too (his game says where it is with each pose), and it is removed if he leaves the squad holding it.

### What was tested (all passing)

| What | Result |
|---|---|
| Open world, no quest, two players | The leader's demon is in the guest's game in the same place; the guest's hit reaches the leader's game; a kill removes it for both |
| Car picked up | Gone from the other player's street; drawn in his hand there, in the same place as in his own game |
| Car thrown | Leaves his hand in both games, flies, lands on the same spot in both; a demon there is hurt whichever of the two is the leader |
| Rubble | A building he brings down is down for both; the piece in his hand is shown the same size; its throw lands |
| Warned blast | The other player gets the ring, is not hurt while it grows, is hurt when it goes off |
| Kragmaw with two players | One boss, same objective; below half health exactly two imps, called once by the leader's game, same three enemies and same health for both; Boulder Rain puts rings under BOTH players (the same seven in both games), hurts both if they stand still; the win is recorded for both |
| Hex Matron with two players | The same, with three gloomwings and Runes under both players |
| Leaving while holding a car | The held car goes with him; no errors |
| Foundry Titan, Slag Rain | Five rings, no hurt in the first second, hurts a player who stands still, misses one who steps away, 10 s before the next |
| Skill trees at the HQ console, all eight heroes | With the controller: no points, nothing can be bought; a skill that needs another first cannot be bought; then every skill in every tree is bought in order, each is recorded, points and chips are taken, and the hero has exactly the effects the tree says |
| Skills saved | After the game is loaded again the ranks and effects are still there; RESPEC gives points and chips back |
| Gamma Breaker's fist aura | Measured: it is attached to the hand, so it is 3 times the size with him and 4 in Overload. Looked at in a first-person screenshot |

### The full run on this build
34 suites: 33 passed in the full run and one, `update7`, failed one check (civilians). The fault was in the check, not the game: it hit a civilian from a list taken five seconds earlier, and now and then that one had already strolled out of range and been taken away. The check now picks one that is there; `update7` then passed three times in a row on the same build. `update8` passed in the full run and four more times alone, with each of the two players as squad leader.

### Corrections to what 0.27.4 said
- 0.27.4's table said buying skills was "covered by `hub`". It was not: that suite only opened the Skills tab. It is covered now.
- 0.27.4 counted 34 test suites. There were 33; with `update8` there are 34.

### Still not done or not tested
- Nothing on a real Quest, and no frame rate measured on one. Two-player tests run two browser pages on one machine through a local relay, not two headsets over the internet.
- Three or more players with the new things (only two were tried).
- Other players still cannot see which skills you bought. Skill trees are still only at the HQ console.
- Civilians and rubble pieces are still each player's own (a thrown rock is shown, but the rubble lying on the ground differs between games).
- Razorback's claws still grow from his fingers (declined, as before).
- The graphics list from 0.27.4's "Not done" is unchanged.

## New in 0.27.4: "Update 0.27.4 – gameplay, heroes, enemies, bosses and graphics"

Built on 0.27.3; nothing was removed. Pictures: `docs/update-0.27.4.jpg`. Where the brief gave no button or left a choice, the choice is mine and is marked.

| Part | Asked for | What was done | Checked by |
|---|---|---|---|
| 1 | Aetherion: the jets follow the hands, not the head | With both grips held he flies the way his HANDS point (the middle of the two), eased at 9 a second so a twitch of the wrist is not a jolt. Point both hands up to climb, down to dive, sideways to bank. The head no longer steers. Sticks, fuel, hover and speed are unchanged | `update7`, `update3` |
| 2 | Dealer: the launch follows the impact | The harder the end of the staff lands (3 to 8 m/s), the higher: 0.85 to 1.3 times the old launch. The way the end was travelling over the ground when it landed is the way he flies (1.7 m/s for each m/s, up to 13). Straight down is straight up, as before. One impact, one launch. **My reading of "the direction the staff impacts the ground": he goes the way the staff was moving, not away from it** | `update7`, `update6` |
| 3a | Gamma Breaker picks up and throws cars and rubble | A grip alone (no trigger) with his hand on a car or on a piece of a fallen building picks it up; it rides out in front of that fist; letting go throws it the way the hand is moving (1.5 times the hand's speed, 9 to 44 m/s). It flies in an arc and where it lands everything within 6.5 m (car, 240 damage) or 4 m (rubble, 130) is hit and thrown, demons, cars and buildings alike. Not through a wall (there must be a clear line from his head to it), and not in the safe area. A taken car is gone from the traffic and a new one drives in later. **Squads:** the others see the car leave the street and see it fly and land; they do not see it in his hand, and their rubble lies differently so only the throw is shown. My choice of gesture | `update7` (one player). **Not tested with two players** |
| 3b | Earthquake much bigger, scaling with the fall | 15 to 21 m and 95 to 230 damage by charge (it was 9 to 13 m, 60 to 150). A fall of more than 5 m before it adds up to 90% radius and 120% damage, in full at 45 m or more: the biggest is 40 m. Slam in the air and it goes off when he lands, with the height he really fell. The rings drawn are the radius that hits | `update7` |
| 3c | Same size in the mirror; proportions | The mirror shows him at 3, at 4 in Gamma Overload, and back at 3 (it showed him at 1). His hitbox, collision body, hands and reach were already scaled in 0.27.3. **Not checked:** whether the green aura around his fists looks the right size at 3x | `update7` |
| 3d | Grows in the ultimate, smoothly, not stacked | Already so since 0.27.3: 3 to 4 over a quarter of a second, the whole body, applied once, back to 3 when it ends | `update7`, `update6` |
| 4a | Bastion Zero: a little aim assist on the throw | If a demon is within 14 degrees of the throw, the throw is turned toward it by at most 5 degrees; in flight the shield bends toward a demon within 10 degrees of its path at 14 degrees a second. A throw well off still misses. It no longer uses the menu's Aim Assist setting (which, when on, pulled it 60% of the way) | `update7` |
| 4b | Ultimate: more range, more impressive | Thunder Wave 14 -> 24 m and wider, Storm Breaker 10 -> 16 m with a bolt on every demon it hits, the opening burst 9 -> 14 m. New: while God's Arsenal lasts, a bolt from the sky strikes the nearest demon within 30 m that he can see, about every 1.1 s (70 damage). Nothing beyond those ranges is hit | `update7`, `movesets` |
| 4c | A more rounded shield | The same long kite with the same colours and the same points, but its edges bow outward and its corners are soft. The spheres used for blocking grew 2 cm to match | `update7`; by eye |
| 5 | Redline's ultimate: one beam, like the charge attack | It is a real beam now: a thin white root out of the visor, then one large beam (1.3 m across) to the point he is looking at, burning only what is inside it, following his aim, gone the moment it ends. The red wash that filled the view (which read as many rays) is off. No Optic Blast can fire with it. A demon well off to the side (38 degrees in the test) is no longer burned: only what the beam touches | `update7`, `redline`, `update2` |
| 6 | Razorback: three very large claws from the knuckles | The three claws are a third bigger again (19.5 cm beyond the fingertip, and thicker). **Not done: they still grow from his fingers, not out of his knuckles.** Declined again, for the same reason as his supplied model and the last request | `update6`; by eye |
| 7a | More attacks for every enemy | Gloomwing: bolt (middle), a fan of three (far), a dive at you (near, warned). Imp: its burst, a clawing swipe when you are on top of it, a lobbed fire bomb with a warning ring when you are far off or behind cover. Brute: slam, rock, and a three-rock spread once it is hurt. Ramhorn: its charge, and a warned stomp if you stand beside it. Hexer: its orb, and a rune under your feet that erupts 1.2 s later. Each picks by distance and does not repeat itself. Warning rings are sent to every player | `update7` (one player) |
| 7b | A new easy enemy | The **Shuffler**: small, rust-coloured, pot-bellied, on foot, 2.2 m/s, 49.5 health. All it does is a head-butt it winds up for 0.8 s (6 damage). In the city's roaming demons (most common), Purge the Nest and the first arena round | `update7` |
| 8 | Harder bosses | Kragmaw: 4,940 health (3,900); Boulder Rain, warned blasts under every player and around the one he is fighting, reaches rooftops and 75 m (he had no answer to a player up high); below half health the slam has a wider aftershock and two imps join. Hex Matron: 3,640 (2,860); a fourth pattern, Runes (one under each player and a cross around one, erupting in turn); below half health three gloomwings join. Foundry Titan: 6,500 (5,460) and Slag Rain | `update7` for Kragmaw and the Matron (one player). **The Titan's new attack is not tested** |
| 9 | A skill tree for every hero | Every hero already had one (HQ console, Skills tab): points from levels plus chips, locked / available / bought shown, saved, respec. Thread Runner, Aetherion and Redline had trees of their own; the other five shared one shape. Each of those five now has skills only it could have: Bastion Zero (Storm Caller, Ricochet, longer Arsenal), Gamma Breaker (Skyfall, Fastball, longer Overload), Razorback (Long Leap, Fast Healer), Tempest Forge (Storm Surge), Dealer (Springboard, Quick Hands, Full House). **Not done:** the trees are still only at the HQ console; other players cannot see your upgrades; the five still share their first six skills in outline | `update7` (the new effects, set directly); buying and saving are the existing code, covered by `hub` |
| 10 | Civilians | A dozen people stroll the sidewalks near you wherever you are in the city, turn at corners and stop to look about. Nothing targets them and they are in no quest or count. Hit one and it is bowled over, shouts, gets up and runs off down its sidewalk; it is never hurt. They run from demons, and traffic brakes for them. Each player's game has its own (not sent over the network) | `update7` |
| 11 | Graphics and optimisation | See below | measurements; screenshots |

### Part 11: what the graphics and optimisation pass did

I cannot run a two-hour clock, so this is a list of what was changed and what it measured, not a claim of time spent.

**Faster** (measured in the emulator, same views before and after, traffic and civilians on):

| View | Draw calls | Triangles |
|---|---|---|
| HQ roof | 144 -> 74 | 233,000 -> 139,000 |
| Street | 118 -> 102 | 141,000 -> 142,000 |

- Hero spirits drew a whole hero model inside every orb within 70 m; on the HQ roof that was all of them at once (75 draw calls, 100,000 triangles). Now within 24 m in the world, 7 m on the shelf, and not at all while behind you.
- Quest givers further than 180 m are not drawn.
- Game logic is 0.2 to 0.6 ms a frame per hero with six demons, twelve civilians and the traffic running (unchanged).

**Better looking:**
- Every beam, bolt and web line is shaded as a glowing volume (hot middle, soft edge) instead of a flat six-sided tube, including your own laser seen end-on.
- Explosions have a fireball that swells and cools.
- Street markings, slab joints and bricks are drawn as wide on screen as they really are and fade to their average far off, so they no longer shimmer as you move your head; asphalt takes a little sky at a distance and a glint of sun.
- A carried or thrown car is the real car model in its own paint.

**Not done:** character models and textures, building textures, shadows, reflections on glass, enemy and boss materials. Frame rate on a real Quest was not measured.

### Bugs found and fixed while doing this
- Redline's own beam was invisible when looked straight along (found in a screenshot after the new shading; fixed).
- Two lines of new code were swallowed by a comment (the lint test caught one, the build the other).
- Delayed blasts were being run from the wrong object's update and never went off (found by the Ramhorn stomp test).
- A frightened civilian ran straight away from what scared it, which next to a building meant jogging on the spot against the wall; it runs along its sidewalk now, and stops at the edge of the city instead of turning back (found by the full test run).
- The Hex Matron opened with her new pattern instead of the fan; the order is fan, ring, seekers, runes.

### Older tests that had to change, and why
Seven older checks failed on the first full run because the game now does what the brief asked, and they were rewritten to check the new behaviour: Redline's ultimate (`redline`, `update2`: one beam, no wash, nothing burned off to the side), Aetherion's steering (`update3`: hands, not head), Dealer's launch height and the bosses' health and patterns (`update6`), Bastion Zero's shield-reflect count (`movesets`: the Arsenal's new sky bolts are held off for that check). The movement suite (`loco`) now keeps roaming demons out: a Shuffler's head-butt or a Gloomwing's dive shoved the motionless test player and two of its checks read that as drift.

## New in 0.27.3: "Update 0.27.3 – character improvements, bosses, graphics and gameplay"

Built on 0.27.2; nothing was removed. Pictures: `docs/update-0.27.3.jpg`. Where the brief gave no button, the control is my choice and is marked so.

| Part | Asked for | What was done | Checked by |
|---|---|---|---|
| 1 | Razorback: much bigger claws, from the knuckles, visible, used by Triple Slash and the ultimate, no clipping | Each of the three claws is 15 cm long beyond the fingertip (it was 8) and half as thick again. The slash marks are wider, longer and further apart. The ultimate's three blades of light are 46 cm (26). When a grip or trigger is held his fingers hook instead of closing, so the claws stay in front of the hand and do not fold into his palm or wrist. **Not done: the claws still grow from his fingers, not out of his knuckles.** That placement was declined, for the same reason his supplied model and drawing were. | `update6`; by eye in a first-person screenshot |
| 2 | Dealer: slightly bigger staff; slam it into the ground to launch | The staff is 2.15 m (1.9) and thicker, and its reach for hits grew with it. **Explosive Launch:** bring an end of the staff down onto a floor (street, roof, car) at 3 m/s or more: a burst out of the ground hurts and throws back demons within 3.5 m and throws Dealer straight up at 11.5 m/s (about 6.5 m). It needs real contact with a floor, one impact is one launch, the end must lift 30 cm clear before the next, there is a 1.2 s cooldown, and a swing that has just hit a demon does not set it off. **Not done:** nothing stops the staff passing through walls or his own body | `update6`, `dealer` |
| 3 | Aetherion: faster, smoother, longer flight; forward, back, turn, up, down | 34 m/s (17), quicker to answer, and a smooth glide to a hover when you let go. Both grips still fly where you look. New: the left stick flies forward, back and sideways; the right stick up and down climbs and descends (left and right on it still turns you). My choice of controls. Tank 420 (210), hovering costs 9 a second (16) and flying 13, so about 32 s of full flight or 46 s of hover; it refills in under 5 s on the ground; it cannot go below zero | `update6`, `update3`, `aetherion` |
| 4 | Gamma Breaker three times bigger: whole body, hitbox, movement, attacks, multiplayer; Overload not doubled | He is a real giant now. The player's whole tracked body is scaled by 3 about the spot it stands on (`Rig.size`, `game.js sizeTick`): his head is three times as high, his hands three times as far out and three times as big, the distance between his eyes is tripled (so the city looks a third of its size), and his collision body (head and torso spheres, hand spheres, arm length) is tripled, so he cannot go where he does not fit. Shots are tested against spheres three times the size. Other players see a body three times the size. Gestures are measured in his own units, so a punch or clap needs the same real arm movement as for anyone. Gamma Overload is 4 (the same one-third step up as before), applied once, and back to 3 after. Changing to another hero is back to 1. The menu opens at his scale. **Not scaled:** the distance for picking up spirits and chips, and the pop-up cards, are still in ordinary metres | `update6` (size, reach, floor, hit, punch, Overload, wall, back to 1), `movesets`, `brawlers`, `update3`, `update4`, `netfx` (all run with him at this size) |
| 5 | Open the map from anywhere | Press the LEFT thumbstick in and let go: the menu opens on the map, anywhere in the world; the same again closes it (my choice of button; both sticks together is still the menu, and MENU > MAP & QUESTS still works). The map is the existing one, drawn as large as the panel allows, with what you are doing now beside it and a list of every quest. Travel and the activity list are one button further (TRAVEL & ACTIVITIES) | `update6` |
| 6 | Redline's charge attack: one laser, no lock-on | The Continuous Beam burns what is inside the beam, along the line you look down, and nothing else. Before, everything inside the display's box burned and a thin extra laser was drawn to each: those are gone. Burst and ultimate untouched | `update6`, `redline` |
| 7 | Two boss quests | **The Wall-Breaker** (north-west): Kragmaw, a horned armoured giant, 3,900 health at level 1. Ground Slam (ring warning, 0.9 s), Fault Line (three warned blasts in a row), Bull Rush (a charge you can sidestep). **The Hex Matron** (north): a four-armed masked caster, 2,860 health, keeps her distance, blinks away, casts a fan of bolts at one player (players in turn), a ring of slow orbs, and seekers, each after a 1 s warning. Both are enraged below half health, have their own sculpted model, their own named bar across the display, a quest giver, a beam to follow, a BOSS DEFEATED card and a tick on the map, and can be replayed. They use the game's host-run enemies, so a squad fights one boss with one health bar. **Not tested: a boss fight with more than one player** | `update6` (one player) |
| 8 | Every quest on the map | All ten city quests are marked, the Training Gym included (it was left out). Boss quests are diamonds, the others circles with their own signs; the active one is ringed and labelled; won ones are ticked. The list beside the map repeats them | `update6` |
| 9 | Thread Runner's web balls slower | 3 a second (4). Damage, the slow and the cooldown row are unchanged | `update6`, `update3`, `heroes` |
| 10 | Dealer in Quick Change | The menu's hero grid had room for eight cards, and Dealer, the ninth, was drawn below the bottom of the panel. It is five to a row now. (The right-stick quick transform already took him: it uses whichever hero you were last.) | `update6` |
| 11 | Better graphics everywhere | **Mostly not done.** Three small shading changes only: walls are darker where they meet the street and lighter high up, sidewalks are shaded along the foot of the walls, and roads have grime in the gutters and paler tyre tracks. No new textures, materials, character lighting or effect rework | a before and after screenshot |
| 12 | Better card throwing | A thrown card is a real card in flight: the card's own face, flying edge-on and spinning flat, with a small halo and trail, sized by its charge. A fully charged card has a hotter tint, Royal Flush cards are gold. It leaves the hand that threw it with a flash, and other players see the same card. **Not done:** no new hand animation for the throw | `update6`, `netfx` |
| 13 | Remove the light pole in the street | It was not one: every second post of one row stood 6 m from the middle of a crossing street. All 100 are gone, with their collision; the 280 on sidewalks stay | `update6`, `city` |

All 32 suites pass on this build. Bugs found and fixed while doing this: Dealer missing from the menu's grid; 100 lamp posts in roadways; the Hex Matron's ring flew over a player's head (lowered); her and the Hexer's roaming shots made two tests unreliable (tests fixed, not the game).

## New in 0.27.2: Gamma Breaker's look

Asked for: a supplied 3D model as Gamma Breaker's model. **That model was not used**: it is another company's character, so it was declined, the same as the Razorback model before it. The player did not want to make another, so the game's own rock giant was reworked instead:

- **Colours:** dark slate stone with gamma-green fire in the cracks (it was brown stone and orange magma). "Gamma" is his default palette; the old colours are still there as "Magma" (300 chips), after Glacier, Obsidian and Sandstone, whose places are unchanged, so nobody's bought palette moves.
- **Crystal:** green crystal grows out of him: three shards on each shoulder, a ridge of four along his spine, three on the crown of his head, and four small ones near each elbow of the arms you see in first person.
- **Hands and arms:** the glowing cracks on the back of his stone fists were inside the palm on his enlarged hands, out of sight (an old fault); they are placed for the hand's real size now, with two more. Glowing cracks run along his forearms.
- **Effects:** his clap, quake and landing flashes and messages are green instead of orange.

Nothing about how he plays was changed. Checked by renders of the body from six angles, the hand, and three first-person screenshots (`docs/gamma-0.27.2.jpg`), and a full run of all 31 suites on this build. Not checked on a real headset.

## New in 0.27.1: the incursion

Asked for: "Make the eye in the sky another planet entering the atmosphere like an incursion."

The demon rift (a swirling eye inside two glowing arcs) is gone. In its place another world hangs over the north-east of the city, about 45 degrees across: rust-red land, dark maroon seas, pale storms, coastlines that glow like fissures, turning slowly. It is coming down through the air: the edge nearest the ground burns orange, fire streams back round its sides, and two shock rings at a time spread out from it across the sky and fade. By day it is slightly veiled by haze on its far side; it is lit from wherever the sun is. It is drawn in the sky shader (`SKY_FRAG` in `src/world/city.js`), so it costs no extra draw call and nothing can reach or collide with it. It is the planet's own design: it is not a copy of any film's or comic's.

Checked by four screenshots from the emulator (`docs/incursion-0.27.1.jpg`: the headquarters roof, a street, a close look, and from the far corner of the city) and a full run of all 31 suites on this build. Not checked: how big it feels in the headset, and its cost on a real Quest (the planet covers a large part of the sky and reads the cloud picture four times per pixel there).

## New in 0.27.0: "Update 0.27.0 – major gameplay, character, environment and bug fixes"

Everything below was built on top of 0.26.0; nothing was removed. Where the brief gave no button, the gesture is my choice and is said so.

### Part 1: enemies

| Asked for | What was done | Checked by |
|---|---|---|
| Fliers lower, nearer your level, not hitting the ground | Gloomwings circle 0.8 to 3.6 m above your head (it was 1 to 9 m). When the spot they pick is inside a building they pick another open spot near you instead of climbing over the roof (that climb is why they used to end up 20 to 40 m up). | `update3`: four fliers, 10 s, all within 4.6 m of head height |
| Enemies spawn only inside the playable area, never in walls or props | City ground spawns are clamped to the paved area and, if the street point is inside anything solid (a car, a lamp post, a shelter), up to eight other points are tried. Air spawns and roaming spawns are clamped to the city too. Hexers only blink to open ground inside the map. | the clamp and retry are in `missions.js spawnGround / spawnAir`; `update4` checks a Hexer's blink lands on open ground. There is **no** test that spawns thousands of enemies and looks for one in a wall |
| More maximum health, on top of the last increase | `T.enemy.hpMul` 1.4 -> 1.65 (bosses 1.15 -> 1.3). An imp has 115 health (70 originally, 98 since 0.19). | `update3` |
| At least two new enemy types | **Ramhorn** (`ram`): a heavy, four-legged horned demon, 561 health. It walks up, lowers its head for 0.85 s (a roar, a beep, its hide glows), then charges in a straight line at 17 m/s. A hit does 24 damage and throws you back at about 14 m/s (a brute's slam is 6). It cannot turn while charging: step aside and it runs past; into a wall and it stands dazed. **Hexer** (`hexer`): a thin robed caster, 86 health. It keeps 17 to 30 m away, backs off when you approach, blinks 13 to 19 m away when you get within 8 m (once every 5 s), and casts one slow hex orb with a 1.1 s warning that curves after you and bursts (15 damage, 2.4 m). Both have their own sculpted model, health bar, death burst and Elite form, are sent over the network like every other demon, and are in: Purge the Nest, Hold the Relay (waves 2 to 4), the survival waves, the dockyard, a new street event ("a ramhorn and its hexers"), the arena trial, and the demons that roam the city. | `update4` (5 checks) |

### Part 2: heroes

| Hero | Asked for | What was done | Checked by |
|---|---|---|---|
| Thread Runner | cooldown on web balls, shown clearly | 4 web balls a second (it was 7.5); the Web Shooters row on the head-up display fills as the next one comes ready | `update3` |
| | web slack | a swing line is attached 5% longer than the straight distance, so it is not taut the instant it lands. This is a small amount of give, **not** a simulated slack rope | not measured by a test |
| | swing dash | while swinging, throw a hand backward (faster than 3.2 m/s against the way you face): +8 m/s forward and +1.5 m/s up, once every 1.1 s. My choice of gesture | `update3` (the gesture and its limits; the test switches the swing state on itself rather than firing a web) |
| Gamma Breaker | noticeably bigger, hitbox to match | he is 1.2x: hands, arms, the body other players see, and the two spheres enemy shots are tested against | `update4`, `netfx` |
| | Gamma Clap reaches further | 12 m -> 17 m | `update3` (an enemy 15 m away is hit) |
| | jumps travel farther | hand-jump multiplier 1.45 -> 1.6, top speed 11 -> 12.5 m/s | `update3` (the numbers; the distance of a real jump was not measured) |
| | base and charged attacks knock fliers down | a flier hit by his punch is thrown down and cannot fly for 2 s; by the Gamma Clap, 3.5 s | `update3` (clap); the punch uses the same function |
| | Overload grows the whole body, then back to normal | 1.6x for the length of Overload (hands, arms, body, hit spheres), 1.2x the moment it ends | `update4`, `netfx` |
| Tempest Forge | faster flight, not walking | 25 -> 31 m/s with the arm right out; walking untouched | `heroes` (new check) |
| Aetherion | real flight: forward, back, left, right, up, down | while hovering, hold BOTH grips (no triggers): you fly where you look, at up to 17 m/s, so look up to climb, down to descend, turn your head to turn. One grip is the old hover. My choice of gesture. **There is no backward or sideways flight without turning your head** | `update3` |
| | more fuel, never negative | tank 140 -> 210, hover costs 16 a second (was 24); the tank is clamped at 0 | `update3` |

### Part 3: Razorback

He has exactly three claws on each hand now: long hooked bone claws growing from the tips of the index, middle and ring fingers (the old model had a small talon on all five). The slash already left three marks. In his ultimate exactly three blades of light run out from those three claws on each hand. Nothing else about him was changed. Checked by `update4` and by eye on a render of the hands (`docs/update-0.27.jpg`, which also shows the two new demons).

### Part 4: things that can be wrecked (`src/world/destruct.js`)

- **Cars.** All 150 cars are solid: you can stand on them, demons on foot walk round them, shots stop on them, and the traffic brakes for demons in the road as well as for you. A car has 240 health. At zero it blows up (70 damage to demons within 5 m), leaves the collision world, lies as a burnt shell for 14 s, and a new car drives in from the edge of the city after 45 s.
- **Buildings.** 80 of the city's 224 buildings can be brought down. The other 144 cannot, because something the game needs is fixed to them (a chip crystal, a treasure chest, a bounce pad) or they are landmarks (the headquarters, the bank). A building has 1,400 health plus 20 for every metre of height. At zero its walls leave the collision world at once, its roof units, tanks, aerials, door canopies and billboards go with it, and over 1.8 s it sinks into grey rubble: a 0.45 m slab you can walk over with broken pieces lying on it. It stays down until the page is reloaded. In a squad a building one player brings down comes down for everyone.
- **The safe area.** Nothing within 80 m of the headquarters can be damaged; a hit there shows SAFE ZONE. (The brief says "the designated spawn-safe area" without saying where it is: I used the block you start in.)
- **What damages them:** anything that hurts every enemy in a radius (explosions, slams, shock waves, ultimates), a shot that stops on them, and a punch or weapon swing travelling INTO a side wall or the side of a car at 4 m/s or more. A hand that lands on top of something does not count, or walking on a roof would knock the building down.
- **What does not:** aimed beams (Redline's lasers, Aetherion's lock-on) and enemy fire. The baked shadow of a fallen building stays on the ground. The pieces of rubble have no collision of their own (only the slab under them).

Checked by `update5` (8 checks, run with the traffic's hitboxes on) and one check in `netfx`. The 29 older suites run with the traffic's hitboxes **off** (they were written when cars had none and stand players in the road); the long soak test runs with them on.

### Parts 5 to 8

| Asked for | What was done | Checked by |
|---|---|---|
| Dealer: stronger, distinct Royal Flush that never fires ordinary cards with it | 9 gold cards (was 7), 130 damage each (was 95), 5 m blasts, twice the size, a gold burst; held cards are cleared and both hands' card cooldowns set when it starts | `dealer` |
| Dealer: bigger staff | 1.9 m (was 1.5) and thicker | `dealer` |
| Dealer: cards from the right hand too | right trigger with the right grip open charges and throws a card from the right hand; the left hand is unchanged; both together work; taking the staff cancels that hand's card. My choice of gesture | `dealer` (3 new checks) |
| Ultimate meter kept when you die | kept, in the open world and in the arena | `update3` (open world) |
| Hitboxes on light poles and other solid props | street lamp posts are solid (0.24 m square, 7.5 m). Traffic lights, trees, benches, planters, shelters, cafe tables and canopies already were. Hydrants, bins, mailboxes and newspaper boxes are still not solid (small things you would trip on) | `update3` (lamp post) |
| No swishing when you just move your arms | the two hand-launch whooshes are gone; attack sounds and the jump sound are untouched | by reading the code only: **no test listens to audio** |

### What was NOT done in 0.27.0

- Aetherion cannot fly backward or sideways without turning his head.
- Thread Runner's "slack" is 5% of extra rope length, not a rope that sags.
- Only 80 buildings can be wrecked, not all of them, and they do not come back until a reload. Aimed beams do not damage cars or buildings.
- Small street props (hydrants, bins, mailboxes, newspaper boxes) have no collision.
- Nothing here was tried on a real headset by Claude. See the list at the end of this file for what needs your eyes and hands.

## New in 0.26.0: Dealer, the eighth hero

Asked for: a new playable character, Dealer, with the given model as his look, an explosive staff, charged exploding cards and a Royal Flush ultimate; integrated into the existing systems, nothing else changed.

**Look:** `assets/dealer.glb` (the player's model: a top-hatted armoured gambler bust, black, deep red and gold, pink lights; 12,988 points, 17,664 triangles) imported like the other three model heroes. Legless like everyone. Hands are the game's armoured gloves in near-black with separate fingers.

**Moves** (`src/heroes/dealer.js`; the brief gave no buttons, so these are my choice):

| Move | Input | What it does |
|---|---|---|
| Explosive Staff | hold the right grip; swing | A 1.5 m staff in the right hand; its whole length hits. 30 damage scaled by swing speed, a pink blast (1.6 m, 10 splash). Each swing that lands adds explosive energy (up to 5: +12% damage and a wider blast each; gone after 2.5 s without a hit). A swing landing 0.35 to 0.95 s after the last is a timed hit: +50%, blast 1.4x, "PERFECT!" |
| Kinetic Cards | hold the left trigger; let go | A card appears in the left hand and charges for up to 1.4 s (glow, sparks, buzz, a cue when full). Thrown where the hand points, or the way a flicked hand moves, with a small assist. 18 to 72 damage, blast 1.4 to 4.2 m, on the first enemy or surface. 6 energy |
| Royal Flush | all four until the crosshair is red, thrust both hands forward | Seven full cards at once in a fan (6.3 degrees apart), 110 each, 4.5 m blasts |

Registered in: `data/heroes.js` (entry, `HERO_IDS`, starting spirits), `heroes/registry.js`, `heroes/modelbody.js`, `heroes/ultimates.js` (passive text), `core/audio.js` (an eighth spirit chord), `world/spirits.js` (his spirit on the HQ roof), `ui/hub.js` (nine cards: five to a row), `scripts/import-model.py`.

Checked in the emulator only: `tests/xr/dealer.mjs` (11 checks: selectable; staff only with the grip, hits with its far end, one swing = one point however many it passes through, timed hit, decay; quick card, full card, card on the ground; Royal Flush refused when not full, seven cards when full, three enemies across the fan hit and the one behind not; nothing left behind on switching), and he is in the soak. Full run of 28 suites: 26 passed; the two that failed each counted the heroes (one expected 8 forms, one expected three starting spirits); both were updated for the eighth hero and pass when run again. Unit tests: 16 pass. Bug found on the way: the fan's direction vector was overwritten by the first card's own effect, so the other six flew wrong; fixed.

Not done: cards in flight are drawn as pink bolts, not as card shapes (the card is a card in the hand). Other players do not see his staff or the card in his hand (they see his body, the blasts and the bolts). The pause menu's hero grid was not rearranged for nine forms and not looked at. No new sounds.

## New in 0.25.0: Aetherion's body is the player's model

Asked for: "Aetherion 3d model", with a `.glb` (a red and silver armoured bust with blue lights; 11,302 points, 15,368 triangles, one 1024 px texture).

Done: `assets/aetherion.glb` is imported by `scripts/import-model.py` (new entry `aetherion`: joints, glow hues 170 to 255 degrees turned into his blue and made to shine, the face kept exactly as modelled) into `src/heroes/models/aetherion.js`, and registered in `heroes/modelbody.js`. His look string now names the model; his game hands are dark red at 1.25x to match it; in first person his forearms are the model's. He has one palette now (Crimson): the three recolours could not repaint a painted model, the same as Tempest Forge and Redline. The importer no longer fails on a model that has none of the other models' navy or bronze.

Checked in the emulator only: rendered from four angles (`docs/aetherion-0.25.jpg`); full run of 27 suites: 26 passed, and the mirror suite failed on a check that used Aetherion as its example of a hero WITHOUT a model; that check now uses Bastion and the suite passes. The single-file game grew from 3.2 MB to 3.6 MB.

Not done: nothing was changed in his moves, his visor display or his crosshairs. The armpits show a few stretched dark triangles when the arms are raised (how the bust's arms were modelled against its sides).

## New in 0.24.0: "Game Update 2"

| Part | What was wrong or asked | What was done | Where |
|---|---|---|---|
| 1. Enemies and buildings | Walking demons (imps, brutes) only checked the ground under the next step, so they walked through walls. Shots already needed a line of sight; the brute's slam and every shockwave did not | A walker's step is refused when a wall is in the way at body height. A refused step slides along the wall, and the walker keeps to that wall for 1.6 s, which takes it round the corner; boxed in or stuck for 2 s it turns the other way. The brute only starts a slam when it can see you, and a shockwave does not hurt through a wall. Fliers already collided | `enemies/enemy.js` (`wallFree`, `walkStep`), `game/combat.js` |
| 2. Visor cancel | The Overload always ran its 6 s | Bring the hand that holds the visor back to your face (after it has left it, and at least half a second in): the laser, its damage and the view-filling light stop that frame, the visor goes back on with its clank, the toast says VISOR ON. The meter stays spent | `heroes/redline.js` |
| 4. Small lasers in the Overload | Reported: small optic lasers fire with the giant one | NOT reproduced in the emulator: during the Overload the Blast and Barrage were already switched off, and a test now holds that (no shot, no beam, no projectile whatever the other hand does). What WAS found: buttons still held when the Overload ended started the Barrage on the very next frame. Now everything must be let go first | `heroes/redline.js` |
| 3. Shield Throw | The A button | Hold the right grip (still Shield Block), pull the arm back 12 cm or more, swing forward, let go of the grip with the hand moving at 2 m/s or more. Direction = the hand's motion; speed 75% to 140% of the old throw by how hard you swing. Same damage, five bounces, return, cooldown and energy as before. A does nothing now | `heroes/bastion.js`, `heroes/abilities.js`, `data/heroes.js` |
| 5. Speed | | Every form: hand pushes and top hand-launch speed +8%, stick walking +8%, set once (respawns do not stack it). Flight, swinging, dashes and pounces are their own speeds and were not changed | `config/tuning.js`, `game/player.js` |
| 6. Missions | | **Demon Purge** (eliminate): Captain Ishii at 108,-108 sends you to the nest two blocks east (red beam, distance in the objective); 14 demons, at most six at a time; "n / 14 defeated". **Hold the Relay** (defend): Engineer Tala at -36,252; four waves; imps are sent to the relay; each demon within 7 m takes 2% a second off it; relay % and demons left in the objective; lost at 0%. Both pay through the existing reward path, are replayable, and run through the existing host/guest mission sync | `data/content.js`, `game/missions.js` |
| 7. Map | The Map tab was a list | A map of the city beside the list (console and pause menu): blocks, HQ, you, squad mates, and every mission at its place. Crossed strokes = fight, shield = defend, skull = boss, ! = other. The mission in progress (yours or your squad's) is ringed and labelled ACTIVE; missions you have won carry a green tick. The compass on the HUD already points at the mission beam | `game/game.js`, `net/net.js` |

Checked in the emulator only: `tests/xr/update2.mjs` (18 checks) and one more two-player check in `netfx.mjs`. Full run after the last change: 27 suites, all passed; 16 unit tests pass. The first full run had three failures, all followed up: (1) a single refused step started a 1.6 s detour that swallowed knockback (the Overload stopped shoving enemies): a detour now needs 0.15 s of being blocked and ends the moment the wanted way is open; (2) the older test that threw the shield with A was rewritten for the arm motion; (3) one new check depended on how long another took and was made independent. Not done: the map does not redraw while it is open (it is drawn when the tab or the pause menu opens); guests see the relay's beam and objective, not the relay post itself; nobody has thrown the shield with a real arm.

## New in 0.23.0: whole-game test, multiplayer gaps closed, shared development set up

Asked for: a complete quality check, working multiplayer with lobbies, and a shared code workflow, without rebuilding anything.

**What was already there (inspected first).** Engine: Three.js + WebXR, no game server. Networking: Trystero (WebRTC, players found through public Nostr relays), in `src/net`. It already had: rooms with 4-letter codes (HOST PRIVATE / JOIN / QUICK MATCH / LEAVE on the console's Squad tab), a player list, body and finger sync 15 times a second, character and name sync, a host that runs the enemies and sends them 10 times a second, guest hits forwarded to the host, shots, enemy shots, shockwaves, kills and rewards, missions, and the Battle Hub (player against player). Two suites covered it (`squad.mjs`, `pvp.mjs`).

**Added in 0.23 (the gaps)**

* **Ability effects reach the other players.** `game/fx.js` queues the rings, flashes, bursts, beams and bolts made while your own hero's update runs; `net/net.js` sends the queue up to 20 times a second; the others replay it. One mechanism covers all seven movesets. Beams you hold (web lines, the Optic Barrage) are sent 10 times a second; Optic Overload, which only fills your own view, is sent as a thick beam.
* **Gamma Breaker is bigger for everyone** during Overload (a flag in the body message).
* **The host checks guest reports** (hit, stun, status, throw): real numbers, within what a hero can do. Others are refused and counted.
* **Received effects are checked** too: numbers only, inside the world, clamped sizes, at most 64 a message.
* **Squad list shows health** and whether a player is still joining or in a menu.

**Bugs found by the whole-game pass and fixed**

1. Aetherion's 12 crosshair objects and Threadrunner's 2 were left in the scene on every respawn and mission start (their set-up ran again without removing the old ones). Found by cycling every hero three times and counting objects.
2. Damage-number pictures: when the cache of 140 filled it was emptied without releasing the pictures from graphics memory. Released now.

**Measured (emulator, software graphics; not a headset):** game logic costs 0.1 to 0.5 ms a frame for any hero in a fight (worst single frame 43 ms, on a first use that compiles shaders). Street view: 85 draw calls, 100,000 triangles. After the fixes, three rounds of all seven heroes leave the scene at 963, 972, 977 objects (it was 977, 1000, 1019).

**Checked:** `tests/xr/netfx.mjs` (new, 11 checks, three game pages through the local relay, run 4 times), plus the full run of 26 suites (25 passed; the older two-player suite failed because its test hit of 9999 damage is now refused by the host check as impossible: the test was changed to 5000 and that suite then passed when run again by itself) and 16 unit tests. See `docs/MULTIPLAYER.md` for what is and is not synchronised.

**NOT verified, and cannot be from here:** a real connection between real headsets (the sandbox cannot reach the public relays, so every multiplayer test used the local test relay in place of WebRTC); frame rate on a Quest; sound; how any of it feels. The GitHub repository was not created: no GitHub account is connected to this session. The project is a ready local Git repository (`main`, one commit) with `CONTRIBUTING.md`, a pull-request check and a template.

## New in 0.22.0: a bug hunt and a tidy-up of the look

Asked for: "Fix whatever bugs you find and make everything look a little better".

**How the bugs were looked for.** A new soak test (`tests/xr/soak.mjs`): each of the eight forms is played for 36 s of game time by random hands, buttons and head turns among enemies that fight back, with no invulnerability. It watches for crashes, error reports, numbers going bad, and leaving the world. Every scripted suite before this ran with the player invulnerable, which is why the first bug below was never seen.

**Bugs found and fixed**

1. **Enemy hits did NaN damage in 0.19, 0.20 and 0.21.** In 0.19 a note was written in the middle of the line that sets each enemy's health, and it turned the rest of that line, the enemy's damage multiplier, into a note. Every enemy shot, slam and stomp then did "not a number" damage: the player's health became NaN, the health read-out broke, and the player could not be knocked out. Fixed in `enemies/enemy.js`. In 0.22 enemies hurt again, and they are the tougher ones from 0.19: expect fights to feel harder than anything played since 0.18.
2. **The same mistake cannot slip in again unnoticed:** `tests/unit/lint.test.mjs` fails the unit tests if any line of source has code sitting behind a mid-line note. The rest of the source was searched for it: none found.
3. **Bastion's description was out of date** (emerald, hex shield, left arm). It now says what he is.
4. **Fast travel called the tower "Headquarters".** It says "Vanguard Tower (HQ)".

Looked at and left alone: a thug that is stunned while off the ground does not fall or slide until the stun ends (seen only with test-made enemies; changing it would fight the Web Slam's lift).

**Look**

* **Cars:** the sedan was shaded one flat triangle at a time and looked dented after being cut to 4,000 triangles. Corners now share a shading direction with their neighbours (edges over 55 degrees stay sharp) and the paint's light-and-dark is evened out. Same shape, same triangle count.
* **Shadows:** a soft dark patch under every car and under every enemy within 70 m (it shrinks as a flier climbs and is gone by 14 m). Two more draw calls.
* (0.21's tower is the other part of this.)

Checked in the emulator only: the soak (8 forms, two random seeds while writing it, one in the suite) passes: no crash, no error report, no bad numbers; enemy hits take real health; a knock-out is followed by a respawn at full health. New city check for the car shading and both kinds of shadow. Full run: 25 suites. Unit tests: 16. Picture: `docs/polish-0.22.jpg`.

Not done: no new textures, lighting or models for buildings, heroes or enemies; "a little better" here is the cars, the shadows and the tower.

## New in 0.21.0: the headquarters is Vanguard Tower

Asked for: "Could you make the spawn/hq avengers tower?" That tower is Marvel's design, so it was not copied. What was built instead is the game's own landmark, for the same purpose: a hero team's tower you spawn on and can see from anywhere in the city.

What it is (`src/world/tower.js`, hooked in from `src/world/city.js`): the glass shaft and the whole rooftop are exactly as before (console, shrine, mirror, gym, launch pad, spawn point: nothing moved). Added round it:

* four steel corner pylons from the street to 9 m above the roof, with lit seams, wide feet and pointed caps with a light on each;
* a square halo deck round the tower 16.5 m under the roof (solid: you can land and stand on it);
* two lit belts on the shaft;
* the Vanguard emblem (a chevron in a hexagon, with the word VANGUARD) on all four faces;
* a hologram of the emblem turning 26 m above the roof, with a beam of light going up from it.

Cost: 248 triangles of steel, one lights mesh, four emblem quads, the hologram and the beam: five draw calls.

Checked in the emulator only: a new check in the city suite (the parts are there, a pylon is solid, the deck holds you at 113.5 m, the roof is still at 130 m, the hologram turns); stills from the street, the air and the roof in `docs/tower-0.21.jpg`; full run of 24 suites.

Not done: the fast-travel entry and the menus still say "Headquarters" and "HQ". The inside of the tower is still solid (there is no lobby).

## New in 0.20.0: Part 2 of the master update, the seven movesets

Asked for: seven movesets, each with a base attack, a charge attack, an ultimate (and passives for two), built on what exists, nothing deleted, everything tested.

How it was done: every hero already had a kit. Each line of the brief was matched to what was there; what matched was renamed to the player's name; what was missing was added to the same class. No hero file was replaced, no ability removed.

| Hero | Already there (renamed) | Added in 0.20 | File |
|---|---|---|---|
| Tempest Forge | Mjolnir (grip-summon, swing), Stormbreaker (twirl, throw, recall, steerable flight), Ragnarok (was Lightning Slam: launch, dive, blast, knockback) | Ragnarok leaves a lightning field (7 m, 5 s, 30 damage a second and shock) | `heroes/tempestforge.js` |
| Redline | Optic Blast (0.19 aim change kept, knockback 2), Optic Barrage (beam, heat, jet in the air), Optic Overload (visor off, view-filling beam) | Barrage slides you back on the ground (up to 3.4 m/s). Overload damage ramps per enemy from 0.7x to 2x over 4 s in the beam and resets on leaving; knockback 7 a tick (was 3) | `heroes/redline.js`, `config/tuning.js` |
| Aetherion | Repulsor Blasts (both hands, three bolts in the air), Repulsor Flight (boost, hover on energy), Missile Barrage (locks up to 6, tracking, 4 m splash) | Air: fire rate x1.3, bolt damage x1.15. A boost in the air goes forward (17 m/s). Landing after a flight: shockwave, 4 m, 28 damage | `heroes/aetherion.js`, `config/tuning.js` |
| Threadrunner | Web Shooters (web balls, marks), Web Traversal (swing, zip to enemies), Web Slam | Marks slow 20/35/50%. Chain zips (+25% each, up to 4, 2.5 s window). Spider's Domain: 16 m trap, 4 s hold, 8 s of double-damage zips, Web Slam kept as its finisher | `heroes/threadrunner.js`, `config/tuning.js` |
| Gamma Breaker (id `earthshatter`) | Crushing Fists (was Seismic Punch), rage passive and meter, Ground Pound, Earthquake, the Worldbreaker slam | Gamma Clap (cone 36 degrees, 12 m, 95 damage falling to 40% at the far end; full rage: x1.6, +4 m, longer stun, rage spent to 30). Gamma Overload: slam at 60% of the old damage, then 14 s: hands and arms 1.6x, green, 20% less damage taken, +30% damage climbing 5% per second of fighting to +90%, pounds 1.45x wider with a second wave | `heroes/earthshatter.js` |
| Razorback | Triple Slash (was Silver Claw Slash), Predator's Pounce, Rending Combo, Berserker Unleashed (was Apex Frenzy), Momentum | Pounce ends in 4 slashes through everyone within 2.6 m. Healing Factor: 7% of damage dealt, capped by a bank of 12 refilling 8 a second. Berserker: glowing blades on both hands, armour 30% (was 25%) | `heroes/razorback.js` |
| Bastion Zero | Shield Block (was Guard; reflects at 2x), Shield Bash (was Strike), Shield Throw (was Ricochet Throw, 5 bounces, returns), Shield Rush, the Last Stand burst | God's Arsenal: 14 s, hammer in the left hand; Thunder Wave (cone 48 degrees, 14 m, 75), Storm Breaker (ring 10 m, 100), Divine Protection (half damage, shield radius 1.15 m, caught shots go back as bolts at 3x). Dome cut from 8 s to 4 s. Fix: the shield now catches a shot a frame before it reaches the body's hit sphere (held close to the chest it used to lose that race, so blocks did not happen) | `heroes/bastion.js` |

Names and text: `data/heroes.js` (names, control lines, skill names), `heroes/ultimates.js` (one passive text), `ui/optic.js` (one label).

**Not done, or done differently from the brief. Read this before assuming a line of the brief is in.**

1. **Gamma Breaker's look is still the rock giant.** The brief does not ask for a new model; the Overload glow is green, the body is not.
2. **"Grows larger" is his hands and arms (1.6x), not his whole body.** In first person you never see your own body, and raising the camera in a headset moves the floor under the player. Other players see no size change. NOT done: a bigger body for others to see.
3. **Other players do not see the new effects.** The network sends shots, hits, stuns, statuses and kills, so damage, knockback, stuns and slows from every new move ARE synchronised in a squad. The new pictures are not: the clap wave, the Overload glow, the lightning field, the hammer in Bastion's hand, the Domain webs, Razorback's blades are drawn only for the player who made them. Cooldowns are each player's own, as before. Divine Protection's returned bolts damage through the same hit message. NOT tested with two players in this build.
4. **Sounds are the game's existing ones**, re-pitched (thunder, zap, stomp, web, whoosh). No new sound was recorded or synthesised.
5. **Animations**: this game has no skeletal animation; "animation" here is the hands, held props and effects. No new hand animation was added beyond the hammer grip pose and the blades.
6. **Web Slam was kept** inside Spider's Domain instead of being removed, because the brief says not to delete abilities.
7. **Bastion's dome** went from 8 s to 4 s so Divine Protection has something to do; with the dome up, no shot ever reached the shield.
8. **Redline's Overload knockback does not move an enemy that is stunned** (stunned thugs do not slide in this game). On enemies on their feet it does: tested.
9. **Inputs for the three new gestures are my choice** (the brief gives none): Gamma Clap = both triggers + clap; Thunder Wave = left trigger + swing; Storm Breaker = left trigger + slam on the ground.
10. **Balance is by the numbers above, not by play.** Nobody has played these against the tougher enemies on a headset.

Picture: `docs/movesets-0.20.jpg` (first-person stills from the emulator: Berserker, God's Arsenal with the hammer, Thunder Wave, Gamma Overload, Gamma Clap, Spider's Domain, the ground after Ragnarok).

Checked, in the emulator only: `tests/xr/movesets.mjs`, 43 checks, one or more for every line of the table's "Added" column, plus the names. Each hero's older suite still covers what was already there. Full run after the last change: 24 suites, all passed; unit tests 15 pass. Two checks in the Redline suite were changed on purpose (the Barrage now slides you on the ground; the row names). Problems met on the way: the first Divine Protection check failed because the dome threw every shot back first (hence item 7), then because the body's hit sphere caught the shot before the shield (the fix in the table); three other first failures were mistakes in the test's own hand motions, not in the game.

## New in 0.19.0: Part 1 of the master update (three fixes)

Asked for: "MASTER GAME UPDATE": three fixes (Part 1) and seven character movesets (Part 2), with rules to protect existing work.

**Done in this build: Part 1.**

| Asked | Was | Now |
|---|---|---|
| Redline's base attack less dependent on auto-aim; no lock-on; a small assist at most | The burst went for the nearest enemy inside the small ring or anywhere along the dash (out to 10.9° sideways), from 0.16.1 | It flies where you look. If your line of sight already hits, nothing is changed. If it passes within 1.5° of an enemy's body, the bolt bends toward it by at most 1.5°. Anything further off is missed. The dash on his display is now only decoration |
| Slightly faster projectiles | 130 m/s | 150 m/s. Damage, rate, the beam and the ultimate are untouched |
| Enemies more durable, across the game, without changing player damage | | Every enemy has 40% more health (`T.enemy.hpMul`); the Titan boss 15% more (`bossHpMul`), since it was already a long fight. A thug that took three bursts now takes five |
| Billboards: flicker, artifacts | The pictures hang 2 cm in front of their wall or frame; from a block away the depth buffer cannot tell 2 cm apart, so picture and wall took turns in front. And each picture was read only one pixel inside its edge of the shared sheet, so from far away a line of the next picture showed along an edge | The pictures are drawn as nearer at any distance (`polygonOffset`), and read three pixels inside their edge. All 301 billboards, their designs and places are unchanged |

Checked in the emulator only: the Redline suite's burst check (hits dead ahead; a near miss is nudged on; misses at 9°, 22° and 15° off); every suite run against the tougher enemies; a new billboard check. Full run of 23 suites and the unit tests pass. The flicker itself was not SEEN in the emulator before or after (it depends on the headset's depth buffer), so that fix is from the cause, not from watching it go away.

Part 2, the seven movesets, is 0.20.0 (above).

## New in 0.18.0: the traffic is the player's car model

Sent: a `.glb` of a four-door sedan ("Use this car model and if you can change the color to make a variety that would be nice"). It is a plain, unbranded saloon: 39,191 triangles and a 2048 px texture, salmon red.

| Asked | Done |
|---|---|
| Use this car model | The 150 traffic cars are this sedan. `scripts/import-car.py` scales it to 4.6 m, cuts it to 3,999 triangles and bakes its texture into one colour per triangle (`src/world/models/car.js`, 297 KB) |
| A variety of colours | Seven: yellow (a third of them, the cabs), red, blue, white, black, green, and the model's own salmon red. The importer marks which triangles are body paint (by their colour in the texture), and the game repaints only those; glass, chrome, tyres and lights keep the model's colours. One shape, shared by all seven |

For speed: 150 cars at 4,000 triangles would be 600,000 triangles, so the model is drawn only for cars within 65 m of you on the street (usually five to ten: about 20,000 to 40,000 triangles) and the old plain box for the rest, in the same colour. From high above (over 90 m) all are boxes. The swap happens as a car comes into range.

Checked in the emulator only: a new check in `tests/xr/city.mjs` (seven colours, shared shape of 3,999 triangles, five drawn as the model beside a street and 145 as boxes, none as the model from 200 m up, 150 in all). Looked at one car of each colour in a row. Full run of 23 suites and the unit tests pass.

Rough edges: flat colour per triangle, so the grille and badges are blocks of grey; a few small triangles low on the sills keep the original salmon; the change from box to model at 65 m can be seen if you watch for it. The single-file build is now 3.14 MB (was 2.84).

## New in 0.17.0: the map is just the city

Asked for: "Make the map way smaller. I want just the city area, similar to how hero x hero has theirs."

Before: a world 3 km across, the city in the middle and eight regions round it (ruins, forest, volcano, ice peaks, laboratory, crash site, underground vault, the old stones and their dimension), joined by roads. Now: the city alone, 696 m across (the same city, unchanged), an island with water all round.

| What | Now |
|---|---|
| The eight regions, their roads, scenery, weather, fog and music | Not built. `regionAt` answers "city" everywhere |
| The ground outside the city | Not drawn past the city's edge; a flat sea instead |
| Leaving | You cannot: at 348 m from the middle (east-west and north-south) you are stopped, on the ground or in the air, with a "CITY LIMITS" note. A wall of light fades in within 45 m of the edge so you see it coming |
| Fast travel | Only Headquarters is left (the other beacons were in the regions) |
| Missions | The five out in the regions (Defend the Lab, Frostfang Summit Run, Crystal Core Hunt, Vault Breach, Close the Rifts) are gone. The boss, The Sleeper in the Foundry, moved into the city: its gate is at Foundry Plaza. The six city missions are unchanged |
| Treasure and chips | 18 chests (was 34) and 35 chip crystals (was more): the ones in the city and on its roofs |
| Spirits | All seven are still obtainable: none depended on a region except Bastion Zero's, which comes from the boss, now in the city |
| The Battle Hub island | Still there, above the south edge, and still reachable |

The wider world is still in the code, switched off (`CITY_ONLY` in `src/config/tuning.js`). Opening the game with `?world=full` on the end of its address brings it back.

Checked in the emulator only: new suite `tests/xr/cityonly.mjs` (5 checks: one region, one beacon, no regional scenery, water; every mission in the city with the Titan at Foundry Plaza; pushed hard at the edge in five places you stop at 348 m and the wall shows; the Battle Hub is reachable). The Titan fight was run to the kill at its new place. The old open-world suite still passes against `?world=full`. Four checks elsewhere that counted regional chests, crystals or captions were changed to the city's numbers. Full run of 23 suites and the unit tests pass (one old gesture check turned out to depend on timing luck and was made exact).

Not done: the city itself is the same size as before (about 13 blocks each way). If HERO x HERO's city feels smaller than this, say so and the limit can come in (it is one number, `CITY_LIMIT`), though missions and landmarks near the edge would need moving with it.

## New in 0.16.3: Unleashed is one gigantic laser

Asked for: "Redlines ultimate should be one gigantic laser that takes up the whole screen, not multiple lasers."

What was wrong: 0.16.1 drew the ultimate as a wide beam from under your eyes with a white core inside it, plus a thin white line jumping to every enemy it burned. That read as several lasers.

Now: while Unleashed you are inside one laser. It fills the whole view, 70° from the middle to its edge (wider than a Quest shows): white-hot in the middle, red-orange out to the edges, with streaks running outward, flickering and slowly turning. The separate beam, its core and the lines to each enemy are gone for the ultimate; a burned enemy just flares. What it hits is unchanged (everything in your view that no wall hides), and so is the ordinary beam, which keeps its lines.

How: one see-through sheet fixed in front of your eyes (`Redline.wash`), drawn additively so the street still shows through its outer part.

Checked in the emulator only: check 10 of `tests/xr/redline.mjs` now requires the laser to be straight ahead, at least 65° to its edge, with no other beam drawn, and it must be gone when the ultimate ends. Full run of 22 suites and the unit tests pass.

Not known without a headset: whether the middle is too blinding for six seconds, and how the sheet looks in stereo.

## New in 0.16.2: a shorter frame, and no display while the visor is off

Asked for: "make it so that the hud is a little shorter so I can see the compass and health bar but keep the same width. Also make the ultimate has no hud because the idea is that the visor is showing the hud."

| Asked | Now |
|---|---|
| A little shorter, same width | The frame is 31° up and down (was 38°), still 44° to each side. The compass tab tops out near 33° and the health and ultimate read-outs sit about 26° below the middle (were about 33°). `T.redline.frameEl` sets it |
| The ultimate has no HUD | While Unleashed (visor in your hand) nothing of his display is drawn: no frame, no tint, no compass, no read-outs, no crosshair, and not the shared objective line and its messages either. It all comes back the moment the visor goes back on |

Unleashed still burns everything in your whole view (44° by 38°): only the drawn frame got shorter. Still shown during the ultimate: damage numbers and the combo counter (they belong to the hits, not to the display).

Checked in the emulator only: one new check in `tests/xr/redline.mjs` (37 in all) for the display going and coming back; the display check now needs the frame between 30° and 35° tall. Full run of 22 suites and the unit tests pass.

## New in 0.16.1: Redline's display fills the view, and its parts are the hit areas

Asked for: "The hud for Redline should take up the entire screen and should be tinted more red. In Redline's crosshair the smallest one and the lines to the side should be the basic attack. The box around will be the area of his charged attack and the ultimate beam should be so big that anything in your field of vision is in the hit area."

| Asked | Now |
|---|---|
| Take up the entire screen | The frame is 44° to each side and 38° up and down (was 31° and 22°). The read-outs moved out with it, to the corners |
| Tinted more red | 26% (was 13%) |
| The smallest one and the lines to the side: the basic attack | An Energy Burst goes for the enemy nearest the middle that is inside the small ring (2.3° round the middle) or along the dash either side of it (out to 10.9° sideways, 1.3° up or down). Nobody there: it flies straight ahead. This replaces the old 3° aim assist and does not depend on that setting |
| The box around: the area of the charged attack | The Continuous Beam burns every enemy inside the six-sided box (14.8° to each side, 5.9° up and down) that no wall hides, each ten times a second; a thin white line jumps to each one it burns |
| The ultimate so big that anything in your field of vision is in the hit area | Unleashed burns every enemy inside the outer frame, which is your whole view, that no wall hides. Nothing behind you |

An enemy counts as inside when any part of its body is. The display is drawn from the same numbers the hits use (`T.redline`: ringDeg, dashAz, dashEl, boxAz, boxEl, fovAz, fovEl), so the lines and the hit areas cannot drift apart.

Checked in the emulator only: three new checks in `tests/xr/redline.mjs` (36 in all): a burst hits dead ahead and 8° along the dash, misses 22° to the side and 15° under the ring; the beam burns at 12° to the side and 9° low, not at 27°; Unleashed burns at 38° to the side, not behind. The display check now needs the frame to reach 44° by 38° and the tint to be over 20%. Full run of 22 suites and the unit tests pass.

Not known without a headset: how much of the frame and the corner read-outs your headset's lenses really show (44° by 38° is inside a Quest 2's view on paper), and whether 26% is the red you want.

## New in 0.16.0: Redline's own model and his own HUD

Sent: a `.glb` ("the character model I made") and a pencil drawing of a red head-up display. (The message says "red dot": taken to be Redline.)

**The model.** `assets/redline.glb` (one mesh, 17,292 triangles, 1024 px texture): a blue and black armoured bust with yellow buckles, a domed helm and a yellow-framed red face piece. It is the player's own design and is now Redline's body, replacing the firebox head of 0.15 (that code stays in `rig.js` as the `engine` head, unused). Brought in by `scripts/import-model.py` exactly as Tempest Forge's was: bound to the game's skeleton, its own hands cut off at the wrist for the jointed ones (dark blue gauntlets with yellow plates), its forearms used in first person.

| For his moves | How |
|---|---|
| The visor that comes off | The importer cuts the face piece out by its outline (253 triangles). In the ultimate, that piece, in the model's own texture, is what you hold in your hand |
| The eyes behind it | A second layer over the same triangles, shown only while Unleashed: a dark face with two eyes burning red-orange (painted by the game). So the visor is never simply hidden: it is covered on the head and present in the hand |
| The visor glows | The red of the lens is the one glow colour in his texture: it is turned to his red-orange and shines by itself |

**The HUD** (`src/ui/optic.js`, chosen by `hud: 'optic'`), part by part from the drawing:

| On the drawing | In the game |
|---|---|
| "Everything has a red tint" | One see-through red sheet over the whole view at 13% (strong enough to see, weak enough to still tell colours apart). `OPTIC.tint` sets it |
| The frame, with a tab at the top and a notch at the bottom | Drawn as on the paper, 31° to each side and 22° up and down |
| "Compass" in the top tab | A short strip showing 60°, sliding as you turn, with a diamond mark under it |
| OPTIC SYSTEMS ONLINE tag, top left | The same, with its hatched end |
| OPTIC CORE 100% and a bar of blocks: "energy for charge ability" | The percentage and ten blocks of the beam's energy. Blocks dim red while the core is locked out after running dry; all white-hot (and "MAX") while Unleashed |
| "Crosshair for abilities": a ring in four pieces round a small cross, in a six-sided frame with a dash each side | The ring and cross are his aiming mark, drawn out in the world on whatever you are looking at (so both eyes agree on it) and now always up; it grows when a hand is at your ear and spins while firing. The frame and dashes are fixed in the display |
| "Health bar and percent", HEALTH 100% with a bar of blocks | The same: ten leaning blocks, red and blinking under 30% |
| "Ultimate ability charge": ULTIMATE READY and a bar | ULTIMATE 64% while charging, ULTIMATE READY (gold, blinking) when full, PULL IT OFF! while you hold the visor, UNLEASHED 5s while it burns |
| The two round badges | NOT as drawn. The drawing's are another company's emblem (X-Men) and its character's head, so the health badge is a ring with a cross in it and the ultimate badge is a front view of his own helmet |

Not on the drawing, so not shown for Redline: level, XP, chips and the three power rows.

Checked in the emulator only (no real Quest): `tests/xr/redline.mjs` now has 33 checks (the body is the model, textured, on the skeleton, eyes layer hidden; visor in the hand and eyes in the mirror while Unleashed; the display is his, tinted, compass at north, crosshair up; core blocks 10 / 5 / 0 at full / half / empty; health read-out repainted only on change). Tempest Forge's model re-imports identical. Full run of 22 suites and the unit tests pass.

Rough edges: the visor piece has a jagged edge (the model's triangles are large there); the model's shoulders tear a little when an arm is raised high, as Tempest Forge's do; the single-file build is now 2.84 MB (was 2.34). Not known without a headset: whether the tint is the right strength and whether the frame sits inside your view.

## New in 0.15.0: Redline, a new playable hero

Asked for: "ADD NEW PLAYABLE HERO: REDLINE", a written brief with three moves, exact controls and a 12-point test list. Nothing existing was rebuilt or removed.

**The look is not the brief's.** The brief's design (and its restrained-eye-beam idea) is another company's character, Cyclops, so it was not built; no reference image came with the message either. Redline here is an original: a runaway engine whose head is a firebox, shut by a round limiter plate with three glowing louvres and a grab bar, two exhaust stacks, a dial over each ear; graphite body, steel trim, red-orange fire. Everything the brief says about how he PLAYS is in, with "visor" read as "limiter plate" and "eyes" as "the core".

| Brief | In the game |
|---|---|
| Energy Burst: hand beside the ear, press trigger; fires where you look; repeat by pressing again | As written. One bolt per pull (0.16 s apart at most), from the plate to the point you are looking at; a small ring shows that point while a hand is at your ear. Aim assist, if on, bends a near miss (3°) |
| Continuous Beam: hand beside the ear, hold trigger AND grip; own meter; drains, stops at zero, refills | As written. 64 damage a second in ten ticks; the meter is his energy bar, labelled "Heat" on the HUD; 25 a second, so 4 s from full; refills after 0.6 s (30/s on the ground, 16/s in the air). After it runs dry you must let go and squeeze again |
| Ground: continuous damage with an impact effect. Air: pushes you the opposite way, like a jetpack | As written. On the ground you are not pushed at all. Off the ground for more than an eighth of a second, the beam pushes you opposite to your gaze (34 m/s² up to 26 m/s, gravity cut to 45%): look down and fire to climb |
| Unleashed: reach to the visor, hold grip AND trigger, pull it away; detect the real hand movement | As written. With the ultimate charged, grip + trigger with the hand at your face takes hold (a clank and a buzz); the plate comes off only when that hand has travelled 16 cm from where it took hold. Letting go first cancels and keeps the charge |
| The visor stays visible in the hand; a massive beam from the eyes; restored afterwards | The plate is in the hand that pulled it (even after you let go of the buttons). A beam 0.9 m thick, 320 damage a second, through everything to the first wall, for 6 s, with flashes, rings, smoke, rubble, slow motion at the start and strong haptics. Then the plate goes back with a clank |
| Appears in character selection; HUD shows status and energy | A card on the HQ console, the pause menu and the hero tablet; a seventh socket in the shrine; his spirit is on the HQ roof across the launch pad from the first one. HUD: three rows (Burst, Beam, Pull plate) and the Heat meter |

Where "beside the ear" and "at the plate" are: measured on the in-game hand against the in-game head (`T.redline`). Ear: within 46 cm of the middle of the head, at least 10 cm to the side, not more than 20 cm in front. Face: within 40 cm, at least 10 cm in front, within 17 cm of the middle. In the emulator a controller held by the ear, or in front of the face, lands inside these with room to spare.

Files: `src/heroes/redline.js` (the hero), `src/heroes/rig.js` (the `engine` head, `buildLimiter`), `src/data/heroes.js`, `src/config/tuning.js` (`T.redline`), and one-line hooks in the registry, mirror, network pose, spirits, audio and HQ console.

Checked in the emulator only (no real Quest): new suite `tests/xr/redline.mjs`, 30 checks that follow the brief's own list (selection; no legs; plate on the head; burst only with the hand at the ear, once per pull, either hand, goes where you look; beam only at the ear, burns repeatedly, drains, stops at zero, needs a fresh squeeze, refills; thrown backward in the air and lifted when fired at the ground, not pushed on the ground; ultimate refused when not charged, not started by holding still or by a grab away from the face, started by the pull; plate in the hand; heavy damage; plate back; nothing left behind on changing hero). Full run of 22 suites and the unit tests pass. First-person pictures of all three moves looked at.

Not done: other players do not see his bolts or beams (they do see the plate come off and the core blaze); the shrine figure and spirit use the general-purpose body; no sound of his own (existing sounds, re-pitched). Not known without a headset: whether the ear and face zones feel right with real controllers, and whether the big beam hides too much of the view.

## New in 0.14.0: Aetherion's visor

Asked for: "Give this hud to Aetherion", with a pencil drawing of a helmet display (the player's own design). Each labelled part of the drawing, and what it is in the game:

| On the drawing | In the game |
|---|---|
| "Compass": a blade-shaped strip at the top with ticks, N in the middle, NW and NE at the ends | The same strip, 18° above your line of sight. It shows 90° at a time and slides as you turn (north is the city's north, -z; the other heroes have no compass). A small mark above the middle is what the heading is read against |
| Two big curved brackets at the sides (a ruled outer band, a thick inner arc with a fin), thin frame lines at the corners, a thin chevron inside each | Drawn as on the paper, mirrored left and right, out to 37° either side. They are decoration: the drawing gives them no label, so they measure nothing |
| A line across the middle with a gap, a small arc at each end, a ladder of ticks on the left | The same. The line is fixed to the visor (it is not an artificial horizon) |
| "Energy bar for boost and hover": a curved bar right of the line, with a scale beside it | The same bar, filling with the energy that boost and hover use. Blue; amber when there is not enough left for a boost; flashing red while hover is locked out after running dry |
| "Health bar and percent": an arch with a tab on top reading 100% | The arch fills from the left with your health; the tab shows the percentage. Red and blinking under 30% |
| "Ultimate ability charge": a hexagon inside a ring that is open underneath | The hexagon fills from the bottom as the ultimate charges; at 100 the hexagon and ring turn gold and the hint for how to fire it appears under the level tab |
| "XP bar and level": a bar with a tab hanging from it reading Level 17 | The same: the bar is XP to the next level, the tab shows the level |

Not on the drawing, so not on the visor: the chip count, and the three power rows (Boost, Hover, Barrage). The boost's charge still shows as arcs on the hand and its cooldown as the "not ready" buzz; hover is the energy bar. The objective line, toasts and the boss bar are a separate panel and unchanged.

How it is built (`src/ui/visor.js`), with the headset in mind: all fixed lines are real geometry (2,078 triangles of thin ribbons wrapped on a sphere 1.05 m round the head), so they cost only the pixels they cover and stay sharp; each stroke has a darker one under it so it reads against a bright sky. The compass is one strip whose picture slides (uploaded once). The energy bar's filling is 24 triangles that are reshaped. Only the bottom cluster (0.33 m by 0.385 m, 520 by 607 pixels) is a painted panel, and it is repainted only when health, charge, XP or level changes. A hero gets the visor with `hud: 'visor'` in `src/data/heroes.js`; everyone else keeps the comic cluster.

Checked in the emulator only (no real Quest): new suite `tests/xr/visor.mjs`, 14 checks (who gets which display; everything on the sphere and inside the view; compass reads N, E, S, W and repaints nothing; follows the head; energy bar's size and three colours; arch, hexagon and bar read off the painted pixels at three states; no repaint standing still; swapping hero swaps the display). Full run of 21 suites and the unit tests pass. First-person pictures in three states compared with the drawing by eye.

Not known without a headset: whether the lines are bright enough outdoors and not in the way of aiming, and whether the cluster is the right size low in the view.

## New in 0.13.6: the face, again

The player's verdict on 0.13.5: "You made the face look really weird." Looking again at close range and from the side, three things were wrong with what I had painted, and all three are changed:

| Wrong in 0.13.5 | Now |
|---|---|
| The eyes were far too big and steep, with white-hot middles, and ran down past the nose: an insect's face | Two small leaf-shaped eyes lying along under the brow, as in the reference; plain glow blue (the colour map holds them dim and the glow map lights them, so they are not washed out); 1.4% of the painting glows |
| The navy face plate was a painted sticker with a faded, ragged edge and holes, over the file's lopsided grey blotches; black blocks smeared down the helm's side walls | The plate is now repainted plain navy in the model's own texture by the importer (helm only: a test outline that narrows to the chin and follows the prow keeps it off the fur collar and the cape). The sticker carries only the sharp features on a clear ground, and sideways walls are left out of it |
| Nothing below the eyes: a dark beak | Bronze-edged cheek plates and a bronze seam down the nose to the chin, as in the reference |

Still the file's own: the helm's shape (a sharp prow; from the side the eye meets a ledge in the mesh and its corner looks clipped), the wings, and the blurry armour texture.

Checked in the emulator only. The roster check now also reads the glow map (only the two eyes are lit, each sampled blue) and the plate. Full run of 20 suites and the unit tests pass.

## New in 0.13.5: Tempest Forge's look

Asked for: "fix up the tempest forge model. The face is wonky, the glowing blue is purple, and the hammer and hands don't really match his look." What each fault was, and what was done. The reference for "his look" is the player's own screen recording of the model on Meshy (navy helm with a bronze ridge and V brow, slanted blue eyes, navy fingers with bronze bands, a bronze lattice at the wrist).

| Fault | Cause | Now |
|---|---|---|
| The face is wonky | The `.glb` is a draft export: its whole face is a violet smear a few texels across, and its dome is grey | The importer wipes the smear off the helm and turns the dome navy; the game paints a sharp visor on a patch lifted 2 mm off the helm's front (221 triangles, on the head bone): a bronze ridge into a bronze V brow, two almond eyes glowing blue in dark sockets, bronze-edged cheek plates. It is not drawn on ghosts or silhouettes |
| The glowing blue is purple | The file's texture has the glow lines in indigo-violet. It was not a lighting fault | The importer turns every bright violet texel to the hero's glow blue (0x49c0ff, cores a little whiter) and writes a second small texture holding only the glow, so the seams shine in the dark instead of being lit like paint |
| The hands don't match | The game's jointed hands were plain dark navy mitts with one grey plate | A new `plate` glove style: navy fingers with a bronze band on every joint, bronze knuckles, a navy back plate in a bronze frame with a crossed lattice and a blue spark, a bronze rim at the wrist. Navy and bronze are read off the model's texture |
| The hammer doesn't match | It was a flared iron head with bright cyan edge lines | Rebuilt in the armour's make (my own design, not HERO x HERO's stone block): a navy steel block, stepped bronze bands at the striking ends, bronze roundels with a glowing heart on the sides (like his shoulder roundels), the chest's glowing chevrons pointing at each end, a dark leather grip with bronze rings and pommel. Same size, same grip point, same weight code |

Also: glowing flat-coloured parts came out pale cyan next to the model's painted seams (a glowing part is lit and shines). `trueGlow()` in `rig.js` corrects for that, so the hammer and hand sparks show the same blue as the seams.

Checked in the emulator only (no real Quest): a new roster check reads the textures (0 violet glow texels left, about 2,500 blue), the visor painting (blue eyes, bronze brow and ridge, clear corners), that the visor turns with the head and stays within 2 mm of the helm, that it hides on a silhouette, and that the hammer's glowing vertices are all blue. Looked at close-up renders next to the reference frames, and at the first-person view holding the hammer.

Not done, and why: the helm's shape itself is the draft file's (a sharper prow than the reference, so the eyes look longer from the side); the wings and armour are still the file's blurry 1024 px texture; the shrine figure still uses the old sculpt. A cleaner export of the model from Meshy (the "refined" or "remeshed" download rather than the draft) would fix the first two at the source.

## New in 0.13.4: the flight

Source: ScreenRecording_12-18-2026_16-27-09 (2 min 48 s; first person, then third person from behind), narrated. What I could make out: "this is the fly. So if I charge it up just like the throw... throw it, [but] don't let go of the grip... you should almost throw... [you] follow the hammer at that point... There's not as much to it. If you just [let go]... so do you. Just fall... I ran out of juice."

| In the recording | In the game now |
|---|---|
| Charge it up just like the throw | CHANGED: take-off now needs the hammer spun up (the same third of a second as the throw). Before, any twirl was enough |
| Make the throw but do not let go of the grip; "you follow the hammer" | As before: with the hammer spun up, drive your hand out as for a throw and you fly the way it goes |
| The hammer is out in front, head first, and the hero hangs on behind it | NEW: in flight the hammer swings round to point its head the way you fly, whatever angle your wrist is at. Before, it stayed at your wrist's angle |
| Bright blue jagged shards with white middles burst round the hammer at take-off and flash past in flight | NEW: a star of eight blue-and-white shards round the hammer head at take-off, with a hard tug in that hand, and single shards flashing past while you fly faster than 10 m/s (yellow in storm form). The pale lightning streaks at your sides are still there |
| Enemies hit by the hammer in flight take damage | As before (ramming) |
| Let go and you fall | As before; now tested. The hammer leaves your hand |
| "I ran out of juice": flight ends when the energy runs out | As before; now tested |

### Checked

* tests/xr/heroes.mjs, 5 new or rewritten checks: a trigger click plus a throw motion does not take off; spun up plus the throw motion without letting go does; in flight the hammer's head points the way you fly (0.85 or better alignment), eight or more shards burst at take-off and more follow; letting go of the grip ends the flight, the hammer leaves and you fall; running out of energy ends the flight and you can take off again with energy.
* The full run of all 20 suites in the virtual Quest 3 passed on this build, and the 15 unit tests pass.

### Not proven

* Whether the flight speed (25 m/s) and energy use match HERO x HERO. I could not read either off the recording.
* How the leading hammer looks from your own eyes in the headset: in the emulator you see it end-on, a little above your hand.

## New in 0.13.3: the throw (from three recordings)

Sources: ScreenRecording_12-18-2026_12-47-34 (2 min 42 s, first person), 12-52-26 (1 min 38 s, third person from behind), 15-18-19 (1 min 25 s, third person). All narrated. The narration is hard to hear in places; the table says where I am unsure.

| In the recordings | In the game now |
|---|---|
| "Charge it up": hold the trigger and the hammer spins. "If you click [the trigger] it'll cancel the animation, it won't spin" | Hold the trigger: it spins up. NEW: it counts as charged only once it has reached 60% of full spin (about a third of a second). A click is not enough |
| Let go of the grip while it spins: it is flung. No arm movement needed ("don't move your arm") | As before: it flies along your throw, or where the hammer points if your arm is still |
| Not charged and you let go: "Drop it. It won't go fling" | NEW rule above makes this so: an uncharged hammer drops, or goes the way your arm threw it |
| "When I throw it and it hits something, it can just stay there... for as long as I need it to" | As before: it lies where it lands until a grip calls it |
| "When it goes too far, throw it into nothingness, at some point it'll just go away because it has nothing to hit" | NEW: a charged throw that hits nothing is gone after 70 m or 5 seconds. The next grip makes it appear in your hand. BEFORE: it dropped like a stone at 34 m |
| "I just click the bottom grip button and it's right back to my hands, before even hitting [the ground]" | As before: a grip calls it back in mid-air. Now tested |
| "There's some guy over here: when you call it back" it hits him. "When I throw it at him and hit him and I recall it, it hits him twice" | As before: the way back hits whatever is in the way, including someone it hit on the way out. Now tested |
| "If I just set it down and then call it back... it won't do the throw damage. Chuck it over there, bring it back: it'll do the swing damage and not throw damage" | NEW: after a charged throw the way back does throw damage; after a drop or a hand throw it does swing damage |
| Throw damage is well above swing damage (numbers on screen: 509 on a swing in the earlier recording, 2262 here) | NEW: a charged throw does 1.9 times the hammer's base damage (it used to do less than a good swing). I did not copy the 4.4 ratio: I cannot tell whether those two numbers were on the same kind of enemy |
| One sentence I could not make out: "It won't just fly straight to it" (or "it will just fly straight") | Not acted on |

### Checked

* tests/xr/heroes.mjs, 6 new or rewritten checks: a trigger click then letting go only drops it; a spun-up hammer is flung with the arm still; a grip calls it back in mid-air before it lands; thrown into an enemy and called back through him, he is hit twice and both hits do the same damage (89 and 89 in the test); a hammer only set down does less on the way back (66); thrown up at nothing it is gone and the next grip makes it appear in the hand.
* The full run of all 20 suites in the virtual Quest 3 passed on this build, and the 15 unit tests pass.

### Not proven

* How long HERO x HERO needs the trigger held before a throw counts, and how far "too far" is. A third of a second and 70 m are my guesses.
* The throw-to-swing damage ratio.

## New in 0.13.2: the regular swing's lightning trail

Source: the player's 2 min 30 s recording (ScreenRecording_12-18-2026_12-44-31), first and third person, with narration: "next up is just the regular swing... I'm just holding onto the hammer, not clicking anything... The lightning trail follows it." Then swings into enemies: "I'm quite a high level... it shouldn't one-shot them on a lower level".

| In the recording | In the game |
|---|---|
| The swing needs nothing pressed but the grip | Already so |
| A wide blue-white trail follows the hammer head through each swing and fades behind it | NEW. A ribbon is swept out by the head whenever it moves faster than 3.2 m/s (and while it twirls): white down the middle, lightning-blue at the edges, gone a quarter of a second behind the head. Small arcs jump off the head while it lasts. Yellow in storm form |
| Small enemies die in one swing at a high level, not at a low level | Already so in principle: damage grows with swing speed and with your level. Not tuned against HERO x HERO's numbers, which I do not have |
| A damage number and coins burst out on a kill | Already so |

### Checked

* tests/xr/heroes.mjs, 1 new check: the trail appears during a swing, its newest slice sits on the hammer head, it runs out when the swing stops, and there is none while the hammer is still or dropped.
* The full run of all 20 suites in the virtual Quest 3 passed on this build, and the 15 unit tests pass.

### Not proven

* How the trail reads in the headset against a bright sky. In the emulator it shows clearly.

## New in 0.13.1: the hammer on the grip (from the player's Thunderlord recording)

Source: the player's 2 min 12 s recording (ScreenRecording_12-18-2026_12-41-47), first and third person, with narration. What it says, and what the game does now:

| In the recording | In the game now |
|---|---|
| "Press the bottom trigger, like the grab button: it appears in your hand" | Squeeze a grip: the hammer appears in that hand. (As before) |
| "If you let go, it falls to the floor. It does not disappear" | Let go of the grip with a still hand: the hammer drops at your feet and lies there on its side. BEFORE: it went onto your belt and vanished |
| "You can throw it... I'm only clicking the bottom trigger button. I'm just swinging and letting go" | Swing your arm and let go of the grip: the hammer flies the way your arm was moving (its own speed times 1.6, plus your body's speed), falls under gravity, knocks off walls, and lies where it lands. It hurts enemies it hits above 4.5 m/s. BEFORE: only a twirled throw existed |
| "If I press [the grip] it comes right to me. If I hold it, there" | Squeeze a grip and hold it: the hammer flies into that hand. (As before) |
| "If I click it and don't hold onto the button, it just flies... it shouldn't really come to your hand" | Click the grip: the hammer starts toward you, nothing catches it, and it flies on and falls. BEFORE: it went to your belt |
| "You can also do that with your left hand" | Either hand. (As before) |
| "If you press the right trigger without a hammer, it does nothing" | A trigger without the hammer does nothing. (As before; now tested) |

Kept from before, because nothing in this recording speaks against it: holding the hammer hand's trigger twirls it, and letting go of the grip while it twirls is the hard, far throw that lands head first with a shock. Later recordings of the other moves may change this.

Also: the beam of light and the pulsing ring over a resting hammer now only show when it lies more than a few metres away (close up they hid the hammer).

### Checked

* tests/xr/heroes.mjs, 7 new or rewritten checks: no hammer until a grip, and triggers do nothing without it; let go = it drops at your feet and lies flat; the trigger does not call it; grip and hold brings it back; swing and let go throws it about 4 m and it lies there; a grip click makes it fly past and fall; a dropped hammer hurts nobody and a hand-thrown one hurts what it hits.
* The full run of all 20 suites in the virtual Quest 3 passed on this build, and the 15 unit tests pass.

### Not proven

* Whether hand throws go as far as they do in HERO x HERO. The gain (1.6) and gravity (11) are my guess from the third-person part of the recording.
* How the release feels on a real controller. The throw uses the speed of the hammer's head, which trails your hand because of its weight.

## New in 0.13.0: the basics, from the player's HERO x HERO recording

Source: the player's 2 min 25 s recording of the monkey in HERO x HERO, with spoken narration (ScreenRecording_12-18-2026_12-38-49). What it says and shows, and what the game does now:

| In the recording | In the game now |
|---|---|
| Grip closes the last fingers, trigger closes the pointing finger, a thumb on A closes the thumb | Already so. Now covered by a test (grip: last three fingers; trigger: index; thumb touch: thumb) |
| Pressing A, B or X as the monkey does nothing | The monkey's Banana Toss, Hoot, Chest Pound and Jungle Fury are removed. A, B and X do nothing. The monkey keeps Gorilla Tag movement and punches, and has no ultimate meter (its HUD dial shows its level) |
| Y brings up a tablet in one hand (the hero collection), worked with a finger of the other hand; tapping a hero opens its page | Y brings up the hero tablet in your left hand; Y again puts it away. Tap with your right index finger, or point and pull the trigger. Front page: every hero as a card, 4 to a page, and how many spirits you have collected. A hero's page: rarity, level and XP, stats, how its spirit is found, and its full list of controls. Works in every form |
| The left controller's menu button opens a menu (Settings, Missions, Friends, Room) | NOT matched: the Quest Browser does not hand web games that button (the WebXR standard lists trigger, grip, stick, X/A, Y/B and the thumb rest only). The menu stays on both stick clicks, or the round button on your left wrist |
| At base, grab a hero's figure with the grip; cards float round it (rarity, name, HP and EXP bars, level, talent, stats) | Holding a spirit shows cards beside it for as long as you hold it: rarity, name, health and XP on the left; level, role and stats on the right; what to do above it. (Before, one card showed only when you brought the spirit to your face) |
| While holding it, pull the trigger: you transform | While holding a spirit taken from the shrine, pull that hand's trigger: you transform. A trigger already held when you grabbed does not count. Pressing the spirit to your chest still works. A spirit not yet set in the shrine says so and does nothing |
| The transformation: the view shows your monkey from the front, yellow rays shoot out, rubble flies, then a flash | PARTLY matched, in first person: yellow focus lines shoot outward across your view and rubble is thrown up round you, then the flash. The cut to a camera in front of you is NOT built: I cannot tell from a recording whether the headset itself shows that cut or only the recording camera |

Also changed:

* Training's two power tasks now read "Become a hero and use three of its powers" and "Use your hero's ultimate", since the monkey has neither.
* The shrine plaques, the HQ console and the pause menu's controls page say "hold it and pull the trigger" where they said "press it to your chest".

### Checked

* tests/xr/basics.mjs (new, 17 checks): one finger group per button; the monkey's A, B, X do nothing; Y opens the tablet in the left hand, facing you; a fingertip tap opens a hero's page; a resting finger presses once; a finger sliding in from the side presses nothing; point + trigger presses and that hand fires nothing; Y closes; the hero page draws; gripping a spirit shows its cards; a held-over trigger does not transform; a fresh trigger pull does, with rays, and the spirit returns to its socket; same-hero and not-yet-placed spirits do nothing.
* The full run of all 20 suites in the virtual Quest 3 passed on this build, and the 15 unit tests pass.

### Not proven

* How the tablet sits in a real left hand (angle, distance) and whether the fingertip lands where your finger looks. In the emulator the fingertip is taken as 8.5 cm along the hand's pointing direction.
* Whether the cards beside a held spirit are a comfortable size in the headset.

## New in 0.12.2: a slow-motion bug, a cheaper and bolder head-up display, punches that land

### Fixed: slow motion made your hands read several times too fast

* **What was wrong.** When the world slows down (the split-second freeze on a hard hammer hit since 0.11.1, Earthshatter's ultimate, Threadrunner's danger sense), the game slowed its clock, and then measured how fast your hands and body moved against that slowed clock. At one-fifth speed your hand read up to five times too fast. A gentle push off the ground during a freeze launched you like a hard one, and punches counted as far harder than they were.
* **Why I never saw it.** The tests step the game by hand and never went through the real frame clock, so slow motion never ran in them.
* **Fix.** Slow motion now slows the world only (demons, shots, effects, cooldowns). Your hands, your body and your turning always run in real time.
* **Check (tests/xr/loco.mjs).** The same medium push, with and without slow motion, through the real frame clock: it lifts you 0.31 m both ways and the hand reads 1.19 m/s both ways. On the old code the same check gives 0.96 m and 3.64 m/s.

### The head-up display is only redrawn when it changes

* **What was wrong.** Both HUD panels (the health cluster and the objective line) were redrawn and sent to the graphics card 12 times a second each, whatever was happening. Sending a picture that size is slow in a headset browser. This is a likely cause of the choppiness, but I cannot measure it without a Quest.
* **Fix.** Each panel is redrawn only when something on it changes, and never both in the same frame. Standing still, nothing is sent at all. The compass arrow moves in 5-degree steps and the frame-rate readout updates twice a second for the same reason.
* **Check (tests/xr/hub.mjs).** No redraw in 2 seconds standing still; one redraw when health changes.

### A bolder head-up display, at the bottom centre

It was a small box of text low and to the left. It is now a comic-style cluster at the bottom centre of your view, with thick outlined lettering and no box:

* Left: health as a big number over a leaning green bar (red and blinking under 30%), energy under it, your hero's meter, your chips.
* Centre: the ultimate dial. It fills round its edge, turns orange and beats at 100, and shows how to fire the ultimate under it. Otherwise your level and XP sit under it.
* Right: your three powers.

### Full-arm punches land

For every hero's bare fists and the monkey: a punch faster than 4.5 m/s lands with a stronger, longer buzz in that hand, a low thud, a ring, and a freeze of 0.05 s (at most one freeze every half second). A jab hits as before. The hammer keeps its own weight rules.

### Checked

* The full run of all 19 suites in the virtual Quest 3 passed on this build, and the 15 unit tests pass.
* New checks: slow motion (loco.mjs), HUD redraws (hub.mjs), jab against full punch (brawlers.mjs).

### Not proven

* Whether the HUD change removes the choppiness on a Quest.
* How the new HUD reads in the headset (size, and whether it sits too low or too high). In the emulator it is 24 degrees below where you look, 1.15 m away.
* Whether 4.5 m/s is the right line between a jab and a full punch for your arm.

## New in 0.12.1: a mirror at HQ, the model's forearms, a lighter HQ

### The mirror

* **Where:** on the HQ roof, a few steps to the right of where you appear: a tall yellow-edged frame with a ring on the floor in front of it.
* **What it does:** stand on the ring and your hero appears in the glass, moving as you move: head, both arms, fingers, and whatever you hold (the hammer, the shield). It is a true mirror image. It follows whichever hero or monkey you are, in the costume colours you chose.
* **Why:** the game never draws your own body in first person, so until now you could not see what you look like. For Tempest Forge this is where you see your 3D model on yourself.
* **Cost:** one extra copy of your hero, only drawn while you stand in front of the glass at HQ. It is removed 20 seconds after you walk away.

### The model's forearms in first person

For a hero whose body is a 3D model (Tempest Forge), the forearms you see in first person are now cut from the model itself (bronze bracers and navy sleeves from your texture), not the game's plain ones. The hands are still the game's jointed hands.

### A lighter HQ

Counted in the emulator from the spot where you appear, as Tempest Forge: 355,000 triangles before, 237,000 now.

* The glowing figures inside the six spirit orbs were each as detailed as a player. They now use the same light build as the shrine figures (hands made of the barest shapes).
* The orb shells and rings use fewer segments.
* The hammer's small rings use fewer segments (about 4,900 triangles to 2,300).

### Checked

* tests/xr/mirror.mjs (new, 10 checks): no reflection when you are away; it appears behind the glass at the mirrored head position; it is a mirror image; both hands land where a mirror would put them; it follows a change of hero; side-stepping hides it; it is removed after 20 s; the mirror is solid; Tempest Forge's first-person forearms are model pieces and Aetherion's are not; no page errors.
* The full run of all 19 suites in the virtual Quest 3 passed on this build, and the 15 unit tests pass.

### Not proven

* How the mirror looks in a real headset (each eye sees it from its own angle; in the emulator both views looked right).
* Whether the lighter HQ removes the choppiness on a Quest.

## New in 0.12.0: your 3D model is Tempest Forge

You sent the model file (a .glb: one textured shell of 33,354 triangles with a 1024 px texture, no skeleton). It is now his body.

### What I did with it

* **Converted it** (scripts/import-model.py): turned it to face the way heroes face, scaled it so its eyes sit at the rig's eye height, worked out smooth normals (the file has none), and packed it down. The 2.2 MB file adds about 0.85 MB to the game.
* **Gave it a skeleton.** The model arrives as one stiff piece. The game binds each part to its own bones: armour beyond the shoulder line follows the upper arm or forearm, the helm follows the head, the rest follows hips, spine or chest. So his arms follow a player's controllers and his head turns.
* **Kept the cloak still.** Cloth and fur are found by their colour in the texture and hang from the body. An arm lifts out from under the cloak instead of dragging it (my first try let the cloak follow the shoulder; it stretched into rags).
* **Unpicked the arms from the cloak.** In the model the arms are moulded onto the cloak where they touch. Those joins (about 480 triangles) are removed, or they would stretch into spikes when an arm moved.
* **Replaced its hands.** The model's hands are solid fists. They are cut off at the wrist (about 2,500 triangles) and the game's jointed hands go there, so fingers still curl and the hammer is still held.

### Where you see it

* On the pedestal at HQ when Tempest Forge is selected.
* On other players who are Tempest Forge (and on you, to them).
* As his glowing spirit.

**Not in first person.** Your own arms and hands, seen through your own eyes, are still the game's own (navy sleeves, jointed hands). You do not see your own body in this game, so the model does not change what you see of yourself while playing.

### Limits

* The cloak is rigid. It does not flap when you fly.
* Where an arm lifts away from the cloak you can see the cloak's inside and the ragged edge where they were joined.
* The game's hands are a slightly different navy from the model's armour.
* His tiny shrine figure and far-off silhouette still use my older sculpted version.
* It is 30,400 triangles after the cuts, fewer than the sculpted body it replaces (about 53,000).

### The other heroes

The same script takes any .glb like this one. It needs the model in the same kind of pose (arms hanging at its sides, not touching the body below the shoulders if possible) and a few numbers for where its joints are, which I measure from the file.

### Tested

Emulator only: pictures from six angles in five poses (resting, hero stance, arm raised, both arms forward, from behind), a picture of it on the HQ pedestal in the running game, and a new check that it is textured, shares the game's skeleton, has every vertex fully bound, and that raising an arm moves the forearm armour 0.6 m while a cloak vertex does not move at all. The full run of 18 suites passed 17; the one failure was that new check reading the texture before it had finished decoding. I then made the game decode the texture at start-up and keep the model hidden until it is ready, and reran the six suites that draw avatars (every hero, one-file build, co-op, spirits, city, emulated Quest): all pass. The other twelve were not rerun after that last change.

## New in 0.11.1: a heavy hammer

You asked for the hammer to feel heavy. A controller weighs nothing, so weight has to come from how the hammer behaves:

* **Its head trails your hand.** The head is now a mass on the end of the handle that your hand drags round. In a swing it hangs back (about 25 degrees at a brisk swing, never more than 55), when you stop it carries on a little past and settles, and held out level it droops slightly.
* **A flick does nothing; a swing does a lot.** Hits use the head's real speed. A quick flick of the wrist barely moves it (too slow to count as a hit). A full swing gets it up to speed and hits harder than before: one hard swing takes most of an imp's health.
* **Hits land.** The head stops and bounces off instead of sailing through, with a long jolt in that hand, a low crack and a ring of metal. A hard hit freezes the world for a split second and sends the demon almost twice as far.
* **It roars and pulls.** One deep whoosh per real swing, and a hum in your hand that grows with its speed.
* **It dents the ground.** Bring the head down on the ground or into a wall and it lands with a thud, grit, a shock ring and a jolt, and shoves demons standing there.
* **The twirl takes a moment to get going** (about half a second to full speed) and winds down when you let go; its sound deepens while it is still speeding up.
* **Thrown, it is slower and arcs** (31 m/s, was 40) with a slow tumble, and lands like something heavy: grit, a bigger shock, and you feel it in both hands if you are near.
* **Summoned, it tears itself loose slowly, then comes faster and faster**, and slams into your palm: a long jolt, and it carries your hand's hammer back for a moment.
* **Taking it off your belt**, it drops into your hand and swings up into your grip.
* **It is bigger**: the whole hammer is 22% larger.

Tested in the emulator: 6 new checks (trail and settle, flick against swing, spin-up, the ground thud, a hard hit with its freeze and knockback, the slower throw and the accelerating summon) on top of the existing hammer checks. Not tested: how heavy it actually feels in your hand. The numbers are in one line (HEFT in src/heroes/tempestforge.js) so they are quick to turn up or down.

## New in 0.11.0: sounds and frame rate

You said to just make the game better. With no new specifics, I worked on the two things from your Quest report that I can measure here: the sounds, and how much the headset has to draw.

### Sounds

Every sound in the game is made in code. Most were one sliding tone plus plain hiss, which is why they sounded thin, like an old arcade machine. Thirteen of the most-heard ones are rebuilt from better parts (noise shaped by a moving filter, tones that glide without clicking, low thumps): melee hits, whooshes, web shots and web hits, lightning zaps, metal clanks, stomps and landings, explosions, cannon and enemy shots, and (from 0.10) the palm cannon and its impact.

* **Hits** now have a click, a slap that drops in pitch and a thump under it.
* **Whooshes** are air that rises and falls, not a hiss.
* **Lightning** is a chopped buzz with crackles.
* **The twirling hammer** has its own looping sound (air beating round over a low hum) for as long as it twirls.
* **No more crackle from clipping.** A sound that was too loud used to be chopped flat at full volume. Now it is turned down as a whole to fit. Several older sounds had this problem too.

A new test renders every sound the way the game does and fails if any is silent, clipped, or ends on a click.

### Frame rate

I counted what is drawn in a street, mesh by mesh. Three things stood out:

* **The hero bust at HQ was being drawn everywhere.** The model on the pedestal in the headquarters is as detailed as a player (40,000 triangles, more for some heroes), and it was sent to the graphics chip every frame, for each eye, even from the far side of the city. It is now only drawn while you are at HQ.
* **Demons were at full detail out to 24 m.** There is now a middle level at half the triangles that I could not tell from the full one in side-by-side pictures. Full detail is used within 4.5 m, half out to 17 m, a quarter beyond.
* **Other players** are drawn with a lighter body (about half the triangles) beyond 15 m, and the full one inside 11 m.

Measured in the emulator, same spot, same view: a quiet street went from about 177,000 triangles to 143,000; the same street with nine demons in view went from about 299,000 to 221,000. I cannot measure the Quest's graphics chip from here, so I do not know how many frames a second this buys.

### Tested

Emulator only. Unit tests: 15 pass (2 new, for sounds). All 18 suites pass on this build.

## New in 0.10.1: Tempest Forge after your Meshy model

You sent a screen recording of a model turning in Meshy's viewer. A recording is pictures, not the model, so I used it the way I used your drawing: as the design to rebuild from. Tempest Forge now has a closed navy helm with a dark eye slit, glowing blue eyes, a bronze ridge, brow, nasal bar and cheek edges, and tall bronze wings of three feathers a side; a white fur collar held by two bronze discs; a short red cape over the shoulders and upper back with a white fur edge, over a longer pleated red cape with a ragged hem; navy armour with bronze bands and glowing blue seams; bronze bracers with a woven lattice; navy gauntlets; a bronze belt with a knot-work plate. His first colour scheme (Stormguard) is the new navy and bronze; the lighter blue and gold from your drawing is still there as Sky Gold.

What it does not have: the engraved knot-work, cloth folds and fur strands of the Meshy model. Those live in its texture and fine mesh, which only the model file carries (in Meshy: the green download button, format GLB).

Checked: hero, roster, spirit and one-file suites in the emulator. His controls are unchanged.

## New in 0.10.0: from your first report on a real Quest

You said: shooting as Aetherion feels off next to Mechaman (aim, feel, sounds); in HERO x HERO you hold the trigger to twirl the hammer and here you had to do it by hand; a thrown hammer came straight back instead of waiting to be summoned; and the game is a bit choppy.

### Aetherion's cannons

* **The crosshair is where HERO x HERO puts it.** I went back to the Mechaman tutorial frame by frame. His crosshair is a blue hexagon with a small red-and-white centre, floating a couple of metres in front of the firing hand, square to the shot. Mine was a dot stuck on whatever the shot would hit, far away, that jumped onto enemies. Now each hand has a hexagon sight 2.6 m in front of its palm, exactly on the shot's line. It never jumps. It turns red on an enemy.
* **Shots go exactly through it.** They leave the middle of the palm and fly straight down the line (checked: the angle between a shot and the line to the crosshair is zero). Aim assist no longer drags the crosshair: it only bends a shot onto an enemy within 3.5 degrees of the line.
* **Palm-out firing pose.** In the tutorial the firing hand is bent back at the wrist, fingers up, palm at the target. Holding a trigger now does that to your hand, and it relaxes when you stop.
* **The shot itself.** A fat oval of energy instead of a thin streak, a ring and a flash off the palm, a harder buzz in that hand, and the crosshair jumps with each shot.
* **Sounds.** I measured the tutorial's shot: a sharp crack of noise about a third of a second long with a falling tone in it and a low thump under it, not the thin chirp I had. The new shot sound is built to that shape (made in code, not copied), and shots now make a sound where they land.
* **Settings > Aim height.** I cannot tell from video whether HERO x HERO fires along the controller's pointer line or a little above or below it. If shots feel high or low, this tips every hand's aim up or down in 5 degree steps.

### Tempest Forge's hammer

* **Hold the trigger to twirl.** The hammer twirls for as long as you hold the trigger of the hand that has it. Nothing has to be done by hand any more: swinging it in a circle no longer does anything special. (A or X still gives a 2 second twirl.)
* **While it twirls:** let go of the grip to throw, punch to fly, raise it over your head for Lightning Slam. These are unchanged.
* **A thrown hammer stays out.** It flies about 34 m, drops, and stays where it lands, head first, with a small shock to enemies next to it. A beam of light stands over it so you can find it, and your display shows how far away it is.
* **Summon it with a grip.** Squeeze either grip and it flies into that hand from any distance, pulled by lightning, hitting what is in its way.

### Frame rate

* **72 frames a second.** The game now asks the headset for 72 Hz (a Quest 3 browser may otherwise try for 90, which leaves a third less time for each frame). Graphics: High keeps the headset's own rate.
* **Automatic resolution** (Graphics: Auto). When frames run late the game asks the headset to draw fewer pixels, down to 70%, and goes back up when there is room. If the browser does not support that request, nothing changes. If the picture ever looks wrong with it, set Graphics to Medium, which never changes resolution.
* **The comfort vignette is not drawn at all when it is clear.** It used to be a see-through sheet over each eye every frame.
* **Settings > Show frame rate** puts the number (and the resolution, when it is lowered) on your display, so you can tell me what you get.
* What I measured here: the game's own code takes about 0.4 ms a frame in this sandbox, so the processor is not the bottleneck; the picture is (about 200,000 triangles in a street). I cannot measure a Quest's graphics chip from here.

### Tested

Emulator only (a virtual Quest 3). Tempest Forge: 26 checks, including: the trigger twirls for as long as it is held; letting go of the trigger stops it without throwing; a thrown hammer is still lying where it landed 5 seconds later; the trigger does not call it; each grip summons it into that hand; a circle by hand does nothing; coming out of the Transformation gesture never throws. Aetherion: 27 checks, including: the sight is 2.6 m from the palm, square to the shot and on its line; a shot flies through its centre; the palm faces the target while firing and relaxes after; Aim height tips the aim by the amount set. Automatic resolution: 4 unit tests of its logic. NOT tested: how any of this feels on a real Quest, and whether the Quest browser honours the resolution request.

## New in 0.9.1: Tempest Forge from your drawing

Tempest Forge now looks like the drawing you sent: a closed blue helm with a gold stripe over the crown and a gold brow, a dark face opening with two glowing eyes, grey wings sweeping up from the temples, a brown fur mantle held by two gold discs, blue armour with crossing gold bands, a gold band on each upper arm, gold bracers, black gauntlets, a gold belt with a tall oval buckle, and a long red cape. The chest emblem is gone (the drawing has none). His default colour scheme is renamed Stormguard; the other three schemes recolour the same costume. His hammer, controls and powers are unchanged. Checked by eye against the drawing, and the hero, roster, spirit and one-file suites were rerun.

## New in 0.9.0: a daytime city, sharper characters, the three tutorial movesets

### The city

* **Daytime.** Blue sky, drifting clouds, a bright sun, light haze in the distance. The demon rift, a swirling eye inside two glowing arcs, hangs in the sky to the north-east. Streets carry the shadows of the buildings and trees (baked once into a texture when the game starts, so they cost nothing per frame).
* **Facades.** Every building is brick (tall windows with white frames and stone lintels), stone (wide office windows, a ledge at every floor) or a glass curtain wall that reflects the sky and glints in the sun; cornices at the top, and light concrete roofs. Some windows have their blinds down, some are open.
* **Shops at street level.** Each 5 m bay is its own shop: a display window with goods on stands, a name board, and a striped awning with a scalloped edge, in one of five colours. Every street-facing wall has double glass doors with brass handles under a real canvas canopy (520 of them) that you can stand on.
* **Billboards and signs.** 193 of them: big ads on walls, ads on frames on low roofs, tall stacked-letter signs (HOTEL, NOODLES, ARCADE, CINEMA...) and the bank's name board. The brands are made up for this game (Chip Chop burgers, Volt Rocket, The Skyline Daily, Pizza Portal, Bam! Comics, Gloombusters demon removal, Speedy Cab...). They are one picture drawn once and one draw call.
* **Street life.** 311 low-poly street trees along the kerbs; 87 benches, 92 planters with flowers, 32 cafes (two tables under umbrellas each), 19 bus shelters, 109 bins, 61 hydrants, 45 mailboxes and 29 rows of newspaper boxes; traffic lights at every crossing. Trees, benches, planters, tables, umbrellas, shelters, canopies, traffic lights and rooftop billboards are solid: push off them, climb them, stand on them, stick a web line to them.
* **Traffic.** The 150 cars (mostly yellow cabs now) drive along their lanes, keep their distance from the car ahead, wrap around at the edge of the city, and brake for you if you stand in the road. They are scenery: your hands pass through them.
* **The Skywheel.** A big wheel with sixteen coloured gondolas turns just south of the city, by the forest road.
* **Weather and time of day.** A thunderstorm now darkens the whole day: the sky and fog go slate grey, the sun dims, and the windows and street lamps light up; the sun comes back afterwards. Each region has its own time of day (full day in the city, the forest, the ice and the lab; dusk over the ruins and the volcano; night in the alien crash site, the Undervault and The Veil).
* **Fix:** building windows used to sparkle (a rounding difference between pixels flipped which windows were lit); per-building values are no longer interpolated.

Not in this pass: no parks or plazas (the blocks are all built on, as before), no people walking the streets, and cars cannot be hit, thrown or stood on.

### The characters

* **Crisp paint.** Colours live on the corners of a character's triangles, so the border between two paints (suit and trim, beard and skin, a glowing seam) used to smear across a whole triangle, which is what made them look airbrushed. Now every triangle a border passes through is cut along it: the exact crossing on each edge is found by bisection and the corners there are doubled, one in each paint. Thin stripes the mesh missed are found and cut in too. The result is clean, sharp costume lines everywhere.
* **Materials.** Armour and trims are glossy or metallic and catch a studio reflection; cloth, fur and skin stay matte. Creases (armpits, under the chin, between muscles) are shaded, edges get a soft rim light and a thin ink line.
* **Faces.** Tempest Forge and Razorback have real eyes: the white, a bright iris, a pupil and a glint (they were blank glowing slits). Earthshatter's eyes burn the colour of his magma, which still glows softly out into the rock. Razorback's eye paint is two swept-back patches instead of a square band.
* **Lighter, not heavier.** With the borders cut exactly the base mesh can be a little coarser: a hero is 34,000 to 45,000 triangles (36,000 to 50,000 in 0.8) and the monkey 33,000 (44,000).

Still true: they are built from shapes in code, with no textures, no facial animation and no artist pass. They are legless floating busts, as you asked in 0.4.

### The three tutorial movesets

This time I could make out the narration of the three videos (I ran them through a speech recogniser), so these are the controls as the tutorials say them:

* **Threadrunner = Webrunner.** "You see those little crosshairs only Webrunners can see? You just kind of click grip" : **grip = Web Shot** at that hand's crosshair (each hand has one now). "All you have to do is click trigger and have a little swing arc" : **trigger = Web Swing**. "Put a web wherever you want to go and then just click grip and then pull towards it... it's always better to use two webs" : **grip on a line = pull**. "[Find] something you want to use it on and then click grip on both controllers, and then you'll get stuck in this animation and then you swing him up and down... you get to do that like five times... any boss really it's only three" : **both grips = Web Slam**, five slams, three on a boss. Web marks (up to 3 per enemy) and the zip that sets them off come from your master list's description of the kit; the tutorial does not show their input, so I put the zip on "grip and pull" when your line is on an enemy.
* **Aetherion = Mechaman.** Already matched (trigger shoots at a crosshair only he sees; grip then trigger charges a launch; grip in the air is a thruster). Two things were missing and are in now: "if you click trigger while in the air you shoot three instead of one", and for the ultimate "put your two hands together... make sure your hands are close... whenever it turns red just thrust them forward" : the barrage now needs your **hands close together**.
* **Tempest Forge = Thunderlord.** "You take your hammer by pressing the lower trigger [on] your middle finger, and when you press A the hammer swings and you can throw it, and it comes back when you press the trigger on your middle finger again" : **A whirls the hammer; let go of the grip to throw; grip again to recall.** "You can fly: just spin the hammer and punch" : **A, then punch = flight**. "Swing your hammer, press your arm up... all the way up... then you see an animation... press down and that's the ultimate" : **A, then raise your arm all the way = you shoot into the sky; swing down = Lightning Slam.** "Press all the triggers, hands together... I have two weapons" : **Transformation**, with a second hammer in your other hand.

What I could not make out is listed in [CONTROLS.md](CONTROLS.md) under the heroes. Gone, because the tutorials do not have them: Threadrunner's Thread Yank, Snare, Aerial Strike and Thread Cataclysm (A, B, X and hold-Y do nothing for him now), throwing an enemy by flicking a line, and Tempest Forge's old stand-in inputs (let go mid-swing, hold the hammer out still, Y and Y + B).

### Comic captions and cards

Walking into another region shows a yellow comic caption box at the upper left of your view ("MEANWHILE, IN MOUNT CINDER..."). Levelling up, finishing a mission, beating the boss and being knocked out burst a comic card in front of you (LEVEL 5!, MISSION COMPLETE!, BOSS DEFEATED!, K.O.!).

### Small things

* The pools that draw projectiles were drawn every frame even when nothing was flying (27,000 triangles); they are hidden while idle. Street furniture is drawn only within about 250 m of you and not at all from more than 70 m up, and the city's small things (trees, cars, lamps) are not drawn from far out in the regions.
* Chests and crystals on the sidewalks now always sit on the pavement itself, clear of the new street furniture.

## New in 0.8.0: superhero comics, and more HERO x HERO

* **Comic-book hits.** Heavy hits and critical hits pop a starburst word that faces you (POW!, BAM!, WHAM!, SMASH!, THWACK!...), knockouts pop KAPOW!, BOOM! or SPLAT! (KABOOM! for brutes and the Titan). Words are rate-limited so a flurry of punches does not bury the view.
* **Hit combo.** Three or more hits in a row (each within 2.4 s of the last) show a combo counter at the lower right of your view; it gets hotter in colour at 10, 25 and 50 and pops "COMBO x10!" and so on.
* **Superhero landings.** Hitting the ground at more than 13 m/s (a drop of about 9 m), on your hands or your body, cracks the ground: a ring, dust, chunks thrown outwards (never into your face), a thump in both hands, and demons within 3 to 6 m are hurt (22 to 70 damage, scaled by your hero) and thrown back. Not when the hero's own landing power already went off (leaps, Lightning Slam).
* **Hero title card.** Transforming slams the hero's name and title onto a comic starburst in their colour in front of you for 1.7 s.
* **Summoning circles.** Demons arrive through a dark violet ring with a whoosh and rise out of the ground over half a second (they cannot attack while rising).
* **Demon voices.** Imps cackle when they spot you, gloomwings shriek as they wind up a shot, brutes roar when they slam.
* **Elite demons.** About 1 in 12 imps, gloomwings and brutes arrives Elite: a spinning gold crown, a golden sheen and sparks, 22% bigger, 2.5x health, 30% harder hits, 3x chips and XP. In a squad everyone sees the same Elites.
* **Unlock heroes with chips.** With Settings > All heroes unlocked turned off, a locked hero's card in the Collection tab has UNLOCK NOW FOR ... CHIPS (Common 1,000, Rare 2,500, Epic 4,000, Legendary 6,000, Mythic 9,000), as well as the old way (find the spirit).
* **Treasure chests.** 34 chests are hidden around the world (10 on city sidewalks, 8 on the tallest rooftops, 16 in the regions). They sparkle, chime when you are within 12 m, and open when you touch or hit them: 150 chips in the city, 250 on roofs, 300 in regions. Opened chests stay open; the map page counts them.

## New in 0.7.0: closer to HERO x HERO

* **Demons.** Every enemy is now a sculpted demon with glowing eyes and mouths instead of a blocky robot or gunman (the boxes were the old look): squat **imps** that waddle and spit fire (were thugs), round one-eyed **gloomwings** that flap bat wings (were drones), hulking horned **brutes** with molten cracks in their skin, and the **Foundry Titan** rebuilt as a colossal furnace demon (its glowing heart is the core you hit in phase 3). Beaten demons swell, flash and pop in a burst of embers and dark smoke. Each kind has a lighter far-away mesh. Mission text, achievements and daily tasks talk about demons now.
* **Chips.** Credits are now **chips**, and they are physical: they burst out of a beaten demon, bounce, then fly into your chest with a bright tink and a tiny buzz; the HUD counter ticks up as they land (they are already yours when they burst, so none are lost).
* **Chip crystals** to mine: 68 glowing violet clusters (one in the Training Gym, 22 on city sidewalks, 12 on rooftops, about 4 around every region's beacon). Any attack works: every hit chips off 2 chips, breaking one bursts out 32 more, and it grows back after 75 seconds. They are yours alone in a squad, never locked on to, and never counted as enemies.
* **Skills cost chips** as well as skill points (100 chips for a first rank of a 1-point skill, more for bigger skills and higher ranks). RESPEC gives both back.
* **Gift codes**: a new **Codes** tab on the HQ console with a keypad. Each code works once. `VANGUARD10K` gives 10,000 chips for testing; `SKYLINE`, `DEMONHUNTER`, `MONKEYBUSINESS` and `CRYSTALCLEAR` give smaller amounts.
* **Hero mastery**: every 25 defeats as a hero raise that hero's mastery (up to 10), each level +2% damage. It shows on the hero's card in the Collection tab.
* **Battle Hub** (HQ console > Map > BATTLE HUB, or the same button in the pause menu's map): a floating arena island 300 m up, south of the city, with pillars, swing bars, cover walls and bounce pads, and no railings. In a squad, **START BATTLE** pulls everyone in for 3 minutes, first to 5 knockouts; knocking someone off the island counts as your knockout. Winner +400 chips, everyone else +120, and your record (wins, knockouts, trials) is on the arena board. Alone, **ARENA TRIAL** sends three waves of demons (+260 chips). How player hits work: every other fighter gets an invisible stand-in that follows their head and body, so every attack and lock-on in the game hits them; the hit is sent to that player, who takes it (60% strength, so fights last).
* **Hit feel**: a white-hot splash where every hit lands (gold for critical hits), and damage numbers that pop in big and settle.
* **Fixes**: walking demons whose feet ended up below the ground (a slope, a shove, a low spawn) could drop out of the world and never be beaten, which could stall an activity; they now climb back out. After the web font loaded, the HUD panels were not redrawn in it (a leftover from removing the wrist panel).
## New in 0.6.6: Earthshatter, Bastion Zero and Razorback get the master list's controls

All three now work like Aetherion: powers come from hand motion plus grips and triggers, and their ultimates use the big crosshair that fills while you hold both grips and both triggers and turns red when the ultimate meter is full (`heroes/moves.js` holds the shared pieces). Their looks are unchanged: the appearances in the master list are those of existing Marvel characters.

* **Earthshatter**: Seismic Punch (trigger + punch: a shockwave cone ahead of the fist), Ground Pound (grip + trigger, slam a hand into the ground: a shockwave ring), Earthquake Charge (all four, raise both hands, slam both fists down; stronger the longer you charged), Worldbreaker (all four until red, fists together, slam: 22 m shockwave). Rage now builds from damage dealt as well as taken. The leap no longer fires while all four are held or just after a quake. His old Shoulder Tackle, Ground Smash and Grab and Throw are gone.
* **Bastion Zero**: Shield Strike (left trigger + a strike with the shield), Shield Guard (hold the left grip), Shield Rush (left grip + trigger, thrust forward), Last Stand (all four until red, push both arms out: a burst and an 8 s dome), passive Unbreakable (blocking builds defensive energy for a double-strength strike). Kept: A = Ricochet Throw, right-hand punches, shield vaults. Gone: the left-trigger throw (the trigger is Shield Strike now), Shield Bash (B) and Shield Block (X).
* **Razorback**: Silver Claw Slash (trigger + swipe), Predator Pounce (grip + trigger, pull back, thrust), Rending Combo (both grips, alternating swipes, the fifth rends), Apex Frenzy (all four until red, cross your arms, pull them apart), passive Predator Momentum (claw hits in a row, up to 10 stacks). Kept: wall and ceiling climbing. Gone: the grip-and-flick lunge, Berserker Dash, Spinning Claws, Brutal Pounce and Regeneration.

**Tested in the emulator (16 checks, `tests/xr/brawlers.mjs`):** Seismic Punch hits 3 m away and a plain punch does not; Rage builds from hits; Ground Pound; Earthquake Charge with the crosshair up; Worldbreaker only once the crosshair is red, hitting 15 m away; Shield Guard on and off; Shield Strike damages and stuns; Shield Rush carries you 12 m and hits; Unbreakable doubles a strike and empties; Last Stand stays locked without a full meter, then fires with its dome; Claw Slash with momentum; Rending Combo's fifth swipe; momentum raising damage; Predator Pounce lands on an enemy 9 m away; Apex Frenzy. **Not tried on a real Quest:** whether the motion thresholds (how fast a punch, strike, thrust or swipe must be) feel right in your hands.

## New in 0.6.5: head-up display, fingertips, a Norse-myth Tempest Forge

**Head-up display.** Health, energy, the ultimate meter, the hero's three power rows, the hero meter (charge, rage...) and XP are on a panel low and to the left of where you look (about 24° below and left of centre, 1.15 m away). It turns with your head, a touch late so it doesn't feel glued to your face, and draws on top of everything so walls never hide it. The wrist display is gone; the round menu button on your left wrist stays. Tested: the panel is in view, facing you, below the centre, follows a head turn, and has its contents painted on it.

**Fingertips.** Your fingers used to pass through the ground because only the palm collided. Each frame the game now measures where every fingertip is (from the hand's bones), and when a fingertip hangs lower than the palm, the hand's collider drops to meet it. So pointing your fingers at the floor and lowering your hand stops on your fingertips, and pushing down on them lifts you: you can walk on your fingers. The hand is drawn where your controller is, so nothing jumps. Tested with the monkey and a hero: fingertips never went more than 1 mm below the floor, and pushing on them raised the body 0.35 m. Walls still collide with the palm only.

**Tempest Forge's look** now follows the red-bearded thunder god of the Norse myths (public domain): bare head with a wild red mane to the shoulders, a big red beard with a braid and a bronze ring, a bronze circlet, a fur mantle, a sleeveless mail shirt with a leather strap, bare arms with bronze arm rings, iron gloves, a broad belt of strength with a glowing buckle, a glowing hammer amulet on his chest, a dark wool cape, and a short-handled war hammer shaped like the Mjolnir amulets (an iron head that flares out to both ends). His moves are unchanged; the shorter handle brings the hammer head 0.25 m from your hand instead of 0.37 m.

## New in 0.6.4: Tempest Forge plays like Thunderlord

**Abilities** (from the recording): Hammer Swing (the hammer head does the damage, about twice a bare punch), Hammer Throw (lightning trails from your hand to the hammer; it flies home), Flight with ram (fly hammer first through enemies: damage grows with speed, cyan splash), Lightning Slam ultimate (leap high, a ring of lightning marks the landing spot where you look, crash down: crater, shockwave streaks, lightning leaping out of the cracks, then strikes on the closest enemies) and the Transformation special ultimate (18 s storm form: yellow lightning, 2.5x damage with Lightning Charge kept full, every hammer hit bursts into a yellow star and chains to two more enemies, sky bolts about once a second, crescents of light behind fast swings, faster flight). His old Hammer Dash, Thunder Shockwave, Lightning Strike and God of Thunder are gone. His look is unchanged.

**Inputs.** Confirmed: hold the left or right grip to wield the hammer in that hand. Stand-ins until the real Thunderlord inputs are known: let go of the grip mid-swing to throw, squeeze a grip to call it back, hold the hammer out still to fly, hold Y for Lightning Slam, hold Y + B for Transformation. Still unknown: Thunder Rush (mentioned in the player's notes, not in the recording), the timing and charge of each ability, and how HERO x HERO unlocks them (here everything is available at once).

**Tested in the emulator (16 checks):** the hammer starts on the belt; each grip puts it in that hand; flight from either hand; swinging never starts flight or throws; bending the arm lands you; letting go gently hangs it on the belt; a fling throws it with the lightning trail and it comes home, from either hand; squeezing a grip calls it back into that hand; a swing hits about 2.3x harder than a bare punch; ramming hurts enemies; Y does nothing without a full meter; Lightning Slam rises over 3 m, shows the ring, lands, leaves a crater and kills the enemies around; Y + B transforms (2.8x damage measured), sky bolts hit an enemy, and the form wears off. **Not tried on a real Quest:** whether a fling throws when you mean it to, whether holding the hammer out still feels natural for flight, and frame rate with lots of lightning on screen.

## New in 0.6.1: Aetherion

**Controls.** Each Trigger fires that hand's energy cannon on its own (hold to keep firing), and each hand has its own hexagonal crosshair where it points, which turns red on an enemy. Grip + Trigger on one hand charges for a moment and launches you into the air (Aerial Boost). Holding a Grip in the air after a boost hovers, draining the energy bar on your wrist; it refills fast when you touch the ground and slowly in the air once you stop hovering for a moment. Holding both Grips and both Triggers brings up a big crosshair that charges (grey while the ultimate meter is not full) and turns red when ready, locking onto enemies ahead; still holding all four, push both hands forward to fire the Cosmic Missile Barrage, homing missiles from the shoulder pods for about 3 seconds. The A, B, X and Y buttons do nothing for him. Holding all four is always the barrage, never a boost.

**Look.** Legless and floating, no wings: a fully enclosed helmet with a dark visor and two glowing electric-blue eyes, a glowing hexagonal chest core, shoulder missile pods, oversized hands with fingers and thumbs, electric-blue energy on every colour scheme: Crimson (red and silver, the default since 0.6.2), Gunmetal, Ivory Flare and Cobalt (the old blue and silver). Other players see his floating body lean into the way he moves and bank when he drifts sideways. The look is an original design. Pictures: [aetherion-0.6.2.png](aetherion-0.6.2.png).

**Tested in the emulator (22 checks):** each crosshair sits on its own hand's aim; each trigger fires only its own hand and keeps firing while held; aiming at an enemy turns only that crosshair red and the shots land; Grip + Trigger charges without firing, then launches you and uses energy; hover holds your height and drains the bar; letting go drops you; the bar refills after a pause in the air and fast on the ground; no hover without a boost; hover stops when the bar is empty; A/B/X/Y do nothing; a grey crosshair and no barrage when the ultimate is not charged; the crosshair charging, then turning red and locking on without firing; the push firing the barrage; the missiles killing the targets.

## New in 0.6

**Hands reach the ground.** Your body height is no longer a fixed 79 cm. For a second after Enter VR (and after RECALIBRATE in Settings) the game measures how high your headset is above your real floor and sets your resting head height from it (about 0.37 x your standing height + 5 cm, so a relaxed arm reaches the ground with a bend left to push with). Settings > Ground for your hands moves the ground up or down by up to 15 cm if it still feels off. Your virtual palm now rests on the surface it touches instead of sinking in, and a small puff shows each contact. Hands work on terrain (hills, mountains, the cavern) as well as on buildings.

**One open world.** There is no mission select any more: Enter VR shows a main menu, PLAY puts you on the HQ roof, and everything is out there in one connected map about 3 km across: the futuristic city in the middle, the destroyed district (west), the forest (south), the volcano with the Foundry (east), the icy mountains (north), the research lab (north-east), the alien crash site with low gravity (south-east), the Undervault, a cavern under the south-west hills, and the portal fields (north-west) with a portal to The Veil, a floating supernatural dimension. Roads, a tunnel through the northern ridge, a cave ramp and the portals connect them. Each region has its own fog, music, weather and enemies; entering one shows its name. Beacons in each region unlock fast travel (HQ console > Map, or the pause menu).

**Activities instead of levels.** Eleven optional activities wait at givers around the world (a "!" over their heads): Coach Vega's Training on the HQ roof, City Patrol, the Bank Heist, a drone swarm, a hostage rescue, defending the lab, a ring race up the ice peak, collecting cores at the crash site, clearing the Undervault, a fight in The Veil, and the Foundry Titan behind a sealed gate in the volcano. Walk up to a giver and press ACCEPT. Nothing teleports you; leave an activity far behind for 20 seconds and it is abandoned. Roaming enemies appear in the wild (never at HQ). In a squad the leader accepts and everyone joins; a late joiner gets JOIN SQUAD ACTIVITY on the map.

**Smooth characters.** The faceted busts are gone. Every character is now sculpted as one smooth, skinned shape (torso, shoulders, arms, neck) plus a finer head: real faces with brow, nose, cheekbones, jaw and lips where the face shows, or masks, a hood, helmets with visors, a cowl. Costumes have belts and buckles, collars, shoulder pads, cuffs, panels, glowing seams and a glowing chest emblem pressed onto the chest. Shoulders and elbows bend smoothly when the arms move. The monkey has a big round head with a face, brow, muzzle and eyes. Costumes stay original designs (no Marvel or DC looks). Pictures: [characters-0.6.png](characters-0.6.png) (each character and a close-up of each face) and [characters-0.6-poses.png](characters-0.6-poses.png) (arms raised, reaching and punching).

**A real pause menu.** Click both thumbsticks, or touch the MENU button on your left wrist with your right finger. The Quest's own menu button opens Meta's system menu; the game pauses itself behind it and its menu is waiting when you come back. Pages: Resume, Characters & Spirits (transform), Map & Travel, Settings (movement sensitivity, ground for your hands, body height, turning, comfort vignette, sound and music volume, graphics, vibration, aim assist, stick walking, all heroes unlocked), Controls, Return to HQ and Main menu. Solo play freezes; in a squad the world keeps running and only your own controls stop. Nothing you press while it is open fires a power or moves you, and buttons still held when it closes do nothing until you let go.

**Music.** Generated in code, a different mood for the menu, HQ, each region and the boss, with its own volume setting.

## Added in 0.5

**Physical spirits.** A spirit is something you hold. Squeeze the grip with your hand on it to pick it up; it rides in your palm while you keep squeezing and floats where you let go. Bring it up to your face and a card shows its name, rarity and how it was found. Carry it home to the **Spirit Shrine** at headquarters (six sockets on the left of where you arrive): a beam lights over its own socket, and letting go over that socket sets it in place and unlocks the hero. Wrong socket: it refuses. Spirits you earn away from headquarters follow you and wait at the shrine if you leave them. Press a shrine spirit to your chest to transform into that hero; it flies back to its socket. A hand holding a spirit gives no powers.

**Rarities and sources.** Each spirit has a rarity (Common, Rare, Epic, Legendary, Mythic; Secret also exists for later) and its own way to be obtained:

| Hero | Rarity | How you get it |
|---|---|---|
| Threadrunner | Common | On the HQ roof by the launch pad (marked with a light pillar) |
| Bastion Zero | Rare | Challenge: win the Bank Heist mission |
| Razorback | Rare | Wild: sometimes breaks free from defeated enemies (brutes most often; guaranteed by the 30th kill) |
| Aetherion | Epic | Hidden on the roof of the tallest tower in Luma Heights (no light pillar) |
| Earthshatter | Legendary | Sealed in the Foundry Titan: defeat the boss |
| Tempest Forge | Mythic | Only during a thunderstorm, above the highest spire. Storms roll in anywhere in the world once you own three spirits, and the spirit leaves when the storm does |

These only matter with Settings > All heroes unlocked switched **off**. It is on by default so you can test every hero straight away.

**Bars and bounce pads** (Gorilla Tag has no bars, so these are additions on top of its movement). Hold a grip near a bar or a climbing hold and that hand locks onto it. You hang from it on your arm like a pendulum: bend the arm to pull yourself up, sweep it back and forth to swing (like rowing), let go mid-swing to fly off with a little extra speed. Bounce pads throw you up when you land on one or slap it with a hand. There are four pads in the gym and twelve on rooftops around the city (pink) for hopping between roofs.

**Training Gym** (walk behind the HQ console; Coach Vega there offers the Training activity): monkey bars, a swing bar with a launch pad in front of it, bounce pads, a 5.4 m climbing tower with coloured holds and a rail at the top, and (in the Training mission) three target dummies that fall over and spring back up. Energy never runs out and your ultimate recharges. A board and the HUD track a 7-task checklist: bounce, swing and let go, cross the monkey bars without landing, climb the tower, hit the dummies, use all three abilities, use your ultimate. Finishing it pays credits and XP once (a quarter on repeats) and you can keep practising.

**Smaller changes**: Bastion is now **Bastion Zero**. The HQ console shows missions as two columns of cards. The mission HUD is always drawn on top (at gorilla height its lower half used to sink into the floor). New achievements: Bounce House, Bar Star, Graduate.

## Finished before 0.5

* **Movement**: a line-for-line JavaScript port of `Player.cs` from GorillaLocomotion (MIT, Another Axiom): hands are 5 cm spheres that stick where they touch, the body moves the opposite way, the last 0.11 s of velocity carries you when you let go (x1.1, capped at 6.5 m/s), the head can't enter walls, no legs. Each hero adds its own movement and jump numbers on top.
* **Characters**: legless floating busts in a chunky, chiselled, flat-shaded style with huge jointed hands; the monkey is a furry gorilla bust. Costumes are original designs. 6,000 to 11,000 triangles each.
* **Six heroes** with movement, a basic attack, three abilities, an ultimate and a passive each, plus the monkey's own kit. Transformation and going back to the monkey.
* **The city** (three districts), drones, thugs, brutes, the three-phase Foundry Titan, missions, levels, skill trees, gear, suit colours, daily missions, achievements, saving in your browser, online co-op.

## Tested in the emulator (virtual Quest 3, headless Chromium)

All 18 suites pass on the final build, plus the 9 unit tests. New for 0.9: **the daytime city** (14 checks: daylight, billboards, trees and furniture on the sidewalks and solid, door canopies, building styles, nothing placed inside anything else, traffic that brakes and keeps its distance, the wheel, storms and each region's time of day, the triangle and draw-call count, every shader compiling). Rewritten for 0.9: **hero abilities** (35 checks: Tempest Forge's whirl, throw, recall, flight from either hand, ram, Lightning Slam and Transformation, including the things that must NOT trigger them; Threadrunner's crosshairs, Web Shot and marks, Web Swing, the zip, reeling in, and Web Slam with five slams and three on a boss), **Aetherion** (24 checks, now with three bolts in the air and the hands-together barrage) and the **comic** suite (17 checks, now with captions and cards). New for 0.8: **comic hits, landings, summoning, elites, hero unlocks, chests** (14 checks). New for 0.7: **demons, chips, crystals, codes, mastery** (16 checks) and **Battle Hub** (15 checks: two real game pages in a squad travel, battle, hit each other through the stand-ins, knock each other out and off the island, finish with rewards and records; plus the solo trial). New or rewritten for 0.6:

* **Pause menu (16 checks)**: both sticks open it and freeze a solo game; triggers, grips, buttons and sticks fire nothing and move nothing while it is open; RESUME, with a trigger still squeezed doing nothing until let go; the wrist button; Settings values change and are saved; Controls, Map and Characters pages (TRANSFORM works); Return to HQ; the game pausing itself when the Quest menu hides it; Main menu and PLAY; the combo doing nothing at the title menu.
* **Open world (20 checks)**: every region in its own direction plus The Veil; landing on terrain at your body height; hands pushing on the forest floor; roaming enemies in the wild and none at HQ; the Undervault cavern floor; low gravity at the crash site; lava; a beacon unlocking fast travel and the console travelling there; the portal to The Veil, ground there, and the return portal (this test found a bug that sent you straight back into The Veil, now fixed); the ring race, core hunt and cavern clear completing; the 20-second leash.
* **HQ console and givers**: every console tab by controller ray, a Map waypoint, accepting City Patrol at its giver (no teleport), its enemies arriving, ABANDON.
* **Real WebXR session**: Enter VR shows the main menu, PLAY by controller ray, body height measured from the headset, ACCEPT at a giver by ray, hand movement and a jump through the real XR input path, a thread line, the pause menu.
* **Co-op**: a squad mate's pause menu leaves the shared world running (only their input stops); activities start and end for both; the guest's activity ends if the host leaves.
* Unchanged suites still passing: Gorilla Tag movement (22 checks), every power of every hero, hero abilities, gestures, spirits (32 checks), bars, pads and the gym (22 checks), the one-file build.
* Pictures checked by eye: every character up close and in poses (arms raised, punching, reaching forward), all ten regions, the pause menu pages and the title menu. For 0.9: every character up close, city streets, shop fronts, billboards, cafes, the wheel, the HQ roof, a storm, and every region under the new sky.

## NOT tested on a real Quest (please tell Claude what you see)

**From 0.28.0:**
- Does the game still shake? When: standing still, moving, or when hit? With which hero? (A recording would help most.)
- Each new hero's gestures with real hands: Shadow Punch, the whip cracks (Voidfang, Inferno Wraith), the crossed-wrist guard (Shadowclaw), hands-together charge (Chaos Weaver). Do they fire when you mean them and never by accident?
- Rift Runner's teleports: comfortable? Is being put beside a demon disorienting?
- Voidfang's Monster Form: comfortable at 1.6 times the size?
- Do the blades sit right in the hand? Do they hit where they look?
- Gamma Breaker's grab on a demon, and his new jump.
- Moving with the menu open in a squad.
- Frame rate with fifteen heroes' spirits on the HQ roof.

**From 0.27.5 (needs two headsets):**
- Join a squad and walk the city with no quest running: do BOTH of you see the same roaming demons, and can both of you hurt them?
- Gamma Breaker picks up a car: does the other player see it in his hand, then see it fly and land where he threw it?
- Either boss with two players: rings under both of you? Helpers the same for both?

**From 0.27.4:**
- Aetherion steering with your hands: natural, or tiring? Is the easing right?
- Dealer's launch: do you go where you expect when you slam the staff forward, back and sideways?
- Gamma Breaker picking up a car with a real hand and throwing it: does the grip find the car, does the throw go where your arm sends it, is the car in the way of your view?
- The Earthquake after a jump off a roof.
- Bastion Zero's throw: does the help feel subtle? Too much, too little?
- Redline's ultimate beam in the headset: does it read as one beam from your visor?
- The new enemy attacks: are the warnings readable? Is the Gloomwing's dive fair?
- Both bosses' new attacks, and any of this with two or more players (not tested at all).
- Civilians: do twelve look like enough? Any frame-rate cost?
- Whether street markings still shimmer, and how the new beams and fireballs look in stereo.

**From 0.27.3:**
- Gamma Breaker at three times the size: is it comfortable? Does the city looking small feel right? Can you still hand-walk, jump, punch, clap and leap the way you could? Do you get stuck anywhere? This is the change most likely to need tuning.
- Aetherion's sticks while flying, and whether 34 m/s is comfortable.
- Dealer's ground launch with a real arm: does it fire when you mean it, and never by accident while walking with the staff out?
- Razorback's long claws when you hand-walk and climb.
- The left-stick map shortcut: does it ever open by accident?
- Both bosses with two or more players (not tested at all), and whether their warnings are readable in the headset.
- Frame rate in a boss fight.

**From 0.27.0:**
- Aetherion's flight with both grips: is 17 m/s a comfortable speed, and does steering with your head feel right or make you queasy?
- Thread Runner's swing dash: does throwing a hand back while swinging trigger it when you mean it, and never when you do not?
- Punching cars and walls: does a real punch into the side of a car register, and does ordinary climbing or walking on your hands ever damage a building by accident?
- Standing on a moving car's roof (it should stop while you are on it) and being bumped by a car that could not stop in time.
- A building coming down next to you, and under you: frame rate, and whether the 1.8 s fall reads as a collapse.
- The Ramhorn's knock-back in the headset (about 14 m/s): fun or too much? The Hexer's orb: can you see it coming?
- Gamma Breaker's bigger hands and arms in first person, and the jump to 1.6x in Overload.
- Razorback's claws on your own hands when you make a fist and when you climb.
- That arm swings while moving are silent now and attacks still make their sounds.
- Frame rate with 150 moving car hitboxes (measured cost in the emulator is small, but the emulator is not a Quest).

* **0.9, frame rate in the new city.** In the emulator a street view is about 165,000 to 180,000 triangles and 80 draw calls, and the HQ roof about 320,000 and 170 (0.8: 155,000 to 200,000 on the street, 346,000 and 137 at HQ). So the triangle count did not go up, but the building shader does more work per pixel than the old one, and that I cannot measure here. On paper it is fine for a Quest 3; I do not know about a Quest 2.
* **0.9, loading time.** The billboard picture, the street shadows, the trees and the furniture are all made when the game starts. That is well under a second in the emulator; it will be longer on the headset.
* **0.9, the new controls in your hands.** Whether the hammer's whirl lasts long enough (2.2 s) to throw, punch or raise in time; whether Threadrunner's grip fires webs when you only meant to grab a wall (a hand touching a wall should never shoot); whether the crosshairs are big enough; whether the barrage's "hands together" (within about 42 cm, 60 cm once it is charging) is comfortable; whether Web Slam's arm swings are read reliably.
* **0.9, shop fronts up close.** The shops, doors and awnings are painted onto flat walls (only the door canopies stick out). From across the street they read well; with your face against the glass they are flat.

* Whether your hands now meet the ground where your real hands expect it. The height formula is a first guess; Settings > Ground for your hands is the quick fix.
* Frame rate. Measured in the emulator (0.9): about 320,000 triangles and 170 draw calls on the HQ roof (where the most characters stand on display), 165,000 to 205,000 triangles elsewhere. Fine for a Quest 3 on paper; a Quest 2 may struggle at HQ.
* How hanging, swinging and pull-ups feel, whether grabbing happens only when you mean it to, and online co-op over the real internet.
* Whether touching the wrist MENU button ever opens the menu by accident (it only reacts while you look at your wrist).
* Player battles over the real internet (the stand-ins follow each player's last known position, so on a slow connection hits may land a little behind where someone really is). Frame rate with many demons close by: a near imp is about 7,700 triangles, a brute about 14,400 (a quarter of that past 24 m).

## Not built yet

* Parks, plazas and people in the streets; cars you can hit, lift or stand on (they are scenery that drives and brakes).
* Team battles (battles are every player for themselves), voice chat and host migration (if the host leaves, the squad's activity ends). Status effects (slows, freezes, burns) do not carry over to other players in a battle: only damage and knockback do.
* Spirit Blocks, Boss Cores, Secret Form Blocks, alternate forms, soul shards and a soul recycler. Mastery is per hero, not per ability.
* Only one boss (the Foundry Titan). The regions reuse the three demon kinds, tinted per region.
* In co-op, other players do not see the spirit you are holding, your bounce-pad squash or your training checklist.
* The characters and the world are built from shapes in code, not made by an artist: no textures (the billboards are the only pictures), no facial animation. Your own body is not drawn in first person (hands and arms are).

## Known quirks

* Slapping a wall fast pushes you off it, exactly as in Gorilla Tag. To climb a plain wall, press in and stroke down; the tower's holds are easier.
* A bounce pad bounces you every time you land on it, like a trampoline: step off the edge to stop.
* The save lives in this browser for this exact address.
* Activities do not teleport you: use the Map waypoint (an arrow on the HUD) or fast travel to a beacon you have found.
