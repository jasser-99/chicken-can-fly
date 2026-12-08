// When Pigs Fly: money. Prices, pay per flight, first-time chapter bonuses and the save data.
// Pure C#, no UnityEngine. Numbers are our own, tuned with unity/Sim against the pacing targets in docs/design/HANGAR.md.
using System;

namespace WhenPigsFly.Core
{
    public static class Economy
    {
        /// <summary>The climb's chapters (height in metres). The last one is the finale.</summary>
        public static readonly (string n, double y, string line)[] Chapters =
        {
            ("Treetops", 25, "Pip clears the barn roof. The cows look up."), ("Kite Festival", 150, "Kites everywhere. Mind the strings!"),
            ("Geese Crossing", 350, "A V of geese honks at Pip."), ("Cloud Deck", 600, "Into the white..."), ("Balloon Fiesta", 1100, "Hot-air balloons drift in the sunshine."),
            ("Storm Top", 2500, "Thunder rumbles below. Keep climbing!"), ("Jet Stream", 4000, "Wind rushes sideways at jet speed."),
            ("Airliner Lane", 7000, "A kid waves from a window."), ("Stratosphere", 13000, "The sky turns dark blue. It gets very quiet."),
            ("Aurora", 20000, "Green curtains of light ripple overhead."), ("Satellite Belt", 26000, "Satellites drift by. Pip waves."),
            ("SPACE", Rules.SPACE, "Pigs CAN fly!"), ("THE MOON", MoonAlt, "One small trot for a pig...")
        };
        public const double MoonAlt = 50000;

        /// <summary>First time a chapter is reached: one-off cash bonus.</summary>
        public static readonly long[] ChapterBonus = { 25, 55, 100, 190, 320, 650, 1100, 2000, 3100, 4400, 6200, 10000, 50000 };

        /// <summary>The one knob for game length: scales all pay and chapter bonuses. 1.3 (Jasser's pick, 2026-12-04,
        /// Gemini's suggestion) = Moon in about 44 flights; 1.0 = about 57 (docs/decisions/2026-12-04-hangar-council.md).
        /// Lower = longer game.</summary>
        public static double PayScale = 1.3;

        // pay per flight
        public const double PayAlt = 0.375, PaySpeed = 1.1, PayAir = 1.25;

        public static readonly long[] FramePrice = { 0, 120, 450, 1600, 11000, 90000 };
        public static readonly long[] LauncherPrice = { 0, 40, 120, 300, 750, 2000, 8000, 18000 };
        public static readonly long[] StagePrice = { 30, 110, 350, 1000, 5000, 14000, 52000 };
        public static readonly long[] GadgetPrice = { 60, 220, 380, 120, 650, 260 };   // fins, booster, spare tank, armour, nose, magnet

        /// <summary>Price to buy a part (Mk 0).</summary>
        public static long Price(Cat c, int i)
        {
            switch (c)
            {
                case Cat.Frame: return FramePrice[i];
                case Cat.Launcher: return LauncherPrice[i];
                case Cat.Stage: return StagePrice[i];
                default: return GadgetPrice[i];
            }
        }

        /// <summary>Price to raise a part from Mk (toMk-1) to toMk (1..3). Each step about 1.8x the last.</summary>
        public static long UpgradePrice(Cat c, int i, int toMk)
        {
            double basePrice = Math.Max(30, Price(c, i));
            return Round10(basePrice * .35 * Math.Pow(1.8, toMk - 1));
        }

        /// <summary>Launchers are a ladder: the next tier is offered once the one below is owned.</summary>
        public static bool Offered(Owned own, Cat c, int i) => c != Cat.Launcher || i == 0 || own.Has(Cat.Launcher, i - 1);

        public static long Round10(double v) => (long)Math.Round(v / 10) * 10;

        /// <summary>Pay for a finished flight (before chapter bonuses).</summary>
        public static long Pay(Run r) => (long)Math.Round((r.MaxAlt * PayAlt + r.MaxV * PaySpeed + r.Air * PayAir) * r.K.Cash * PayScale) + r.Coins;

