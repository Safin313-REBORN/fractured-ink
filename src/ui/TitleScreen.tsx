import React from 'react';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';

/**
 * Official AAA Studio Editorial Title Screen:
 * Left-aligned typographic menu over unobstructed key art, zero rainbow gradients or neon pills.
 */
export const TitleScreen: React.FC = () => {
  const launchChapter = usePhaseShiftStore((s) => s.launchChapter);
  const setScreen = usePhaseShiftStore((s) => s.setScreen);
  const toggleSettings = usePhaseShiftStore((s) => s.toggleSettings);
  const progress = usePhaseShiftStore((s) => s.progress);

  const clearedCount = Object.keys(progress.completedChapters).length;

  const menuItemStyle = (primary = false): React.CSSProperties => ({
    cursor: 'pointer',
    textAlign: 'left',
    background: primary ? 'rgba(236, 238, 242, 0.94)' : 'transparent',
    color: primary ? '#0c0e12' : '#eceef2',
    border: 'none',
    borderBottom: primary ? 'none' : '1px solid rgba(255, 255, 255, 0.14)',
    padding: primary ? '12px 26px' : '11px 2px',
    fontSize: primary ? '0.88rem' : '0.86rem',
    fontWeight: primary ? 600 : 400,
    letterSpacing: primary ? '0.12em' : '0.06em',
    textTransform: 'uppercase',
    width: primary ? 'fit-content' : '240px',
    borderRadius: primary ? '2px' : '0',
    transition: 'opacity 140ms ease',
  });

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#0c0e12' }}>
      <img
        src="/assets/art/key-art-split.png"
        alt="Fractured Ink"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center 22%',
          filter: 'saturate(0.76) brightness(0.78)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(90deg, rgba(10, 12, 16, 0.88) 0%, rgba(10, 12, 16, 0.56) 44%, rgba(10, 12, 16, 0.18) 100%), linear-gradient(180deg, rgba(10, 12, 16, 0.35) 0%, rgba(10, 12, 16, 0.05) 55%, rgba(10, 12, 16, 0.72) 100%)',
        }}
      />

      {/* Left-Aligned Studio Column */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '40px clamp(28px, 6vw, 84px)',
          maxWidth: '640px',
        }}
      >
        <div
          className="font-mono-tech"
          style={{ fontSize: '0.68rem', letterSpacing: '0.2em', color: 'rgba(236, 238, 242, 0.65)', textTransform: 'uppercase' }}
        >
          Interactive Build · 55 Chapters
        </div>

        <div>
          <h1
            style={{
              fontSize: 'clamp(2.9rem, 6vw, 4.9rem)',
              fontWeight: 700,
              letterSpacing: '0.09em',
              lineHeight: 0.96,
              color: '#eceef2',
              marginBottom: '14px',
              textTransform: 'uppercase',
            }}
          >
            FRACTURED<br />INK
          </h1>

          <p
            style={{
              fontSize: '0.94rem',
              lineHeight: 1.55,
              color: 'rgba(236, 238, 242, 0.76)',
              maxWidth: '410px',
              marginBottom: '30px',
            }}
          >
            A dual-reality action-adventure spanning Aether Corp and Maya&apos;s sketchbook world.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
            <button onClick={() => launchChapter(1)} style={menuItemStyle(true)}>
              Play Act 1
            </button>
            <div style={{ height: '10px' }} />
            <button onClick={() => setScreen('hub', 'campaign')} style={menuItemStyle()}>
              Chapter Select
            </button>
            <button onClick={() => launchChapter(8)} style={menuItemStyle()}>
              Boss · Firewall Sentinel
            </button>
            <button onClick={() => launchChapter(44)} style={menuItemStyle()}>
              Sync Showcase
            </button>
            <button onClick={() => setScreen('hub', 'codex')} style={menuItemStyle()}>
              Codex
            </button>
            <button onClick={toggleSettings} style={menuItemStyle()}>
              Settings
            </button>
          </div>
        </div>

        <div
          className="font-mono-tech"
          style={{ fontSize: '0.66rem', letterSpacing: '0.14em', color: 'rgba(236, 238, 242, 0.5)', textTransform: 'uppercase' }}
        >
          Cleared {clearedCount}/8 · Shifts {progress.totalShifts}
        </div>
      </div>
    </div>
  );
};
