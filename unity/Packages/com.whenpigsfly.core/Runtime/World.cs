// When Pigs Fly: the seeded sky world (pure C#). Port of makeWorld / newObs / stepWorld in src/phys.js.
// The random sequence matches the JavaScript one exactly, so a seed gives the same sky in both versions.
using System;
using System.Collections.Generic;

namespace WhenPigsFly.Core
{
    public sealed class Coin { public double X, Y; public int V; public bool Got; }
    public sealed class FuelCan { public double X, Y; public bool Got; }
    public sealed class JetStream { public double Y0, Y1, F; }

    public sealed class Obstacle
    {
        public string Kind; public double X, Y, R, Ph, Sp, T, VX, VY, Y0; public int Dmg, C, Move; public bool Got, In, Warn;
    }

    public sealed class World
    {
        public readonly List<Coin> Coins = new List<Coin>();
        public readonly List<FuelCan> Fuel = new List<FuelCan>();
        public readonly List<Obstacle> Obs = new List<Obstacle>();
        public readonly List<JetStream> Jets = new List<JetStream>();
        public double K = 1;
        public bool NoObs;
    }

    /// <summary>xorshift32, bit-identical to rng() in src/phys.js.</summary>
    public sealed class Rng
    {
        uint s;
        public Rng(long seed) { s = (uint)(((ulong)seed * 2654435761UL) & 0xFFFFFFFFUL); if (s == 0) s = 1; }
        public double Next() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s / 4294967296.0; }
    }

    public static class WorldGen
    {
        /// <summary>Horizontal speed spread per kind (m/s).</summary>
        static readonly Dictionary<string, double> Osp = new Dictionary<string, double>
            { { "plane", 60 }, { "bird", 6 }, { "paperplane", 28 }, { "duster", 50 }, { "blimp", 8 }, { "heli", 14 }, { "panel", 6 }, { "hotair", 3 }, { "dust", 4 }, { "rocket", 6 } };
        /// <summary>Motion code per kind (0 = straight drift).</summary>
        static readonly Dictionary<string, int> Mov = new Dictionary<string, int>
            { { "meteor", 1 }, { "kite", 2 }, { "paperplane", 3 }, { "hotair", 4 }, { "heli", 5 }, { "rocket", 6 } };
        /// <summary>Hitbox half-extents as multiples of the radius.</summary>
        static readonly Dictionary<string, (double x, double y)> Hb = new Dictionary<string, (double, double)>
            { { "blimp", (1.1, .42) }, { "rocket", (.34, 1) }, { "dust", (1.1, .7) }, { "panel", (.85, .55) }, { "kite", (.7, .8) },
              { "paperplane", (1, .45) }, { "duster", (1, .6) }, { "heli", (1, .55) }, { "hotair", (.85, 1) } };

        public static (double x, double y) Hitbox(string kind) => Hb.TryGetValue(kind, out var h) ? h : (1, .8);

        public static Obstacle NewObs(string k, double x, double y, int dmg, double r, double ph, double sp, int c, bool warn = false) =>
            new Obstacle { Kind = k, X = x, Y = y, Dmg = dmg, R = r, Ph = ph, Sp = sp, C = c, Move = Mov.TryGetValue(k, out var m) ? m : 0, VX = sp, Y0 = y, Warn = warn };

        /// <summary>Port of makeWorld(seed): coin trails, fuel cans and obstacles by altitude band.</summary>
        public static World Make(long seed)
        {
            var R = new Rng(seed + 7); var W = new World();
            W.Jets.Add(new JetStream { Y0 = 4000, Y1 = 5500, F = 2.2 });
            for (int i = 0; i < 520; i++)
            {
                double y = 20 + Math.Pow(R.Next(), 1.35) * 38000, x = -200 + R.Next() * (400 + y * .9);
                int n = 4 + (int)(R.Next() * 4); double dx = R.Next() < .5 ? 0 : 4, dy = dx != 0 ? 2 : 4.5;
                int v = (int)Rules.JsRound(5 + y / 600);
                for (int k = 0; k < n; k++) W.Coins.Add(new Coin { X = x + k * dx, Y = y + k * dy, V = v });
            }
            for (int i = 0; i < 70; i++)
            {
                double y = 200 + Math.Pow(R.Next(), 1.15) * 32000;
                W.Fuel.Add(new FuelCan { X = -150 + R.Next() * (300 + y * .8), Y = y });
            }
            void Add(string k, int n, double y0, double y1, int dmg, double r)
            {
                for (int i = 0; i < n; i++)
                {
                    double y = y0 + R.Next() * (y1 - y0);
                    double x = -200 + R.Next() * (400 + y * .9), ph = R.Next() * 7, sp = (R.Next() - .5) * (Osp.TryGetValue(k, out var o) ? o : 2);
                    int c = (int)(R.Next() * 5);
                    W.Obs.Add(NewObs(k, x, y, dmg, r, ph, sp, c));
                }
            }
            Add("bird", 80, 25, 900, 1, 4); Add("balloon", 45, 40, 4000, 0, 5); Add("plane", 30, 1600, 7500, 2, 9); Add("jet", 18, 6000, 13000, 3, 10);
            Add("wballoon", 40, 8000, 20000, 1, 6); Add("ufo", 10, 14000, 24000, 2, 8); Add("meteor", 45, 18000, 36000, 3, 7); Add("sat", 18, 26000, 40000, 2, 8);
            Add("kite", 26, 40, 700, 1, 6); Add("paperplane", 26, 30, 1200, 1, 6); Add("duster", 8, 60, 500, 2, 9);
            Add("hotair", 10, 800, 6000, 0, 8); Add("heli", 12, 1200, 6000, 2, 9); Add("blimp", 8, 1800, 9000, 2, 14);
            Add("rocket", 12, 12000, 30000, 3, 7); Add("dust", 14, 14000, 32000, 0, 30); Add("panel", 14, 22000, 40000, 2, 10);
            return W;
        }

        /// <summary>Port of stepWorld: moves every obstacle.</summary>
        public static void Step(World W, double dt)
        {
            foreach (var o in W.Obs)
            {
                int m = o.Move;
                if (m == 0) { o.X += o.Sp * dt; continue; }
                double t = o.T += dt, vx = o.Sp, vy = 0;
                if (m == 1) { vx = o.Sp * 20; vy = -30; }
                else if (m == 2) { vx = Math.Cos(t * 1.3 + o.Ph) * 3; vy = Math.Sin(t * 2.1 + o.Ph) * 1.5; }     // kite on its string
                else if (m == 3) { vx = o.Sp + (o.Sp < 0 ? -6 : 6); vy = -1.5 + Math.Sin(t * 1.5 + o.Ph) * 4; }  // paper plane swoops
                else if (m == 4) vy = 1.2;                                                                        // hot-air balloon rises
                else if (m == 5) vy = Math.Sin(t * 1.2 + o.Ph) * 2.5;                                            // helicopter bobs
                else if (m == 6) { vy = 55; if (o.Y > o.Y0 + 4000) o.Y -= 8000; }                                 // research rocket loops back
                o.VX = vx; o.VY = vy; o.X += vx * dt; o.Y += vy * dt;
            }
        }
    }
}
