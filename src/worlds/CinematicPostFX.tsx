import React from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Bloom,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  Noise,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

// Pre-allocated mutable targets — zero per-frame allocations
const _focusTarget = new THREE.Vector3(0, 1.25, 0);
const _caOffset = new THREE.Vector2(0, 0);

/**
 * Neutral Photographic Post-Processing Pipeline (NO artificial color grading or neon oversaturation).
 * Uses pure ACES Filmic tone mapping with restrained physical camera optics:
 *   - 'cinema'      (multisampling=4): subtle DoF + high-threshold Bloom + ACES + mild Vignette + fine sensor grain
 *   - 'balanced'    (multisampling=0): high-threshold Bloom + ACES + mild Vignette
 *   - 'performance' (multisampling=0): pure ACES Filmic tone mapping
 */
export const CinematicPostFX: React.FC = () => {
  const postFx = usePhaseShiftStore((s) => s.settings.postFx);

  useFrame(() => {
    const s = physicsState;
    _focusTarget.set(s.pos.x, s.pos.y + 1.25, s.pos.z);

    // Strictly 0.0 during normal play; brief physical shock only on damage
    if (s.chromaPulseTimer > 0) {
      const env = Math.min(1, s.chromaPulseTimer / 0.28);
      const amt = 0.0008 * env * env;
      _caOffset.set(amt, amt * 0.5);
    } else {
      _caOffset.set(0, 0);
    }
  });

  if (postFx === 'performance') {
    return (
      <EffectComposer key="fx-performance" multisampling={0}>
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  if (postFx === 'balanced') {
    return (
      <EffectComposer key="fx-balanced" multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={2.4} intensity={0.14} radius={0.42} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette eskil={false} offset={0.34} darkness={0.24} />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer key="fx-cinema" multisampling={4}>
      <DepthOfField
        target={_focusTarget}
        worldFocusRange={22}
        bokehScale={0.9}
        resolutionScale={0.5}
      />
      <Bloom mipmapBlur luminanceThreshold={2.4} intensity={0.14} radius={0.42} />
      <ChromaticAberration offset={_caOffset} radialModulation={false} modulationOffset={0.15} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette eskil={false} offset={0.34} darkness={0.28} />
      <Noise opacity={0.012} blendFunction={BlendFunction.SOFT_LIGHT} />
    </EffectComposer>
  );
};
