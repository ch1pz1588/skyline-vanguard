# Development checklist

Build 0.9.4. Statuses are **Not started**, **In progress** or **Complete**. "Complete" means built and passing the automated tests in an emulated Quest 3 (see [STATUS.md](STATUS.md)); nothing here has been tried on a real headset yet, so feel and frame rate are unproven everywhere. A placeholder is never marked Complete.

## Characters

The roster section of the brief lists six heroes; these are they. Costumes are original designs, not the Marvel looks in the reference pictures.

| Character | Model | Movement | Primary | Ability 1 | Ability 2 | Ability 3 | Ultimate | Passive | Spirit | Transformation |
|---|---|---|---|---|---|---|---|---|---|---|
| Monkey (start form) | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | n/a (default form) | Complete |
| Threadrunner | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete |
| Aetherion | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete |
| Tempest Forge | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete |
| Earthshatter | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete |
| Bastion Zero | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete |
| Razorback | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete | Complete |

**Model**: smooth sculpted busts (0.6): one skinned body that bends at the shoulders and elbows, a finer head with a face, mask, hood, helmet or cowl, belts, collars, pads, cuffs, glowing seams and a chest emblem, eyes set into the face, big jointed hands with fingers. Legless, as you asked in 0.4. New in 0.9: every border between two paints is cut exactly into the mesh (colours used to smear across a whole triangle), materials are glossy or metallic where they should be, creases are shaded, edges have a thin ink line, and human faces have real eyes with an iris and a pupil. Built in code: no textures, no facial animation, no artist pass. Costumes are original designs.

What each column is, per character:

| Character | Movement | Primary | Abilities | Ultimate | Passive | Spirit (rarity, source) |
|---|---|---|---|---|---|---|
| Monkey | Gorilla Tag hands, stronger pushes | Punches (charge with the trigger) | Banana Toss / Hoot / Chest Pound | Jungle Fury | Nimble | none |
| Threadrunner | Web Swing (trigger: a web line to that hand's crosshair; grip and pull reels you in), wall-gripping | Web Shot (grip: a web at that hand's crosshair; hits leave up to 3 web marks) | None on buttons: Webrunner's kit is on the grips and triggers. Grip on a line that is on an enemy: zip into it and its marks go off (the Combo charge makes it bigger) | Web Slam (grip on both controllers, aiming at an enemy; arms up and down slam it up to 5 times, 3 on a boss) | Thread Sense (warns of incoming attacks) | Common, found on the HQ roof |
| Aetherion | Aerial Boost (Grip, then Trigger) and Hover (Grip in the air, energy bar) | Dual Energy Cannons: each trigger fires its own hand out of the palm; each hand has its own crosshair floating 2.6 m in front of it, exactly on the shot's line; three bolts per shot in the air | None on buttons: Mechaman's kit is on the grips and triggers | Cosmic Missile Barrage (hands together, hold all four until the big crosshair turns red, then thrust both hands forward) | Energy refills on the ground, or in the air after a pause | Epic, hidden on the tallest tower |
| Tempest Forge | Flight with ram (hold the trigger so the hammer twirls, then punch) and lightning launches | Hammer Swing and Hammer Throw (hold a grip to wield; hold the trigger to twirl it, then let go of the grip to throw; it stays where it lands until a grip summons it) | Holding the hammer hand's trigger twirls the hammer (A / X: a 2-second twirl): Thunderlord's kit hangs off that | Lightning Slam (twirl, then raise your arm all the way; swing down to crash); special ultimate Transformation (both grips + both triggers, hands together) | Lightning Charge | Mythic, only during a thunderstorm |
| Earthshatter | Giant leaps and ground launches | Seismic Punch (trigger + punch) | Ground Pound (grip + trigger, slam a hand down) / Earthquake Charge (all four, raise both hands, slam) | Worldbreaker (all four until red, fists together, slam) | Rage (damage dealt and taken) | Legendary, freed from the Foundry Titan |
| Bastion Zero | Arm-powered jumps, shield vaults | Shield Strike (right trigger + strike) | Shield Guard (right grip) / Shield Rush (right grip + trigger, thrust) / Ricochet Throw (A) | Last Stand (all four until red, arms out) | Unbreakable (blocking builds defensive energy) | Rare, challenge: win the Bank Heist |
| Razorback | Claw climbing | Silver Claw Slash (trigger + swipe) | Predator Pounce (grip + trigger, pull back, thrust) / Rending Combo (both grips, alternating swipes) | Apex Frenzy (all four until red, cross arms, pull apart) | Predator Momentum (hits in a row) | Rare, breaks free from defeated enemies |

