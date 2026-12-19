# Architecture and how to extend the game

Plain JavaScript modules, bundled by esbuild into one file. Each file starts with a comment that says what it is for.

## Map of `src/`

| Folder | Files | Purpose |
|---|---|---|
| `config/` | `tuning.js` | Every gameplay number in one place (speeds, damage, cooldowns, ranges, enemy stats). Safe to edit from a phone. |
| `core/` | `input.js`, `gestures.js`, `save.js`, `settings.js`, `audio.js`, `util.js` | Controller and hand reading, the saved progress (versioned, migrates old saves), player options, synthesized sound, helpers. |
| `data/` | `heroes.js`, `content.js` | The monkey and the six heroes (costume, movement, powers, controls, palettes, skill trees, spirit hints); activities (where their givers stand), achievements, equipment. |
| `game/` | `game.js`, `player.js`, `rig.js`, `combat.js`, `fx.js`, `missions.js` | The game loop and modes (attract = the 2D page, menu = the VR main menu, world = everything else), the activities (`activities.js`: givers, roaming enemies, race/collect/clear places), the player body and physics, the VR rig, projectiles and punches, pooled effects, the mission director. |
| `heroes/` | `rig.js`, `avatar.js`, `base.js`, `kithero.js`, `kits.js`, `abilities.js`, `ultimates.js`, `powers.js`, `threadrunner.js`, `aetherion.js`, `tempestforge.js`, `earthshatter.js`, `bastion.js`, `razorback.js`, `monkey.js`, `registry.js` | `rig.js` builds every character in code: skinned hands (16 bones, finger curls, poses), first-person arms (two-bone IK), full bodies (about 45 bones, procedural animation, IK to real hands), the hammer and shield props, and the shared character, ghost and silhouette materials. `avatar.js` turns a hero's `look` string into a costume and makes avatars for squad mates, the pedestal and spirits. The rest: shared base, the data-driven KitHero, movement kits, the ability library, ultimates and passives, and one class per hero. |
| `enemies/` | `enemy.js`, `models.js`, `titan.js` | Enemy AI, enemy bodies, the boss. |
| `world/` | `terrain.js`, `world.js`, `citygen.js`, `city.js`, `collision.js`, `spirits.js`, `shrine.js`, `storm.js`, `props.js` | The city layout (pure data, same seed gives the same city on every device), its meshes (about 20 draw calls; `billboards.js` draws the ad atlas and places the signs), box collision, the hero spirits you pick up and carry (rarities, sources, the transformation effect), the Spirit Shrine at headquarters, the thunderstorm event, and the props you move with: bars, climbing holds, bounce pads and the Training Gym. |
| `net/` | `net.js`, `transport.js` | Squad logic and the two ways to talk (Trystero WebRTC, or a WebSocket relay for tests). |
| `ui/` | `panel.js`, `hub.js`, `hud.js`, `pause.js`, `title.js`, `settingsui.js` | Canvas-drawn VR menus with controller-ray clicking, the headquarters console, the HUD, the pause menu and its wrist button, the VR main menu, the shared settings rows. |
| `web/` | `landing.html`, `landing.js` | The 2D launch page: checks, Enter VR, settings, error log. |
| | `main.js` | Entry point. |

## Recipes

**Change how a power feels.** Edit the numbers in `config/tuning.js`. Most of them are the first thing a hero's code reads.

**Add an activity.** Add an entry to `MISSIONS` in `data/content.js` with `at: [x, z]` (where its giver stands), `giver` and `region`. If it uses an existing `kind` (patrol, heist, survival, rescue, boss, race, collect, clear, training) nothing else is needed. For a new kind, handle it in `game/missions.js`.

**Add a hero.** Add an entry to `HEROES` and `HERO_IDS` in `data/heroes.js`:

```
myhero: { id: 'myhero', name: 'Name', title: 'Title', role: 'Role', look: 'knight sh:pads emb:crest glove:gauntlet pat:4 bulk:1.2',  // costume (heroes/avatar.js, heroes/rig.js)
  colors: {...}, blurb: '...', stats: { hp, energy, dmg }, spirit: { hint: 'Where its spirit floats' },
  move: { kit: 'leap', loco: { jumpMul: 1.45, maxJump: 11 } },        // movement kit (heroes/kits.js) + Gorilla Tag jump overrides
  basic: { t: 'fists', el: 'earth', melee: 1.9, dmg: 50 },              // basic attack (abilities.js BASICS)
  s: [{ n: 'Name', t: 'meteor', b: 'A', g: 'raise', el: 'storm', dmg: 85 }, ...],  // three specials: type, button (A, B, X), optional gesture
  u: { n: 'Name', t: 'storm', el: 'storm', dmg: 60 }, p: { n: 'Name', t: 'charged' },  // ultimate, passive
  controls: [...], palettes: [...], skills: kitSkills(...) }
```

