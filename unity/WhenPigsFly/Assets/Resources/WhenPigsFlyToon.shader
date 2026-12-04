// When Pigs Fly toon look for URP: three-band cel shading, cool shade tint, rim light, and a black comic outline
// (back-face shell pushed out along normals by a roughly constant on-screen width). Our own shader.
Shader "WhenPigsFly/Toon"
{
    Properties
    {
        _BaseColor ("Colour", Color) = (1,1,1,1)
        _ShadeColor ("Shade tint", Color) = (0.6,0.64,0.8,1)
        _RimColor ("Rim light", Color) = (0.75,0.85,1,1)
        _RimStrength ("Rim strength", Float) = 0.35
        _Emission ("Self light", Float) = 0
        _UseVertexColor ("Use vertex colour (particles)", Float) = 0
        _OutlineWidth ("Outline width", Float) = 0.0045
        _OutlineColor ("Outline colour", Color) = (0.12,0.14,0.19,1)
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" "Queue"="Geometry" }

        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
        CBUFFER_START(UnityPerMaterial)
            half4 _BaseColor;
            half4 _ShadeColor;
            half4 _RimColor;
            half _RimStrength;
            half _Emission;
            half _UseVertexColor;
            float _OutlineWidth;
            half4 _OutlineColor;
        CBUFFER_END
        ENDHLSL

        Pass
        {
            Name "ToonLit"
            Tags { "LightMode"="UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #pragma multi_compile_fog

            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; half4 color : COLOR; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 normalWS : TEXCOORD0;
                float3 viewWS : TEXCOORD1;
                half fog : TEXCOORD2;
                half4 color : COLOR;
                UNITY_VERTEX_OUTPUT_INSTANCE_ID
            };

            Varyings vert (Attributes v)
            {
                Varyings o = (Varyings)0;
                UNITY_SETUP_INSTANCE_ID(v);
                UNITY_TRANSFER_INSTANCE_ID(v, o);
                VertexPositionInputs p = GetVertexPositionInputs(v.positionOS.xyz);
                o.positionCS = p.positionCS;
                o.normalWS = TransformObjectToWorldNormal(v.normalOS);
                o.viewWS = GetWorldSpaceViewDir(p.positionWS);
                o.fog = ComputeFogFactor(p.positionCS.z);
                o.color = v.color;
                return o;
            }

            half4 frag (Varyings i) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(i);
                Light l = GetMainLight();
                float3 n = normalize(i.normalWS);
                half nl = dot(n, l.direction);
                half3 lit = half3(1, 1, 1), mid = lerp(_ShadeColor.rgb, lit, 0.55h);
                half3 band = nl > 0.3h ? lit : (nl > -0.15h ? mid : _ShadeColor.rgb);
                half3 baseC = _BaseColor.rgb * lerp(half3(1, 1, 1), i.color.rgb, _UseVertexColor);
                half3 col = baseC * band * (l.color * 0.75h + SampleSH(n) * 0.55h);
                half r1 = 1.0h - saturate(dot(n, normalize(i.viewWS)));
                half rim = r1 * r1 * r1;                                  // no pow(): pow(0, y) can give NaN on some GPUs
                col += _RimColor.rgb * rim * _RimStrength + baseC * _Emission;
                col = MixFog(col, i.fog);
                return half4(col, 1);
            }
            ENDHLSL
        }

        Pass
        {
            Name "Outline"
            Tags { "LightMode"="SRPDefaultUnlit" }
            Cull Front
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #pragma multi_compile_fog

            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct Varyings { float4 positionCS : SV_POSITION; half fog : TEXCOORD0; UNITY_VERTEX_OUTPUT_INSTANCE_ID };

            Varyings vert (Attributes v)
            {
                Varyings o = (Varyings)0;
                UNITY_SETUP_INSTANCE_ID(v);
                UNITY_TRANSFER_INSTANCE_ID(v, o);
                float3 posWS = TransformObjectToWorld(v.positionOS.xyz);
                float3 posVS = TransformWorldToView(posWS);
                float3 nVS = normalize(TransformWorldToViewDir(TransformObjectToWorldNormal(v.normalOS)));
                float d = max(0.01, -posVS.z);
                posVS += nVS * d * _OutlineWidth * saturate(90.0 / d);   // constant width on screen, thinner far away
                o.positionCS = TransformWViewToHClip(posVS);
                o.fog = ComputeFogFactor(o.positionCS.z);
                return o;
            }

            half4 frag (Varyings i) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(i);
                // no clip(): materials without an outline switch this pass off (Looks.Toon), which keeps phone GPUs' hidden-surface removal working
                return half4(MixFog(_OutlineColor.rgb, i.fog), 1);
            }
            ENDHLSL
        }
    }
}
