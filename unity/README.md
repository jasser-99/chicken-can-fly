# When Pigs Fly, Unity version (in progress)

The game is moving to Unity (Jasser's call, 2026-12-02) for its 3D tools. It will be built as a WebGL game for YouTube Playables using Google's Unity wrapper. The HTML5 version in `src/` stays the working fallback until the Unity version is ready.

## Layout
- `Packages/com.whenpigsfly.core/`: the game rules in plain C# (no UnityEngine): climb physics, parts stats, seeded sky world. Port of `src/phys.js`.
- `CoreTests/`: replays reference flights recorded from the JavaScript game and checks the C# port matches. Needs the .NET 8 SDK:
  - `node unity/CoreTests/make_golden.js` (re-record after changing `src/phys.js`)
  - `dotnet run --project unity/CoreTests` (prints `ALL 20 CASES MATCH`)
- `WhenPigsFly/`: the Unity project (created once in Unity Hub, see below).

## One-time setup (Windows)
1. Install **Unity Hub** (https://unity.com/download), sign in, choose the free Personal license.
2. In Unity Hub: **Installs → Install Editor → Unity 6.3 LTS** (the newest long-term-support version; not 6.0 LTS or the non-LTS 6.x releases), tick **WebGL Build Support**.
3. Install **GitHub Desktop** (https://desktop.github.com), sign in, **File → Clone repository → jasser-99/chicken-can-fly**, then **Current branch → `claude/optimistic-davinci-etok4s`**.
4. In Unity Hub: **Projects → New project → Universal 3D**. Project name `WhenPigsFly`, location: the `unity` folder of the cloned repository. Create it and wait for Unity to open.
   Then in Unity: **Window → Package Manager → + → Install package from disk…** and pick `unity/Packages/com.whenpigsfly.core/package.json`. A **When Pigs Fly** menu appears at the top.
   Test it: **File → Save** the sample scene, then **When Pigs Fly → Build for YouTube (WebGL)**. The Console shows the build size.
5. Either push the new project with GitHub Desktop (**Commit to claude/optimistic-davinci-etok4s → Push origin**; this folder's `.gitignore` keeps Unity's generated folders out), or connect the PC to the Claude session (Claude desktop app → Settings → Claude Code → Remote Control → add the repository folder) so Claude can build it there.

## YouTube Playables notes
- Google's experimental Unity wrapper: https://developers.google.com/youtube/gaming/playables/samples/unity_wrapper (WebGL template `YTGameWrapperTemplate`, a .jslib bridge and C# helpers).
- Limits to watch from day one: initial download under 30 MiB (15 MiB recommended), total under 250 MiB, JavaScript heap at most 512 MB, saves under 3 MiB, no outside network calls.
