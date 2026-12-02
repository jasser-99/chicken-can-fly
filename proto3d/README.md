# 3D test (prototype)

When Pigs Fly, Act 1 in 3D, to compare the feel with the 2D game. Not part of the game build.

- The flight is the game's real physics: `src/phys.js` is included unchanged (Act 1 flight model, skip, slide, coins). Two opt-in switches the game does not use: `S.a1free` (loops) and `inp.thr` (engine only while held).
- Rendering: three.js 0.149.0 (MIT, `vendor/THREE-LICENSE.txt`), built into the page so it makes no outside calls, like the game must on YouTube Playables.
- Performance: each 120 m scenery chunk is merged into one mesh plus one outline mesh (`Bld`/`bake`), and particles, speed streaks, birds and coins are instanced. About 20–50 draw calls on Low, 60–100 on Ultra.
- All models are simple shapes made in code (toon shading plus black outlines). Sound is synthesized. No obstacles, shop or saves (options are saved in the browser).

Build: `python3 proto3d/build.py` writes `proto3d/index.html` (about 0.7 MB).

## Settings (gear button)
- **Controls:** *Hold to fly* (hold anywhere or Space: engine on and pull up, keep holding to loop; let go: engine off, glide) or *Auto rockets + drag* (stages fire on their own, drag up/down anywhere or arrow keys to steer).
- **Gear:** Starter, Mid, Late. **Camera:** Chase, Behind, Side (C cycles).
- **Graphics:** Auto (starts at High, steps down when the frame rate stays under ~42 fps), Low, Medium, High, Ultra. Levels change resolution cap, smoothing, scenery density, outlines on scenery, particle count, streaks, fog distance, engine glow light and (Ultra) real shadows.
- Toggles: speed effects (zoom with speed, screen speed lines), camera shake, frame rate counter.

## Effects
Launch burst, engine flame with embers, smoke, glow and rumble, field of view that widens with speed, screen speed lines, boost shockwave, sonic boom (vapor cone, rings, flash), dropped stages that tumble and smoke, clouds on the flight path to punch through, flocks of birds, hot-air balloons, ground-skim dust, mud splash on belly bounces, mud spray and a mud trail on belly slides, camera roll when turning, and synthesized engine, wind and effect sounds.

Link options (combinable, e.g. `#late-behind-q1`): `#starter`, `#mid`, `#late`, `#chase`, `#behind`, `#side`, `#hold`, `#auto`, `#q0`–`#q3` (graphics level), `#fps`.
