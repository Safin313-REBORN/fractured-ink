import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { PlatformBox, physicsState } from '../core/PhysicsState';

const WIND_DIR = new THREE.Vector2(0.86, 0.51);
const SUN_DIR = new THREE.Vector3(0.76, 0.16, -0.63).normalize();

const MIST_VERT = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MIST_FRAG = `
  uniform float uTime;
  uniform float uSciFiMix;
  uniform float uDensity;
  uniform float uFogBaseHeight;
  uniform float uHeightFalloff;
  uniform vec2 uWindDir;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = p * 2.03 + vec2(13.7, 9.2);
      amp *= 0.48;
    }
    return v;
  }

  void main() {
    // Soft radial mask so plane boundaries are never visible from any angle
    float edgeFade = smoothstep(0.5, 0.14, length(vUv - 0.5));
    if (edgeFade < 0.004) discard;

    // Height-based attenuation: pools thick near ground (0m - 4m) and thins skyward
    float heightAtten = exp(-max(0.0, vWorldPos.y - uFogBaseHeight) * uHeightFalloff);

    // Camera proximity fade so foreground PBR textures & hero silhouette stay crisp
    float camDist = distance(cameraPosition, vWorldPos);
    float fgFade = smoothstep(2.4, 7.2, camDist);

    // Wind-aligned scrolling 2D fBm mist wisps
    vec2 uvA = vWorldPos.xz * 0.068 - uWindDir * (uTime * 0.16);
    vec2 uvB = vWorldPos.xz * 0.125 - uWindDir * (uTime * 0.24) + vec2(4.3, -2.1);
    float n = fbm(uvA) * 0.65 + fbm(uvB) * 0.35;
    float wisps = smoothstep(0.24, 0.84, n);

    // Directional sun in-scattering: warm dusk amber toward sun, cool twilight indigo away
    vec3 viewDir = normalize(vWorldPos - cameraPosition);
    float sunScatter = pow(max(0.0001, dot(viewDir, uSunDir)), 3.0);

    vec3 fanCool = vec3(0.110, 0.141, 0.251); // #1c2440 twilight indigo
    vec3 fanWarm = vec3(1.000, 0.557, 0.325); // #ff8e53 dusk amber
    vec3 fanCol = mix(fanCool, fanWarm, sunScatter * 0.72 + 0.10);

    vec3 sciCool = vec3(0.086, 0.125, 0.235); // neon-indigo urban haze
    vec3 sciCyan = vec3(0.102, 0.450, 0.580); // distant cyan city scatter
    vec3 sciWarm = vec3(0.950, 0.520, 0.290); // warm amber streetlamp horizon glow
    vec3 sciCol = mix(sciCool, mix(sciCyan, sciWarm, sunScatter), 0.38 + sunScatter * 0.48);

    vec3 col = mix(fanCol, sciCol, uSciFiMix);
    float alpha = edgeFade * heightAtten * fgFade * wisps * uDensity;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.46));
  }
`;

const GODRAY_VERT = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GODRAY_FRAG = `
  uniform float uTime;
  uniform float uSciFiMix;
  uniform float uIntensity;
  uniform vec3 uColorFan;
  uniform vec3 uColorSci;
  uniform float uSeed;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    // Fresnel soft edge falloff so cone silhouettes never show hard edges
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(max(0.0001, abs(dot(viewDir, normalize(vWorldNormal)))), 2.2);

    // Smooth fade along shaft top & bottom so ends never clip abruptly
    float longFade = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.62, vUv.y);

    // Smooth camera proximity fade when walking directly through a beam
    float camDist = distance(cameraPosition, vWorldPos);
    float camFade = smoothstep(2.8, 7.8, camDist);

    // Subtle scrolling dust-ray streak shimmer inside the volumetric shaft
    float streakA = sin(vUv.x * 18.8495 + uSeed * 3.1 + uTime * 0.22) * 0.5 + 0.5;
    float streakB = sin(vUv.y * 9.5 + uTime * 0.55 + uSeed * 1.7) * 0.5 + 0.5;
    float shimmer = 0.68 + 0.22 * streakA + 0.10 * streakB;

    vec3 col = mix(uColorFan, uColorSci, uSciFiMix);
    float alpha = fresnel * longFade * camFade * shimmer * uIntensity;
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col * (0.95 + 0.35 * shimmer), alpha);
  }
`;

interface MistLayerDef {
  id: string;
  pos: [number, number, number];
  size: [number, number];
  rotY: number;
  baseHeight: number;
  falloff: number;
  density: number;
  tier: 'high' | 'medium';
}

