# Hangar parts and economy numbers (first tuning)

> **Update after the council review** (`2026-12-04-hangar-council.md`): starter with 2 stage mounts, the Launch Tower bar and new names, and pay ×1.25. The default is now **the Moon in about 57 flights** (Cloud Deck 6, Storm Top 16, Stratosphere 40, Space 51; about 81 min). The table below is the earlier tuning.

**Date:** 2026-12-04 (overnight). **Decided by:** Claude, using the simulator. Gemini's design review is pending and may change names or counts. **Status:** VERIFIED BY TEST: `dotnet run --project unity/CoreTests` and `dotnet run -c Release --project unity/Sim`.

## Question

What part stats and prices give a steady climb from the farm to the Moon in about 100 flights, the length of the 2D game?

## What the simulator showed

Each step below was simulated with a bot that holds to burn, aims straight up and buys the upgrade that adds the most predicted height per coin.

1. The first part set topped out at 19 km, short of the Moon. The upper stages got much more power.
2. Then the Moon took 188 flights, with two long stalls: about 200 m for 10 flights early, and about 10 km for 40 flights late.
3. The cause of the late stall is physics. Above about 15 km a little more speed buys a lot of height. So one big stage part (the Moon Engine) skipped four chapters at once, after a long save-up.
4. **Fixes:**
   - a smoother stage ladder: the **Crop Duster Jet** was added between Tractor Turbo and Moon Engine
   - cheaper mid-game parts
   - a **fifth stage mount on the Pig Iron Moonship**, which is now the only frame that reaches the Moon (a maxed Grain Elevator reaches about 45 km)
   - a dearer Moonship and Moon Engine, so the Moon is a final goal to save for
5. **The drop-stage tap didn't reward skill:** a perfect bot finished slower than one that never dropped. A **perfect drop now passes the stage's leftover fuel to the next stage** (and still adds 8% speed). An early drop wastes it. The rule now lives in the core (`Run.DropStage`), so the game and the simulator share it.

## Result (median over 6 seeds; flight on which each chapter is first reached)

| Chapter | Target | Never drops | Average (50% perfect) | Always perfect |
|---|---|---|---|---|
| Cloud Deck (600 m) | ~8 | | 9 | |
| Storm Top (2.5 km) | ~20 | | 24 | |
| Stratosphere (13 km) | ~45 | 63 | 62 | 64 |
| SPACE (30 km) | ~75 | 83 | 81 | 80 |
| THE MOON (50 km) | ~100 | 93 | **89** | 85 |

Play time to the Moon is about 2 hours (flight time plus 20 s per flight for aiming, results and shopping).

## Known shape issues (accepted for now)

- Aurora, Satellite Belt and SPACE arrive within about 15 flights of each other. That's the same physics effect as above. It plays as a rush near the top, which is fine for a climax.
- Stratosphere comes later than the target (62 against 45).
- Armour and the magnet only matter against obstacles and coins. The bot's height-only scoring undervalues them, so real players may buy them earlier than the simulation.

## Numbers

`unity/Packages/com.whenpigsfly.core/Runtime/Hangar.cs` (part stats) and `Economy.cs` (prices, pay `0.3/m + 0.9 per m/s top speed + 1/s air time + coins`, chapter bonuses).
