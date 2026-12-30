import React, { useEffect, useMemo } from 'react';
import { Environment, Lightformer, useProgress } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { BossController } from './characters/BossController';
import { MayaController } from './characters/MayaController';
import { RayanController } from './characters/RayanController';
import { InputController } from './core/InputController';
import './core/ModelUtils'; // triggers local GLB preloads early
import { usePhaseShiftStore } from './core/PhaseShiftManager';
import { physicsState } from './core/PhysicsState';
import { CampaignHub } from './ui/CampaignHub';
import { DialogueBox } from './ui/DialogueBox';
import { DualHUD } from './ui/DualHUD';
import { LoreCodex } from './ui/LoreCodex';
import { SettingsModal } from './ui/SettingsModal';
import { TitleScreen } from './ui/TitleScreen';
import { TutorialHUD } from './ui/TutorialHUD';
import { DualLayerSync } from './worlds/DualLayerSync';
import { FantasyWorld } from './worlds/FantasyWorld';
import { SciFiWorld } from './worlds/SciFiWorld';
import { TutorialPrompts3D } from './worlds/TutorialPrompts3D';

/**
 * 100% local GPU-PMREM HDRI Environment lighting (zero external CDN requests!).
 * Matches metallic cyberpunk chrome reflections (SCIFI) and warm golden forest canopy (FANTASY).
 */
const EnvironmentLightRig: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const isFantasy = reality === 'FANTASY';

  return (
    <Environment key={isFantasy ? 'env-fantasy' : 'env-scifi'} resolution={128} frames={1}>
      {isFantasy ? (
        <>
          <Lightformer form="ring" intensity={2.2} position={[0, 12, 0]} rotation={[Math.PI / 2, 0, 0]} scale={24} color="#fde68a" />
          <Lightformer form="rect" intensity={1.8} position={[-10, 6, 8]} rotation={[0, Math.PI / 3, 0]} scale={[14, 10, 1]} color="#34d399" />
          <Lightformer form="rect" intensity={1.6} position={[10, 4, -6]} rotation={[0, -Math.PI / 2.2, 0]} scale={[16, 8, 1]} color="#fbbf24" />
          <Lightformer form="rect" intensity={0.8} position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[30, 30, 1]} color="#064e3b" />
        </>
      ) : (
        <>
          <Lightformer form="rect" intensity={2.8} position={[0, 10, 4]} rotation={[Math.PI / 2, 0, 0]} scale={[20, 4, 1]} color="#bae6fd" />
          <Lightformer form="rect" intensity={2.2} position={[-12, 4, 6]} rotation={[0, Math.PI / 2.5, 0]} scale={[12, 6, 1]} color="#22d3ee" />
          <Lightformer form="rect" intensity={1.8} position={[12, 6, -4]} rotation={[0, -Math.PI / 2.5, 0]} scale={[14, 6, 1]} color="#f59e0b" />
          <Lightformer form="ring" intensity={1.2} position={[0, 14, -8]} rotation={[Math.PI / 2, 0, 0]} scale={16} color="#0ea5e9" />
          <Lightformer form="rect" intensity={0.65} position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[30, 30, 1]} color="#0f2942" />
        </>
      )}
    </Environment>
  );
};

/**
 * Isolated 3D Scene subtree — ONLY subscribes to `runId` & `highQuality` so 18Hz HUD updates
 * NEVER trigger React re-renders inside the 60 FPS WebGL Canvas!
 */
const SceneContent: React.FC = () => {
  const runId = usePhaseShiftStore((s) => s.runId);
  const highQuality = usePhaseShiftStore((s) => s.settings.highQuality);
  const platforms = useMemo(() => {
    void runId;
    return physicsState.platforms;
  }, [runId]);

  return (
    <>
      <EnvironmentLightRig />
      <DualLayerSync platforms={platforms} />
      <SciFiWorld key={`scifi-${runId}`} platforms={platforms} />
      <FantasyWorld key={`fan-${runId}`} platforms={platforms} />
      <RayanController />
      <MayaController />
      <BossController key={`boss-${runId}`} />
      <TutorialPrompts3D />
      {highQuality && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={1.1} intensity={0.55} radius={0.62} />
        </EffectComposer>
      )}
    </>
  );
};

/** Sleek non-blocking loading screen overlay while local GLB assets stream into memory */
const AssetLoadingOverlay: React.FC = () => {
  const { active, progress, item } = useProgress();
  const screen = usePhaseShiftStore((s) => s.screen);
  if (!active || screen !== 'play') return null;
  const label = item ? item.split('/').pop() : '3D Assets';
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at 50% 45%, rgba(8,26,44,0.96), rgba(4,7,13,0.98))',
        color: '#e2f4ff',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div style={{ fontSize: 12, letterSpacing: 4, color: '#22d3ee', fontWeight: 700, marginBottom: 10 }}>
        STREAMING NEURAL REALITIES
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 3, marginBottom: 18 }}>
        FRACTURED <span style={{ color: '#f5b942' }}>INK</span>
      </div>
      <div style={{ width: 280, height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 99, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${Math.min(100, Math.max(4, progress))}%`,
            background: 'linear-gradient(90deg, #22d3ee, #34d399, #f5b942)',
            transition: 'width 180ms ease-out',
          }}
        />
      </div>
      <div style={{ marginTop: 10, fontSize: 12, opacity: 0.72, letterSpacing: 1 }}>
        Loading {label} · {Math.round(progress)}%
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const screen = usePhaseShiftStore((s) => s.screen);
  const shadows = usePhaseShiftStore((s) => s.settings.shadows);
  const highQuality = usePhaseShiftStore((s) => s.settings.highQuality);

  useEffect(() => {
    InputController.init();
    return () => {
      InputController.dispose();
    };
  }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#05080d', overflow: 'hidden' }}>
      {/* Persistently mounted WebGL Canvas prevents THREE.WebGLRenderer Context Lost on screen switches! */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          visibility: screen === 'play' ? 'visible' : 'hidden',
          pointerEvents: screen === 'play' ? 'auto' : 'none',
        }}
      >
        <Canvas
          frameloop={screen === 'play' ? 'always' : 'demand'}
          shadows={shadows ? 'soft' : false}
          dpr={highQuality ? [1, 1.5] : 1}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.1,
          }}
          camera={{ fov: 50, near: 0.1, far: 360, position: [2, 5.2, 13.0] }}
        >
          <React.Suspense fallback={null}>
            <SceneContent />
          </React.Suspense>
        </Canvas>
      </div>

      <AssetLoadingOverlay />

      {screen === 'play' && (
        <>
          <DualHUD />
          <TutorialHUD />
          <DialogueBox />
          <LoreCodex />
        </>
      )}

      {screen === 'hub' && <CampaignHub />}
      {screen === 'title' && <TitleScreen />}

      <SettingsModal />
    </div>
  );
};

export default App;
