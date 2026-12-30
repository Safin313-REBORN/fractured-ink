import * as THREE from 'three';
import { applyAcrobaticPose } from './AcrobaticMoves';
import { findBoneByPatterns } from './ModelUtils';
import { LocomotionState, physicsState, sampleGroundSurface } from './PhysicsState';

export interface HumanoidBones {
  hips: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  spine1: THREE.Object3D | null;
  spine2: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftUpLeg: THREE.Object3D | null;
  leftLeg: THREE.Object3D | null;
  leftFoot: THREE.Object3D | null;
  rightUpLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  rightFoot: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  leftForeArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  rightForeArm: THREE.Object3D | null;
}

export interface LocomotionConfig {
  walkRefSpeed: number;
  runRefSpeed: number;
  blendSec?: number;
  hipsDipScale?: number;
}

// Pre-allocated scratch math objects (ZERO per-frame GC allocations!)
const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
const _qDelta = new THREE.Quaternion();
const _footWorldL = new THREE.Vector3();
const _footWorldR = new THREE.Vector3();

function applyAdditiveRot(bone: THREE.Object3D | null, rx: number, ry: number, rz: number): void {
  if (!bone) return;
  if (Math.abs(rx) < 0.0005 && Math.abs(ry) < 0.0005 && Math.abs(rz) < 0.0005) return;
  _euler.set(rx, ry, rz, 'XYZ');
  _qDelta.setFromEuler(_euler);
  bone.quaternion.multiply(_qDelta);
}

export function collectHumanoidBones(root: THREE.Object3D): HumanoidBones {
  return {
    hips: findBoneByPatterns(root, [/hips$/i]),
    spine: findBoneByPatterns(root, [/spine$/i]),
    spine1: findBoneByPatterns(root, [/spine1$/i]),
    spine2: findBoneByPatterns(root, [/spine2$/i]),
    neck: findBoneByPatterns(root, [/neck$/i]),
    head: findBoneByPatterns(root, [/head$/i]),
    leftUpLeg: findBoneByPatterns(root, [/leftupleg$/i]),
    leftLeg: findBoneByPatterns(root, [/leftleg$/i]),
    leftFoot: findBoneByPatterns(root, [/leftfoot$/i]),
    rightUpLeg: findBoneByPatterns(root, [/rightupleg$/i]),
    rightLeg: findBoneByPatterns(root, [/rightleg$/i]),
    rightFoot: findBoneByPatterns(root, [/rightfoot$/i]),
    leftArm: findBoneByPatterns(root, [/leftarm$/i]),
    leftForeArm: findBoneByPatterns(root, [/leftforearm$/i]),
    rightArm: findBoneByPatterns(root, [/rightarm$/i]),
    rightForeArm: findBoneByPatterns(root, [/rightforearm$/i]),
  };
}

/**
 * Realistic Humanoid Skeletal Locomotion Controller.
 * Combines smooth AnimationMixer crossfading (0.20s blend, anti-foot-sliding speed scaling,
 * shared stride phase sync across Rayan ↔ Maya Phase-Shifts) with additive anatomical
 * bone-chain kinematics for Jump, Fall, Landing absorption, Sprint lean, and Turn banking.
 */
export class HumanoidLocomotion {
  private mixer: THREE.AnimationMixer;
  private bones: HumanoidBones;
  private clips: Partial<Record<'idle' | 'walk' | 'run', THREE.AnimationAction>> = {};
  private currentKey: 'idle' | 'walk' | 'run' = 'idle';
  private cfg: Required<LocomotionConfig>;

  // Smooth additive pose weights & Pillar 2 Analytical Foot IK state
  private jumpW = 0;
  private fallW = 0;
  private leanW = 0;
  private bankAngle = 0;
  private wasVisible = false;
  private hipIkOffset = 0;
  private leftAnchorX = 0;
  private leftAnchorZ = 0;
  private leftLocked = false;
  private rightAnchorX = 0;
  private rightAnchorZ = 0;
  private rightLocked = false;
  public rootPitch = 0;
  public rootYawSpin = 0;
  public rootOffsetY = 0;

