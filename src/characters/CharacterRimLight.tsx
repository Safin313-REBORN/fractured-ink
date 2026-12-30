import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

const _camDir = new THREE.Vector3();
const _targetColorSci = new THREE.Color('#38e8ff');
const _targetColorFan = new THREE.Color('#ffd166');
const _targetColorSync = new THREE.Color('#80f4d8');

/**
 * Pillar 6: Dynamic Camera-Relative Back-Edge Character Rim Light.
 * Orbits behind Rayan (#38e8ff electric cyan) / Maya (#ffd166 warm emerald-gold)
 * opposite the camera so shoulders, coat edges & blades carve crisply out of the dusk night!
 */
export const CharacterRimLight: React.FC = () => {
  const { camera, scene } = useThree();
  const spotRef = useRef<THREE.SpotLight>(null);
  const targetObj = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    scene.add(targetObj);
    if (spotRef.current) {
      spotRef.current.target = targetObj;
    }
    return () => {
      scene.remove(targetObj);
    };
  }, [scene, targetObj]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const spot = spotRef.current;
    if (!spot) return;

    const s = physicsState;
    const reality = usePhaseShiftStore.getState().reality;

    // Position light slightly behind & above the character relative to camera view direction
    _camDir.set(
      s.pos.x - camera.position.x,
      0,
      s.pos.z - camera.position.z
    );
    if (_camDir.lengthSq() < 0.001) _camDir.set(0, 0, -1);
    _camDir.normalize();

    targetObj.position.set(s.pos.x, s.pos.y + 1.05, s.pos.z);
    targetObj.updateMatrixWorld();

    // Place rim light opposite camera (+ slight right offset for dramatic sculpted edge)
    const sideX = -_camDir.z * 1.15;
    const sideZ = _camDir.x * 1.15;
    spot.position.set(
      s.pos.x + _camDir.x * 3.1 + sideX,
      s.pos.y + 2.85,
      s.pos.z + _camDir.z * 3.1 + sideZ
    );

    const k = 1 - Math.exp(-8 * dt);
    const tgtCol = reality === 'FANTASY' ? _targetColorFan : reality === 'SYNC' ? _targetColorSync : _targetColorSci;
    spot.color.lerp(tgtCol, k);
    const tgtInt = reality === 'FANTASY' ? 16.0 : 24.0;
    spot.intensity += (tgtInt - spot.intensity) * k;
  });

  return (
    <spotLight
      ref={spotRef}
      color="#38e8ff"
      intensity={22}
      distance={11}
      angle={0.58}
      penumbra={0.85}
      decay={1.4}
    />
  );
};
