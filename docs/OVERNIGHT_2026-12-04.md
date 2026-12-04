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
- **Hooks from Gemini's review:**
  - a glowing ring in the sky at the next new chapter
  - parts clank on with a bounce in the hangar
  - the Moon keeps growing until the 50 km finale
  - a feet/metres toggle under MORE
- **Status:**
  - **Type-checked:** `dotnet build unity/TypeCheck` compiles every game script against stand-ins for Unity's API, with and without the WebGL code paths. That's not a real Unity compile.
  - **Not built yet:** builds 3 and 4 need Jasser's approval (see "Waiting for Jasser").
  - The fitting rules (fit, remove, frame-change trimming, strongest stage at the bottom) moved into the core and are VERIFIED BY TEST.

## Waiting for Jasser on JasserPC
Two relay sessions wait for a permission approval that nobody could give overnight. In the Claude app, open each one and approve:
1. **"Relay: Unity build 3 (hangar screen), read-only"**: runs the Unity WebGL build. It builds the commit it fetched (`ac9c5f6`), which is older than the branch tip, so building the latest commit instead is better. It's read-only.
2. **"Council relay: Gemini code-reviews the hangar screen"**: lets it write its brief file, then Gemini reviews the new code.

**"Relay: Unity rebuild 2"** finished its build but waits for an OK to commit `.meta` files. Codex can do that instead.

## Decisions for Jasser
1. ~~Game length~~ **Decided:** Gemini's shorter game, the Moon in about 44 flights (`Economy.PayScale = 1.3`).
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

## Update 14:40 UTC
- **Build 3 passed** on JasserPC (approved in the morning): the hangar screen compiles in Unity, 28.1 MiB. That build was of `ac9c5f6`.
- **Gemini's code review**, checked and acted on:
  - Added `GraphicRaycaster` to the HUD canvas. Without it the hangar buttons never receive taps. A real blocker.
  - Every buy, upgrade and fit now saves at once (before, only after the next flight).
  - Added `link.xml`, which keeps the `WhenPigsFly.Core` assembly whole under High IL2CPP stripping, because JsonUtility reads the save classes by reflection.
  - The first flight skips the hangar and goes straight to the tower.
  - **Not adopted:**
    - a scrolling list: the longest tab, 7 stage rows, fits the 288-unit list (284 used)
    - a `JSON.parse` guard: the bridge passes plain strings, falls back to an empty save, and C# catches bad saves
- **Next:** Codex builds the latest commit on JasserPC and serves it for the iPhone over Tailscale.
