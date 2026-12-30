import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Flame,
  HelpCircle,
  Home,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { PLAYABLE_CHAPTER_IDS, PlayableChapterId, usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState, resolveSwapUnstuck, respawnAtCheckpoint3D } from '../core/PhysicsState';

export const DualHUD: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const cameraMode = usePhaseShiftStore((s) => s.cameraMode);
  const pointerLocked = usePhaseShiftStore((s) => s.pointerLocked);
  const cycleCameraMode = usePhaseShiftStore((s) => s.cycleCameraMode);
  const timeStopOrbit = usePhaseShiftStore((s) => s.timeStopOrbit);
  const toggleTimeStopOrbit = usePhaseShiftStore((s) => s.toggleTimeStopOrbit);
  const chapter = usePhaseShiftStore((s) => s.chapter);
  const shiftCount = usePhaseShiftStore((s) => s.shiftCount);
  const shiftPulse = usePhaseShiftStore((s) => s.shiftPulse);

  const hp = usePhaseShiftStore((s) => s.hp);
  const maxHp = usePhaseShiftStore((s) => s.maxHp);
  const overclock = usePhaseShiftStore((s) => s.overclock);
  const overclockActive = usePhaseShiftStore((s) => s.overclockActive);
  const katanaCharge = usePhaseShiftStore((s) => s.katanaCharge);
  const parryActive = usePhaseShiftStore((s) => s.parryActive);
  const gravityInverted = usePhaseShiftStore((s) => s.gravityInverted);

  const spiritEnergy = usePhaseShiftStore((s) => s.spiritEnergy);
  const maxSpiritEnergy = usePhaseShiftStore((s) => s.maxSpiritEnergy);
  const wolfActive = usePhaseShiftStore((s) => s.wolfActive);
  const hawkActive = usePhaseShiftStore((s) => s.hawkActive);
  const shieldActive = usePhaseShiftStore((s) => s.shieldActive);

  const allowSync = usePhaseShiftStore((s) => s.allowSync);
  const syncCharge = usePhaseShiftStore((s) => s.syncCharge);
  const syncActive = usePhaseShiftStore((s) => s.syncActive);
  const syncTimeLeft = usePhaseShiftStore((s) => s.syncTimeLeft);
  const bossHud = usePhaseShiftStore((s) => s.bossHud);

  const speed = usePhaseShiftStore((s) => s.speed);
  const collectedPages = usePhaseShiftStore((s) => s.collectedPages);
  const totalPages = usePhaseShiftStore((s) => s.totalPages);
  const elapsedSec = usePhaseShiftStore((s) => s.elapsedSec);
  const lastRank = usePhaseShiftStore((s) => s.lastRank);

  const toast = usePhaseShiftStore((s) => s.toast);
  const helpOpen = usePhaseShiftStore((s) => s.helpOpen);
  const paused = usePhaseShiftStore((s) => s.paused);
  const failed = usePhaseShiftStore((s) => s.failed);
  const chapterCleared = usePhaseShiftStore((s) => s.chapterCleared);

  const triggerPhaseShift = usePhaseShiftStore((s) => s.triggerPhaseShift);
  const activateSyncMode = usePhaseShiftStore((s) => s.activateSyncMode);
  const launchChapter = usePhaseShiftStore((s) => s.launchChapter);
  const setScreen = usePhaseShiftStore((s) => s.setScreen);
  const toggleCodex = usePhaseShiftStore((s) => s.toggleCodex);
  const toggleHelp = usePhaseShiftStore((s) => s.toggleHelp);
  const toggleSettings = usePhaseShiftStore((s) => s.toggleSettings);
  const togglePause = usePhaseShiftStore((s) => s.togglePause);
  const toggleSkipTutorial = usePhaseShiftStore((s) => s.toggleSkipTutorial);
  const cycleWeatherMode = usePhaseShiftStore((s) => s.cycleWeatherMode);
  const cycleVolumetricFog = usePhaseShiftStore((s) => s.cycleVolumetricFog);
  const cyclePostFxMode = usePhaseShiftStore((s) => s.cyclePostFxMode);
  const skipTutorial = usePhaseShiftStore((s) => s.settings.skipTutorial);
  const weather = usePhaseShiftStore((s) => s.settings.weather);
  const volumetricFog = usePhaseShiftStore((s) => s.settings.volumetricFog);
  const postFx = usePhaseShiftStore((s) => s.settings.postFx);
  const setFailed = usePhaseShiftStore((s) => s.setFailed);

  const isSci = reality === 'SCIFI';
  const isSync = reality === 'SYNC';

  const handleShiftClick = () => {
    triggerPhaseShift([physicsState.pos.x, physicsState.pos.y + 1, physicsState.pos.z]);
    resolveSwapUnstuck(usePhaseShiftStore.getState().reality);
  };

  const handleRespawn = () => {
    respawnAtCheckpoint3D();
    setFailed(false);
  };

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const idx = PLAYABLE_CHAPTER_IDS.indexOf(chapter);
  const nextChapter: PlayableChapterId | null =
    idx >= 0 && idx < PLAYABLE_CHAPTER_IDS.length - 1 ? PLAYABLE_CHAPTER_IDS[idx + 1] : null;

  return (
    <>
      {shiftPulse && (
        <div
          key={shiftPulse.id}
          className={shiftPulse.to === 'SCIFI' ? 'anim-flash-scifi' : 'anim-flash-fantasy'}
          style={{ position: 'fixed', inset: 0, zIndex: 12, pointerEvents: 'none' }}
        />
      )}

      {/* Subtle Real-Life Lens Atmosphere Tint (lightened so post-processing Vignette handles corner falloff) */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 6,
          pointerEvents: 'none',
          background:
            isSci
              ? 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 70%, rgba(6,24,42,0.12) 100%)'
              : isSync
                ? 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 68%, rgba(245,185,66,0.08) 100%)'
                : 'radial-gradient(circle at 82% 14%, rgba(254,243,199,0.09) 0%, rgba(52,211,153,0.03) 28%, rgba(0,0,0,0) 56%), radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 72%, rgba(6,28,22,0.10) 100%)',
        }}
      />
      {hp <= 2 && !failed && !chapterCleared && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 11,
            pointerEvents: 'none',
            boxShadow: 'inset 0 0 110px rgba(225,29,72,0.52)',
          }}
        />
      )}

      {/* TOP SYMMETRICAL DUAL HUD */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 20,
          padding: '12px 18px 0',
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'flex-start',
          gap: '10px',
          pointerEvents: 'none',
        }}
      >
        {/* LEFT: RAYAN */}
        <div
          style={{
            justifySelf: 'start',
            width: 'min(320px, 31vw)',
            padding: '10px 14px',
            borderRadius: '6px',
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
            background: isSci || isSync ? 'linear-gradient(135deg, rgba(5,22,36,0.9), rgba(8,44,62,0.74))' : 'rgba(8,14,22,0.56)',
            border: `1px solid ${isSci || isSync ? 'rgba(34,211,238,0.72)' : 'rgba(34,211,238,0.2)'}`,
            backdropFilter: 'blur(12px)',
            opacity: isSci || isSync ? 1 : 0.68,
            pointerEvents: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '7px' }}>
            <img src="/assets/art/portrait-rayan.png" alt="Rayan" style={{ width: '36px', height: '36px', borderRadius: '4px', objectFit: 'cover', objectPosition: 'center top', border: '1px solid rgba(34,211,238,0.7)' }} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-scifi" style={{ fontSize: '0.74rem', fontWeight: 800, color: '#67e8f9' }}>RAYAN</span>
                <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#94a3b8' }}>HP {hp}/{maxHp}</span>
              </div>
              <div style={{ display: 'flex', gap: '3px', marginTop: '4px' }}>
                {Array.from({ length: maxHp }).map((_, i) => (
                  <div key={i} style={{ flex: 1, height: '6px', borderRadius: '1px', background: i < hp ? 'linear-gradient(90deg, #06b6d4, #67e8f9)' : 'rgba(15,23,42,0.88)' }} />
                ))}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '5px' }}>
            <span className="font-mono-tech" style={{ fontSize: '0.56rem', color: '#67e8f9', whiteSpace: 'nowrap', width: '74px' }}>
              <Zap size={10} style={{ display: 'inline', verticalAlign: '-1px', marginRight: '3px' }} />OVERCLOCK
            </span>
            <div style={{ flex: 1, height: '5px', background: 'rgba(15,23,42,0.9)', borderRadius: '2px', overflow: 'hidden' }}>
              <div style={{ width: `${overclock}%`, height: '100%', background: overclockActive ? '#fde68a' : '#22d3ee' }} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span className="font-mono-tech" style={{ fontSize: '0.56rem', color: '#38bdf8', whiteSpace: 'nowrap', width: '74px' }}>
              <Swords size={10} style={{ display: 'inline', verticalAlign: '-1px', marginRight: '3px' }} />KATANA [J]
            </span>
            <div style={{ flex: 1, height: '5px', background: 'rgba(15,23,42,0.9)', borderRadius: '2px', overflow: 'hidden' }}>
              <div style={{ width: `${katanaCharge}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7, #67e8f9)' }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            <span className="font-mono-tech" style={{ fontSize: '0.54rem', padding: '2px 5px', borderRadius: '2px', border: `1px solid ${parryActive ? '#67e8f9' : 'rgba(34,211,238,0.28)'}`, color: '#a5f3fc' }}>K PARRY</span>
            <span className="font-mono-tech" style={{ fontSize: '0.54rem', padding: '2px 5px', borderRadius: '2px', border: '1px solid rgba(34,211,238,0.28)', color: '#a5f3fc' }}>E GRAPPLE</span>
            <span className="font-mono-tech" style={{ fontSize: '0.54rem', padding: '2px 5px', borderRadius: '2px', border: `1px solid ${gravityInverted ? '#fde68a' : 'rgba(34,211,238,0.28)'}`, color: gravityInverted ? '#fef3c7' : '#a5f3fc' }}>G GRAV</span>
          </div>
        </div>

        {/* CENTER: PHASE-SHIFT CORE */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', pointerEvents: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handleShiftClick}
              style={{
                cursor: 'pointer',
                padding: '7px 18px',
                borderRadius: '999px',
                border: `1px solid ${isSync ? '#fde68a' : isSci ? '#67e8f9' : '#fbbf24'}`,
                background: isSync
                  ? 'linear-gradient(90deg, rgba(6,182,212,0.85), rgba(245,185,66,0.85))'
                  : isSci
                    ? 'linear-gradient(135deg, rgba(6,40,61,0.95), rgba(8,145,178,0.75))'
                    : 'linear-gradient(135deg, rgba(16,52,40,0.95), rgba(180,120,24,0.72))',
                color: '#f8fafc',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span className={isSci ? 'font-scifi' : 'font-mythic'} style={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em' }}>
                {isSync ? 'SYNC // INK-PLASMA' : isSci ? 'SCIFI // RAYAN' : 'FANTASY // MAYA'}
              </span>
              <span className="font-mono-tech" style={{ fontSize: '0.56rem', padding: '2px 5px', borderRadius: '4px', background: 'rgba(0,0,0,0.42)' }}>TAB</span>
            </button>

            {allowSync && (
              <button
                onClick={() => activateSyncMode([physicsState.pos.x, physicsState.pos.y + 1, physicsState.pos.z])}
                className="font-mono-tech"
                style={{
                  cursor: 'pointer',
                  padding: '7px 11px',
                  borderRadius: '999px',
                  background: syncActive ? '#f5b942' : syncCharge >= 100 ? 'linear-gradient(90deg, rgba(34,211,238,0.55), rgba(245,185,66,0.65))' : 'rgba(15,23,42,0.85)',
                  border: `1px solid ${syncCharge >= 100 || syncActive ? '#fde68a' : '#475569'}`,
                  color: syncActive ? '#05080d' : '#fef3c7',
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Flame size={12} /> {syncActive ? `${syncTimeLeft.toFixed(1)}s` : `${Math.floor(syncCharge)}% [F]`}
              </button>
            )}
          </div>

          <div
            className="font-mono-tech"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '4px 12px',
              borderRadius: '999px',
              background: 'rgba(7,12,20,0.84)',
              border: '1px solid rgba(148,163,184,0.24)',
              fontSize: '0.6rem',
              color: '#cbd5e1',
            }}
          >
            <strong style={{ color: '#e2e8f0' }}>CH {chapter}</strong>
            <span style={{ color: '#475569' }}>|</span>
            <span style={{ color: '#fde68a' }}>PAGES {collectedPages.length}/{totalPages}</span>
            <span style={{ color: '#475569' }}>|</span>
            <span style={{ color: '#67e8f9' }}>v {speed.toFixed(1)}</span>
            <span style={{ color: '#475569' }}>|</span>
            <span>SHIFTS {shiftCount}</span>
            <span style={{ color: '#475569' }}>|</span>
            <span>{fmtTime(elapsedSec)}</span>
            <span style={{ color: '#475569' }}>|</span>
            <button
              onClick={cycleCameraMode}
              title="Switch Camera (B)"
              style={{
                cursor: 'pointer',
                background: 'rgba(15,23,42,0.8)',
                border: '1px solid rgba(34,211,238,0.4)',
                color: '#a5f3fc',
                borderRadius: '4px',
                padding: '1px 6px',
                fontSize: '0.54rem',
                fontWeight: 700,
              }}
            >
              CAM: {cameraMode === 'firstperson' ? '1ST-P' : '360° TPS'} [B]
            </button>
            <span style={{ color: '#475569' }}>|</span>
            <button
              onClick={toggleTimeStopOrbit}
              title="Time-Stop 360° Orbit Camera (P)"
              style={{
                cursor: 'pointer',
                background: timeStopOrbit ? 'rgba(245,185,66,0.28)' : 'rgba(15,23,42,0.8)',
                border: `1px solid ${timeStopOrbit ? '#fbbf24' : 'rgba(245,185,66,0.38)'}`,
                color: timeStopOrbit ? '#fef3c7' : '#fde68a',
                borderRadius: '4px',
                padding: '1px 6px',
                fontSize: '0.54rem',
                fontWeight: 700,
              }}
            >
              {timeStopOrbit ? 'FROZEN [P]' : 'ORBIT [P]'}
            </button>
            <span style={{ color: '#475569' }}>|</span>
            <button onClick={toggleCodex} title="Lore Codex (C)" style={{ background: 'none', border: 'none', color: '#fde68a', cursor: 'pointer', display: 'flex' }}><BookOpen size={13} /></button>
            <button onClick={toggleHelp} title="Controls" style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}><HelpCircle size={13} /></button>
            <button onClick={toggleSettings} title="Settings" style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}><Settings size={13} /></button>
            <button onClick={togglePause} title="Pause (Esc)" style={{ background: 'none', border: 'none', color: '#67e8f9', cursor: 'pointer', display: 'flex' }}>{paused ? <Play size={13} /> : <Pause size={13} />}</button>
          </div>
        </div>

        {/* RIGHT: MAYA */}
        <div
          style={{
            justifySelf: 'end',
            width: 'min(320px, 31vw)',
            padding: '10px 14px',
            borderRadius: '6px',
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 14px 100%)',
            background: !isSci ? 'linear-gradient(135deg, rgba(10,32,24,0.9), rgba(46,32,12,0.74))' : 'rgba(10,16,18,0.56)',
            border: `1px solid ${!isSci ? 'rgba(245,185,66,0.72)' : 'rgba(52,211,153,0.2)'}`,
            backdropFilter: 'blur(12px)',
            opacity: !isSci ? 1 : 0.68,
            pointerEvents: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '7px' }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#94a3b8' }}>{shieldActive ? 'SHIELD ON' : `${Math.floor(spiritEnergy)}% INK`}</span>
                <span className="font-mythic" style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fde68a' }}>MAYA</span>
              </div>
              <div style={{ height: '6px', marginTop: '4px', background: 'rgba(15,23,42,0.88)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${(spiritEnergy / maxSpiritEnergy) * 100}%`, height: '100%', background: 'linear-gradient(90deg, #10b981, #f5b942)' }} />
              </div>
            </div>
            <img src="/assets/art/portrait-maya.png" alt="Maya" style={{ width: '36px', height: '36px', borderRadius: '4px', objectFit: 'cover', objectPosition: 'center top', border: '1px solid rgba(245,185,66,0.75)' }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <div style={{ flex: 1, height: '5px', background: 'rgba(15,23,42,0.9)', borderRadius: '2px', overflow: 'hidden' }}>
              <div style={{ width: '100%', height: '100%', background: 'linear-gradient(90deg, #34d399, #fde68a)' }} />
            </div>
            <span className="font-mono-tech" style={{ fontSize: '0.56rem', color: '#fde68a', whiteSpace: 'nowrap' }}>
              <Sparkles size={10} style={{ display: 'inline', verticalAlign: '-1px', marginRight: '5px' }} />INK BLOOM [E/J]
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px', flexWrap: 'wrap' }}>
            <span className="font-mono-tech" style={{ fontSize: '0.54rem', padding: '2px 5px', borderRadius: '2px', border: `1px solid ${wolfActive ? '#fbbf24' : 'rgba(52,211,153,0.28)'}`, color: '#d1fae5' }}>K WOLF</span>
            <span className="font-mono-tech" style={{ fontSize: '0.54rem', padding: '2px 5px', borderRadius: '2px', border: `1px solid ${hawkActive ? '#fbbf24' : 'rgba(52,211,153,0.28)'}`, color: '#d1fae5' }}>SPC HAWK</span>
            <span className="font-mono-tech" style={{ fontSize: '0.54rem', padding: '2px 5px', borderRadius: '2px', border: `1px solid ${shieldActive ? '#fbbf24' : 'rgba(52,211,153,0.28)'}`, color: '#d1fae5' }}>R SHIELD</span>
          </div>
        </div>
      </div>

      {/* DUAL-CORE BOSS BAR */}
      {bossHud && (
        <div
          style={{
            position: 'fixed',
            top: '102px',
            left: 0,
            right: 0,
            zIndex: 18,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div style={{ width: 'min(620px, 88vw)', padding: '10px 16px', borderRadius: '8px', background: 'rgba(8,10,16,0.9)', border: '1px solid rgba(245,185,66,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
              <span className="font-scifi" style={{ fontSize: '0.78rem', fontWeight: 800, color: '#f8fafc' }}>
                {bossHud.name} <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#f5b942', marginLeft: '8px' }}>P{bossHud.phase} · {bossHud.stateLabel}</span>
              </span>
              <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#94a3b8' }}>
                {bossHud.scifiHp}/{bossHud.scifiMaxHp} STEEL · {bossHud.fantasyHp}/{bossHud.fantasyMaxHp} INK
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div style={{ height: '8px', background: '#0f172a', borderRadius: '3px', overflow: 'hidden', border: '1px solid rgba(34,211,238,0.45)' }}>
                <div style={{ width: `${(bossHud.scifiHp / bossHud.scifiMaxHp) * 100}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7, #22d3ee)' }} />
              </div>
              <div style={{ height: '8px', background: '#0f172a', borderRadius: '3px', overflow: 'hidden', border: '1px solid rgba(52,211,153,0.45)' }}>
                <div style={{ width: `${(bossHud.fantasyHp / bossHud.fantasyMaxHp) * 100}%`, height: '100%', background: 'linear-gradient(90deg, #10b981, #f5b942)' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Centered Toast */}
      {toast && (
        <div style={{ position: 'fixed', top: bossHud ? '168px' : '108px', left: 0, right: 0, zIndex: 22, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div className="font-mono-tech anim-fade-in-up" style={{ padding: '6px 15px', borderRadius: '4px', background: 'rgba(6,12,22,0.9)', border: `1px solid ${isSci ? 'rgba(34,211,238,0.6)' : 'rgba(245,185,66,0.65)'}`, color: '#f8fafc', fontSize: '0.68rem', letterSpacing: '0.1em' }}>
            {toast}
          </div>
        </div>
      )}

      {/* Controls Overlay */}
      {helpOpen && (
        <div style={{ position: 'fixed', top: '108px', left: 0, right: 0, zIndex: 35, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ pointerEvents: 'auto', width: 'min(520px, 92vw)', padding: '18px 22px', borderRadius: '10px', background: 'rgba(6,10,18,0.95)', border: '1px solid rgba(34,211,238,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span className="font-scifi" style={{ fontSize: '0.8rem', color: '#67e8f9' }}>3D CONTROLS</span>
              <button onClick={toggleHelp} className="font-mono-tech" style={{ cursor: 'pointer', background: 'none', border: '1px solid #475569', color: '#cbd5e1', padding: '3px 9px', borderRadius: '4px', fontSize: '0.66rem' }}>Close</button>
            </div>
            <div className="font-mono-tech" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.68rem', color: '#cbd5e1' }}>
              <div><strong style={{ color: '#22d3ee' }}>WASD / Arrows</strong> Camera-Relative 360°</div>
              <div><strong style={{ color: '#22d3ee' }}>Mouse / Drag</strong> 360° Orbit Camera</div>
              <div><strong style={{ color: '#22d3ee' }}>Shift</strong> Sprint Run</div>
              <div><strong style={{ color: '#22d3ee' }}>Space</strong> Jump / Double-Jump</div>
              <div><strong style={{ color: '#f5b942' }}>Tab / Q / R1</strong> Phase-Shift</div>
              <div><strong style={{ color: '#f5b942' }}>F</strong> Sync Mode (Ch 8 / 44)</div>
              <div><strong style={{ color: '#22d3ee' }}>J / Click</strong> Katana / Spirit Orb</div>
              <div><strong style={{ color: '#34d399' }}>K / R-Click</strong> Parry / Wolf Dash</div>
              <div><strong style={{ color: '#34d399' }}>E</strong> Grapple / Vine / Ink Bloom</div>
              <div><strong style={{ color: '#22d3ee' }}>R / G / B</strong> Clock·Shield / Grav / Cam</div>
              <div><strong style={{ color: '#fbbf24' }}>P / Scroll</strong> Time-Stop 360° Orbit / Zoom</div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MENU */}
      {paused && !failed && !chapterCleared && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(5,8,13,0.78)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 'min(420px, 90vw)', padding: '26px', borderRadius: '10px', background: 'rgba(7,12,22,0.96)', border: '1px solid rgba(34,211,238,0.55)', textAlign: 'center' }}>
            <div className="font-mono-tech" style={{ fontSize: '0.64rem', letterSpacing: '0.2em', color: '#67e8f9', marginBottom: '5px' }}>SIMULATION PAUSED</div>
            <h2 className="font-scifi" style={{ fontSize: '1.4rem', color: '#f8fafc', marginBottom: '20px' }}>CHAPTER {chapter}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              <button onClick={togglePause} className="font-scifi" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: 'rgba(8,145,178,0.65)', border: '1px solid #67e8f9', color: '#fff', fontSize: '0.78rem' }}><Play size={14} /> Resume</button>
              <button onClick={() => launchChapter(chapter)} className="font-mono-tech" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: 'rgba(16,52,40,0.75)', border: '1px solid #34d399', color: '#d1fae5', fontSize: '0.74rem' }}><RotateCcw size={14} /> Restart Chapter</button>
              <button onClick={toggleSkipTutorial} className="font-mono-tech" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: skipTutorial ? 'rgba(245,185,66,0.18)' : 'rgba(15,23,42,0.8)', border: `1px solid ${skipTutorial ? '#f5b942' : '#475569'}`, color: skipTutorial ? '#fde68a' : '#e2e8f0', fontSize: '0.74rem' }}>
                {skipTutorial ? 'Show Tutorial (Ch 1–4)' : 'Skip Tutorial'}
              </button>
              <button onClick={cycleWeatherMode} className="font-mono-tech" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: weather === 'off' ? 'rgba(15,23,42,0.8)' : 'rgba(8,48,68,0.68)', border: `1px solid ${weather === 'off' ? '#475569' : weather === 'light' ? '#f5b942' : '#22d3ee'}`, color: weather === 'off' ? '#94a3b8' : '#e0f9ff', fontSize: '0.74rem' }}>
                Weather: {weather.toUpperCase()}
              </button>
              <button onClick={cycleVolumetricFog} className="font-mono-tech" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: volumetricFog === 'off' ? 'rgba(15,23,42,0.8)' : 'rgba(10,44,34,0.68)', border: `1px solid ${volumetricFog === 'off' ? '#475569' : volumetricFog === 'medium' ? '#f5b942' : '#34d399'}`, color: volumetricFog === 'off' ? '#94a3b8' : volumetricFog === 'medium' ? '#fef3c7' : '#d1fae5', fontSize: '0.74rem' }}>
                Volumetric Fog: {volumetricFog.toUpperCase()}
              </button>
              <button onClick={cyclePostFxMode} className="font-mono-tech" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: postFx === 'performance' ? 'rgba(15,23,42,0.8)' : postFx === 'balanced' ? 'rgba(8,48,68,0.68)' : 'rgba(66,42,10,0.68)', border: `1px solid ${postFx === 'performance' ? '#475569' : postFx === 'balanced' ? '#22d3ee' : '#f5b942'}`, color: postFx === 'performance' ? '#94a3b8' : postFx === 'balanced' ? '#e0f9ff' : '#fef3c7', fontSize: '0.74rem' }}>
                Post-FX: {postFx.toUpperCase()}
              </button>
              <button onClick={toggleSettings} className="font-mono-tech" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: 'rgba(15,23,42,0.8)', border: '1px solid #475569', color: '#e2e8f0', fontSize: '0.74rem' }}><Settings size={14} /> Settings</button>
              <button onClick={() => setScreen('hub', 'campaign')} className="font-mono-tech" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: 'rgba(15,23,42,0.8)', border: '1px solid #475569', color: '#fde68a', fontSize: '0.74rem' }}><Compass size={14} /> 55-Chapter Hub</button>
              <button onClick={() => setScreen('title')} className="font-mono-tech" style={{ cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '7px', padding: '10px', borderRadius: '5px', background: 'rgba(15,23,42,0.8)', border: '1px solid #334155', color: '#94a3b8', fontSize: '0.74rem' }}><Home size={14} /> Main Menu</button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / SIGNAL FRACTURED */}
      {failed && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 55, background: 'rgba(5,8,13,0.8)', backdropFilter: 'blur(8px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '20px' }}>
          <Shield size={42} color="#fb7185" style={{ marginBottom: '10px' }} />
          <h2 className="font-scifi" style={{ fontSize: '1.8rem', color: '#fda4af', marginBottom: '6px' }}>SIGNAL FRACTURED</h2>
          <p className="font-mono-tech" style={{ fontSize: '0.76rem', color: '#cbd5e1', marginBottom: '22px' }}>Resync instantly at your last checkpoint or restart the chapter.</p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button onClick={handleRespawn} className="font-scifi" style={{ cursor: 'pointer', padding: '11px 22px', borderRadius: '5px', background: 'rgba(8,145,178,0.75)', border: '1px solid #67e8f9', color: '#fff', fontSize: '0.8rem' }}>Respawn Checkpoint</button>
            <button onClick={() => launchChapter(chapter)} className="font-mono-tech" style={{ cursor: 'pointer', padding: '11px 18px', borderRadius: '5px', background: 'rgba(15,23,42,0.85)', border: '1px solid #fbbf24', color: '#fef3c7', fontSize: '0.74rem' }}>Restart Chapter</button>
            <button onClick={() => setScreen('hub', 'campaign')} className="font-mono-tech" style={{ cursor: 'pointer', padding: '11px 18px', borderRadius: '5px', background: 'rgba(15,23,42,0.85)', border: '1px solid #475569', color: '#cbd5e1', fontSize: '0.74rem' }}>Campaign Hub</button>
          </div>
        </div>
      )}

      {/* Subtle Time-Stop / Bullet-Time Radial Edge Frame */}
      {timeStopOrbit && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 13,
            pointerEvents: 'none',
            boxShadow: 'inset 0 0 96px rgba(34,211,238,0.28), inset 0 0 180px rgba(4,8,16,0.52)',
          }}
        />
      )}

      {/* Subtle 360° Camera Hint Pill */}
      {(timeStopOrbit || (!pointerLocked && !paused && !failed && !chapterCleared && !helpOpen)) && (
        <div
          style={{
            position: 'fixed',
            bottom: '14px',
            left: 0,
            right: 0,
            zIndex: 14,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            className="font-mono-tech"
            style={{
              padding: '5px 14px',
              borderRadius: '999px',
              background: timeStopOrbit ? 'rgba(12,24,38,0.88)' : 'rgba(6,12,22,0.72)',
              border: `1px solid ${timeStopOrbit ? 'rgba(245,185,66,0.65)' : 'rgba(34,211,238,0.28)'}`,
              color: timeStopOrbit ? '#fef3c7' : '#cbd5e1',
              fontSize: '0.58rem',
              letterSpacing: '0.08em',
            }}
          >
            {timeStopOrbit
              ? <>TIME-STOP ORBIT ACTIVE · Drag / <strong style={{ color: '#67e8f9' }}>A·D</strong> Orbit 360° · <strong style={{ color: '#fde68a' }}>Scroll / W·S</strong> Zoom · <strong style={{ color: '#34d399' }}>P</strong> Resume</>
              : cameraMode === 'firstperson'
                ? <>Click to Lock 1ST-P Look · <strong style={{ color: '#67e8f9' }}>WASD</strong> Move · <strong style={{ color: '#fde68a' }}>B</strong> 360° TPS · <strong style={{ color: '#34d399' }}>TAB</strong> Shift</>
                : <>Click Canvas to Lock 360° Camera · Drag Mouse to Orbit · <strong style={{ color: '#67e8f9' }}>WASD</strong> Move · <strong style={{ color: '#fde68a' }}>P</strong> Time-Stop · <strong style={{ color: '#34d399' }}>TAB</strong> Shift</>}
          </div>
        </div>
      )}

      {/* VICTORY / CHAPTER CLEARED */}
      {chapterCleared && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(5,8,13,0.8)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 'min(480px, 92vw)', padding: '30px', borderRadius: '12px', textAlign: 'center', background: 'linear-gradient(145deg, rgba(6,28,42,0.96), rgba(14,34,26,0.96), rgba(32,22,10,0.94))', border: '1px solid rgba(245,185,66,0.7)' }}>
            <div className="font-mono-tech" style={{ fontSize: '0.68rem', letterSpacing: '0.2em', color: '#34d399', marginBottom: '6px' }}>RIFT SYNCHRONIZED</div>
            <h2 className="font-scifi" style={{ fontSize: '1.6rem', color: '#f8fafc', marginBottom: '16px' }}>CHAPTER {chapter} CLEARED</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '22px' }}>
              {[
                { l: 'RANK', v: lastRank, c: '#fbbf24' },
                { l: 'TIME', v: fmtTime(elapsedSec), c: '#f8fafc' },
                { l: 'SHIFTS', v: String(shiftCount), c: '#67e8f9' },
                { l: 'PAGES', v: `${collectedPages.length}/${totalPages}`, c: '#34d399' },
              ].map((st) => (
                <div key={st.l} style={{ padding: '10px 6px', borderRadius: '6px', background: 'rgba(5,10,18,0.75)', border: '1px solid rgba(148,163,184,0.22)' }}>
                  <div className="font-mono-tech" style={{ fontSize: '0.56rem', color: '#94a3b8' }}>{st.l}</div>
                  <div className="font-scifi" style={{ fontSize: '1.15rem', fontWeight: 800, color: st.c }}>{st.v}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {nextChapter && (
                <button onClick={() => launchChapter(nextChapter)} className="font-scifi" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '5px', background: 'rgba(8,145,178,0.75)', border: '1px solid #67e8f9', color: '#fff', fontSize: '0.76rem' }}>
                  Next: Ch {nextChapter} <ArrowRight size={14} />
                </button>
              )}
              <button onClick={() => launchChapter(chapter)} className="font-mono-tech" style={{ cursor: 'pointer', padding: '10px 16px', borderRadius: '5px', background: 'rgba(15,23,42,0.85)', border: '1px solid #34d399', color: '#d1fae5', fontSize: '0.72rem' }}>Replay</button>
              <button onClick={() => setScreen('hub', 'campaign')} className="font-mono-tech" style={{ cursor: 'pointer', padding: '10px 16px', borderRadius: '5px', background: 'rgba(15,23,42,0.85)', border: '1px solid #475569', color: '#cbd5e1', fontSize: '0.72rem' }}>Hub</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
