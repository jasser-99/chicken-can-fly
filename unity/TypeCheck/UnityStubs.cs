// Stand-ins for the Unity API used by the game scripts (unity/TypeCheck), written from Unity's public API docs,
// only to type-check our own code (float vs double, names, scopes). Not Unity; members throw if run.
#pragma warning disable
using System;
using System.Collections;
using System.Collections.Generic;

namespace UnityEngine.Scripting { public class PreserveAttribute : Attribute { } }

namespace UnityEngine
{
    public enum RuntimeInitializeLoadType { AfterSceneLoad, BeforeSceneLoad }
    public class RuntimeInitializeOnLoadMethodAttribute : Attribute { public RuntimeInitializeOnLoadMethodAttribute() { } public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType t) { } }
    public class SerializeField : Attribute { }

    public struct Vector2
    {
        public float x, y;
        public Vector2(float x, float y) { this.x = x; this.y = y; }
        public static Vector2 zero => default; public static Vector2 one => new Vector2(1, 1); public static Vector2 right => new Vector2(1, 0); public static Vector2 up => new Vector2(0, 1);
        public float magnitude => 0;
        public static Vector2 operator +(Vector2 a, Vector2 b) => a; public static Vector2 operator -(Vector2 a, Vector2 b) => a;
        public static Vector2 operator *(Vector2 a, float b) => a; public static Vector2 operator /(Vector2 a, float b) => a;
        public static implicit operator Vector2(Vector3 v) => default; public static implicit operator Vector3(Vector2 v) => default;
        public static bool operator ==(Vector2 a, Vector2 b) => true; public static bool operator !=(Vector2 a, Vector2 b) => false;
        public override bool Equals(object o) => true; public override int GetHashCode() => 0;
    }
    public struct Vector3
    {
        public float x, y, z;
        public Vector3(float x, float y, float z) { this.x = x; this.y = y; this.z = z; }
        public Vector3(float x, float y) { this.x = x; this.y = y; z = 0; }
        public static Vector3 zero => default; public static Vector3 one => default; public static Vector3 up => default; public static Vector3 down => default; public static Vector3 right => default; public static Vector3 forward => default;
        public float magnitude => 0; public Vector3 normalized => this; public float sqrMagnitude => 0;
        public static Vector3 operator +(Vector3 a, Vector3 b) => a; public static Vector3 operator -(Vector3 a, Vector3 b) => a; public static Vector3 operator -(Vector3 a) => a;
        public static Vector3 operator *(Vector3 a, float b) => a; public static Vector3 operator *(float b, Vector3 a) => a; public static Vector3 operator /(Vector3 a, float b) => a;
        public static bool operator ==(Vector3 a, Vector3 b) => true; public static bool operator !=(Vector3 a, Vector3 b) => false;
        public override bool Equals(object o) => true; public override int GetHashCode() => 0;
        public static float Dot(Vector3 a, Vector3 b) => 0; public static Vector3 Lerp(Vector3 a, Vector3 b, float t) => a; public static Vector3 Scale(Vector3 a, Vector3 b) => a;
        public static Vector3 Cross(Vector3 a, Vector3 b) => a; public static float Distance(Vector3 a, Vector3 b) => 0;
    }
    public struct Vector4 { public float x, y, z, w; public Vector4(float x, float y, float z, float w) { this.x = x; this.y = y; this.z = z; this.w = w; } public static implicit operator Vector4(Vector3 v) => default; }
    public struct Quaternion
    {
        public static Quaternion identity => default;
        public static Quaternion Euler(float x, float y, float z) => default; public static Quaternion Euler(Vector3 e) => default;
        public static Quaternion LookRotation(Vector3 f) => default; public static Quaternion LookRotation(Vector3 f, Vector3 u) => default;
        public static Quaternion FromToRotation(Vector3 a, Vector3 b) => default; public static Quaternion AngleAxis(float a, Vector3 axis) => default;
        public static Vector3 operator *(Quaternion q, Vector3 v) => v; public static Quaternion operator *(Quaternion a, Quaternion b) => a;
    }
    public struct Matrix4x4 { public static Matrix4x4 TRS(Vector3 p, Quaternion q, Vector3 s) => default; public static Matrix4x4 identity => default; }
    public struct Color
    {
        public float r, g, b, a;
        public Color(float r, float g, float b, float a) { this.r = r; this.g = g; this.b = b; this.a = a; }
        public Color(float r, float g, float b) { this.r = r; this.g = g; this.b = b; a = 1; }
        public static Color white => default; public static Color black => default; public static Color clear => default;
        public static Color Lerp(Color a, Color b, float t) => a;
        public static Color operator *(Color a, float b) => a;
    }
    public struct Rect { public float x, y, width, height; }
    public static class Mathf
    {
        public const float PI = 3.14159265f, Rad2Deg = 57.29578f, Deg2Rad = .01745329f;
        public static float Sin(float f) => 0; public static float Cos(float f) => 0; public static float Abs(float f) => 0; public static int Abs(int f) => 0;
        public static float Min(float a, float b) => 0; public static float Max(float a, float b) => 0; public static int Min(int a, int b) => 0; public static int Max(int a, int b) => 0;
        public static float Clamp(float v, float a, float b) => 0; public static int Clamp(int v, int a, int b) => 0; public static float Clamp01(float v) => 0;
        public static float Lerp(float a, float b, float t) => 0; public static float InverseLerp(float a, float b, float v) => 0; public static float SmoothStep(float a, float b, float t) => 0;
        public static float Exp(float f) => 0; public static float Pow(float f, float p) => 0; public static float Sqrt(float f) => 0; public static float MoveTowards(float c, float t, float d) => 0;
        public static float Round(float f) => 0; public static int RoundToInt(float f) => 0; public static float Floor(float f) => 0; public static int FloorToInt(float f) => 0; public static float Repeat(float t, float l) => 0;
        public static float Atan2(float y, float x) => 0; public static float Sign(float f) => 0; public static float PerlinNoise(float x, float y) => 0;
    }
    public static class Random
    {
        public static float value => 0; public static Vector3 insideUnitSphere => default; public static Vector2 insideUnitCircle => default;
        public static float Range(float a, float b) => 0; public static int Range(int a, int b) => 0;
    }
    public static class Time { public static float time, deltaTime, unscaledDeltaTime, timeScale, realtimeSinceStartup; public static int frameCount; }
    public enum LogType { Error, Assert, Warning, Log, Exception }
    public class WaitForEndOfFrame { }
    public static class Application { public delegate void LogCallback(string condition, string stackTrace, LogType type); public static event LogCallback logMessageReceived; public static int targetFrameRate; public static bool isMobilePlatform; public static RuntimePlatform platform; public static void ExternalCall(string s) { } }
    public enum RuntimePlatform { WebGLPlayer, WindowsEditor }
    public static class Debug { public static void Log(object o) { } public static void LogWarning(object o) { } public static void LogError(object o) { } }
    public static class PlayerPrefs
    {
        public static int GetInt(string k, int d = 0) => d; public static void SetInt(string k, int v) { }
        public static string GetString(string k, string d = "") => d; public static void SetString(string k, string v) { } public static void Save() { }
        public static bool HasKey(string k) => false;
    }
    public static class JsonUtility
    {
        public static string ToJson(object o) => ""; public static string ToJson(object o, bool pretty) => "";
        public static T FromJson<T>(string json) => default; public static void FromJsonOverwrite(string json, object o) { }
    }

    public class Object
    {
        public string name { get; set; }
        public static void Destroy(Object o) { } public static void DontDestroyOnLoad(Object o) { }
        public static T FindAnyObjectByType<T>() where T : Object => null;
        public static T[] FindObjectsByType<T>(FindObjectsSortMode m) where T : Object => null;
        public static T Instantiate<T>(T o) where T : Object => o;
        public static bool operator ==(Object a, Object b) => ReferenceEquals(a, b); public static bool operator !=(Object a, Object b) => !ReferenceEquals(a, b);
        public static implicit operator bool(Object o) => o != null;
        public override bool Equals(object o) => base.Equals(o); public override int GetHashCode() => 0;
    }
    public enum FindObjectsSortMode { None, InstanceID }
    public class Component : Object
    {
        public GameObject gameObject => null; public Transform transform => null; public string tag;
        public T GetComponent<T>() => default; public T AddComponent<T>() where T : Component => null;
    }
    public class Behaviour : Component { public bool enabled { get; set; } public bool isActiveAndEnabled => true; }
    public class MonoBehaviour : Behaviour
    {
        public Coroutine StartCoroutine(IEnumerator e) => null; public void Invoke(string m, float t) { }
    }
    public class Coroutine { }
    public class WaitForSeconds { public WaitForSeconds(float t) { } }
    public sealed class GameObject : Object
    {
        public GameObject() { } public GameObject(string name) { } public GameObject(string name, params Type[] components) { }
        public Transform transform => null; public bool activeSelf => true; public bool activeInHierarchy => true; public string tag { get; set; }
        public void SetActive(bool v) { }
        public T AddComponent<T>() where T : Component => null; public Component AddComponent(Type t) => null; public T GetComponent<T>() => default;
    }
    public class Transform : Component, IEnumerable
    {
        public Vector3 position, localPosition, localScale, localEulerAngles, eulerAngles, right, up, forward;
        public Quaternion rotation, localRotation;
        public Transform parent; public int childCount => 0;
        public void SetParent(Transform p) { } public void SetParent(Transform p, bool worldStays) { }
        public void LookAt(Vector3 p) { } public void LookAt(Vector3 p, Vector3 up) { }
        public Vector3 TransformPoint(Vector3 p) => p; public Vector3 TransformDirection(Vector3 p) => p; public Vector3 InverseTransformPoint(Vector3 p) => p;
        public Transform GetChild(int i) => null; public void Rotate(Vector3 e) { }
        public IEnumerator GetEnumerator() => null;
    }
    public sealed class RectTransform : Transform
    {
        public Vector2 anchorMin, anchorMax, anchoredPosition, sizeDelta, pivot, offsetMin, offsetMax; public Rect rect;
    }
    public enum CameraClearFlags { Skybox, SolidColor, Depth, Nothing }
    public sealed class Camera : Behaviour
    {
        public static Camera main => null;
        public CameraClearFlags clearFlags; public Color backgroundColor; public float nearClipPlane, farClipPlane, fieldOfView;
    }
    public enum LightType { Directional, Point, Spot }
    public enum LightShadows { None, Hard, Soft }
    public sealed class Light : Behaviour { public LightType type; public float intensity; public Color color; public LightShadows shadows; }
    public enum FogMode { Linear = 1, Exponential, ExponentialSquared }
    public static class RenderSettings
    {
        public static bool fog; public static FogMode fogMode; public static Color fogColor; public static float fogStartDistance, fogEndDistance, fogDensity;
        public static Rendering.AmbientMode ambientMode; public static Color ambientSkyColor, ambientEquatorColor, ambientGroundColor, ambientLight;
        public static Material skybox;
    }
    public static class DynamicGI { public static void UpdateEnvironment() { } }
    public class Shader : Object { public static Shader Find(string n) => null; public bool isSupported => true; public static int PropertyToID(string n) => 0; }
    public class Material : Object
    {
        public Material(Shader s) { } public Material(Material m) { }
        public Shader shader; public Color color; public bool enableInstancing; public int renderQueue;
        public void SetColor(string n, Color c) { } public void SetFloat(string n, float f) { } public void SetVector(string n, Vector4 v) { } public void SetInt(string n, int i) { }
        public float GetFloat(string n) => 0; public bool HasProperty(string n) => true; public void SetShaderPassEnabled(string pass, bool on) { }
        public void EnableKeyword(string k) { } public void DisableKeyword(string k) { }
    }
    public class Mesh : Object
    {
        public string name { get; set; }
        public void SetVertices(List<Vector3> v) { } public void SetNormals(List<Vector3> v) { } public void SetUVs(int ch, List<Vector2> v) { } public void SetTriangles(List<int> t, int sub) { }
        public void RecalculateBounds() { } public void RecalculateNormals() { }
    }
    public class MeshFilter : Component { public Mesh sharedMesh, mesh; }
    public class Renderer : Component { public Material sharedMaterial, material; public Rendering.ShadowCastingMode shadowCastingMode; public bool receiveShadows; public bool enabled; }
    public class MeshRenderer : Renderer { }
    public class Font : Object { }
    public class Texture : Object { }
    public static class Resources
    {
        public static T Load<T>(string path) where T : Object => null;
        public static T GetBuiltinResource<T>(string path) where T : Object => null;
    }
    public struct RenderParams { public RenderParams(Material m) { shadowCastingMode = default; receiveShadows = false; } public Rendering.ShadowCastingMode shadowCastingMode; public bool receiveShadows; }
    public static class Graphics
    {
        public static void RenderMeshInstanced(in RenderParams rp, Mesh mesh, int sub, Matrix4x4[] m, int count = -1, int start = 0) { }
        public static void RenderMesh(in RenderParams rp, Mesh mesh, int sub, Matrix4x4 m, Matrix4x4? prev = null) { }
    }
    public static class SystemInfo { public static bool supportsInstancing => true; }
    public static class StaticBatchingUtility { public static void Combine(GameObject root) { } }
    public static class Screen { public static int width, height; public static float dpi; }
    public static class AudioListener { public static float volume; public static bool pause; }
    public sealed class AudioClip : Object
    {
        public static AudioClip Create(string name, int lengthSamples, int channels, int frequency, bool stream) => null;
        public bool SetData(float[] data, int offset) => true; public float length => 0;
    }
    public sealed class AudioSource : Behaviour
    {
        public AudioClip clip; public bool loop, playOnAwake, isPlaying; public float volume, pitch;
        public void Play() { } public void Stop() { } public void PlayOneShot(AudioClip c) { } public void PlayOneShot(AudioClip c, float v) { }
    }
    public enum TextAnchor { UpperLeft, UpperCenter, UpperRight, MiddleLeft, MiddleCenter, MiddleRight, LowerLeft, LowerCenter, LowerRight }
    public enum FontStyle { Normal, Bold, Italic, BoldAndItalic }
    public enum HorizontalWrapMode { Wrap, Overflow }
    public enum VerticalWrapMode { Truncate, Overflow }
    public enum RenderMode { ScreenSpaceOverlay, ScreenSpaceCamera, WorldSpace }
    public sealed class Canvas : Behaviour { public RenderMode renderMode; public int sortingOrder; }
    public static class RectTransformUtility { public static bool RectangleContainsScreenPoint(RectTransform r, Vector2 p, Camera c) => false; }
}

