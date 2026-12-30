import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Sparkles, X } from 'lucide-react';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { CHAPTER_TUTORIALS } from '../core/TutorialSystem';

export const TutorialHUD: React.FC = () => {
  const chapter = usePhaseShiftStore((s) => s.chapter);
  const skipTutorial = usePhaseShiftStore((s) => s.settings.skipTutorial);
  const completed = usePhaseShiftStore((s) => s.tutorialCompleted);
  const slowMo = usePhaseShiftStore((s) => s.tutorialSlowMoActive);
  const paused = usePhaseShiftStore((s) => s.paused);
  const failed = usePhaseShiftStore((s) => s.failed);
  const cleared = usePhaseShiftStore((s) => s.chapterCleared);
  const toggleSkipTutorial = usePhaseShiftStore((s) => s.toggleSkipTutorial);

  const [autoHide, setAutoHide] = useState(false);

  const config = CHAPTER_TUTORIALS[chapter];
  const allDone = Boolean(config && config.steps.every((st) => completed[st.id]));

  useEffect(() => {
    setAutoHide(false);
  }, [chapter]);

  useEffect(() => {
    if (!allDone) return;
    const t = window.setTimeout(() => setAutoHide(true), 3200);
    return () => window.clearTimeout(t);
  }, [allDone]);

  if (!config || skipTutorial || paused || failed || cleared) return null;

  const doneCount = config.steps.filter((st) => completed[st.id]).length;

  return (
    <>
      {/* Non-intrusive live mini-checklist below Rayan's top-left HUD */}
      {!autoHide && (
        <div
          className="anim-fade-in-up"
          style={{
            position: 'fixed',
            top: '136px',
            left: '18px',
            zIndex: 18,
            width: '296px',
            padding: '10px 12px',
            borderRadius: '8px',
            background: allDone ? 'rgba(6, 36, 28, 0.88)' : 'rgba(6, 12, 22, 0.82)',
            border: `1px solid ${allDone ? 'rgba(52,211,153,0.68)' : 'rgba(34,211,238,0.42)'}`,
            backdropFilter: 'blur(10px)',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
            <span className="font-mono-tech" style={{ fontSize: '0.58rem', fontWeight: 700, color: allDone ? '#6ee7b7' : '#67e8f9', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>
              {allDone ? 'TRAINING COMPLETE ✓' : `${config.title} (${doneCount}/${config.steps.length})`}
            </span>
            <button
              onClick={toggleSkipTutorial}
              title="Skip Tutorial"
              className="font-mono-tech"
              style={{
                cursor: 'pointer',
                background: 'none',
                border: '1px solid rgba(148,163,184,0.35)',
                color: '#cbd5e1',
                borderRadius: '3px',
                padding: '1px 5px',
                fontSize: '0.52rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
              }}
            >
              Skip <X size={9} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {config.steps.map((st) => {
              const isDone = Boolean(completed[st.id]);
              return (
                <div
                  key={st.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.68rem',
                    color: isDone ? '#6ee7b7' : '#e2e8f0',
                    opacity: isDone ? 0.72 : 1,
                    textDecoration: isDone ? 'line-through' : 'none',
                  }}
                >
                  {isDone ? (
                    <CheckCircle2 size={13} color="#34d399" style={{ flexShrink: 0 }} />
                  ) : (
                    <Circle size={13} color="#38bdf8" style={{ flexShrink: 0 }} />
                  )}
                  <span style={{ flex: 1 }}>{st.label}</span>
                  <span
                    className="font-mono-tech"
                    style={{
                      fontSize: '0.52rem',
                      padding: '1px 4px',
                      borderRadius: '3px',
                      background: isDone ? 'rgba(16,185,129,0.2)' : 'rgba(15,23,42,0.9)',
                      border: `1px solid ${isDone ? '#34d399' : 'rgba(245,185,66,0.45)'}`,
                      color: isDone ? '#a7f3d0' : '#fde68a',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {st.keyLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chapter 2 Slow-Motion Dual-Reality Highlight Callout */}
      {slowMo && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 23,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            className="anim-fade-in-up"
            style={{
              width: 'min(540px, 90vw)',
              padding: '20px 24px',
              borderRadius: '12px',
              background: 'rgba(5, 10, 18, 0.9)',
              border: '1px solid rgba(253, 230, 138, 0.78)',
              boxShadow: '0 0 42px rgba(34,211,238,0.28), 0 0 42px rgba(52,211,153,0.24)',
              textAlign: 'center',
              backdropFilter: 'blur(10px)',
            }}
          >
            <div className="font-mono-tech" style={{ fontSize: '0.64rem', letterSpacing: '0.2em', color: '#fde68a', marginBottom: '6px' }}>
              <Sparkles size={11} style={{ display: 'inline', verticalAlign: '-1px', marginRight: '5px' }} />
              SLOW-MOTION PHASE-SHIFT HIGHLIGHT
            </div>
            <div className="font-scifi" style={{ fontSize: '1.15rem', color: '#f8fafc', marginBottom: '12px' }}>
              PRESS <span style={{ color: '#f5b942' }}>[TAB]</span> TO SWAP REALITIES
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.74rem' }}>
              <div style={{ padding: '9px', borderRadius: '6px', background: 'rgba(6,40,61,0.8)', border: '1px solid rgba(34,211,238,0.55)', color: '#a5f3fc' }}>
                <strong>SCI-FI (RAYAN)</strong>
                <div style={{ fontSize: '0.66rem', color: '#cbd5e1', marginTop: '2px' }}>Cyan laser platforms exist here</div>
              </div>
              <div style={{ padding: '9px', borderRadius: '6px', background: 'rgba(12,42,32,0.8)', border: '1px solid rgba(52,211,153,0.55)', color: '#a7f3d0' }}>
                <strong>FANTASY (MAYA)</strong>
                <div style={{ fontSize: '0.66rem', color: '#cbd5e1', marginTop: '2px' }}>Glowing emerald vines &amp; roots exist here</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
