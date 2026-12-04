// When Pigs Fly: core rules (pure C#, no UnityEngine). Port of src/phys.js, the climb model.
// Units: metres, seconds, y up. Keep in step with src/phys.js; unity/CoreTests replays reference flights from it.
using System;
using System.Collections.Generic;

namespace WhenPigsFly.Core
{
    public static class Rules
    {
        public const double G = 9.8, PAD_Y = 6, SPACE = 30000, HSCALE = 4200;
        public static readonly (double y, string n)[] Layers =
        {
            (0, "Low Sky"), (600, "Cloud Deck"), (1500, "High Sky"), (4000, "Jet Stream"), (8000, "Upper Sky"),
            (13000, "Stratosphere"), (20000, "Mesosphere"), (26000, "Edge of Space"), (SPACE, "SPACE")
        };
        public static double Rho(double y) => Math.Exp(-Math.Max(0, y) / HSCALE);
        public static double Wrap(double a)
        {
            while (a > Math.PI) a -= 2 * Math.PI;
            while (a < -Math.PI) a += 2 * Math.PI;
            return a;
        }
        /// <summary>JavaScript Math.round: halves round up.</summary>
        public static double JsRound(double v) => Math.Floor(v + 0.5);
    }

    /// <summary>A part slot: tier and upgrade level (Mk 0-3). Null slot = not owned.</summary>
    public sealed class Part
    {
        public int Tier, Mk;
        public Part(int tier, int mk) { Tier = tier; Mk = mk; }
    }

    /// <summary>Equipped gear (same meaning as the 2D game's gear object).</summary>
    public sealed class Gear
    {
        public Part Launcher = new Part(0, 0), Body = new Part(0, 0), Fins = new Part(0, 0);
        public Part Engine, Boost; // may be null
        public int Stages = 1;
    }

    /// <summary>Flight numbers for a gear set (port of statsOf without the Act 1 extras).</summary>
    public sealed class Stats
    {
        public double V0, Cd, M, Th, Fuel, Kl, Rot, Aoa, Bp, Mag, Cash, Payload;
        public int Hp, Nst, Nb;
        public bool Cannon, Chute;
        /// <summary>Hangar builds: thrust, burn time (s) and weight of each stage, bottom first (length = Nst).
        /// Null: every stage uses Th and Fuel and weighs 0.12 (the 2D game's model, checked by CoreTests).</summary>
        public double[] StageTh, StageFuel, StageM;

        public double ThrustOf(int stage) => StageTh != null ? StageTh[stage] : Th;
        public double FuelOf(int stage) => StageFuel != null ? StageFuel[stage] : Fuel;

        public const int SpecialLauncher = 8, SpecialFins = 6, SpecialBoost = 5;

        public static Stats Of(Gear g, IReadOnlyDictionary<string, int> rs = null)
        {
            int R(string k) => rs != null && rs.TryGetValue(k, out var v) ? v : 0;
            var B = g.Body; var E = g.Engine;
            bool cannon = g.Launcher.Tier == SpecialLauncher;
            var L = cannon ? new Part(6, 3) : g.Launcher;
            bool glider = g.Fins != null && g.Fins.Tier == SpecialFins;
            var F = glider ? new Part(5, 3) : g.Fins;
            bool chute = g.Boost != null && g.Boost.Tier == SpecialBoost;
            var X = chute ? null : g.Boost;
            var K = new Stats
            {
                V0 = 24 * Math.Pow(1.24, L.Tier) * (1 + .06 * L.Mk) * (1 + .03 * R("launch")),
                Cd = .0046 * Math.Pow(.74, B.Tier) * (1 - .05 * B.Mk) * (1 - .025 * R("aero")),
                M = 1 + .05 * B.Tier,
                Hp = 2 + B.Tier * 3 + B.Mk + R("hull"),
                Th = E != null ? 18 * Math.Pow(1.17, E.Tier) * (1 + .05 * E.Mk) * (1 + .02 * R("thrust")) : 0,
                Fuel = E != null ? (2.5 + .4 * E.Tier + .12 * E.Mk) * (1 + .025 * R("fuel")) : 0,
                Nst = E != null ? g.Stages : 0,
                Kl = .0006 + .0007 * F.Tier + .00015 * F.Mk,
                Rot = 1.7 + .32 * F.Tier + .08 * F.Mk,
                Aoa = 1.6 - .2 * F.Tier - .05 * F.Mk,
                Nb = X != null ? 1 + (X.Tier + (X.Mk >= 3 ? 1 : 0)) / 2 : 0,
                Bp = X != null ? (24 + 10 * X.Tier + 3 * X.Mk) * (1 + .1 * R("boost")) : 0,
                Mag = 1 + .35 * R("magnet"),
                Cash = 1 + .06 * R("cash"),
                Payload = 0,
                Cannon = cannon,
                Chute = chute
            };
            if (glider) { K.Kl *= 1.6; K.Rot = 1.7 + .32 * 1 + .08 * F.Mk; K.Aoa *= .8; }
            return K;
        }
    }

