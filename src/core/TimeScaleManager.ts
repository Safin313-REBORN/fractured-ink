/**
 * Centralized AAA Time-Scale Manager:
 *   - Pillar 8: 3-Frame Hit-Stop (~50ms freeze where simDt = 0, vfxDt stays live)
 *   - Pillar 9: Dynamic Speed Ramp (0.18x–0.25x slow-mo ease -> 1.25x -> 1.0x snap accel)
 *   - Pillar 10: Time-Stop 360° Bullet-Time Orbit (simDt = 0, vfxDt = 0, camera orbits freely)
 */

export interface TimeTickResult {
  simDt: number;
  vfxDt: number;
  rawDt: number;
  timeScale: number;
  slowMoAmount: number;
  isHitStop: boolean;
  isTimeStop: boolean;
}

class TimeScaleManagerClass {
  // Hit-Stop (3 frames ≈ 0.05s at 60 FPS)
  private hitStopTimer = 0;

  // Dynamic Speed Ramp state machine
  private rampPhase: 'idle' | 'slow' | 'snap' = 'idle';
  private rampTimer = 0;
  private rampHoldDur = 0.36;
  private rampSnapDur = 0.22;
  private rampTargetSlow = 0.22;
  private rampPeakSnap = 1.25;

  // Smoothed global time scale
  public currentScale = 1.0;
  public slowMoAmount = 0.0;
  public worldTime = 0.0;

  // Time-Stop 360° Bullet-Time Orbit Camera
  public timeStopActive = false;
  public orbitYaw = Math.PI / 2;
  public orbitPitch = 0.22;
  public orbitZoom = 4.0;
  public resumeBlendTimer = 0;

  public reset(): void {
    this.hitStopTimer = 0;
    this.rampPhase = 'idle';
    this.rampTimer = 0;
    this.currentScale = 1.0;
    this.slowMoAmount = 0.0;
    this.timeStopActive = false;
    this.resumeBlendTimer = 0;
  }

  public triggerHitStop(frames = 3): void {
    // Never shorten an active longer hit-stop; 3 frames at 60 FPS ≈ 0.05s
    const dur = Math.max(0.016, frames / 60);
    this.hitStopTimer = Math.max(this.hitStopTimer, dur);
  }

  public triggerSpeedRamp(
    targetSlow = 0.22,
    holdSec = 0.36,
    snapAccel = 1.25,
    snapSec = 0.22
  ): void {
    this.rampTargetSlow = Math.max(0.15, Math.min(0.5, targetSlow));
    this.rampHoldDur = Math.max(0.1, holdSec);
    this.rampPeakSnap = Math.max(1.05, Math.min(1.4, snapAccel));
    this.rampSnapDur = Math.max(0.1, snapSec);
    this.rampPhase = 'slow';
    this.rampTimer = this.rampHoldDur;
  }

  public setTimeStop(active: boolean, initYaw?: number, initPitch?: number): void {
    if (this.timeStopActive === active) return;
    this.timeStopActive = active;
    if (active) {
      if (initYaw !== undefined) this.orbitYaw = initYaw;
      if (initPitch !== undefined) this.orbitPitch = Math.max(-0.22, Math.min(1.05, initPitch));
      this.orbitZoom = 4.0;
      this.resumeBlendTimer = 0;
    } else {
      this.resumeBlendTimer = 0.36;
    }
  }

  public tick(
    rawDt: number,
    overclockActive: boolean,
    tutorialSlowMoActive: boolean
  ): TimeTickResult {
    const dt = Math.min(0.05, Math.max(0, rawDt));

    if (this.resumeBlendTimer > 0) {
      this.resumeBlendTimer = Math.max(0, this.resumeBlendTimer - dt);
    }

    // 1. Time-Stop Bullet-Time Orbit freezes EVERYTHING except the free camera
    if (this.timeStopActive) {
      this.slowMoAmount += (1.0 - this.slowMoAmount) * (1 - Math.exp(-10 * dt));
      return {
        simDt: 0,
        vfxDt: 0,
        rawDt: dt,
        timeScale: 0,
        slowMoAmount: this.slowMoAmount,
        isHitStop: false,
        isTimeStop: true,
      };
    }

    // 2. Determine target dynamic speed ramp scale
    let targetScale = 1.0;
    if (this.rampPhase === 'slow') {
      this.rampTimer -= dt;
      targetScale = this.rampTargetSlow;
      if (this.rampTimer <= 0) {
        this.rampPhase = 'snap';
        this.rampTimer = this.rampSnapDur;
      }
    } else if (this.rampPhase === 'snap') {
      this.rampTimer -= dt;
      const p = 1 - Math.max(0, this.rampTimer) / this.rampSnapDur;
      // Fast snap up to 1.25x then crisp settle back to 1.0x
      targetScale = p < 0.35
        ? 1.0 + (this.rampPeakSnap - 1.0) * (p / 0.35)
        : this.rampPeakSnap - (this.rampPeakSnap - 1.0) * ((p - 0.35) / 0.65);
      if (this.rampTimer <= 0) {
        this.rampPhase = 'idle';
        targetScale = 1.0;
      }
    }

    if (tutorialSlowMoActive) {
      targetScale = Math.min(targetScale, 0.22);
    } else if (overclockActive) {
      targetScale = Math.min(targetScale, 0.30);
    }

    const lerpRate = targetScale < this.currentScale ? 14 : 10;
    this.currentScale += (targetScale - this.currentScale) * (1 - Math.exp(-lerpRate * dt));

    const targetSlowMo = this.currentScale < 0.88 ? Math.min(1, (0.88 - this.currentScale) / 0.68) : 0;
    this.slowMoAmount += (targetSlowMo - this.slowMoAmount) * (1 - Math.exp(-10 * dt));

    // 3. Hit-Stop freezes skeletal/physics simulation while keeping sparks/shake/flash live!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return {
        simDt: 0,
        vfxDt: dt,
        rawDt: dt,
        timeScale: this.currentScale,
        slowMoAmount: Math.max(this.slowMoAmount, 0.35),
        isHitStop: true,
        isTimeStop: false,
      };
    }

    const simDt = dt * this.currentScale;
    this.worldTime += simDt;
    return {
      simDt,
      vfxDt: dt * Math.max(0.32, this.currentScale),
      rawDt: dt,
      timeScale: this.currentScale,
      slowMoAmount: this.slowMoAmount,
      isHitStop: false,
      isTimeStop: false,
    };
  }
}

export const timeScaleManager = new TimeScaleManagerClass();
