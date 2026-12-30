import React, { useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { BossController } from './characters/BossController';
import { MayaController } from './characters/MayaController';
import { RayanController } from './characters/RayanController';
import { InputController } from './core/InputController';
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
 * Isolated 3D Scene subtree — ONLY subscribes to `runId` so 18Hz HUD updates
 * NEVER trigger React re-renders inside the 60 FPS WebGL Canvas!
 */
const SceneContent: React.FC = () => {
  const runId = usePhaseShiftStore((s) => s.runId);
  const platforms = useMemo(() => {
    void runId;
    return physicsState.platforms;
  }, [runId]);

  return (
    <>
      <DualLayerSync platforms={platforms} />
      <SciFiWorld key={`scifi-${runId}`} platforms={platforms} />
      <FantasyWorld key={`fan-${runId}`} platforms={platforms} />
      <RayanController />
      <MayaController />
      <BossController key={`boss-${runId}`} />
      <TutorialPrompts3D />
    </>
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
          shadows={shadows}
          dpr={highQuality ? [1, 1.5] : 1}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
          camera={{ fov: 48, near: 0.1, far: 180, position: [2, 5.5, 14.5] }}
        >
          <SceneContent />
        </Canvas>
      </div>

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
