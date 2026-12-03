// When Pigs Fly, first playable Unity build: the vertical climb from the farm toward space.
// Everything is built from code at startup (no hand-made scene needed), using the shared rules in
// Packages/com.whenpigsfly.core (the same physics as the web game, checked by unity/CoreTests).
// Controls: tap to launch; hold to burn the engine, slide left/right to steer, let go to coast.
// Keyboard: Space/Up = engine, Left/Right = steer.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.Rendering;
using UnityEngine.UI;
using WhenPigsFly.Core;

namespace WhenPigsFly
{
    public class GameBoot : MonoBehaviour
    {
        // ------------------------------------------------------------------ startup
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (FindAnyObjectByType<GameBoot>() != null) return;
            new GameObject("Game").AddComponent<GameBoot>();
        }

        const double H = 1.0 / 120;            // physics step, as in the web game
        const float FT = 3.28084f, MPH = 2.23694f;
        static readonly (string n, double y)[] Chapters =
        {
            ("Treetops", 25), ("Kite Festival", 150), ("Geese Crossing", 350), ("Cloud Deck", 600), ("Balloon Fiesta", 1100),
            ("Storm Top", 2500), ("Jet Stream", 4000), ("Airliner Lane", 7000), ("Stratosphere", 13000), ("Aurora", 20000),
            ("Satellite Belt", 26000), ("SPACE", 30000)
        };

        // test loadout: the "Feed Barrel" from the 3D test (reaches the cloud deck)
        static Gear TestGear() => new Gear
        {
            Stages = 2, Launcher = new Part(4, 2), Body = new Part(3, 2), Engine = new Part(3, 2), Fins = new Part(2, 2), Boost = new Part(1, 1)
        };

        Camera cam;
        Light sun;
        Transform farm, ship, flame;
        Run run; World world;
        readonly List<FlightEvent> ev = new List<FlightEvent>();
        double acc;
        bool holding, ended; float endT; int chapter; double best;
        Vector2 pressPos; bool pressed;
        Text hudBig, hudSmall, centre, banner; float bannerT;
        readonly Dictionary<Obstacle, Transform> obsLive = new Dictionary<Obstacle, Transform>();
        readonly List<Transform> coinPool = new List<Transform>();
        Vector3 camOff, lookOff; bool camInit;
        double nextArc, nextHaz;
        readonly System.Random rnd = new System.Random();

