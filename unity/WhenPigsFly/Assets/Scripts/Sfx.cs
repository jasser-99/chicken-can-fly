// Sound made in code (no audio files): engine roar, wind that rises with speed, and short effects.
// Platform mute and system pause are handled by YouTube.cs through AudioListener.
using UnityEngine;

namespace WhenPigsFly
{
    public class Sfx : MonoBehaviour
    {
        const int Rate = 22050;
        AudioSource engine, wind, fx;
        AudioClip coin, boom, hit, launch, stage, perfect, whoosh, thunder, chapter, pop;
        float engineVol, windVol;

        public static Sfx Create()
        {
            var s = new GameObject("Sfx").AddComponent<Sfx>();
            s.engine = s.Loop(s.MakeNoise(1.5f, .08f, .5f), "Engine");
            s.wind = s.Loop(s.MakeNoise(2f, .35f, .2f), "Wind");
            s.fx = s.gameObject.AddComponent<AudioSource>(); s.fx.playOnAwake = false;
            s.coin = s.Tones(new[] { 1250f, 1870f }, .06f, .25f);
            s.perfect = s.Tones(new[] { 660f, 880f, 1320f }, .09f, .3f);
            s.chapter = s.Tones(new[] { 523f, 659f, 784f, 1047f }, .12f, .25f);
            s.boom = s.Burst(1.3f, .05f, .9f, 60);
            s.hit = s.Burst(.35f, .2f, .7f, 200);
            s.launch = s.Burst(.8f, .12f, .8f, 120);
            s.stage = s.Burst(.2f, .5f, .4f, 300);
            s.whoosh = s.Burst(.5f, .6f, .35f, 0);
            s.thunder = s.Burst(1.6f, .03f, .9f, 40);
            s.pop = s.Burst(.1f, .9f, .5f, 520);
            return s;
        }

        AudioSource Loop(AudioClip c, string n)
        {
            var a = gameObject.AddComponent<AudioSource>(); a.clip = c; a.loop = true; a.volume = 0; a.playOnAwake = false; a.Play(); return a;
        }

        /// <summary>Looping filtered noise: lp = how much high pitch passes (0..1), rumble = low hum mixed in.</summary>
        AudioClip MakeNoise(float seconds, float lp, float rumble)
        {
            int n = (int)(Rate * seconds); var d = new float[n]; float y = 0, y2 = 0;
            for (int i = 0; i < n; i++)
            {
                float w = Random.value * 2 - 1; y += (w - y) * lp; y2 += (y - y2) * lp;
                float hum = Mathf.Sin(i * 2 * Mathf.PI * 55f / Rate) * .5f + Mathf.Sin(i * 2 * Mathf.PI * 110f / Rate) * .25f;
                d[i] = Mathf.Clamp(y2 * 2.2f + hum * rumble, -1, 1) * .6f;
            }
            // crossfade the ends so the loop does not click
            int fade = Rate / 20; for (int i = 0; i < fade; i++) { float k = i / (float)fade; d[i] = d[i] * k + d[n - fade + i] * (1 - k); }
            var c = AudioClip.Create("noise", n - fade, 1, Rate, false); var cut = new float[n - fade]; System.Array.Copy(d, cut, n - fade); c.SetData(cut, 0); return c;
        }

        AudioClip Tones(float[] freqs, float each, float vol)
        {
            int per = (int)(Rate * each), n = per * freqs.Length; var d = new float[n];
            for (int k = 0; k < freqs.Length; k++) for (int i = 0; i < per; i++)
            {
                float env = Mathf.Exp(-i / (float)per * 4f);
                d[k * per + i] = (Mathf.Sin(i * 2 * Mathf.PI * freqs[k] / Rate) > 0 ? 1 : -1) * env * vol;
            }
            var c = AudioClip.Create("tones", n, 1, Rate, false); c.SetData(d, 0); return c;
        }

        /// <summary>Noise burst with decay; lp = brightness, tone = optional low sine (Hz) for body.</summary>
        AudioClip Burst(float seconds, float lp, float vol, float tone)
        {
            int n = (int)(Rate * seconds); var d = new float[n]; float y = 0;
            for (int i = 0; i < n; i++)
            {
                float env = Mathf.Exp(-i / (float)n * 5f), w = Random.value * 2 - 1; y += (w - y) * lp;
                float body = tone > 0 ? Mathf.Sin(i * 2 * Mathf.PI * tone * (1 - .5f * i / n) / Rate) * .6f : 0;
                d[i] = Mathf.Clamp((y * 2f + body) * env * vol, -1, 1);
            }
            var c = AudioClip.Create("burst", n, 1, Rate, false); c.SetData(d, 0); return c;
        }

        /// <summary>Restart the loops after the first tap: iPhone browsers can drop sounds started before the player touched the page.</summary>
        public void Wake()
        {
            if (!engine.isPlaying) engine.Play();
            if (!wind.isPlaying) wind.Play();
        }

        /// <summary>Per frame: engine on/off, speed (m/s) and air density (wind fades in thin air).</summary>
        public void SetFlight(bool thrust, float speed, float rho)
        {
            engineVol = Mathf.MoveTowards(engineVol, thrust ? .55f : 0, Time.deltaTime * 4);
            windVol = Mathf.MoveTowards(windVol, Mathf.Min(.5f, speed * speed * rho / 22000f), Time.deltaTime * 2);
            // smooth wobble instead of a new random pitch every frame; skip writes while silent
            if (engineVol > .001f || engine.volume > 0) { engine.volume = engineVol; engine.pitch = .9f + Mathf.Min(.25f, speed * .0012f) + Mathf.Sin(Time.time * 18f) * .02f; }
            if (windVol > .001f || wind.volume > 0) { wind.volume = windVol; wind.pitch = .7f + Mathf.Min(1.3f, speed / 200f); }
        }

        public void Play(string name, float vol = 1f)
        {
            AudioClip c = null;
            switch (name)
            {
                case "coin": c = coin; break; case "boom": c = boom; break; case "hit": c = hit; break; case "launch": c = launch; break;
                case "stage": c = stage; break; case "perfect": c = perfect; break; case "whoosh": c = whoosh; break; case "thunder": c = thunder; break;
                case "chapter": c = chapter; break; case "pop": c = pop; break;
            }
            if (c != null) fx.PlayOneShot(c, vol);
        }
    }
}
