# Overnight report: 2026-12-04

Jasser asked Claude to work on its own from about 04:20 to 12:30 UTC. Everything is on `claude/optimistic-davinci-etok4s`: no PR, nothing on `main`, nothing published, no money spent.

Labels:
- **VERIFIED BY BUILD**: Unity built it on JasserPC with no errors.
- **VERIFIED BY TEST**: automated checks pass in the cloud.
- **NOT VERIFIED**: written but not yet built or run.

## 1. Unity graphics pass: VERIFIED BY BUILD
- **Build 1** (the graphics pass plus the fixes from the council review):
  - no C# errors
  - 28.1 MiB raw, under YouTube's 30 MiB limit (the wasm file is 18.5 MiB)
  - 3 WebGL shader errors, caused by one piece of Gemini's advice; reverted in `45848c8`
- **Build 2:** finished. It stopped before committing anything, waiting for Jasser's OK.
- **Build 3** (the hangar screen): see section 4.
- **Still needed from Jasser:**
  - the frame rate on the iPhone
  - a look at the toon shading and the sky
- Unity rewrote 7 settings files during the builds (3 in `Assets/Settings`, 4 in `ProjectSettings`). They're **not committed**; Jasser or Codex should review them.
- Decision record: `docs/decisions/2026-12-04-unity-graphics-review.md`.

## 2. Hangar design (frames + mounts, farm junk): VERIFIED BY TEST
- **Design:** `docs/design/HANGAR.md`. Gemini reviewed it, and most suggestions were adopted (`docs/decisions/2026-12-04-hangar-council.md`).
- **Frames:** Apple Crate, Feed Barrel, Milk Churn, Silo Capsule, Stovepipe Stack, Pig Iron Moonship. The frame decides the stage and gadget mounts; only the Moonship reaches the Moon.
- **Stages:** Soda Bottle, County-Fair Fireworks, Propane Tank, Pigpen Biogas, Tractor Turbo, Crop Duster Jet, Blue-Moon Boiler.
- **Gadgets:** Weathervane Fins, Kettle Kicker (BOOST), Jerrycan Rack, Hay Bale Armour, Funnel Nose, Horseshoe Magnet.
- **Launch Tower:** one upgrade bar with 8 levels.
- **Code:** `unity/Packages/com.whenpigsfly.core/Runtime/Hangar.cs` and `Economy.cs`, plus per-stage thrust, fuel and weight in `Flight.cs`. The original climb checks against the 2D game still match exactly.
- **Tests:** `dotnet run --project unity/CoreTests` gives "ALL 20 CASES MATCH" and "HANGAR AND ECONOMY CHECKS PASS".

## 3. Economy simulator and tuning: VERIFIED BY TEST
- `dotnet run -c Release --project unity/Sim` runs a bot that flies, gets paid, shops and refits.
- **Default pacing** (median of 6 runs):

  | Chapter | Flight |
  |---|---|
  | Cloud Deck | 6 |
  | Storm Top | 16 |
  | Stratosphere | 40 |
  | SPACE | 51 |
  | THE MOON | 57 (about 81 min of play) |

- **Skill matters:** a perfect drop now also carries the leftover fuel to the next stage. Players who time their drops well reach the Moon several flights sooner.
- Decision record: `docs/decisions/2026-12-04-hangar-economy.md`.

## 4. Hangar screen in Unity
- **What it does:**
  - The game goes hangar → tower → flight → results → hangar.
  - The rocket is built from the fitted parts, and stages fall away when spent or dropped.
  - One staging button: DROP STAGE, which becomes BOOST on the last stage. Letting go in the green window counts as a perfect drop.
  - The flight ends on the Moon at 50 km.
  - The full save goes to YouTube's cloud save. Old saves that only stored the best height are carried over.
  - Graphics setting: Low, High or Auto.
- **Status:** NOT VERIFIED (build 3 running).

## Decisions for Jasser
1. **Game length:** the Moon in about 57 flights (default), or about 44 (Gemini's view)? It's one setting, `Economy.PayScale`, where 1.3 gives about 44 flights.
2. **The new part names** (above).
3. **Committing Unity's rewritten settings files.**
4. **Codex is at its ChatGPT usage limit**, so the council ran with Gemini only.

## How the night went (council and relay)
- The PC relay worked: cloud session → session on JasserPC → `porch` / Unity → transcript read back.
- **Lessons**, now in `.claude/skills/coordinator/SKILL.md`:
  - ask relays for simple commands
  - don't interrupt a relay that is waiting on a permission prompt
  - relays won't push on a peer's word
  - verify council advice with a build
