import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, X } from 'lucide-react';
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
    const t = window.setTimeout(() => setAutoHide(true), 3000);
    return () => window.clearTimeout(t);
  }, [allDone]);

  if (!config || skipTutorial || paused || failed || cleared) return null;

  const doneCount = config.steps.filter((st) => completed[st.id]).length;

  return (
    <>
      {!autoHide && (
        <div
          className="anim-fade-in-up"
          style={{
            position: 'fixed',
            top: '88px',
            left: '20px',
            zIndex: 18,
            width: '248px',
            padding: '10px 12px',
            borderRadius: '4px',
            background: 'rgba(12, 14, 18, 0.78)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            backdropFilter: 'blur(10px)',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
            <span className="font-mono-tech" style={{ fontSize: '0.56rem', fontWeight: 600, color: '#c8a46b', letterSpacing: '0.1em', whiteSpace: 'nowrap' }}>
              {allDone ? 'OBJECTIVES COMPLETE' : `${config.title} (${doneCount}/${config.steps.length})`}
            </span>
            <button onClick={toggleSkipTutorial} title="Hide" style={{ cursor: 'pointer', background: 'none', border: 'none', color: '#98a1ad', display: 'flex', padding: '1px' }}>
              <X size={11} />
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
                    color: isDone ? '#98a1ad' : '#eceef2',
                    textDecoration: isDone ? 'line-through' : 'none',
                  }}
                >
                  {isDone ? (
                    <CheckCircle2 size={12} color="#7ea088" style={{ flexShrink: 0 }} />
                  ) : (
                    <Circle size={12} color="#98a1ad" style={{ flexShrink: 0 }} />
                  )}
                  <span style={{ flex: 1 }}>{st.label}</span>
                  <span className="font-mono-tech" style={{ fontSize: '0.54rem', color: isDone ? '#7ea088' : '#c8a46b', whiteSpace: 'nowrap' }}>
                    {st.keyLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {slowMo && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 23, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ width: 'min(480px, 90vw)', padding: '20px 24px', borderRadius: '4px', background: 'rgba(12, 14, 18, 0.92)', border: '1px solid rgba(255,255,255,0.16)', textAlign: 'center', backdropFilter: 'blur(10px)' }}>
            <div className="font-mono-tech" style={{ fontSize: '0.62rem', letterSpacing: '0.18em', color: '#c8a46b', marginBottom: '6px' }}>
              PHASE-SHIFT
            </div>
            <div style={{ fontSize: '1.08rem', fontWeight: 600, color: '#eceef2', marginBottom: '12px' }}>
              Press [TAB] to swap realities
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.72rem', color: '#98a1ad' }}>
              <div style={{ padding: '8px', borderRadius: '3px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <strong style={{ color: '#eceef2' }}>Rayan</strong>
                <div style={{ marginTop: '2px' }}>Facility walkways &amp; terminals</div>
              </div>
              <div style={{ padding: '8px', borderRadius: '3px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <strong style={{ color: '#c8a46b' }}>Maya</strong>
                <div style={{ marginTop: '2px' }}>Stone ruins &amp; forest paths</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