    public enum Phase { Aim, Fly }

    public enum EvKind { Stage, Loop, Layer, Space, Apex, Fall, Coin, Fuel, Dust, Bounce, Balloon, Hit, Boom, Land }

    public readonly struct FlightEvent
    {
        public readonly EvKind Kind; public readonly object Ref; public readonly double Value;
        public FlightEvent(EvKind k, object r = null, double v = 0) { Kind = k; Ref = r; Value = v; }
    }

    public struct FlightInput
    {
        public double Pitch;
        /// <summary>Null: stages burn on their own (the game). True/false: engine only while held (hold-to-fly).</summary>
        public bool? Thrust;
    }

    /// <summary>One flight's state (port of newRun's object).</summary>
    public sealed class Run
    {
        public Phase St = Phase.Aim;
        public Stats K;
        public double X, Y = Rules.PAD_Y, VX, VY, Th = Math.PI / 4;
        public double[] Stages;
        public int Stage, Boosts, Hp, HpMax, Coins, Hits, Layer, Loops;
        public double T, Air, MaxAlt, MaxV, Dist, LastTh, LoopAcc, Ign, ChuteT, Gravity;
        public bool Space, Thrusting, Apex, NoFall, InfFuel;
        public string End; // null while flying: "fall", "boom", "ground", "pad", "time"

        public Run(Stats k)
        {
            K = k; Stages = new double[k.Nst];
            for (int i = 0; i < k.Nst; i++) Stages[i] = k.FuelOf(i);
            Boosts = k.Nb; Hp = k.Hp; HpMax = k.Hp;
        }

        public double FuelLeft() { double s = 0; for (int i = Stage; i < Stages.Length; i++) s += Stages[i]; return s; }
        public double Mass()
        {
            if (K.StageM == null) return K.M + .12 * (Stages.Length - Stage) + K.Payload;
            double m = K.M + K.Payload;
            for (int i = Stage; i < Stages.Length; i++) m += K.StageM[i];
            return m;
        }

        public void Launch(double ang)
        {
            double v = K.V0; Th = ang; LastTh = ang; VX = Math.Cos(ang) * v; VY = Math.Sin(ang) * v; St = Phase.Fly;
        }

        /// <summary>Green window for DROP STAGE: the current stage has this share of its fuel left, or less.</summary>
        public const double DropWindow = .2;

        /// <summary>Is the DROP STAGE button useful right now (flying, burning, and another stage above this one)?</summary>
        public bool CanDrop => St == Phase.Fly && End == null && Stage < Stages.Length - 1;

        /// <summary>In the green window right now?</summary>
        public bool InDropWindow => CanDrop && Stages[Stage] <= DropWindow * K.FuelOf(Stage);

        /// <summary>Drop the current stage. In the green window it is a PERFECT DROP: +8% speed, and the fuel left
        /// in the dropped stage moves to the next one, so good timing never costs fuel. Too early: the fuel is lost.
        /// The next stage takes over at once (no Stage event: the caller shows its own effect).
        /// Returns 1 for perfect, 0 for too early, -1 if nothing happened.</summary>
        public int DropStage()
        {
            if (!CanDrop) return -1;
            bool perfect = InDropWindow;
            double left = Stages[Stage];
            Stages[Stage] = 0; Stage++;   // the next stage takes over right away
            if (!perfect) return 0;
            Stages[Stage] += left;
            VX *= 1.08; VY *= 1.08;
            return 1;
        }

        public bool UseBoost()
        {
            if (St != Phase.Fly || Boosts <= 0) return false;
            Boosts--; VX += Math.Cos(Th) * K.Bp; VY += Math.Sin(Th) * K.Bp; return true;
        }
    }