## Movement

| Feature | Status | Notes |
|---|---|---|
| Gorilla Tag hand movement (push, climb, jump, momentum, independent hands) | Complete | Line-for-line port of GorillaLocomotion (MIT). |
| Pushing off walls and climbing | Complete | As in Gorilla Tag: press in and stroke down. |
| Swinging from objects (bars, monkey bars, climbing holds) | Complete | New in 0.5. Grip near a bar to hang; arm length is the rope. |
| Bouncing off special surfaces (bounce pads) | Complete | New in 0.5. 4 in the gym, 12 on rooftops. |
| Character-specific movement | Complete | Each hero's kit above. |
| Stick walking (accessibility option) | Complete | Off by default. |
| Hands reach the ground (body height measured from your headset) | Complete | New in 0.6. Settings: Ground for your hands, RECALIBRATE. |
| Hands on terrain (hills, mountains, cavern) | Complete | New in 0.6. |

## Spirit system

| Feature | Status | Notes |
|---|---|---|
| Start as the monkey | Complete | |
| Grab, hold and inspect a spirit (card near your face) | Complete | New in 0.5. |
| Carry it back and place it in the Spirit Shrine | Complete | New in 0.5. Wrong socket refuses. |
| Rarities (Common, Rare, Epic, Legendary, Mythic, Secret) | Complete | Secret exists but no hero uses it yet. |
| Sources: world, secret place, enemies, challenge, boss, event | Complete | One hero per source (table above). |
| Collection room: view, select, transform, see locked spirits and how to get them | Complete | Shrine plaques + Collection tab. |
| Upgrading heroes | Complete | Skills tab (skill trees) and gear, not from the shrine itself. |
| Dramatic transformation and returning to the monkey | Complete | Hold the right stick click, or press a shrine spirit to your chest. |
| Held spirits visible to other players in co-op | Not started | |

## Progression

| Feature | Status | Notes |
|---|---|---|
| Levels, XP, skill trees, gear, chips (was credits) | Complete | 0.7: skills cost chips too |
| Suit colours | Complete | Colour palettes per hero. |
| Alternate costumes and forms | Not started | |
| Mastery | Not started | |
| Daily missions and achievements | Complete | Three new achievements in 0.5. |
| Spirit Blocks, Boss Cores, Secret Form Blocks | Not started | No real-money purchases planned. |

## Combat and enemies

| Feature | Status | Notes |
|---|---|---|
| Primary, 3 abilities, ultimate, passive per hero | Complete | Every power is fired by an automated test. |
| Enemies: demons (imps, gloomwings, brutes) | Complete | 0.7: sculpted demons, pop on defeat, near/far meshes |
| Chips: physical drops, chip crystals to mine, gift codes | Complete | New in 0.7 |
| Hero mastery | Complete | New in 0.7 (per hero, from defeats) |
| PvP: Battle Hub arena, battles, records, solo trial | Complete | New in 0.7. Free-for-all only; no team battles |
| Comic hit words, hit combo, superhero landings, hero title cards | Complete | New in 0.8 |
| Comic caption boxes (new region) and cards (level up, mission complete, boss defeated, K.O.) | Complete | New in 0.9 |
| Webrunner, Mechaman and Thunderlord control schemes from the tutorial narration | Complete | New in 0.9 (Threadrunner, Aetherion, Tempest Forge) |
| Summoning circles, demon voices, Elite demons | Complete | New in 0.8 |
| Buy heroes with chips, treasure chests | Complete | New in 0.8 |
| Multi-phase boss: Foundry Titan | Complete | 3 phases. |
| More bosses | Not started | |
| Training dummies | Complete | New in 0.5. Never die, no rewards. |

## Multiplayer

