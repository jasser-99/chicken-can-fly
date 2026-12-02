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
        return fails == 0 ? 0 : 1;
    }
}