    public static class Flight
    {
        /// <summary>One physics tick of the climb (port of flyStep for Act 2). Events are appended to <paramref name="ev"/>.</summary>
        public static void Step(Run S, FlightInput inp, double dt, World W, List<FlightEvent> ev)
        {
            var K = S.K;
            double sp = Math.Sqrt(S.VX * S.VX + S.VY * S.VY); if (sp == 0) sp = .001;
            double va = Math.Atan2(S.VY, S.VX), rho = Rules.Rho(S.Y);
            double a = Rules.Wrap(S.Th - va), aa = Math.Abs(a);
            bool stalled = aa > .36 && aa < Math.PI - .36;
            double cl = 3 * Math.Sin(2 * a); if (stalled) cl *= .35;
            double q = rho * sp * sp, L = K.Kl * q * cl;
            double aoa = K.Aoa != 0 ? K.Aoa : 1.4;
            double D = (K.Cd + .06 * K.Kl * cl * cl + K.Cd * aoa * Math.Abs(Math.Sin(a))) * q;
            double m = S.Mass();
            double ax = (-D * S.VX - L * S.VY) / sp / m, ay = (-D * S.VY + L * S.VX) / sp / m - (S.Gravity != 0 ? S.Gravity : Rules.G);
            S.Thrusting = false; S.Ign += dt;
            if (S.Ign > .3 && S.Stage < S.Stages.Length && (inp.Thrust == null || inp.Thrust.Value))
            {
                double th = K.ThrustOf(S.Stage);
                S.Thrusting = true; ax += th / m * Math.Cos(S.Th); ay += th / m * Math.Sin(S.Th);
                if (!S.InfFuel) S.Stages[S.Stage] -= dt;
                if (S.Stages[S.Stage] <= 0) { S.Stages[S.Stage] = 0; S.Stage++; ev.Add(new FlightEvent(EvKind.Stage, null, S.Stage)); }
            }
            if (S.ChuteT > 0)
            {
                S.ChuteT -= dt; if (S.VY < -5) ay += Math.Min(60, (-5 - S.VY) * 3);
                double gv = S.VX < 0 ? -1 : 1; if (Math.Abs(S.VX) < 30) ax += gv * 4;
            }
            if (W != null) foreach (var j in W.Jets) if (S.Y > j.Y0 && S.Y < j.Y1) ax += j.F * rho;
            S.VX += ax * dt; S.VY += ay * dt; S.X += S.VX * dt; S.Y += S.VY * dt;
            double rot = K.Rot * (rho > .05 ? 1 : .6 + 8 * rho);
            if (inp.Pitch != 0) S.Th += inp.Pitch * rot * dt;
            else if (sp > 6) S.Th += Rules.Wrap(va - S.Th) * Math.Min(1, dt * (.4 + 1.6 * rho));

            double d = Rules.Wrap(S.Th - S.LastTh); S.LastTh = S.Th; S.LoopAcc += d;
            if (Math.Abs(S.LoopAcc) >= 2 * Math.PI) { S.LoopAcc = 0; S.Loops++; ev.Add(new FlightEvent(EvKind.Loop)); }
            S.T += dt; S.Air += dt;
            double v2 = Math.Sqrt(S.VX * S.VX + S.VY * S.VY); S.MaxV = Math.Max(S.MaxV, v2); S.Dist = Math.Max(S.Dist, S.X);
            if (S.Y > S.MaxAlt)
            {
                S.MaxAlt = S.Y;
                while (S.Layer < Rules.Layers.Length - 1 && S.MaxAlt >= Rules.Layers[S.Layer + 1].y) { S.Layer++; ev.Add(new FlightEvent(EvKind.Layer, null, S.Layer)); }
            }
            if (!S.Space && S.Y >= Rules.SPACE) { S.Space = true; ev.Add(new FlightEvent(EvKind.Space)); }
            if (!S.Apex && S.VY < 0 && S.Stage >= S.Stages.Length && S.T > .5) { S.Apex = true; ev.Add(new FlightEvent(EvKind.Apex)); }
            if (!S.NoFall && !(S.ChuteT > 0) && S.Apex && S.VY < 0 &&
                S.Y < S.MaxAlt - (S.Boosts > 0 ? Math.Max(30, S.MaxAlt * .12) : Math.Max(8, S.MaxAlt * .04)))
            { S.End = "fall"; ev.Add(new FlightEvent(EvKind.Fall)); return; }
            if (W != null)
            {
                double mg = 4 * K.Mag;
                foreach (var c in W.Coins) if (!c.Got && Near(S, c.X, c.Y, mg, mg)) { c.Got = true; S.Coins += c.V; ev.Add(new FlightEvent(EvKind.Coin, c)); }
                foreach (var f in W.Fuel) if (!f.Got && Near(S, f.X, f.Y, 5, 5))
                {
                    f.Got = true;
                    if (S.Stage < S.Stages.Length) S.Stages[S.Stage] = Math.Min(K.FuelOf(S.Stage), S.Stages[S.Stage] + 1.2);
                    else if (K.Nb > 0) S.Boosts++;
                    ev.Add(new FlightEvent(EvKind.Fuel, f));
                }
                if (!W.NoObs) foreach (var o in W.Obs)
                {
                    if (o.Got) continue;
                    var hb = WorldGen.Hitbox(o.Kind); double k = W.K != 0 ? W.K : 1;
                    bool near = Near(S, o.X, o.Y, o.R * hb.x * k, o.R * hb.y * k);
                    if (o.Kind == "dust")
                    {
                        if (near) { double dd = Math.Max(0, 1 - 1.1 * dt); S.VX *= dd; S.VY *= dd; if (!o.In) { o.In = true; ev.Add(new FlightEvent(EvKind.Dust, o)); } }
                        else o.In = false;
                        continue;
                    }
                    if (o.Kind == "hotair")
                    {
                        if (near) { if (!o.In) { o.In = true; S.VY = Math.Max(S.VY, 0) + 14; S.VX += (S.X < o.X ? -1 : 1) * 6; ev.Add(new FlightEvent(EvKind.Bounce, o)); } }
                        else o.In = false;
                        continue;
                    }
                    if (!near) continue;
                    o.Got = true;
                    if (o.Kind == "balloon") { S.VY = Math.Max(S.VY, 0) + 18; ev.Add(new FlightEvent(EvKind.Balloon, o)); continue; }
                    S.Hp -= o.Dmg; S.Hits++; S.VX *= .96; S.VY *= .96;
                    double ph = o.Ph % 1, sp2 = .08 + ph * .2;
                    S.Th += Math.Cos(S.Th) < .35 && Math.Sin(S.Th) > 0 ? -sp2 : (ph < .5 ? -sp2 : sp2);
                    ev.Add(new FlightEvent(EvKind.Hit, o));
                    if (S.Hp <= 0) { S.End = "boom"; ev.Add(new FlightEvent(EvKind.Boom)); return; }
                }
            }
            if (S.Y <= 0) { S.Y = 0; S.End = S.X > 40 ? "ground" : "pad"; ev.Add(new FlightEvent(EvKind.Land, null, v2)); }
            if (S.T > 900) S.End = "time";
        }

