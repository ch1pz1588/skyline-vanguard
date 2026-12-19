# Working on Skyline Vanguard together

The game's code lives in one GitHub repository. Everybody works on a copy of it (a branch), and a change only reaches the game that
people play after someone else has looked at it and it has passed the automatic check. Nothing is ever overwritten: GitHub keeps
every version of every file, and any of them can be brought back.

## The two rules

1. **Nobody commits straight to `main`.** `main` is the stable game. Every push to it is built and published by GitHub Pages
   (`.github/workflows/pages.yml`), so whatever is on `main` is what your friends play.
2. **One branch per piece of work**, named for the person or the feature: `sam/razorback-model`, `fix/billboard-flicker`.

## One-time setup (the owner of the repository)

1. Create the repository on GitHub (or use the one that already holds the game's page) and put this project in it. See
   "Getting this project into the repository" below.
2. **Settings > Collaborators > Add people**: invite each friend by GitHub name. They accept the e-mail invitation.
3. **Settings > Branches > Add branch ruleset** for `main`: turn on *Require a pull request before merging* (1 approval),
   *Require status checks to pass* (pick `check`), and *Block force pushes*. This is what stops one person's change deleting another's.
4. **Settings > Pages > Build and deployment > Source: GitHub Actions.** From then on `main` publishes itself.

## Making a change

With only a phone or a headset (no computer):

1. Open the repository in the browser, switch to the file, tap the pencil, edit.
2. On saving choose **Create a new branch for this commit and start a pull request**, and name the branch.
3. Open the pull request. The **Check** run starts by itself (install, unit tests, build). Wait for the green tick.
4. A friend opens the pull request, reads **Files changed**, and presses **Approve**. Then **Squash and merge**.
5. A few minutes later the published game has the change.

With a computer:

```
git clone https://github.com/OWNER/REPOSITORY.git
cd REPOSITORY
npm install                 # once
git switch -c yourname/what-you-are-doing
# ...edit...
npm test                    # unit tests
node scripts/build.mjs      # writes dist/skyline-vanguard.html, the whole game in one file
git add -A && git commit -m "Say what changed"
git push -u origin yourname/what-you-are-doing     # then open the pull request on GitHub
```

Getting other people's work: `git switch main && git pull`, then `git switch your-branch && git merge main`.

## When two people changed the same lines

GitHub says the pull request "has conflicts" and will not merge it. Nothing is lost: both versions are shown side by side in
**Resolve conflicts**; keep the lines you want from each, mark as resolved, commit. To make this rare, pull `main` into your branch
before you start each day and keep pull requests small.

## Going back

Every merge is listed under **Commits**. To undo one, open it and press **Revert**: that makes a new pull request that takes it out.
To see the game as it was on any day, open that commit and press **Browse files**.

## Running the tests

* `npm test`: unit tests (seconds). The check on every pull request runs these.
* `node scripts/build.mjs --test && node tests/xr/run.mjs`: the emulator suites (about 15 minutes; needs `npx playwright install chromium`
  once). Run them before a big change is merged. They do not replace playing it on a headset.

## Getting this project into the repository

This folder is already a Git repository with one commit on `main` (the game at the version in `package.json`). Version history before
that exists only as the notes in `docs/STATUS.md`; the game was never in Git before.

* If Claude is connected to your GitHub account it can push this for you, to a new branch, without touching what is there.
* Otherwise, on a computer: `git remote add origin https://github.com/OWNER/REPOSITORY.git` then `git push -u origin main`
  (into an empty repository), or push to a branch and merge it by pull request if the repository already has files.
