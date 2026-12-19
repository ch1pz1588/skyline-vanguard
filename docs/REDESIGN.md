# Redesign 0.2: hand-physics movement + HERO x HERO style kits + 80-hero original roster

Working notes for whoever (human or Claude) continues this work. User request (Dec 15 2026): Gorilla Tag movement, HERO x HERO controls, 80+ Marvel/DC-*inspired* characters. Decision: every character is ORIGINAL (own names, looks, emblems). No renamed look-alikes of specific Marvel/DC characters; archetypes and power sets only.

## Movement core (src/game/player.js)
* Hands are spheres (r 0.075) at the (reach-scaled) controller grip positions. `Player.solveHands(dt)` runs before the physics substeps.
* Contact + glue: a touching hand is "glued" when the surface is floor-like (n.y > 0.55), or grip is held (cling on walls/ceilings), or the kit auto-sticks (crawlers). A glued hand keeps its world position: body shift = prevHandPos - handPos (Gorilla). Not glued: push-out only, and a hand moving INTO the surface (w.rel) gives a launch along the normal.
* Speed-aware: glue only engages below `loco.glueSpeed` (default 8 m/s). Faster contacts skim (friction, stronger with grip).
* While planted (any glued hand): velocity is zero, no gravity. On release: velocity = average of the last frames' hand-driven velocity x `loco.pushMul`, clamped to `loco.maxLaunch`.
* Per-frame shift clamped (0.35 m); arm length clamped from the head (tracking glitches cannot fling you).
* Feet: body capsule spheres rest on the ground; ground friction (no stick walking). Stick walking only with Settings `stickMove` (off by default). Right stick turns.
* Missions only: arm reach scale (Settings `reach`, default 1.3) about a point 0.22 m below the head, and a stance drop (Settings `stance`, default 0.45 m): the virtual floor sits below the ground so relaxed hands are near it. Hub: natural body (reach 1, drop 0).
* Hub: falling below the HQ roof respawns at the console.

## Heroes
* `Hero` base: basic attack, 3 specials (s1..s3), ultimate (hold Y), passive, control scheme. Specials bind to A, B, X or to gestures (grip held, hand not touching anything): push, circle, slam, raise, swipe, pull; two hands: clap, spread.
* Tether, Lumen, Nightjar keep bespoke classes. Everyone else is a data-driven `KitHero` (src/heroes/kithero.js) = movement kit (src/heroes/kits.js) + abilities (src/heroes/abilities.js) + passive.
* Roster data: src/data/roster.js. Costumes: procedural (src/heroes/avatar.js `look`).

## Tests
* tests/xr/loco.mjs: ground push, push-down jump, wall launch, grip climb.
* tests/xr/roster.mjs: fires basic + 3 specials + ultimate of EVERY hero against spawned enemies; reports errors and effect.

# Redesign 0.3: stylized characters with fingered hands, monkey start, spirit collection, transformation

User request (Dec 15 2026, 20:27): HERO x HERO-like stylized 3D art; real hands with fingers that animate; proper bodies and animations;
every new player starts as a MONKEY (Gorilla movement, cosmetics, personality); collect one SPIRIT per hero in the world; TRANSFORM
from monkey into collected heroes and back; COLLECTION menu with silhouettes for missing heroes. Names stay ORIGINAL (no Web-Slinger etc.,
no Luna Snow/Iceman: Frostveil/Glacierheart/Rimebow cover ice).

* src/heroes/rig.js: procedural SKINNED models (one draw call each): buildHand(spec, side) (16 bones: wrist + 5 fingers x 3),
  buildArm (first-person shoulder-to-hand with IK), buildBody(spec) (hips/spine/chest/neck/head, arms with hands, legs; costume via
  vertex colours + aGlow attribute for emissive emblem/lenses/lines; rim light via onBeforeCompile). Procedural animation clips.
* Finger curls: input.js adds per-hand `curls` [thumb,index,middle,ring,pinky] from trigger/grip/button touch, or hand-tracking joints.
  Heroes may override with poses (open palm, fist, spread, point, pinch).
* Monkey: hero id 'monkey' (KitHero data in data/monkey.js), START form. Save.data.monkey = { fur, face, acc }.
* Spirits: src/world/spirits.js. Save.data.spirits = { heroId: true }. Unlocked == spirit collected. Right-stick click hold = transform toggle.
* Collection tab replaces Heroes tab in ui/hub.js.


## 0.3 roster overhaul (requested mid-build)

The player replaced the 88-character roster with six heroes of their own design: Threadrunner, Aetherion, Tempest Forge, Earthshatter, Bastion (renamed Bastion Zero in 0.5) and Razorback, with given movement, primary, three abilities, ultimate and passive each. Their reference pictures showed Marvel characters, so the names and movesets were kept but every costume is an original design (colours, helmets, emblems, props), and two Marvel-specific ability names were renamed (Spider-sense to Thread Sense, Weapon X to Primal Frenzy). Tether's code became Threadrunner and Lumen's became Aetherion; the other four are KitHeroes with small classes. Spirits shrank from 88 to 6, placed from easy to hard.


