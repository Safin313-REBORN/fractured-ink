import React, { useEffect, useMemo, useRef } from 'react';
import { useEnvironment } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

const ENV_FOREST_URL = '/textures/env_forest.hdr';
const ENV_NIGHT_URL = '/textures/env_night.hdr';

useEnvironment.preload({ files: ENV_FOREST_URL });
useEnvironment.preload({ files: ENV_NIGHT_URL });

// Pre-allocated target colors & vectors (ZERO per-frame allocations)
const _fanSky = new THREE.Color('#4c6399');
const _fanGround = new THREE.Color('#2d221c');
const _fanSun = new THREE.Color('#ff9e64');
// Low-angle dying sun casting long, soft golden-dusk shadows!
const _fanOffset = new THREE.Vector3(26, 11, 14);

const _sciSky = new THREE.Color('#3a528a');
const _sciGround = new THREE.Color('#1d1924');
const _sciSun = new THREE.Color('#d4a5a0');
const _sciOffset = new THREE.Vector3(-24, 12, 15);

const _syncSky = new THREE.Color('#4c68a0');
const _syncGround = new THREE.Color('#26201f');
const _syncSun = new THREE.Color('#f0b284');
const _syncOffset = new THREE.Vector3(20, 11.5, 14);

const _curOffset = new THREE.Vector3(-24, 12, 15);

/**
 * Unified AAA Sky Light, Texel-Snapped Player-Following Key Soft Shadows,
 * Localized Sci-Fi Rim Accents, and 0-Latency Local Poly Haven HDRI IBL.
 * Smoothly cross-transitions lighting on every Tab Phase-Shift with zero stalls.
 */
