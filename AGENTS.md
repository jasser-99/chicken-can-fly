# AGENTS.md: instructions for every AI agent (Claude, Gemini, Copilot, Codex, Jules, ...)

This is the single source of truth for any AI agent working on this repo. Read it fully before changing anything.
`CLAUDE.md` and `GEMINI.md` just point here.

## What this is
**Chicken Can Fly**: an original HTML5 launch-and-upgrade game (inspired by the *Learn to Fly 3* loop) for **YouTube Playables**.
Pip the chicken builds a rocket, launches from a farm, and climbs through 9 sky layers to space (30 km).
Live: https://jasser-99.github.io/chicken-can-fly/  Owner: Jasser (@jasser-99).

## Golden rules
1. **Never edit `index.html` by hand.** Edit files in `src/`, then run `python3 build.py` and commit both.
2. **One task per branch and PR.** Branch name: `<agent>/<short-task>` (e.g. `gemini/hangar-tooltips`, `claude/payload-crates`). Never push to `main` directly.
3. **Stay in your lane.** Each PR should touch the files its task needs (see ownership below). If you must cross into another area, say so in the PR description.
4. **Keep it a single self-contained file.** No external assets, fonts, CDNs, analytics or network calls (Playables rejects games that make any call outside YouTube). Only the YouTube SDK `<script>` in `src/a_head.html` is allowed.
5. **Everything must be original.** No copyrighted characters, names, art or music (no Learn to Fly names/assets, no penguins, no brands).
6. **Do not change economy/physics numbers in `src/phys.js` without simulating** (see "Balance" below) and stating the before/after pacing in the PR.
7. **Run checks before opening a PR:** `python3 build.py` (syntax) and `python3 tests/smoke.py` (needs Playwright). CI runs both on every PR.
8. Write clear PR descriptions: what changed, why, screenshots for visual changes, and anything another agent must know.

## Build & test
```
python3 build.py            # concatenates src/ -> index.html and syntax-checks the JS (needs node)
python3 build.py --check    # CI: fails if index.html is stale
pip install playwright && python3 -m playwright install chromium
python3 tests/smoke.py      # title -> intro -> flight -> results on 9:16, 1:1, 16:9
```
Obstacles: `tools/obstacles.html` draws every obstacle with its physics hitbox (`HB` in `phys.js`); new obstacles are made with `newObs()` and appended at the end of `makeWorld` so existing seeded layouts don't move.
Store assets: `python3 tools/render_assets.py` re-renders the icon and thumbnails in `assets/` from `tools/render_assets.html`, which stages a flight with the game's own `ART` code (re-run it after art changes). No text or logos in thumbnails.
Debug hooks in the browser console: `__dbg()` (state, incl. `qTier`), `__give(cash, rp)` (add money/research points), `__quality(0-3)` (force a quality tier).
Performance: `tools/perf.html` benchmarks `drawScene` at several altitudes (`bench({quality:'low', dpr:1})` in its console; use DevTools CPU throttling). The game auto-steps quality during flight (`f_boot.js`): DPR 2 → DPR 1 → low-quality art (`ART.setQuality`) → 0.75× scale, saved as `save.qTier`. Keep new full-screen passes behind `Q` in `d_draw.js` when they are decorative.

## Code map (`src/`, concatenated in this order inside one `<script>{ ... }</script>` block)
| File | Owns | Notes |
|---|---|---|
| `a_head.html` | HTML + CSS for all screens/overlays/HUD | UI area |
| `b_core.js` | Playables SDK wrapper, synthesized audio, save object | SDK calls must stay correct (see below) |
| `phys.js` | Physics, parts/items, costs, research, payouts, milestones, world generation | Balance area. Pure JS, no DOM; also loadable in Node for sims |
| `d_draw.js` | All canvas rendering: `const ART = {...}` (drawScene, drawShip, spawnFx, drawPartIcon, drawTitleBg, drawGoalLine, drawWarning, ...) | Art area. Procedural Canvas 2D only; keep drawScene under ~3 ms CPU |
| `e_game.js` | Game flow, hangar/results/HUD DOM, input, modes, achievements, chapters | Gameplay + UI glue |
| `f_boot.js` | Frame loop, system pause, load/save merge, debug hooks | Keep small |

