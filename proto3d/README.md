# 3D test (prototype): the vertical climb

When Pigs Fly in 3D: launch from the farm, climb through the sky to space. A separate page to judge the look and feel; not part of the game build.

- **Physics:** the game's real climb model from `src/phys.js` (lift and drag in thinning air, rocket stages, jet stream, obstacles, coins, fuel cans, hull). Opt-in switches the game does not use: `inp.thr` (engine burns only while held) and, for Act 1, `S.a1free`.
- **Rendering:** three.js 0.149.0 (MIT, `vendor/THREE-LICENSE.txt`), built into the page (no outside calls). Two passes: a backdrop (sky shader that fades to space, stars, a stylised curved Earth with clouds and an atmosphere glow, the Moon, aurora) with its own depth range, then the near scene. Our own post-processing on Medium and up: bloom, colour grading, vignette, speed colour fringes, red flash on hits. Toon shading with rim light and black outlines.
- **The climb:** chapters Treetops, Kite Festival, Geese Crossing, Cloud Deck (punch through), Balloon Fiesta, Storm Top (dark clouds, lightning, thunder), Jet Stream (wind ribbons), Airliner Lane, Stratosphere, Aurora, Satellite Belt, SPACE. 3D models for all 17 obstacle kinds; coin arcs, fuel and hazards spawn ahead of Pip like in the game.
- **Timing tap:** near the end of each rocket stage a DROP STAGE button appears; tap it in the last ~20% of the stage (it turns green) for a PERFECT DROP speed kick, too early wastes fuel.
- **Performance:** scenery merged into few meshes, particles/streaks/coins instanced, clouds instanced. About 20–35 draw calls on Low/Medium.

Build: `python3 proto3d/build.py` writes `proto3d/index.html` (about 0.7 MB).

## Settings (gear button)
- **Controls:** *Hold to fly* (hold anywhere: engine on; slide left/right to steer; let go to coast) or *Auto rockets* (stages fire on their own; drag left/right to steer). Keyboard: Space/Up = engine, Left/Right = steer, Down/S = drop stage, B = boost, C = camera.
- **Rocket:** test loadouts from first flight to space (Cardboard Box, Feed Barrel, Milk Tanker, Silo Capsule, Moon Rocket). These use the game's current parts; the frames + mounts hangar comes next.
- **Camera:** Chase (beside Pip, tilts down to show the curved Earth as you climb), Rocket cam (below, looking up), Side.
- **Graphics:** Auto (starts High, steps down when the frame rate stays low), Low, Medium, High, Ultra. Toggles: glow and colour effects, speed effects, camera shake, frame rate.

Link options (combinable): `#box` `#barrel` `#tanker` `#silo` `#moon`, `#hold` `#auto`, `#chase` `#rocketcam` `#side`, `#q0`–`#q3`, `#fps`, `#nopost`.
