// Menu "When Pigs Fly > Build for YouTube (WebGL)": one-click WebGL build with the settings YouTube Playables wants,
// then a size report against the Playables limits. Also callable from the command line:
//   Unity.exe -batchmode -quit -projectPath <project> -executeMethod WhenPigsFly.EditorTools.BuildForYouTube.BuildBatch
using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace WhenPigsFly.EditorTools
{
    public static class BuildForYouTube
    {
        public const string OutDir = "Builds/YouTube";
        const long MiB = 1024 * 1024;

        [MenuItem("When Pigs Fly/Build for YouTube (WebGL)")]
        public static void BuildMenu() => Build(false);

        /// <summary>Command-line entry point: exits with 0 on success, 1 on failure.</summary>
        public static void BuildBatch() => EditorApplication.Exit(Build(true) ? 0 : 1);

        [MenuItem("When Pigs Fly/Report YouTube build size")]
        public static void SizeMenu() => ReportSize();

        static bool Build(bool batch)
        {
            if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.WebGL &&
                !EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.WebGL, BuildTarget.WebGL))
            {
                Debug.LogError("[When Pigs Fly] Could not switch to WebGL. Is the 'WebGL Build Support' module installed in Unity Hub?");
                return false;
            }
            // Playables serves files with its own HTTP compression and asks for no pre-compressed builds.
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.decompressionFallback = false;
            // Saves go through YouTube, not the browser cache; keep the download as small as possible.
            PlayerSettings.WebGL.dataCaching = false;
            PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.High);
            PlayerSettings.stripEngineCode = true;
            PlayerSettings.runInBackground = false;

            var scenes = EditorBuildSettings.scenes.Where(s => s.enabled).Select(s => s.path).ToArray();
            if (scenes.Length == 0)
            {
                var cur = SceneManager.GetActiveScene().path;
                scenes = new[] { string.IsNullOrEmpty(cur) ? CreateStarterScene() : cur };
            }
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = scenes,
                locationPathName = OutDir,
                target = BuildTarget.WebGL,
                options = BuildOptions.None
            });
            var s = report.summary;
            if (s.result != BuildResult.Succeeded)
            {
                Debug.LogError($"[When Pigs Fly] Build {s.result}: {s.totalErrors} error(s). See the Console above.");
                return false;
            }
            Debug.Log($"[When Pigs Fly] Build done in {s.totalTime.TotalSeconds:F0} s -> {Path.GetFullPath(OutDir)}");
            ReportSize();
            if (!batch) EditorUtility.RevealInFinder(OutDir);
            return true;
        }

        /// <summary>No scene yet (e.g. a project made from the command line): save a starter scene with a camera and light and add it to the build.</summary>
        static string CreateStarterScene()
        {
            const string path = "Assets/Scenes/Main.unity";
            Directory.CreateDirectory("Assets/Scenes");
            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
            EditorSceneManager.SaveScene(scene, path);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(path, true) };
            Debug.Log("[When Pigs Fly] Created starter scene " + path);
            return path;
        }

        /// <summary>Total size and largest files, against the Playables limits (initial bundle under 30 MiB, 15 recommended; any file under 30 MiB).</summary>
        static void ReportSize()
        {
            if (!Directory.Exists(OutDir)) { Debug.LogWarning("[When Pigs Fly] No build yet."); return; }
            var files = new DirectoryInfo(OutDir).GetFiles("*", SearchOption.AllDirectories);
            long total = files.Sum(f => f.Length);
            var big = files.OrderByDescending(f => f.Length).Take(5).Select(f => $"{f.Name} {f.Length / (double)MiB:F1} MiB");
            string verdict = total < 15 * MiB ? "under the recommended 15 MiB" : total < 30 * MiB ? "under the 30 MiB limit, above the recommended 15 MiB" : "OVER the 30 MiB initial-bundle limit";
            bool tooBigFile = files.Any(f => f.Length >= 30 * MiB);
            Debug.Log($"[When Pigs Fly] Build size {total / (double)MiB:F1} MiB uncompressed ({verdict}; YouTube also compresses on delivery). Largest: {string.Join(", ", big)}"
                      + (tooBigFile ? "  WARNING: a single file is 30 MiB or more." : ""));
        }
    }
}
