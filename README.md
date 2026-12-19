# Skyline Vanguard

A multiplayer VR superhero game that runs in the **Meta Quest Browser** (WebXR). You start as a monkey, hunt for glowing hero spirits hidden across an open world, and transform into the heroes you find: swing between skyscrapers, fly with palm thrusters, ride a thunder hammer, smash the street, throw a shield, climb with talons. Fight drones, thugs and a three-phase boss, level up. Your hands are the controls, down to each finger.

It is an original game (original heroes, names and art) built so that **you never need a PC or Mac**: the code is built and tested in the cloud, and the finished game is one web page you open on your headset.

* **Gorilla Tag's own movement**: a line-for-line port of Another Axiom's open-source (MIT) GorillaLocomotion. Hands stick where they touch, pushing moves your body the other way, and your recent velocity carries you when you let go. No legs: you stand on your hands. On top of that: **bars and climbing holds** you grip and hang from (pull up, row your arm to swing, let go to fly) and **bounce pads** (land on one or slap it). Each hero adds its own movement too: thread swinging and wall-gripping, palm-thrust flight, hammer flight and lightning launches, giant leaps, shield vaults, claw climbing and lunges.
* **Smooth sculpted characters**: legless floating busts in a chunky heroic style, each sculpted as one smooth body that bends at the shoulders and elbows, with a real face, mask, hood, helmet or cowl, belts, pads, glowing seams and big jointed hands. Costume lines are cut exactly into the mesh, so the paint is crisp; armour is glossy, cloth and fur are matte.
* **Monkey start and physical hero spirits**: the monkey (a furry gorilla bust with fur colours and accessories) is everyone's default form. Spirits are things you hold: grip one to pick it up, bring it to your face to read its card, carry it home and set it into its socket in the **Spirit Shrine** at headquarters; press a shrine spirit to your chest to transform. Each has a rarity (Common to Mythic) and a different way to get it: found on a roof, hidden somewhere secret, dropped by enemies, won in a challenge, freed from the boss, or appearing only during a thunderstorm. For testing, every hero is also unlocked from the start (Settings > All heroes unlocked): hold the right stick click to transform, hold it again to go back.
* **Combat like HERO x HERO**: every hero's powers come from grips, triggers and hand motion (punches, throws, whirls, slams). Threadrunner, Aetherion and Tempest Forge use the controls spoken in HERO x HERO's Webrunner, Mechaman and Thunderlord tutorials.
* **Six original heroes**: Threadrunner, Aetherion, Tempest Forge, Earthshatter, Bastion Zero and Razorback (see [docs/ROSTER.md](docs/ROSTER.md)).
* One open world, no level select: a sunny city with shop fronts, billboards, street trees, cafes and traffic, then a destroyed district, a dense forest, a volcano, icy mountains, a research lab, an alien crash site with low gravity, the Undervault cavern and the portal fields, plus The Veil through the portal. Each region has its own time of day, fog, music and enemies.
* Every feature and every character is tracked in **[docs/CHECKLIST.md](docs/CHECKLIST.md)** (not started / in progress / complete).

## Play it (iPhone and Quest only)

Read **[docs/PLAY-ON-QUEST-FROM-IPHONE.md](docs/PLAY-ON-QUEST-FROM-IPHONE.md)**. In short: put `index.html` in a free GitHub Pages site from your iPhone (about 10 minutes, once), then open the address in the Quest Browser and press **Enter VR**.

Controls are in [docs/CONTROLS.md](docs/CONTROLS.md). What is finished, what is missing and what has not been tried on a real headset is in [docs/STATUS.md](docs/STATUS.md).

## How the game is built

