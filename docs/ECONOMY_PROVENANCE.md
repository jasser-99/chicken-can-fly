# Economy provenance

Which economy numbers in Chicken Can Fly come from the *Learn to Fly* games, where we read them, and how we adapted them.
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

## Our adaptations (not from the reference)
- **Unit calibration** `A1.KD = 3`, `A1.KA = 0.6`, `A1.KV = 0.7`: our flights are shaped differently (shorter and higher than the reference), so these map our metres and km/h to the reference units. Tuned with `node tools/sim.js`.
- **Per-stage difficulty** `A1.SM = [2.5, 2, 1.5, 1.3, 1.1]` and **minimum landmark distances** `A1DMIN = [45, 120]`: our starting gear is relatively stronger, so early goals are raised to keep the 1–2 goals per flight rhythm.
- **Finish distance** `A1.FIN_M = 0.75` of the calibrated 6,000: keeps the last stretch of Act 1 from stalling in our physics.
- **Hay-bale wall**: arrive at `A1.WALL_V` (90 km/h) or faster to smash it; each failed hit knocks bales loose and lowers the speed needed (`wallNeed`, `wallAfterHit`). Our design.
- **Act 1 has no cash from milestones** (RP only), **coins are worth $1**, **achievements pay 10% of their cash**: the reference pays none of these.
- **Act 2** (height) keeps our own economy at a ×`A2CUR` (8.5) money scale so it continues from the Act 1 price ladders.

## Pacing check (`node tools/sim.js`, 15 runs, 2026-12-01)
Act 1 in 18 flights with goals met per flight 1 2 2 1 2 3 2 1 0 0 1 1 1 2 (reference guide: 1–2 per day, finish day 17); space in 81 flights (69–90).
