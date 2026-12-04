// Replays the reference climbs recorded from the JavaScript game (golden.json) with the C# port and compares them.
using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using WhenPigsFly.Core;

static class Program
{
    static int fails;
    static void Check(bool ok, string what) { if (!ok) { fails++; Console.WriteLine("FAIL " + what); } }
    static bool Close(double a, double b, double rel = 1e-6, double abs = 1e-6) => Math.Abs(a - b) <= Math.Max(abs, rel * Math.Max(Math.Abs(a), Math.Abs(b)));

    static Part P(JsonElement e) => e.ValueKind == JsonValueKind.Null ? null : new Part(e[0].GetInt32(), e[1].GetInt32());

    static int Main()
    {
        string dir = AppContext.BaseDirectory;
        while (!File.Exists(Path.Combine(dir, "golden.json")) && Directory.GetParent(dir) != null) dir = Directory.GetParent(dir).FullName;
        var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(dir, "golden.json")));
        var pre = new Dictionary<string, (Gear g, Dictionary<string, int> rs)>();
        var maxrs = new Dictionary<string, int> { { "aero", 10 }, { "fuel", 10 }, { "thrust", 10 }, { "hull", 8 }, { "launch", 10 }, { "magnet", 6 }, { "cash", 10 }, { "boost", 6 } };
        Gear G(int st, int[] l, int[] b, int[] e, int[] f, int[] x) => new Gear { Stages = st, Launcher = new Part(l[0], l[1]), Body = new Part(b[0], b[1]), Engine = e == null ? null : new Part(e[0], e[1]), Fins = new Part(f[0], f[1]), Boost = x == null ? null : new Part(x[0], x[1]) };
        pre["box"] = (G(1, new[] { 0, 0 }, new[] { 0, 0 }, new[] { 0, 0 }, new[] { 0, 0 }, null), null);
        pre["barrel"] = (G(2, new[] { 4, 2 }, new[] { 3, 2 }, new[] { 3, 2 }, new[] { 2, 2 }, new[] { 1, 1 }), null);
        pre["tanker"] = (G(3, new[] { 6, 3 }, new[] { 5, 3 }, new[] { 5, 3 }, new[] { 4, 3 }, new[] { 3, 2 }), null);
        pre["silo"] = (G(4, new[] { 7, 3 }, new[] { 7, 3 }, new[] { 7, 3 }, new[] { 5, 3 }, new[] { 4, 3 }), null);
        pre["moon"] = (G(4, new[] { 7, 3 }, new[] { 7, 3 }, new[] { 7, 3 }, new[] { 5, 3 }, new[] { 4, 3 }), maxrs);

        int nCases = 0;
        foreach (var c in doc.RootElement.GetProperty("cases").EnumerateArray())
        {
            nCases++;
            string name = c.GetProperty("name").GetString(), mode = c.GetProperty("mode").GetString(); long seed = c.GetProperty("seed").GetInt64();
            string id = $"{name}/{mode}/{seed}";
            var (gear, rs) = pre[name];
            var K = Stats.Of(gear, rs); var k = c.GetProperty("K");
            Check(Close(K.V0, k.GetProperty("v0").GetDouble()) && Close(K.Cd, k.GetProperty("cd").GetDouble()) && Close(K.Th, k.GetProperty("th").GetDouble()) && Close(K.Fuel, k.GetProperty("fuel").GetDouble())
                  && K.Hp == k.GetProperty("hp").GetInt32() && K.Nb == k.GetProperty("nb").GetInt32() && Close(K.Bp, k.GetProperty("bp").GetDouble()) && Close(K.Kl, k.GetProperty("kl").GetDouble())
                  && Close(K.Rot, k.GetProperty("rot").GetDouble()) && Close(K.Aoa, k.GetProperty("aoa").GetDouble()), id + " stats");
            var W = WorldGen.Make(seed); W.K = 1; var w = c.GetProperty("world"); var fo = w.GetProperty("firstObs");
            Check(W.Coins.Count == w.GetProperty("coins").GetInt32() && W.Obs.Count == w.GetProperty("obs").GetInt32(), id + " world size");
            Check(W.Obs[0].Kind == fo[0].GetString() && Close(W.Obs[0].X, fo[1].GetDouble(), 1e-12) && Close(W.Obs[0].Y, fo[2].GetDouble(), 1e-12) && Close(W.Obs[0].Ph, fo[3].GetDouble(), 1e-12)
                  && Close(W.Obs[0].Sp, fo[4].GetDouble(), 1e-12) && W.Obs[0].C == fo[5].GetInt32(), id + " world layout");

            var S = new Run(K); S.Launch(86 * Math.PI / 180); const double h = 1.0 / 120; var ev = new List<FlightEvent>(); var counts = new Dictionary<string, int>();
            var snaps = c.GetProperty("snaps"); int si = 0, i = 0; double worst = 0; string firstBad = null;
            while (S.End == null && i < 120 * 240)
            {
                ev.Clear(); double pitch = Flight.PilotAlt(S);
                var inp = new FlightInput { Pitch = pitch, Thrust = mode == "hold" ? Math.Floor(S.T / 1.5) % 2 == 0 : (bool?)null };
                Flight.Step(S, inp, h, W, ev); WorldGen.Step(W, h); i++;
                foreach (var e in ev) { var kn = e.Kind.ToString().ToLowerInvariant(); counts[kn] = counts.TryGetValue(kn, out var n) ? n + 1 : 1; }
                if (i % 120 == 0 && si < snaps.GetArrayLength())
                {
                    var sn = snaps[si++]; double dy = Math.Abs(S.Y - sn[2].GetDouble()) / Math.Max(1, Math.Abs(sn[2].GetDouble()));
                    worst = Math.Max(worst, dy);
                    if (firstBad == null && (!Close(S.X, sn[1].GetDouble(), 1e-6, 1e-4) || !Close(S.Y, sn[2].GetDouble(), 1e-6, 1e-4) || S.Stage != sn[6].GetInt32() || S.Hp != sn[7].GetInt32() || S.Coins != sn[8].GetInt32()))
                        firstBad = $"t={i / 120}s C#: y={S.Y:F3} hp={S.Hp} coins={S.Coins}  JS: y={sn[2].GetDouble():F3} hp={sn[7].GetInt32()} coins={sn[8].GetInt32()}";
                }
            }
            Check(firstBad == null, id + " trajectory " + firstBad);
            Check(S.End == c.GetProperty("end").GetString() && i == c.GetProperty("steps").GetInt32(), $"{id} end {S.End}@{i} vs {c.GetProperty("end").GetString()}@{c.GetProperty("steps").GetInt32()}");
            Check(Close(S.MaxAlt, c.GetProperty("maxAlt").GetDouble(), 1e-6), $"{id} max height {S.MaxAlt:F3} vs {c.GetProperty("maxAlt").GetDouble():F3}");
            foreach (var p in c.GetProperty("counts").EnumerateObject())
                Check(counts.TryGetValue(p.Name, out var n) && n == p.Value.GetInt32(), $"{id} event '{p.Name}' {(counts.TryGetValue(p.Name, out var n2) ? n2 : 0)} vs {p.Value.GetInt32()}");
            Console.WriteLine($"{id,-22} {S.MaxAlt,9:F1} m  {S.End,-5} worst height diff {worst:E1}");
        }
        Console.WriteLine(fails == 0 ? $"ALL {nCases} CASES MATCH" : $"{fails} CHECKS FAILED");
        int before = fails;
        HangarTests();
        Console.WriteLine(fails == before ? "HANGAR AND ECONOMY CHECKS PASS" : $"{fails - before} HANGAR/ECONOMY CHECKS FAILED");
        return fails == 0 ? 0 : 1;
    }

    /// <summary>Rules of the hangar and the money (docs/design/HANGAR.md).</summary>
    static void HangarTests()
    {
        // starter: box, slingshot, soda bottle
        var save = new Save();
        var K = Hangar.StatsOf(save.Fit, save.Own);
        Check(K.Nst == 1 && K.StageTh.Length == 1 && Close(K.StageTh[0], Hangar.Stages[0].Thrust), "starter has one soda-bottle stage");
        Check(Close(K.V0, 24) && K.Hp == Hangar.Frames[0].Hp && K.Nb == 0, "starter launcher, hull, no boosts");

        // unowned, duplicate and over-mount parts are ignored
        var own = Owned.Starter(); own.Stages[1] = 0; own.Frames[1] = 0;
        var b = new Build { Frame = 0, Stages = new[] { 1, 0, 0 }, Gadgets = new[] { 0 } };   // the crate has 2 stage mounts; fins not owned
        K = Hangar.StatsOf(b, own);
        Check(K.Nst == 2 && Close(K.StageTh[0], Hangar.Stages[1].Thrust), "a stage beyond the mounts is ignored");
        Check(Close(K.Rot, 1.7), "unowned fins do nothing");
        b = new Build { Frame = 1, Stages = new[] { 1, 1 } };
        Check(Hangar.StatsOf(b, own).Nst == 1, "the same stage part can't fill two mounts");
        b = new Build { Frame = 1, Stages = new[] { -1, 0 } };
        Check(Hangar.StatsOf(b, own).Nst == 1, "an empty mount is skipped");

        // gadgets and Mk levels
        own.Gadgets[0] = 2; own.Gadgets[2] = 0;
        var withFins = Hangar.StatsOf(new Build { Frame = 0, Stages = new[] { 0 }, Gadgets = new[] { 0 } }, own);
        Check(withFins.Rot > 2.8 && withFins.Kl > .0013, "fins Mk II raise turning and lift");
        var withTank = Hangar.StatsOf(new Build { Frame = 0, Stages = new[] { 0 }, Gadgets = new[] { 2 } }, own);
        Check(Close(withTank.StageFuel[0], Hangar.Stages[0].Burn * 1.2), "spare tank adds 20% fuel");
        own.Stages[0] = 3;
        Check(Close(Hangar.StatsOf(new Build { Frame = 0, Stages = new[] { 0 } }, own).StageTh[0], Hangar.Stages[0].Thrust * 1.24), "stage Mk III: +24% thrust");

        // per-stage thrust and mass reach the flight
        var run = new Run(Hangar.StatsOf(new Build { Frame = 1, Stages = new[] { 1, 0 } }, own));
        Check(run.Stages.Length == 2 && Close(run.Mass(), Hangar.Frames[1].Mass + Hangar.Stages[1].Mass + Hangar.Stages[0].Mass), "mass counts the stages still attached");
        run.Launch(Math.PI / 2);
        double fuel0 = run.Stages[0], fuel1 = run.Stages[1];
        Check(run.DropStage() == 0 && run.Stages[0] == 0 && Close(run.Stages[1], fuel1), "early drop wastes the stage's fuel");
        run = new Run(Hangar.StatsOf(new Build { Frame = 1, Stages = new[] { 1, 0 } }, own)); run.Launch(Math.PI / 2);
        run.Stages[0] = .1 * run.K.FuelOf(0); double vy = run.VY, left = run.Stages[0]; fuel1 = run.Stages[1];
        Check(run.InDropWindow && run.DropStage() == 1 && Close(run.VY, vy * 1.08) && Close(run.Stages[1], fuel1 + left), "perfect drop: +8% speed and the fuel carries over");
        Check(run.DropStage() == -1, "no drop from the last stage");

        // money
        save = new Save();
        Check(!Economy.Buy(save, Cat.Frame, 1), "can't buy without cash");
        save.Cash = 1000;
        Check(!Economy.Buy(save, Cat.Launcher, 2), "launchers are a ladder: tier 2 needs tier 1");
        Check(Economy.Buy(save, Cat.Frame, 1) && save.Cash == 1000 - Economy.FramePrice[1] && save.Own.Has(Cat.Frame, 1), "buying a frame");
        long c = save.Cash;
        Check(Economy.Upgrade(save, Cat.Frame, 1) && save.Own.Mk(Cat.Frame, 1) == 1 && save.Cash == c - Economy.UpgradePrice(Cat.Frame, 1, 1), "upgrading to Mk I");
        Check(Economy.UpgradePrice(Cat.Stage, 3, 2) > Economy.UpgradePrice(Cat.Stage, 3, 1), "each Mk step costs more");
        var fake = new Run(Hangar.StatsOf(save.Fit, save.Own)) { MaxAlt = 700, MaxV = 50, Air = 20, Coins = 7 };
        var (pay, bonus, fresh) = Economy.Settle(save, fake);
        long B(int i) => (long)Math.Round(Economy.ChapterBonus[i] * Economy.PayScale);
        Check(fresh == 4 && bonus == B(0) + B(1) + B(2) + B(3), "first time past 4 chapters pays 4 bonuses (scaled by PayScale)");
        Check(pay == Economy.Pay(fake) && save.Flights == 1 && save.Best == 700, "settle pays and records the flight");
        (_, bonus, fresh) = Economy.Settle(save, fake);
        Check(fresh == 0 && bonus == 0, "chapter bonuses are paid once");
        Check(Economy.ChapterAt(Economy.MoonAlt) == Economy.Chapters.Length - 1, "the Moon is the last chapter");
        Check(Economy.ChapterBonus.Length == Economy.Chapters.Length, "one bonus per chapter");

        // save repair: older saves with fewer parts, missing build
        var old = new Save { Own = new Owned { Frames = new[] { 0, 2 }, Launchers = null, Stages = new[] { 1 }, Gadgets = new int[0] }, Fit = null, Cash = -5 };
        old.Repair();
        Check(old.Own.Frames.Length == Hangar.Frames.Length && old.Own.Frames[1] == 2 && old.Own.Stages[0] == 1 && old.Own.Launchers[0] == 0, "repair keeps what was owned and grows the lists");
        Check(old.Fit != null && old.Cash == 0, "repair fixes a missing build and negative cash");
        Check(Hangar.StatsOf(old.Fit, old.Own).Nst >= 0, "a repaired save gives valid stats");

        // fitting (the hangar screen's rules)
        var f = new Save(); f.Cash = 100000;
        Check(f.Fit.Stages.Length == 1 && Fitting.HasRoom(f.Fit, Cat.Stage), "the starter crate shows an empty second stage mount");
        Economy.Buy(f, Cat.Stage, 1); Fitting.AutoAdd(f, Cat.Stage, 1);
        Check(f.Fit.Stages.Length == 2 && f.Fit.Stages[0] == 1, "a bought stage goes on, strongest at the bottom");
        Economy.Buy(f, Cat.Stage, 2); Fitting.AutoAdd(f, Cat.Stage, 2);
        Check(f.Fit.Stages.Length == 2 && !Fitting.IsFitted(f.Fit, Cat.Stage, 2), "no room: a new stage waits in the hangar");
        Fitting.Toggle(f, Cat.Stage, 0); Fitting.Toggle(f, Cat.Stage, 2);
        Check(Fitting.IsFitted(f.Fit, Cat.Stage, 2) && !Fitting.IsFitted(f.Fit, Cat.Stage, 0), "remove one stage, fit another");
        Fitting.Toggle(f, Cat.Stage, 5);
        Check(!Fitting.IsFitted(f.Fit, Cat.Stage, 5), "unowned parts can't be fitted");
        Economy.Buy(f, Cat.Gadget, 0); Fitting.AutoAdd(f, Cat.Gadget, 0);
        Economy.Buy(f, Cat.Frame, 1); Economy.Buy(f, Cat.Frame, 2); Fitting.AutoAdd(f, Cat.Frame, 2);
        Check(f.Fit.Frame == 2, "a bought frame is used at once");
        Economy.Buy(f, Cat.Gadget, 1); Economy.Buy(f, Cat.Gadget, 2); Fitting.AutoAdd(f, Cat.Gadget, 1); Fitting.AutoAdd(f, Cat.Gadget, 2);
        Check(f.Fit.Gadgets.Length == 3, "the Milk Churn takes 3 gadgets");
        Fitting.Toggle(f, Cat.Frame, 0);
        Check(f.Fit.Frame == 0 && f.Fit.Gadgets.Length == 1 && f.Fit.Stages.Length == 2, "switching to a smaller frame trims the extras");
        Economy.Buy(f, Cat.Launcher, 1); Fitting.AutoAdd(f, Cat.Launcher, 1);
        Check(f.Fit.Launcher == 1 && !Economy.CanUpgrade(f, Cat.Launcher, 1), "tower levels are used at once and have no Mk");
        var fitStats = Hangar.StatsOf(f.Fit, f.Own);
        Check(fitStats.Nst == f.Fit.Stages.Length && fitStats.StageTh[0] >= fitStats.StageTh[1], "stats follow the fit, strongest stage first");
        Check(Flight.Predict(fitStats) > Flight.Predict(Hangar.StatsOf(new Save().Fit, new Save().Own)), "the better fit climbs higher than the starter");
    }
}