        void Start()
        {
            Application.targetFrameRate = 60;
            SetupCameraAndLight();
            farm = new GameObject("Farm").transform;
            BuildFarm(farm);
            StaticBatchingUtility.Combine(farm.gameObject);
            BuildHud();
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

        // ------------------------------------------------------------------ look helpers
        static readonly Dictionary<int, Material> mats = new Dictionary<int, Material>();
        static Material Mat(Color c)
        {
            int key = ((int)(c.r * 255) << 16) | ((int)(c.g * 255) << 8) | (int)(c.b * 255);
            if (mats.TryGetValue(key, out var m)) return m;
            var baseMat = GraphicsSettings.currentRenderPipeline != null ? GraphicsSettings.currentRenderPipeline.defaultMaterial : null;
            m = baseMat != null ? new Material(baseMat) : new Material(Shader.Find("Standard"));
            m.color = c;
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", .15f);
            mats[key] = m; return m;
        }
        static Color C(int hex) => new Color(((hex >> 16) & 255) / 255f, ((hex >> 8) & 255) / 255f, (hex & 255) / 255f);
        static readonly Dictionary<string, Mesh> meshes = new Dictionary<string, Mesh>();
        static Mesh GetMesh(string n) { if (!meshes.TryGetValue(n, out var m)) meshes[n] = m = Resources.GetBuiltinResource<Mesh>(n + ".fbx"); return m; }

        /// <summary>A coloured built-in shape (Cube, Sphere, Cylinder, Capsule, Plane, Quad). No colliders: our physics is our own.</summary>
        static Transform Shape(Transform parent, string mesh, int color, Vector3 pos, Vector3 scale, Vector3 euler = default)
        {
            var go = new GameObject(mesh);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos; go.transform.localScale = scale; go.transform.localEulerAngles = euler;
            go.AddComponent<MeshFilter>().sharedMesh = GetMesh(mesh);
            var r = go.AddComponent<MeshRenderer>(); r.sharedMaterial = Mat(C(color));
            r.shadowCastingMode = ShadowCastingMode.Off;
            return go.transform;
        }

        // ------------------------------------------------------------------ world
        void SetupCameraAndLight()
        {
            cam = Camera.main;
            if (cam == null) { var cg = new GameObject("Main Camera"); cg.tag = "MainCamera"; cam = cg.AddComponent<Camera>(); }
            cam.clearFlags = CameraClearFlags.SolidColor; cam.nearClipPlane = .3f; cam.farClipPlane = 6000; cam.fieldOfView = 62;
            sun = FindAnyObjectByType<Light>();
            if (sun == null) { sun = new GameObject("Sun").AddComponent<Light>(); sun.type = LightType.Directional; }
            sun.transform.rotation = Quaternion.Euler(50, -35, 0); sun.intensity = 1.2f; sun.shadows = LightShadows.None;
            RenderSettings.fog = true; RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.ambientMode = AmbientMode.Flat; RenderSettings.ambientLight = new Color(.62f, .68f, .75f);
        }

        void BuildFarm(Transform root)
        {
            Shape(root, "Plane", 0x5cb847, new Vector3(0, 0, 0), new Vector3(800, 1, 800));       // 8 km of grass
            var rng = new System.Random(7);
            int[] crops = { 0xe3bd4a, 0x4aa842, 0x8fd25e, 0x6fbf4f, 0xefcd63 };
            for (int i = -6; i <= 6; i++) for (int j = -8; j <= 2; j++)                           // patchwork fields
                Shape(root, "Cube", crops[rng.Next(crops.Length)], new Vector3(i * 60 + 30, .02f, j * 60 + 30), new Vector3(58, .04f, 58));
            // barn, silo, trees, hay around the launch tower
            Shape(root, "Cube", 0xc0392b, new Vector3(-34, 3, -26), new Vector3(9, 6, 7));
            Shape(root, "Cube", 0x7f2a22, new Vector3(-34, 6.6f, -26), new Vector3(6.6f, 6.6f, 7.2f), new Vector3(0, 0, 45));
            Shape(root, "Cylinder", 0xb8c2cc, new Vector3(-42, 5.5f, -26), new Vector3(4, 5.5f, 4));
            Shape(root, "Sphere", 0x8e99a5, new Vector3(-42, 11, -26), new Vector3(4, 3, 4));
            for (int k = 0; k < 140; k++)
            {
                double a = rng.NextDouble() * Math.PI * 2, r = 30 + Math.Pow(rng.NextDouble(), .7) * 700;
                float x = (float)(Math.Cos(a) * r), z = (float)(Math.Sin(a) * r * .6 - 60), s = .8f + (float)rng.NextDouble() * .8f;
                if (rng.NextDouble() < .8)
                {
                    Shape(root, "Cylinder", 0x8a5a32, new Vector3(x, 1.2f * s, z), new Vector3(.45f * s, 1.2f * s, .45f * s));
                    Shape(root, "Sphere", rng.NextDouble() < .5 ? 0x4fa93c : 0x5cb847, new Vector3(x, 3.4f * s, z), new Vector3(3.6f * s, 3.2f * s, 3.6f * s));
                }
                else Shape(root, "Cylinder", 0xe9c75a, new Vector3(x, .8f, z), new Vector3(1.6f, .8f, 1.6f), new Vector3(90, 0, 0));
            }
            // launch tower
            for (int dx = -1; dx <= 1; dx += 2) for (int dz = -1; dz <= 1; dz += 2)
                Shape(root, "Cube", 0x8a5a32, new Vector3(dx * 1.3f, 3, dz * 1.3f), new Vector3(.35f, 6, .35f));
            Shape(root, "Cube", 0xb07a45, new Vector3(0, 6.1f, 0), new Vector3(3.2f, .3f, 3.2f));
        }

        /// <summary>Pip the pig on the rocket. Local +x is the nose; the whole thing rotates with the flight heading.</summary>
        Transform BuildShip(Gear g)
        {
            var root = new GameObject("Pip").transform;
            Shape(root, "Cube", 0xb9c2cc, Vector3.zero, new Vector3(1.6f, .75f, .75f));                        // body
            Shape(root, "Sphere", 0xe03131, new Vector3(.95f, 0, 0), new Vector3(.75f, .62f, .62f));          // nose
            Shape(root, "Cube", 0xe03131, new Vector3(0, 0, .39f), new Vector3(1.6f, .12f, .02f));            // stripe
            Shape(root, "Cube", 0x9aa6b2, new Vector3(-.1f, -.2f, 0), new Vector3(.9f, .06f, 3f));            // wings
            Shape(root, "Cube", 0x9aa6b2, new Vector3(-.75f, .35f, 0), new Vector3(.5f, .5f, .06f), new Vector3(0, 0, -30));
            int ns = Math.Max(1, g.Stages);
            for (int k = 0; k < ns; k++)
                Shape(root, "Cylinder", k % 2 == 1 ? 0xffd43b : 0xe03131, new Vector3(-1.25f - k * .95f, -.05f, 0), new Vector3(.42f, .45f, .42f), new Vector3(0, 0, 90));
            float noz = -1.25f - (ns - 1) * .95f - .6f;
            flame = Shape(root, "Sphere", 0xffa94d, new Vector3(noz - .5f, -.05f, 0), new Vector3(1.4f, .45f, .45f));
            // Pip: pink body and head, snout, ears, goggles
            var pip = new GameObject("Pig").transform; pip.SetParent(root, false); pip.localPosition = new Vector3(.15f, .55f, 0);
            Shape(pip, "Sphere", 0xf2899f, new Vector3(0, .15f, 0), new Vector3(.84f, .72f, .68f));
            Shape(pip, "Sphere", 0xf2899f, new Vector3(.32f, .56f, 0), new Vector3(.54f, .52f, .52f));
            Shape(pip, "Cylinder", 0xff7f9c, new Vector3(.6f, .5f, 0), new Vector3(.24f, .07f, .2f), new Vector3(0, 0, 90));
            Shape(pip, "Sphere", 0xd9607c, new Vector3(.22f, .84f, .15f), new Vector3(.12f, .26f, .1f), new Vector3(30, 0, 25));
            Shape(pip, "Sphere", 0xd9607c, new Vector3(.22f, .84f, -.15f), new Vector3(.12f, .26f, .1f), new Vector3(-30, 0, 25));
            Shape(pip, "Cube", 0x343a40, new Vector3(.38f, .64f, 0), new Vector3(.28f, .08f, .56f));
            Shape(pip, "Sphere", 0x9ad1ff, new Vector3(.47f, .64f, .17f), new Vector3(.12f, .12f, .06f));
            Shape(pip, "Sphere", 0x9ad1ff, new Vector3(.47f, .64f, -.17f), new Vector3(.12f, .12f, .06f));
            root.localScale = Vector3.one * 1.25f;
            return root;
        }

        Transform ObstacleModel(Obstacle o)
        {
            var root = new GameObject(o.Kind).transform; var hb = WorldGen.Hitbox(o.Kind); float r = (float)o.R;
            switch (o.Kind)
            {
                case "bird": Shape(root, "Sphere", 0x6b4a2b, Vector3.zero, new Vector3(1.1f, .6f, .6f)); Shape(root, "Cube", 0x5a3d22, Vector3.zero, new Vector3(.6f, .06f, 2f)); break;
                case "balloon": Shape(root, "Sphere", 0xff4d6d, Vector3.zero, new Vector3(.8f, 1f, .8f)); break;
                case "hotair": Shape(root, "Sphere", 0xffd43b, new Vector3(0, .35f, 0), new Vector3(1.3f, 1.5f, 1.3f)); Shape(root, "Cube", 0x8a5a32, new Vector3(0, -.7f, 0), new Vector3(.3f, .2f, .3f)); break;
                case "kite": Shape(root, "Cube", 0xe03131, Vector3.zero, new Vector3(.9f, .9f, .05f), new Vector3(0, 0, 45)); break;
                case "plane": case "duster": Shape(root, "Cylinder", 0xf8f9fa, Vector3.zero, new Vector3(.35f, 1f, .35f), new Vector3(0, 0, 90)); Shape(root, "Cube", 0x3b5bdb, Vector3.zero, new Vector3(.45f, .05f, 2.4f)); break;
                case "jet": Shape(root, "Cylinder", 0x868e96, Vector3.zero, new Vector3(.25f, 1f, .25f), new Vector3(0, 0, 90)); Shape(root, "Cube", 0x868e96, Vector3.zero, new Vector3(1f, .05f, 1.8f)); break;
                case "heli": Shape(root, "Sphere", 0xe03131, Vector3.zero, new Vector3(1.2f, .9f, .8f)); Shape(root, "Cube", 0x343a40, new Vector3(0, .6f, 0), new Vector3(2.6f, .03f, .14f)); break;
                case "blimp": Shape(root, "Sphere", 0xced4da, Vector3.zero, new Vector3(2f, .72f, .72f)); break;
                case "wballoon": Shape(root, "Sphere", 0xf8f9fa, Vector3.zero, new Vector3(1.4f, 1.6f, 1.4f)); break;
                case "ufo": Shape(root, "Sphere", 0xadb5bd, Vector3.zero, new Vector3(2f, .44f, 2f)); Shape(root, "Sphere", 0x8ce99a, new Vector3(0, .2f, 0), new Vector3(.84f, .64f, .84f)); break;
                case "meteor": Shape(root, "Sphere", 0x6b5a4a, Vector3.zero, new Vector3(1.6f, 1.4f, 1.5f)); break;
                case "sat": Shape(root, "Cube", 0xffd43b, Vector3.zero, Vector3.one * .5f); Shape(root, "Cube", 0x1c4f9c, Vector3.zero, new Vector3(.6f, .04f, 3f)); break;
                case "rocket": Shape(root, "Cylinder", 0xf8f9fa, Vector3.zero, new Vector3(.3f, .8f, .3f)); break;
                case "panel": Shape(root, "Cube", 0x1c4f9c, Vector3.zero, new Vector3(1.4f, .05f, .9f)); break;
                case "dust": Shape(root, "Sphere", 0xc9a87a, Vector3.zero, new Vector3(2f, 1.4f, 1.4f)); break;
                default: Shape(root, "Sphere", 0xadb5bd, Vector3.zero, Vector3.one); break;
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
            Text T(string name, TextAnchor anchor, Vector2 aMin, Vector2 aMax, Vector2 pos, int size)
            {
                var go = new GameObject(name); go.transform.SetParent(cg.transform, false);
                var t = go.AddComponent<Text>(); t.font = font; t.fontSize = size; t.fontStyle = FontStyle.Bold; t.color = Color.white; t.alignment = anchor;
                t.horizontalOverflow = HorizontalWrapMode.Overflow; t.verticalOverflow = VerticalWrapMode.Overflow;
                var sh = go.AddComponent<Shadow>(); sh.effectColor = new Color(.12f, .14f, .19f, .9f); sh.effectDistance = new Vector2(2, -2);
                var rt = t.rectTransform; rt.anchorMin = aMin; rt.anchorMax = aMax; rt.anchoredPosition = pos; rt.sizeDelta = new Vector2(380, 60);
                return t;
            }
            hudBig = T("Altitude", TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(200, -36), 30);
            hudSmall = T("Info", TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(200, -84), 16);
            centre = T("Centre", TextAnchor.MiddleCenter, new Vector2(.5f, .25f), new Vector2(.5f, .25f), Vector2.zero, 22);
            banner = T("Banner", TextAnchor.MiddleCenter, new Vector2(.5f, .72f), new Vector2(.5f, .72f), Vector2.zero, 30);
        }

        // ------------------------------------------------------------------ flight
        void NewRun()
        {
            if (ship != null) Destroy(ship.gameObject);
            var g = TestGear();
            run = new Run(Stats.Of(g)); world = WorldGen.Make(379); world.K = 1;
            ship = BuildShip(g); ended = false; chapter = 0; acc = 0; nextArc = .8; nextHaz = 4; camInit = false;
            foreach (var t in obsLive.Values) Destroy(t.gameObject); obsLive.Clear();
            centre.text = "TAP AND HOLD TO FLY\nslide to steer · let go to coast"; banner.text = "";
        }

        void Update()
        {
            if (YouTube.Paused) return;
            ReadInput(out bool down, out bool tapped, out float steer);
            holding = down;
            if (run.St == Phase.Aim && tapped) { run.Launch(88 * Math.PI / 180); centre.text = ""; }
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
                }
                if (run.End != null) Finish();
            }
            UpdateView();
        }

