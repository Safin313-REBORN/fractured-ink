import React from 'react';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

/**
 * Sleek 2.39:1 Cinema Letterbox Bars.
 * Animates smoothly in during chapter intros, boss reveals, and active dialogue,
 * then retracts seamlessly to restore full-frame player control.
 * zIndex: 15 keeps DualHUD (20) and DialogueBox (24) cleanly readable and clickable.
 */
export const CinematicLetterbox: React.FC = () => {
  const cinematicIntroActive = usePhaseShiftStore((s) => s.cinematicIntroActive);
  const activeDialogue = usePhaseShiftStore((s) => s.activeDialogue);
  const paused = usePhaseShiftStore((s) => s.paused);
  const failed = usePhaseShiftStore((s) => s.failed);
  const chapterCleared = usePhaseShiftStore((s) => s.chapterCleared);
  const chapter = usePhaseShiftStore((s) => s.chapter);

  const showBars = (cinematicIntroActive || Boolean(activeDialogue)) && !paused && !failed && !chapterCleared;
  const isBossIntro = cinematicIntroActive && (chapter === 8 || physicsState.cinematicIntroKind === 'boss');

  const barBase: React.CSSProperties = {
    position: 'fixed',
    left: 0,
    right: 0,
    height: 'clamp(34px, 9.5vh, 88px)',
    background: 'linear-gradient(180deg, #020306 0%, #05070c 100%)',
    zIndex: 15,
    pointerEvents: 'none',
    transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
  };

  return (
    <>
      {/* Top 2.39:1 Letterbox Bar */}
      <div
        style={{
          ...barBase,
          top: 0,
          borderBottom: showBars ? '1px solid rgba(148,163,184,0.12)' : 'none',
          transform: showBars ? 'translateY(0)' : 'translateY(-102%)',
        }}
      />

      {/* Bottom 2.39:1 Letterbox Bar */}
      <div
        style={{
          ...barBase,
          bottom: 0,
          background: 'linear-gradient(0deg, #020306 0%, #05070c 100%)',
          borderTop: showBars ? '1px solid rgba(148,163,184,0.12)' : 'none',
          transform: showBars ? 'translateY(0)' : 'translateY(102%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: '0 24px',
        }}
      >
        {cinematicIntroActive && showBars && !activeDialogue && (
          <div
            className="font-mono-tech"
            style={{
              fontSize: '0.62rem',
              letterSpacing: '0.18em',
              color: isBossIntro ? '#fbbf24' : '#cbd5e1',
              textTransform: 'uppercase',
            }}
          >
            {isBossIntro
              ? `CH ${chapter} // FIREWALL SENTINEL`
              : `CHAPTER ${chapter} — CINEMATIC PAN · MOVE TO SKIP`}
          </div>
        )}
      </div>
    </>
  );
};
