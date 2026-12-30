import React from 'react';
import { SpeakerId, usePhaseShiftStore } from '../core/PhaseShiftManager';

const SPEAKER_META: Record<SpeakerId, { name: string; portrait: string; color: string; border: string }> = {
  rayan: {
    name: 'RAYAN // THE ARCHITECT',
    portrait: '/assets/art/portrait-rayan.png',
    color: '#22d3ee',
    border: 'rgba(34,211,238,0.62)',
  },
  maya: {
    name: 'MAYA // THE MEMORY-AI',
    portrait: '/assets/art/portrait-maya.png',
    color: '#34d399',
    border: 'rgba(245,185,66,0.62)',
  },
  archivist: {
    name: 'THE ARCHIVIST // CENTRAL AI',
    portrait: '/assets/art/portrait-archivist.png',
    color: '#f5b942',
    border: 'rgba(245,158,11,0.7)',
  },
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
        bottom: '20px',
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
          width: 'min(720px, 100%)',
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          padding: '12px 16px',
          borderRadius: '10px',
          background: 'rgba(7,12,22,0.9)',
          border: `1px solid ${meta.border}`,
          boxShadow: '0 10px 32px rgba(0,0,0,0.65)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <img
          src={meta.portrait}
          alt={meta.name}
          style={{
            width: '60px',
            height: '60px',
            borderRadius: '6px',
            objectFit: 'cover',
            objectPosition: 'center top',
            border: `1px solid ${meta.border}`,
            flexShrink: 0,
          }}
        />
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <span className="font-scifi" style={{ fontSize: '0.68rem', fontWeight: 800, color: meta.color, letterSpacing: '0.1em' }}>
              {meta.name}
            </span>
            <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#94a3b8' }}>
              {activeDialogue.index + 1}/{activeDialogue.lines.length} · [ENTER] ▸
            </span>
          </div>
          <p style={{ fontSize: '0.9rem', lineHeight: 1.45, color: '#f1f5f9' }}>{line.text}</p>
        </div>
      </div>
    </div>
  );
};
