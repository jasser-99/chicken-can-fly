// When Pigs Fly: the hangar. Frames decide how many rocket stages and gadgets a craft carries (docs/design/HANGAR.md).
// Pure C#, no UnityEngine. All names and numbers are our own; tuned with unity/Sim.
using System;
using System.Collections.Generic;

namespace WhenPigsFly.Core
{
    public sealed class FrameDef
    {
        public string Name, Blurb; public int StageMounts, GadgetMounts; public double Mass, Cd; public int Hp; public int Color;
    }

    public sealed class StageDef
    {
        public string Name, Blurb; public double Thrust, Burn, Mass; public int Color;
    }

    public enum GadgetKind { Fins, Booster, SpareTank, Armour, Nose, Magnet }

    public sealed class GadgetDef
    {
        public GadgetKind Kind; public string Name, Blurb; public int Color;
    }

    public enum Cat { Frame, Launcher, Stage, Gadget }

    public static class Hangar
    {
        public const int MaxMk = 3;

        public static readonly FrameDef[] Frames =
        {
            new FrameDef { Name = "Apple Crate",       StageMounts = 2, GadgetMounts = 1, Mass = .90, Cd = .0060, Hp = 2,  Color = 0xc8a165, Blurb = "Free, light and flimsy. Room for a second stage..." },
            new FrameDef { Name = "Feed Barrel",       StageMounts = 2, GadgetMounts = 1, Mass = 1.0, Cd = .0042, Hp = 5,  Color = 0x3f7fbf, Blurb = "Room for two stages. Smells of breakfast." },
            new FrameDef { Name = "Milk Churn",       StageMounts = 2, GadgetMounts = 3, Mass = 1.12, Cd = .0032, Hp = 9, Color = 0xeef1f4, Blurb = "Fewer stages, lots of gadgets. Udderly practical." },
            new FrameDef { Name = "Silo Capsule",      StageMounts = 3, GadgetMounts = 2, Mass = 1.15, Cd = .0024, Hp = 12, Color = 0xb8c2cc, Blurb = "The all-rounder. Three stages, two gadgets." },
            new FrameDef { Name = "Stovepipe Stack",    StageMounts = 4, GadgetMounts = 2, Mass = 1.30, Cd = .0017, Hp = 15, Color = 0xd9b44a, Blurb = "Four stages of pure height." },
            new FrameDef { Name = "Pig Iron Moonship", StageMounts = 5, GadgetMounts = 3, Mass = 1.32, Cd = .0011, Hp = 22, Color = 0x5a6270, Blurb = "Built for one trip. The big one." },
        };

        public static readonly StageDef[] Stages =
        {
            new StageDef { Name = "Soda Bottle",     Thrust = 18, Burn = 2.5, Mass = 0.08, Color = 0x47b35b, Blurb = "Shake well. Short fizz." },
            new StageDef { Name = "County-Fair Fireworks", Thrust = 34, Burn = 2, Mass = 0.08, Color = 0xe0473a, Blurb = "A huge kick that's over fast." },
            new StageDef { Name = "Propane Tank",    Thrust = 30, Burn = 4, Mass = 0.13, Color = 0xf0f0f0, Blurb = "Steady and dependable. Like the barbecue." },
            new StageDef { Name = "Pigpen Biogas",   Thrust = 38, Burn = 5.2, Mass = 0.15, Color = 0x7a9a3a, Blurb = "Runs on what the pigpen makes. Long burn." },
            new StageDef { Name = "Tractor Turbo",   Thrust = 52, Burn = 6, Mass = 0.2, Color = 0x2e8b3e, Blurb = "Borrowed from the tractor. Heavy, mighty." },
            new StageDef { Name = "Crop Duster Jet", Thrust = 56, Burn = 6.4, Mass = 0.2, Color = 0xf2c94c, Blurb = "Off a crop-duster plane. Smells of fertiliser, flies like a dream." },
            new StageDef { Name = "Blue-Moon Boiler",     Thrust = 62, Burn = 7.2, Mass = 0.2, Color = 0x9aa6b2, Blurb = "Everything a pig needs to reach the Moon." },
        };

