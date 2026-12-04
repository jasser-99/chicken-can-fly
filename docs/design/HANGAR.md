# Hangar design: frames, mounts and farm-junk parts (Unity version)

Status: **draft 2, 2026-12-04 (overnight)**, written by Claude; numbers tuned with `unity/Sim` (see `docs/decisions/2026-12-04-hangar-economy.md`). This follows the plan Jasser approved on 2026-12-02 ("go with plan"). All names and parts are our own. We take one general idea from launch-and-upgrade games (the craft's body decides how many stages and gadgets it carries), but none of their parts, names, prices or numbers.

## The loop

1. Launch from the farm tower.
2. Climb: hold to burn the current stage. Tap DROP STAGE in the green window for a speed kick.
3. The flight ends when the climb tops out, or the pig crashes.
4. Earn cash for height, top speed, air time, coins and first-time chapter bonuses.
5. In the hangar between flights: buy a frame, fill its mounts, and upgrade parts (Mk I to III).
6. Goal: reach SPACE (30 km), then the finale, **THE MOON** (stylised; reached at 50 km of climb, then a short landing scene).

## Frames: the loadout puzzle

The frame is the craft's body. It sets weight, drag and hull, and **how many stage mounts and gadget mounts** it has. A bigger frame is not always better: more mounts mean more weight.

| # | Frame | Stage mounts | Gadget mounts | Feel |
|---|---|---|---|---|
| 0 | Cardboard Box | 1 | 1 | free starter, light, flimsy, draggy |
| 1 | Feed Barrel | 2 | 1 | first real rocket |
| 2 | Milk Tanker | 2 | 3 | gadget build: fewer stages, more tricks |
| 3 | Silo Capsule | 3 | 2 | the all-rounder |
| 4 | Grain Elevator | 4 | 2 | pure height |
| 5 | Pig Iron Moonship | 5 | 3 | the endgame frame, the only one that reaches the Moon |

Each frame has upgrades Mk I to III: less drag, more hull.

## Rocket stages (one per stage mount, fire bottom to top)

Each stage part has its own thrust, burn time and weight, so a build can mix them. For example, a big burner at the bottom for the thick air and a light, long burner on top. An empty mount is allowed; the stage simply isn't there.

| # | Stage | Role |
|---|---|---|
| 0 | Soda Bottle | cheap, short fizz |
| 1 | Firework Bundle | strong, very short |
| 2 | Propane Tank | steady, mid burn |
| 3 | Biogas Burner | long burn, fuelled from the pigpen (the joke) |
| 4 | Tractor Turbo | high thrust, heavy |
| 5 | Crop Duster Jet | off a crop-duster plane; bridges Tractor to Moon (added after simulation) |
| 6 | Moon Engine | the best of everything, very dear |

Each stage part also has Mk I to III upgrades: more thrust and fuel. The player owns one copy of each stage part. The same part can't fill two mounts, which keeps the shop small and makes "which stage goes where" a choice.

## Gadgets (one per gadget mount)

| Gadget | Effect (maps onto the flight numbers we already have) |
|---|---|
| Tail Fins | steering and lift (`Kl`, `Rot`, `Aoa`) |
| Side Booster | manual BOOST kicks (`Nb`, `Bp`) |
| Spare Tank | +fuel on every stage |
| Hay Bale Armour | +hull |
| Funnel Nose | less drag |
| Horseshoe Magnet | wider coin pickup (`Mag`) |

Gadgets have Mk I to III too. Without Tail Fins the craft turns slowly, so fins are the first gadget most players buy. That is a gentle tutorial with no forced step.

## Launchers

These keep the existing ladder and launch-speed formula (`V0`), with 8 tiers and Mk I to III each. They are bought in the hangar like everything else.

## Money

- **Pay per flight** = (height × a + top speed × b + air time × c + coins) × cash bonus. Plus a one-time bonus the first time the player reaches each chapter (Treetops through THE MOON).
- **Prices** grow by tier, so a new part arrives every few flights early on and big-ticket parts later. Exact numbers come from the simulator (below), not from any other game.
- **Pacing targets** (simulated bot, average skill):
  - flight 1: Treetops (25 m)
  - about flight 8: Cloud Deck (600 m)
  - about flight 20: Storm Top (2.5 km)
  - about flight 45: Stratosphere (13 km)
  - about flight 75: SPACE (30 km)
  - about flight 100: THE MOON (50 km)
  
  About 100 flights matches the length of the 2D game (space at 90 flights).

## Rules changes needed in the core

- `Stats` gets optional per-stage thrust, fuel and weight arrays. When they are empty, every stage uses the single engine as today, so the 2D-port golden checks stay identical.
- New `Hangar.cs`: the catalogue, a `Build` (frame, launcher, stages[], gadgets[] with their Mk levels), and `Build → Stats`.
- New `Economy.cs`: prices, pay per flight, chapter bonuses, and the save data (owned parts, Mk levels, current build, cash, best height, chapters reached).
- Simulator (`unity/Sim`): a bot that flies with the hold-to-fly autopilot, buys the best-value upgrade it can afford after each flight, and reports which flight it reaches each chapter on, over several seeds.

## Out of scope tonight

- Research and bonuses.
- Specials (cannon, glider, parachute).
- Daily mode.
- Real art for each part. The Unity build will show the frame as a coloured shape with stage rings and gadget markers until models exist.