interface GodRayDef {
  id: string;
  pos: [number, number, number];
  topR: number;
  botR: number;
  height: number;
  rot: [number, number, number];
  seed: number;
  intensity: number;
  colorFan: string;
  colorSci: string;
  tier: 'high' | 'medium';
}

/**
 * Lightweight 60 FPS Single-Pass Volumetric Atmosphere:
 *   1. Height-attenuated drifting ground mist planes with wind-aligned fBm noise & sun in-scattering
 *   2. Angled Fresnel-faded additive volumetric light shafts (god rays) filtering through trees & towers
 *   3. Respects Settings.volumetricFog ('high' | 'medium' | 'off') & seamlessly crossfades on Tab shift!
 */
export const VolumetricAtmosphere: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const volumetricFog = usePhaseShiftStore((s) => s.settings.volumetricFog);
  const mixRef = useRef(0.5);

  const mistLayers = useMemo<MistLayerDef[]>(() => {
    const out: MistLayerDef[] = [];

    // 1. Low-lying valley floor volumetric mist banks (y = -5.4..-2.4)
    const valleySpots: Array<[number, number, number, number, number, 'high' | 'medium']> = [
      [-6, -4.6, -12, 46, 36, 'medium'],
      [18, -4.2, -16, 56, 40, 'medium'],
      [44, -4.4, -14, 52, 38, 'high'],
      [12, -2.5, -22, 64, 44, 'high'],
      [34, -2.3, -24, 62, 42, 'high'],
      [22, -5.2, 8, 54, 34, 'medium'],
    ];
    valleySpots.forEach(([x, y, z, w, d, tier], i) => {
      out.push({
        id: `valley-mist-${i}`,
        pos: [x, y, z],
        size: [w, d],
        rotY: i * 0.45,
        baseHeight: -5.8,
        falloff: 0.24,
        density: i < 3 ? 0.36 : 0.28,
        tier,
      });
    });

    // 2. Thin drifting ground mist wisps hovering 0.35m - 1.45m over active solid decks
    let seq = 0;
    for (const p of platforms) {
      if (p.kind !== 'solid' || p.size[0] < 3.6) continue;
      const topY = p.pos[1] + p.size[1] * 0.5;
      out.push({
        id: `deck-mist-low-${p.id}`,
        pos: [p.pos[0], topY + 0.42, p.pos[2]],
        size: [p.size[0] * 1.45, p.size[2] * 2.2],
        rotY: (seq % 3 - 1) * 0.08,
        baseHeight: topY,
        falloff: 0.72,
        density: 0.20,
        tier: seq % 2 === 0 ? 'medium' : 'high',
      });
      if (seq % 2 === 0) {
        out.push({
          id: `deck-mist-mid-${p.id}`,
          pos: [p.pos[0] + 0.8, topY + 1.25, p.pos[2] - 0.6],
          size: [p.size[0] * 1.25, p.size[2] * 1.9],
          rotY: 0.14,
          baseHeight: topY,
          falloff: 0.65,
          density: 0.11,
          tier: 'high',
        });
      }
      seq++;
    }

    return out;
  }, [platforms]);

  const godRays = useMemo<GodRayDef[]>(
    () => [
      { id: 'ray-0', pos: [-4, 8.8, -6.2], topR: 1.15, botR: 4.1, height: 26, rot: [0.14, 0, -0.44], seed: 1.1, intensity: 0.14, colorFan: '#ffaa66', colorSci: '#4fd8eb', tier: 'medium' },
      { id: 'ray-1', pos: [5.5, 9.5, -8.0], topR: 1.35, botR: 4.8, height: 28, rot: [0.16, 0, -0.46], seed: 2.3, intensity: 0.16, colorFan: '#ff944d', colorSci: '#38bdf8', tier: 'medium' },
      { id: 'ray-2', pos: [14.5, 8.6, -6.8], topR: 1.2, botR: 4.3, height: 26, rot: [0.12, 0, -0.42], seed: 3.7, intensity: 0.13, colorFan: '#ffb978', colorSci: '#ff9c54', tier: 'high' },
      { id: 'ray-3', pos: [23.5, 9.4, -7.8], topR: 1.4, botR: 5.0, height: 29, rot: [0.15, 0, -0.45], seed: 4.9, intensity: 0.15, colorFan: '#ff9b59', colorSci: '#22d3ee', tier: 'medium' },
      { id: 'ray-4', pos: [33.0, 9.0, -6.5], topR: 1.25, botR: 4.4, height: 27, rot: [0.13, 0, -0.43], seed: 6.2, intensity: 0.13, colorFan: '#ffaa66', colorSci: '#ff9e5e', tier: 'high' },
      { id: 'ray-5', pos: [42.0, 9.6, -8.4], topR: 1.45, botR: 5.1, height: 29, rot: [0.16, 0, -0.46], seed: 7.4, intensity: 0.15, colorFan: '#ff9652', colorSci: '#38bdf8', tier: 'medium' },
      { id: 'ray-6', pos: [52.0, 9.0, -7.2], topR: 1.3, botR: 4.6, height: 27, rot: [0.14, 0, -0.44], seed: 8.8, intensity: 0.13, colorFan: '#ffb573', colorSci: '#22d3ee', tier: 'high' },
      { id: 'ray-7', pos: [10.0, 10.6, -15.5], topR: 2.1, botR: 6.8, height: 32, rot: [0.18, 0, -0.48], seed: 10.1, intensity: 0.11, colorFan: '#ff8e53', colorSci: '#5ce1e6', tier: 'high' },
    ],
    []
  );

  const mistMaterials = useMemo(() => {
    return mistLayers.map(
      (m) =>
        new THREE.ShaderMaterial({
          vertexShader: MIST_VERT,
          fragmentShader: MIST_FRAG,
          uniforms: {
            uTime: { value: 0 },
            uSciFiMix: { value: 0.5 },
            uDensity: { value: m.density },
            uFogBaseHeight: { value: m.baseHeight },
            uHeightFalloff: { value: m.falloff },
            uWindDir: { value: WIND_DIR },
            uSunDir: { value: SUN_DIR },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
    );
  }, [mistLayers]);

  const rayMaterials = useMemo(() => {
    return godRays.map(
      (r) =>
        new THREE.ShaderMaterial({
          vertexShader: GODRAY_VERT,
          fragmentShader: GODRAY_FRAG,
          uniforms: {
            uTime: { value: 0 },
            uSciFiMix: { value: 0.5 },
            uIntensity: { value: r.intensity },
            uColorFan: { value: new THREE.Color(r.colorFan) },
            uColorSci: { value: new THREE.Color(r.colorSci) },
            uSeed: { value: r.seed },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
    );
  }, [godRays]);

  useEffect(() => {
    return () => {
      mistMaterials.forEach((mat) => mat.dispose());
      rayMaterials.forEach((mat) => mat.dispose());
    };
  }, [mistMaterials, rayMaterials]);

  useFrame((_, rawDt) => {
    const mode = usePhaseShiftStore.getState().settings.volumetricFog;
    if (mode === 'off') return;
    const dt = Math.min(0.05, rawDt);
    const curReality = usePhaseShiftStore.getState().reality;
    const targetMix = curReality === 'SCIFI' ? 1.0 : curReality === 'SYNC' ? 0.45 : 0.0;
    mixRef.current += (targetMix - mixRef.current) * (1 - Math.exp(-5.0 * dt));

    const t = physicsState.time;
    const densityScale = mode === 'medium' ? 0.72 : 1.0;

    for (let i = 0; i < mistMaterials.length; i++) {
      const mat = mistMaterials[i];
      mat.uniforms.uTime.value = t;
      mat.uniforms.uSciFiMix.value = mixRef.current;
      mat.uniforms.uDensity.value = mistLayers[i].density * densityScale;
    }

    const rayScale = mode === 'medium' ? 0.8 : 1.0;
    for (let i = 0; i < rayMaterials.length; i++) {
      const mat = rayMaterials[i];
      mat.uniforms.uTime.value = t;
      mat.uniforms.uSciFiMix.value = mixRef.current;
      mat.uniforms.uIntensity.value = godRays[i].intensity * rayScale;
    }
  });

  if (volumetricFog === 'off') return null;
  const isHigh = volumetricFog === 'high';

  return (
    <group>
      {/* Height-Attenuated Drifting Ground Mist Layers */}
      {mistLayers.map((m, i) => {
        if (!isHigh && m.tier === 'high') return null;
        return (
          <mesh
            key={m.id}
            position={m.pos}
            rotation={[-Math.PI / 2, 0, m.rotY]}
            material={mistMaterials[i]}
            renderOrder={2}
          >
            <planeGeometry args={m.size} />
          </mesh>
        );
      })}

      {/* Angled Volumetric Light Shafts (God Rays) */}
      {godRays.map((r, i) => {
        if (!isHigh && r.tier === 'high') return null;
        return (
          <mesh
            key={r.id}
            position={r.pos}
            rotation={r.rot}
            material={rayMaterials[i]}
            renderOrder={3}
          >
            <cylinderGeometry args={[r.topR, r.botR, r.height, 20, 1, true]} />
          </mesh>
        );
      })}
    </group>
  );
};