namespace UnityEngine.Rendering
{
    public enum AmbientMode { Skybox, Trilight, Flat, Custom }
    public enum ShadowCastingMode { Off, On, TwoSided, ShadowsOnly }
    public class RenderPipelineAsset : Object { }
    public static class GraphicsSettings { public static RenderPipelineAsset currentRenderPipeline => null; public static RenderPipelineAsset defaultRenderPipeline; }
    public class VolumeParameter<T> { public T value; public void Override(T v) { } }
    public class ClampedFloatParameter : VolumeParameter<float> { }
    public class MinFloatParameter : VolumeParameter<float> { }
    public class ClampedIntParameter : VolumeParameter<int> { }
    public class VolumeComponent : ScriptableObject { public bool active; }
    public class VolumeProfile : ScriptableObject { public T Add<T>(bool overrides = false) where T : VolumeComponent => null; }
    public class Volume : MonoBehaviour { public bool isGlobal; public float priority, weight; public VolumeProfile profile; }
}

namespace UnityEngine
{
    public class ScriptableObject : Object { public static T CreateInstance<T>() where T : ScriptableObject => null; }
}

namespace UnityEngine.Rendering.Universal
{
    public enum AntialiasingMode { None, FastApproximateAntialiasing, SubpixelMorphologicalAntiAliasing, TemporalAntiAliasing }
    public enum BloomDownscaleMode { Half, Quarter }
    public class UniversalAdditionalCameraData : MonoBehaviour { public bool renderPostProcessing; public AntialiasingMode antialiasing; }
    public static class CameraExtensions { public static UniversalAdditionalCameraData GetUniversalAdditionalCameraData(this Camera c) => null; }
    public class UniversalRenderPipelineAsset : RenderPipelineAsset { public float renderScale { get; set; } }
    public class Bloom : VolumeComponent
    {
        public MinFloatParameter intensity, threshold; public ClampedFloatParameter scatter; public ClampedIntParameter maxIterations;
        public VolumeParameter<BloomDownscaleMode> downscale;
    }
    public class ColorAdjustments : VolumeComponent { public ClampedFloatParameter saturation, contrast; public MinFloatParameter postExposure; }
    public class Vignette : VolumeComponent { public ClampedFloatParameter intensity, smoothness; }
}

