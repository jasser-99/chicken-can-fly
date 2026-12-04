// When Pigs Fly plain look: the safe fallback when the toon or glow shader cannot run on a device.
// One pass, simple sun + ambient light worked out per vertex, instancing on. Our own shader.
// It keeps the toon shader's property names so the same code can set either one.
Shader "WhenPigsFly/Plain"
{
    Properties
    {
        [MainColor] _BaseColor ("Colour", Color) = (1,1,1,1)
        _Emission ("Self light", Float) = 0
        _UseVertexColor ("Use vertex colour", Float) = 0
        _OutlineWidth ("Outline width (unused)", Float) = 0
        _OutlineColor ("Outline colour (unused)", Color) = (0,0,0,1)
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" "Queue"="Geometry" }
        Pass
        {
            Name "Plain"
            Tags { "LightMode"="UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half _Emission;
                half _UseVertexColor;
                float _OutlineWidth;
                half4 _OutlineColor;
            CBUFFER_END
            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; half4 color : COLOR; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct Varyings { float4 positionCS : SV_POSITION; half3 light : TEXCOORD0; half4 color : COLOR; };

            Varyings vert (Attributes v)
            {
                Varyings o = (Varyings)0;
                UNITY_SETUP_INSTANCE_ID(v);
                o.positionCS = TransformObjectToHClip(v.positionOS.xyz);
                float3 n = TransformObjectToWorldNormal(v.normalOS);
                Light sun = GetMainLight();
                half ndl = saturate(dot(n, sun.direction));
                o.light = half3(0.45h, 0.47h, 0.55h) + sun.color * ndl * 0.65h;
                o.color = lerp(half4(1, 1, 1, 1), v.color, _UseVertexColor);
                return o;
            }

            half4 frag (Varyings i) : SV_Target
            {
                half3 c = _BaseColor.rgb * i.color.rgb;
                c *= lerp(i.light, half3(1, 1, 1), saturate(_Emission));
                return half4(c, 1);
            }
            ENDHLSL
        }
    }
}
