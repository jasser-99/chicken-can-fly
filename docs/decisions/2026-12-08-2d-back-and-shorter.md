# Back to 2D, ideas from the Unity version, shorter game

**Date:** 2026-12-05 to 2026-12-08. **Decided by:** Jasser.

## Decisions
- **The 2D HTML5 game is the main track again.** The Unity version is paused; see AGENTS.md, "Unity version (paused)".
- **Brought into 2D from the Unity hangar design** (`docs/design/HANGAR.md`):
  - **Farm-junk part names.** The stats are the same, and the names were chosen to match the existing part art.
  - **DROP STAGE timing tap.** The boost button turns into DROP near the end of each stage and glows green in the perfect window. A perfect drop adds 8% speed and carries the leftover fuel to the next stage.
  - **Frames decide stage mounts:** 1, 2, 2, 3, 3, 4, 4, 4 by body tier. Fins and boosts are not mount-limited in 2D, because fins drive the Act 1 glide (the Learn to Fly 1 model).
  - **Quick start and next-goal marker:** already in the 2D game (first flight straight after the intro; orange line at the next chapter, blue "Best" line).
- **Game length about 60 flights to space** (was 90). Only `A2CUR` changed (8.5 → 11). Act 1 keeps its reference pacing.

## Simulator (`node tools/sim.js`, 15 seeds)

**By skill on DROP STAGE:**

| Bot skill | Flights to space |
|---|---|
| 0 (never taps) | 65 |
| 0.5 | **58 (about 43 min)** |
| 1 (always perfect) | 55 |

**Chapter timeline at skill 0.5:**

| Chapter | Flight |
|---|---|
| Duck Pond | 1 |
| Cornfield | 7 |
| Old Windmill | 15 |
| River Crossing | 17 |
| County Fair | 26 |
| Hay-Bale Wall | 27 (end of Act 1) |
| High Sky | 29 |
| Thunderhead | 32 |
| Storm Top | 33 |
| Jet Stream | 37 |
| Ice Clouds | 39 |
| Upper Sky | 42 |
| Airliner Lane | 48 |
| Stratosphere | 53 |
| Weather Balloons | 55 |
| Mesosphere | 55 |
| SPACE | 58 |

**Status:** VERIFIED BY TEST (`python3 build.py --check`, `python3 tests/smoke.py`, simulator). Not yet played by a person.
