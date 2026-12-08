// Materials and simple meshes for the game, made in code.
// Shaders live in Assets/Resources so they are always included in the web build.
// If the toon or glow shader cannot run on a device, shapes fall back to our plain shader (Resources/WhenPigsFlyPlain),
// then the bundled URP Lit material (Resources/WhenPigsFlyShape), then URP Lit by name. Never a material from a missing shader.
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace WhenPigsFly
{
    public static class Looks
    {
        static Shader toonShader, glowShader, skyShader, plainShader;
        static Material litBase;
        static bool loaded;
        static readonly Dictionary<long, Material> cache = new Dictionary<long, Material>();
        static readonly Dictionary<string, Mesh> meshes = new Dictionary<string, Mesh>();

        public static bool ToonOK { get; private set; }
        /// <summary>Outlines on scenery can be switched off on slow devices.</summary>
        public static float OutlineScale = 1f;
        /// <summary>Graphics level: false switches every outline pass off (Low).</summary>
        public static bool OutlinesOn { get; private set; } = true;

        /// <summary>Turn the outline pass on or off for every toon material made so far and from now on.</summary>
        public static void SetOutlines(bool on)
        {
            OutlinesOn = on;
            foreach (var m in cache.Values)
                if (m != null && m.HasProperty("_OutlineWidth")) m.SetShaderPassEnabled("SRPDefaultUnlit", on && m.GetFloat("_OutlineWidth") > 0f);
        }

        static void Load()
        {
            if (loaded) return; loaded = true;
            toonShader = Resources.Load<Shader>("WhenPigsFlyToon");
            glowShader = Resources.Load<Shader>("WhenPigsFlyGlow");
            skyShader = Resources.Load<Shader>("WhenPigsFlySky");
            plainShader = Resources.Load<Shader>("WhenPigsFlyPlain");
            litBase = Resources.Load<Material>("WhenPigsFlyShape");
            ToonOK = toonShader != null && toonShader.isSupported;
            if (!ToonOK) Debug.LogWarning("[When Pigs Fly] Toon shader unavailable; using the plain fallback.");
        }

        public static Color Hex(int hex) => new Color(((hex >> 16) & 255) / 255f, ((hex >> 8) & 255) / 255f, (hex & 255) / 255f);

        /// <summary>Fallback material: our plain shader, else the bundled Lit material, else URP Lit/Unlit by name,
        /// else Unity's error shader (always present). Instancing is on whenever the shader supports it,
        /// so InstancedPool keeps working.</summary>
        static Material Lit(Color c, float emission = 0f)
        {
            Material m;
            if (plainShader != null && plainShader.isSupported) m = new Material(plainShader);
            else if (litBase != null) m = new Material(litBase);
            else
            {
                Shader s = Shader.Find("Universal Render Pipeline/Lit");
                if (s == null || !s.isSupported) s = Shader.Find("Universal Render Pipeline/Unlit");
                if (s == null) s = Shader.Find("Hidden/InternalErrorShader");
                Debug.LogWarning("[When Pigs Fly] Plain shader and bundled material missing; using " + (s != null ? s.name : "nothing"));
                if (s == null) return null;
                m = new Material(s);
            }
            m.enableInstancing = m.shader.name != "Hidden/InternalErrorShader";
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", c); else m.color = c;
            if (m.HasProperty("_Emission")) m.SetFloat("_Emission", emission);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", .15f);
            return m;
        }

        /// <summary>Cel-shaded colour with outline. emission lifts the darkest band (clouds, glowing bits).</summary>
        public static Material Toon(int hex, float emission = 0f, float outline = 0.0045f, int outlineHex = 0x1f2430, bool vertexColor = false)
        {
            Load();
            long key = ((long)hex << 24) ^ ((long)(emission * 100) << 12) ^ ((long)(outline * 100000) << 4) ^ outlineHex ^ (vertexColor ? 1L << 50 : 0);
            if (cache.TryGetValue(key, out var m)) return m;
            if (ToonOK)
            {
                m = new Material(toonShader) { enableInstancing = true };
                m.SetColor("_BaseColor", Hex(hex));
                m.SetFloat("_Emission", emission);
                m.SetFloat("_OutlineWidth", outline * OutlineScale);
                m.SetColor("_OutlineColor", Hex(outlineHex));
                m.SetFloat("_UseVertexColor", vertexColor ? 1 : 0);
                m.SetShaderPassEnabled("SRPDefaultUnlit", OutlinesOn && outline * OutlineScale > 0f);   // no outline: skip the second pass entirely
            }
            else m = Lit(Hex(hex), emission);
            cache[key] = m; return m;
        }

        /// <summary>Additive glow (flames, sparks, streaks, lightning).</summary>
        public static Material Glow(int hex, float intensity = 1f, bool radial = false)
        {
            Load();
            long key = (1L << 60) ^ ((long)hex << 16) ^ ((long)(intensity * 100) << 2) ^ (radial ? 1 : 0);
            if (cache.TryGetValue(key, out var m)) return m;
            if (glowShader != null && glowShader.isSupported)
            {
                m = new Material(glowShader) { enableInstancing = true };
                m.SetColor("_BaseColor", Hex(hex)); m.SetFloat("_Intensity", intensity); m.SetFloat("_Radial", radial ? 1 : 0);
            }
            else m = Lit(Hex(hex), 1f);   // glow without its shader: full self light so it still reads as bright
            cache[key] = m; return m;
        }

        public static Material Sky()
        {
            Load();
            return skyShader != null && skyShader.isSupported ? new Material(skyShader) : null;
        }

        public static Mesh Builtin(string n)
        {
            if (!meshes.TryGetValue(n, out var m)) meshes[n] = m = Resources.GetBuiltinResource<Mesh>(n + ".fbx");
            return m;
        }

        /// <summary>A cone along +Y from y=-0.5 (base, radius 0.5) to y=+0.5 (tip). Built once.</summary>
        public static Mesh Cone()
        {
            if (meshes.TryGetValue("Cone", out var cached)) return cached;
            const int N = 14;
            var v = new List<Vector3>(); var n = new List<Vector3>(); var t = new List<int>(); var uv = new List<Vector2>();
            for (int i = 0; i < N; i++)
            {
                float a0 = i * Mathf.PI * 2 / N, a1 = (i + 1) * Mathf.PI * 2 / N, am = (a0 + a1) / 2;
                Vector3 p0 = new Vector3(Mathf.Cos(a0) * .5f, -.5f, Mathf.Sin(a0) * .5f), p1 = new Vector3(Mathf.Cos(a1) * .5f, -.5f, Mathf.Sin(a1) * .5f), tip = new Vector3(0, .5f, 0);
                Vector3 sn = new Vector3(Mathf.Cos(am), .5f, Mathf.Sin(am)).normalized;
                int b = v.Count; v.Add(p0); v.Add(tip); v.Add(p1); n.Add(sn); n.Add(sn); n.Add(sn); uv.Add(new Vector2(0, 0)); uv.Add(new Vector2(.5f, 1)); uv.Add(new Vector2(1, 0));
                t.Add(b); t.Add(b + 1); t.Add(b + 2);
                b = v.Count; v.Add(p0); v.Add(p1); v.Add(new Vector3(0, -.5f, 0)); n.Add(Vector3.down); n.Add(Vector3.down); n.Add(Vector3.down); uv.Add(Vector2.zero); uv.Add(Vector2.right); uv.Add(new Vector2(.5f, .5f));
                t.Add(b); t.Add(b + 1); t.Add(b + 2);
            }
            var mesh = new Mesh { name = "Cone" }; mesh.SetVertices(v); mesh.SetNormals(n); mesh.SetUVs(0, uv); mesh.SetTriangles(t, 0); mesh.RecalculateBounds();
            meshes["Cone"] = mesh; return mesh;
        }

        /// <summary>A coloured shape (Cube, Sphere, Cylinder, Capsule, Plane, Quad, Cone) with the toon look. No colliders.</summary>
        public static Transform Shape(Transform parent, string mesh, Material mat, Vector3 pos, Vector3 scale, Vector3 euler = default)
        {
            var go = new GameObject(mesh);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos; go.transform.localScale = scale; go.transform.localEulerAngles = euler;
            go.AddComponent<MeshFilter>().sharedMesh = mesh == "Cone" ? Cone() : Builtin(mesh);
            var r = go.AddComponent<MeshRenderer>(); r.sharedMaterial = mat;
            r.shadowCastingMode = ShadowCastingMode.Off; r.receiveShadows = false;
            return go.transform;
        }

        public static Transform Shape(Transform parent, string mesh, int hex, Vector3 pos, Vector3 scale, Vector3 euler = default) =>
            Shape(parent, mesh, Toon(hex), pos, scale, euler);
    }

    /// <summary>Many copies of one mesh drawn in a single call (smoke, sparks, debris, streaks), no GameObjects.</summary>
    public class InstancedPool
    {
        struct P { public bool on; public Vector3 pos, vel; public float t, life, s0, s1, grav, drag, rot, vrot; public Vector3 stretch; }
        readonly Mesh mesh; readonly Material mat; readonly P[] ps; readonly Matrix4x4[] mats; readonly bool instanced; int next; RenderParams rp;

        public InstancedPool(Mesh mesh, Material mat, int capacity)
        {
            this.mesh = mesh; this.mat = mat; ps = new P[capacity]; mats = new Matrix4x4[capacity];
            // One batched call when the device and material allow it; otherwise draw each one (slower, but never fails).
            instanced = mat != null && SystemInfo.supportsInstancing && mat.enableInstancing;
            if (mat != null) rp = new RenderParams(mat) { shadowCastingMode = ShadowCastingMode.Off, receiveShadows = false };
            else Debug.LogWarning("[When Pigs Fly] Effect pool has no material; it will not draw.");
        }

        public void Spawn(Vector3 pos, Vector3 vel, float life, float s0, float s1, float grav = 0, float drag = 0, Vector3 stretch = default)
        {
            ref var p = ref ps[next]; next = (next + 1) % ps.Length;
            p.on = true; p.pos = pos; p.vel = vel; p.t = 0; p.life = life; p.s0 = s0; p.s1 = s1; p.grav = grav; p.drag = drag;
            p.rot = Random.value * 360; p.vrot = Random.Range(-200f, 200f); p.stretch = stretch == default ? Vector3.one : stretch;
        }

        public void Clear() { for (int i = 0; i < ps.Length; i++) ps[i].on = false; }

        public void UpdateAndDraw(float dt)
        {
            int n = 0;
            for (int i = 0; i < ps.Length; i++)
            {
                ref var p = ref ps[i];
                if (!p.on) continue;
                p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
                float d = Mathf.Max(0, 1 - p.drag * dt); p.vel *= d; p.vel.y -= p.grav * dt; p.pos += p.vel * dt; p.rot += p.vrot * dt;
                if (p.grav > 0 && p.pos.y < .1f) { p.pos.y = .1f; p.vel.y = Mathf.Abs(p.vel.y) * .25f; p.vel.x *= .6f; p.vel.z *= .6f; }
                float f = p.t / p.life, s = Mathf.Lerp(p.s0, p.s1, f) * (f > .7f ? (1 - f) / .3f : 1);
                mats[n++] = Matrix4x4.TRS(p.pos, Quaternion.Euler(p.rot, p.rot * .7f, 0), Vector3.Scale(p.stretch, Vector3.one * Mathf.Max(0, s)));
            }
            if (n == 0 || mat == null) return;
            if (instanced) Graphics.RenderMeshInstanced(rp, mesh, 0, mats, n);
            else for (int i = 0; i < n; i++) Graphics.RenderMesh(rp, mesh, 0, mats[i]);
        }
    }
}
