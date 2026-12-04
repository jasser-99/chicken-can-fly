// The hangar between flights (docs/design/HANGAR.md): pick a frame, fit stages and gadgets, buy and upgrade parts,
// raise the Launch Tower, and change the graphics level. Built from code with uGUI, like the HUD.
// The rocket stands on the tower behind this panel; GameBoot rebuilds it whenever the fit changes.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using WhenPigsFly.Core;

namespace WhenPigsFly
{
    public class HangarScreen : MonoBehaviour
    {
        public Action OnFly;            // the player pressed FLY!
        public Action OnFitChanged;     // rebuild the rocket on the tower
        public Action OnSettingsChanged;

        Save save; Font font;
        RectTransform panel, list; Text header, info;
        Cat tab = Cat.Frame; bool settingsTab;
        readonly List<GameObject> rows = new List<GameObject>();
        readonly Dictionary<string, Button> tabs = new Dictionary<string, Button>();
        const float FT = 3.28084f;

        static readonly Color Ink = new Color(.12f, .14f, .19f, 1), Paper = new Color(.98f, .96f, .9f, .97f), Green = new Color(.3f, .75f, .4f), Yellow = new Color(1f, .83f, .25f), Grey = new Color(.75f, .76f, .78f);

        public static HangarScreen Create(Transform canvas, Font font)
        {
            if (EventSystem.current == null)
                new GameObject("EventSystem", typeof(EventSystem), typeof(UnityEngine.InputSystem.UI.InputSystemUIInputModule));
            var go = new GameObject("Hangar", typeof(RectTransform));
            go.transform.SetParent(canvas, false);
            var h = go.AddComponent<HangarScreen>(); h.font = font; h.Build();
            go.SetActive(false);
            return h;
        }

        void Build()
        {
            panel = (RectTransform)transform;
            panel.anchorMin = new Vector2(0, 0); panel.anchorMax = new Vector2(1, 0); panel.pivot = new Vector2(.5f, 0);
            panel.sizeDelta = new Vector2(0, 470); panel.anchoredPosition = Vector2.zero;
            var bg = gameObject.AddComponent<Image>(); bg.color = Paper;
            var ol = gameObject.AddComponent<Outline>(); ol.effectColor = Ink; ol.effectDistance = new Vector2(0, 3);

            header = Label(panel, "Header", new Vector2(0, 1), new Vector2(12, -8), new Vector2(-24, 46), 17, TextAnchor.UpperLeft);
            info = Label(panel, "Info", new Vector2(0, 1), new Vector2(12, -52), new Vector2(-24, 22), 13, TextAnchor.UpperLeft);

            string[] names = { "FRAME", "STAGES", "GADGETS", "TOWER", "MORE" };
            for (int i = 0; i < names.Length; i++)
            {
                int k = i; float w = 1f / names.Length;
                var b = MakeButton(panel, names[i], 14, () => { settingsTab = k == 4; if (k < 4) tab = (Cat)new[] { 0, 2, 3, 1 }[k]; Refresh(); });
                var rt = (RectTransform)b.transform; rt.anchorMin = new Vector2(w * i, 1); rt.anchorMax = new Vector2(w * (i + 1), 1); rt.pivot = new Vector2(.5f, 1);
                rt.sizeDelta = new Vector2(-6, 34); rt.anchoredPosition = new Vector2(0, -80);
                tabs[names[i]] = b;
            }

            var lgo = new GameObject("List", typeof(RectTransform)); list = (RectTransform)lgo.transform; list.SetParent(panel, false);
            list.anchorMin = new Vector2(0, 0); list.anchorMax = new Vector2(1, 1); list.offsetMin = new Vector2(8, 62); list.offsetMax = new Vector2(-8, -120);

            var best = MakeButton(panel, "BEST FIT", 16, () => { BestFit(); });
            Place(best, new Vector2(0, 0), new Vector2(0, 0), new Vector2(.42f, 0), new Vector2(10, 10), new Vector2(-4, 52));
            var fly = MakeButton(panel, "FLY!", 22, () => OnFly?.Invoke());
            fly.GetComponent<Image>().color = Green;
            Place(fly, new Vector2(.42f, 0), new Vector2(.42f, 0), new Vector2(1, 0), new Vector2(4, 10), new Vector2(-10, 52));
        }

        public void Show(Save s) { save = s; gameObject.SetActive(true); Refresh(); }
        public void Hide() => gameObject.SetActive(false);
        public bool Open => gameObject.activeSelf;

