import React, { useMemo, useRef } from 'react';
import { Cloud, Clouds, Stars } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';
import { CLOUD_TEXTURE_URL } from './PBRTextureLoader';

const DUSK_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DUSK_FRAG = `
  uniform float uSciFiMix;
  uniform float uTime;
  uniform vec3 uFogColor;
  varying vec3 vDir;

  void main() {
    float h = clamp(vDir.y, -0.25, 1.0);

    // Core twilight gradient: burnt-orange horizon -> dusty rose/violet mid -> deep twilight indigo zenith
    vec3 horizonOrange = vec3(1.0, 0.494, 0.278);     // #ff7e47
    vec3 midViolet     = vec3(0.420, 0.298, 0.478);   // #6b4c7a
    vec3 zenithIndigo  = vec3(0.075, 0.098, 0.212);   // #131936

    // Slightly cooler violet-teal bias in Sci-Fi while keeping the warm dusk afterglow
    vec3 sciHorizon = vec3(0.56, 0.30, 0.38);
    vec3 sciMid     = vec3(0.20, 0.20, 0.36);
    vec3 sciZenith  = vec3(0.045, 0.068, 0.16);

    vec3 hCol = mix(horizonOrange, sciHorizon, uSciFiMix * 0.55);
    vec3 mCol = mix(midViolet, sciMid, uSciFiMix * 0.55);
    vec3 zCol = mix(zenithIndigo, sciZenith, uSciFiMix * 0.55);

    vec3 col = mix(hCol, mCol, smoothstep(-0.02, 0.24, h));
    col = mix(col, zCol, smoothstep(0.18, 0.72, h));

    // Directional setting-sun afterglow pocket on low horizon
    vec3 sunDir = normalize(vec3(0.76, 0.10, -0.64));
    float sunDot = max(0.0001, dot(normalize(vDir), sunDir));
    float glow = pow(sunDot, 5.0) * smoothstep(-0.08, 0.32, 0.32 - abs(h - 0.04));
    float core = pow(sunDot, 42.0) * (1.0 - uSciFiMix * 0.4);
    col += vec3(1.0, 0.54, 0.26) * glow * 0.55;
    col += vec3(1.0, 0.78, 0.52) * core * 0.72;

    // Subtle stratified dusk cloud bands catching warm orange rim light
    float wave = sin(vDir.x * 9.5 + uTime * 0.03) * cos(vDir.z * 7.5 - uTime * 0.02) * sin(h * 22.0);
    float bandMask = smoothstep(0.01, 0.22, h) * (1.0 - smoothstep(0.32, 0.65, h));
    col += mix(vec3(0.95, 0.52, 0.34), vec3(0.36, 0.28, 0.48), smoothstep(0.06, 0.34, h))
           * smoothstep(0.25, 0.85, wave) * bandMask * 0.18;

    // Subtle deep dusk ground skirt matching live fogExp2 tint so distant asphalt & hills dissolve seamlessly!
    col = mix(uFogColor, col, smoothstep(-0.04, 0.10, h));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const _fogFan = new THREE.Color('#281f3a');
const _fogSci = new THREE.Color('#1d1c34');
const _fogSync = new THREE.Color('#241e33');
const _fogTarget = new THREE.Color('#241e33');

/**
 * Realistic Dusk (Twilight) Sky Dome, Early Evening Stars, Warm Backlit Drifting Clouds,
 * Sci-Fi Crescent Moon & Orbital Ring, and reality/quality-synced Exponential Twilight Fog.
 */
export const DuskSkySystem: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const volumetricFog = usePhaseShiftStore((s) => s.settings.volumetricFog);
  const isSciFi = reality === 'SCIFI';

  const fogRef = useRef<THREE.FogExp2>(null);
  const bgRef = useRef<THREE.Color>(null);
  const uniforms = useMemo(
    () => ({
      uSciFiMix: { value: 0.4 },
      uTime: { value: 0 },
      uFogColor: { value: new THREE.Color('#241e33') },
    }),
    []
  );

  const mixRef = useRef(0.4);
  const fogColorRef = useRef(new THREE.Color('#241e33'));
  const fogDensityRef = useRef(0.022);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const store = usePhaseShiftStore.getState();
    const cur = store.reality;
    const vol = store.settings.volumetricFog;

    const targetMix = cur === 'SCIFI' ? 1.0 : cur === 'SYNC' ? 0.45 : 0.0;
    const lerpK = 1 - Math.exp(-5.5 * dt);
    mixRef.current += (targetMix - mixRef.current) * lerpK;
    uniforms.uSciFiMix.value = mixRef.current;
    uniforms.uTime.value = physicsState.time;

    _fogTarget.copy(cur === 'SCIFI' ? _fogSci : cur === 'SYNC' ? _fogSync : _fogFan);
    fogColorRef.current.lerp(_fogTarget, lerpK);
    uniforms.uFogColor.value.copy(fogColorRef.current);

    const targetDensity = vol === 'high' ? 0.022 : vol === 'medium' ? 0.015 : 0.006;
    fogDensityRef.current += (targetDensity - fogDensityRef.current) * lerpK;

    if (fogRef.current) {
      fogRef.current.color.copy(fogColorRef.current);
      fogRef.current.density = fogDensityRef.current;
    }
    if (bgRef.current) {
      bgRef.current.copy(fogColorRef.current);
    }
  });

  const initDensity = volumetricFog === 'high' ? 0.022 : volumetricFog === 'medium' ? 0.015 : 0.006;
  const initColor = reality === 'SCIFI' ? '#1d1c34' : reality === 'SYNC' ? '#241e33' : '#281f3a';

  return (
    <group>
      {/* Reality & Volumetric-Quality Synced Exponential Twilight Distance Fog */}
      <color ref={bgRef} attach="background" args={[initColor]} />
      <fogExp2 ref={fogRef} attach="fog" args={[initColor, initDensity]} />

      {/* Custom GLSL Dusk Sky Dome */}
      <mesh>
        <sphereGeometry args={[185, 36, 24]} />
        <shaderMaterial
          vertexShader={DUSK_VERT}
          fragmentShader={DUSK_FRAG}
          uniforms={uniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Faint early evening stars emerging overhead in the deep twilight indigo zenith */}
      <Stars radius={130} depth={42} count={1100} factor={2.6} saturation={0.18} fade speed={0.3} />

      {/* Backlit drifting dusk clouds catching burnt-orange horizon rim light (100% local cloud_puff.png!) */}
      <Clouds texture={CLOUD_TEXTURE_URL} material={THREE.MeshBasicMaterial}>
        <Cloud position={[-14, 18, -44]} speed={0.12} opacity={0.54} segments={10} bounds={[18, 3.6, 8]} volume={8} color="#ff9b63" />
        <Cloud position={[28, 22, -52]} speed={0.1} opacity={0.48} segments={10} bounds={[22, 4.0, 9]} volume={9} color="#7c5b8c" />
        <Cloud position={[58, 17, -40]} speed={0.14} opacity={0.5} segments={8} bounds={[16, 3.4, 7]} volume={7} color="#ffaa7a" />
      </Clouds>

      {/* Sci-Fi crescent dusk moon & inclined Aether Orbital Ring silhouette */}
      <group visible={isSciFi || reality === 'SYNC'}>
        <mesh position={[38, 42, -98]}>
          <sphereGeometry args={[6.0, 24, 24]} />
          <meshBasicMaterial color="#fce7d2" />
        </mesh>
        <mesh position={[38, 42, -98]} rotation={[1.22, 0.35, -0.25]}>
          <torusGeometry args={[14.8, 0.44, 8, 64]} />
          <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.5} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
};