Give its spirit a rarity and a source in the same entry (`spirit: { rarity, source, hint }`; rarities and sources are listed in `SPIRIT_RARITY` and `SPIRIT_SOURCES`). A spirit that sits in the city from the start needs a spot in `world/spirits.js` (`placeFor`) and its id in `LIVE_SPIRITS`; earned ones are handed out with `spirits.earn(id, where, why)` (see `onEnemyDown` and `onMissionWon`). The shrine in `world/shrine.js` builds one socket per hero in `HERO_IDS`. Look tokens: head (mask, cowl, helmet, hood, visor, crown, bare, horned, dome, veil, aether, storm, golem, knight, boar, runner), `acc:` (horns, ears, fins, crest, halo, antennae, spikes, plume, leaf, mane), `cape:` (short, long, tattered, scarf, wings), `sh:` (pads, spikes, orbs, lasers, rocks), `emb:` (chest emblem), `glove:` (fist, gauntlet, wrap, gem, disc, ring, flame, spools, stone, talons), `pat:0-6` (suit pattern), `bulk:`, `hands:`, `held:hammer`, `arm:shield`, `lines`, `cracks`. Special types, ultimates, passives, elements and kits are listed at the top of `abilities.js`, `ultimates.js` and `kits.js`. Run `node scripts/roster-doc.mjs` to refresh docs/ROSTER.md, `node tests/xr/roster.mjs myhero` to fire every power, and `node tests/visual/sheet.mjs <scene.js> <out.png>` for a picture of the character.

**Add something unique to a hero.** Write a class extending `KitHero` (or `Hero` for a fully hand-written one) in `heroes/` and list it in `heroes/registry.js`. Hooks: `handPose(i)` for finger poses, `hudMeter()` for a wrist meter, `propMesh()`/`setPropHeld()` for thrown props, `physics(h)`, `onLaunch(v)`, `onDamage(d)`.

**Add an enemy.** Add its stats to `T.enemy` in `tuning.js`, its body to `enemies/models.js`, its behaviour to `enemies/enemy.js`. Enemy AI only runs on the mission host; everyone else draws what the host sends.

**Add a bar, hold or bounce pad.** In `world/props.js`: `bar(a, b, { set, idx })` (axis-aligned; also a solid box), `hold(x, y, z, colour, idx)` (a grab point on a wall facing +z), `pad(x, y, z, boost)`. Players grab any bar or hold with a grip and bounce off any pad; nothing else needs changing.

**Add a training task.** Append to `TRAINING` in `game/missions.js` and call `this.progress(id, n)` where it happens (see `onMove` for bars and pads, `onDummyHit`, `updateTraining`).

**Add an item, achievement or cosmetic.** Entries in `data/content.js` and `data/heroes.js`.

**Add a setting.** Add a default in `core/settings.js` and a row in the Settings tab in `ui/hub.js`.

## Movement in one paragraph

`game/player.js` is a line-for-line port of Gorilla Tag's `Player.cs` (GorillaLocomotion, MIT, Another Axiom; notice in `docs/THIRD-PARTY.md`). Each frame, in Unity's order: first the rigid body (gravity 9.81, hero forces in `physics()`, ropes in `constrain()`, a head sphere and a short torso pushed out of the city with friction 0.6), then the hands (`hands()`): each hand is swept from last frame's spot with `iterCast` (Gorilla Tag's IterativeCollisionSphereCast on top of `collision.sphereCast`); a hit hand stays put (slide 0.1%, or 3% with both down) and the body moves the opposite way; the head is swept too and never enters walls; then `storeVelocities()` and, if a hand touches anything, velocity = recent average x `loco.jumpMul` (capped at `loco.maxJump`). Hero additions: per-hero jump numbers, `cling` (grip to hang on), and hands skim while a power carries you fast.

Not in Gorilla Tag, added on top: a hand that grips a bar is taken out of Gorilla Tag's hand code and hangs the body from the bar (`prepHooks()` sets the rope length to your real arm length and turns sideways arm sweeps into swing speed; `ropes()` keeps your head within that length each substep, conserving angular momentum when you pull in). Bounce pads set your upward speed when your body lands on one (in the substep) or a hand first touches one (in `hands()`), and nothing cancels that throw for 0.3 s.

## Multiplayer in one page

* Everybody sends their head, hands, finger curls and whether their hammer or shield is out about 15 times a second, and sees the others as full characters with a name, arms reaching for their real hands.
* The player who pressed DEPLOY is the **mission host**. Their game runs the enemies and the mission. They send enemy snapshots (10 per second) and the mission state (2 per second). Guests mirror and interpolate them.
* A guest's hits, stuns and throws go to the host. Kills pay XP, chips and ultimate charge to everyone. Chip crystals and Battle Hub stand-ins are local enemies (never sent): a battle hit on a stand-in goes straight to that player as a 'pvphit' message, and knockouts are announced by the player who was knocked out.
* Enemy shots and shockwaves are sent to all players and each game only tests them against its own player.
* The **squad leader** (the lowest peer id) is the only one who can deploy while in a squad.
* In a squad, nobody fails a mission by dying (you respawn on the pad after three seconds) and pausing does not freeze the world.
* Trystero finds peers through public Nostr relays and connects them with WebRTC. There is no server of ours.
* Not done: host migration, voice chat, drawing teammates' filaments, PVP.

