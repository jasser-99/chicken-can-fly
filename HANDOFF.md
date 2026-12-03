# HANDOFF: When Pigs Fly, formerly Chicken Can Fly (for any new Claude session/account)

Start here. Then read `AGENTS.md` (rules, code map, build/test) before changing anything.

## TL;DR
- **Game:** original HTML5 launch-and-upgrade game for **YouTube Playables** (Learn-to-Fly-3-style loop). Pip the pig builds a rocket, crosses the farm valley (Act 1), then climbs to space (30 km, Act 2).
- **Repo:** https://github.com/jasser-99/chicken-can-fly · **Live (GitHub Pages):** https://jasser-99.github.io/chicken-can-fly/ (Pages must be enabled: Settings → Pages → Deploy from branch → `main` / root)
- **Owner:** Jasser (@jasser-99). Plans to submit to the YouTube Playables partner form (3 games: When Pigs Fly, Smash Lab, Power Wash Park).
- **Build:** `python3 build.py` (src/ → index.html, needs node) · **Test:** `python3 tests/smoke.py` (Playwright) · CI runs both on every PR.

## Update 2026-12-02 (branch `claude/optimistic-davinci-etok4s`, not on `main` yet)
- **Hero is now Pip the pig** and the game is **When Pigs Fly** (working title; a couple of small games already use that name). Story, logo, icons, achievements and store images redone. Mud: belly bounces (`skip` event) and belly slides spray mud and leave a trail (`ART.setMud`, `mudTick`).
- **Permission:** both Light Bringer emails name "Chicken Can Fly". Ask Jean-Marie to confirm the permission covers the renamed game before release (see `docs/PERMISSIONS.md`).
- **Two acts:** Act 1 (distance) uses Learn to Fly 1's economy and flight physics (`motionA1`), Act 2 (height) our own. Sim: Act 1 ≈ 28 flights, space ≈ 90 (see `AGENTS.md` Balance).
- **Flight feel:** air streaks, low clouds, depth ground + closer Act 1 camera (`#flat` in the URL shows the old look). Units: feet/mph by default, MPH/KM/H toggle.
- **Playtest links:** `#newgame`, `#money`, `#flat` (combinable).
- **3D test:** `proto3d/` (separate page, same physics). Jasser is comparing it with the 2D game.
- **Backlog:** contraption-builder idea saved for a future game (`AGENTS.md`).
- **Unity:** the game is moving to Unity 6 (WebGL, Google's Playables wrapper). C# rules in `unity/Packages/com.whenpigsfly.core`, matched to the JS physics by `unity/CoreTests` (20 reference flights). Waiting on Jasser: install Unity 6.3 LTS + WebGL module on Windows, create the `unity/WhenPigsFly` project (Universal 3D), and ideally connect his PC via Remote Control so builds can run there. Steps in `unity/README.md`.
- **Open:** PR to `main` when Jasser asks; real-phone check of feel and frame rate; tune early Act 1 stalls (worst run 12 flights without a goal).

## Earlier state (as of 2026-12-01 ~04:20 ET)
Done and on `main`:
- Full game: intro (3 comic panels, skippable; the first run goes straight into a flight), hangar (8 launchers / 8 bodies / 8 engines / 6 fins / 5 boosts, each upgradable ×3, up to 4 auto-firing stages), research (8 tracks, RP), 44 achievements, 9 story chapters, Classic / Payload / Sandbox modes after space, welcome-back ×2, results count-up and history chart.
- Flight: aim by drag, steer ◀ ▶, BOOST (perfect-boost window), free fast-forward, path-spawned coin arcs and fuel, in-path hazards with off-screen warnings, goal lines, flights end shortly after apex (like LtF3).
- Art/FX (procedural Canvas 2D in `src/d_draw.js`): layered sky to space, god rays, clouds, animated pilot, layered flames, shock diamonds, vapor cone, explosions, stage drops, etc.
- UI overhaul: bright panels, gauges HUD (altimeter, speed dial), workshop hangar, comic intro; tested at 9:16, 1:1, 16:9, landscape.
- Playables compliance: SDK firstFrameReady → gameReady order, global system pause (stops render+audio+gameplay), platform mute respected, saves via SDK, rewarded "double it" + interstitial every 3rd flight after flight 5 (no timers), no external calls, ~0.26 MB single file.
- Balance: story ≈ **74 flights / ~65 min** for a bot (matches the LtF3 walkthrough: beaten at 1:05:38, Day ~72). Post-game modes extend toward 3–4 h.

Update 2026-12-01 (afternoon ET): none of the 8 task branches from the original session ever reached GitHub, so a second session redid all 8 on branch **`claude/optimistic-davinci-etok4s`**, one commit per issue in merge order (all pushed, build + smoke test green on each). **No PR opened yet.**
| Issue | Commit summary |
|---|---|
| #8 sim | `node tools/sim.js` (15 seeds, hangar-guided bot, 2× FF): space in **~69 flights / ~53 min**, spread 61–85 |
| #7 assets | `assets/` icon 512 + thumbnails 16:9 / 1:1 / 9:16, rendered by `tools/render_assets.html` + `.py` |
| #4 music | `MUS` in `b_core.js`: farm theme (title/hangar/results) + flight theme that layers up per sky layer |
| #6 perf | auto quality tiers (`qTier`, saved): DPR 2 → 1 → `ART.setQuality('low')` → 0.75×; HUD write cache; `tools/perf.html` |
| #5 obstacles | 9 new kinds (kite, paper plane, crop duster, hot-air balloon, helicopter, blimp, research rocket, dust cloud, station panel), `HB` hitboxes, `newObs()`, collision-course glow, `tools/obstacles.html` |
| #3 daily | Daily mode: `makeDaily(dateKey)` course, 3 stars, streak (`save.daily`, `dStreak`, `dLast`) |
| #2 cosmetics | Style tab: 8 hats, 6 trails, 5 paints (`save.cos`), 4 unlocked by achievements |
| #1 specials | Charge Cannon (power meter), Albatross Wing, Parachute; equip switching (`save.equip`, `save.sp`) |

## Next steps (priority)
1. Ask Jasser whether to open one PR from `claude/optimistic-davinci-etok4s` (or split per issue); close #1–#8 when merged.
2. Pacing: story is ~69 flights / ~53 min (median of 15 seeds), slightly under the 70–75 / ~60 min target. The seeds are bimodal (61 vs 81), so judge medians over 15 seeds. A small economy nudge would fix it; it was left alone so Jasser can decide.
3. Real-device check: music levels and mix, the 0.75× quality tier on a budget Android phone, the Charge Cannon timing feel.
4. Watch item: in an early headless run the saved cosmetics were missing after a reload; it did not reproduce in 10 later runs. If a player reports lost cosmetics/daily progress, look at save timing around reloads.
5. Submission prep: Pages link live, `assets/` images, final Playables checklist (AGENTS.md).
6. Optional second wave: localization, accessibility pass, more achievements.

## Key decisions (don't undo without asking Jasser)
- Hero is an **original pig** (was a chicken until 2026-12-02; never the LtF penguin or anything penguin-like); no LtF names/assets anywhere.
- **Two acts (changed by Jasser 2026-12-01)**: Act 1 = Learn to Fly 1's economy rules (goal stages, payout, unlocks, price ladders; permission in `docs/PERMISSIONS.md`, sources in `docs/ECONOMY_PROVENANCE.md`) with our landmarks and an original hay-bale-wall finale; Act 2 = climb to space (LtF3-style). Chosen after a 4-adviser council (designer, Playables product, IP, player) voted unanimously for this.
- **Open item for Jasser**: ask an officer at Light Bringer to confirm the permission email (it came from a developer), and keep the original email with headers.
- Story length: Act 1 ≈ LtF1 pace (~20 flights), Act 2 ≈ LtF3 pace; space ≈ 80–90 flights for the sim bot (~1 h; people take longer). Early shop rhythm matches LtF1 (one small upgrade after flight 1). Research notes: Jayisgames reviews of Learn to Fly 1 and 2 (day-by-day buy list, player day counts).
- Next tier always beats the previous tier maxed (an earlier bug made new parts downgrades).
- Repo is public (required for free GitHub Pages and the "public link" on the YouTube form). Only the built game + source are here; no secrets.

## Gotchas
- `index.html` is generated: edit `src/` and rebuild. CI fails if it's stale.
- All `src/` files share one scope inside `<script>{ ... }</script>`: no duplicate top-level names.
- Never use the Page Visibility API inside YouTube (only the SDK pause/resume). It's used only as an offline fallback in `b_core.js`.
- Don't add external URLs (CI greps for them). Only the YouTube SDK `<script>` is allowed.
- Debug in the browser console: `__dbg()`, `__give(cash, rp)`.

## Other games (NOT in this repo yet)
Smash Lab (physics destruction, 40 levels) and Power Wash Park live only as Claude artifacts on the original account plus files in that session. To work on them from another account, ask the original session to push them to their own GitHub repos (Jasser creates the empty repos: `smash-lab`, `power-wash-park`).
