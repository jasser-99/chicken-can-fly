// Economy simulator for the Unity version (docs/design/HANGAR.md).
// A bot plays the hold-to-fly climb with the real core rules: it flies, gets paid, shops in the hangar and refits,
// until it reaches THE MOON or runs out of flights. Reports the flight on which each chapter is first reached.
//   dotnet run -c Release --project unity/Sim -- [--seeds 6] [--max 250] [--skill .5] [--pay 1.0] [--verbose] [--parts]
// --pay: try another Economy.PayScale (game length) without editing the code.
// --skill: chance the bot hits each PERFECT DROP (0 = never drops stages, 1 = always perfect).
using System;
using System.Collections.Generic;
using System.Linq;
using WhenPigsFly.Core;

static class Program
{
    const double H = 1.0 / 120, HP = 1.0 / 60;   // game tick; prediction tick (coarser, for shopping)
    static int seeds = 6, maxFlights = 250; static double skill = .5; static bool verbose, parts;

    static int Main(string[] args)
    {
        for (int i = 0; i < args.Length; i++)
            switch (args[i])
            {
                case "--seeds": seeds = int.Parse(args[++i]); break;
                case "--max": maxFlights = int.Parse(args[++i]); break;
                case "--skill": skill = double.Parse(args[++i], System.Globalization.CultureInfo.InvariantCulture); break;
                case "--verbose": verbose = true; break;
                case "--parts": parts = true; break;
                case "--pay": Economy.PayScale = double.Parse(args[++i], System.Globalization.CultureInfo.InvariantCulture); break;
                default: Console.Error.WriteLine("unknown option " + args[i]); return 2;
            }
        if (parts) { PartsTable(); return 0; }

        var C = Economy.Chapters; var reach = new List<int>[C.Length]; for (int i = 0; i < C.Length; i++) reach[i] = new List<int>();
        var minutes = new List<double>();
        for (int seed = 1; seed <= seeds; seed++)
        {
            var (r, mins) = Play(seed);
            for (int i = 0; i < C.Length; i++) if (r[i] > 0) reach[i].Add(r[i]);
            minutes.Add(mins);
        }
        Console.WriteLine($"Chapters (flight first reached; median [min-max] over {seeds} seeds, skill {skill:0.##})");
        for (int i = 0; i < C.Length; i++)
        {
            var l = reach[i]; l.Sort();
            string v = l.Count == 0 ? "never" : $"{l[l.Count / 2],4}  [{l[0]}-{l[l.Count - 1]}]" + (l.Count < seeds ? $"  only {l.Count}/{seeds}" : "");
            Console.WriteLine($"  {C[i].n,-15} {C[i].y,7:0} m   {v}");
        }
        minutes.Sort();
        Console.WriteLine($"Play time to the end (median): {minutes[minutes.Count / 2]:0} min (flight time + 20 s per flight for aiming, results and shopping)");
        return 0;
    }

    static (int[] reach, double minutes) Play(int seed)
    {
        var rng = new Random(seed * 7919);
        var save = new Save(); var C = Economy.Chapters; var reach = new int[C.Length]; double secs = 0;
        int booms = 0;
        for (int f = 1; f <= maxFlights; f++)
        {
            var K = Hangar.StatsOf(save.Fit, save.Own);
            var run = new Run(K); var world = WorldGen.Make(seed * 100000 + f);
            Fly(run, world, rng, H);
            int before = save.Chapters;
            var (pay, bonus, fresh) = Economy.Settle(save, run);
            for (int c = before; c < save.Chapters; c++) reach[c] = f;
            secs += run.T + 20;
            if (run.End == "boom") booms++;
            if (verbose) Console.WriteLine($"seed {seed} flight {f,3}: {run.MaxAlt,8:0} m {run.End,-5} pay {pay,6} bonus {bonus,6} cash {save.Cash,7}  {Describe(save.Fit, save.Own)}");
            if (save.Chapters >= C.Length) break;
            Shop(save, run.End == "boom" || run.Hits >= 2);
        }
        return (reach, secs / 60);
    }

    /// <summary>The bot: hold to burn while there is fuel, aim straight up, drop each stage in the green window with chance = skill.</summary>
    static void Fly(Run run, World world, Random rng, double dt)
    {
        run.Launch(88 * Math.PI / 180);
        var ev = new List<FlightEvent>();
        int dropTried = -1;
        while (run.End == null)
        {
            bool hold = run.FuelLeft() > 0;
            // DROP STAGE: in the green window (<= 20% of the stage left) with probability = skill, once per stage
            if (run.CanDrop && dropTried != run.Stage && run.Stages[run.Stage] <= .1 * run.K.FuelOf(run.Stage))
            {
                dropTried = run.Stage;
                if (rng.NextDouble() < skill) run.DropStage();
            }
            ev.Clear();
            Flight.Step(run, new FlightInput { Pitch = Flight.PilotAlt(run), Thrust = hold }, dt, world, ev);
            if (world != null) WorldGen.Step(world, dt);
            // the game's hold-to-fly ending: the climb has topped out with the engine off
            if (run.End == null && !hold && run.VY < 0 && run.T > 1.5 && run.Y < run.MaxAlt - Math.Max(10, run.MaxAlt * .06)) run.End = "fall";
        }
    }

    static readonly Dictionary<string, double> predCache = new Dictionary<string, double>();