namespace UnityEngine.EventSystems { public class EventSystem : MonoBehaviour { public static EventSystem current => null; } public class UIBehaviour : MonoBehaviour { } }

namespace UnityEngine.UI
{
    public class BaseRaycaster : EventSystems.UIBehaviour { }
    public class GraphicRaycaster : BaseRaycaster { }
    public class Graphic : EventSystems.UIBehaviour { public Color color; public bool raycastTarget; public RectTransform rectTransform => null; }
    public class MaskableGraphic : Graphic { }
    public class Text : MaskableGraphic
    {
        public string text; public Font font; public int fontSize; public FontStyle fontStyle; public TextAnchor alignment;
        public HorizontalWrapMode horizontalOverflow; public VerticalWrapMode verticalOverflow; public bool supportRichText;
    }
    public class Image : MaskableGraphic { public Sprite sprite; }
    public class Sprite : Object { }
    public class Shadow : EventSystems.UIBehaviour { public Color effectColor; public Vector2 effectDistance; }
    public class Outline : Shadow { }
    public struct ColorBlock { public Color normalColor, highlightedColor, pressedColor, disabledColor; }
    public class Selectable : EventSystems.UIBehaviour { public bool interactable; public Graphic targetGraphic; public ColorBlock colors; }
    public class Button : Selectable
    {
        public class ButtonClickedEvent : Events.UnityEvent { }
        public ButtonClickedEvent onClick = new ButtonClickedEvent();
    }
    public class CanvasScaler : EventSystems.UIBehaviour
    {
        public enum ScaleMode { ConstantPixelSize, ScaleWithScreenSize, ConstantPhysicalSize }
        public ScaleMode uiScaleMode; public Vector2 referenceResolution; public float matchWidthOrHeight;
    }
}

namespace UnityEngine.Events
{
    public delegate void UnityAction();
    public class UnityEvent { public void AddListener(UnityAction a) { } public void RemoveAllListeners() { } }
}

namespace UnityEngine.InputSystem
{
    public class ButtonControl { public bool isPressed, wasPressedThisFrame, wasReleasedThisFrame; }
    public class Vector2Control { public Vector2 ReadValue() => default; }
    public class Pointer { public static Pointer current => null; public ButtonControl press; public Vector2Control position; }
    public class KeyControl : ButtonControl { }
    public class Keyboard
    {
        public static Keyboard current => null;
        public KeyControl spaceKey, upArrowKey, downArrowKey, leftArrowKey, rightArrowKey, escapeKey, enterKey;
    }
}
namespace UnityEngine.InputSystem.UI { public class InputSystemUIInputModule : EventSystems.MonoBehaviourBase { } }
namespace UnityEngine.EventSystems { public class MonoBehaviourBase : MonoBehaviour { } }