| Layer | What | Where |
|---|---|---|
| Engine | Three.js 0.187 (WebGL 2, WebXR) | `src/` |
| Bundler | esbuild 0.28 into one JavaScript file | `scripts/build.mjs` |
| Multiplayer | Trystero 0.27: WebRTC between players, found through public Nostr relays. The squad leader's activities and enemies are shared; the leader's game runs the enemies. | `src/net/` |
| Cloud build | GitHub Actions builds and publishes to GitHub Pages on every change | `.github/workflows/pages.yml` |
| Characters | Procedural skinned hands and floating busts (one draw call each, flat-shaded facets), finger poses, IK arms | `src/heroes/rig.js`, `src/heroes/avatar.js` |
| Movement | GorillaLocomotion port (sphere casts against the city's boxes), hero movement layered on top | `src/game/player.js`, `src/world/collision.js` |
| Heroes | Movement kits + ability library + one class per hero | `src/heroes/`, `src/data/heroes.js` |
| Spirits | Physical hero spirits (grab, inspect, carry, place), rarities and sources, the Spirit Shrine, the thunderstorm event, transformation | `src/world/spirits.js`, `src/world/shrine.js`, `src/world/storm.js` |
| Props | Bars and climbing holds, bounce pads (gym and rooftops), the HQ training gym | `src/world/props.js` |
| Tests | Unit tests plus a virtual Quest 3 (Meta's IWER emulator) driven in headless Chromium, including a test that fires every power of every hero | `tests/` |

`node scripts/build.mjs` writes `dist/`:

* `dist/skyline-vanguard.html`: the whole game in ONE file. Upload it to GitHub as `index.html`.
* `dist/index.html` + `dist/game.js`: the normal multi-file site (what the GitHub Actions workflow publishes).
* `dist/artifact.html`: the same game as a fragment for Claude's artifact viewer (solo only).

## Changing the game without a computer

* **Ask Claude.** Describe the change in chat. Claude edits the code in its cloud workspace, rebuilds, runs the headset-emulator tests and gives you a new `index.html` (or republishes the Claude link). Reload on the Quest.
* **Tuning numbers.** Every gameplay number (Gorilla Tag jump strength, swing speed, damage, cooldowns, enemy health, flight speed) is in [`src/config/tuning.js`](src/config/tuning.js). If the full source is in your GitHub repository, you can edit that one file with the pencil icon in the GitHub website on your iPhone. The workflow rebuilds and republishes in about a minute.
* **Adding a hero.** Add one entry to `src/data/heroes.js` (name, look, movement kit, basic attack, three specials, ultimate, passive) and, if it needs something unique, a small class in `src/heroes/`. Its spirit's rarity and source go in the same entry, its spot in `src/world/spirits.js`, and adding its id to `LIVE_SPIRITS` puts the spirit in the city from the start. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains every option.

## Commands (only if you ever have a computer or a cloud shell such as a GitHub Codespace)

```
npm ci                   # install the pinned dependencies
node scripts/build.mjs   # build dist/
npm test                 # unit tests (city generation and collision)
node scripts/build.mjs --test && npm run test:xr   # headset-emulator tests; needs Playwright with Chromium
```

The emulator tests start a virtual Quest 3 with two Touch controllers, press Enter VR, walk around, click the in-game menus with a controller ray, swing, fly, fight, and play co-op with two browser pages. Playwright and Chromium come pre-installed in Claude's cloud workspace; elsewhere install them with `npm i --no-save playwright && npx playwright install chromium`.

## Credits

Hand movement: ported from [GorillaLocomotion](https://github.com/Another-Axiom/GorillaLocomotion), Copyright (c) 2021 Another-Axiom, MIT License (full notice in [docs/THIRD-PARTY.md](docs/THIRD-PARTY.md) and inside the built game). Third-party code bundled into the game: Three.js and Trystero (both MIT). Used only for building and testing: esbuild, IWER, Playwright and ws. The Barlow font is loaded from Google Fonts at run time. All sounds are generated in code and all characters are modelled in code (faceted primitives merged into skinned meshes), so there are no image, audio or model files to license.

## Using your own 3D model for a hero

`assets/tempestforge.glb` is the model for Tempest Forge. `python3 -I scripts/import-model.py assets/tempestforge.glb tempestforge` turns it into `src/heroes/models/tempestforge.js`, which the game bundles; `src/heroes/modelbody.js` binds it to the skeleton. A hero uses a model when its `look` in `src/data/heroes.js` has `model:<name>`. To add another: put the .glb in `assets/`, add its joint positions to `MODELS` in the script, import it in `modelbody.js`, and add `model:<name>` to that hero's look.
## How we work together

### Ground rules
1. Nobody edits `main` directly. It always holds the stable game.
2. Every task gets its own branch, named like `fix/redline-aim` or `feature/new-map`.
3. Every change goes through a pull request. Someone other than the author looks it over before it's merged.
4. Keep changes small, and describe what changed in the pull request.

### Adding an update made with Claude
1. **Start from the latest.** Before asking Claude for changes, download the current `main` (Code, then Download ZIP) and give Claude those files, so it builds on the newest version.
2. **Ask for a full package.** When the update is done, ask Claude: "Package the full updated source project as a zip, same folder layout as before, without node_modules."
3. **Make a branch.** On GitHub, open the branch menu, type a new branch name, and choose Create branch.
4. **Upload to that branch.** Use Add file, then Upload files. The site accepts up to 100 files at a time, so upload one folder at a time. Or use the Copilot app: give it the folder path and ask it to commit to a new branch without changing file contents.
5. **Open a pull request.** Title it with what changed, and note anything to test.
6. **Review and test.** A teammate checks it, and for gameplay changes tests it in a headset, then merges.
7. **Everyone updates.** After a merge, download the new `main` before starting anything else.

### Avoiding overwrites
- Never work from an old copy. Always start from the current `main`.
- If two people changed the same thing, talk before merging.
