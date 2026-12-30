import type { Reality } from './PhaseShiftManager';

/**
 * Dual-Reality Procedural Web Audio Engine + Real-Life Ambience & Tactile Foley
 * - Music stems: Sci-Fi analog bass/synth <-> Fantasy acoustic harp/flute <-> Sync harmonic blend
 * - Real-life ambience: Stereo rain hiss + distant thunder (SCIFI) <-> Breathing breeze + birdsong chirps (FANTASY)
 * - Tactile foley: Material footsteps (wet metal clack vs. moss crunch) & landing splashes
 */
class AudioEngineClass {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private scifiGain: GainNode | null = null;
  private fantasyGain: GainNode | null = null;
  private syncGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;

  private muted = false;
  private volume = 0.42;
  private reality: Reality = 'SCIFI';
  private started = false;
  private schedulerId: number | null = null;
  private ambienceId: number | null = null;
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
    this.rainGain = this.ctx.createGain();
    this.windGain = this.ctx.createGain();

    this.scifiGain.gain.value = this.reality === 'SCIFI' ? 0.44 : this.reality === 'SYNC' ? 0.38 : 0;
    this.fantasyGain.gain.value = this.reality === 'FANTASY' ? 0.44 : this.reality === 'SYNC' ? 0.38 : 0;
    this.syncGain.gain.value = this.reality === 'SYNC' ? 0.32 : 0;
    this.rainGain.gain.value = this.reality === 'SCIFI' ? 0.14 : this.reality === 'SYNC' ? 0.08 : 0;
    this.windGain.gain.value = this.reality === 'FANTASY' ? 0.14 : this.reality === 'SYNC' ? 0.08 : 0;