# 0.4: Gorilla Tag's movement, legless faceted characters, one spirit

* Movement: `src/game/player.js` is now a direct port of GorillaLocomotion `Player.cs` (MIT, Another Axiom) instead of my own glue-and-launch approximation. `src/world/collision.js` gained an exact `sphereCast` (Unity semantics: overlaps at the start are ignored). Removed: arm reach stretching, the lowered stance, glue speeds and climb multipliers. Heroes keep their own movement and set Gorilla-style jump numbers.
* Characters: `src/heroes/rig.js` builds floating busts (no leg bones), flat-shaded with a painted grain: a lathe torso with curved armour plates (`plateGeo`), octagonal limbs, helmets/hood with glowing slits, bigger two-tone hands. 6-11k triangles per character.
* Spirits: `LIVE_SPIRITS` in `src/data/heroes.js` lists the spirits placed in the city (Threadrunner only for now).


# 0.5: physical spirits, rarities and sources, bars and pads, the Training Gym

Driven by the player's "master game development prompt" (Phase 2: the spirit system).

* Spirits: `src/world/spirits.js` now treats each spirit as an object you hold (`Orb`: world, free, follow, held, socket, back). Grip to grab (the hand is masked with `Hand.busy()`), an inspect card near the face, release over its socket in `src/world/shrine.js` (the Spirit Shrine) to collect. Earned spirits (`earn()`) follow you. Press a shrine spirit to your chest to transform.
* Rarities and sources: `spirit` field per hero, `SPIRIT_RARITY`, `SPIRIT_SOURCES` and `LIVE_SPIRITS` in `src/data/heroes.js`. Hooks: `onEnemyDown` (wild drops with a pity counter, the Titan), `onMissionWon` (the Bank Heist challenge), and `src/world/storm.js` (the thunderstorm event).
* Bars and pads: `src/world/props.js` builds the gym and the rooftop pads and answers `nearestBar()` / `padAt()`. `src/game/player.js` hooks a gripping hand onto a bar and hangs the body from it with a rope whose length is the real arm length (`prepHooks`, `ropes`; pulling in conserves angular momentum, rowing adds tangential speed), and `padBounce()` throws you up from a landing or a hand slap. Gorilla Tag's own code paths are untouched for hands that are not holding a bar.
* Training: mission kind `training` in `src/game/missions.js` (checklist `TRAINING`), spawn at `GYM.spawn`, `Dummy` enemies in `src/enemies/enemy.js` that never die.
* Tests: `tests/xr/gym.mjs` (22 checks) and the rewritten `tests/xr/spirits.mjs` (33 checks).

# 0.6 plan: critical fixes (player report from a real Quest: hands could not reach the ground; no pause menu found)

1. Movement: the body rested with the head 0.79 m above the ground, out of reach for shorter players (a teen's relaxed hand hangs ~0.72 m
   below the eyes). Body height now comes from the player's real standing height (local-floor head height H): rest = clamp(0.374*H + 0.05,
   0.45, 0.85), default 0.62 when unknown, manual override + "Calibrate" in Settings. Visual hands sit on the surface they touch (offset by
   radius - palm half thickness along the contact normal); a contact puff + tap on touch.
2. One 'world' mode replaces 'hub' and 'mission'. The HQ is a place in the world. Missions become optional activities started from NPC
   givers at their locations (console Map tab shows them + waypoints, no level select). Pause works everywhere: menu button if exposed,
   reopening after the Quest system menu (session visibilitychange), both stick clicks, or the wrist MENU button. Pages: Resume,
   Characters & Spirits, Settings (movement sensitivity, body height, audio, music, comfort, graphics), Controls, Main menu (VR title).
   Squad: world keeps running, local input blocked.
3. World: collision gets a uniform grid + a terrain heightfield (8 m grid, triangle-exact) with cavern volumes where terrain is off.
   Regions around the city: W destroyed district, N icy mountains (road + tunnel), E volcanic region (volcano, lava, the Foundry = hidden
   Titan boss), S dense forest, NE laboratory campus, SE alien landscape (low gravity), SW underground facility (ramp + tunnel to caverns
   at y -40), NW portal to the supernatural dimension (floating islands far away at x 6000). Per-region fog/sky, region names on the HUD,
   beacons for fast travel, roaming region enemies (host-run in squads).
4. Characters: smooth sculpted meshes (SDF + surface nets, gradient normals, painted regions), skinned to the existing skeleton, smooth
   capsule fingers. Original costumes in the reference art style (the references are Marvel characters).