        static bool Near(Run S, double x, double y, double rx, double ry) => Math.Abs(S.X - x) < rx && Math.Abs(S.Y - y) < ry;

        /// <summary>Predicted top height of a craft with no obstacles: straight-up autopilot, engine held while there is fuel,
        /// the flight ends when the climb tops out (the game's hold-to-fly rule). Used by the hangar's Best fit and the simulator.</summary>
        public static double Predict(Stats K, double dt = 1.0 / 30)
        {
            var S = new Run(K); S.Launch(88 * Math.PI / 180);
            var ev = new List<FlightEvent>();
            while (S.End == null)
            {
                bool hold = S.FuelLeft() > 0;
                ev.Clear();
                Step(S, new FlightInput { Pitch = PilotAlt(S), Thrust = hold }, dt, null, ev);
                if (S.End == null && !hold && S.VY < 0 && S.T > 1.5 && S.Y < S.MaxAlt - Math.Max(10, S.MaxAlt * .06)) S.End = "fall";
            }
            return S.MaxAlt;
        }

        /// <summary>The game's straight-up autopilot (pilot(S,'alt')): used by tests and the balance simulator.</summary>
        public static double PilotAlt(Run S)
        {
            double va = Math.Atan2(S.VY, S.VX);
            bool fl = S.FuelLeft() > 0;
            double tg = fl ? 88 * Math.PI / 180 : va;
            if (S.Boosts > 0 && !fl && S.VY < 25) S.UseBoost();
            return Math.Max(-1, Math.Min(1, Rules.Wrap(tg - S.Th) * 4));
        }
    }
}
