import React, { useEffect, useMemo } from 'react';
import { SoftShadows, useProgress } from '@react-three/drei';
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
import { CinematicLightingRig } from './worlds/CinematicLightingRig';
import { DualLayerSync } from './worlds/DualLayerSync';
import { DuskLanterns } from './worlds/DuskLanterns';
import { DuskSkySystem } from './worlds/DuskSkySystem';
import { FallingLeavesSystem } from './worlds/FallingLeavesSystem';
import { FantasyWorld, sampleValleyHeight } from './worlds/FantasyWorld';
import { RainWeatherSystem } from './worlds/RainWeatherSystem';
import { SciFiWorld } from './worlds/SciFiWorld';
import { TutorialPrompts3D } from './worlds/TutorialPrompts3D';
import { VolumetricAtmosphere } from './worlds/VolumetricAtmosphere';
import { WetPuddleReflectors } from './worlds/WetPuddleReflectors';

/**
 * Isolated 3D Scene subtree — ONLY subscribes to `runId`, `shadows`, & `highQuality`
 * so 18Hz HUD updates NEVER trigger React re-renders inside the 60 FPS WebGL Canvas!
 */
const SceneContent: React.FC = () => {
  const runId = usePhaseShiftStore((s) => s.runId);
  const shadows = usePhaseShiftStore((s) => s.settings.shadows);
  const highQuality = usePhaseShiftStore((s) => s.settings.highQuality);
  const platforms = useMemo(() => {
    void runId;
    return physicsState.platforms;
  }, [runId]);

  return (
    <>
      {shadows && highQuality && <SoftShadows size={18} samples={16} focus={0.6} />}
      <DuskSkySystem />
      <CinematicLightingRig />
      <DualLayerSync platforms={platforms} />
      <SciFiWorld key={`scifi-${runId}`} platforms={platforms} />
      <FantasyWorld key={`fan-${runId}`} platforms={platforms} />
      <DuskLanterns key={`lanterns-${runId}`} platforms={platforms} />
      <VolumetricAtmosphere key={`vol-${runId}`} platforms={platforms} />
      <FallingLeavesSystem key={`leaves-${runId}`} sampleValleyHeight={sampleValleyHeight} />
      <WetPuddleReflectors key={`wet-${runId}`} platforms={platforms} />
      <RainWeatherSystem key={`rain-${runId}`} platforms={platforms} />
      <RayanController />
      <MayaController />
      <BossController key={`boss-${runId}`} />
      <TutorialPrompts3D />
      {highQuality && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={1.05} intensity={0.45} radius={0.58} />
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
            toneMappingExposure: 1.05,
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