Everything shares one scope: don't redeclare top-level names that already exist in another file.

## YouTube Playables requirements (must keep passing)
- `ytgame.game.firstFrameReady()` after the first frame, then `gameReady()` only when the player can interact (already wired in `f_boot.js`).
- System pause (`ytgame.system.onPause`) must immediately stop rendering, audio and gameplay; resume on `onResume`. Never use the Page Visibility API inside YouTube.
- Platform mute must silence everything, and the in-game sound toggle must never override it.
- Saves only through `ytgame.game.saveData/loadData` (localStorage fallback outside YouTube). Save under 3 MiB.
- Ads: rewarded (optional "double it") and interstitial between flights only, never with a timer/countdown and never mid-flight.
- UI must be bright and readable, and work at 9:16, 1:1 and 16:9 with tap targets of at least 44 px. Respect `prefers-reduced-motion`.
- Minimal onboarding (players bounce in 30 s): keep the intro short and skippable.
- Initial bundle far under 30 MB (we are ~0.3 MB). No compression formats, no external calls.

## Balance
Target pacing: story (space at 30 km) in about **70–75 flights, around 1 hour**, matching the Learn to Fly 3 full walkthrough (beaten at 1:05:38, Day ~72). Post-game modes (Classic, Payload, Sandbox) extend total playtime toward 3–4 hours.
`phys.js` exports for Node (`require('./src/phys.js')`). Report flights and minutes to each chapter before/after any number change, using the simulator:

```
node tools/sim.js                      # default: hangar-guided bot, 2x fast-forward, 20 s overhead per flight, 5 seeds (~10 s)
node tools/sim.js --strategy cheap     # pessimistic bound: always buys the cheapest thing it can afford
node tools/sim.js --ff 1 --verbose     # no fast-forward, print every flight and purchase
node tools/sim.js --json               # machine-readable report
```
The bot uses the real physics, costs, payouts, milestones, chapters and achievements (`CHAPTERS`/`ACH` are read from `e_game.js`), simulates the in-path coin arcs, fuel cans and hazards, fires boosts at the apex, and never steers toward coins (so real players earn a bit more).
`--strategy smart` (default) buys what the hangar's **BEST** badge suggests (most predicted metres per dollar); research always goes to the cheapest node.
Minutes = `overhead` (aim + results + shopping) + air time ÷ fast-forward.

Baseline (2026-12-01, `node tools/sim.js`, 15 seeds): space in **~67–69 flights / ~53 min** (median; spread across seeds 61–85, so always compare medians over 15 seeds). Chapters: Treetops 3, Cloud Deck 12, High Sky 18, Thunderhead ~26, Jet Stream ~30, Upper Sky 40, Stratosphere ~53, Mesosphere ~55, Space ~68. A little under the 70–75 target: retune after the special parts (#1) land. The last chapter (Mesosphere → Space) is the longest stretch.

## Feature notes (so you don't break them)
- **Save fields** (all optional, old saves must keep working): `equip`/`sp` (part equip + special parts), `cos` (cosmetics), `daily`/`dStreak`/`dLast` (Daily), `qTier` (quality tier), `cl`/`pl` (Classic/Payload).
- **Special parts** live in `SPECIAL` (`phys.js`) at the index just past each slot's ladder (launcher 8, fins 6, boost 5); `statsOf` maps them. Keep the sim's shop on ladder parts only so story pacing stays comparable.
- **Daily** must stay deterministic per date: no `Math.random` in `makeDaily`, and path spawns are off in Daily mode.
- **Obstacles**: create with `newObs()`, append new kinds at the end of `makeWorld`, add hitboxes to `HB`, check `tools/obstacles.html`.
- **Music** (`MUS` in `b_core.js`) is ticked from the frame loop and uses the shared AudioContext, so pause/mute work for free. Don't add timers.

## Backlog ideas (check GitHub Issues for the live list)
Parts with special abilities (e.g. a cannon mini-game launcher, gliders), cosmetics/hats as a post-space cash sink, daily seeded challenge, more obstacle variety per layer, music (original, synthesized), localization, accessibility pass.

## Handoff
New session or account? Read `HANDOFF.md` first for current status, in-flight branches and next steps.
