/**
 * Pillar 3: Secondary Motion & Damped Spring-Mass Angular Lag Solver
 * The body turns first, then the Cyber-Katana / Spirit Staff trails behind,
 * overshoots naturally on strike end, and settles with heavy steel inertia.
 */
export class WeaponFollowThrough {
  private pitch = 0;
  private yaw = 0;
  private roll = 0;
  private vPitch = 0;
  private vYaw = 0;
  private vRoll = 0;
  private lastSlashTimer = 0;

  private readonly stiffness: number;
  private readonly damping: number;

  constructor(stiffness = 165, damping = 14.5) {
    this.stiffness = stiffness;
    this.damping = damping;
  }

  public reset(basePitch = 0, baseYaw = 0, baseRoll = 0): void {
    this.pitch = basePitch;
    this.yaw = baseYaw;
    this.roll = baseRoll;
    this.vPitch = 0;
    this.vYaw = 0;
    this.vRoll = 0;
    this.lastSlashTimer = 0;
  }

  public step(
    dt: number,
    targetPitch: number,
    targetYaw: number,
    targetRoll: number,
    turnRate: number,
    horizSpeed: number,
    slashTimer: number,
    slashCombo: number
  ): { pitch: number; yaw: number; roll: number } {
    if (dt <= 0) {
      return { pitch: this.pitch, yaw: this.yaw, roll: this.roll };
    }
    const cdt = Math.min(0.033, dt);

    // Inject crisp rotational kick on the exact frame a swing starts -> authentic blade lag!
    if (slashTimer > this.lastSlashTimer + 0.08) {
      const sign = slashCombo === 1 ? -1 : 1;
      this.vPitch += 7.5 * (slashCombo === 1 ? -0.9 : 1.0);
      this.vYaw -= sign * 9.0;
      this.vRoll += sign * 11.5;
    }
    this.lastSlashTimer = slashTimer;

    // Rotational drag from body turning + linear sprint air drag
    const turnLagYaw = -Math.max(-0.65, Math.min(0.65, turnRate * 0.42));
    const turnLagRoll = -Math.max(-0.45, Math.min(0.45, turnRate * 0.30));
    const speedTrailPitch = Math.min(0.32, horizSpeed * 0.026);

    const goalP = targetPitch + speedTrailPitch;
    const goalY = targetYaw + turnLagYaw;
    const goalR = targetRoll + turnLagRoll;

    // Symplectic Euler spring-damper integration (overshoot + crisp settle!)
    const aP = (goalP - this.pitch) * this.stiffness - this.vPitch * this.damping;
    const aY = (goalY - this.yaw) * this.stiffness - this.vYaw * this.damping;
    const aR = (goalR - this.roll) * this.stiffness - this.vRoll * this.damping;

    this.vPitch += aP * cdt;
    this.vYaw += aY * cdt;
    this.vRoll += aR * cdt;

    this.pitch += this.vPitch * cdt;
    this.yaw += this.vYaw * cdt;
    this.roll += this.vRoll * cdt;

    return { pitch: this.pitch, yaw: this.yaw, roll: this.roll };
  }
}
