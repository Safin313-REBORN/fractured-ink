import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Compass, Play, ScrollText, Sparkles, Zap } from 'lucide-react';
import chaptersDoc from '../../docs/chapters.json';
import sketchbookDoc from '../../docs/narrative/sketchbook_collectibles.json';
import { PLAYABLE_CHAPTER_IDS, PlayableChapterId, usePhaseShiftStore } from '../core/PhaseShiftManager';
import { ACT_TITLES, CAMPAIGN_CHAPTERS } from '../data/campaign55';
import type { ChapterMeta } from '../types/game';

export const CampaignHub: React.FC = () => {
  const initialTab = usePhaseShiftStore((s) => s.hubTab);
  const setScreen = usePhaseShiftStore((s) => s.setScreen);
  const launchChapter = usePhaseShiftStore((s) => s.launchChapter);
  const progress = usePhaseShiftStore((s) => s.progress);

  const [tab, setTab] = useState<'campaign' | 'codex' | 'sketchbook'>(initialTab);
  const [selectedAct, setSelectedAct] = useState(0);
  const [selected, setSelected] = useState<ChapterMeta>(CAMPAIGN_CHAPTERS[1]);

  const filtered = useMemo(
    () => (selectedAct === 0 ? CAMPAIGN_CHAPTERS : CAMPAIGN_CHAPTERS.filter((c) => c.act === selectedAct)),
    [selectedAct]
  );

  const isPlayable = (id: number) => PLAYABLE_CHAPTER_IDS.includes(id as PlayableChapterId);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        background: 'radial-gradient(ellipse at 18% 12%, rgba(8,52,72,0.42), transparent 50%), radial-gradient(ellipse at 85% 88%, rgba(20,58,40,0.36), transparent 50%), #05080d',
        color: '#e6f1f8',
        overflow: 'hidden',
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 24px',
          borderBottom: '1px solid rgba(148,163,184,0.18)',
          background: 'rgba(6,10,16,0.9)',
          flexShrink: 0,
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            onClick={() => setScreen('title')}
            className="font-mono-tech"
            style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '4px', background: 'rgba(15,23,42,0.8)', border: '1px solid #475569', color: '#e2e8f0', fontSize: '0.7rem' }}
          >
            <ArrowLeft size={13} /> Title
          </button>
          <div>
            <span className="font-scifi" style={{ fontSize: '1.05rem', color: '#22d3ee', fontWeight: 800 }}>FRACTURED </span>
            <span className="font-mythic" style={{ fontSize: '1.12rem', color: '#f5b942', fontWeight: 800 }}>INK</span>
            <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#94a3b8' }}>7 ACTS · 55 CHAPTERS · 8 PLAYABLE 3D STAGES</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          {[
            { id: 'campaign', label: '55-Chapter Map', icon: Compass },
            { id: 'codex', label: 'Character Codex', icon: BookOpen },
            { id: 'sketchbook', label: '55 Sketchbook Pages', icon: ScrollText },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id as 'campaign' | 'codex' | 'sketchbook')}
              className="font-mono-tech"
              style={{
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 13px',
                borderRadius: '5px',
                background: tab === id ? 'rgba(34,211,238,0.22)' : 'rgba(15,23,42,0.72)',
                border: `1px solid ${tab === id ? '#22d3ee' : 'rgba(148,163,184,0.28)'}`,
                color: tab === id ? '#e0f9ff' : '#cbd5e1',
                fontSize: '0.68rem',
              }}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        <div className="font-mono-tech" style={{ fontSize: '0.68rem', color: '#cbd5e1' }}>
          CLEARED <strong style={{ color: '#22d3ee' }}>{Object.keys(progress.completedChapters).length}/8</strong> · SHIFTS <strong style={{ color: '#34d399' }}>{progress.totalShifts}</strong>
        </div>
      </header>

      {tab === 'campaign' && (
        <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
          <div className="fi-scroll" style={{ flex: 1, overflowY: 'auto', padding: '18px 22px 28px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginBottom: '16px' }}>
              <button
                onClick={() => setSelectedAct(0)}
                className="font-mono-tech"
                style={{ cursor: 'pointer', padding: '5px 10px', borderRadius: '4px', fontSize: '0.65rem', background: selectedAct === 0 ? 'rgba(34,211,238,0.24)' : 'rgba(15,23,42,0.7)', border: `1px solid ${selectedAct === 0 ? '#22d3ee' : '#334155'}`, color: '#e2e8f0' }}
              >
                All 7 Acts
              </button>
              {[1, 2, 3, 4, 5, 6, 7].map((a) => (
                <button
                  key={a}
                  onClick={() => {
                    setSelectedAct(a);
                    const first = CAMPAIGN_CHAPTERS.find((c) => c.act === a);
                    if (first) setSelected(first);
                  }}
                  className="font-mono-tech"
                  style={{ cursor: 'pointer', padding: '5px 10px', borderRadius: '4px', fontSize: '0.65rem', background: selectedAct === a ? 'rgba(245,185,66,0.24)' : 'rgba(15,23,42,0.7)', border: `1px solid ${selectedAct === a ? '#f5b942' : '#334155'}`, color: '#e2e8f0' }}
                >
                  Act {a}: {ACT_TITLES[a].title}
                </button>
              ))}
            </div>

            {[1, 2, 3, 4, 5, 6, 7]
              .filter((a) => selectedAct === 0 || selectedAct === a)
              .map((a) => (
                <section key={a} style={{ marginBottom: '22px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(148,163,184,0.16)', paddingBottom: '5px', marginBottom: '9px' }}>
                    <h2 className="font-scifi" style={{ fontSize: '0.82rem', color: '#e2e8f0' }}>ACT {a} — {ACT_TITLES[a].title.toUpperCase()}</h2>
                    <span className="font-mythic" style={{ fontSize: '0.72rem', color: '#f5b942' }}>{ACT_TITLES[a].subtitle}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '9px' }}>
                    {filtered.filter((c) => c.act === a).map((ch) => {
                      const canPlay = isPlayable(ch.id);
                      const isSel = selected.id === ch.id;
                      const done = progress.completedChapters[ch.id];
                      return (
                        <button
                          key={ch.id}
                          onClick={() => setSelected(ch)}
                          style={{
                            textAlign: 'left',
                            padding: '11px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            background: isSel ? 'linear-gradient(135deg, rgba(14,116,144,0.36), rgba(16,125,90,0.28))' : canPlay ? 'rgba(10,20,30,0.88)' : 'rgba(10,14,22,0.58)',
                            border: isSel ? '1px solid #22d3ee' : canPlay ? '1px solid rgba(52,211,153,0.45)' : '1px solid rgba(148,163,184,0.16)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <span className="font-mono-tech" style={{ fontSize: '0.62rem', color: ch.isBoss ? '#fb7185' : ch.isSideStory ? '#c084fc' : '#67e8f9', fontWeight: 700 }}>
                              CH {String(ch.id).padStart(2, '0')}{ch.isBoss ? ' · BOSS' : ch.isSideStory ? ' · SIDE' : ''}
                            </span>
                            {done ? (
                              <span className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <CheckCircle2 size={11} /> {done.rank}
                              </span>
                            ) : canPlay ? (
                              <span className="font-mono-tech" style={{ fontSize: '0.56rem', color: '#67e8f9', background: 'rgba(34,211,238,0.15)', border: '1px solid rgba(34,211,238,0.4)', padding: '1px 4px', borderRadius: '3px' }}>3D PLAY</span>
                            ) : (
                              <span className="font-mono-tech" style={{ fontSize: '0.55rem', color: '#64748b' }}>LORE</span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f1f5f9', marginBottom: '2px' }}>{ch.title}</div>
                          <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>{ch.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
          </div>

          <aside className="fi-scroll" style={{ width: '360px', flexShrink: 0, borderLeft: '1px solid rgba(148,163,184,0.18)', background: 'rgba(7,12,20,0.92)', padding: '22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <div className="font-mono-tech" style={{ fontSize: '0.66rem', color: '#f5b942', marginBottom: '5px' }}>
                ACT {selected.act} · CHAPTER {String(selected.id).padStart(2, '0')}
              </div>
              <h2 className="font-scifi" style={{ fontSize: '1.3rem', color: '#f8fafc', marginBottom: '4px' }}>{selected.title}</h2>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{selected.subtitle}</p>
            </div>

            <div style={{ padding: '10px 12px', borderRadius: '6px', background: 'rgba(6,28,44,0.85)', border: '1px solid rgba(34,211,238,0.4)' }}>
              <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#67e8f9', marginBottom: '4px' }}><Zap size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> SIGNATURE MECHANIC</div>
              <div style={{ fontSize: '0.8rem', color: '#e0f9ff' }}>{selected.signatureMechanic}</div>
            </div>

            <div style={{ padding: '10px 12px', borderRadius: '6px', background: 'rgba(14,34,26,0.85)', border: '1px solid rgba(245,185,66,0.4)' }}>
              <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#fde68a', marginBottom: '4px' }}><Sparkles size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> DUALITY RULE</div>
              <div style={{ fontSize: '0.78rem', color: '#fef3c7', lineHeight: 1.4 }}>{selected.dualityRule}</div>
            </div>

            <p style={{ fontSize: '0.82rem', lineHeight: 1.55, color: '#d8e4ee' }}>{selected.synopsis}</p>

            <div style={{ marginTop: 'auto', paddingTop: '10px' }}>
              {isPlayable(selected.id) ? (
                <button
                  onClick={() => launchChapter(selected.id as PlayableChapterId)}
                  className="font-scifi"
                  style={{ cursor: 'pointer', width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px', borderRadius: '6px', background: 'linear-gradient(135deg, rgba(6,182,212,0.72), rgba(16,185,129,0.62))', border: '1px solid #67e8f9', color: '#fff', fontSize: '0.8rem', fontWeight: 800 }}
                >
                  <Play size={15} fill="currentColor" /> Launch 3D Chapter {selected.id}
                </button>
              ) : (
                <div className="font-mono-tech" style={{ textAlign: 'center', padding: '10px', borderRadius: '5px', background: 'rgba(30,41,59,0.55)', border: '1px dashed #475569', fontSize: '0.68rem', color: '#94a3b8' }}>
                  Playable 3D chapters: Ch 1–6, Ch 8 Boss &amp; Ch 44 Sync Showcase
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {tab === 'codex' && (
        <div className="fi-scroll" style={{ flex: 1, overflowY: 'auto', padding: '24px 32px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', maxWidth: '1280px', margin: '0 auto' }}>
            {chaptersDoc.characters.map((ch) => (
              <div key={ch.id} style={{ borderRadius: '10px', overflow: 'hidden', background: 'rgba(10,16,26,0.92)', border: `1px solid ${ch.id === 'maya' ? 'rgba(245,185,66,0.45)' : ch.id === 'archivist' ? 'rgba(245,158,11,0.5)' : 'rgba(34,211,238,0.45)'}` }}>
                <img src={ch.portrait} alt={ch.name} style={{ width: '100%', aspectRatio: '1 / 1', maxHeight: '340px', objectFit: 'cover', objectPosition: 'center 15%' }} />
                <div style={{ padding: '16px' }}>
                  <div className="font-mono-tech" style={{ fontSize: '0.64rem', color: ch.id === 'maya' ? '#34d399' : ch.id === 'archivist' ? '#f5b942' : '#22d3ee', marginBottom: '4px' }}>{ch.title}</div>
                  <div className={ch.id === 'maya' ? 'font-mythic' : 'font-scifi'} style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '8px' }}>{ch.name}</div>
                  <p style={{ fontSize: '0.82rem', lineHeight: 1.55, color: '#cbd5e1' }}>{ch.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'sketchbook' && (
        <div className="fi-scroll" style={{ flex: 1, overflowY: 'auto', padding: '22px 28px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px', maxWidth: '1400px', margin: '0 auto' }}>
            {sketchbookDoc.pages.map((p) => (
              <div key={p.page_number} style={{ padding: '14px', borderRadius: '8px', background: 'rgba(10,18,28,0.86)', border: '1px solid rgba(245,185,66,0.28)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#f5b942' }}>PAGE {String(p.page_number).padStart(2, '0')} · CH {p.chapter}</span>
                  <span className="font-mono-tech" style={{ fontSize: '0.58rem', color: '#67e8f9' }}>{p.real_world_date}</span>
                </div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#f8fafc', marginBottom: '5px' }}>{p.page_title}</div>
                <p style={{ fontSize: '0.75rem', lineHeight: 1.45, color: '#cbd5e1', marginBottom: '7px' }}>{p.memory_text}</p>
                <div style={{ fontSize: '0.68rem', fontStyle: 'italic', color: '#a7f3d0' }}>“{p.maya_margin_note}”</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