        public static readonly GadgetDef[] Gadgets =
        {
            new GadgetDef { Kind = GadgetKind.Fins,      Name = "Weathervane Fins",        Color = 0xc0392b, Blurb = "Steer and glide. Turns much faster." },
            new GadgetDef { Kind = GadgetKind.Booster,   Name = "Kettle Kicker",     Color = 0xff8a3d, Blurb = "On the last stage, DROP becomes BOOST: a kick when you need it." },
            new GadgetDef { Kind = GadgetKind.SpareTank, Name = "Jerrycan Rack",       Color = 0x6d7a88, Blurb = "More fuel on every stage." },
            new GadgetDef { Kind = GadgetKind.Armour,    Name = "Hay Bale Armour",  Color = 0xe3bd4a, Blurb = "Soaks up a few more bumps." },
            new GadgetDef { Kind = GadgetKind.Nose,      Name = "Funnel Nose",      Color = 0xb0b7bf, Blurb = "A pointy nose. Slips through the air." },
            new GadgetDef { Kind = GadgetKind.Magnet,    Name = "Horseshoe Magnet", Color = 0xd8343a, Blurb = "Pulls in coins from further away." },
        };

        /// <summary>The Launch Tower: one upgrade bar (levels 1-8, no Mk). Each level is a better kick off the tower.
        /// Launch speed keeps the existing formula (24 m/s x 1.24 per level).</summary>
        public static readonly string[] Launchers = { "Wooden Ramp", "Bungee Cords", "Tractor Winch", "Steam Piston", "Hay Cannon", "Air Cannon", "Mag Rail", "Railgun" };

        public static int Count(Cat c) => c == Cat.Frame ? Frames.Length : c == Cat.Stage ? Stages.Length : c == Cat.Gadget ? Gadgets.Length : Launchers.Length;

        public static string NameOf(Cat c, int i) => c == Cat.Frame ? Frames[i].Name : c == Cat.Stage ? Stages[i].Name : c == Cat.Gadget ? Gadgets[i].Name : Launchers[i];

        /// <summary>Flight numbers for a build. Missing or unowned parts count as empty mounts.</summary>
        public static Stats StatsOf(Build b, Owned own)
        {
            int fr = Math.Max(0, Math.Min(Frames.Length - 1, b.Frame));
            var F = Frames[fr]; int fmk = Math.Max(0, own.Mk(Cat.Frame, fr));
            int lt = Math.Max(0, Math.Min(Launchers.Length - 1, b.Launcher)); int lmk = 0;   // the tower has levels, not Mk

            // gadgets first: some change the stages
            int fins = -1, booster = -1, tank = -1, armour = -1, nose = -1, magnet = -1;
            var seen = new HashSet<int>();
            for (int i = 0; i < Math.Min(F.GadgetMounts, b.Gadgets?.Length ?? 0); i++)
            {
                int g = b.Gadgets[i];
                if (g < 0 || g >= Gadgets.Length || own.Mk(Cat.Gadget, g) < 0 || !seen.Add(g)) continue;
                int mk = own.Mk(Cat.Gadget, g);
                switch (Gadgets[g].Kind)
                {
                    case GadgetKind.Fins: fins = mk; break; case GadgetKind.Booster: booster = mk; break; case GadgetKind.SpareTank: tank = mk; break;
                    case GadgetKind.Armour: armour = mk; break; case GadgetKind.Nose: nose = mk; break; case GadgetKind.Magnet: magnet = mk; break;
                }
            }

            var th = new List<double>(); var fu = new List<double>(); var ms = new List<double>(); var used = new HashSet<int>();
            for (int i = 0; i < Math.Min(F.StageMounts, b.Stages?.Length ?? 0); i++)
            {
                int s = b.Stages[i];
                if (s < 0 || s >= Stages.Length || own.Mk(Cat.Stage, s) < 0 || !used.Add(s)) continue;
                int mk = own.Mk(Cat.Stage, s); var S = Stages[s];
                th.Add(S.Thrust * (1 + .08 * mk));
                fu.Add(S.Burn * (1 + .1 * mk) * (tank >= 0 ? 1.2 + .1 * tank : 1));
                ms.Add(S.Mass);
            }

            var K = new Stats
            {
                V0 = 24 * Math.Pow(1.24, lt) * (1 + .06 * lmk),
                Cd = F.Cd * (1 - .05 * fmk) * (nose >= 0 ? .8 - .05 * nose : 1),
                M = F.Mass,
                Hp = F.Hp + fmk + (armour >= 0 ? 3 + 2 * armour : 0),
                Nst = th.Count,
                StageTh = th.ToArray(), StageFuel = fu.ToArray(), StageM = ms.ToArray(),
                Th = th.Count > 0 ? th[0] : 0,
                Fuel = 0,
                Kl = fins >= 0 ? .0013 + .0004 * fins : .0006,
                Rot = fins >= 0 ? 2.3 + .3 * fins : 1.7,
                Aoa = fins >= 0 ? 1.3 - .08 * fins : 1.6,
                Nb = booster >= 0 ? 1 + booster / 2 : 0,
                Bp = booster >= 0 ? 30 + 12 * booster : 0,
                Mag = magnet >= 0 ? 1.6 + .4 * magnet : 1,
                Cash = 1, Payload = 0
            };
            foreach (var f in fu) K.Fuel = Math.Max(K.Fuel, f);
            return K;
        }