        /// <summary>Index of the highest chapter reached at this height (-1 = none).</summary>
        public static int ChapterAt(double alt)
        {
            int c = -1; for (int i = 0; i < Chapters.Length; i++) if (alt >= Chapters[i].y) c = i; return c;
        }

        /// <summary>Settle a flight into the save: pay, chapter bonuses, best height. Returns (pay, bonus, new chapters).</summary>
        public static (long pay, long bonus, int newChapters) Settle(Save s, Run r)
        {
            long pay = Pay(r), bonus = 0; int got = ChapterAt(r.MaxAlt), fresh = 0;
            while (s.Chapters <= got) { bonus += (long)Math.Round(ChapterBonus[s.Chapters] * PayScale); s.Chapters++; fresh++; }
            s.Cash += pay + bonus; s.Flights++; s.Best = Math.Max(s.Best, r.MaxAlt);
            return (pay, bonus, fresh);
        }

        public static bool CanBuy(Save s, Cat c, int i) => !s.Own.Has(c, i) && Offered(s.Own, c, i) && s.Cash >= Price(c, i);
        /// <summary>The Launch Tower has levels instead of Mk upgrades.</summary>
        public static bool HasMk(Cat c) => c != Cat.Launcher;
        public static bool CanUpgrade(Save s, Cat c, int i) { int mk = s.Own.Mk(c, i); return HasMk(c) && mk >= 0 && mk < Hangar.MaxMk && s.Cash >= UpgradePrice(c, i, mk + 1); }

        public static bool Buy(Save s, Cat c, int i)
        {
            if (!CanBuy(s, c, i)) return false;
            s.Cash -= Price(c, i); s.Own.Of(c)[i] = 0; return true;
        }

        public static bool Upgrade(Save s, Cat c, int i)
        {
            if (!CanUpgrade(s, c, i)) return false;
            int mk = s.Own.Mk(c, i); s.Cash -= UpgradePrice(c, i, mk + 1); s.Own.Of(c)[i] = mk + 1; return true;
        }
    }

    /// <summary>Everything that is saved (through YouTube's cloud save in the game). Plain fields for Unity's JsonUtility.</summary>
    [Serializable]
    public sealed class Save
    {
        public int Version = 1;
        public long Cash;
        public int Flights, Chapters;   // Chapters = how many chapters have been reached (and paid)
        public double Best;
        public Owned Own = Owned.Starter();
        public Build Fit = new Build { Frame = 0, Launcher = 0, Stages = new[] { 0 }, Gadgets = new int[0] };
        public string Units = "imp";
        public int Gfx = -1;   // graphics level: -1 auto, 0 low, 1 high

        /// <summary>Fix up a save loaded from an older or damaged file.</summary>
        public void Repair()
        {
            if (Own == null) Own = Owned.Starter();
            var st = Owned.Starter();
            if (Own.Frames == null || Own.Frames.Length != Hangar.Frames.Length) Own.Frames = Grow(Own.Frames, st.Frames);
            if (Own.Launchers == null || Own.Launchers.Length != Hangar.Launchers.Length) Own.Launchers = Grow(Own.Launchers, st.Launchers);
            if (Own.Stages == null || Own.Stages.Length != Hangar.Stages.Length) Own.Stages = Grow(Own.Stages, st.Stages);
            if (Own.Gadgets == null || Own.Gadgets.Length != Hangar.Gadgets.Length) Own.Gadgets = Grow(Own.Gadgets, st.Gadgets);
            if (Fit == null) Fit = new Build { Stages = new[] { 0 } };
            if (Fit.Stages == null) Fit.Stages = new int[0];
            if (Fit.Gadgets == null) Fit.Gadgets = new int[0];
            if (!Own.Has(Cat.Frame, Fit.Frame)) Fit.Frame = 0;
            if (!Own.Has(Cat.Launcher, Fit.Launcher)) Fit.Launcher = 0;
            if (Cash < 0) Cash = 0;
            Chapters = Math.Max(0, Math.Min(Economy.Chapters.Length, Chapters));
        }

        static int[] Grow(int[] old, int[] def)
        {
            var a = (int[])def.Clone();
            if (old != null) for (int i = 0; i < Math.Min(old.Length, a.Length); i++) a[i] = Math.Max(a[i], old[i]);
            return a;
        }
    }
}