        // ------------------------------------------------------------------ content
        public void Refresh()
        {
            if (save == null) return;
            foreach (var r in rows) Destroy(r); rows.Clear();
            var F = Hangar.Frames[save.Fit.Frame];
            var K = Hangar.StatsOf(save.Fit, save.Own);
            header.text = $"${save.Cash:N0}    best {save.Best * FT:N0} ft    flight {save.Flights + 1}";
            info.text = $"{F.Name} · stages {K.Nst}/{F.StageMounts} · gadgets {Count(save.Fit.Gadgets)}/{F.GadgetMounts} · climb about {Flight.Predict(K) * FT:N0} ft";
            foreach (var kv in tabs)
            {
                bool on = kv.Key == "MORE" ? settingsTab : !settingsTab && kv.Key == TabName(tab);
                kv.Value.GetComponent<Image>().color = on ? Yellow : Color.white;
            }
            if (settingsTab) { SettingsRows(); return; }
            int n = Hangar.Count(tab);
            for (int i = 0; i < n; i++)
            {
                if (tab == Cat.Launcher && i > 0 && !save.Own.Has(Cat.Launcher, i - 1)) break;   // the tower shows owned levels + the next one
                Row(i);
            }
        }

        static string TabName(Cat c) => c == Cat.Frame ? "FRAME" : c == Cat.Stage ? "STAGES" : c == Cat.Gadget ? "GADGETS" : "TOWER";
        static int Count(int[] a) { int n = 0; if (a != null) foreach (var x in a) if (x >= 0) n++; return n; }

