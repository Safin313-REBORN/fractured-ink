import type { Reality } from './PhaseShiftManager';

/**
 * Dual-Reality Procedural Web Audio Engine
 * Runs synchronized Sci-Fi (analog synth bass + industrial beat + cyber arp)
 * and Fantasy (acoustic harp/lute + airy pentatonic flute + lush chord pad) stems
 * on a shared clock with smooth crossfade on Phase-Shift.
 */
class AudioEngineClass {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private scifiGain: GainNode | null = null;
  private fantasyGain: GainNode | null = null;
  private syncGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;

  private muted = false;
  private volume = 0.4;
  private reality: Reality = 'SCIFI';
  private started = false;
  private schedulerId: number | null = null;
  private nextBeatTime = 0;
  private step = 0;
  private overclocked = false;

  private readonly bpm = 122;
  private readonly scifiBass = [73.42, 73.42, 87.31, 73.42, 65.41, 65.41, 82.41, 69.3];
  private readonly scifiArp = [293.66, 349.23, 440, 523.25, 440, 349.23, 329.63, 261.63];
  private readonly fantasyHarp = [293.66, 440, 523.25, 587.33, 659.25, 587.33, 440, 349.23];
  private readonly fantasyFlute = [587.33, 0, 659.25, 523.25, 0, 440, 523.25, 0, 587.33, 0, 783.99, 659.25, 587.33, 0, 440, 0];

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 18000;

    this.scifiGain = this.ctx.createGain();
    this.fantasyGain = this.ctx.createGain();
    this.syncGain = this.ctx.createGain();

    this.scifiGain.gain.value = this.reality === 'SCIFI' ? 0.5 : this.reality === 'SYNC' ? 0.42 : 0;
    this.fantasyGain.gain.value = this.reality === 'FANTASY' ? 0.5 : this.reality === 'SYNC' ? 0.42 : 0;
    this.syncGain.gain.value = this.reality === 'SYNC' ? 0.35 : 0;

    this.scifiGain.connect(this.filter);
    this.fantasyGain.connect(this.filter);
    this.syncGain.connect(this.filter);
    this.filter.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.nextBeatTime = this.ctx.currentTime + 0.08;
    this.started = true;
    this.startScheduler();
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setReality(r: Reality): void {
    this.reality = r;
    if (!this.ctx || !this.scifiGain || !this.fantasyGain || !this.syncGain) return;
    const now = this.ctx.currentTime;
    this.scifiGain.gain.setTargetAtTime(r === 'SCIFI' ? 0.5 : r === 'SYNC' ? 0.42 : 0, now, 0.05);
    this.fantasyGain.gain.setTargetAtTime(r === 'FANTASY' ? 0.5 : r === 'SYNC' ? 0.42 : 0, now, 0.05);
    this.syncGain.gain.setTargetAtTime(r === 'SYNC' ? 0.36 : 0, now, 0.06);
  }

  public setOverclock(active: boolean): void {
    if (this.overclocked === active) return;
    this.overclocked = active;
    if (this.filter && this.ctx) {
      this.filter.frequency.setTargetAtTime(active ? 900 : 18000, this.ctx.currentTime, 0.08);
    }
  }

  private startScheduler(): void {
    if (this.schedulerId !== null) window.clearInterval(this.schedulerId);
    this.schedulerId = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const stepDur = 60 / this.bpm / 2;
      while (this.nextBeatTime < this.ctx.currentTime + 0.16) {
        this.scheduleStep(this.step, this.nextBeatTime, stepDur);
        this.nextBeatTime += stepDur;
        this.step = (this.step + 1) % 32;
      }
    }, 45);
  }

  private scheduleStep(step: number, time: number, dur: number): void {
    if (!this.ctx || !this.scifiGain || !this.fantasyGain || !this.syncGain) return;

    // Sci-Fi kick
    if (step % 4 === 0 || step % 16 === 14) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
      g.gain.setValueAtTime(0.42, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(g);
      g.connect(this.scifiGain);
      osc.start(time);
      osc.stop(time + 0.17);
    }

    // Sci-Fi bass
    const bf = this.scifiBass[Math.floor(step / 4) % this.scifiBass.length];
    {
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bf, time);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(step % 4 === 0 ? 520 : 300, time);
      g.gain.setValueAtTime(0.2, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.9);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.scifiGain);
      osc.start(time);
      osc.stop(time + dur);
    }

    // Sci-Fi arp
    if (step % 2 === 0) {
      const f = this.scifiArp[step % this.scifiArp.length];
      this.toneAt(f, dur * 1.1, 'triangle', 0.07, time, this.scifiGain);
    }

    // Fantasy harp
    this.toneAt(
      this.fantasyHarp[step % this.fantasyHarp.length],
      dur * 2.2,
      'sine',
      step % 4 === 0 ? 0.14 : 0.08,
      time,
      this.fantasyGain
    );

    // Fantasy flute
    const fl = this.fantasyFlute[step % this.fantasyFlute.length];
    if (fl > 0) {
      this.toneAt(fl, dur * 2.5, 'sine', 0.1, time, this.fantasyGain);
    }

    // Sync harmonic shimmer
    if (step % 4 === 0) {
      this.toneAt(step % 8 === 0 ? 587.33 : 880, dur * 2.8, 'sine', 0.055, time, this.syncGain);
    }
  }

  private toneAt(freq: number, dur: number, type: OscillatorType, vol: number, t: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private sfx(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.toneAt(freq, dur, type, vol, this.ctx.currentTime + delay, this.masterGain);
  }

  public sfxShift(to: Reality): void {
    if (to === 'SCIFI') {
      this.sfx(260, 0.09, 'sawtooth', 0.14);
      this.sfx(680, 0.12, 'triangle', 0.12, 0.04);
    } else if (to === 'FANTASY') {
      this.sfx(392, 0.18, 'sine', 0.16);
      this.sfx(587.33, 0.24, 'triangle', 0.12, 0.04);
    } else {
      this.sfx(293.66, 0.28, 'sawtooth', 0.16);
      this.sfx(587.33, 0.36, 'sine', 0.16, 0.05);
      this.sfx(1174.66, 0.42, 'triangle', 0.12, 0.1);
    }
  }

  public sfxJump(doubleJump = false): void {
    this.sfx(doubleJump ? 420 : 220, 0.11, 'triangle', 0.11);
  }

  public sfxAttack(isSci: boolean): void {
    this.sfx(isSci ? 320 : 659.25, 0.12, isSci ? 'sawtooth' : 'sine', 0.12);
  }

  public sfxParry(): void {
    this.sfx(1046.5, 0.18, 'sine', 0.18);
    this.sfx(1567.98, 0.24, 'triangle', 0.14, 0.04);
  }

  public sfxBloom(): void {
    this.sfx(392, 0.24, 'sine', 0.12);
    this.sfx(587.33, 0.3, 'triangle', 0.12, 0.06);
    this.sfx(783.99, 0.35, 'sine', 0.12, 0.12);
  }

  public sfxHit(): void {
    this.sfx(115, 0.18, 'sawtooth', 0.18);
  }

  public sfxCollect(): void {
    this.sfx(587.33, 0.16, 'sine', 0.14);
    this.sfx(880, 0.22, 'triangle', 0.14, 0.06);
  }

  public sfxVictory(): void {
    [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((n, i) => {
      this.sfx(n, 0.38, i % 2 === 0 ? 'triangle' : 'sine', 0.12, i * 0.08);
    });
  }
}

export const audioEngine = new AudioEngineClass();
