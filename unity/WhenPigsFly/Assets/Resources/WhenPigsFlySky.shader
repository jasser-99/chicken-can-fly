// When Pigs Fly sky dome (our own shader). One inverted sphere around the camera draws everything far away:
// sky that fades from day blue to black, sun glow, the curved Earth below the horizon (continents, clouds,
// atmosphere edge), stars, aurora and the Moon. The Earth is stylised (radius 250 km) so the curve shows.
// Drawn after the opaque objects at the far depth, so pixels hidden behind the ground, clouds and craft are skipped.
// Colours below are written as sRGB and converted once at the end when the project uses Linear colour.
Shader "WhenPigsFly/Sky"
{
    Properties
    {
        _Alt ("Altitude (m)", Float) = 0
        _K ("Altitude / space", Float) = 0
        _Storm ("Storm", Float) = 0
        _Aurora ("Aurora", Float) = 0
        _SunDir ("Sun direction", Vector) = (-0.45,0.72,-0.53,0)
        _MoonDir ("Moon direction", Vector) = (0.32,0.4,-0.86,0)
        _MoonSize ("Moon size", Float) = 0.03
    }
    SubShader
    {
        Tags { "RenderType"="Background" "Queue"="AlphaTest+49" "RenderPipeline"="UniversalPipeline" "PreviewType"="Skybox" }
        Pass
        {
            Name "Sky"
            Tags { "LightMode"="UniversalForward" }
            Cull Front
            ZWrite Off
            ZTest LEqual
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            CBUFFER_START(UnityPerMaterial)
                float _Alt;
                float _K;
                float _Storm;
                float _Aurora;
                float4 _SunDir;
                float4 _MoonDir;
                float _MoonSize;
            CBUFFER_END
            struct Attributes { float4 positionOS : POSITION; };
            struct Varyings { float4 positionCS : SV_POSITION; float3 dir : TEXCOORD0; };

            Varyings vert (Attributes v)
            {
                Varyings o;
                o.positionCS = TransformObjectToHClip(v.positionOS.xyz);
                // push the dome onto the far plane: it only fills pixels nothing else covered
                #if UNITY_REVERSED_Z
                    o.positionCS.z = o.positionCS.w * 1e-5;
                #else
                    o.positionCS.z = o.positionCS.w * 0.99999;
                #endif
                o.dir = v.positionOS.xyz;   // the dome is never rotated, so object space = world directions
                return o;
            }

            float hash3(float3 p) { p = frac(p * 0.3183099 + 0.1); p *= 17.0; return frac(p.x * p.y * p.z * (p.x + p.y + p.z)); }
            float noise3(float3 x)
            {
                float3 i = floor(x), f = frac(x); f = f * f * (3.0 - 2.0 * f);
                return lerp(lerp(lerp(hash3(i), hash3(i + float3(1,0,0)), f.x), lerp(hash3(i + float3(0,1,0)), hash3(i + float3(1,1,0)), f.x), f.y),
                            lerp(lerp(hash3(i + float3(0,0,1)), hash3(i + float3(1,0,1)), f.x), lerp(hash3(i + float3(0,1,1)), hash3(i + float3(1,1,1)), f.x), f.y), f.z);
            }
            float fbm(float3 p) { return noise3(p) * 0.55 + noise3(p * 2.1) * 0.28 + noise3(p * 4.3) * 0.17; }
            // sRGB to linear (fast fit); values above 1 (sun, bright glow) pass through for bloom
            float3 toLinear(float3 c) { float3 s = saturate(c); return s * (s * (s * 0.305306011 + 0.682171111) + 0.012522878) + max(c - 1.0, 0.0); }

            half4 frag (Varyings i) : SV_Target
            {
                float3 d = normalize(i.dir);
                float k = _K;
                const float R = 250000.0;
                float h = max(0.0, _Alt);
                float c = R / (R + h);
                float horizonY = -sqrt(max(0.0, 1.0 - c * c));          // the Earth's edge drops below level as you climb
                float3 sun = normalize(_SunDir.xyz);

                float3 hor = lerp(float3(0.72, 0.88, 1.0), float3(0.42, 0.62, 0.98), smoothstep(0.2, 0.7, k));
                hor = lerp(hor, float3(0.1, 0.25, 0.6), smoothstep(0.7, 1.0, k));
                float3 col;
                if (d.y < horizonY)
                {
                    // the Earth below the horizon (the sky above is not worked out here)
                    float depth = saturate((horizonY - d.y) * 6.0);
                    float3 p = d * 3.0 + float3(0.0, 0.0, 1.7);
                    float land = smoothstep(0.47, 0.53, fbm(p * 2.2));
                    float3 ground = lerp(float3(0.11, 0.38, 0.72), lerp(float3(0.31, 0.62, 0.24), float3(0.55, 0.5, 0.32), fbm(p * 7.0)), land);
                    float cloud = smoothstep(0.55, 0.75, fbm(p * 4.0 + float3(_Time.y * 0.004, 0, 0)));
                    ground = lerp(ground, float3(0.95, 0.97, 1.0), cloud * 0.8);
                    ground *= 0.55 + 0.45 * saturate(dot(float3(0, 1, 0), sun) + 0.3);
                    float haze = 1.0 - depth;
                    ground = lerp(ground, hor, haze * 0.75);
                    col = ground;
                }
                else
                {
                    float3 zen = lerp(float3(0.24, 0.52, 0.96), float3(0.06, 0.16, 0.45), smoothstep(0.15, 0.55, k));
                    zen = lerp(zen, float3(0.005, 0.008, 0.03), smoothstep(0.45, 0.95, k));
                    float t = saturate((d.y - horizonY) / (1.0 - horizonY));
                    col = lerp(hor, zen, pow(max(t, 1e-4), 0.55));
                    float s = max(dot(d, sun), 1e-4);
                    col += float3(1.0, 0.93, 0.75) * (pow(s, 900.0) * 4.0 + pow(s, 60.0) * 0.35 * (1.0 - 0.4 * k) + pow(s, 8.0) * 0.12 * (1.0 - k));
                    // stars once the sky is dark
                    float3 sp = floor(d * 420.0);
                    float star = step(0.9965, hash3(sp)) * smoothstep(0.3, 0.85, k) * step(horizonY, d.y);
                    col += star * (0.7 + 0.3 * hash3(sp + 7.0));
                    // aurora curtains
                    float ab = smoothstep(0.08, 0.2, d.y - horizonY) * smoothstep(0.55, 0.25, d.y - horizonY) * smoothstep(-0.2, 0.4, -d.z);
                    float wave = 0.5 + 0.5 * sin(atan2(d.x, -d.z) * 18.0 + _Time.y * 0.8 + sin(d.x * 9.0 + _Time.y * 0.3) * 2.0);
                    col += lerp(float3(0.1, 1.0, 0.45), float3(0.65, 0.3, 1.0), saturate((d.y - horizonY) * 2.5)) * ab * wave * _Aurora * 0.55;
                    // the Moon
                    float3 md = normalize(_MoonDir.xyz);
                    float mc = dot(d, md);
                    if (mc > cos(_MoonSize))
                    {
                        float3 q = normalize(d - md * mc);
                        float edge = saturate((mc - cos(_MoonSize)) / max(1e-5, 1.0 - cos(_MoonSize)));
                        float crater = fbm(d * 160.0);
                        float lit = 0.55 + 0.45 * saturate(dot(q, sun) + 0.6);
                        float3 moonC = float3(0.82, 0.82, 0.8) * (0.75 + 0.35 * crater) * lit;
                        col = lerp(col, moonC, smoothstep(0.0, 0.08, edge) * (0.55 + 0.45 * smoothstep(0.1, 0.5, k)));
                    }
                    // storm darkening
                    col = lerp(col, float3(0.32, 0.35, 0.42), _Storm * 0.7);
                }
                // glowing atmosphere edge
                float lx = (d.y - horizonY) * 45.0;                       // squared by hand: pow() of a negative is NaN on some GPUs
                float limb = exp(-lx * lx) * smoothstep(0.08, 0.6, k);
                col += float3(0.35, 0.6, 1.0) * limb * 0.9;
                #ifndef UNITY_COLORSPACE_GAMMA
                    col = toLinear(col);
                #endif
                return half4(col, 1);
            }
            ENDHLSL
        }
    }
}