| Feature | Status | Notes |
|---|---|---|
| Co-op squads (join by code), shared missions and enemies | Complete | Tested with two browser pages and a local relay only, not over the real internet. |
| Sync of players, hero forms, enemies, projectiles, mission state | Complete | |
| PvP in designated modes | Not started | |
| Voice chat | Not started | Use a call or a Quest party. |
| Host migration | Not started | If the host quits, the squad's activity ends. |
| Pause menu does not freeze the shared world | Complete | New in 0.6. Only your own controls stop. |

## World

| Feature | Status | Notes |
|---|---|---|
| Futuristic city (Old Quarter, Midtown, Luma Heights) | Complete | New look in 0.9: daytime, sun and baked shadows, clouds, the demon rift in the sky; brick, stone and glass facades with shop fronts, awnings and doors; 193 billboards and signs with made-up brands; 311 street trees; benches, planters, cafe tables, bus shelters and more; traffic that brakes for you; a big wheel south of the city. |
| HQ with console, Spirit Shrine and Training Gym | Complete | |
| Thunderstorm event | Complete | Anywhere in the world once you own three spirits. |
| One connected open world (no level select) | Complete | New in 0.6. About 3 km across; roads, a tunnel, a cave ramp and portals. |
| Destroyed district (west) | Complete | New in 0.6. |
| Dense forest (south) | Complete | New in 0.6. |
| Volcanic region with lava and the Foundry (east) | Complete | New in 0.6. |
| Icy mountains (north) | Complete | New in 0.6. |
| Futuristic lab (north-east) | Complete | New in 0.6. |
| Alien landscape with low gravity (south-east) | Complete | New in 0.6. |
| Underground facility: the Undervault cavern (south-west) | Complete | New in 0.6. |
| Supernatural dimension: The Veil, through the portal (north-west) | Complete | New in 0.6. |
| Region names, fog, music, weather, time of day and enemies per region | Complete | New in 0.6. Time of day per region is new in 0.9 (full day in the city, dusk over the volcano, night in the alien crash site). |
| Beacons and fast travel | Complete | New in 0.6. |
| Roaming enemies in the wild (never at HQ) | Complete | New in 0.6. Existing enemy types, tinted per region. |

## Game modes

| Feature | Status | Notes |
|---|---|---|
| Exploration: the open world is the game | Complete | New in 0.6. Free Roam and the mission menu are gone. |
| Optional activities from givers in the world | Complete | New in 0.6. 11: Training Gym, City Patrol, Bank Heist, Drone Swarm, Cargo Yard Rescue, Defend the Lab, Frostfang Summit Run (ring race), Crystal Core Hunt, Vault Breach (Undervault), Close the Rifts (The Veil), The Sleeper in the Foundry (Titan, hidden behind a sealed gate). No teleporting; 20 s leash. |
| Co-op | Complete | See Multiplayer. |
| Training | Complete | New in 0.5. 7-task checklist. |
| Challenges | In progress | Daily missions, achievements and the Bank Heist spirit challenge; no dedicated challenge mode. |
| PvP | Not started | |

## Interface, audio, performance

| Feature | Status | Notes |
|---|---|---|
| VR main menu (PLAY, Settings, Controls, Exit VR) | Complete | New in 0.6. Measures your height. |
| HQ console (Map, Collection, Skills, Locker, Daily, Squad, Settings), HUD | Complete | Map: fast travel, explored regions, activity waypoints. |
| Pause menu: both sticks, wrist button, Quest menu button | Complete | New in 0.6. Resume, Characters & Spirits, Map & Travel, Settings, Controls, Return to HQ, Main menu. Solo freezes; squad keeps running. |
| Sound effects | Complete | Generated in code. |
| Music and boss music | Complete | New in 0.6. Generated in code, one mood per region, HQ, menu and boss; own volume. |
| Quest frame-rate budget | In progress | Emulator, 0.9: about 165-180k triangles / 80 draw calls on a city street, 320k / 170 on the HQ roof, about 205k in the forest. Street furniture is drawn only near you; projectile pools are no longer drawn while idle; a hero is 34-45k triangles (a little lighter than 0.8). The building shader does more per pixel than before. Not measured on a real Quest. |
| Real-headset testing | Not started | Waiting for your first session. |
