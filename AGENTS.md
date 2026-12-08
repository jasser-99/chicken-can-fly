# AGENTS.md: instructions for every AI agent (Claude, Gemini, Copilot, Codex, Jules, ...)

This is the single source of truth for any AI agent working on this repo. Read it fully before changing anything.
`CLAUDE.md` and `GEMINI.md` just point here.

## What this is
**When Pigs Fly** (working title; was Chicken Can Fly, the repo keeps that name): an original HTML5 launch-and-upgrade game (inspired by the *Learn to Fly 3* loop) for **YouTube Playables**.
Pip the pig builds a rocket, flies and belly-slides across the farm valley (Act 1), then climbs through the sky layers to space (30 km, Act 2). Switched from a chicken on 2026-12-02 (Jasser's call) so the mud belly-slide fits the hero.
Live: https://jasser-99.github.io/chicken-can-fly/  Owner: Jasser (@jasser-99).

## Golden rules
1. **Never edit `index.html` by hand.** Edit files in `src/`, then run `python3 build.py` and commit both.
2. **One task per branch and PR.** Branch name: `<agent>/<short-task>` (e.g. `gemini/hangar-tooltips`, `claude/payload-crates`). Never push to `main` directly.
3. **Stay in your lane.** Each PR should touch the files its task needs (see ownership below). If you must cross into another area, say so in the PR description.
4. **Keep it a single self-contained file.** No external assets, fonts, CDNs, analytics or network calls (Playables rejects games that make any call outside YouTube). Only the YouTube SDK `<script>` in `src/a_head.html` is allowed.
5. **Everything must be original.** No copyrighted characters, names, art or music (no Learn to Fly names/assets, no penguins, no brands). Exception: Light Bringer Games granted permission to use the *Learn to Fly* series' **economy mechanics** (pricing, payout formulas, upgrade curves, achievement rewards, stage unlocks) and **flight-physics formulas and tuning values** (launch, steering, lift, drag, thrust, ground/water contact), implemented in our own code; see `docs/PERMISSIONS.md`. Never commit decompiled code or SWFs.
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
Playtest links (browser only, ignored inside YouTube): `#newgame` starts a fresh save, `#money` keeps cash and research topped up (1 billion / 1 million), `#newgame-money` does both, `#flat` turns off the depth-ground prototype (old flat ground and camera) for comparison.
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
The story has **two acts** (Jasser's call, 2026-12-01): **Act 1, distance**: 5 landmark stages, each with 4 one-time goals (distance, height, speed, air time) using Learn to Fly 1's payout, rewards, stage unlocks and price ladders (`A1` in `phys.js`), then smash the hay-bale wall to finish; flights last until you land. **Act 2, height**: climb through 10 sky chapters (Thunderhead 3 km … SPACE 30 km).
Targets come from the Learn to Fly series' pacing (not its content): Act 1 ≈ Learn to Fly 1 (good players 15–18 days; first-timers 20–40), the early shop rhythm of LtF1 (one small upgrade after flight 1, a new part every few flights), Act 2 ≈ Learn to Fly 3 (space around day 70). Bot targets: **Act 1 ≈ 17–28 flights, space ≈ 60 flights total (Jasser's call, 2026-12-08: shorter, about 45 min for the bot, longer for people)**. Act 2 length is set by `A2CUR`.
Prices: `itemCost`/`upCost` run raw prices through `early()` in `phys.js` (`EARLY_A/EARLY_P` make cheap items relatively dearer; `LATE_L/LATE_P` make big-ticket parts dearer for Act 2). Act 1 pays mostly for distance (`PAY1`) plus the air-time bonus (`AIR_S`), Act 2 for height (`PAYB`). `node tools/sim.js` also prints the economy's *shape*: income vs flight 1, purchases per flight, part price in flights of income.
`phys.js` exports for Node (`require('./src/phys.js')`). Report flights and minutes to each chapter before/after any number change, using the simulator:

```
node tools/sim.js                      # default: hangar-guided bot, 2x fast-forward, 20 s overhead per flight, 5 seeds (~10 s)
node tools/sim.js --strategy cheap     # pessimistic bound: always buys the cheapest thing it can afford
node tools/sim.js --ff 1 --verbose     # no fast-forward, print every flight and purchase
node tools/sim.js --json               # machine-readable report
```
The bot uses the real physics, costs, payouts, milestones, chapters and achievements (`CHAPTERS`/`ACH` are read from `e_game.js`); in Act 1 it flies the `pilot(S,'dist')` autopilot over `makeValley`, in Act 2 straight up, simulates the in-path coin arcs, fuel cans and hazards, fires boosts at the apex, and never steers toward coins (so real players earn a bit more).
`--strategy smart` (default) buys what the hangar's **BEST** badge suggests (most predicted metres per dollar); research always goes to the cheapest node.
Minutes = `overhead` (aim + results + shopping) + air time ÷ fast-forward.

Baseline (2026-12-08, `node tools/sim.js`, 15 seeds, bot skill 0.5 on DROP STAGE, frames decide stage mounts, `A2CUR` 11): **Act 1 in 27 flights; space in 58 flights / ~43 min** (spread 54–62; skill 0: 65, skill 1: 55). Before 2026-12-08: Act 1 28, space 90 / ~72 min. Longest Act 1 run without a goal: 12 flights. Act 1 flights use `motionA1()` (reference glide model, skip, slide); Act 2 uses our own model. Sources in `docs/ECONOMY_PROVENANCE.md`.

## Unity version (paused)
**Paused 2026-12-05: Jasser chose to go back to the 2D HTML5 game as the main track.** The Unity work stays on the branch for reference and is not maintained. Do not change it, and you no longer need to keep the C# port in step with `src/phys.js`. It holds:
- `unity/WhenPigsFly`: built clean on JasserPC, 28.1 MiB
- `unity/Packages/com.whenpigsfly.core`: rules, plus the frames-and-mounts hangar and economy
- `unity/CoreTests`, `unity/Sim` and `unity/TypeCheck`

The design ideas live on in `docs/design/HANGAR.md` and `docs/decisions/2026-12-04-*.md` and may be brought into the 2D game.

## 3D test
`proto3d/` is a separate prototype (not part of the game build): Act 1 rendered in 3D with three.js, using `src/phys.js` unchanged. Build with `python3 proto3d/build.py`; see `proto3d/README.md`.

## Feature notes (so you don't break them)
- **Save fields** (all optional, old saves must keep working): `equip`/`sp` (part equip + special parts), `cos` (cosmetics), `daily`/`dStreak`/`dLast` (Daily), `qTier` (quality tier), `cl`/`pl` (Classic/Payload). `units` (`'met'` = metres and km/h; anything else = feet and mph, the default).
- **Units**: physics and saves are always metric. Show lengths and speeds through `fL()`/`fS()` (or `dL()`/`dS()` for bare numbers) in `e_game.js`, never with a hard-coded `m` or `km/h`.
- **Special parts** live in `SPECIAL` (`phys.js`) at the index just past each slot's ladder (launcher 8, fins 6, boost 5); `statsOf` maps them. Keep the sim's shop on ladder parts only so story pacing stays comparable.
- **Daily** must stay deterministic per date: no `Math.random` in `makeDaily`, and path spawns are off in Daily mode.
- **Obstacles**: create with `newObs()`, append new kinds at the end of `makeWorld`, add hitboxes to `HB`, check `tools/obstacles.html`.
- **Frames decide mounts**: `MOUNTS` in `phys.js` gives the stage mounts per body tier (1,2,2,3,3,4,4,4). `statsOf` caps `nst` at the mounts, and stages owned beyond that wait "in the barn". The hangar locks Add stage behind a bigger frame, and the simulator's shop does too. Fins and boosts are not mount-limited in 2D, because fins drive the Act 1 glide.
- **DROP STAGE** (timing tap): rules in `phys.js` (`canDrop`, `inDropWin`, `dropStage`, `DROP_WIN`). The boost button `#cB` turns into DROP when 40% or less of a tank is left and another stage sits above it, and glows green in the perfect window. A perfect drop adds 8% speed and the leftover fuel moves to the next stage. Untouched stages burn out as before. The simulator's bot taps it with `--skill` (default 0.5).
- **Music** (`MUS` in `b_core.js`) is ticked from the frame loop and uses the shared AudioContext, so pause/mute work for free. Don't add timers.

## Backlog ideas (check GitHub Issues for the live list)
**Saved for a possible future game (Jasser, 2026-12-02):** a contraption builder: place bought parts on a small grid (crates, wings, rockets, fans, balloons). "B-lite" version: the build sets the flight numbers, the Learn to Fly 1 model still flies the craft, and parts wobble on springy joints and break off in crashes. Keep it clearly unlike Bad Piggies (no green pigs, no similar name or look).
Parts with special abilities (e.g. a cannon mini-game launcher, gliders), cosmetics/hats as a post-space cash sink, daily seeded challenge, more obstacle variety per layer, music (original, synthesized), localization, accessibility pass.

## AI council (Claude Code)
Claude coordinates; Codex (ChatGPT Plus login) and Gemini (Antigravity `agy`, Google AI Pro login) give second opinions, review diffs or implement on their own branch through `porch` on Jasser's PC. No API keys. How to use it: `.claude/skills/coordinator/SKILL.md`; setup: `docs/AI_TEAM_SETUP.md`; decisions go in `docs/decisions/`. Never put personal details, keys or decompiled code in a prompt.

## Handoff
New session or account? Read `HANDOFF.md` first for current status, in-flight branches and next steps.
