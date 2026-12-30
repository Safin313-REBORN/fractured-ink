import React, { useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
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
import { DualLayerSync } from './worlds/DualLayerSync';
import { FantasyWorld } from './worlds/FantasyWorld';
import { SciFiWorld } from './worlds/SciFiWorld';

/**
 * Isolated 3D Scene subtree — ONLY subscribes to `chapter` so 18Hz HUD updates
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
      <SciFiWorld platforms={platforms} />
      <FantasyWorld platforms={platforms} />
      <RayanController />
      <MayaController />
      <BossController />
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
      {screen === 'play' && (
        <>
          <Canvas
            shadows={shadows}
            dpr={highQuality ? [1, 1.5] : 1}
            camera={{ fov: 48, near: 0.1, far: 160, position: [2, 5.5, 14.5] }}
          >
            <SceneContent />
          </Canvas>
          <DualHUD />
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