  constructor(root: THREE.Object3D, animations: THREE.AnimationClip[], cfg: LocomotionConfig) {
    this.mixer = new THREE.AnimationMixer(root);
    this.bones = collectHumanoidBones(root);
    this.cfg = {
      walkRefSpeed: cfg.walkRefSpeed,
      runRefSpeed: cfg.runRefSpeed,
      blendSec: cfg.blendSec ?? 0.2,
      hipsDipScale: cfg.hipsDipScale ?? 1.0,
    };

    const findClip = (pattern: RegExp) => animations.find((c) => pattern.test(c.name));
    const idleClip = findClip(/^idle$/i) || findClip(/idle/i) || animations[0];
    const walkClip = findClip(/^walk$/i) || findClip(/walk/i);
    const runClip = findClip(/^run$/i) || findClip(/run/i);

    if (idleClip) this.clips.idle = this.mixer.clipAction(idleClip);
    if (walkClip) this.clips.walk = this.mixer.clipAction(walkClip);
    if (runClip) this.clips.run = this.mixer.clipAction(runClip);

    // Initialize in Idle immediately (no T-pose on frame 0!)
    if (this.clips.idle) {
      this.clips.idle.reset().play();
      this.currentKey = 'idle';
      this.mixer.update(0.016);
    }
  }

  public dispose(): void {
    this.mixer.stopAllAction();
  }

  private resolveTargetKey(state: LocomotionState): 'idle' | 'walk' | 'run' {
    if (state === 'run' || state === 'jump' || state === 'fall') {
      return this.clips.run ? 'run' : this.clips.walk ? 'walk' : 'idle';
    }
    if (state === 'walk') {
      return this.clips.walk ? 'walk' : this.clips.run ? 'run' : 'idle';
    }
    return 'idle';
  }

