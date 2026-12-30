import React from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';

export const SettingsModal: React.FC = () => {
  const settingsOpen = usePhaseShiftStore((s) => s.settingsOpen);
  const settings = usePhaseShiftStore((s) => s.settings);
  const updateSettings = usePhaseShiftStore((s) => s.updateSettings);
  const toggleSettings = usePhaseShiftStore((s) => s.toggleSettings);

  if (!settingsOpen) return null;

  const rowStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 14px',
    borderRadius: '6px',
    background: 'rgba(15,23,42,0.75)',
    border: '1px solid rgba(148,163,184,0.2)',
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        background: 'rgba(4,8,14,0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: 'min(440px, 92vw)',
          padding: '24px',
          borderRadius: '10px',
          background: 'rgba(7,12,22,0.96)',
          border: '1px solid rgba(34,211,238,0.55)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="font-scifi" style={{ fontSize: '1.05rem', color: '#67e8f9', letterSpacing: '0.1em' }}>
            SETTINGS
          </h2>
          <button
            onClick={toggleSettings}
            style={{ cursor: 'pointer', background: 'none', border: '1px solid #475569', color: '#cbd5e1', borderRadius: '4px', padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem' }}
          >
            <X size={13} /> Close
          </button>
        </div>

        {/* Audio Volume */}
        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Master Volume</div>
            <div className="font-mono-tech" style={{ fontSize: '0.66rem', color: '#94a3b8' }}>{Math.round(settings.volume * 100)}%</div>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => updateSettings({ volume: parseFloat(e.target.value) })}
            style={{ width: '140px', accentColor: '#22d3ee' }}
          />
        </div>

        {/* Mute Toggle */}
        <div style={rowStyle}>
          <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Dual-Stem Audio</div>
          <button
            onClick={() => updateSettings({ muted: !settings.muted })}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '4px',
              border: `1px solid ${settings.muted ? '#fb7185' : '#34d399'}`,
              background: settings.muted ? 'rgba(244,63,94,0.18)' : 'rgba(16,185,129,0.2)',
              color: settings.muted ? '#fecdd3' : '#d1fae5',
              fontSize: '0.68rem',
            }}
          >
            {settings.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            {settings.muted ? 'MUTED' : 'ENABLED'}
          </button>
        </div>

        {/* Dynamic Shadows */}
        <div style={rowStyle}>
          <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Dynamic 3D Shadows</div>
          <button
            onClick={() => updateSettings({ shadows: !settings.shadows })}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '4px',
              border: `1px solid ${settings.shadows ? '#22d3ee' : '#475569'}`,
              background: settings.shadows ? 'rgba(34,211,238,0.2)' : 'rgba(30,41,59,0.6)',
              color: settings.shadows ? '#e0f9ff' : '#94a3b8',
              fontSize: '0.68rem',
            }}
          >
            {settings.shadows ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Render Resolution */}
        <div style={rowStyle}>
          <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Render Quality</div>
          <button
            onClick={() => updateSettings({ highQuality: !settings.highQuality })}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '4px',
              border: `1px solid ${settings.highQuality ? '#f5b942' : '#475569'}`,
              background: settings.highQuality ? 'rgba(245,185,66,0.2)' : 'rgba(30,41,59,0.6)',
              color: settings.highQuality ? '#fef3c7' : '#94a3b8',
              fontSize: '0.68rem',
            }}
          >
            {settings.highQuality ? 'HIGH (DPR 1.5)' : 'BALANCED (60 FPS)'}
          </button>
        </div>

        {/* Screen Shake */}
        <div style={rowStyle}>
          <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Camera Screen Shake</div>
          <button
            onClick={() => updateSettings({ screenShake: !settings.screenShake })}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '4px',
              border: `1px solid ${settings.screenShake ? '#34d399' : '#475569'}`,
              background: settings.screenShake ? 'rgba(52,211,153,0.2)' : 'rgba(30,41,59,0.6)',
              color: settings.screenShake ? '#d1fae5' : '#94a3b8',
              fontSize: '0.68rem',
            }}
          >
            {settings.screenShake ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Weather / Rain Quality */}
        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Weather / Rain Quality</div>
            <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#94a3b8' }}>3D rain streaks, puddle ripples &amp; reflections</div>
          </div>
          <button
            onClick={() => {
              const next = settings.weather === 'on' ? 'light' : settings.weather === 'light' ? 'off' : 'on';
              updateSettings({ weather: next });
            }}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '4px',
              border: `1px solid ${settings.weather === 'off' ? '#475569' : settings.weather === 'light' ? '#f5b942' : '#22d3ee'}`,
              background: settings.weather === 'off' ? 'rgba(30,41,59,0.6)' : settings.weather === 'light' ? 'rgba(245,185,66,0.2)' : 'rgba(34,211,238,0.2)',
              color: settings.weather === 'off' ? '#94a3b8' : settings.weather === 'light' ? '#fef3c7' : '#e0f9ff',
              fontSize: '0.68rem',
            }}
          >
            {settings.weather.toUpperCase()}
          </button>
        </div>

        {/* Volumetric Fog Quality */}
        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Volumetric Fog Quality</div>
            <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#94a3b8' }}>Height-based mist, god rays &amp; lantern halos</div>
          </div>
          <button
            onClick={() => {
              const next = settings.volumetricFog === 'high' ? 'medium' : settings.volumetricFog === 'medium' ? 'off' : 'high';
              updateSettings({ volumetricFog: next });
            }}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '4px',
              border: `1px solid ${settings.volumetricFog === 'off' ? '#475569' : settings.volumetricFog === 'medium' ? '#f5b942' : '#34d399'}`,
              background: settings.volumetricFog === 'off' ? 'rgba(30,41,59,0.6)' : settings.volumetricFog === 'medium' ? 'rgba(245,185,66,0.2)' : 'rgba(16,185,129,0.2)',
              color: settings.volumetricFog === 'off' ? '#94a3b8' : settings.volumetricFog === 'medium' ? '#fef3c7' : '#d1fae5',
              fontSize: '0.68rem',
            }}
          >
            {settings.volumetricFog.toUpperCase()}
          </button>
        </div>

        {/* Cinematic Post-FX */}
        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Cinematic Post-FX</div>
            <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#94a3b8' }}>ACES filmic grade, shallow DoF, vignette &amp; 35mm grain</div>
          </div>
          <button
            onClick={() => {
              const next = settings.postFx === 'cinema' ? 'balanced' : settings.postFx === 'balanced' ? 'performance' : 'cinema';
              updateSettings({ postFx: next });
            }}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '4px',
              border: `1px solid ${settings.postFx === 'performance' ? '#475569' : settings.postFx === 'balanced' ? '#22d3ee' : '#f5b942'}`,
              background: settings.postFx === 'performance' ? 'rgba(30,41,59,0.6)' : settings.postFx === 'balanced' ? 'rgba(34,211,238,0.2)' : 'rgba(245,185,66,0.2)',
              color: settings.postFx === 'performance' ? '#94a3b8' : settings.postFx === 'balanced' ? '#e0f9ff' : '#fef3c7',
              fontSize: '0.68rem',
            }}
          >
            {settings.postFx.toUpperCase()}
          </button>
        </div>

        {/* Skip Tutorial Toggle */}
        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Skip Tutorial (Ch 1–4)</div>
            <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#94a3b8' }}>Hide floating key prompts &amp; checklists</div>
          </div>
          <button
            onClick={() => updateSettings({ skipTutorial: !settings.skipTutorial })}
            className="font-mono-tech"
            style={{
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '4px',
              border: `1px solid ${settings.skipTutorial ? '#f5b942' : '#22d3ee'}`,
              background: settings.skipTutorial ? 'rgba(245,185,66,0.2)' : 'rgba(34,211,238,0.18)',
              color: settings.skipTutorial ? '#fde68a' : '#e0f9ff',
              fontSize: '0.68rem',
            }}
          >
            {settings.skipTutorial ? 'SKIPPED' : 'ACTIVE'}
          </button>
        </div>
      </div>
    </div>
  );
};
