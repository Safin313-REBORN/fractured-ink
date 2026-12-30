import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';

const _fogFan = new THREE.Color('#4a4e57');
const _fogSci = new THREE.Color('#0f141c');
const _fogSync = new THREE.Color('#282e36');
const _fogTarget = new THREE.Color('#0f141c');

/**
 * Natural Depth Fog Matched to Real Photographed Poly Haven 2K HDRI Horizons.
 * Fake painted sky sphere, fake stars, fake moon & fake clouds removed —
 * CinematicLightingRig sets scene.background directly to the real HDRI photo!
 */
export const DuskSkySystem: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const volumetricFog = usePhaseShiftStore((s) => s.settings.volumetricFog);
  const fogRef = useRef<THREE.FogExp2>(null);
  const fogColorRef = useRef(new THREE.Color('#141922'));
  const fogDensityRef = useRef(0.012);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const store = usePhaseShiftStore.getState();
    const cur = store.reality;
    const vol = store.settings.volumetricFog;

    const k = 1 - Math.exp(-5.5 * dt);
    _fogTarget.copy(cur === 'SCIFI' ? _fogSci : cur === 'SYNC' ? _fogSync : _fogFan);
    fogColorRef.current.lerp(_fogTarget, k);

    const baseDensity = cur === 'FANTASY' ? 0.012 : 0.016;
    const targetDensity = vol === 'high' ? baseDensity : vol === 'medium' ? baseDensity * 0.65 : 0.004;
    fogDensityRef.current += (targetDensity - fogDensityRef.current) * k;

    if (fogRef.current) {
      fogRef.current.color.copy(fogColorRef.current);
      fogRef.current.density = fogDensityRef.current;
    }
  });

  const initColor = reality === 'SCIFI' ? '#0f141c' : reality === 'SYNC' ? '#282e36' : '#4a4e57';
  const baseDensity = reality === 'FANTASY' ? 0.012 : 0.016;
  const initDensity = volumetricFog === 'high' ? baseDensity : volumetricFog === 'medium' ? baseDensity * 0.65 : 0.004;

  return <fogExp2 ref={fogRef} attach="fog" args={[initColor, initDensity]} />;
};
