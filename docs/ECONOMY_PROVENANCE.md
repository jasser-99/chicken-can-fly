# Economy provenance

Which economy numbers in When Pigs Fly (formerly Chicken Can Fly) come from the *Learn to Fly* games, where we read them, and how we adapted them.
Permission: see `docs/PERMISSIONS.md` (Light Bringer Games Inc., recorded 2026-12-01). Everything listed here was re-implemented in our own code from a plain-language description; no decompiled code is in this repo.

Source: *Learn to Fly* (2009) Flash version, decompiled locally with JPEXS (outside this repo). Script names refer to that export.

| Mechanic | Reference value (Learn to Fly 1) | Source script | Our implementation (`src/phys.js` unless noted) |
|---|---|---|---|
| Day payout | `(distance pay + height pay) × duration / 10`, rounded | `frame_11/DoAction` | `a1Pay()`, Act 1 only. Results rows in `payout()` |
| Distance pay | `distance × 0.4 × t`, `t = 1 + d/1000`, above 2 → `2 − (d−1000)/1500`, floor 0.5 | `frame_4/DoAction` | `a1Pay()`, with our metres × `A1.KD` |
| Height pay | `max altitude × 2 × min(2, 1 + alt/50)` | `frame_4/DoAction` | `a1Pay()`, with our metres × `A1.KA` |
| Air-time multiplier | duration starts at 9.5, +0.02 per frame at 30 fps (≈ +0.6 per second), rounded at landing | `frame_4/DoAction` | `a1Pay()`: `round(9.5 + 0.6 × air − 0.5) / 10` |
| Speed | pays only through goals | `frame_4/DoAction` | Act 1 Top speed row pays $0 |
| Stage goals | 5 stages × 4 one-time goals (distance, height, speed, time): distance 40/200/650/1,500/4,000 ft; height 10/25/45/100/225 ft; speed 45/70/100/150/225; time 5/8/15/25/35 s | `frame_4/DoAction` (stage tables) | `A1.STAGES`, `a1Need()`, `a1Check()`. Our landmarks are the stages |
| Goal rewards | $25 / $100 / $500 / $2,000 / $5,000 per goal by stage | `frame_4/DoAction`, `frame_12/DoAction` | `A1.REWARD` |
| Stage unlocks | stages open at 0 / 2 / 6 / 10 / 16 total goals | `frame_4/DoAction` | `A1.OPEN`, `a1Open()` |
| Finish | 6,000 ft pays $10,000 and ends the game | `frame_4/DoAction` | `A1.FINISH`, `A1.FINISH_PAY`: the hay-bale wall (our own finale: you must smash it) |
| Price ladders | ramp height 10–4,000; acceleration 15–10,000; air resistance 10–6,500; glider 50/1,000/5,000; rocket 250/2,000/10,000; fuel 50–10,000 | `frame_4/DoAction` | `LADDER`: launcher ← acceleration, body ← air resistance, fins ← ramp height, engine ← rocket + fuel (interleaved), boost ← fuel. Later steps continue our own curve (`stepPrice()`) |

## Act 1 flight physics (Learn to Fly 1, second permission)

`motionA1()` / `a1Stats()` in `src/phys.js`, used for Act 1 story flights only (Act 2 keeps our own model). Works in the reference units: px and frames at 30 fps; one of our metres = one reference foot (50 px), so 1 px/frame = 0.6 m/s (`A1U`).

| Formula / value | Reference | Source script | Ours |
|---|---|---|---|
| Glide blend | glide amount moves toward `(speed − fall speed)/(glide speed − fall speed)` by at most 0.05 per frame, clamped 0–1; position = heading × speed × glide + thrown-object motion × (1 − glide) | `frame_4/DoAction` (`getAir`) | same, `A.gr` |
| Energy trade | `drag = (sink angle − heading)/90`, plus `(speed − glider max)/glider max × 1.5` above the glider's top speed; speed `*= 1 − air friction × drag × glide`, then `−= gravity × drag` | `frame_4/DoAction` | same |
| Thrown-object part | gravity 0.4 per frame; vertical `× (1 − 0.1 × glide) × (1 − friction/15)`; horizontal `× (1 − friction)` when faster than the glide speed, else `× (1 − friction/10)` | `frame_4/DoAction` | same |
| Steering | heading turns 1°/frame plus `max(0, 1.5 − 3 × speed / glider max)`, limited to ±85° | `frame_4/DoAction` | same (no auto-weathervane in Act 1) |
| Rocket | adds its power to speed and to the thrown motion along the heading each frame; power 0.45 / 0.9 / 1.5 | `frame_4/DoAction` (`sro`) | `A1P.ROCKET[0..2]`; tiers 3–7 are ours (2.1 → 5.5). Our stages burn automatically |
| Air friction | 0.065 → 0.034 over 11 levels | `frame_4/DoAction` (`sre`) | `A1P.AF`, indexed by body step; beyond it ours (×0.96 per step) |
| Gliders | sink slope 0 / 0.0833 / 0.0417 / 0.0278, fall speed 1000 / 0 / 0 / 0, glide speed 1000 / 5 / 6 / 7, top speed 50 / 55 / 100 / 200 | `frame_4/DoAction` (`sgl`…`sgl3`) | `A1P.GL` tiers 1, 3, 5 = the three reference gliders; Paper Fins, Steel, Swept and the Albatross Wing in between are ours. Mk upgrades move 25% toward the next tier |
| Water skip | speed ≥ 20 and nose within ±15° of level: speed × 0.8, bounce up at `(horizontal + glide speed)/2 × 0.18` (max 18), nose to 20° up; otherwise splash | `frame_4/DoAction` | `A1P.SKIP_*`, applied to the meadow, ponds and river |
| Slide after landing | `× 0.91` per frame | `frame_4/DoAction` (`getSea`) | `A1P.SLIDE`, distance keeps counting |

With this model the Act 1 goal and payout numbers are used unchanged (`A1.KD = KA = 1`, speed goals converted from px/frame to km/h, no per-stage factors, full 6,000 finish).

## Our adaptations (not from the reference)
- **Units**: since Act 1 now flies the reference physics, its goals and payouts use the reference numbers unchanged (1 m = 1 ft). The first landmark needs at least 45 m (`A1DMIN`) so its art clears the launch pad.
- **3D test options** (not used by the game): `S.a1free` lifts the 85° steering limit so loops work, and then uses `sin(heading)` in place of `heading/90` in the energy trade (the same near level flight, sensible upside down); `inp.thr` makes the engine burn only while the player holds.
- **Hay-bale wall**: arrive at `A1.WALL_V` (90 km/h) or faster to smash it; each failed hit knocks bales loose and lowers the speed needed (`wallNeed`, `wallAfterHit`). Our design.
- **Act 1 has no cash from milestones** (RP only), **coins are worth $1**, **achievements pay 10% of their cash**: the reference pays none of these.
- **Act 2** (height) keeps our own economy at a ×`A2CUR` money scale (8.5 until 2026-12-08, now 11 for a shorter game) so it continues from the Act 1 price ladders.

## Pacing check (`node tools/sim.js`, 15 runs, 2026-12-01, with the Act 1 physics)
Act 1 in 27 flights (reference: good players 15–18 days, first-timers 20–40); space in 58 flights (54–62) since 2026-12-08 (was 90). The bot rarely uses skipping, so people who skip well should be faster. Longest run without a goal: 12 flights.
