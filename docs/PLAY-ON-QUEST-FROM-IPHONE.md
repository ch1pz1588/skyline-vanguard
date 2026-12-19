# Play Skyline Vanguard on your Quest with only an iPhone

No PC, no Mac, no Unity, no cable, no Developer Mode, no sideloading. The game is a web page. The **Meta Quest Browser** runs it in VR through WebXR, and Claude builds and tests it in the cloud.

You need:

* an iPhone
* a Meta Quest (2, 3, 3S or Pro) connected to Wi-Fi. The Quest Browser is already on it.
* for the permanent route: a free GitHub account

## Which route?

| | **Route A: Claude link** | **Route B: your own GitHub Pages address** |
|---|---|---|
| Effort | none | about 10 minutes, once |
| Solo play, progress, all heroes | yes | yes |
| Online co-op | **no** (the page hosted by Claude blocks peer-to-peer connections) | **yes** |
| Address to open on the Quest | claude.ai after signing in | short address you choose, can be bookmarked |
| Getting updates | Claude republishes, you reload | you upload the new file (about 1 minute), or connect GitHub so Claude does it |
| Tried on a real Quest by Claude | no | no |

Start with A to try the game. Use B as your permanent home and for co-op.

---

## Route A: open the Claude link on the Quest (solo)

1. On the iPhone, tap the Skyline Vanguard card in your Claude chat. You will see the launch page with a flying camera over the city. A red dot saying "VR not available here" is normal on a phone.
2. Put on the Quest. Open **Browser** and go to `claude.ai/code/artifacts`. Sign in with the same Claude account. (Use the on-screen keyboard once, then the browser remembers you.)
3. Tap **Skyline Vanguard**.
4. Wait for the loading bar, check the dots (see "What you should see" below), then point a controller at **Enter VR** and pull the trigger. Allow the VR permission if the browser asks.

If the page says "This page is inside a frame that blocks VR", this route does not work on your headset. Use Route B.

---

## Route B: your own address with GitHub Pages (co-op, permanent)

### 1. Make a GitHub account (skip if you have one)

In Safari go to **github.com**, tap **Sign up**, and follow the steps. Confirm the email GitHub sends you. A short username helps, because your address will contain it.

### 2. Save the game file on your iPhone

In the Claude chat, open the file named **index.html**. Use the download or share button on it and choose **Save to Files** (for example "On My iPhone"). Do not rename it: the name must be exactly `index.html`.

### 3. Create the repository

1. In Safari open **github.com** and tap the **+** (or "New") button, then **New repository**.
2. Repository name: `skyline-vanguard`
3. Choose **Public** (free Pages sites need a public repository).
4. Tap **Create repository**.

### 4. Upload the game

1. On the empty repository page tap **uploading an existing file**. (Otherwise: **Add file**, then **Upload files**.)
2. Tap **choose your files**, then **Browse**, and pick `index.html` from Files.
3. Wait until the file appears in the list. Check that the name is exactly `index.html` and not `index 2.html`.
4. Scroll down. Keep **Commit directly to the main branch** selected and tap the green button (**Commit changes**). If GitHub only offers **Propose changes** on a new branch, tap it and then **Merge pull request** so the file ends up on `main`: the website is built from `main`.

The game file is about 0.9 MB. GitHub accepts files up to 25 MiB through the web page.

### 5. Turn on the website

1. In the repository tap **Settings** (on a phone the tab row scrolls sideways).
2. In the left menu tap **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Set **Branch** to `main` and the folder to `/ (root)`, then tap **Save**.
5. Wait a minute or two and refresh the page. A banner says **Your site is live at** `https://YOURNAME.github.io/skyline-vanguard/`.

### 6. Check it on the iPhone

Open that address in Safari. You should see the Skyline Vanguard launch page with the city flying past. The "VR not available here: this is a phone" line is expected.

### 7. Open it on the Quest

Pick the first that works for you.

* **Send to my Quest.** On the launch page on your iPhone tap **Send to my Quest**. Meta shows a menu to choose your headset (you may need to sign in to your Meta account first). Put the headset on and the page opens in the Quest Browser. This uses Meta's Web Launch feature.
* **Type it once.** In the Quest Browser type `YOURNAME.github.io/skyline-vanguard`, open it, then bookmark it. Next time open the bookmark.

### 8. Enter VR

Wait for the loading bar to finish. Point a controller at **Enter VR** and pull the trigger. Allow the VR permission if asked. The main menu appears: stand normally for a second (it measures your height so your hands reach the ground), then point at **PLAY** and pull the trigger. You appear on your headquarters roof, inside the open world.

---

## What you should see on the launch page

Green dots for: Secure connection, WebGL 2 graphics, Immersive VR ready ("Meta Quest Browser detected"), Multiplayer possible, Progress can be saved. A yellow dot means a feature is limited (for example the Claude copy cannot do multiplayer). A red dot on a headset means something is wrong: see Troubleshooting.

## Your first minutes in VR

