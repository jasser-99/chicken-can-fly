# Unity graphics pass review (commit f652519)

**Date:** 2026-12-04. **Council:** Claude (coordinator), Gemini 4 Neon (`agy-neon`) through the PC relay. Codex was skipped because the ChatGPT plan hit its usage limit.

## Question

Gemini was asked three things about the toon, sky and glow shaders, `Looks.cs`, `GameBoot.cs` and `Sfx.cs`:
1. What fails to compile or breaks in a WebGL2 player?
2. What costs the most on phones?
3. What would most improve the look?

It was also asked to confirm or refute four suspicions from Claude:
- (a) The fallback material is missing.
- (b) Fallback materials are not set up for instancing.
- (c) The sky's per-pixel noise is the biggest cost.
- (d) The engine pitch jitters.

## What each said

**Claude**
- Suspected (a) through (d).
- Fixed (a) and (b) in 03f66b1, before Gemini answered.

**Gemini** confirmed (a) through (d) and added these findings:
- The toon and glow shaders use `UNITY_VERTEX_INPUT_INSTANCE_ID` in `Varyings`. It should be `UNITY_VERTEX_OUTPUT_INSTANCE_ID`, and the wrong macro likely breaks compilation.
- Graphics Settings strip instancing and fog variants. No material is saved in a scene, so runtime-made materials lose them in builds.
- The sky dome is drawn before opaques. It also works out the sky and then throws it away below the horizon. It should draw last at far depth.
- The outline pass runs, and calls `clip()`, even on materials with zero outline width.
- HDR, 6-pass bloom and FXAA are costly. `pow(0, y)` could produce NaN.
- iPhone may silence audio loops started before the first tap.
- A new list is allocated every frame.
- High IL2CPP stripping could strip the YouTube `SendMessage` callbacks.
- The WebGL heap maximum is 2048 MB; Playables allows 512 MB.
- The sky's colours are sRGB values in a Linear project.
- The ambient light is never refreshed with `DynamicGI.UpdateEnvironment()`.
- Fuel cans are never drawn.

Claude checked these against the code and project files and agrees with all of them. Claude also found one more: the sky's atmosphere edge used `pow()` on a negative number, which is NaN on some GPUs.

## Decision

**Fixed now** (blockers and cheap wins):
- Correct instancing macros in the toon and glow shaders.
- Keep all instancing variants, and keep Linear fog in the build.
- Sky:
  - drawn after opaques at far depth
  - ground and sky worked out in separate branches
  - NaN-safe powers
  - sRGB constants converted to Linear
  - dome moved after the camera, so it never lags a frame
- Outline pass switched off on materials with zero outline width, and `clip()` removed.
- NaN-safe rim light.
- Bloom capped at 3 iterations, at quarter resolution.
- Audio loops restarted on launch, smooth engine pitch, and no writes while silent.
- Obstacle list reused instead of reallocated every frame.
- `[Preserve]` on the YouTube callbacks.
- WebGL heap maximum set to 512 MB.
- Ambient probe refreshed after the ambient colours are set.
- Fuel cans drawn (red can, yellow cap).

**Deferred until the iPhone is profiled:**
- Bake the Earth to a texture at startup.
- Turn off HDR and bloom on phones in favour of radial glow quads.
- Smooth-normal meshes so outlines don't crack at hard edges.
- Clean the overrides out of the default volume profile.
- Outline only the hero objects.
- Add a toon specular dot, eyes and a waving scarf.

**What would change this:** if the iPhone holds 60 fps with HDR bloom after the fixes above, keep the bloom.

**Correction after the first build (2026-12-04, 04:31 UTC):** Gemini's finding 1 was wrong. `UNITY_VERTEX_OUTPUT_INSTANCE_ID` doesn't exist for the WebGL (gles3) target and caused 3 shader errors, while `UNITY_VERTEX_INPUT_INSTANCE_ID` in `Varyings` is the pattern URP's own shaders use. That change is reverted. Everything else built: no C# errors, 28.1 MiB raw (wasm 18.5 MiB).

**Status (before the correction):** NOT VERIFIED. The C# parses cleanly (Roslyn syntax check). The shaders and the full compile need a Unity build on JasserPC.
