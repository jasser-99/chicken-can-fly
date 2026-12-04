// When Pigs Fly glow: unlit additive colour for flames, sparks, speed streaks and lightning. Our own shader.
// _Radial = 1 fades quads to a soft round spot; 0 keeps the mesh flat (spheres, stretched boxes).
Shader "WhenPigsFly/Glow"
{
    Properties
    {
        _BaseColor ("Colour", Color) = (1,0.6,0.2,1)
        _Intensity ("Intensity", Float) = 1
        _Radial ("Soft round spot", Float) = 0
        _UseVertexColor ("Use vertex colour", Float) = 0
    }
    SubShader
    {
        Tags { "RenderType"="Transparent" "Queue"="Transparent" "RenderPipeline"="UniversalPipeline" "IgnoreProjector"="True" }
        Pass
        {
            Name "Glow"
            Tags { "LightMode"="UniversalForward" }
            Blend One One
            ZWrite Off
            Cull Off
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half _Intensity;
                half _Radial;
                half _UseVertexColor;
            CBUFFER_END
            struct Attributes { float4 positionOS : POSITION; float2 uv : TEXCOORD0; half4 color : COLOR; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct Varyings { float4 positionCS : SV_POSITION; float2 uv : TEXCOORD0; half4 color : COLOR; UNITY_VERTEX_OUTPUT_INSTANCE_ID };
            Varyings vert (Attributes v)
            {
                Varyings o = (Varyings)0;
                UNITY_SETUP_INSTANCE_ID(v);
                UNITY_TRANSFER_INSTANCE_ID(v, o);
                o.positionCS = TransformObjectToHClip(v.positionOS.xyz);
                o.uv = v.uv;
                o.color = v.color;
                return o;
            }
            half4 frag (Varyings i) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(i);
                half3 c = _BaseColor.rgb * lerp(half3(1, 1, 1), i.color.rgb, _UseVertexColor) * _Intensity;
                half r = length(i.uv - 0.5h) * 2.0h;
                half a = lerp(1.0h, saturate(1.0h - r * r), _Radial);
                return half4(c * a, 1);
            }
            ENDHLSL
        }
    }
}