1. You are a monkey on the headquarters roof. Look at your hands: open and close them, pull a trigger, lift your thumb. The fingers follow yours.
2. Move exactly like Gorilla Tag: put your hands on the ground and push them back to run; push down quickly and let go to jump; push off walls; press into a wall and stroke down to climb it. If the ground feels too high or too low for your real hands, open the pause menu > Settings > **Ground for your hands** (or RECALIBRATE while standing normally).
3. Find the glowing orb by the launch pad (it chimes). Put your hand on it and squeeze the grip to pick it up, bring it to your face to read its card, then carry it to the **Spirit Shrine** (the six glowing pillars on your left as you arrive) and let go over the socket that lights up. Hold the right thumbstick click for half a second to transform; hold it again to become the monkey.
4. Walk around behind the holo-table to the **Training Gym**: grip a bar to hang and swing, land on a glowing pad to bounce, climb the tower's coloured holds.
5. Look at the holo-table. Point a controller at it (a beam shows where), pull the trigger to press a button. **Map** shows fast travel and the activities (pick one to point your waypoint at it); **Collection** lists every hero with a TRANSFORM button (all six are unlocked from the start for testing); **Locker** dresses up your monkey; **Squad** is for playing with friends; **Settings** has the comfort and ground options.
6. Pause: click both thumbsticks, or touch the **MENU** button on your left wrist with your right finger. The Quest's own menu button also works: the game pauses behind Meta's menu.
7. Explore: everything is one map. Walk off the roof and keep going: the forest is south, the volcano east, the ice north, the alien crash site south-east, the lab north-east, the ruins west, the Undervault cave south-west, and the portal to The Veil north-west. People with a yellow **!** offer activities: walk up and press ACCEPT. Touch a region's beacon to unlock fast travel there (HQ console > Map).

If moving feels too weak, too strong or makes you dizzy, change **Jump power** and **Comfort vignette** in the Settings tab. **Stick walking** brings back normal thumbstick walking if you need it.

## Updating the game

Claude changes the code, rebuilds it, runs the headset-emulator tests and gives you a new file.

* **Route A:** Claude republishes to the same link. Reload the page on the Quest.
* **Route B:** download the new `index.html`, open your repository on github.com, tap **Add file**, **Upload files**, choose the new file (same name replaces the old one), keep **Commit directly to the main branch** selected, then **Commit changes**. After a minute or two, reload on the Quest. The footer of the launch page shows the build time so you can tell which version you have. If it still shows the old time, reload again or wait ten minutes: GitHub caches pages briefly.

Your saved progress lives in the browser for that exact address and survives updates. The Claude copy and the GitHub copy have separate saves.

### Optional upgrade: let Claude publish updates for you

1. On your iPhone open **claude.ai/customize/connectors/integration-github** and connect your GitHub account to Claude.
2. Tell Claude the name of your repository.
3. Claude uploads the full source plus `.github/workflows/pages.yml`. In the repository go to **Settings, Pages** and set **Source** to **GitHub Actions** once.
4. From then on every change, whether from Claude or from you editing a file with the pencil icon on github.com (for example the numbers in `src/config/tuning.js`), is built and published by GitHub in about a minute.

This path was prepared but could not be tried from Claude's side, because no GitHub account was linked.

## Playing with friends (Route B only)

* Everyone opens the **same address** in their Quest Browser so everyone has the same version.
* Open the **Squad** tab on the holo-table.
  * **HOST PRIVATE** makes a 4-character code. Tell your friends. They type it on the keypad and tap **JOIN**.
  * **QUICK MATCH** joins a shared public room. Strangers can be there.
* Everyone shares the same open world. When the squad leader (shown in the list) accepts an activity at a giver, everyone joins it wherever they are. Someone who joins late sees **JOIN SQUAD ACTIVITY** on the map.
* The leader's game runs the enemies; everybody sees the same fight. If that player quits, the activity ends for the others.
* Opening your pause menu in a squad does not freeze anyone else: the world keeps going and only your own controls stop.
* No voice chat in the game yet. Use a phone call or a Quest party.
* Players connect directly to each other (WebRTC), so people in your squad can see your network address. Use HOST PRIVATE with friends.
* Some strict networks block direct connections between players. If you cannot connect, try another Wi-Fi or a phone hotspot.
* Players find each other through public relay servers that this game does not control. The connection code was tested here only with a local stand-in relay, not over the real internet.

## Troubleshooting

| What you see | What to do |
|---|---|
| "VR not available here" on the Quest | Use the Meta Quest Browser, not another app. If you opened the Claude link, the page may be in a frame that blocks VR: use Route B. |
| Enter VR is grey | The city is still loading. Wait for the bar. If it never finishes, reload. |
| Choppy or blurry | On the launch page open **Settings and troubleshooting** and set Graphics to **Low**, or change it later in the headquarters Settings tab. Quest 2 is the slowest supported headset. |
| Dizzy | In the headquarters Settings tab: keep Comfort vignette on, use Snap turning, try Seated mode. |
| Menu buttons do nothing | Aim a controller at the button until it highlights, then pull the trigger. |
| Co-op says "Could not connect" | You are on the Claude copy (no co-op) or the relays are busy or blocked. Try again, or another network. |
| Lost progress | Progress is stored in the browser for one address. Clearing site data erases it. |
| Something broke | Open the launch page, tap **Settings and troubleshooting**. The last errors are listed there. Take a photo or screenshot and send the text to Claude. |