    this.scifiGain.connect(this.filter);
    this.fantasyGain.connect(this.filter);
    this.syncGain.connect(this.filter);
    this.rainGain.connect(this.masterGain);
    this.windGain.connect(this.masterGain);
    this.filter.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.initNoiseBeds();
    this.nextBeatTime = this.ctx.currentTime + 0.08;
    this.started = true;
    this.startScheduler();
  }

  private initNoiseBeds(): void {
    if (!this.ctx || !this.rainGain || !this.windGain) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Rain ambience (high-mid filtered hiss)
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = buf;
    rainSrc.loop = true;
    const rainFlt = this.ctx.createBiquadFilter();
    rainFlt.type = 'bandpass';
    rainFlt.frequency.value = 3400;
    rainFlt.Q.value = 0.55;
    rainSrc.connect(rainFlt);
    rainFlt.connect(this.rainGain);
    rainSrc.start();

    // Forest breeze ambience (soft LFO-modulated warm wind)
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFlt = this.ctx.createBiquadFilter();
    windFlt.type = 'bandpass';
    windFlt.frequency.value = 520;
    windFlt.Q.value = 1.6;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 210;
    lfo.connect(lfoGain);
    lfoGain.connect(windFlt.frequency);
    lfo.start();
    windSrc.connect(windFlt);
    windFlt.connect(this.windGain);
    windSrc.start();

    // Occasional distant birdsong (FANTASY) & thunder rumble (SCIFI)
    if (this.ambienceId !== null) window.clearInterval(this.ambienceId);
    this.ambienceId = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      if (this.reality === 'FANTASY' && Math.random() < 0.45) {
        this.playBirdChirp();
      } else if (this.reality === 'SCIFI' && Math.random() < 0.22) {
        this.playDistantThunder();
      }
    }, 3800);
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const base = 1650 + Math.random() * 700;
    for (let i = 0; i < 2; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t + i * 0.14);
      osc.frequency.exponentialRampToValueAtTime(base * 1.38, t + i * 0.14 + 0.08);
      g.gain.setValueAtTime(0.001, t + i * 0.14);
      g.gain.linearRampToValueAtTime(0.032, t + i * 0.14 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + i * 0.14);
      osc.stop(t + i * 0.14 + 0.13);
    }
  }

  private playDistantThunder(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(62, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 1.1);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.3);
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
    if (!this.ctx || !this.scifiGain || !this.fantasyGain || !this.syncGain || !this.rainGain || !this.windGain) return;
    const now = this.ctx.currentTime;
    this.scifiGain.gain.setTargetAtTime(r === 'SCIFI' ? 0.44 : r === 'SYNC' ? 0.38 : 0, now, 0.05);
    this.fantasyGain.gain.setTargetAtTime(r === 'FANTASY' ? 0.44 : r === 'SYNC' ? 0.38 : 0, now, 0.05);
    this.syncGain.gain.setTargetAtTime(r === 'SYNC' ? 0.32 : 0, now, 0.06);
    this.rainGain.gain.setTargetAtTime(r === 'SCIFI' ? 0.14 : r === 'SYNC' ? 0.08 : 0, now, 0.12);
    this.windGain.gain.setTargetAtTime(r === 'FANTASY' ? 0.14 : r === 'SYNC' ? 0.08 : 0, now, 0.12);
  }

  public setOverclock(active: boolean): void {
    if (this.overclocked === active) return;
    this.overclocked = active;
    if (this.filter && this.ctx) {
      this.filter.frequency.setTargetAtTime(active ? 850 : 18000, this.ctx.currentTime, 0.08);
    }
  }

  private lastTimeScale = 1.0;
  public setTimeScale(scale: number): void {
    if (!this.filter || !this.ctx) return;
    const clamped = Math.max(0, Math.min(1.3, scale));
    if (Math.abs(clamped - this.lastTimeScale) < 0.02) return;
    this.lastTimeScale = clamped;
    const freq = clamped < 0.05 ? 340 : clamped < 0.55 ? 680 + clamped * 1400 : this.overclocked ? 850 : 18000;
    this.filter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.06);
  }

  public sfxSteelClash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Sharp metallic clang overtones + spark transient
    this.sfx(1720, 0.14, 'triangle', 0.14);
    this.sfx(2840, 0.10, 'sine', 0.10, 0.008);
    this.sfx(112, 0.12, 'sawtooth', 0.15);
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

    if (step % 4 === 0 || step % 16 === 14) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
      g.gain.setValueAtTime(0.38, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(g);
      g.connect(this.scifiGain);
      osc.start(time);
      osc.stop(time + 0.17);
    }

    const bf = this.scifiBass[Math.floor(step / 4) % this.scifiBass.length];
    {
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bf, time);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(step % 4 === 0 ? 520 : 300, time);
      g.gain.setValueAtTime(0.18, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.9);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.scifiGain);
      osc.start(time);
      osc.stop(time + dur);
    }

    if (step % 2 === 0) {
      this.toneAt(this.scifiArp[step % this.scifiArp.length], dur * 1.1, 'triangle', 0.065, time, this.scifiGain);
    }

    this.toneAt(this.fantasyHarp[step % this.fantasyHarp.length], dur * 2.2, 'sine', step % 4 === 0 ? 0.13 : 0.075, time, this.fantasyGain);

    const fl = this.fantasyFlute[step % this.fantasyFlute.length];
    if (fl > 0) this.toneAt(fl, dur * 2.5, 'sine', 0.095, time, this.fantasyGain);

    if (step % 4 === 0) this.toneAt(step % 8 === 0 ? 587.33 : 880, dur * 2.8, 'sine', 0.05, time, this.syncGain);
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

  public sfxFootstep(reality: Reality, sprinting = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    if (reality === 'FANTASY') {
      // Soft earthy moss step
      osc.frequency.setValueAtTime(95 + Math.random() * 25, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.06);
      g.gain.setValueAtTime(sprinting ? 0.09 : 0.055, t);
    } else {
      // Wet boot click on steel deck
      osc.frequency.setValueAtTime(220 + Math.random() * 55, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.05);
      g.gain.setValueAtTime(sprinting ? 0.085 : 0.05, t);
    }
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public sfxLand(reality: Reality, impact = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const vol = Math.min(0.18, 0.07 + impact * 0.08);
    this.sfx(reality === 'FANTASY' ? 88 : 135, 0.11, 'triangle', vol);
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
