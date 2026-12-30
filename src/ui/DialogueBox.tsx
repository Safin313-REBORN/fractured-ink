import React from 'react';
import { SpeakerId, usePhaseShiftStore } from '../core/PhaseShiftManager';

const SPEAKER_META: Record<SpeakerId, { name: string; portrait: string }> = {
  rayan: { name: 'RAYAN', portrait: '/assets/art/portrait-rayan.png' },
  maya: { name: 'MAYA', portrait: '/assets/art/portrait-maya.png' },
  archivist: { name: 'THE ARCHIVIST', portrait: '/assets/art/portrait-archivist.png' },
};

export const DialogueBox: React.FC = () => {
  const activeDialogue = usePhaseShiftStore((s) => s.activeDialogue);
  const advanceDialogue = usePhaseShiftStore((s) => s.advanceDialogue);
  const codexOpen = usePhaseShiftStore((s) => s.codexOpen);

  if (!activeDialogue || codexOpen) return null;
  const line = activeDialogue.lines[activeDialogue.index];
  if (!line) return null;

  const meta = SPEAKER_META[line.speaker];

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '22px',
        left: 0,
        right: 0,
        zIndex: 24,
        display: 'flex',
        justifyContent: 'center',
        padding: '0 20px',
        pointerEvents: 'none',
      }}
    >
      <div
        onClick={advanceDialogue}
        className="anim-fade-in-up"
        style={{
          pointerEvents: 'auto',
          cursor: 'pointer',
          width: 'min(680px, 100%)',
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          padding: '12px 16px',
          borderRadius: '4px',
          background: 'rgba(12, 14, 18, 0.90)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <img
          src={meta.portrait}
          alt={meta.name}
          style={{
            width: '52px',
            height: '52px',
            borderRadius: '3px',
            objectFit: 'cover',
            objectPosition: 'center top',
            border: '1px solid rgba(255,255,255,0.16)',
            flexShrink: 0,
          }}
        />
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 600, color: '#c8a46b', letterSpacing: '0.14em' }}>
              {meta.name}
            </span>
            <span className="font-mono-tech" style={{ fontSize: '0.58rem', color: '#98a1ad' }}>
              {activeDialogue.index + 1}/{activeDialogue.lines.length} · ENTER
            </span>
          </div>
          <p style={{ fontSize: '0.9rem', lineHeight: 1.48, color: '#eceef2' }}>{line.text}</p>
        </div>
      </div>
    </div>
  );
};
