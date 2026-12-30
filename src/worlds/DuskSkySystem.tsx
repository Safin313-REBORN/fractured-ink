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

    // Real-life photographic autumn dusk (Fantasy): pale warm horizon -> overcast slate -> twilight navy
    vec3 fanHorizon = vec3(0.788, 0.706, 0.612); // #c9b49c
    vec3 fanMid     = vec3(0.431, 0.494, 0.565); // #6e7e90
    vec3 fanZenith  = vec3(0.133, 0.173, 0.231); // #222c3b

    // Real-life rainy urban night (Sci-Fi): overcast slate horizon -> rain cloud grey -> deep night
    vec3 sciHorizon = vec3(0.278, 0.322, 0.373); // #47525f
    vec3 sciMid     = vec3(0.173, 0.208, 0.251); // #2c3540
    vec3 sciZenith  = vec3(0.078, 0.098, 0.129); // #141921

    vec3 hCol = mix(fanHorizon, sciHorizon, uSciFiMix);
    vec3 mCol = mix(fanMid, sciMid, uSciFiMix);
    vec3 zCol = mix(fanZenith, sciZenith, uSciFiMix);

    vec3 col = mix(hCol, mCol, smoothstep(-0.02, 0.22, h));
    col = mix(col, zCol, smoothstep(0.18, 0.78, h));

    // Subtle natural sun/horizon scatter (no vaporwave neon glow)
    vec3 sunDir = normalize(vec3(0.76, 0.12, -0.64));
    float sunDot = max(0.0001, dot(normalize(vDir), sunDir));
    float glow = pow(sunDot, 6.0) * smoothstep(-0.05, 0.28, 0.28 - abs(h - 0.05));
    col += vec3(0.82, 0.74, 0.64) * glow * (1.0 - uSciFiMix) * 0.24;

    // Faint natural cloud striations
    float wave = sin(vDir.x * 8.5 + uTime * 0.02) * cos(vDir.z * 6.5 - uTime * 0.015) * sin(h * 18.0);
    float bandMask = smoothstep(0.02, 0.22, h) * (1.0 - smoothstep(0.32, 0.68, h));
    col += vec3(0.55, 0.56, 0.58) * smoothstep(0.3, 0.85, wave) * bandMask * 0.07;

    // Seamless blend into active misty atmospheric fog color
    col = mix(uFogColor, col, smoothstep(-0.04, 0.11, h));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const _fogFan = new THREE.Color('#3c4550');
const _fogSci = new THREE.Color('#232a33');
const _fogSync = new THREE.Color('#303842');
const _fogTarget = new THREE.Color('#303842');

/**
 * Real-Life Photographic Overcast Dusk (Fantasy) & Rainy Urban Blue-Hour Sky (Sci-Fi).
 * Natural muted clouds, subtle moon, zero vaporwave gradients or orbital neon rings.
 */
export const DuskSkySystem: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const volumetricFog = usePhaseShiftStore((s) => s.settings.volumetricFog);
  const isSciFi = reality === 'SCIFI';

  const fogRef = useRef<THREE.FogExp2>(null);
  const bgRef = useRef<THREE.Color>(null);
  const uniforms = useMemo(
    () => ({
      uSciFiMix: { value: 1.0 },
      uTime: { value: 0 },
      uFogColor: { value: new THREE.Color('#232a33') },
    }),
    []
  );

  const mixRef = useRef(1.0);
  const fogColorRef = useRef(new THREE.Color('#232a33'));
  const fogDensityRef = useRef(0.016);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const store = usePhaseShiftStore.getState();
    const cur = store.reality;
    const vol = store.settings.volumetricFog;

    const targetMix = cur === 'SCIFI' ? 1.0 : cur === 'SYNC' ? 0.5 : 0.0;
    const lerpK = 1 - Math.exp(-5.5 * dt);
    mixRef.current += (targetMix - mixRef.current) * lerpK;
    uniforms.uSciFiMix.value = mixRef.current;
    uniforms.uTime.value = physicsState.time;

    _fogTarget.copy(cur === 'SCIFI' ? _fogSci : cur === 'SYNC' ? _fogSync : _fogFan);
    fogColorRef.current.lerp(_fogTarget, lerpK);
    uniforms.uFogColor.value.copy(fogColorRef.current);

    const targetDensity = vol === 'high' ? 0.016 : vol === 'medium' ? 0.011 : 0.004;
    fogDensityRef.current += (targetDensity - fogDensityRef.current) * lerpK;

    if (fogRef.current) {
      fogRef.current.color.copy(fogColorRef.current);
      fogRef.current.density = fogDensityRef.current;
    }
    if (bgRef.current) {
      bgRef.current.copy(fogColorRef.current);
    }
  });

  const initDensity = volumetricFog === 'high' ? 0.016 : volumetricFog === 'medium' ? 0.011 : 0.004;
  const initColor = reality === 'SCIFI' ? '#232a33' : reality === 'SYNC' ? '#303842' : '#3c4550';

  return (
    <group>
      <color ref={bgRef} attach="background" args={[initColor]} />
      <fogExp2 ref={fogRef} attach="fog" args={[initColor, initDensity]} />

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

      <Stars radius={135} depth={42} count={480} factor={1.8} saturation={0.05} fade speed={0.12} />

      <Clouds texture={CLOUD_TEXTURE_URL} material={THREE.MeshBasicMaterial}>
        <Cloud position={[-14, 18, -44]} speed={0.08} opacity={0.42} segments={10} bounds={[18, 3.6, 8]} volume={8} color={isSciFi ? '#5b6673' : '#b8b1a8'} />
        <Cloud position={[28, 22, -52]} speed={0.07} opacity={0.38} segments={10} bounds={[22, 4.0, 9]} volume={9} color={isSciFi ? '#4a5562' : '#7b848f'} />
        <Cloud position={[58, 17, -40]} speed={0.09} opacity={0.40} segments={8} bounds={[16, 3.4, 7]} volume={7} color={isSciFi ? '#58626e' : '#a8a299'} />
      </Clouds>

      {/* Subtle realistic pale moon (no glowing neon orbital torus) */}
      <mesh position={[38, 42, -108]} visible={isSciFi || reality === 'SYNC'}>
        <sphereGeometry args={[3.6, 20, 20]} />
        <meshBasicMaterial color="#d8dde4" />
      </mesh>
    </group>
  );
};
