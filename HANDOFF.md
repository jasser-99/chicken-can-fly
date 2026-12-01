# HANDOFF: Chicken Can Fly (for any new Claude session/account)

Start here. Then read `AGENTS.md` (rules, code map, build/test) before changing anything.

## TL;DR
- **Game:** original HTML5 launch-and-upgrade game for **YouTube Playables** (Learn-to-Fly-3-style loop). Pip the chicken builds a rocket and climbs through 9 sky layers to space (30 km).
- **Repo:** https://github.com/jasser-99/chicken-can-fly · **Live (GitHub Pages):** https://jasser-99.github.io/chicken-can-fly/ (Pages must be enabled: Settings → Pages → Deploy from branch → `main` / root)
- **Owner:** Jasser (@jasser-99). Plans to submit to the YouTube Playables partner form (3 games: Chicken Can Fly, Smash Lab, Power Wash Park).
- **Build:** `python3 build.py` (src/ → index.html, needs node) · **Test:** `python3 tests/smoke.py` (Playwright) · CI runs both on every PR.

## Current state (as of 2026-12-01 ~04:20 ET)
Done and on `main`:
- Full game: intro (3 comic panels, skippable; the first run goes straight into a flight), hangar (8 launchers / 8 bodies / 8 engines / 6 fins / 5 boosts, each upgradable ×3, up to 4 auto-firing stages), research (8 tracks, RP), 44 achievements, 9 story chapters, Classic / Payload / Sandbox modes after space, welcome-back ×2, results count-up and history chart.
- Flight: aim by drag, steer ◀ ▶, BOOST (perfect-boost window), free fast-forward, path-spawned coin arcs and fuel, in-path hazards with off-screen warnings, goal lines, flights end shortly after apex (like LtF3).
- Art/FX (procedural Canvas 2D in `src/d_draw.js`): layered sky to space, god rays, clouds, animated chicken, layered flames, shock diamonds, vapor cone, explosions, stage drops, etc.
- UI overhaul: bright panels, gauges HUD (altimeter, speed dial), workshop hangar, comic intro; tested at 9:16, 1:1, 16:9, landscape.
- Playables compliance: SDK firstFrameReady → gameReady order, global system pause (stops render+audio+gameplay), platform mute respected, saves via SDK, rewarded "double it" + interstitial every 3rd flight after flight 5 (no timers), no external calls, ~0.26 MB single file.
- Balance: story ≈ **74 flights / ~65 min** for a bot (matches the LtF3 walkthrough: beaten at 1:05:38, Day ~72). Post-game modes extend toward 3–4 h.

In progress (started 04:19 ET from the original Claude session; one agent per GitHub issue, each on its own branch):
| Issue | Branch | Task |
|---|---|---|
| #1 | `claude/1-special-parts` | Charge Cannon launcher (hold-to-charge meter), Parachute, Glider wing + equip switching |
| #2 | `claude/2-cosmetics` | Style tab: hats, trails, paint (post-space cash sink) |
| #3 | `claude/3-daily` | Daily Sky Challenge (date seed, 3 stars, streak) |
| #4 | `claude/4-music` | Synthesized music engine (title/hangar/flight) |
| #5 | `claude/5-obstacles` | 6+ new obstacles per layer |
| #6 | `claude/6-perf` | Low-end phone quality level + HUD DOM-write reduction |
| #7 | `claude/7-assets` | Icon + thumbnails (16:9, 1:1, 9:16), `tools/render_assets.html`, `assets/` |
| #8 | `claude/8-sim` | `tools/sim.js` balance simulator + pacing report |

These branches get pushed to GitHub as PRs when each agent finishes. **Check open PRs and branches first.** If a branch for an issue exists, continue it rather than starting over. If an issue has no branch/PR after a few hours, assume it wasn't finished and pick it up fresh from `main`.

Merge order that minimises conflicts: 8 → 7 → 4 → 6 → 5 → 3 → 2 → 1 (#1 and #2 touch the most code).

## Next steps (priority)
1. Merge the 8 task PRs (rebase on main, `python3 build.py`, smoke test, merge).
2. QA pass on the merged build at 405×720, 700×700, 1280×720, 780×390; fix regressions.
3. Re-run `node tools/sim.js` after #1/#5 merge; keep space ≈ 70–75 flights.
4. Submission prep: Pages link live, assets from #7, final Playables checklist (see AGENTS.md).
5. Optional: second wave: polish new features, more achievements for them, accessibility, localization.

## Key decisions (don't undo without asking Jasser)
- Hero is an **original chicken** (not the LtF penguin); no LtF names/assets anywhere.
- **LtF3-style**: auto-firing stages, flight ends after apex, free fast-forward (players hated paid FF in LtF3).
- Story length ≈ **1 hour** (Jasser pointed at the walkthrough beating the game at 1:05:38).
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