        /// <summary>The best build from what the player owns, by predicted height (no obstacles). Used by the simulator and "Auto-fit".</summary>
        public static Build AutoFit(Owned own, Func<Stats, double> score)
        {
            Build best = null; double bestS = double.NegativeInfinity;
            int launcher = 0; for (int i = 0; i < Launchers.Length; i++) if (own.Mk(Cat.Launcher, i) >= 0) launcher = i;
            var stages = new List<int>(); for (int i = 0; i < Stages.Length; i++) if (own.Mk(Cat.Stage, i) >= 0) stages.Add(i);
            var gadgets = new List<int>(); for (int i = 0; i < Gadgets.Length; i++) if (own.Mk(Cat.Gadget, i) >= 0) gadgets.Add(i);
            // strongest stage at the bottom (thick air), then by total impulse
            stages.Sort((a, c) => (Stages[c].Thrust * (1 + .06 * own.Mk(Cat.Stage, c))).CompareTo(Stages[a].Thrust * (1 + .06 * own.Mk(Cat.Stage, a))));
            for (int f = 0; f < Frames.Length; f++)
            {
                if (own.Mk(Cat.Frame, f) < 0) continue;
                var F = Frames[f];
                foreach (var st in StageChoices(stages, F.StageMounts))
                    foreach (var gs in Subsets(gadgets, F.GadgetMounts))
                    {
                        var b = new Build { Frame = f, Launcher = launcher, Stages = st, Gadgets = gs };
                        double s = score(StatsOf(b, own));
                        if (s > bestS) { bestS = s; best = b; }
                    }
            }
            return best ?? new Build();
        }

        static IEnumerable<int[]> StageChoices(List<int> sortedByThrust, int mounts)
        {
            // try the top-n stages by total impulse, placed strongest-thrust first; n from 1 to mounts
            if (sortedByThrust.Count == 0) { yield return new int[0]; yield break; }
            var byImpulse = new List<int>(sortedByThrust);
            byImpulse.Sort((a, c) => (Stages[c].Thrust * Stages[c].Burn).CompareTo(Stages[a].Thrust * Stages[a].Burn));
            for (int n = 1; n <= Math.Min(mounts, byImpulse.Count); n++)
            {
                var pick = byImpulse.GetRange(0, n);
                pick.Sort((a, c) => sortedByThrust.IndexOf(a).CompareTo(sortedByThrust.IndexOf(c)));
                yield return pick.ToArray();
            }
        }

        static IEnumerable<int[]> Subsets(List<int> items, int max)
        {
            int n = items.Count;
            for (int mask = 0; mask < (1 << n); mask++)
            {
                int bits = 0; for (int m = mask; m != 0; m >>= 1) bits += m & 1;
                if (bits > max) continue;
                var r = new List<int>(); for (int i = 0; i < n; i++) if ((mask & (1 << i)) != 0) r.Add(items[i]);
                yield return r.ToArray();
            }
        }
    }

    /// <summary>What is fitted: frame, launcher, a stage part per stage mount (bottom first, -1 empty) and a gadget per gadget mount.</summary>
    [Serializable]
    public sealed class Build
    {
        public int Frame, Launcher;
        public int[] Stages = new int[0], Gadgets = new int[0];
        public Build Clone() => new Build { Frame = Frame, Launcher = Launcher, Stages = (int[])Stages.Clone(), Gadgets = (int[])Gadgets.Clone() };
    }

    /// <summary>Owned parts and their Mk level (-1 = not owned). Plain arrays so Unity's JsonUtility can save it.</summary>
    [Serializable]
    public sealed class Owned
    {
        public int[] Frames, Launchers, Stages, Gadgets;

