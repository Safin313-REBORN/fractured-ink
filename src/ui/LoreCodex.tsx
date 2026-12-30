import React from 'react';
import { Play, X } from 'lucide-react';
import chaptersJson from '../../docs/chapters.json';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';

export const LoreCodex: React.FC = () => {
  const codexOpen = usePhaseShiftStore((s) => s.codexOpen);
  const toggleCodex = usePhaseShiftStore((s) => s.toggleCodex);
  const setChapter = usePhaseShiftStore((s) => s.setChapter);

  if (!codexOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        background: 'rgba(4,8,14,0.88)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px 32px',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '14px',
          borderBottom: '1px solid rgba(148,163,184,0.2)',
          marginBottom: '20px',
          flexShrink: 0,
        }}
      >
        <div>
          <span className="font-scifi" style={{ fontSize: '1.2rem', color: '#22d3ee', fontWeight: 800 }}>
            FRACTURED{' '}
          </span>
          <span className="font-mythic" style={{ fontSize: '1.28rem', color: '#f5b942', fontWeight: 800 }}>
            INK
          </span>
          <span className="font-mono-tech" style={{ fontSize: '0.72rem', color: '#94a3b8', marginLeft: '14px' }}>
            3D VERTICAL SLICE · LORE CODEX &amp; CHAPTERS 1–2
          </span>
        </div>
        <button
          onClick={toggleCodex}
          className="font-mono-tech"
          style={{
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 14px',
            borderRadius: '5px',
            background: 'rgba(15,23,42,0.85)',
            border: '1px solid rgba(245,185,66,0.55)',
            color: '#fef3c7',
            fontSize: '0.72rem',
          }}
        >
          <X size={14} /> Close [C]
        </button>
      </div>

      <div className="fi-scroll" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '24px', paddingRight: '6px' }}>
        {/* Character Cards */}
        <section>
          <h3 className="font-scifi" style={{ fontSize: '0.82rem', color: '#67e8f9', letterSpacing: '0.14em', marginBottom: '12px' }}>
            CHARACTER VISUAL IDENTITIES
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
            {chaptersJson.characters.map((ch) => (
              <div
                key={ch.id}
                style={{
                  borderRadius: '8px',
                  overflow: 'hidden',
                  background: 'rgba(10,16,26,0.9)',
                  border: `1px solid ${ch.id === 'maya' ? 'rgba(245,185,66,0.45)' : ch.id === 'archivist' ? 'rgba(245,158,11,0.5)' : 'rgba(34,211,238,0.45)'}`,
                }}
              >
                <img
                  src={ch.portrait}
                  alt={ch.name}
                  style={{
                    width: '100%',
                    aspectRatio: '1 / 1',
                    maxHeight: '340px',
                    objectFit: 'cover',
                    objectPosition: 'center 15%',
                    background: '#05080d',
                  }}
                />
                <div style={{ padding: '14px' }}>
                  <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: ch.id === 'maya' ? '#34d399' : ch.id === 'archivist' ? '#f5b942' : '#22d3ee', marginBottom: '3px' }}>
                    {ch.title}
                  </div>
                  <div className={ch.id === 'maya' ? 'font-mythic' : 'font-scifi'} style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '6px' }}>
                    {ch.name}
                  </div>
                  <p style={{ fontSize: '0.78rem', lineHeight: 1.5, color: '#cbd5e1' }}>{ch.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Chapter Blueprints */}
        <section>
          <h3 className="font-mythic" style={{ fontSize: '0.88rem', color: '#fde68a', letterSpacing: '0.12em', marginBottom: '12px' }}>
            PLAYABLE 3D CHAPTERS
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
            {chaptersJson.chapters.map((c) => (
              <div
                key={c.id}
                style={{
                  padding: '18px',
                  borderRadius: '8px',
                  background: 'rgba(10,18,28,0.9)',
                  border: '1px solid rgba(148,163,184,0.28)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="font-mono-tech" style={{ fontSize: '0.68rem', color: '#67e8f9' }}>{c.code} · {c.subtitle}</span>
                  <button
                    onClick={() => setChapter(c.id as 1 | 2)}
                    className="font-mono-tech"
                    style={{
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 10px',
                      borderRadius: '4px',
                      background: 'rgba(34,211,238,0.2)',
                      border: '1px solid rgba(34,211,238,0.6)',
                      color: '#e0f9ff',
                      fontSize: '0.64rem',
                    }}
                  >
                    <Play size={11} fill="currentColor" /> Launch
                  </button>
                </div>
                <h4 className="font-scifi" style={{ fontSize: '1.05rem', color: '#f8fafc' }}>{c.title}</h4>
                <p style={{ fontSize: '0.8rem', lineHeight: 1.5, color: '#cbd5e1' }}>{c.synopsis}</p>
                <div className="font-mono-tech" style={{ fontSize: '0.66rem', color: '#34d399' }}>
                  MECHANIC: {c.signatureMechanic}
                </div>
                <div className="font-mono-tech" style={{ fontSize: '0.65rem', color: '#fde68a' }}>
                  DUALITY: {c.dualityRule}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