export const CinematicLightingRig: React.FC = () => {
  const { scene } = useThree();
  const reality = usePhaseShiftStore((s) => s.reality);

  // Preload & cache both local 1K HDRI environment maps inside Suspense (0 external CDNs, 0ms Tab swap!)
  const forestEnv = useEnvironment({ files: ENV_FOREST_URL });
  const nightEnv = useEnvironment({ files: ENV_NIGHT_URL });

  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimCyanRef = useRef<THREE.PointLight>(null);
  const rimMagentaRef = useRef<THREE.PointLight>(null);
  const rimEmeraldRef = useRef<THREE.PointLight>(null);
  const lightningRef = useRef<THREE.DirectionalLight>(null);

  const keyTarget = useMemo(() => new THREE.Object3D(), []);
  const envIntRef = useRef(0.65);

  useEffect(() => {
    scene.add(keyTarget);
    if (keyLightRef.current) {
      keyLightRef.current.target = keyTarget;
    }
    return () => {
      scene.remove(keyTarget);
    };
  }, [scene, keyTarget]);

  // Swap pre-compiled PMREM environment map instantly on reality switch (0 hitch!)
  useEffect(() => {
    scene.environment = reality === 'FANTASY' ? forestEnv : nightEnv;
  }, [scene, reality, forestEnv, nightEnv]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const k = 1 - Math.exp(-7.5 * dt);
    const curReality = usePhaseShiftStore.getState().reality;
    const isFan = curReality === 'FANTASY';
    const isSync = curReality === 'SYNC';

    // 1. Restrained HDRI IBL so warm amber lantern pools contrast cool twilight shadows!
    const targetEnvInt = isFan ? 0.38 : isSync ? 0.36 : 0.34;
    envIntRef.current += (targetEnvInt - envIntRef.current) * k;
    scene.environmentIntensity = envIntRef.current;

    // 2. Smoothly cross-lerp Twilight Hemisphere Sky Light & Ground Bounce
    if (hemiRef.current) {
      hemiRef.current.color.lerp(isFan ? _fanSky : isSync ? _syncSky : _sciSky, k);
      hemiRef.current.groundColor.lerp(isFan ? _fanGround : isSync ? _syncGround : _sciGround, k);
      const tHemiInt = isFan ? 0.55 : isSync ? 0.55 : 0.50;
      hemiRef.current.intensity += (tHemiInt - hemiRef.current.intensity) * k;
    }

    // 3. Texel-snapped Player-Following Key Directional Soft Shadow Light
    const px = physicsState.pos.x;
    const py = physicsState.pos.y;
    const pz = physicsState.pos.z;
    // Snap shadow target to 0.125m increments (multiple of 50/2048 ≈ 0.024m texel size) to prevent shadow shimmering!
    const snap = 0.125;
    const sx = Math.round(px / snap) * snap;
    const sy = Math.round(py / snap) * snap;
    const sz = Math.round(pz / snap) * snap;

    _curOffset.lerp(isFan ? _fanOffset : isSync ? _syncOffset : _sciOffset, k);
    keyTarget.position.set(sx, sy, sz);
    keyTarget.updateMatrixWorld();

    if (keyLightRef.current) {
      keyLightRef.current.position.set(sx + _curOffset.x, sy + _curOffset.y, sz + _curOffset.z);
      keyLightRef.current.color.lerp(isFan ? _fanSun : isSync ? _syncSun : _sciSun, k);
      const tKeyInt = isFan ? 1.15 : isSync ? 1.12 : 1.1;
      keyLightRef.current.intensity += (tKeyInt - keyLightRef.current.intensity) * k;
    }

    // 4. Restrained localized metallic rim accents (preserves dark gunmetal armor contrast!)
    if (rimCyanRef.current) {
      rimCyanRef.current.position.set(px + 6.5, py + 4.2, pz - 4.5);
      const target = isFan ? 0.0 : isSync ? 4.5 : 5.8;
      rimCyanRef.current.intensity += (target - rimCyanRef.current.intensity) * k;
    }
    if (rimMagentaRef.current) {
      rimMagentaRef.current.position.set(px - 6.0, py + 3.6, pz + 4.2);
      const target = isFan ? 0.0 : isSync ? 3.0 : 4.0;
      rimMagentaRef.current.intensity += (target - rimMagentaRef.current.intensity) * k;
    }
    if (rimEmeraldRef.current) {
      rimEmeraldRef.current.position.set(px - 8.0, py + 5.5, pz - 5.5);
      const target = isFan ? 4.8 : isSync ? 2.8 : 0;
      rimEmeraldRef.current.intensity += (target - rimEmeraldRef.current.intensity) * k;
    }

    // 5. Subtle distant thunderstorm lightning flash in Sci-Fi mode
    if (lightningRef.current) {
      const cycle = physicsState.time % 11.5;
      lightningRef.current.intensity = !isFan && cycle > 11.15 && cycle < 11.3 ? 2.6 : 0.0;
    }
  });

  return (
    <group>
      {/* Natural Twilight Sky Light & Warm Earthy Ground Bounce */}
      <hemisphereLight ref={hemiRef} args={['#3a528a', '#1d1924', 0.5]} />

      {/* Subtle Ambient Base Floor */}
      <ambientLight intensity={0.05} color="#cbd5e1" />

      {/* Primary Player-Following Dying-Sun Light with 2048px Tight Frustum Soft Shadows */}
      <directionalLight
        ref={keyLightRef}
        position={[-24, 12, 15]}
        intensity={1.1}
        color="#d4a5a0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />

      {/* Distant Cyberpunk Storm Rim Flash */}
      <directionalLight ref={lightningRef} position={[4, 26, -18]} intensity={0} color="#e0f2fe" />

      {/* Dramatic Localized Sci-Fi Metallic Accent Lights (cyan + magenta) & Fantasy Forest Bounce */}
      <pointLight ref={rimCyanRef} color="#22d3ee" intensity={18} distance={24} decay={2} />
      <pointLight ref={rimMagentaRef} color="#e879f9" intensity={11} distance={22} decay={2} />
      <pointLight ref={rimEmeraldRef} color="#34d399" intensity={0} distance={24} decay={2} />
    </group>
  );
};