        void ReadInput(out bool down, out bool tapped, out float steer)
        {
            down = false; tapped = false; steer = 0;
            var p = Pointer.current;
            if (p != null)
            {
                bool now = p.press.isPressed; Vector2 pos = p.position.ReadValue();
                if (now && !pressed) { pressPos = pos; tapped = true; }
                pressed = now; down = now;
                if (now) steer = Mathf.Clamp((pos.x - pressPos.x) / (Screen.width * .27f), -1, 1);
            }
            var kb = Keyboard.current;
            if (kb != null)
            {
                if (kb.spaceKey.wasPressedThisFrame || kb.upArrowKey.wasPressedThisFrame) tapped = true;
                if (kb.spaceKey.isPressed || kb.upArrowKey.isPressed) down = true;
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
            ended = true; endT = Time.time;
            if (run.MaxAlt > best) { best = run.MaxAlt; YouTube.Save(JsonUtility.ToJson(new SaveData { best = best })); YouTube.SendScore(best * FT); }
            centre.text = (run.End == "boom" ? "KABOOM!" : run.Space ? "SPACE!" : "Nice climb!") + $"\n{run.MaxAlt * FT:N0} ft   (best {best * FT:N0} ft)\ntap to fly again";
        }

        // ------------------------------------------------------------------ view
        void UpdateView()
        {
            bool aim = run.St == Phase.Aim, fly = run.St == Phase.Fly && run.End == null;
            double sp = Math.Sqrt(run.VX * run.VX + run.VY * run.VY), y = Math.Max(0, run.Y);
            float k = (float)Math.Min(1.2, y / Rules.SPACE);
            // ship
            ship.position = aim ? new Vector3(0, 6.85f, 0) : new Vector3((float)run.X, (float)Math.Max(.6, run.Y), 0);
            ship.rotation = Quaternion.Euler(0, 0, (float)((aim ? 88 * Math.PI / 180 : run.Th) * Mathf.Rad2Deg));
            if (flame != null) { flame.gameObject.SetActive(fly && run.Thrusting); flame.localScale = new Vector3(1.2f + UnityEngine.Random.value * .9f, .45f, .45f); }
            // sky: blue at the farm, deep blue up high, black in space; fog thins with height
            Color day = new Color(.56f, .83f, 1f), high = new Color(.1f, .25f, .62f), space = new Color(.01f, .015f, .05f);
            Color sky = k < .45f ? Color.Lerp(day, high, k / .45f) : Color.Lerp(high, space, Mathf.Clamp01((k - .45f) / .5f));
            cam.backgroundColor = sky; RenderSettings.fogColor = sky;
            RenderSettings.fogStartDistance = Mathf.Lerp(150, 2500, Mathf.Clamp01((float)y / 20000)); RenderSettings.fogEndDistance = Mathf.Lerp(1400, 9000, Mathf.Clamp01((float)y / 20000));
            farm.gameObject.SetActive(cam.transform.position.y < 4000);
            // chapters
            while (fly && chapter < Chapters.Length && run.MaxAlt >= Chapters[chapter].y) { banner.text = "NOW ENTERING\n" + Chapters[chapter].n; bannerT = 2.6f; chapter++; }
            if (bannerT > 0) { bannerT -= Time.deltaTime; if (bannerT <= 0) banner.text = ""; }
            // obstacles near Pip
            var gone = new List<Obstacle>();
            foreach (var kv in obsLive) if (kv.Key.Got || Math.Abs(kv.Key.Y - run.Y) > 420 || Math.Abs(kv.Key.X - run.X) > 320) gone.Add(kv.Key);
            foreach (var o in gone) { Destroy(obsLive[o].gameObject); obsLive.Remove(o); }
            foreach (var o in world.Obs)
            {
                if (o.Got || Math.Abs(o.Y - run.Y) > 420 || Math.Abs(o.X - run.X) > 320) continue;
                if (!obsLive.TryGetValue(o, out var t)) obsLive[o] = t = ObstacleModel(o);
                t.position = new Vector3((float)o.X, (float)o.Y, 0); t.rotation = Quaternion.Euler(0, o.VX < 0 ? 180 : 0, 0);
            }
            // coins near Pip (pooled)
            int ci = 0;
            foreach (var c in world.Coins)
            {
                if (c.Got || Math.Abs(c.Y - run.Y) > 260 || Math.Abs(c.X - run.X) > 200) continue;
                if (ci >= coinPool.Count) coinPool.Add(Shape(null, "Cylinder", 0xffc928, Vector3.zero, new Vector3(1.8f, .1f, 1.8f)));
                var t = coinPool[ci++]; t.gameObject.SetActive(true); t.position = new Vector3((float)c.X, (float)c.Y, 0); t.rotation = Quaternion.Euler(90, Time.time * 160 + (float)c.Y * 20, 0);
                if (ci >= 120) break;
            }
            for (int i = ci; i < coinPool.Count; i++) coinPool[i].gameObject.SetActive(false);
            // camera: beside Pip, tilting down to show the ground as you climb
            Vector3 P = ship.position, u = sp > 3 ? new Vector3((float)(run.VX / sp), (float)(run.VY / sp), 0) : new Vector3(Mathf.Cos((float)run.Th), Mathf.Sin((float)run.Th), 0);
            Vector3 tp, tl;
            if (aim) { tp = new Vector3(-13, 7, 20); tl = new Vector3(0, 9.5f, 0); }
            else
            {
                float back = 3 + Mathf.Min(6, (float)sp * .012f), hi = Mathf.SmoothStep(0, 1, Mathf.InverseLerp(1200, 24000, P.y));
                tp = new Vector3(P.x - u.x * back - 3.5f, P.y - u.y * back + Mathf.Lerp(-1.5f, 9, hi), 10 + Mathf.Min(6, (float)sp * .01f));
                tl = new Vector3(P.x + u.x * 6 + 1.5f, P.y + u.y * 6 + Mathf.Lerp(2, -7, hi), -6);
            }
            float kk = camInit ? Mathf.Min(1, Time.deltaTime * (aim ? 3 : 4)) : 1;
            camOff = Vector3.Lerp(camOff, tp - P, kk); lookOff = Vector3.Lerp(lookOff, tl - P, kk); camInit = true;
            var cp = P + camOff; cp.y = Mathf.Max(1.3f, cp.y);
            cam.transform.position = cp; cam.transform.LookAt(P + lookOff, Vector3.up);
            float fov = aim ? 62 : 62 + Mathf.Min(30, (float)sp * .11f);
            cam.fieldOfView = Mathf.Lerp(cam.fieldOfView, fov, Mathf.Min(1, Time.deltaTime * 5));
            // HUD
            if (!aim)
            {
                hudBig.text = $"{y * FT:N0} ft";
                string next = "Beyond space!";
                foreach (var ch in Chapters) if (ch.y > Math.Max(run.MaxAlt, y)) { next = $"{(ch.y - y) * FT:N0} ft to {ch.n}"; break; }
                double fuel = run.FuelLeft(), fuelMax = run.K.Fuel * Math.Max(1, run.K.Nst);
                hudSmall.text = $"{sp * MPH:N0} mph · {run.Coins} coins · hull {run.Hp}/{run.HpMax}\nfuel {Math.Round(100 * fuel / fuelMax)}% · {next}";
            }
            else { hudBig.text = best > 0 ? $"best {best * FT:N0} ft" : "When Pigs Fly"; hudSmall.text = "Unity test build"; }
        }
    }
}
