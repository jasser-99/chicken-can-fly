// YouTube Playables connection (C# side). The browser side is Assets/Plugins/WebGL/YouTubePlayables.jslib.
// Created automatically before the first scene loads; lives for the whole game.
// Rules it covers: firstFrameReady after the first frame, gameReady when the player can interact,
// stop gameplay and audio on system pause, respect the platform mute, saves through the SDK (under 3 MiB).
using System;
using System.Collections;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Scripting;

namespace WhenPigsFly
{
    public class YouTube : MonoBehaviour
    {
        public const string SaveKey = "whenpigsfly-unity-v1";
        public static YouTube I { get; private set; }
        public static bool InPlayables { get; private set; }
        public static bool Paused { get; private set; }
        public static bool PlatformAudioOn { get; private set; } = true;
        public static bool Loaded { get; private set; }
        public static string SaveJson { get; private set; } = "";
        /// <summary>Fired once when the save has been read (empty string = no save yet).</summary>
        public static event Action<string> OnLoaded;
        static Action<bool> adCallback;
        static bool readySent;
        static float lastErrorT = -99;

#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern int YT_Init(string gameObjectName);
        [DllImport("__Internal")] static extern void YT_FirstFrameReady();
        [DllImport("__Internal")] static extern void YT_GameReady();
        [DllImport("__Internal")] static extern void YT_LoadData(string key);
        [DllImport("__Internal")] static extern void YT_SaveData(string key, string data);
        [DllImport("__Internal")] static extern void YT_SendScore(double value);
        [DllImport("__Internal")] static extern void YT_LogError();
        [DllImport("__Internal")] static extern void YT_Interstitial();
        [DllImport("__Internal")] static extern void YT_Rewarded(string id);
#endif

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        static void Create()
        {
            if (I != null) return;
            var go = new GameObject("YouTube");
            DontDestroyOnLoad(go);
            I = go.AddComponent<YouTube>();
        }

        void Awake()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            InPlayables = YT_Init(gameObject.name) == 1;
            YT_LoadData(SaveKey);
#else
            OnYTLoaded(PlayerPrefs.GetString(SaveKey, ""));
#endif
            Application.logMessageReceived += (msg, stack, type) =>
            {
                if ((type == LogType.Exception || type == LogType.Error) && Time.realtimeSinceStartup - lastErrorT > 5) { lastErrorT = Time.realtimeSinceStartup; LogError(); }
            };
            StartCoroutine(FirstFrame());
        }

        IEnumerator FirstFrame()
        {
            yield return new WaitForEndOfFrame();
#if UNITY_WEBGL && !UNITY_EDITOR
            YT_FirstFrameReady();
#endif
        }

        /// <summary>Call once, when the player can first interact (title screen shown, save loaded).</summary>
        public static void GameReady()
        {
            if (readySent) return; readySent = true;
#if UNITY_WEBGL && !UNITY_EDITOR
            YT_GameReady();
#endif
        }

        public static void Save(string json)
        {
            SaveJson = json ?? "";
#if UNITY_WEBGL && !UNITY_EDITOR
            YT_SaveData(SaveKey, SaveJson);
#else
            PlayerPrefs.SetString(SaveKey, SaveJson); PlayerPrefs.Save();
#endif
        }

        public static void SendScore(double value)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            YT_SendScore(value);
#endif
        }

        public static void LogError()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            YT_LogError();
#endif
        }

        /// <summary>Between flights only. Calls back with true when an ad was shown.</summary>
        public static void Interstitial(Action<bool> done)
        {
            adCallback = done;
#if UNITY_WEBGL && !UNITY_EDITOR
            YT_Interstitial();
#else
            I.OnYTAdDone("0");
#endif
        }

        /// <summary>Optional "double it" style reward. Calls back with true when the reward was earned.</summary>
        public static void Rewarded(string id, Action<bool> done)
        {
            adCallback = done;
#if UNITY_WEBGL && !UNITY_EDITOR
            YT_Rewarded(id);
#else
            I.OnYTAdDone("0");
#endif
        }

        static void ApplyAudio() { AudioListener.pause = Paused; AudioListener.volume = PlatformAudioOn ? 1f : 0f; }

        // ---- called from the browser (SendMessage). [Preserve] stops IL2CPP stripping them: nothing in C# calls them. ----
        [Preserve] void OnYTPause() { Paused = true; Time.timeScale = 0f; ApplyAudio(); }
        [Preserve] void OnYTResume() { Paused = false; Time.timeScale = 1f; ApplyAudio(); }
        [Preserve] void OnYTAudio(string on) { PlatformAudioOn = on == "1"; ApplyAudio(); }
        [Preserve] void OnYTLoaded(string data) { SaveJson = data ?? ""; Loaded = true; OnLoaded?.Invoke(SaveJson); }
        [Preserve] void OnYTAdDone(string ok) { var cb = adCallback; adCallback = null; cb?.Invoke(ok == "1"); }
    }
}
