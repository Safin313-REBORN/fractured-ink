import React from 'react';
import { BookOpen, Compass, Flame, Play, Settings, ShieldAlert } from 'lucide-react';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';

export const TitleScreen: React.FC = () => {
  const launchChapter = usePhaseShiftStore((s) => s.launchChapter);
  const setScreen = usePhaseShiftStore((s) => s.setScreen);
  const toggleSettings = usePhaseShiftStore((s) => s.toggleSettings);
  const progress = usePhaseShiftStore((s) => s.progress);

  const clearedCount = Object.keys(progress.completedChapters).length;
  const totalPages = Object.values(progress.completedChapters).reduce((acc, c) => acc + c.pages, 0);

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#05080d' }}>
      <img
        src="/assets/art/key-art-split.png"
        alt="Fractured Ink Key Art"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center 22%',
          filter: 'brightness(0.75) contrast(1.06)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(5,8,13,0.12) 0%, rgba(5,8,13,0.8) 78%, rgba(5,8,13,0.96) 100%), linear-gradient(180deg, rgba(5,8,13,0.6) 0%, rgba(5,8,13,0.14) 40%, rgba(5,8,13,0.9) 100%)',
        }}
      />

      {/* Top Bar */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 32px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            className="font-mono-tech"
            style={{
              fontSize: '0.7rem',
              letterSpacing: '0.18em',
              color: '#67e8f9',
              background: 'rgba(6,40,61,0.78)',
              border: '1px solid rgba(34,211,238,0.5)',
              padding: '5px 10px',
              borderRadius: '4px',
            }}
          >
            3D WEBGL VERTICAL SLICE · 60 FPS
          </span>
          <span className="font-mono-tech" style={{ fontSize: '0.7rem', color: '#cbd5e1' }}>
            CLEARED {clearedCount}/8 · PAGES {totalPages}/24 · SHIFTS {progress.totalShifts}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => setScreen('hub', 'codex')}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 13px',
              borderRadius: '5px',
              background: 'rgba(10,16,25,0.78)',
              border: '1px solid rgba(148,163,184,0.35)',
              color: '#e2e8f0',
              fontSize: '0.7rem',
            }}
          >
            <BookOpen size={13} /> Lore Codex
          </button>
          <button
            onClick={toggleSettings}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 13px',
              borderRadius: '5px',
              background: 'rgba(10,16,25,0.78)',
              border: '1px solid rgba(148,163,184,0.35)',
              color: '#e2e8f0',
              fontSize: '0.7rem',
            }}
          >
            <Settings size={13} /> Settings
          </button>
        </div>
      </div>

      {/* Center Hero Bottom Dock */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 8,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: '0 24px 52px',
          textAlign: 'center',
        }}
      >
        <div
          className="font-mono-tech"
          style={{ fontSize: '0.74rem', letterSpacing: '0.28em', color: '#cbd5e1', marginBottom: '12px' }}
        >
          <span style={{ color: '#22d3ee' }}>THREE.JS 3D</span>
          {'  //  '}
          <span style={{ color: '#f5b942' }}>0-LATENCY PHASE-SHIFT</span>
          {'  //  '}
          <span style={{ color: '#34d399' }}>7 ACTS · 55 CHAPTERS</span>
        </div>

        <h1
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            justifyContent: 'center',
            gap: '0.5rem 1.2rem',
            lineHeight: 0.96,
            marginBottom: '14px',
            textShadow: '0 8px 36px rgba(0,0,0,0.95)',
          }}
        >
          <span
            className="font-scifi"
            style={{
              fontSize: 'clamp(2.8rem, 6.2vw, 5.2rem)',
              fontWeight: 900,
              letterSpacing: '0.09em',
              background: 'linear-gradient(180deg, #f0fdff 0%, #22d3ee 65%, #0284c7 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            FRACTURED
          </span>
          <span
            className="font-mythic"
            style={{
              fontSize: 'clamp(3rem, 6.6vw, 5.5rem)',
              fontWeight: 800,
              letterSpacing: '0.12em',
              background: 'linear-gradient(180deg, #fffbeb 0%, #f5b942 58%, #10b981 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            INK
          </span>
        </h1>

        <p style={{ maxWidth: '760px', fontSize: '0.95rem', lineHeight: 1.55, color: '#dbe7f2', marginBottom: '26px' }}>
          Swap seamlessly between Rayan’s rain-soaked Aether Corp cyberpunk spires and Maya’s living
          watercolor forest in real-time 3D—preserving full jump momentum across dimensions.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px', marginBottom: '20px' }}>
          <button
            onClick={() => launchChapter(1)}
            className="font-scifi"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '13px 26px',
              fontSize: '0.84rem',
              fontWeight: 800,
              letterSpacing: '0.09em',
              color: '#e0f9ff',
              background: 'linear-gradient(135deg, rgba(6,40,61,0.92), rgba(8,145,178,0.68))',
              border: '1px solid #67e8f9',
              clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)',
            }}
          >
            <Play size={16} fill="currentColor" /> Play Act 1 (Ch 1)
          </button>

          <button
            onClick={() => setScreen('hub', 'campaign')}
            className="font-mythic"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '13px 24px',
              fontSize: '0.86rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#fef3c7',
              background: 'linear-gradient(135deg, rgba(16,52,40,0.92), rgba(180,120,24,0.62))',
              border: '1px solid #fbbf24',
              borderRadius: '4px',
            }}
          >
            <Compass size={16} /> 55-Chapter Hub
          </button>

          <button
            onClick={() => launchChapter(8)}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '12px 18px',
              fontSize: '0.76rem',
              fontWeight: 700,
              color: '#fecdd3',
              background: 'rgba(30,10,18,0.82)',
              border: '1px solid rgba(244,63,94,0.6)',
              borderRadius: '4px',
            }}
          >
            <ShieldAlert size={15} /> Boss: Sentinel (Ch 8)
          </button>

          <button
            onClick={() => launchChapter(44)}
            className="font-scifi"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '12px 20px',
              fontSize: '0.76rem',
              fontWeight: 700,
              color: '#fffbeb',
              background: 'linear-gradient(135deg, rgba(6,182,212,0.55), rgba(16,185,129,0.5), rgba(245,185,66,0.55))',
              border: '1px solid #fde68a',
              borderRadius: '4px',
            }}
          >
            <Flame size={15} /> Act 6 Sync Mode
          </button>
        </div>

        <div className="font-mono-tech" style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '18px' }}>
          <span><strong style={{ color: '#22d3ee' }}>[WASD]</strong> Move 3D</span>
          <span><strong style={{ color: '#22d3ee' }}>[SPACE]</strong> Jump / Hawk Glide</span>
          <span><strong style={{ color: '#f5b942' }}>[TAB / Q / SPC+SHIFT / R1]</strong> Phase-Shift</span>
          <span><strong style={{ color: '#34d399' }}>[J/K/E/R/G/F]</strong> Combat, Grapple, Clock, Grav &amp; Sync</span>
        </div>
      </div>
    </div>
  );
};
