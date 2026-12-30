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

// Natural physical daylight/twilight bounce colors (zero neon accent lights!)
const _fanSky = new THREE.Color('#8fa3ba');
const _fanGround = new THREE.Color('#3e3b34');
const _fanSun = new THREE.Color('#f2d7b6');
const _fanOffset = new THREE.Vector3(26, 14, 14);

const _sciSky = new THREE.Color('#66768a');
const _sciGround = new THREE.Color('#262a30');
const _sciSun = new THREE.Color('#cfd9e6');
const _sciOffset = new THREE.Vector3(-22, 16, 14);

const _syncSky = new THREE.Color('#7c8da0');
const _syncGround = new THREE.Color('#323230');
const _syncSun = new THREE.Color('#e0d6cc');
const _syncOffset = new THREE.Vector3(20, 15, 14);

const _curOffset = new THREE.Vector3(-22, 16, 14);

/**
 * Physical Natural Lighting Rig:
 *   - Realistic twilight sky/ground hemisphere bounce
 *   - Texel-snapped directional sun (Fantasy) / moonlight (Sci-Fi) with 2048px soft shadows
 *   - Balanced local Poly Haven HDRI IBL reflections
 *   - ZERO neon cyan/magenta/emerald artificial point lights!
 */
export const CinematicLightingRig: React.FC = () => {
  const { scene } = useThree();
  const reality = usePhaseShiftStore((s) => s.reality);

  const forestEnv = useEnvironment({ files: ENV_FOREST_URL });
  const nightEnv = useEnvironment({ files: ENV_NIGHT_URL });

  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const lightningRef = useRef<THREE.DirectionalLight>(null);

  const keyTarget = useMemo(() => new THREE.Object3D(), []);
  const envIntRef = useRef(0.52);

  useEffect(() => {
    scene.add(keyTarget);
    if (keyLightRef.current) {
      keyLightRef.current.target = keyTarget;
    }
    return () => {
      scene.remove(keyTarget);
    };
  }, [scene, keyTarget]);

  useEffect(() => {
    scene.environment = reality === 'FANTASY' ? forestEnv : nightEnv;
  }, [scene, reality, forestEnv, nightEnv]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const k = 1 - Math.exp(-7.5 * dt);
    const curReality = usePhaseShiftStore.getState().reality;
    const isFan = curReality === 'FANTASY';
    const isSync = curReality === 'SYNC';

    const targetEnvInt = isFan ? 0.58 : isSync ? 0.55 : 0.52;
    envIntRef.current += (targetEnvInt - envIntRef.current) * k;
    scene.environmentIntensity = envIntRef.current;

    if (hemiRef.current) {
      hemiRef.current.color.lerp(isFan ? _fanSky : isSync ? _syncSky : _sciSky, k);
      hemiRef.current.groundColor.lerp(isFan ? _fanGround : isSync ? _syncGround : _sciGround, k);
      const tHemiInt = isFan ? 0.88 : isSync ? 0.84 : 0.82;
      hemiRef.current.intensity += (tHemiInt - hemiRef.current.intensity) * k;
    }

    const px = physicsState.pos.x;
    const py = physicsState.pos.y;
    const pz = physicsState.pos.z;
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
      const tKeyInt = isFan ? 1.45 : isSync ? 1.35 : 1.25;
      keyLightRef.current.intensity += (tKeyInt - keyLightRef.current.intensity) * k;
    }

    // Occasional restrained overcast lightning flash during Sci-Fi storm
    if (lightningRef.current) {
      const cycle = physicsState.time % 14.0;
      lightningRef.current.intensity = !isFan && cycle > 13.7 && cycle < 13.82 ? 1.6 : 0.0;
    }
  });

  return (
    <group>
      <hemisphereLight ref={hemiRef} args={['#66768a', '#262a30', 0.7]} />
      <ambientLight intensity={0.16} color="#dce2ea" />

      <directionalLight
        ref={keyLightRef}
        position={[-22, 16, 14]}
        intensity={1.25}
        color="#cfd9e6"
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

      <directionalLight ref={lightningRef} position={[4, 26, -18]} intensity={0} color="#e2e8f0" />
    </group>
  );
};