    /// <summary>Predicted height of a build with no obstacles (used to rank purchases and fits).</summary>
    static double Predict(Stats K)
    {
        string key = $"{K.V0:F3}|{K.Cd:F6}|{K.M:F3}|{K.Kl:F5}|{K.Rot:F3}|{K.Aoa:F3}|{K.Nb}|{K.Bp:F1}|" + string.Join(",", K.StageTh.Select(v => v.ToString("F2"))) + "|" + string.Join(",", K.StageFuel.Select(v => v.ToString("F2"))) + "|" + string.Join(",", K.StageM.Select(v => v.ToString("F2")));
        if (predCache.TryGetValue(key, out var v0)) return v0;
        var run = new Run(K); run.NoFall = false;
        Fly(run, null, new Random(1), HP);
        return predCache[key] = run.MaxAlt;
    }

    static double Best(Owned own, out Build fit) { fit = Hangar.AutoFit(own, Predict); return Predict(Hangar.StatsOf(fit, own)); }

    /// <summary>Spend like a keen player: buy whatever raises the predicted height most per coin, refit, repeat.
    /// If the last flight blew up, armour first. If nothing helps right away, buy the cheapest new frame or stage to open options.</summary>
    static void Shop(Save s, bool hurt)
    {
        for (int guard = 0; guard < 40; guard++)
        {
            double now = Best(s.Own, out var fitNow); s.Fit = fitNow;
            if (hurt) { hurt = false; int ar = Array.FindIndex(Hangar.Gadgets, g => g.Kind == GadgetKind.Armour); if (Economy.Buy(s, Cat.Gadget, ar) || Economy.Upgrade(s, Cat.Gadget, ar)) continue; }
            (Cat c, int i, bool up, double ratio, long cost) best = (Cat.Frame, -1, false, 0, 0);
            foreach (Cat c in new[] { Cat.Frame, Cat.Launcher, Cat.Stage, Cat.Gadget })
                for (int i = 0; i < Hangar.Count(c); i++)
                {
                    bool up = s.Own.Has(c, i);
                    if (up ? !Economy.CanUpgrade(s, c, i) : !Economy.CanBuy(s, c, i)) continue;
                    long cost = up ? Economy.UpgradePrice(c, i, s.Own.Mk(c, i) + 1) : Economy.Price(c, i);
                    var o = Copy(s.Own); o.Of(c)[i] = up ? o.Of(c)[i] + 1 : 0;
                    double gain = Best(o, out _) - now;
                    double ratio = gain / Math.Max(1, cost);
                    if (gain > .5 && ratio > best.ratio) best = (c, i, up, ratio, cost);
                }
            if (best.i < 0)
            {
                // nothing helps on its own: open new options (cheapest unowned frame or stage) if affordable, else save up
                var opts = new List<(Cat c, int i, long p)>();
                for (int i = 0; i < Hangar.Frames.Length; i++) if (Economy.CanBuy(s, Cat.Frame, i)) opts.Add((Cat.Frame, i, Economy.Price(Cat.Frame, i)));
                for (int i = 0; i < Hangar.Stages.Length; i++) if (Economy.CanBuy(s, Cat.Stage, i)) opts.Add((Cat.Stage, i, Economy.Price(Cat.Stage, i)));
                if (opts.Count == 0) break;
                var o = opts.OrderBy(x => x.p).First();
                if (o.p > s.Cash * .7) break;
                Economy.Buy(s, o.c, o.i); continue;
            }
            if (best.up) Economy.Upgrade(s, best.c, best.i); else Economy.Buy(s, best.c, best.i);
        }
        Best(s.Own, out var fit); s.Fit = fit;
    }

    static Owned Copy(Owned o) => new Owned { Frames = (int[])o.Frames.Clone(), Launchers = (int[])o.Launchers.Clone(), Stages = (int[])o.Stages.Clone(), Gadgets = (int[])o.Gadgets.Clone() };

    static string Describe(Build b, Owned own)
    {
        string mk(Cat c, int i) => own.Mk(c, i) > 0 ? "+" + own.Mk(c, i) : "";
        return $"{Hangar.Frames[b.Frame].Name}{mk(Cat.Frame, b.Frame)} / {Hangar.Launchers[b.Launcher]}{mk(Cat.Launcher, b.Launcher)} / [" +
               string.Join(", ", b.Stages.Where(x => x >= 0).Select(x => Hangar.Stages[x].Name + mk(Cat.Stage, x))) + "] / {" +
               string.Join(", ", b.Gadgets.Where(x => x >= 0).Select(x => Hangar.Gadgets[x].Name + mk(Cat.Gadget, x))) + "}";
    }

    /// <summary>Predicted height of sample builds, to sanity-check the part numbers.</summary>
    static void PartsTable()
    {
        Owned all(int mk) { var o = Owned.Starter(); foreach (Cat c in new[] { Cat.Frame, Cat.Launcher, Cat.Stage, Cat.Gadget }) for (int i = 0; i < Hangar.Count(c); i++) o.Of(c)[i] = mk; return o; }
        foreach (int mk in new[] { 0, 3 })
        {
            var o = all(mk);
            for (int f = 0; f < Hangar.Frames.Length; f++)
            {
                var o2 = Copy(o); for (int j = 0; j < Hangar.Frames.Length; j++) if (j != f) o2.Frames[j] = -1;
                var fit = Hangar.AutoFit(o2, Predict);
                Console.WriteLine($"Mk{mk} {Hangar.Frames[f].Name,-18} best {Predict(Hangar.StatsOf(fit, o2)),8:0} m   {Describe(fit, o2)}");
            }
        }
    }
}