        public static Owned Starter()
        {
            var o = new Owned { Frames = Fill(Hangar.Frames.Length), Launchers = Fill(Hangar.Launchers.Length), Stages = Fill(Hangar.Stages.Length), Gadgets = Fill(Hangar.Gadgets.Length) };
            o.Frames[0] = 0; o.Launchers[0] = 0; o.Stages[0] = 0;   // a box, a slingshot and a soda bottle
            return o;
        }

        static int[] Fill(int n) { var a = new int[n]; for (int i = 0; i < n; i++) a[i] = -1; return a; }

        public int[] Of(Cat c) => c == Cat.Frame ? Frames : c == Cat.Stage ? Stages : c == Cat.Gadget ? Gadgets : Launchers;
        public int Mk(Cat c, int i) { var a = Of(c); return a != null && i >= 0 && i < a.Length ? a[i] : -1; }
        public bool Has(Cat c, int i) => Mk(c, i) >= 0;
    }
}

namespace WhenPigsFly.Core
{
    /// <summary>Hangar fitting rules (used by the hangar screen; kept here so they are unit-tested).</summary>
    public static class Fitting
    {
        static int Count(int[] a) { int n = 0; if (a != null) foreach (var x in a) if (x >= 0) n++; return n; }

        public static bool IsFitted(Build b, Cat c, int i)
        {
            switch (c)
            {
                case Cat.Frame: return b.Frame == i;
                case Cat.Launcher: return b.Launcher == i;
                case Cat.Stage: return Array.IndexOf(b.Stages, i) >= 0;
                default: return Array.IndexOf(b.Gadgets, i) >= 0;
            }
        }

        /// <summary>Is there a free stage (or gadget) mount on the fitted frame?</summary>
        public static bool HasRoom(Build b, Cat c)
        {
            var F = Hangar.Frames[b.Frame];
            return c == Cat.Stage ? Count(b.Stages) < F.StageMounts : c == Cat.Gadget ? Count(b.Gadgets) < F.GadgetMounts : true;
        }

        /// <summary>Use a frame or tower level; fit or remove a stage or gadget. Only owned parts can be fitted.</summary>
        public static void Toggle(Save s, Cat c, int i)
        {
            var b = s.Fit;
            if (!s.Own.Has(c, i)) return;
            if (c == Cat.Frame) { b.Frame = i; Trim(s); return; }
            if (c == Cat.Launcher) { b.Launcher = i; return; }
            var cur = new List<int>(c == Cat.Stage ? b.Stages : b.Gadgets); cur.RemoveAll(x => x < 0);
            if (cur.Contains(i)) cur.Remove(i); else if (HasRoom(b, c)) cur.Add(i);
            if (c == Cat.Stage) { b.Stages = cur.ToArray(); SortStages(s); } else b.Gadgets = cur.ToArray();
        }

        /// <summary>After buying: a new frame or tower level is used at once; a stage or gadget goes on if a mount is free.</summary>
        public static void AutoAdd(Save s, Cat c, int i)
        {
            if (c == Cat.Frame) { s.Fit.Frame = i; Trim(s); }
            else if (c == Cat.Launcher) s.Fit.Launcher = i;
            else if (!IsFitted(s.Fit, c, i) && HasRoom(s.Fit, c)) Toggle(s, c, i);
        }

        /// <summary>Keep only what fits the frame's mounts (first fitted first).</summary>
        public static void Trim(Save s)
        {
            var F = Hangar.Frames[s.Fit.Frame];
            var st = new List<int>(s.Fit.Stages); st.RemoveAll(x => x < 0); if (st.Count > F.StageMounts) st.RemoveRange(F.StageMounts, st.Count - F.StageMounts);
            var gs = new List<int>(s.Fit.Gadgets); gs.RemoveAll(x => x < 0); if (gs.Count > F.GadgetMounts) gs.RemoveRange(F.GadgetMounts, gs.Count - F.GadgetMounts);
            s.Fit.Stages = st.ToArray(); s.Fit.Gadgets = gs.ToArray(); SortStages(s);
        }

        /// <summary>Stages fire bottom first: the strongest push goes at the bottom, for the thick air.</summary>
        public static void SortStages(Save s)
        {
            var own = s.Own;
            Array.Sort(s.Fit.Stages, (a, c) => (Hangar.Stages[c].Thrust * (1 + .08 * own.Mk(Cat.Stage, c))).CompareTo(Hangar.Stages[a].Thrust * (1 + .08 * own.Mk(Cat.Stage, a))));
        }
    }
}
