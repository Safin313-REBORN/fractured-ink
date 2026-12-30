import React, { useEffect, useMemo, useRef } from 'react';
import { useEnvironment } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

const SKY_FANTASY_URL = '/textures/ph/skies/qwantani_dusk_2_puresky_2k.hdr';
const SKY_SCIFI_URL = '/textures/ph/skies/kloppenheim_02_puresky_2k.hdr';

useEnvironment.preload({ files: SKY_FANTASY_URL });
useEnvironment.preload({ files: SKY_SCIFI_URL });

// "One strong light, everything else weak": strong directional sun/moon, restrained fill
const _fanSky = new THREE.Color('#7f92a8');
const _fanGround = new THREE.Color('#3a352e');
const _fanSun = new THREE.Color('#ffd9ad');
const _fanOffset = new THREE.Vector3(28, 10, -18);

const _sciSky = new THREE.Color('#526278');
const _sciGround = new THREE.Color('#1a1e24');
const _sciSun = new THREE.Color('#c4d4e8');
const _sciOffset = new THREE.Vector3(-24, 14, -18);

const _syncSky = new THREE.Color('#6a7a8f');
const _syncGround = new THREE.Color('#2c2a28');
const _syncSun = new THREE.Color('#e6d7c5');
const _syncOffset = new THREE.Vector3(22, 12, -18);

const _curOffset = new THREE.Vector3(-24, 14, -18);

/**
 * Photographed Sky & One-Strong-Light Physical Rig:
 *   - Uses the exact same real 2K Poly Haven HDRI photo for BOTH scene.background AND scene.environment!
 *   - Fantasy: qwantani_dusk_2_puresky (soft dusk, sun 10°) + one strong warm evening sun (2.6)
 *   - Sci-Fi:  kloppenheim_02_puresky (authentic real night sky) + crisp directional moonlight (1.85)
 *   - Texel-snapped 2048px player-following soft shadow map.
 */
export const CinematicLightingRig: React.FC = () => {
  const { scene } = useThree();
  const reality = usePhaseShiftStore((s) => s.reality);

  const fantasyEnv = useEnvironment({ files: SKY_FANTASY_URL });
  const scifiEnv = useEnvironment({ files: SKY_SCIFI_URL });

  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const keyTarget = useMemo(() => new THREE.Object3D(), []);
  const envIntRef = useRef(0.38);

  useEffect(() => {
    scene.add(keyTarget);
    if (keyLightRef.current) {
      keyLightRef.current.target = keyTarget;
    }
    return () => {
      scene.remove(keyTarget);
    };
  }, [scene, keyTarget]);

  // Same real photographed HDRI fills sky, mirrors & environment light (balanced exposure!)
  useEffect(() => {
    const tex = reality === 'FANTASY' ? fantasyEnv : scifiEnv;
    scene.environment = tex;
    scene.background = tex;
    scene.backgroundBlurriness = 0.02;
    scene.backgroundIntensity = reality === 'FANTASY' ? 0.72 : 0.24;
  }, [scene, reality, fantasyEnv, scifiEnv]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const k = 1 - Math.exp(-7.5 * dt);
    const curReality = usePhaseShiftStore.getState().reality;
    const isFan = curReality === 'FANTASY';
    const isSync = curReality === 'SYNC';

    const targetEnvInt = isFan ? 0.44 : isSync ? 0.46 : 0.48;
    envIntRef.current += (targetEnvInt - envIntRef.current) * k;
    scene.environmentIntensity = envIntRef.current;

    if (hemiRef.current) {
      hemiRef.current.color.lerp(isFan ? _fanSky : isSync ? _syncSky : _sciSky, k);
      hemiRef.current.groundColor.lerp(isFan ? _fanGround : isSync ? _syncGround : _sciGround, k);
      const tHemiInt = isFan ? 0.42 : isSync ? 0.44 : 0.46;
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
      const tKeyInt = isFan ? 2.6 : isSync ? 2.4 : 2.35;
      keyLightRef.current.intensity += (tKeyInt - keyLightRef.current.intensity) * k;
    }
  });

  return (
    <group>
      <hemisphereLight ref={hemiRef} args={['#526278', '#1a1e24', 0.32]} />

      <directionalLight
        ref={keyLightRef}
        position={[-24, 14, -18]}
        intensity={1.85}
        color="#c4d4e8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-near={1}
        shadow-camera-far={95}
      />
    </group>
  );
};
