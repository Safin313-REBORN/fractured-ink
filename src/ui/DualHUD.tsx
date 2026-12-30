import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  HelpCircle,
  Home,
  Pause,
  Play,
  RotateCcw,
  Settings,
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
  const katanaCharge = usePhaseShiftStore((s) => s.katanaCharge);
  const spiritEnergy = usePhaseShiftStore((s) => s.spiritEnergy);
  const maxSpiritEnergy = usePhaseShiftStore((s) => s.maxSpiritEnergy);

  const allowSync = usePhaseShiftStore((s) => s.allowSync);
  const syncCharge = usePhaseShiftStore((s) => s.syncCharge);
  const syncActive = usePhaseShiftStore((s) => s.syncActive);
  const syncTimeLeft = usePhaseShiftStore((s) => s.syncTimeLeft);
  const bossHud = usePhaseShiftStore((s) => s.bossHud);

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

  const panelStyle: React.CSSProperties = {
    background: 'rgba(12, 14, 18, 0.76)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: '4px',
    backdropFilter: 'blur(10px)',
    pointerEvents: 'auto',
  };

  const menuBtnStyle: React.CSSProperties = {
    cursor: 'pointer',
    display: 'inline-flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '7px',
    padding: '10px 14px',
    borderRadius: '3px',
    background: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    color: '#eceef2',
    fontSize: '0.76rem',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
  };

  return (
    <>
      {shiftPulse && (
        <div
          key={shiftPulse.id}
          className="anim-flash-scifi"
          style={{ position: 'fixed', inset: 0, zIndex: 12, pointerEvents: 'none' }}
        />
      )}

      {hp <= 2 && !failed && !chapterCleared && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 11,
            pointerEvents: 'none',
            boxShadow: 'inset 0 0 90px rgba(185, 42, 38, 0.38)',
          }}
        />
      )}

      {/* MINIMALIST OFFICIAL AAA TOP HUD */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 20,
          padding: '14px 20px 0',
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'flex-start',
          gap: '12px',
          pointerEvents: 'none',
        }}
      >
        {/* LEFT: RAYAN */}
        <div style={{ ...panelStyle, justifySelf: 'start', width: 'min(248px, 28vw)', padding: '9px 12px', opacity: isSci || isSync ? 1 : 0.56 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.12em', color: '#eceef2' }}>RAYAN</span>
            <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#98a1ad' }}>{hp}/{maxHp}</span>
          </div>
          <div style={{ display: 'flex', gap: '3px', marginBottom: '6px' }}>
            {Array.from({ length: maxHp }).map((_, i) => (
              <div key={i} style={{ flex: 1, height: '4px', background: i < hp ? '#eceef2' : 'rgba(255,255,255,0.12)' }} />
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <div style={{ height: '2px', background: 'rgba(255,255,255,0.1)' }}>
              <div style={{ width: `${overclock}%`, height: '100%', background: '#98a1ad' }} />
            </div>
            <div style={{ height: '2px', background: 'rgba(255,255,255,0.1)' }}>
              <div style={{ width: `${katanaCharge}%`, height: '100%', background: '#c8a46b' }} />
            </div>
          </div>
        </div>

        {/* CENTER: COMPACT STATUS BAR */}
        <div style={{ ...panelStyle, display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 14px' }}>
          <span className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#98a1ad', letterSpacing: '0.08em' }}>
            CH {chapter}
          </span>
          <span style={{ color: 'rgba(255,255,255,0.18)' }}>|</span>
          <button
            onClick={handleShiftClick}
            style={{
              cursor: 'pointer',
              background: 'none',
              border: 'none',
              color: '#eceef2',
              fontSize: '0.68rem',
              fontWeight: 600,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
            }}
          >
            {isSync ? 'SYNC' : isSci ? 'RAYAN' : 'MAYA'} <span className="font-mono-tech" style={{ color: '#98a1ad', fontWeight: 400 }}>[TAB]</span>
          </button>

          {allowSync && (
            <>
              <span style={{ color: 'rgba(255,255,255,0.18)' }}>|</span>
              <button
                onClick={() => activateSyncMode([physicsState.pos.x, physicsState.pos.y + 1, physicsState.pos.z])}
                className="font-mono-tech"
                style={{
                  cursor: 'pointer',
                  background: 'none',
                  border: 'none',
                  color: syncActive || syncCharge >= 100 ? '#c8a46b' : '#98a1ad',
                  fontSize: '0.62rem',
                  fontWeight: 600,
                }}
              >
                {syncActive ? `SYNC ${syncTimeLeft.toFixed(1)}s` : `SYNC ${Math.floor(syncCharge)}% [F]`}
              </button>
            </>
          )}

          <span style={{ color: 'rgba(255,255,255,0.18)' }}>|</span>
          <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#98a1ad' }}>
            {collectedPages.length}/{totalPages} · {fmtTime(elapsedSec)}
          </span>
          <span style={{ color: 'rgba(255,255,255,0.18)' }}>|</span>
          <button
            onClick={cycleCameraMode}
            title="Switch Camera (B)"
            className="font-mono-tech"
            style={{ cursor: 'pointer', background: 'none', border: 'none', color: '#cbd5e1', fontSize: '0.58rem' }}
          >
            {cameraMode === 'firstperson' ? '1P' : 'TPS'} [B]
          </button>
          <button
            onClick={toggleTimeStopOrbit}
            title="Time-Stop Orbit Camera (P)"
            className="font-mono-tech"
            style={{ cursor: 'pointer', background: 'none', border: 'none', color: timeStopOrbit ? '#c8a46b' : '#cbd5e1', fontSize: '0.58rem', fontWeight: timeStopOrbit ? 700 : 400 }}
          >
            {timeStopOrbit ? 'FROZEN [P]' : 'ORBIT [P]'}
          </button>
          <span style={{ color: 'rgba(255,255,255,0.18)' }}>|</span>
          <button onClick={toggleCodex} title="Codex (C)" style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', display: 'flex' }}><BookOpen size={13} /></button>
          <button onClick={toggleHelp} title="Controls" style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', display: 'flex' }}><HelpCircle size={13} /></button>
          <button onClick={toggleSettings} title="Settings" style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', display: 'flex' }}><Settings size={13} /></button>
          <button onClick={togglePause} title="Pause (Esc)" style={{ background: 'none', border: 'none', color: '#eceef2', cursor: 'pointer', display: 'flex' }}>{paused ? <Play size={13} /> : <Pause size={13} />}</button>
        </div>

        {/* RIGHT: MAYA */}
        <div style={{ ...panelStyle, justifySelf: 'end', width: 'min(248px, 28vw)', padding: '9px 12px', opacity: !isSci ? 1 : 0.56 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#98a1ad' }}>{Math.floor(spiritEnergy)}%</span>
            <span style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.12em', color: '#eceef2' }}>MAYA</span>
          </div>
          <div style={{ height: '4px', background: 'rgba(255,255,255,0.12)', marginBottom: '6px' }}>
            <div style={{ width: `${(spiritEnergy / maxSpiritEnergy) * 100}%`, height: '100%', background: '#c8a46b' }} />
          </div>
          <div style={{ height: '2px', background: 'rgba(255,255,255,0.1)' }}>
            <div style={{ width: '100%', height: '100%', background: '#7ea088' }} />
          </div>
        </div>
      </div>

      {/* DUAL-CORE BOSS BAR */}
      {bossHud && (
        <div style={{ position: 'fixed', top: '78px', left: 0, right: 0, zIndex: 18, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ ...panelStyle, width: 'min(540px, 84vw)', padding: '9px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.12em', color: '#eceef2' }}>
                {bossHud.name}
              </span>
              <span className="font-mono-tech" style={{ fontSize: '0.58rem', color: '#98a1ad' }}>
                P{bossHud.phase} · {bossHud.stateLabel}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div style={{ height: '4px', background: 'rgba(255,255,255,0.12)' }}>
                <div style={{ width: `${(bossHud.scifiHp / bossHud.scifiMaxHp) * 100}%`, height: '100%', background: '#eceef2' }} />
              </div>
              <div style={{ height: '4px', background: 'rgba(255,255,255,0.12)' }}>
                <div style={{ width: `${(bossHud.fantasyHp / bossHud.fantasyMaxHp) * 100}%`, height: '100%', background: '#c8a46b' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Centered Toast */}
      {toast && (
        <div style={{ position: 'fixed', top: bossHud ? '138px' : '74px', left: 0, right: 0, zIndex: 22, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div className="font-mono-tech anim-fade-in-up" style={{ ...panelStyle, padding: '6px 14px', fontSize: '0.64rem', letterSpacing: '0.12em', color: '#eceef2' }}>
            {toast}
          </div>
        </div>
      )}

      {/* Controls Overlay */}
      {helpOpen && (
        <div style={{ position: 'fixed', top: '86px', left: 0, right: 0, zIndex: 35, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ ...panelStyle, width: 'min(480px, 92vw)', padding: '18px 20px', background: 'rgba(14, 16, 20, 0.94)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 600, letterSpacing: '0.12em', color: '#eceef2' }}>CONTROLS</span>
              <button onClick={toggleHelp} className="font-mono-tech" style={{ cursor: 'pointer', background: 'none', border: '1px solid rgba(255,255,255,0.2)', color: '#cbd5e1', padding: '3px 9px', borderRadius: '3px', fontSize: '0.64rem' }}>Close</button>
            </div>
            <div className="font-mono-tech" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.66rem', color: '#98a1ad' }}>
              <div><strong style={{ color: '#eceef2' }}>WASD</strong> Move</div>
              <div><strong style={{ color: '#eceef2' }}>Mouse / Drag</strong> Orbit Camera</div>
              <div><strong style={{ color: '#eceef2' }}>Shift</strong> Sprint</div>
              <div><strong style={{ color: '#eceef2' }}>Space</strong> Jump / Double-Jump</div>
              <div><strong style={{ color: '#eceef2' }}>Tab / Q</strong> Phase-Shift</div>
              <div><strong style={{ color: '#eceef2' }}>J / Click</strong> Attack Combo</div>
              <div><strong style={{ color: '#eceef2' }}>K / R-Click</strong> Parry / Dash</div>
              <div><strong style={{ color: '#eceef2' }}>E</strong> Grapple / Ink Bloom</div>
              <div><strong style={{ color: '#eceef2' }}>R / G / B</strong> Ability / Grav / Cam</div>
              <div><strong style={{ color: '#c8a46b' }}>P / Scroll</strong> Time-Stop Orbit</div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MENU */}
      {paused && !failed && !chapterCleared && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(8, 10, 14, 0.72)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ ...panelStyle, width: 'min(380px, 90vw)', padding: '26px', background: 'rgba(14, 16, 20, 0.96)', textAlign: 'center' }}>
            <div className="font-mono-tech" style={{ fontSize: '0.62rem', letterSpacing: '0.2em', color: '#98a1ad', marginBottom: '4px' }}>PAUSED</div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600, letterSpacing: '0.1em', color: '#eceef2', marginBottom: '20px' }}>CHAPTER {chapter}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button onClick={togglePause} style={{ ...menuBtnStyle, background: '#eceef2', color: '#0c0e12', border: 'none', fontWeight: 600 }}><Play size={13} /> Resume</button>
              <button onClick={() => launchChapter(chapter)} style={menuBtnStyle}><RotateCcw size={13} /> Restart Chapter</button>
              <button onClick={toggleSkipTutorial} style={menuBtnStyle}>{skipTutorial ? 'Show Tutorial' : 'Hide Tutorial'}</button>
              <button onClick={cycleWeatherMode} style={menuBtnStyle}>Weather: {weather.toUpperCase()}</button>
              <button onClick={cycleVolumetricFog} style={menuBtnStyle}>Atmosphere: {volumetricFog.toUpperCase()}</button>
              <button onClick={cyclePostFxMode} style={menuBtnStyle}>Post-FX: {postFx.toUpperCase()}</button>
              <button onClick={toggleSettings} style={menuBtnStyle}><Settings size={13} /> Settings</button>
              <button onClick={() => setScreen('hub', 'campaign')} style={menuBtnStyle}><Compass size={13} /> Chapter Select</button>
              <button onClick={() => setScreen('title')} style={{ ...menuBtnStyle, color: '#98a1ad' }}><Home size={13} /> Title Screen</button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {failed && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 55, background: 'rgba(8, 10, 14, 0.78)', backdropFilter: 'blur(8px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '20px' }}>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 600, letterSpacing: '0.16em', color: '#eceef2', marginBottom: '8px' }}>DESYNCHRONIZED</h2>
          <p style={{ fontSize: '0.84rem', color: '#98a1ad', marginBottom: '22px' }}>Return to the last checkpoint or restart the chapter.</p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button onClick={handleRespawn} style={{ ...menuBtnStyle, background: '#eceef2', color: '#0c0e12', border: 'none', fontWeight: 600 }}>Respawn</button>
            <button onClick={() => launchChapter(chapter)} style={menuBtnStyle}>Restart</button>
            <button onClick={() => setScreen('hub', 'campaign')} style={menuBtnStyle}>Chapters</button>
          </div>
        </div>
      )}

      {/* Subtle bottom status line only during Time-Stop Orbit or un-locked camera */}
      {(timeStopOrbit || (!pointerLocked && !paused && !failed && !chapterCleared && !helpOpen)) && (
        <div style={{ position: 'fixed', bottom: '16px', left: 0, right: 0, zIndex: 14, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div className="font-mono-tech" style={{ padding: '4px 12px', borderRadius: '3px', background: 'rgba(12, 14, 18, 0.72)', border: '1px solid rgba(255,255,255,0.12)', color: '#cbd5e1', fontSize: '0.58rem', letterSpacing: '0.08em' }}>
            {timeStopOrbit
              ? 'TIME-STOP ORBIT · DRAG / A·D ORBIT · SCROLL ZOOM · P RESUME'
              : 'CLICK TO LOCK CAMERA · WASD MOVE · TAB SHIFT · P ORBIT'}
          </div>
        </div>
      )}

      {/* VICTORY */}
      {chapterCleared && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(8, 10, 14, 0.8)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ ...panelStyle, width: 'min(440px, 92vw)', padding: '28px', background: 'rgba(14, 16, 20, 0.96)', textAlign: 'center' }}>
            <div className="font-mono-tech" style={{ fontSize: '0.64rem', letterSpacing: '0.2em', color: '#c8a46b', marginBottom: '6px' }}>COMPLETE</div>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 600, letterSpacing: '0.1em', color: '#eceef2', marginBottom: '18px' }}>CHAPTER {chapter}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '22px' }}>
              {[
                { l: 'RANK', v: lastRank },
                { l: 'TIME', v: fmtTime(elapsedSec) },
                { l: 'SHIFTS', v: String(shiftCount) },
                { l: 'PAGES', v: `${collectedPages.length}/${totalPages}` },
              ].map((st) => (
                <div key={st.l} style={{ padding: '10px 6px', borderRadius: '3px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div className="font-mono-tech" style={{ fontSize: '0.54rem', color: '#98a1ad' }}>{st.l}</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#eceef2' }}>{st.v}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {nextChapter && (
                <button onClick={() => launchChapter(nextChapter)} style={{ ...menuBtnStyle, background: '#eceef2', color: '#0c0e12', border: 'none', fontWeight: 600 }}>
                  Next: Ch {nextChapter} <ArrowRight size={13} />
                </button>
              )}
              <button onClick={() => launchChapter(chapter)} style={menuBtnStyle}>Replay</button>
              <button onClick={() => setScreen('hub', 'campaign')} style={menuBtnStyle}>Chapters</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