## Performance budget (Quest 2 is the target)

About 50 draw calls and 126 thousand triangles in a mission. No real-time lights or shadows, instanced buildings, pooled particles and projectiles, one merged mesh per enemy, rendering scale set by the Graphics option. Keep new content inside that budget: merge geometry, pool effects, avoid allocating inside the frame loop.

## Tests

* `tests/unit`: city generation and collision (Node only).
* `tests/xr/harness.mjs`: serves `dist/`, starts headless Chromium with software WebGL, and optionally installs the IWER Quest emulator so the page sees a Quest 3 with two controllers.
* `tests/xr/*.mjs`: hub and HUD clicks, a real WebXR session, hero abilities, swinging, combat, the Titan, co-op with two pages through the stand-in relay in `tests/net/relay.mjs`, `single.mjs` (the one-file build alone in a folder, as GitHub Pages serves it), `loco.mjs` (hand movement), `gestures.mjs` (spell gestures) and `roster.mjs` (every power of every hero), `spirits.mjs` (the monkey start, physical spirits, the shrine, rarities and sources, transformation) and `gym.mjs` (bars, pads, the climbing tower, dummies and the Training checklist). `tests/xr/look.mjs` takes screenshots from chosen camera positions.
* `?test=1` on the page URL exposes `window.__SV` for tests. `?net=ws://host:port` selects the test relay.

Rebuild before testing: the tests run the files in `dist/`, not the sources.

## The open world (0.6)

`world/terrain.js` is a 3 km heightfield (8 m cells) shared by drawing and collision: each region is a direction from the city with its own height function (`SECTORS`), roads are carved into it, and the Undervault cavern is a hole under the south-west hills. `world/collision.js` asks the terrain (`collision.terrain`) for rays, sphere casts, ground height and pushing spheres out, so hands, enemies and projectiles all touch the hills exactly as they touch buildings. `world/world.js` builds each region's props in 256 m chunks (hidden beyond 540 m, terrain beyond 820 m, both inside the fog), and per frame works out your region (banner, fog, music, gravity), beacons, portals, lava and weather.

## Characters (0.6)

`heroes/sculpt.js` models a body and a head as signed-distance shapes (ellipsoids, capsules, rings, smooth unions and cuts), meshes them with surface nets (the head on a finer grid), paints them region by region and skins them to the bones with blended weights. `heroes/rig.js` adds the hands, eyes and chest emblem (flat shapes pressed onto the sculpted surface), accessories and props, and caches each sculpted costume so it is built once. Spirits (`lod: 1`) and the tiny shrine figures (`lod: 2`) use coarser, lighter versions.

Paint borders (0.9): colours are per vertex, so `meshPrims` ends with `crispBorders()`: every triangle whose corners have different paint classes is cut along the border (the crossing on each edge is found by bisecting with the same `regionAt` + `paint` the vertices use, and the vertices there are doubled, one per paint), after edges near a border have had their midpoints tested so thin stripes the grid missed get a vertex of their own. Soft effects (stubble, magma) keep their base class on purpose so they are not cut. Far-away figures (`lod` 1 and 2) skip this and blur the borders a little instead.

## The city's look (0.9)

`world/city.js` draws the whole city with two custom shaders and no real-time shadows. `SURFACE_FRAG` paints each building from its world position and three per-instance values (style, a random number, the box's size and base): brick, stone or glass upper floors, and at street level a 5 m bay per shop (window, name board, awning) plus a door in the middle of each wall. Per-instance values are `flat` varyings: interpolating them made the window hash flicker. `GROUND_FRAG` draws asphalt, lane markings, crosswalks, sidewalks and brick, and multiplies by `uShadow`, a 2048 px texture of the buildings' and trees' shadows drawn once with the 2D canvas (`bakeShadows`). `SKY_FRAG` blends a night sky and a day sky by `uDay`, adds two layers of a tiling cloud texture, and draws the demon rift. `World.applySky()` sets `uDay`, the fog and the two scene lights each frame from the region's `day` value and the storm.

Street trees, door canopies and furniture are generated deterministically in `city.js` (`streetTrees`, `entrances`, `streetFurniture`) and merged into three meshes; their solid boxes are returned in `colliders` and added to the collision world by `Game`. Cars are one instanced mesh moved in `update()`: each follows the car ahead in its lane and brakes for the player.
