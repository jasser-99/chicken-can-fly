# Hangar design council review

**Date:** 2026-12-04 (overnight). **Council:** Claude (coordinator) and Gemini 4 Neon (`agy-neon`) through the PC relay. Codex was skipped because its usage limit was hit. Jasser was asleep, so Claude decided under the coordinator rules, and the game length is flagged for him.

## What Gemini said (summary)

1. 100 flights is about twice too long for a one-act Playable. It suggests the Moon in about 42 flights, Cloud Deck by flight 3 or 4, and Storm Top by 8 to 10.
2. One build dominates: stages are a straight ladder, and the 4-stage/4-gadget Moonship beat every other frame.
3. Some mapping problems:
   - the Side Booster had no button
   - the fuel pickup and the drop window were measured against a single fuel number
   - turning without fins was too slow
4. A first-session hook: the starter frame gets 2 stage mounts with one left empty, parts snap onto the rocket you can see, and the next chapter is always on screen.
5. Name changes (Apple Crate, Milk Churn, Stovepipe Stack, County-Fair Fireworks, Pigpen Biogas, Blue-Moon Boiler, Weathervane Fins, Kettle Kicker, Jerrycan Rack), avoiding alcohol puns.
6. Blind spots:
   - 30 to 50 km is empty (World stops spawning around 32 to 40 km)
   - tapping DROP STAGE lifts the burning thumb
   - 8 launchers × Mk levels is bloat

## Claude's check and decision

- **(3) Mapping:** it had already been fixed in the core (per-stage helpers, fuel pickups use the current stage). The game screen still reads the single fuel number, and that's fixed in the Unity step. **Adopted:**
  - one button, DROP STAGE becomes BOOST on the last stage
  - letting go in the green window counts as a perfect drop
  - faster turning without fins (1.7, the 2D game's value)
- **(4) Hook:** adopted. The Apple Crate has 2 stage mounts. The live rocket and snapping parts come with the hangar screen.
- **(5) Names:** adopted, except Soda Bottle stays (cider is ambiguous for an all-ages game).
- **(6) Launchers:** adopted. One Launch Tower bar, 8 levels, no Mk.
- **(2) Dominance:** partly adopted. The Moonship is meant as the final frame: it now has 5 stages/3 gadgets and is the only frame that reaches the Moon. Milk Churn (gadgets) and Silo Capsule are both used mid-game in the simulation. Presets ("Cash Run" or "Altitude Push") are deferred.
- **(1) Length:** partly adopted. The default is now **the Moon in about 57 flights (81 min)**, with Cloud Deck on flight 6 and Storm Top on 16. Gemini's 44 flights is `Economy.PayScale = 1.3` (Moon about 44 flights, about 63 min).
- **(6) The empty 30 to 50 km stretch:** noted, not fixed tonight. Changing WorldGen would break the checks against the 2D game. An option for later: spawns above 40 km in a separate, Unity-only layer.

**Jasser's decision (2026-12-04): go with Gemini's shorter game.** `Economy.PayScale` defaults to 1.3. The simulated median over 6 runs, average skill, is:

| Chapter | Flight |
|---|---|
| Cloud Deck | 5 |
| Storm Top | 12 |
| Stratosphere | 30 |
| SPACE | 39 |
| THE MOON | 44 (about 63 min) |

Skill range for the Moon: flight 48 (never drops a stage) to 42 (always perfect).

**For Jasser (asked overnight):**
- Game length: keep about 57 flights, or go to about 44 (Gemini)?
- The new part names.

**Status:** VERIFIED BY TEST (CoreTests and the simulator). Not yet seen in the game.
