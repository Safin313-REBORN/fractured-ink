import React, { useEffect, useMemo, useRef } from 'react';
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
import { BlendFunction, Effect, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

const FILMIC_GRADE_FRAG = `
  uniform float uSciFiMix;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = max(inputColor.rgb, vec3(0.0));

    // Fantasy (Maya — Real-Life Golden Dusk):
    // Deep indigo-teal shadow lift, warm skin/foliage midtones, golden-amber lantern highlights
    vec3 fanLift  = vec3(-0.003, 0.003, 0.018);
    vec3 fanGamma = vec3(1.050,  1.028, 0.985);
    vec3 fanGain  = vec3(1.055,  1.015, 0.935);

    // Sci-Fi (Rayan — Moody Cyberpunk Cinema):
    // Cool slate-blue shadows (keeping dark armor readable), crisp cyan midtones, warm amber highlights
    vec3 sciLift  = vec3(-0.004, 0.004, 0.022);
    vec3 sciGamma = vec3(1.025,  1.055, 1.070);
    vec3 sciGain  = vec3(1.045,  1.010, 0.970);

    vec3 lift  = mix(fanLift, sciLift, uSciFiMix);
    vec3 gamma = mix(fanGamma, sciGamma, uSciFiMix);
    vec3 gain  = mix(fanGain, sciGain, uSciFiMix);
    float contrast = mix(1.03, 1.045, uSciFiMix);
    float vibrance = mix(1.07, 1.05, uSciFiMix);

    vec3 graded = c * gain + lift * (vec3(1.0) - c);
    graded = max(graded, vec3(0.0001));
    graded = pow(graded, vec3(1.0) / gamma);

    // Gentle filmic S-contrast around mid-grey
    graded = (graded - 0.5) * contrast + 0.5;
    graded = clamp(graded, 0.0, 1.0);

    // Restrained vibrance protecting already-saturated neons & foliage
    float luma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
    float sat = max(max(graded.r, graded.g), graded.b) - min(min(graded.r, graded.g), graded.b);
    float vibAmt = (vibrance - 1.0) * (1.0 - sat * 0.65);
    graded = mix(vec3(luma), graded, 1.0 + vibAmt);

    outputColor = vec4(clamp(graded, 0.0, 1.0), inputColor.a);
  }
`;

class FilmicColorGradeEffect extends Effect {
  constructor() {
    super('FilmicColorGradeEffect', FILMIC_GRADE_FRAG, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform<number>>([['uSciFiMix', new THREE.Uniform(0.5)]]),
    });
  }
}

// Pre-allocated mutable targets — ZERO per-frame allocations!
const _focusTarget = new THREE.Vector3(0, 1.25, 0);
const _caOffset = new THREE.Vector2(0, 0);

/**
 * Unified Single-Composer Filmic Color Grading & Lens Post-Processing Pipeline:
 *   - 'cinema'      (multisampling=4): DoF + Bloom + Dynamic CA + ACES Filmic + Lift/Gamma/Gain + Vignette + 35mm Grain
 *   - 'balanced'    (multisampling=0): Bloom + Dynamic CA + ACES Filmic + Lift/Gamma/Gain + Vignette
 *   - 'performance' (multisampling=0): ACES Filmic + Lift/Gamma/Gain
 */
export const CinematicPostFX: React.FC = () => {
  const postFx = usePhaseShiftStore((s) => s.settings.postFx);
  const gradeEffect = useMemo(() => new FilmicColorGradeEffect(), []);
  const mixRef = useRef(0.5);

  useEffect(() => {
    return () => {
      gradeEffect.dispose();
    };
  }, [gradeEffect]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const curReality = usePhaseShiftStore.getState().reality;
    const targetMix = curReality === 'SCIFI' ? 1.0 : curReality === 'SYNC' ? 0.5 : 0.0;

    // Crisp ~0.35s cross-lerp between Golden Dusk (Fantasy) & Moody Cyberpunk (Sci-Fi)
    const step = 1 - Math.exp(-(dt / 0.12));
    mixRef.current += (targetMix - mixRef.current) * step;
    const uMix = gradeEffect.uniforms.get('uSciFiMix');
    if (uMix) uMix.value = mixRef.current;

    // Keep shallow DoF dynamically focused right on player chest
    const s = physicsState;
    _focusTarget.set(s.pos.x, s.pos.y + 1.25, s.pos.z);

    // Chromatic aberration stays strictly 0.0 during normal play, pulsing ONLY on Tab Shift or damage!
    if (s.chromaPulseTimer > 0) {
      const env = Math.min(1, s.chromaPulseTimer / 0.28);
      const amt = 0.0026 * env * env;
      _caOffset.set(amt, amt * 0.55);
    } else {
      _caOffset.set(0, 0);
    }
  });

  if (postFx === 'performance') {
    return (
      <EffectComposer key="fx-performance" multisampling={0}>
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <primitive object={gradeEffect} />
      </EffectComposer>
    );
  }

  if (postFx === 'balanced') {
    return (
      <EffectComposer key="fx-balanced" multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={1.05} intensity={0.45} radius={0.58} />
        <ChromaticAberration offset={_caOffset} radialModulation={false} modulationOffset={0.15} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <primitive object={gradeEffect} />
        <Vignette eskil={false} offset={0.22} darkness={0.44} />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer key="fx-cinema" multisampling={4}>
      <DepthOfField
        target={_focusTarget}
        worldFocusRange={18}
        bokehScale={1.8}
        resolutionScale={0.5}
      />
      <Bloom mipmapBlur luminanceThreshold={1.05} intensity={0.45} radius={0.58} />
      <ChromaticAberration offset={_caOffset} radialModulation={false} modulationOffset={0.15} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <primitive object={gradeEffect} />
      <Vignette eskil={false} offset={0.22} darkness={0.48} />
      <Noise opacity={0.025} blendFunction={BlendFunction.SOFT_LIGHT} />
    </EffectComposer>
  );
};
