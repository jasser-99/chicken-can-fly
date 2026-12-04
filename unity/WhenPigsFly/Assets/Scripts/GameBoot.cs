// When Pigs Fly (Unity): the vertical climb from the farm to space.
// Everything is built from code at startup (no hand-made scene needed), using the shared rules in
// Packages/com.whenpigsfly.core (the same physics as the web game, checked by unity/CoreTests).
// Look: toon shader with outlines (Looks.cs), sky dome with curved Earth, stars, aurora and Moon (WhenPigsFlySky.shader),
// URP post-processing (bloom, colour grading, vignette, FXAA), glow effects, procedural sound (Sfx.cs).
// Controls: tap to launch; hold to burn the engine, slide left/right to steer, let go to coast;
// tap DROP STAGE when it turns green for a perfect stage drop. Keyboard: Space/Up = engine, Left/Right = steer, Down = drop.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.UI;
using WhenPigsFly.Core;

namespace WhenPigsFly
{
    public class GameBoot : MonoBehaviour
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (FindAnyObjectByType<GameBoot>() != null) return;
            new GameObject("Game").AddComponent<GameBoot>();
        }

        const double H = 1.0 / 120;            // physics step, as in the web game
        const float FT = 3.28084f, MPH = 2.23694f;
        static readonly (string n, double y, string line)[] Chapters =
        {
            ("Treetops", 25, "Pip clears the barn roof. The cows look up."), ("Kite Festival", 150, "Kites everywhere. Mind the strings!"),
            ("Geese Crossing", 350, "A V of geese honks at Pip."), ("Cloud Deck", 600, "Into the white..."), ("Balloon Fiesta", 1100, "Hot-air balloons drift in the sunshine."),
            ("Storm Top", 2500, "Thunder rumbles below. Keep climbing!"), ("Jet Stream", 4000, "Wind rushes sideways at jet speed."),
            ("Airliner Lane", 7000, "A kid waves from a window."), ("Stratosphere", 13000, "The sky turns dark blue. It gets very quiet."),
            ("Aurora", 20000, "Green curtains of light ripple overhead."), ("Satellite Belt", 26000, "Satellites drift by. Pip waves."), ("SPACE", 30000, "Pigs CAN fly!")
        };
        static readonly Vector3 SunDir = new Vector3(-.45f, .72f, -.53f).normalized, MoonDir = new Vector3(.32f, .4f, -.86f).normalized;
        const float DeckLo = 620, DeckHi = 800;

        // test loadout: the "Feed Barrel" from the 3D test (reaches past the cloud deck)
        static Gear TestGear() => new Gear
        {
            Stages = 2, Launcher = new Part(4, 2), Body = new Part(3, 2), Engine = new Part(3, 2), Fins = new Part(2, 2), Boost = new Part(1, 1)
        };

        Camera cam; Light sun; float sunBase;
        Transform farm, ship, flame, flameCore, skyDome, deckRoot, stormRoot, bolt;
        Material skyMat;
        Sfx sfx;
        Run run; World world;
        readonly List<FlightEvent> ev = new List<FlightEvent>();
        double acc; float nozzleX;
        bool holding, ended; float endT; int chapter; double best;
        Vector2 pressPos; bool pressed;
        Text hudBig, hudSmall, centre, banner, toast, fpsText, dropText; float bannerT, toastT, boltT, boltNext = 2, shake, fovKick, flashT;
        Image dropBtn, flash;
        readonly Dictionary<Obstacle, Transform> obsLive = new Dictionary<Obstacle, Transform>();
        readonly List<Transform> coinPool = new List<Transform>(), fuelPool = new List<Transform>();
        readonly List<Obstacle> gone = new List<Obstacle>();
        Vector3 camOff, lookOff; bool camInit;
        double nextArc, nextHaz;
        readonly System.Random rnd = new System.Random();
        InstancedPool smoke, sparks, debris;
        Mesh streakMesh; Material streakMat; readonly Vector3[] streaks = new Vector3[48]; readonly Matrix4x4[] streakM = new Matrix4x4[48];
        float fpsAcc; int fpsN;

        void Start()
        {
            Application.targetFrameRate = 60;
            SetupCameraLightAndPost();
            farm = new GameObject("Farm").transform; BuildFarm(farm); StaticBatchingUtility.Combine(farm.gameObject);
            BuildSky();
            BuildHud();
            sfx = Sfx.Create();
            smoke = new InstancedPool(Looks.Builtin("Sphere"), Looks.Toon(0xeef1f4, .55f, 0), 160);
            sparks = new InstancedPool(Looks.Builtin("Cube"), Looks.Glow(0xffb347, 1.4f), 120);
            debris = new InstancedPool(Looks.Builtin("Cube"), Looks.Toon(0x9aa6b2, 0, 0), 80);
            streakMesh = Looks.Builtin("Cube"); streakMat = Looks.Glow(0xdff4ff, .55f);
            NewRun();
            if (YouTube.Loaded) ReadSave(YouTube.SaveJson); else YouTube.OnLoaded += ReadSave;
        }

        void ReadSave(string json)
        {
            YouTube.OnLoaded -= ReadSave;
            if (!string.IsNullOrEmpty(json)) { try { best = JsonUtility.FromJson<SaveData>(json).best; } catch (Exception) { } }
            YouTube.GameReady();   // title shown and save read: the player can interact now
        }

        [Serializable] class SaveData { public double best; }

        // ------------------------------------------------------------------ setup
        void SetupCameraLightAndPost()
        {
            cam = Camera.main;
            if (cam == null) { var cg = new GameObject("Main Camera"); cg.tag = "MainCamera"; cam = cg.AddComponent<Camera>(); }
            cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = new Color(.56f, .83f, 1f);
            cam.nearClipPlane = .3f; cam.farClipPlane = 9000; cam.fieldOfView = 62;
            var camData = cam.GetUniversalAdditionalCameraData();
            camData.renderPostProcessing = true; camData.antialiasing = AntialiasingMode.FastApproximateAntialiasing;
            sun = FindAnyObjectByType<Light>();
            if (sun == null) { sun = new GameObject("Sun").AddComponent<Light>(); sun.type = LightType.Directional; }
            sun.transform.rotation = Quaternion.LookRotation(-SunDir); sun.intensity = sunBase = 1.15f; sun.color = new Color(1f, .96f, .88f); sun.shadows = LightShadows.None;
            RenderSettings.fog = true; RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(.62f, .72f, .9f); RenderSettings.ambientEquatorColor = new Color(.6f, .64f, .7f); RenderSettings.ambientGroundColor = new Color(.45f, .5f, .4f);
            DynamicGI.UpdateEnvironment();   // ambient set in code: rebuild the ambient probe the toon shader reads
            // post-processing: soft bloom on bright things, richer colour, gentle vignette
            foreach (var old in FindObjectsByType<Volume>(FindObjectsSortMode.None)) old.enabled = false;
            var vol = new GameObject("PostFX").AddComponent<Volume>(); vol.isGlobal = true; vol.priority = 10;
            var prof = ScriptableObject.CreateInstance<VolumeProfile>();
            var bloom = prof.Add<Bloom>(true); bloom.intensity.Override(.55f); bloom.threshold.Override(.92f); bloom.scatter.Override(.6f);
            bloom.maxIterations.Override(3); bloom.downscale.Override(BloomDownscaleMode.Quarter);   // cheaper bloom on phones
            var grade = prof.Add<ColorAdjustments>(true); grade.saturation.Override(14f); grade.contrast.Override(8f);
            var vig = prof.Add<Vignette>(true); vig.intensity.Override(.22f); vig.smoothness.Override(.45f);
            vol.profile = prof;
        }

        void BuildFarm(Transform root)
        {
            Looks.Shape(root, "Plane", Looks.Toon(0x5cb847, 0, 0), Vector3.zero, new Vector3(1200, 1, 1200));     // 12 km of grass
            var rng = new System.Random(7);
            int[] crops = { 0xe3bd4a, 0x4aa842, 0x8fd25e, 0x6fbf4f, 0xefcd63, 0x67c44f };
            for (int i = -9; i <= 9; i++) for (int j = -12; j <= 3; j++)                                          // patchwork fields
                Looks.Shape(root, "Cube", Looks.Toon(crops[rng.Next(crops.Length)], 0, 0), new Vector3(i * 64 + 32, .03f, j * 64 + 32), new Vector3(61, .06f, 61));
            // the farm: barn with roof and doors, silo, cows, hay, the launch tower
            var barn = new GameObject("Barn").transform; barn.SetParent(root, false); barn.localPosition = new Vector3(-34, 0, -26);
            Looks.Shape(barn, "Cube", 0xc0392b, new Vector3(0, 3, 0), new Vector3(9, 6, 7));
            Looks.Shape(barn, "Cube", 0x7f2a22, new Vector3(0, 6.4f, 0), new Vector3(6.6f, 6.6f, 7.3f), new Vector3(0, 0, 45));
            Looks.Shape(barn, "Cube", 0xffffff, new Vector3(0, 2.2f, 3.52f), new Vector3(3.6f, 4.2f, .1f));
            Looks.Shape(barn, "Cube", 0x7f2a22, new Vector3(0, 2.2f, 3.56f), new Vector3(3, 3.6f, .1f));
            Looks.Shape(barn, "Cylinder", 0xb8c2cc, new Vector3(-8, 5.5f, 0), new Vector3(4, 5.5f, 4));
            Looks.Shape(barn, "Sphere", 0x8e99a5, new Vector3(-8, 11, 0), new Vector3(4, 3, 4));
            for (int c = 0; c < 4; c++)
            {
                var cow = new GameObject("Cow").transform; cow.SetParent(root, false); cow.localPosition = new Vector3(-20 + c * 5, 0, -6 - c * 1.5f); cow.localEulerAngles = new Vector3(0, c * 70, 0);
                Looks.Shape(cow, "Cube", 0xffffff, new Vector3(0, 1.1f, 0), new Vector3(2, 1, .9f));
                Looks.Shape(cow, "Cube", 0x343a40, new Vector3(.3f, 1.25f, .46f), new Vector3(.7f, .5f, .02f));
                Looks.Shape(cow, "Cube", 0xffffff, new Vector3(1.15f, 1.4f, 0), new Vector3(.6f, .55f, .55f));
                Looks.Shape(cow, "Cube", 0xf6a8b8, new Vector3(1.48f, 1.28f, 0), new Vector3(.12f, .3f, .45f));
                for (int lx = -1; lx <= 1; lx += 2) for (int lz = -1; lz <= 1; lz += 2) Looks.Shape(cow, "Cube", 0xffffff, new Vector3(lx * .7f, .35f, lz * .3f), new Vector3(.22f, .7f, .22f));
            }
            for (int k = 0; k < 220; k++)
            {
                double a = rng.NextDouble() * Math.PI * 2, r = 30 + Math.Pow(rng.NextDouble(), .7) * 900;
                float x = (float)(Math.Cos(a) * r), z = (float)(Math.Sin(a) * r * .6 - 60), s = .8f + (float)rng.NextDouble() * .8f, pick = (float)rng.NextDouble();
                if (Mathf.Abs(x) < 10 && Mathf.Abs(z) < 10) continue;
                if (pick < .55f)
                {
                    Looks.Shape(root, "Cylinder", 0x8a5a32, new Vector3(x, 1.2f * s, z), new Vector3(.45f * s, 1.2f * s, .45f * s));
                    Looks.Shape(root, "Sphere", pick < .3f ? 0x4fa93c : 0x5cb847, new Vector3(x, 3.4f * s, z), new Vector3(3.6f * s, 3.2f * s, 3.6f * s));
                }
                else if (pick < .78f)
                {
                    Looks.Shape(root, "Cylinder", 0x7a4d2a, new Vector3(x, .6f * s, z), new Vector3(.35f * s, .6f * s, .35f * s));
                    Looks.Shape(root, "Cone", 0x2f8a4a, new Vector3(x, 3 * s, z), new Vector3(2.4f * s, 4.4f * s, 2.4f * s));
                }
                else if (pick < .9f) Looks.Shape(root, "Cylinder", 0xe9c75a, new Vector3(x, .8f, z), new Vector3(1.6f, .8f, 1.6f), new Vector3(90, 0, 0));
                else
                {
                    Looks.Shape(root, "Cube", 0xc0392b, new Vector3(x, 3, z), new Vector3(9, 6, 7));
                    Looks.Shape(root, "Cube", 0x7f2a22, new Vector3(x, 6.4f, z), new Vector3(6.6f, 6.6f, 7.3f), new Vector3(0, 0, 45));
                }
            }
            for (int dx = -1; dx <= 1; dx += 2) for (int dz = -1; dz <= 1; dz += 2)
                Looks.Shape(root, "Cube", 0x8a5a32, new Vector3(dx * 1.3f, 3, dz * 1.3f), new Vector3(.35f, 6, .35f));
            for (int y = 1; y <= 5; y += 2) { Looks.Shape(root, "Cube", 0xa0693a, new Vector3(0, y + .5f, 1.3f), new Vector3(2.9f, .22f, .22f)); Looks.Shape(root, "Cube", 0xa0693a, new Vector3(0, y + .5f, -1.3f), new Vector3(2.9f, .22f, .22f)); }
            Looks.Shape(root, "Cube", 0xb07a45, new Vector3(0, 6.1f, 0), new Vector3(3.2f, .3f, 3.2f));
        }

        void BuildSky()
        {
            skyMat = Looks.Sky();
            if (skyMat != null)
            {
                skyDome = Looks.Shape(null, "Sphere", skyMat, Vector3.zero, Vector3.one * 16000);
                skyMat.SetVector("_SunDir", SunDir); skyMat.SetVector("_MoonDir", MoonDir);
            }
            // cloud deck: a carpet of soft puffs you punch through
            deckRoot = new GameObject("Cloud deck").transform;
            var cloudMat = Looks.Toon(0xf4f7fb, .55f, .0025f, 0x9aa6b8);
            var rng = new System.Random(11);
            for (int i = 0; i < 170; i++)
            {
                float x = (float)(rng.NextDouble() - .5) * 1400, z = (float)(-rng.NextDouble() * 900 + 200), y = DeckLo + (float)rng.NextDouble() * (DeckHi - DeckLo), s = 14 + (float)rng.NextDouble() * 22;
                Looks.Shape(deckRoot, "Sphere", cloudMat, new Vector3(x, y, z), new Vector3(s * 1.7f, s * .7f, s * 1.3f));
            }
            StaticBatchingUtility.Combine(deckRoot.gameObject);
            // storm top: dark heavy clouds with lightning
            stormRoot = new GameObject("Storm").transform;
            var stormMat = Looks.Toon(0x5c6474, .25f, .0025f, 0x2b303b);
            for (int i = 0; i < 90; i++)
            {
                float x = (float)(rng.NextDouble() - .5) * 1400, z = (float)(-rng.NextDouble() * 900 + 150), y = 2050 + (float)rng.NextDouble() * 500, s = 18 + (float)rng.NextDouble() * 28;
                Looks.Shape(stormRoot, "Sphere", stormMat, new Vector3(x, y, z), new Vector3(s * 1.7f, s * .8f, s * 1.3f));
            }
            StaticBatchingUtility.Combine(stormRoot.gameObject);
            bolt = new GameObject("Lightning").transform; bolt.gameObject.SetActive(false);
            for (int i = 0; i < 12; i++) Looks.Shape(bolt, "Cube", Looks.Glow(0xeaf2ff, 2.5f), Vector3.zero, Vector3.one);
        }

        /// <summary>Pip the pig on the rocket. Local +x is the nose; the whole thing rotates with the flight heading.</summary>
        Transform BuildShip(Gear g)
        {
            var root = new GameObject("Pip").transform;
            Looks.Shape(root, "Cube", 0xb9c2cc, Vector3.zero, new Vector3(1.6f, .75f, .75f));                                    // body
            Looks.Shape(root, "Cone", 0xe03131, new Vector3(1.05f, 0, 0), new Vector3(.75f, .6f, .75f), new Vector3(0, 0, -90));   // nose
            Looks.Shape(root, "Cube", Looks.Toon(0xe03131, 0, 0), new Vector3(0, 0, .385f), new Vector3(1.6f, .12f, .02f));      // stripes
            Looks.Shape(root, "Cube", Looks.Toon(0xffd43b, 0, 0), new Vector3(0, -.1f, .386f), new Vector3(1.6f, .04f, .02f));
            Looks.Shape(root, "Cube", 0x9aa6b2, new Vector3(-.1f, -.2f, 0), new Vector3(.9f, .06f, 3f));                          // wings
            Looks.Shape(root, "Cube", 0x9aa6b2, new Vector3(-.75f, .35f, 0), new Vector3(.5f, .5f, .06f), new Vector3(0, 0, -30));
            int ns = Math.Max(1, g.Stages);
            for (int k = 0; k < ns; k++)
            {
                Looks.Shape(root, "Cylinder", k % 2 == 1 ? 0xffd43b : 0xe03131, new Vector3(-1.25f - k * .95f, -.05f, 0), new Vector3(.42f, .45f, .42f), new Vector3(0, 0, 90));
                Looks.Shape(root, "Cylinder", Looks.Toon(0x1f2430, 0, 0), new Vector3(-1.05f - k * .95f, -.05f, 0), new Vector3(.44f, .04f, .44f), new Vector3(0, 0, 90));
            }
            nozzleX = -1.25f - (ns - 1) * .95f - .55f;
            Looks.Shape(root, "Cone", 0x495057, new Vector3(nozzleX, -.05f, 0), new Vector3(.45f, .3f, .45f), new Vector3(0, 0, 90));
            flame = Looks.Shape(root, "Cone", Looks.Glow(0xff8a2a, 1.3f), new Vector3(nozzleX - .75f, -.05f, 0), new Vector3(.5f, 1.5f, .5f), new Vector3(0, 0, 90));
            flameCore = Looks.Shape(root, "Cone", Looks.Glow(0xfff3b0, 1.6f), new Vector3(nozzleX - .45f, -.05f, 0), new Vector3(.28f, .9f, .28f), new Vector3(0, 0, 90));
            // Pip: pink body and head, snout with nostrils, floppy ears, curly-tail hint, goggles, red scarf
            var pip = new GameObject("Pig").transform; pip.SetParent(root, false); pip.localPosition = new Vector3(.15f, .55f, 0);
            Looks.Shape(pip, "Sphere", 0xf2899f, new Vector3(0, .15f, 0), new Vector3(.84f, .72f, .68f));
            Looks.Shape(pip, "Sphere", 0xf2899f, new Vector3(.32f, .56f, 0), new Vector3(.54f, .52f, .52f));
            Looks.Shape(pip, "Cylinder", 0xff7f9c, new Vector3(.6f, .5f, 0), new Vector3(.24f, .07f, .2f), new Vector3(0, 0, 90));
            Looks.Shape(pip, "Sphere", Looks.Toon(0x8c3b52, 0, 0), new Vector3(.675f, .5f, .05f), new Vector3(.05f, .09f, .06f));
            Looks.Shape(pip, "Sphere", Looks.Toon(0x8c3b52, 0, 0), new Vector3(.675f, .5f, -.05f), new Vector3(.05f, .09f, .06f));
            Looks.Shape(pip, "Cone", 0xd9607c, new Vector3(.22f, .84f, .15f), new Vector3(.16f, .24f, .08f), new Vector3(30, 0, 25));
            Looks.Shape(pip, "Cone", 0xd9607c, new Vector3(.22f, .84f, -.15f), new Vector3(.16f, .24f, .08f), new Vector3(-30, 0, 25));
            Looks.Shape(pip, "Cube", 0x343a40, new Vector3(.36f, .64f, 0), new Vector3(.3f, .06f, .56f));
            Looks.Shape(pip, "Sphere", Looks.Toon(0x9ad1ff, .3f, 0), new Vector3(.47f, .64f, .17f), new Vector3(.13f, .13f, .06f));
            Looks.Shape(pip, "Sphere", Looks.Toon(0x9ad1ff, .3f, 0), new Vector3(.47f, .64f, -.17f), new Vector3(.13f, .13f, .06f));
            Looks.Shape(pip, "Cylinder", 0xe03131, new Vector3(.22f, .36f, 0), new Vector3(.42f, .05f, .42f));
            for (int k = 0; k < 4; k++) Looks.Shape(pip, "Cube", Looks.Toon(k % 2 == 1 ? 0xffffff : 0xe03131, 0, 0), new Vector3(-.13f - k * .2f, .36f, 0), new Vector3(.2f, .08f, .12f));
            root.localScale = Vector3.one * 1.25f;
            return root;
        }

        Transform ObstacleModel(Obstacle o)
        {
            var root = new GameObject(o.Kind).transform; var hb = WorldGen.Hitbox(o.Kind); float r = (float)o.R;
            switch (o.Kind)
            {
                case "bird":
                    Looks.Shape(root, "Sphere", 0x6b4a2b, Vector3.zero, new Vector3(1.1f, .6f, .6f)); Looks.Shape(root, "Sphere", 0x6b4a2b, new Vector3(.5f, .15f, 0), new Vector3(.44f, .4f, .4f));
                    Looks.Shape(root, "Cone", 0xff922b, new Vector3(.75f, .13f, 0), new Vector3(.16f, .36f, .16f), new Vector3(0, 0, -90)); Looks.Shape(root, "Cube", 0x5a3d22, Vector3.zero, new Vector3(.6f, .05f, 2f)); break;
                case "balloon": Looks.Shape(root, "Sphere", 0xff4d6d, Vector3.zero, new Vector3(.8f, 1f, .8f)); Looks.Shape(root, "Cube", Looks.Toon(0xdee2e6, 0, 0), new Vector3(0, -.95f, 0), new Vector3(.02f, .8f, .02f)); break;
                case "hotair":
                    Looks.Shape(root, "Sphere", 0xffd43b, new Vector3(0, .35f, 0), new Vector3(1.3f, 1.5f, 1.3f)); Looks.Shape(root, "Sphere", Looks.Toon(0xe03131, 0, 0), new Vector3(0, .35f, 0), new Vector3(1.32f, .4f, 1.32f));
                    Looks.Shape(root, "Cube", 0x8a5a32, new Vector3(0, -.7f, 0), new Vector3(.3f, .2f, .3f)); break;
                case "kite": Looks.Shape(root, "Cube", 0xe03131, Vector3.zero, new Vector3(.9f, .9f, .05f), new Vector3(0, 0, 45)); Looks.Shape(root, "Cube", Looks.Toon(0xffd43b, 0, 0), new Vector3(0, 0, .03f), new Vector3(.45f, .45f, .05f), new Vector3(0, 0, 45)); break;
                case "plane": case "duster":
                    Looks.Shape(root, "Cylinder", 0xf8f9fa, Vector3.zero, new Vector3(.35f, 1f, .35f), new Vector3(0, 0, 90)); Looks.Shape(root, "Cube", 0x3b5bdb, Vector3.zero, new Vector3(.45f, .05f, 2.4f));
                    Looks.Shape(root, "Cube", 0x3b5bdb, new Vector3(-.85f, .3f, 0), new Vector3(.35f, .45f, .05f)); break;
                case "jet":
                    Looks.Shape(root, "Cylinder", 0x868e96, Vector3.zero, new Vector3(.25f, 1f, .25f), new Vector3(0, 0, 90)); Looks.Shape(root, "Cone", 0x868e96, new Vector3(1.25f, 0, 0), new Vector3(.25f, .5f, .25f), new Vector3(0, 0, -90));
                    Looks.Shape(root, "Cube", 0x868e96, Vector3.zero, new Vector3(1f, .05f, 1.8f)); break;
                case "heli": Looks.Shape(root, "Sphere", 0xe03131, Vector3.zero, new Vector3(1.2f, .9f, .8f)); Looks.Shape(root, "Cube", 0x343a40, new Vector3(0, .6f, 0), new Vector3(2.6f, .03f, .14f)); break;
                case "blimp": Looks.Shape(root, "Sphere", 0xced4da, Vector3.zero, new Vector3(2f, .72f, .72f)); Looks.Shape(root, "Cube", 0xe03131, new Vector3(-.85f, .2f, 0), new Vector3(.25f, .25f, .03f)); break;
                case "wballoon": Looks.Shape(root, "Sphere", 0xf8f9fa, Vector3.zero, new Vector3(1.4f, 1.6f, 1.4f)); Looks.Shape(root, "Cube", 0xff922b, new Vector3(0, -1.2f, 0), new Vector3(.2f, .16f, .16f)); break;
                case "ufo": Looks.Shape(root, "Sphere", 0xadb5bd, Vector3.zero, new Vector3(2f, .44f, 2f)); Looks.Shape(root, "Sphere", Looks.Toon(0x8ce99a, .4f), new Vector3(0, .2f, 0), new Vector3(.84f, .64f, .84f)); break;
                case "meteor": Looks.Shape(root, "Sphere", 0x6b5a4a, Vector3.zero, new Vector3(1.6f, 1.4f, 1.5f)); break;
                case "sat": Looks.Shape(root, "Cube", 0xffd43b, Vector3.zero, Vector3.one * .5f); Looks.Shape(root, "Cube", 0x1c4f9c, Vector3.zero, new Vector3(.6f, .04f, 3f)); break;
                case "rocket": Looks.Shape(root, "Cylinder", 0xf8f9fa, Vector3.zero, new Vector3(.3f, .8f, .3f)); Looks.Shape(root, "Cone", 0xe03131, new Vector3(0, 1.05f, 0), new Vector3(.3f, .5f, .3f)); break;
                case "panel": Looks.Shape(root, "Cube", 0x1c4f9c, Vector3.zero, new Vector3(1.4f, .05f, .9f)); break;
                case "dust": Looks.Shape(root, "Sphere", Looks.Toon(0xc9a87a, .3f, 0), Vector3.zero, new Vector3(2f, 1.4f, 1.4f)); break;
                default: Looks.Shape(root, "Sphere", 0xadb5bd, Vector3.zero, Vector3.one); break;
            }
            root.localScale = new Vector3(r * (float)hb.x, r * (float)hb.y, r * (float)Math.Max(hb.x, hb.y));
            return root;
        }

        // ------------------------------------------------------------------ HUD
        void BuildHud()
        {
            var cg = new GameObject("HUD"); var canvas = cg.AddComponent<Canvas>(); canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = cg.AddComponent<CanvasScaler>(); scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize; scaler.referenceResolution = new Vector2(405, 720); scaler.matchWidthOrHeight = .5f;
            var font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            RectTransform Place(GameObject go, Vector2 anchor, Vector2 pos, Vector2 size)
            {
                go.transform.SetParent(cg.transform, false); var rt = go.GetComponent<RectTransform>() ?? go.AddComponent<RectTransform>();
                rt.anchorMin = rt.anchorMax = anchor; rt.anchoredPosition = pos; rt.sizeDelta = size; return rt;
            }
            Text T(string name, TextAnchor align, Vector2 anchor, Vector2 pos, int size, Transform parent = null)
            {
                var go = new GameObject(name, typeof(RectTransform));
                var t = go.AddComponent<Text>(); t.font = font; t.fontSize = size; t.fontStyle = FontStyle.Bold; t.color = Color.white; t.alignment = align;
                t.horizontalOverflow = HorizontalWrapMode.Overflow; t.verticalOverflow = VerticalWrapMode.Overflow; t.raycastTarget = false;
                var ol = go.AddComponent<Outline>(); ol.effectColor = new Color(.12f, .14f, .19f, 1); ol.effectDistance = new Vector2(2, -2);
                if (parent != null) { go.transform.SetParent(parent, false); var r2 = t.rectTransform; r2.anchorMin = Vector2.zero; r2.anchorMax = Vector2.one; r2.offsetMin = r2.offsetMax = Vector2.zero; }
                else Place(go, anchor, pos, new Vector2(390, 60));
                return t;
            }
            hudBig = T("Altitude", TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(205, -36), 32);
            hudSmall = T("Info", TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(205, -86), 15);
            fpsText = T("FPS", TextAnchor.UpperRight, new Vector2(1, 1), new Vector2(-205, -16), 12);
            centre = T("Centre", TextAnchor.MiddleCenter, new Vector2(.5f, .26f), Vector2.zero, 22);
            banner = T("Banner", TextAnchor.MiddleCenter, new Vector2(.5f, .7f), Vector2.zero, 30);
            toast = T("Toast", TextAnchor.MiddleCenter, new Vector2(.5f, .6f), Vector2.zero, 26);
            // DROP STAGE button (shown near the end of each stage)
            var bgo = new GameObject("Drop", typeof(RectTransform)); dropBtn = bgo.AddComponent<Image>(); dropBtn.raycastTarget = false;
            Place(bgo, new Vector2(.5f, 0), new Vector2(0, 120), new Vector2(220, 60));
            var bol = bgo.AddComponent<Outline>(); bol.effectColor = new Color(.12f, .14f, .19f, 1); bol.effectDistance = new Vector2(3, -3);
            dropText = T("DropText", TextAnchor.MiddleCenter, Vector2.zero, Vector2.zero, 22, bgo.transform); dropText.text = "DROP STAGE";
            bgo.SetActive(false);
            var fgo = new GameObject("Flash", typeof(RectTransform)); flash = fgo.AddComponent<Image>(); flash.raycastTarget = false; flash.color = new Color(1, 1, 1, 0);
            var frt = Place(fgo, Vector2.zero, Vector2.zero, Vector2.zero); frt.anchorMin = Vector2.zero; frt.anchorMax = Vector2.one; frt.offsetMin = frt.offsetMax = Vector2.zero;
        }

        void Toast(string t) { toast.text = t; toastT = 1.3f; }

        // ------------------------------------------------------------------ flight
        void NewRun()
        {
            if (ship != null) Destroy(ship.gameObject);
            var g = TestGear();
            run = new Run(Stats.Of(g)); world = WorldGen.Make(379); world.K = 1;
            ship = BuildShip(g); ship.gameObject.SetActive(true); ended = false; chapter = 0; acc = 0; nextArc = .8; nextHaz = 4; camInit = false;
            foreach (var t in obsLive.Values) Destroy(t.gameObject); obsLive.Clear();
            smoke?.Clear(); sparks?.Clear(); debris?.Clear(); for (int i = 0; i < streaks.Length; i++) streaks[i] = new Vector3(0, -1e9f, 0);
            centre.text = "TAP AND HOLD TO FLY\nslide to steer · let go to coast"; banner.text = "";
        }

        void Launch()
        {
            run.Launch(88 * Math.PI / 180); centre.text = "";
            sfx.Wake(); sfx.Play("launch"); shake = .6f; fovKick = 10;
            for (int i = 0; i < 34; i++) smoke.Spawn(new Vector3(UnityEngine.Random.Range(-3f, 3f), 6, UnityEngine.Random.Range(-3f, 3f)), new Vector3(UnityEngine.Random.Range(-9f, 9f), UnityEngine.Random.Range(-3f, 2f), UnityEngine.Random.Range(-9f, 9f)), UnityEngine.Random.Range(1f, 2f), .8f, UnityEngine.Random.Range(2f, 3.4f), 0, 1.6f);
            for (int i = 0; i < 20; i++) sparks.Spawn(new Vector3(0, 6, 0), new Vector3(UnityEngine.Random.Range(-8f, 8f), UnityEngine.Random.Range(10f, 30f), UnityEngine.Random.Range(-8f, 8f)), UnityEngine.Random.Range(.3f, .7f), .2f, .05f, 10, 1);
        }

        void DropStage()
        {
            if (run.St != Phase.Fly || run.End != null || run.Stage >= run.Stages.Length - 1) return;
            double left = run.Stages[run.Stage] / run.K.Fuel;
            run.Stages[run.Stage] = 0;
            if (left <= .2)
            {
                run.VX *= 1.08; run.VY *= 1.08; sfx.Play("perfect"); Toast("PERFECT DROP!"); shake = Mathf.Max(shake, .35f); fovKick = 10;
                for (int i = 0; i < 20; i++) sparks.Spawn(ship.position, UnityEngine.Random.insideUnitSphere * 12, UnityEngine.Random.Range(.3f, .6f), .25f, .05f, 0, 2);
            }
            else { Toast("Too early!"); sfx.Play("stage"); }
        }

        void Update()
        {
            if (YouTube.Paused) return;
            ReadInput(out bool down, out bool tapped, out float steer, out bool dropTap);
            holding = down && !dropTap;
            if (dropTap) DropStage();
            else if (run.St == Phase.Aim && tapped) Launch();
            else if (ended && tapped && Time.time - endT > 1f) NewRun();

            if (run.St == Phase.Fly && run.End == null)
            {
                acc += Math.Min(.1, Time.deltaTime);
                double target = Math.PI / 2 - steer * .95;
                while (acc >= H && run.End == null)
                {
                    acc -= H;
                    if (run.T >= nextArc || run.T >= nextHaz) PathSpawns();
                    double pitch = Math.Max(-1, Math.Min(1, Rules.Wrap(target - run.Th) * 3));
                    ev.Clear();
                    Flight.Step(run, new FlightInput { Pitch = pitch, Thrust = holding }, H, world, ev);
                    WorldGen.Step(world, H);
                    // hold-to-fly: once the climb tops out with the engine off, the flight ends (as in the 3D test)
                    if (run.End == null && !holding && run.VY < 0 && run.T > 1.5 && run.Y < run.MaxAlt - Math.Max(10, run.MaxAlt * .06)) run.End = "fall";
                    foreach (var e in ev) OnEvent(e);
                }
                if (run.End != null) Finish();
            }
            UpdateView();
        }

        void OnEvent(FlightEvent e)
        {
            switch (e.Kind)
            {
                case EvKind.Coin:
                    sfx.Play("coin", .6f); var c = (Coin)e.Ref;
                    for (int i = 0; i < 5; i++) sparks.Spawn(new Vector3((float)c.X, (float)c.Y, 0), UnityEngine.Random.insideUnitSphere * 7, UnityEngine.Random.Range(.3f, .5f), .3f, .05f, 6, 1);
                    break;
                case EvKind.Fuel: sfx.Play("pop"); Toast("+FUEL"); break;
                case EvKind.Stage: sfx.Play("stage"); break;
                case EvKind.Hit:
                    sfx.Play("hit"); shake = .7f; flashT = .35f; Toast(run.Hp > 1 ? "OUCH!" : "One more hit!");
                    for (int i = 0; i < 16; i++) debris.Spawn(ship.position, UnityEngine.Random.insideUnitSphere * 11 + Vector3.up * 4, UnityEngine.Random.Range(.8f, 1.6f), UnityEngine.Random.Range(.15f, .3f), .05f, 9.8f, .3f);
                    break;
                case EvKind.Balloon: sfx.Play("pop"); Toast("POP! +lift"); break;
                case EvKind.Bounce: sfx.Play("whoosh"); Toast("BOING!"); break;
                case EvKind.Dust: Toast("Dust cloud: slow!"); break;
                case EvKind.Space: sfx.Play("chapter"); fovKick = 14; break;
            }
        }

        void ReadInput(out bool down, out bool tapped, out float steer, out bool dropTap)
        {
            down = false; tapped = false; steer = 0; dropTap = false;
            var p = Pointer.current;
            if (p != null)
            {
                bool now = p.press.isPressed; Vector2 pos = p.position.ReadValue();
                if (now && !pressed)
                {
                    pressPos = pos; tapped = true;
                    if (dropBtn.gameObject.activeSelf && RectTransformUtility.RectangleContainsScreenPoint(dropBtn.rectTransform, pos, null)) dropTap = true;
                }
                pressed = now; down = now;
                if (now) steer = Mathf.Clamp((pos.x - pressPos.x) / (Screen.width * .27f), -1, 1);
            }
            var kb = Keyboard.current;
            if (kb != null)
            {
                if (kb.spaceKey.wasPressedThisFrame || kb.upArrowKey.wasPressedThisFrame) tapped = true;
                if (kb.spaceKey.isPressed || kb.upArrowKey.isPressed) down = true;
                if (kb.downArrowKey.wasPressedThisFrame) dropTap = true;
                if (kb.leftArrowKey.isPressed) steer = -.85f; else if (kb.rightArrowKey.isPressed) steer = .85f;
            }
        }

        void PathSpawns()
        {
            double sp = Math.Sqrt(run.VX * run.VX + run.VY * run.VY); if (sp < 8 || run.Apex) return;
            double ux = run.VX / sp, uy = run.VY / sp, px = -uy, py = ux;
            if (run.T >= nextArc)
            {
                nextArc = run.T + 2.5; double ahead = sp * 1.3 + 20, side = (rnd.NextDouble() < .5 ? -1 : 1) * (2 + rnd.NextDouble() * 14), gap = 4 + sp * .01;
                int v = Math.Max(3, (int)Math.Round(run.Y * .0025)); double sx = run.X + ux * ahead + px * side, sy = run.Y + uy * ahead + py * side;
                for (int i = 0; i < 5; i++) world.Coins.Add(new Coin { X = sx + ux * i * gap + px * Math.Sin(i / 4.0 * Math.PI) * 4, Y = sy + uy * i * gap + py * Math.Sin(i / 4.0 * Math.PI) * 4, V = v });
            }
            if (run.T >= nextHaz && run.Y > 60)
            {
                nextHaz = run.T + 7 + rnd.NextDouble() * 3;
                string k; int dmg; double r;
                if (run.Y < 900) { k = rnd.NextDouble() < .5 ? "bird" : "kite"; dmg = 1; r = 4; }
                else if (run.Y < 6000) { k = rnd.NextDouble() < .5 ? "plane" : "heli"; dmg = 2; r = 9; }
                else if (run.Y < 13000) { k = "jet"; dmg = 3; r = 10; }
                else if (run.Y < 26000) { k = "wballoon"; dmg = 1; r = 6; }
                else { k = "meteor"; dmg = 3; r = 7; }
                double ahead = sp * 2.3 + 40, side = (rnd.NextDouble() - .5) * 30;
                world.Obs.Add(WorldGen.NewObs(k, run.X + ux * ahead + px * side, run.Y + uy * ahead + py * side, dmg, r, rnd.NextDouble() * 7, (rnd.NextDouble() < .5 ? -1 : 1) * 6, rnd.Next(5), true));
            }
        }

        void Finish()
        {
            ended = true; endT = Time.time; dropBtn.gameObject.SetActive(false);
            if (run.End == "boom")
            {
                sfx.Play("boom"); shake = 1; flashT = .5f; ship.gameObject.SetActive(false);
                for (int i = 0; i < 40; i++) debris.Spawn(ship.position, UnityEngine.Random.insideUnitSphere * 15 + Vector3.up * 6, UnityEngine.Random.Range(1.5f, 3f), UnityEngine.Random.Range(.2f, .45f), .1f, 9.8f, .2f);
                for (int i = 0; i < 30; i++) smoke.Spawn(ship.position, UnityEngine.Random.insideUnitSphere * 10, UnityEngine.Random.Range(1f, 2f), 1, UnityEngine.Random.Range(3f, 6f), 0, 1.5f);
            }
            if (run.MaxAlt > best) { best = run.MaxAlt; YouTube.Save(JsonUtility.ToJson(new SaveData { best = best })); YouTube.SendScore(best * FT); }
            string reached = ""; foreach (var ch in Chapters) if (run.MaxAlt >= ch.y) reached = ch.n;
            centre.text = (run.End == "boom" ? "KABOOM!" : run.Space ? "SPACE!" : "Nice climb!") + $"\n{run.MaxAlt * FT:N0} ft" + (reached != "" ? $" · {reached}" : "") + $"\nbest {best * FT:N0} ft\ntap to fly again";
        }

        // ------------------------------------------------------------------ view
        void UpdateView()
        {
            float dt = Time.deltaTime;
            bool aim = run.St == Phase.Aim, fly = run.St == Phase.Fly && run.End == null;
            double sp = Math.Sqrt(run.VX * run.VX + run.VY * run.VY), y = Math.Max(0, run.Y);
            float k = (float)Math.Min(1.2, y / Rules.SPACE), rho = (float)Rules.Rho(y);
            // ship and engine
            if (ship.gameObject.activeSelf)
            {
                ship.position = aim ? new Vector3(0, 6.85f, 0) : new Vector3((float)run.X, (float)Math.Max(.6, run.Y), 0);
                ship.rotation = Quaternion.Euler(0, 0, (float)((aim ? 88 * Math.PI / 180 : run.Th) * Mathf.Rad2Deg));
            }
            bool thr = fly && run.Thrusting;
            flame.gameObject.SetActive(thr); flameCore.gameObject.SetActive(thr);
            if (thr)
            {
                float fl = 1 + UnityEngine.Random.value * .9f, vac = 1 + k * .7f;
                flame.localScale = new Vector3(.5f * vac, 1.5f * fl * vac, .5f * vac); flameCore.localScale = new Vector3(.28f, .95f * fl, .28f);
                Vector3 back = ship.TransformPoint(new Vector3(nozzleX - .4f, -.05f, 0)), dir = -ship.right;
                smoke.Spawn(back + UnityEngine.Random.insideUnitSphere * .2f, dir * UnityEngine.Random.Range(4f, 9f) + new Vector3((float)run.VX, (float)run.VY, 0) * .15f, UnityEngine.Random.Range(.9f, 1.6f) * (1 - k * .5f), .35f, UnityEngine.Random.Range(1.4f, 2.4f) * (1 + k), -.6f * rho, 1.4f);
                if (UnityEngine.Random.value < .6f) sparks.Spawn(back, dir * UnityEngine.Random.Range(8f, 18f) + UnityEngine.Random.insideUnitSphere * 3, UnityEngine.Random.Range(.2f, .45f), .14f, .03f, 4 * rho, 1);
            }
            sfx.SetFlight(thr, fly ? (float)sp : 0, rho);
            // sky dome, sun, fog
            float storm = Mathf.SmoothStep(0, 1, Mathf.InverseLerp(2000, 2300, (float)y)) * (1 - Mathf.SmoothStep(0, 1, Mathf.InverseLerp(3100, 3500, (float)y)));
            float inDeck = Mathf.SmoothStep(0, 1, Mathf.InverseLerp(DeckLo - 40, DeckLo + 60, (float)y)) * (1 - Mathf.SmoothStep(0, 1, Mathf.InverseLerp(DeckHi - 20, DeckHi + 60, (float)y)));
            if (skyDome != null)
            {
                skyMat.SetFloat("_Alt", (float)y); skyMat.SetFloat("_K", k); skyMat.SetFloat("_Storm", storm);
                skyMat.SetFloat("_Aurora", Mathf.InverseLerp(15000, 20000, (float)y) * (1 - Mathf.InverseLerp(30000, 36000, (float)y)));
                skyMat.SetFloat("_MoonSize", .03f * (1 + k * 2.2f));
            }
            float hk = Mathf.InverseLerp(1500, 15000, (float)y);
            Color fog = new Color(Mathf.Lerp(.72f, .42f, hk), Mathf.Lerp(.88f, .62f, hk), Mathf.Lerp(1f, .98f, hk));
            fog = Color.Lerp(Color.Lerp(fog, new Color(.92f, .94f, .97f), inDeck), new Color(.36f, .39f, .46f), storm);
            RenderSettings.fogColor = fog; cam.backgroundColor = fog;
            float clear = Mathf.InverseLerp(1500, 20000, (float)y);
            RenderSettings.fogStartDistance = Mathf.Lerp(Mathf.Lerp(160, 2500, clear), 12, Mathf.Max(inDeck, storm * .6f));
            RenderSettings.fogEndDistance = Mathf.Lerp(Mathf.Lerp(1400, 8500, clear), 110, Mathf.Max(inDeck, storm * .5f));
            farm.gameObject.SetActive(cam.transform.position.y < 9000);
            deckRoot.gameObject.SetActive(y < DeckHi + 3000); stormRoot.gameObject.SetActive(y > 1400 && y < 4500);
            // lightning in the storm
            boltT -= dt;
            if (stormRoot.gameObject.activeSelf && y > 1700 && y < 3300 && fly)
            {
                boltNext -= dt;
                if (boltNext <= 0) { boltNext = UnityEngine.Random.Range(1.2f, 3.5f); boltT = .18f; MakeBolt(new Vector3((float)run.X + UnityEngine.Random.Range(-80f, 80f), UnityEngine.Random.Range(2150f, 2500f), UnityEngine.Random.Range(-90f, -20f))); sfx.Play("thunder"); flashT = Mathf.Max(flashT, .2f); }
            }
            bolt.gameObject.SetActive(boltT > 0);
            sun.intensity = sunBase * (1 - storm * .4f) + (boltT > 0 ? 1.5f : 0);
            // chapters
            while (fly && chapter < Chapters.Length && run.MaxAlt >= Chapters[chapter].y)
            { banner.text = "NOW ENTERING\n" + Chapters[chapter].n + "\n<size=15>" + Chapters[chapter].line + "</size>"; bannerT = 2.6f; sfx.Play("chapter", .7f); chapter++; }
            if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.text = ""; }
            if (toastT > 0) { toastT -= dt; if (toastT <= 0) toast.text = ""; }
            // obstacles near Pip
            gone.Clear();
            foreach (var kv in obsLive) if (kv.Key.Got || Math.Abs(kv.Key.Y - run.Y) > 420 || Math.Abs(kv.Key.X - run.X) > 320) gone.Add(kv.Key);
            foreach (var o in gone) { Destroy(obsLive[o].gameObject); obsLive.Remove(o); }
            foreach (var o in world.Obs)
            {
                if (o.Got || Math.Abs(o.Y - run.Y) > 420 || Math.Abs(o.X - run.X) > 320) continue;
                if (!obsLive.TryGetValue(o, out var t)) obsLive[o] = t = ObstacleModel(o);
                t.position = new Vector3((float)o.X, (float)o.Y, 0);
                t.rotation = Quaternion.Euler(o.Kind == "meteor" || o.Kind == "panel" ? Time.time * 50 : 0, o.VX < 0 ? 180 : 0, o.Kind == "bird" ? Mathf.Sin(Time.time * 10 + (float)o.Ph) * 20 : 0);
                if (o.Kind == "meteor" && UnityEngine.Random.value < .6f) sparks.Spawn(t.position, new Vector3(-(float)o.VX * .2f, 3, 0) + UnityEngine.Random.insideUnitSphere * 2, .5f, .5f, .1f, 0, 1);
            }
            // coins near Pip (pooled)
            int ci = 0;
            foreach (var c in world.Coins)
            {
                if (c.Got || Math.Abs(c.Y - run.Y) > 260 || Math.Abs(c.X - run.X) > 200) continue;
                if (ci >= coinPool.Count) coinPool.Add(Looks.Shape(null, "Cylinder", Looks.Toon(0xffc928, .35f), Vector3.zero, new Vector3(1.8f, .1f, 1.8f)));
                var t = coinPool[ci++]; t.gameObject.SetActive(true); t.position = new Vector3((float)c.X, (float)c.Y, 0); t.rotation = Quaternion.Euler(90, Time.time * 160 + (float)c.Y * 20, 0);
                if (ci >= 120) break;
            }
            for (int i = ci; i < coinPool.Count; i++) coinPool[i].gameObject.SetActive(false);
            // fuel cans near Pip (pooled): a red can with a yellow cap
            int fi = 0;
            foreach (var f in world.Fuel)
            {
                if (f.Got || Math.Abs(f.Y - run.Y) > 260 || Math.Abs(f.X - run.X) > 200) continue;
                if (fi >= fuelPool.Count)
                {
                    var can = Looks.Shape(null, "Cube", Looks.Toon(0xe74c3c, .2f), Vector3.zero, new Vector3(1.4f, 1.9f, .8f));
                    Looks.Shape(can, "Cylinder", 0xffd23f, new Vector3(.25f, .58f, 0), new Vector3(.25f, .12f, .4f));
                    fuelPool.Add(can);
                }
                var t = fuelPool[fi++]; t.gameObject.SetActive(true); t.position = new Vector3((float)f.X, (float)f.Y, 0); t.rotation = Quaternion.Euler(0, Time.time * 90 + (float)f.Y * 13, Mathf.Sin(Time.time * 3 + (float)f.Y) * 12);
                if (fi >= 40) break;
            }
            for (int i = fi; i < fuelPool.Count; i++) fuelPool[i].gameObject.SetActive(false);
            // camera: beside Pip, tilting down to show the curved Earth as you climb
            Vector3 P = ship.position, u = sp > 3 ? new Vector3((float)(run.VX / sp), (float)(run.VY / sp), 0) : new Vector3(Mathf.Cos((float)run.Th), Mathf.Sin((float)run.Th), 0);
            Vector3 tp, tl;
            if (aim) { tp = new Vector3(-13, 7, 20); tl = new Vector3(0, 9.5f, 0); }
            else
            {
                float back = 3 + Mathf.Min(6, (float)sp * .012f), hi = Mathf.SmoothStep(0, 1, Mathf.InverseLerp(1200, 24000, P.y));
                tp = new Vector3(P.x - u.x * back - 3.5f, P.y - u.y * back + Mathf.Lerp(-1.5f, 9, hi), 10 + Mathf.Min(6, (float)sp * .01f));
                tl = new Vector3(P.x + u.x * 6 + 1.5f, P.y + u.y * 6 + Mathf.Lerp(2, -7, hi), -6);
            }
            float kk = camInit ? Mathf.Min(1, dt * (aim ? 3 : 4)) : 1;
            camOff = Vector3.Lerp(camOff, tp - P, kk); lookOff = Vector3.Lerp(lookOff, tl - P, kk); camInit = true;
            var cp = P + camOff; cp.y = Mathf.Max(1.3f, cp.y);
            float sk = shake + (thr ? .06f * Mathf.Clamp((float)sp / 60, .3f, 1) : 0); shake = Mathf.Max(0, shake - dt * 1.4f);
            cam.transform.position = cp + (sk > 0 ? UnityEngine.Random.insideUnitSphere * sk : Vector3.zero);
            cam.transform.LookAt(P + lookOff, Vector3.up);
            if (skyDome != null) skyDome.position = cam.transform.position;   // after the camera moves, so the sky never lags a frame
            float fov = aim ? 62 : 62 + Mathf.Min(30, (float)sp * .11f * (.4f + .6f * Mathf.Min(1, rho * 1.5f + .3f)));
            fov += fovKick; fovKick = Mathf.Max(0, fovKick - dt * 30);
            cam.fieldOfView = Mathf.Lerp(cam.fieldOfView, fov, Mathf.Min(1, dt * 5));
            // speed streaks: fixed in the air ahead, the camera flies through them (fade in thin air)
            float a = Mathf.Clamp01(((float)sp - 10) / 50) * Mathf.Clamp01(rho * 3 + .15f); int ns = 0;
            if (fly && a > .02f)
            {
                for (int i = 0; i < streaks.Length; i++)
                {
                    var s = streaks[i]; Vector3 rel = s - cam.transform.position;
                    if (s.y < -1e8f || Vector3.Dot(rel, u) < -4 || Mathf.Abs(s.y - P.y) > 120 || Mathf.Abs(s.x - P.x) > 120)
                        streaks[i] = s = new Vector3(P.x + u.x * UnityEngine.Random.Range(20f, 90f) + UnityEngine.Random.Range(-14f, 14f), Mathf.Max(.5f, P.y + u.y * UnityEngine.Random.Range(20f, 90f) + UnityEngine.Random.Range(-14f, 14f)), UnityEngine.Random.Range(-12f, 12f));
                    streakM[ns++] = Matrix4x4.TRS(s, Quaternion.FromToRotation(Vector3.right, u), new Vector3(Mathf.Max(.5f, (float)sp * .08f) * a, .05f, .05f));
                }
                Graphics.RenderMeshInstanced(new RenderParams(streakMat) { shadowCastingMode = ShadowCastingMode.Off }, streakMesh, 0, streakM, ns);
            }
            smoke.UpdateAndDraw(dt); sparks.UpdateAndDraw(dt); debris.UpdateAndDraw(dt);
            // timing tap: the DROP STAGE button wakes up near the end of a stage (not the last)
            bool canDrop = fly && run.Stages.Length > 1 && run.Stage < run.Stages.Length - 1;
            double left = canDrop ? run.Stages[run.Stage] / run.K.Fuel : 1;
            bool showDrop = canDrop && left < .4;
            if (dropBtn.gameObject.activeSelf != showDrop) dropBtn.gameObject.SetActive(showDrop);
            if (showDrop) dropBtn.color = left <= .2 ? new Color(.3f, .8f, .4f) : new Color(1f, .83f, .25f);
            // flash and HUD
            flashT = Mathf.Max(0, flashT - dt * 2.2f); flash.color = new Color(1, 1, 1, flashT);
            if (!aim)
            {
                hudBig.text = $"{y * FT:N0} ft";
                string next = "Beyond space!";
                foreach (var ch in Chapters) if (ch.y > Math.Max(run.MaxAlt, y)) { next = $"{(ch.y - y) * FT:N0} ft to {ch.n}"; break; }
                double fuel = run.FuelLeft(), fuelMax = run.K.Fuel * Math.Max(1, run.K.Nst);
                hudSmall.text = $"{sp * MPH:N0} mph · {run.Coins} coins · hull {run.Hp}/{run.HpMax}\nfuel {Math.Round(100 * fuel / Math.Max(1e-6, fuelMax))}% · {next}";
            }
            else { hudBig.text = best > 0 ? $"best {best * FT:N0} ft" : "When Pigs Fly"; hudSmall.text = "Unity test build"; }
            fpsAcc += Time.unscaledDeltaTime; fpsN++;
            if (fpsAcc > .5f) { fpsText.text = $"{fpsN / fpsAcc:F0} fps"; fpsAcc = 0; fpsN = 0; }
        }

        void MakeBolt(Vector3 top)
        {
            Vector3 p = top; int i = 0;
            foreach (Transform seg in bolt)
            {
                var q = p + new Vector3(UnityEngine.Random.Range(-18f, 18f), -UnityEngine.Random.Range(20f, 45f), 0);
                seg.position = (p + q) / 2; seg.rotation = Quaternion.FromToRotation(Vector3.right, q - p); seg.localScale = new Vector3((q - p).magnitude, 1.2f, 1.2f);
                p = q; i++;
            }
        }
    }
}