        void Row(int i)
        {
            float h = 38, y = -rows.Count * (h + 3);
            var row = new GameObject("Row", typeof(RectTransform)); var rt = (RectTransform)row.transform; rt.SetParent(list, false);
            rt.anchorMin = new Vector2(0, 1); rt.anchorMax = new Vector2(1, 1); rt.pivot = new Vector2(.5f, 1); rt.sizeDelta = new Vector2(0, h); rt.anchoredPosition = new Vector2(0, y);
            var img = row.AddComponent<Image>(); bool fitted = IsFitted(tab, i); img.color = fitted ? new Color(1f, .93f, .7f) : new Color(1, 1, 1, .6f);
            rows.Add(row);

            bool owned = save.Own.Has(tab, i); int mk = save.Own.Mk(tab, i);
            string name = Hangar.NameOf(tab, i) + (owned && Economy.HasMk(tab) && mk > 0 ? " " + new[] { "", "Mk I", "Mk II", "Mk III" }[mk] : "");
            if (tab == Cat.Launcher) name = $"Lv {i + 1} {Hangar.NameOf(tab, i)}";
            var t = Label(rt, "Name", new Vector2(0, 0), new Vector2(8, 0), new Vector2(-180, 0), 14, TextAnchor.MiddleLeft);
            var trt = t.rectTransform; trt.anchorMin = Vector2.zero; trt.anchorMax = new Vector2(1, 1); trt.offsetMin = new Vector2(8, 2); trt.offsetMax = new Vector2(-176, -2);
            t.text = name + "\n<size=10>" + Blurb(tab, i) + "</size>"; t.supportRichText = true;

            // right side: one main button (buy / fit / remove) and one upgrade button
            if (!owned)
            {
                long price = Economy.Price(tab, i);
                var b = MakeButton(rt, $"BUY ${price:N0}", 13, () => { if (Economy.Buy(save, tab, i)) { AutoAdd(tab, i); Changed(); } });
                b.interactable = Economy.CanBuy(save, tab, i);
                if (b.interactable) b.GetComponent<Image>().color = Green;
                Place(b, new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 1), new Vector2(-170, 4), new Vector2(-4, -4));
                return;
            }
            if (tab != Cat.Launcher)
            {
                string label = tab == Cat.Frame ? (fitted ? "FITTED" : "USE") : (fitted ? "REMOVE" : "FIT");
                var b = MakeButton(rt, label, 13, () => { ToggleFit(tab, i); Changed(); });
                b.interactable = !(tab == Cat.Frame && fitted) && (fitted || HasRoom(tab));
                Place(b, new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 1), new Vector2(-170, 4), new Vector2(-88, -4));
            }
            if (Economy.HasMk(tab) && mk < Hangar.MaxMk)
            {
                long up = Economy.UpgradePrice(tab, i, mk + 1);
                var u = MakeButton(rt, $"Mk+ ${up:N0}", 12, () => { if (Economy.Upgrade(save, tab, i)) Changed(); });
                u.interactable = Economy.CanUpgrade(save, tab, i);
                if (u.interactable) u.GetComponent<Image>().color = Yellow;
                Place(u, new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 1), new Vector2(-84, 4), new Vector2(-4, -4));
            }
            else if (tab == Cat.Launcher)
            {
                var l = Label(rt, "Owned", new Vector2(1, 0), Vector2.zero, Vector2.zero, 13, TextAnchor.MiddleRight);
                var lrt = l.rectTransform; lrt.anchorMin = new Vector2(1, 0); lrt.anchorMax = new Vector2(1, 1); lrt.offsetMin = new Vector2(-170, 0); lrt.offsetMax = new Vector2(-8, 0);
                l.text = i == save.Fit.Launcher ? "IN USE" : "owned";
            }
        }

        static string Blurb(Cat c, int i)
        {
            switch (c)
            {
                case Cat.Frame: var f = Hangar.Frames[i]; return $"{f.StageMounts} stages · {f.GadgetMounts} gadgets · {f.Blurb}";
                case Cat.Stage: var s = Hangar.Stages[i]; return $"push {s.Thrust:0} · burn {s.Burn:0.#} s · {s.Blurb}";
                case Cat.Gadget: return Hangar.Gadgets[i].Blurb;
                default: return $"launch speed {24 * Math.Pow(1.24, i) * 2.23694:0} mph";
            }
        }

        void SettingsRows()
        {
            void Setting(string label, string value, Action act)
            {
                float h = 38, y = -rows.Count * (h + 3);
                var row = new GameObject("Setting", typeof(RectTransform)); var rt = (RectTransform)row.transform; rt.SetParent(list, false);
                rt.anchorMin = new Vector2(0, 1); rt.anchorMax = new Vector2(1, 1); rt.pivot = new Vector2(.5f, 1); rt.sizeDelta = new Vector2(0, h); rt.anchoredPosition = new Vector2(0, y);
                row.AddComponent<Image>().color = new Color(1, 1, 1, .6f); rows.Add(row);
                var t = Label(rt, "Label", Vector2.zero, Vector2.zero, Vector2.zero, 14, TextAnchor.MiddleLeft);
                var trt = t.rectTransform; trt.anchorMin = Vector2.zero; trt.anchorMax = Vector2.one; trt.offsetMin = new Vector2(8, 0); trt.offsetMax = new Vector2(-150, 0); t.text = label;
                var b = MakeButton(rt, value, 14, () => { act(); OnSettingsChanged?.Invoke(); Refresh(); });
                Place(b, new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 1), new Vector2(-140, 4), new Vector2(-4, -4));
            }
            Setting("Graphics (Low: no outlines or glow, faster on older phones)", save.Gfx == 0 ? "LOW" : save.Gfx == 1 ? "HIGH" : "AUTO", () => save.Gfx = save.Gfx == -1 ? 0 : save.Gfx == 0 ? 1 : -1);
            Setting("Show frame rate", Prefs.ShowFps ? "ON" : "OFF", () => Prefs.ShowFps = !Prefs.ShowFps);
        }

        // ------------------------------------------------------------------ fitting
        bool IsFitted(Cat c, int i)
        {
            var b = save.Fit;
            switch (c)
            {
                case Cat.Frame: return b.Frame == i;
                case Cat.Launcher: return b.Launcher == i;
                case Cat.Stage: return Array.IndexOf(b.Stages, i) >= 0;
                default: return Array.IndexOf(b.Gadgets, i) >= 0;
            }
        }

        bool HasRoom(Cat c)
        {
            var F = Hangar.Frames[save.Fit.Frame];
            return c == Cat.Stage ? Count(save.Fit.Stages) < F.StageMounts : c == Cat.Gadget ? Count(save.Fit.Gadgets) < F.GadgetMounts : true;
        }

        void ToggleFit(Cat c, int i)
        {
            var b = save.Fit;
            if (c == Cat.Frame) { b.Frame = i; Trim(); return; }
            if (c == Cat.Launcher) { b.Launcher = i; return; }
            var cur = new List<int>(c == Cat.Stage ? b.Stages : b.Gadgets); cur.RemoveAll(x => x < 0);
            if (cur.Contains(i)) cur.Remove(i); else if (HasRoom(c)) cur.Add(i);
            if (c == Cat.Stage) { b.Stages = cur.ToArray(); SortStages(); } else b.Gadgets = cur.ToArray();
        }

        /// <summary>A new part goes straight on if there is a free mount (a new frame or tower level is used at once).</summary>
        void AutoAdd(Cat c, int i)
        {
            if (c == Cat.Frame) { save.Fit.Frame = i; Trim(); }
            else if (c == Cat.Launcher) save.Fit.Launcher = i;
            else if (HasRoom(c)) ToggleFit(c, i);
        }

        void Trim()
        {
            var F = Hangar.Frames[save.Fit.Frame];
            var st = new List<int>(save.Fit.Stages); st.RemoveAll(x => x < 0); if (st.Count > F.StageMounts) st.RemoveRange(F.StageMounts, st.Count - F.StageMounts);
            var gs = new List<int>(save.Fit.Gadgets); gs.RemoveAll(x => x < 0); if (gs.Count > F.GadgetMounts) gs.RemoveRange(F.GadgetMounts, gs.Count - F.GadgetMounts);
            save.Fit.Stages = st.ToArray(); save.Fit.Gadgets = gs.ToArray(); SortStages();
        }

        /// <summary>Stages fire bottom first: the game puts the strongest push at the bottom, for the thick air.</summary>
        void SortStages()
        {
            var own = save.Own;
            Array.Sort(save.Fit.Stages, (a, c) => (Hangar.Stages[c].Thrust * (1 + .08 * own.Mk(Cat.Stage, c))).CompareTo(Hangar.Stages[a].Thrust * (1 + .08 * own.Mk(Cat.Stage, a))));
        }

        void BestFit()
        {
            save.Fit = Hangar.AutoFit(save.Own, k => Flight.Predict(k));
            Changed();
        }

        void Changed() { OnFitChanged?.Invoke(); Refresh(); }

        // ------------------------------------------------------------------ widgets
        Text Label(RectTransform parent, string name, Vector2 anchor, Vector2 pos, Vector2 size, int fontSize, TextAnchor align)
        {
            var go = new GameObject(name, typeof(RectTransform)); var rt = (RectTransform)go.transform; rt.SetParent(parent, false);
            rt.anchorMin = new Vector2(anchor.x, anchor.y); rt.anchorMax = new Vector2(anchor.x == 0 ? 1 : anchor.x, anchor.y); rt.pivot = new Vector2(0, 1);
            rt.anchoredPosition = pos; rt.sizeDelta = size;
            var t = go.AddComponent<Text>(); t.font = font; t.fontSize = fontSize; t.color = Ink; t.alignment = align; t.raycastTarget = false;
            t.horizontalOverflow = HorizontalWrapMode.Wrap; t.verticalOverflow = VerticalWrapMode.Truncate;
            return t;
        }

        Button MakeButton(RectTransform parent, string text, int fontSize, Action onClick)
        {
            var go = new GameObject("Button " + text, typeof(RectTransform)); var rt = (RectTransform)go.transform; rt.SetParent(parent, false);
            var img = go.AddComponent<Image>(); img.color = Color.white;
            var ol = go.AddComponent<Outline>(); ol.effectColor = Ink; ol.effectDistance = new Vector2(2, -2);
            var b = go.AddComponent<Button>(); b.targetGraphic = img;
            var cb = b.colors; cb.disabledColor = new Color(.8f, .8f, .8f, .6f); b.colors = cb;
            b.onClick.AddListener(() => onClick());
            var t = Label(rt, "Text", Vector2.zero, Vector2.zero, Vector2.zero, fontSize, TextAnchor.MiddleCenter);
            var trt = t.rectTransform; trt.anchorMin = Vector2.zero; trt.anchorMax = Vector2.one; trt.offsetMin = trt.offsetMax = Vector2.zero;
            t.fontStyle = FontStyle.Bold; t.text = text;
            return b;
        }

        static void Place(Button b, Vector2 pivot, Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
        {
            var rt = (RectTransform)b.transform; rt.pivot = pivot; rt.anchorMin = anchorMin; rt.anchorMax = anchorMax; rt.offsetMin = offsetMin; rt.offsetMax = offsetMax;
        }
    }

    /// <summary>Per-device settings that don't belong in the cloud save.</summary>
    public static class Prefs
    {
        public static bool ShowFps
        {
            get => PlayerPrefs.GetInt("wpf_fps", 0) == 1;
            set { PlayerPrefs.SetInt("wpf_fps", value ? 1 : 0); }
        }
    }
}