  public update(dt: number, isVisible: boolean, syncPhaseWrite: boolean, isSciFi = true): void {
    const s = physicsState;
    if (!isVisible) {
      this.wasVisible = false;
      this.leftLocked = false;
      this.rightLocked = false;
      return;
    }

    // Freeze skeletal animation & IK completely during Hit-Stop (3 frames) & Time-Stop Orbit!
    if (dt <= 0) {
      return;
    }

    const clampedDt = Math.min(0.05, dt);
    const hSpd = Math.hypot(s.vel.x, s.vel.z);
    const state = s.locomotionState;
    const targetKey = this.resolveTargetKey(state);
    const targetAction = this.clips[targetKey] ?? this.clips.idle;

    // On first frame after a Tab Phase-Shift swap, sync stride phase immediately (zero T-pose flash!)
    if (!this.wasVisible && targetAction) {
      this.wasVisible = true;
      Object.values(this.clips).forEach((a) => {
        if (a && a !== targetAction) a.stop();
      });
      targetAction.reset().play();
      const dur = targetAction.getClip().duration;
      if (dur > 0.05 && (targetKey === 'walk' || targetKey === 'run')) {
        targetAction.time = (s.locomotionCyclePhase % 1) * dur;
      }
      this.currentKey = targetKey;
      // Carry realistic initial air/lean weight seamlessly across swap
      this.jumpW = state === 'jump' ? 0.9 : 0;
      this.fallW = state === 'fall' ? 0.9 : 0;
    } else if (targetAction && this.currentKey !== targetKey) {
      const prev = this.clips[this.currentKey];
      const dur = targetAction.getClip().duration;
      targetAction.reset();
      if (dur > 0.05 && (this.currentKey === 'walk' || this.currentKey === 'run') && (targetKey === 'walk' || targetKey === 'run')) {
        targetAction.time = (s.locomotionCyclePhase % 1) * dur;
      }
      if (prev) prev.fadeOut(this.cfg.blendSec);
      targetAction.fadeIn(this.cfg.blendSec).play();
      this.currentKey = targetKey;
    }

    // Anti-foot-sliding dynamic playback speed scaled directly to actual horizontal speed
    if (targetAction) {
      if (state === 'jump' || state === 'fall') {
        targetAction.timeScale = 0.14;
      } else if (targetKey === 'run') {
        targetAction.timeScale = THREE.MathUtils.clamp(hSpd / this.cfg.runRefSpeed, 0.72, 1.65);
      } else if (targetKey === 'walk') {
        targetAction.timeScale = THREE.MathUtils.clamp(hSpd / this.cfg.walkRefSpeed, 0.55, 1.75);
      } else {
        targetAction.timeScale = 1.0;
      }
    }

    // Advance core AnimationMixer skeletal tracks
    this.mixer.update(clampedDt);

    // Export normalized stride phase for seamless Rayan ↔ Maya swaps
    if (syncPhaseWrite && targetAction && (targetKey === 'walk' || targetKey === 'run')) {
      const dur = targetAction.getClip().duration;
      if (dur > 0.05) {
        s.locomotionCyclePhase = ((targetAction.time % dur) + dur) % dur / dur;
      }
    }

    // Smooth additive kinematic pose weights
    const k = 1 - Math.exp(-12 * clampedDt);
    this.jumpW += ((state === 'jump' ? 1 : 0) - this.jumpW) * k;
    this.fallW += ((state === 'fall' ? 1 : 0) - this.fallW) * k;
    this.leanW += ((state === 'run' ? THREE.MathUtils.clamp((hSpd - 4) / 6.5, 0, 1) : 0) - this.leanW) * k;
    const targetBank = THREE.MathUtils.clamp(-s.turnRate * 0.16, -0.18, 0.18);
    this.bankAngle += (targetBank - this.bankAngle) * (1 - Math.exp(-10 * clampedDt));

    // Parabolic landing impact crouch (absorbs vertical drop cleanly & rebounds)
    const landProg = s.landTimer > 0 ? 1 - s.landTimer / 0.22 : 0;
    const landImpact = s.landTimer > 0 ? Math.sin(landProg * Math.PI) * THREE.MathUtils.clamp(s.lastAirVelY / 14, 0.35, 1.0) : 0;

    // 1. Athletic forward torso lean during Sprint + turn banking
    applyAdditiveRot(this.bones.spine, this.leanW * 0.12 + landImpact * 0.14, 0, this.bankAngle * 0.7);
    applyAdditiveRot(this.bones.spine1, this.leanW * 0.08 + landImpact * 0.08, 0, this.bankAngle * 0.5);

    // 2. Subtle Hips dip on Landing absorption (clamped so shoes never clip through floor)
    if (this.bones.hips && landImpact > 0.01) {
      this.bones.hips.position.y -= landImpact * 0.08 * this.cfg.hipsDipScale;
    }

    // 3. Jump Pose (lead knee lifted, trailing leg extended, balanced arms)
    if (this.jumpW > 0.01) {
      const w = this.jumpW;
      applyAdditiveRot(this.bones.leftUpLeg, -0.58 * w, 0, 0);
      applyAdditiveRot(this.bones.leftLeg, 0.85 * w, 0, 0);
      applyAdditiveRot(this.bones.rightUpLeg, 0.24 * w, 0, 0);
      applyAdditiveRot(this.bones.rightLeg, 0.28 * w, 0, 0);
      applyAdditiveRot(this.bones.leftArm, -0.25 * w, 0, -0.2 * w);
      applyAdditiveRot(this.bones.rightArm, -0.22 * w, 0, 0.2 * w);
      applyAdditiveRot(this.bones.spine1, -0.1 * w, 0, 0);
    }

    // 4. Fall Pose (anticipated knee bend, arms lifted softly for air balance)
    if (this.fallW > 0.01) {
      const w = this.fallW;
      applyAdditiveRot(this.bones.leftUpLeg, -0.26 * w, 0, 0);
      applyAdditiveRot(this.bones.leftLeg, 0.48 * w, 0, 0);
      applyAdditiveRot(this.bones.rightUpLeg, -0.18 * w, 0, 0);
      applyAdditiveRot(this.bones.rightLeg, 0.38 * w, 0, 0);
      applyAdditiveRot(this.bones.leftArm, -0.15 * w, 0, -0.35 * w);
      applyAdditiveRot(this.bones.rightArm, -0.15 * w, 0, 0.35 * w);
    }

    // 5. Dual-knee impact bend on Landing
    if (landImpact > 0.01) {
      applyAdditiveRot(this.bones.leftUpLeg, -0.34 * landImpact, 0, 0);
      applyAdditiveRot(this.bones.leftLeg, 0.56 * landImpact, 0, 0);
      applyAdditiveRot(this.bones.rightUpLeg, -0.34 * landImpact, 0, 0);
      applyAdditiveRot(this.bones.rightLeg, 0.56 * landImpact, 0, 0);
      applyAdditiveRot(this.bones.leftFoot, -0.18 * landImpact, 0, 0);
      applyAdditiveRot(this.bones.rightFoot, -0.18 * landImpact, 0, 0);
    }

    // 6. Pillar 2: Two-Bone Analytical Foot IK + Stance Foot-Locking (zero ice-skating!)
    const reality = isSciFi ? 'SCIFI' : 'FANTASY';
    let targetHipDip = 0;
    if (s.grounded && this.bones.leftFoot && this.bones.rightFoot && s.aerialFlipTimer <= 0 && s.rollTimer <= 0) {
      this.bones.leftFoot.getWorldPosition(_footWorldL);
      this.bones.rightFoot.getWorldPosition(_footWorldR);

      const gL = sampleGroundSurface(_footWorldL.x, _footWorldL.z, s.pos.y + 0.5, reality, 1.4);
      const gR = sampleGroundSurface(_footWorldR.x, _footWorldR.z, s.pos.y + 0.5, reality, 1.4);

      const dL = gL.found ? _footWorldL.y - gL.y : 0;
      const dR = gR.found ? _footWorldR.y - gR.y : 0;

      // Track stance-phase planted foot world XZ anchor
      const liftThresh = 0.14;
      if (dL < liftThresh && hSpd > 0.25) {
        if (!this.leftLocked) {
          this.leftLocked = true;
          this.leftAnchorX = _footWorldL.x;
          this.leftAnchorZ = _footWorldL.z;
        }
        const slipX = this.leftAnchorX - _footWorldL.x;
        const slipZ = this.leftAnchorZ - _footWorldL.z;
        const slipMag = Math.min(0.18, Math.hypot(slipX, slipZ));
        if (slipMag > 0.01) {
          applyAdditiveRot(this.bones.leftUpLeg, -slipMag * 0.65, 0, 0);
          applyAdditiveRot(this.bones.leftLeg, slipMag * 0.95, 0, 0);
          applyAdditiveRot(this.bones.leftFoot, -slipMag * 0.30, 0, 0);
        }
      } else {
        this.leftLocked = false;
      }

      if (dR < liftThresh && hSpd > 0.25) {
        if (!this.rightLocked) {
          this.rightLocked = true;
          this.rightAnchorX = _footWorldR.x;
          this.rightAnchorZ = _footWorldR.z;
        }
        const slipX = this.rightAnchorX - _footWorldR.x;
        const slipZ = this.rightAnchorZ - _footWorldR.z;
        const slipMag = Math.min(0.18, Math.hypot(slipX, slipZ));
        if (slipMag > 0.01) {
          applyAdditiveRot(this.bones.rightUpLeg, -slipMag * 0.65, 0, 0);
          applyAdditiveRot(this.bones.rightLeg, slipMag * 0.95, 0, 0);
          applyAdditiveRot(this.bones.rightFoot, -slipMag * 0.30, 0, 0);
        }
      } else {
        this.rightLocked = false;
      }

      // Smooth pelvis Y-offset for uneven terrain / step edges so neither knee hyperextends
      if (gL.found && gR.found) {
        const minGround = Math.min(gL.y, gR.y);
        targetHipDip = THREE.MathUtils.clamp(s.pos.y - minGround, 0, 0.14);
      }
      // Match ankle pitch subtly to ground plane normal
      const slopeL = Math.atan2(gL.nz, Math.max(0.01, gL.ny));
      const slopeR = Math.atan2(gR.nz, Math.max(0.01, gR.ny));
      applyAdditiveRot(this.bones.leftFoot, THREE.MathUtils.clamp(slopeL, -0.32, 0.32), 0, 0);
      applyAdditiveRot(this.bones.rightFoot, THREE.MathUtils.clamp(slopeR, -0.32, 0.32), 0, 0);
    } else {
      this.leftLocked = false;
      this.rightLocked = false;
    }

    this.hipIkOffset += (targetHipDip - this.hipIkOffset) * (1 - Math.exp(-14 * clampedDt));
    if (this.bones.hips && this.hipIkOffset > 0.002) {
      this.bones.hips.position.y -= this.hipIkOffset;
    }

    // 7. Pillar 1 & 3: Layered Upper-Body 3-Hit Slash Combo + Aerial Flip + Combat Roll + Skid!
    const acro = applyAcrobaticPose(this.bones, {
      slashTimer: s.slashTimer,
      slashCombo: s.slashCombo,
      parryTimer: s.parryTimer,
      aerialFlipTimer: s.aerialFlipTimer,
      rollTimer: s.rollTimer,
      skidTimer: s.skidTimer,
      isSciFi,
    });
    this.rootPitch = acro.rootPitch;
    this.rootYawSpin = acro.rootYawSpin;
    this.rootOffsetY = acro.rootOffsetY;
  }
}
