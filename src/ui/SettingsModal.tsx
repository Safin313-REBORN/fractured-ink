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
    padding: '11px 14px',
    borderRadius: '3px',
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
  };

  const toggleBtn = (active: boolean): React.CSSProperties => ({
    cursor: 'pointer',
    padding: '5px 12px',
    borderRadius: '3px',
    border: `1px solid ${active ? 'rgba(236,238,242,0.55)' : 'rgba(255,255,255,0.16)'}`,
    background: active ? 'rgba(236,238,242,0.14)' : 'transparent',
    color: active ? '#eceef2' : '#98a1ad',
    fontSize: '0.66rem',
    letterSpacing: '0.08em',
  });

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(8, 10, 14, 0.78)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 'min(440px, 92vw)', padding: '24px', borderRadius: '4px', background: 'rgba(14, 16, 20, 0.96)', border: '1px solid rgba(255, 255, 255, 0.14)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
          <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: '#eceef2', letterSpacing: '0.14em' }}>SETTINGS</h2>
          <button onClick={toggleSettings} style={{ cursor: 'pointer', background: 'none', border: '1px solid rgba(255,255,255,0.2)', color: '#cbd5e1', borderRadius: '3px', padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem' }}>
            <X size={13} /> Close
          </button>
        </div>

        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Master Volume</div>
            <div className="font-mono-tech" style={{ fontSize: '0.62rem', color: '#98a1ad' }}>{Math.round(settings.volume * 100)}%</div>
          </div>
          <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => updateSettings({ volume: parseFloat(e.target.value) })} style={{ width: '130px', accentColor: '#c8a46b' }} />
        </div>

        <div style={rowStyle}>
          <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Audio</div>
          <button onClick={() => updateSettings({ muted: !settings.muted })} className="font-mono-tech" style={{ ...toggleBtn(!settings.muted), display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            {settings.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            {settings.muted ? 'MUTED' : 'ON'}
          </button>
        </div>

        <div style={rowStyle}>
          <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Dynamic Shadows</div>
          <button onClick={() => updateSettings({ shadows: !settings.shadows })} className="font-mono-tech" style={toggleBtn(settings.shadows)}>
            {settings.shadows ? 'ON' : 'OFF'}
          </button>
        </div>

        <div style={rowStyle}>
          <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Render Resolution</div>
          <button onClick={() => updateSettings({ highQuality: !settings.highQuality })} className="font-mono-tech" style={toggleBtn(settings.highQuality)}>
            {settings.highQuality ? 'HIGH' : 'BALANCED'}
          </button>
        </div>

        <div style={rowStyle}>
          <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Camera Shake</div>
          <button onClick={() => updateSettings({ screenShake: !settings.screenShake })} className="font-mono-tech" style={toggleBtn(settings.screenShake)}>
            {settings.screenShake ? 'ON' : 'OFF'}
          </button>
        </div>

        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Weather / Rain</div>
            <div className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#98a1ad' }}>Rain streaks &amp; wet reflections</div>
          </div>
          <button onClick={() => updateSettings({ weather: settings.weather === 'on' ? 'light' : settings.weather === 'light' ? 'off' : 'on' })} className="font-mono-tech" style={toggleBtn(settings.weather !== 'off')}>
            {settings.weather.toUpperCase()}
          </button>
        </div>

        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Volumetric Fog</div>
            <div className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#98a1ad' }}>Height mist, light shafts &amp; lamp cones</div>
          </div>
          <button onClick={() => updateSettings({ volumetricFog: settings.volumetricFog === 'high' ? 'medium' : settings.volumetricFog === 'medium' ? 'off' : 'high' })} className="font-mono-tech" style={toggleBtn(settings.volumetricFog !== 'off')}>
            {settings.volumetricFog.toUpperCase()}
          </button>
        </div>

        <div style={rowStyle}>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Cinematic Post-FX</div>
            <div className="font-mono-tech" style={{ fontSize: '0.6rem', color: '#98a1ad' }}>ACES neutral tone, subtle DoF &amp; grain</div>
          </div>
          <button onClick={() => updateSettings({ postFx: settings.postFx === 'cinema' ? 'balanced' : settings.postFx === 'balanced' ? 'performance' : 'cinema' })} className="font-mono-tech" style={toggleBtn(settings.postFx !== 'performance')}>
            {settings.postFx.toUpperCase()}
          </button>
        </div>

        <div style={rowStyle}>
          <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>Skip Tutorial (Ch 1–4)</div>
          <button onClick={() => updateSettings({ skipTutorial: !settings.skipTutorial })} className="font-mono-tech" style={toggleBtn(!settings.skipTutorial)}>
            {settings.skipTutorial ? 'SKIPPED' : 'ACTIVE'}
          </button>
        </div>
      </div>
    </div>
  );
};
