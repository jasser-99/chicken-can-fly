# 3D test (prototype)

When Pigs Fly, Act 1 in 3D.

A 3D version of Act 1, to compare the feel with the 2D game. Not part of the game build.

- The flight is the game's real physics: `src/phys.js` is included unchanged (Act 1 flight model, skip, slide, coins).
- Rendering: three.js 0.149.0 (MIT, `vendor/THREE-LICENSE.txt`), built into the page so it makes no outside calls, like the game must on YouTube Playables.
- All models are simple shapes made in code (toon shading plus black outlines). No obstacles, shop or saves.

Build: `python3 proto3d/build.py` writes `proto3d/index.html` (about 0.65 MB).

Controls: aim with the arrows, then LAUNCH. Two control styles (top right):
- **Hold** (default, one touch, like hold-to-fly mobile games): hold anywhere (or Space / up arrow) to fire the engine and pull up; keep holding to loop. Let go: the engine stops and the nose eases to a gentle glide. The fuel bar shows what is left.
- **Buttons**: nose up / nose down (or arrow keys / W and S); the rocket stages burn on their own, as in the game.
BOOST (or B) when you have kicks. Loops are allowed in both styles (`S.a1free`). Top right picks the gear (Starter, Mid, Late) and the camera (3/4, Behind, Side; C cycles).
Link options: `#starter`, `#late`, `#behind`, `#side`, `#buttons`, combinable (e.g. `#late-behind`).
