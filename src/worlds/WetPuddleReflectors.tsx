import React, { useMemo, useRef } from 'react';
import { MeshReflectorMaterial, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { isPlatformSolid, PlatformBox, physicsState } from '../core/PhysicsState';
import { PUDDLE_MASK_URL, PUDDLE_ROUGHNESS_URL } from './PBRTextureLoader';

const RIPPLE_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIPPLE_FRAG = `
  uniform float uTime;
  uniform float uIntensity; // 1.0 heavy Sci-Fi rain, 0.65 Fantasy drizzle, 0.45 light mode
  uniform float uIsSciFi;
  uniform vec2 uRepeat;
  uniform sampler2D uMask;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float rippleLayer(vec2 uv, float scale, float speed, float seed) {
    vec2 g = uv * scale + seed;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash21(cell);
    vec2 center = (vec2(h, fract(h * 17.3)) - 0.5) * 0.48;
    float age = fract(uTime * speed + h * 7.1);
    float d = length(f - center);
    float radius = age * 0.42;
    float ring = exp(-abs(d - radius) * 34.0) * (1.0 - age) * smoothstep(0.0, 0.08, age);
    return ring;
  }

  void main() {
    vec2 tiledUv = vUv * uRepeat;
    float puddle = texture2D(uMask, tiledUv).r;
    if (puddle < 0.08) discard;

    float r1 = rippleLayer(tiledUv, 5.5, 0.92, 0.0);
    float r2 = rippleLayer(tiledUv, 8.2, 1.18, 13.7);
    float r3 = rippleLayer(tiledUv, 11.4, 0.78, 29.3);
    float ripple = (r1 + r2 * 0.8 + r3 * 0.55) * puddle * uIntensity;

    vec3 coolHighlight = vec3(0.49, 0.83, 0.99);
    vec3 warmLantern = vec3(1.0, 0.70, 0.42);
    vec3 tint = mix(warmLantern, coolHighlight, uIsSciFi * 0.65 + 0.2);

    float alpha = clamp(ripple * 0.62, 0.0, 0.55);
    gl_FragColor = vec4(tint * (0.85 + ripple * 0.55), alpha);
  }
`;

/**
 * Single High-Craft Real-Time Planar Wet Ground Reflector + GPU Raindrop Puddle Ripples.
 * Automatically hugs the active solid playable platform directly beneath the player
 * so reflections mirror dusk sky, warm lanterns, neon architecture & characters at 60 FPS!
 */
export const WetPuddleReflectors: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const weather = usePhaseShiftStore((s) => s.settings.weather);
  const highQuality = usePhaseShiftStore((s) => s.settings.highQuality);

  const reflectorGroupRef = useRef<THREE.Group>(null);
  const activeDeckRef = useRef<{ x: number; y: number; z: number; w: number; d: number } | null>(null);

  const [puddleMask, puddleRoughness] = useTexture([PUDDLE_MASK_URL, PUDDLE_ROUGHNESS_URL]);

  const { maskTex, roughTex } = useMemo(() => {
    const m = puddleMask.clone();
    m.wrapS = m.wrapT = THREE.RepeatWrapping;
    m.repeat.set(2, 1);
    m.needsUpdate = true;

    const r = puddleRoughness.clone();
    r.wrapS = r.wrapT = THREE.RepeatWrapping;
    r.repeat.set(2, 1);
    r.colorSpace = THREE.NoColorSpace;
    r.needsUpdate = true;

    return { maskTex: m, roughTex: r };
  }, [puddleMask, puddleRoughness]);

  const rippleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uIsSciFi: { value: 1.0 },
      uRepeat: { value: new THREE.Vector2(2, 1) },
      uMask: { value: maskTex },
    }),
    [maskTex]
  );

  useFrame(() => {
    const grp = reflectorGroupRef.current;
    if (!grp) return;
    const s = physicsState;
    const curReality = usePhaseShiftStore.getState().reality;
    const curWeather = usePhaseShiftStore.getState().settings.weather;

    if (curWeather === 'off') {
      grp.visible = false;
      return;
    }

    // Find best solid deck under or closest to the player
    let best: PlatformBox | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.kind !== 'solid' || !isPlatformSolid(p, curReality) || p.size[0] < 3.0) continue;
      const topY = p.pos[1] + p.size[1] * 0.5;
      const dx = Math.max(0, Math.abs(s.pos.x - p.pos[0]) - p.size[0] * 0.5);
      const dz = Math.max(0, Math.abs(s.pos.z - p.pos[2]) - p.size[2] * 0.5);
      const dy = Math.abs(s.pos.y - topY);
      const score = dx * dx + dz * dz + dy * 2.5;
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }

    if (!best) {
      grp.visible = false;
      return;
    }

    const topY = best.pos[1] + best.size[1] * 0.5;
    const w = Math.max(1, best.size[0] - 0.16);
    const d = Math.max(1, best.size[2] - 0.16);

    grp.visible = true;
    grp.position.set(best.pos[0], topY + 0.016, best.pos[2]);
    grp.scale.set(w, 1, d);

    const prev = activeDeckRef.current;
    if (!prev || prev.w !== w || prev.d !== d) {
      activeDeckRef.current = { x: best.pos[0], y: topY, z: best.pos[2], w, d };
      const rx = Math.max(1, Math.round((w / 5.5) * 2) / 2);
      const ry = Math.max(1, Math.round((d / 5.5) * 2) / 2);
      maskTex.repeat.set(rx, ry);
      roughTex.repeat.set(rx, ry);
      rippleUniforms.uRepeat.value.set(rx, ry);
    }

    rippleUniforms.uTime.value = s.time;
    rippleUniforms.uIsSciFi.value = curReality === 'SCIFI' ? 1.0 : curReality === 'SYNC' ? 0.5 : 0.0;
    const baseInt = curReality === 'SCIFI' ? 1.0 : curReality === 'SYNC' ? 0.85 : 0.65;
    rippleUniforms.uIntensity.value = curWeather === 'light' ? baseInt * 0.55 : baseInt;
  });

  if (weather === 'off') return null;
  const isSciFi = reality === 'SCIFI' || reality === 'SYNC';

  return (
    <group ref={reflectorGroupRef} visible={false}>
      {/* Single Planar Mirror Puddle Surface (zero Z-fighting via polygonOffset!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1, 1]} />
        <MeshReflectorMaterial
          mirror={0.82}
          blur={[180, 70]}
          resolution={highQuality ? 1024 : 512}
          mixBlur={0.62}
          mixStrength={isSciFi ? 1.85 : 1.45}
          depthScale={0.8}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          roughness={1.0}
          roughnessMap={roughTex}
          alphaMap={maskTex}
          transparent
          opacity={weather === 'light' ? 0.56 : 0.84}
          color={isSciFi ? '#9cb6cc' : '#a8b8a8'}
          metalness={isSciFi ? 0.45 : 0.25}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>

      {/* GPU Animated Concentric Raindrop Ripples Inside Puddles */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial
          vertexShader={RIPPLE_VERT}
          fragmentShader={RIPPLE_FRAG}
          uniforms={rippleUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
};
