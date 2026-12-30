import type { HumanoidBones } from './HumanoidLocomotion';
import * as THREE from 'three';

const _e = new THREE.Euler(0, 0, 0, 'XYZ');
const _q = new THREE.Quaternion();

function addRot(bone: THREE.Object3D | null, rx: number, ry: number, rz: number): void {
  if (!bone) return;
  if (Math.abs(rx) < 0.0005 && Math.abs(ry) < 0.0005 && Math.abs(rz) < 0.0005) return;
  _e.set(rx, ry, rz, 'XYZ');
  _q.setFromEuler(_e);
  bone.quaternion.multiply(_q);
}

export interface AcrobaticInputState {
  slashTimer: number;
  slashCombo: number;
  parryTimer: number;
  aerialFlipTimer: number;
  rollTimer: number;
  skidTimer: number;
  isSciFi: boolean;
}

/**
 * Procedural Mocap-Grade Layered Acrobatic Motion Controller:
 *   - Upper-body-only 3-hit melee slash combo (cross-slash, reverse uppercut, 360° spin finisher)
 *     so Rayan & Maya slash/cast seamlessly while sprinting!
 *   - Body-first rotation stagger (Hips -> Spine -> Spine1 -> Shoulders) for Pillar 3 follow-through.
 *   - Full-body tucked aerial somersault (double-jump), parkour combat roll (heavy landing),
 *     and sprint-to-stop skid brace.
 */
export function applyAcrobaticPose(
  bones: HumanoidBones,
  st: AcrobaticInputState
): { rootPitch: number; rootYawSpin: number; rootOffsetY: number } {
  let rootPitch = 0;
  let rootYawSpin = 0;
  let rootOffsetY = 0;

  // 1. Upper-Body 3-Hit Slash / Cast Arc (body turns first: hips -> spine -> shoulders -> arm!)
  if (st.slashTimer > 0) {
    const p = Math.max(0, Math.min(1, (0.24 - st.slashTimer) / 0.24));
    const snap = Math.sin(p * Math.PI);
    const sweep = p * 2 - 1; // -1 -> +1
    // Lead with pelvis/spine slightly ahead of shoulder/arm
    const hipLead = Math.sin(Math.min(1, p * 1.25) * Math.PI);
    const shoulderLag = Math.sin(Math.max(0, (p - 0.14) / 0.86) * Math.PI);

    if (st.isSciFi) {
      if (st.slashCombo === 0) {
        // Hit 1: Diagonal right-to-left power cut
        addRot(bones.spine, 0.12 * snap, -0.34 * sweep * hipLead, 0.08 * snap);
        addRot(bones.spine1, 0.10 * snap, -0.42 * sweep * shoulderLag, 0);
        addRot(bones.rightArm, -0.58 * shoulderLag, -0.65 * sweep, 0.35 * snap);
        addRot(bones.rightForeArm, -0.32 * shoulderLag, 0, 0.25 * snap);
      } else if (st.slashCombo === 1) {
        // Hit 2: Reverse rising uppercut slash
        addRot(bones.spine, -0.14 * snap, 0.40 * sweep * hipLead, -0.06 * snap);
        addRot(bones.spine1, -0.12 * snap, 0.48 * sweep * shoulderLag, 0);
        addRot(bones.rightArm, -0.82 * shoulderLag, 0.58 * sweep, -0.42 * snap);
        addRot(bones.rightForeArm, -0.48 * shoulderLag, 0, -0.22 * snap);
      } else {
        // Hit 3: 360° high-momentum spin finisher!
        const ease = p * p * (3 - 2 * p);
        rootYawSpin = ease * Math.PI * 2;
        addRot(bones.spine, 0.22 * snap, -0.38 * snap, 0.12 * snap);
        addRot(bones.rightArm, -0.42 * shoulderLag, 0.82 * shoulderLag, 0.72 * shoulderLag);
        addRot(bones.leftArm, -0.25 * shoulderLag, -0.45 * shoulderLag, -0.48 * shoulderLag);
      }
    } else {
      // Maya graceful Spirit Staff sweep & cast thrust
      addRot(bones.spine, 0.08 * snap, -0.26 * sweep * hipLead, 0);
      addRot(bones.spine1, 0.10 * snap, -0.30 * sweep * shoulderLag, 0);
      addRot(bones.rightArm, -0.68 * shoulderLag, -0.32 * sweep, 0.22 * snap);
      addRot(bones.leftArm, -0.22 * snap, 0.18 * snap, -0.28 * snap);
    }
  }

  // 2. Plasma Parry Deflection Guard Stance
  if (st.parryTimer > 0) {
    const w = Math.min(1, st.parryTimer / 0.12);
    addRot(bones.spine, 0.12 * w, 0.34 * w, 0);
    addRot(bones.rightArm, -0.82 * w, 0.44 * w, 0.35 * w);
    addRot(bones.rightForeArm, -0.62 * w, 0.22 * w, 0);
    addRot(bones.leftArm, -0.42 * w, -0.24 * w, -0.22 * w);
  }

  // 3. Double-Jump 360° Acrobatic Tuck Somersault
  if (st.aerialFlipTimer > 0) {
    const dur = 0.56;
    const p = Math.max(0, Math.min(1, 1 - st.aerialFlipTimer / dur));
    const ease = p * p * (3 - 2 * p);
    const tuck = Math.sin(p * Math.PI);
    rootPitch = ease * Math.PI * 2;
    rootOffsetY = tuck * 0.18;
    addRot(bones.leftUpLeg, -0.95 * tuck, 0, 0);
    addRot(bones.leftLeg, 1.38 * tuck, 0, 0);
    addRot(bones.rightUpLeg, -0.85 * tuck, 0, 0);
    addRot(bones.rightLeg, 1.32 * tuck, 0, 0);
    addRot(bones.spine, 0.34 * tuck, 0, 0);
    addRot(bones.spine1, 0.28 * tuck, 0, 0);
    addRot(bones.leftArm, -0.5 * tuck, 0, -0.35 * tuck);
    addRot(bones.rightArm, -0.5 * tuck, 0, 0.35 * tuck);
  }

  // 4. Parkour Shoulder Landing Roll (heavy forward landings)
  if (st.rollTimer > 0) {
    const dur = 0.44;
    const p = Math.max(0, Math.min(1, 1 - st.rollTimer / dur));
    const ease = p * p * (3 - 2 * p);
    const curl = Math.sin(p * Math.PI);
    rootPitch = ease * Math.PI * 2;
    rootOffsetY = -curl * 0.42;
    addRot(bones.leftUpLeg, -0.82 * curl, 0, 0);
    addRot(bones.leftLeg, 1.15 * curl, 0, 0);
    addRot(bones.rightUpLeg, -0.82 * curl, 0, 0);
    addRot(bones.rightLeg, 1.15 * curl, 0, 0);
    addRot(bones.spine, 0.42 * curl, 0.18 * curl, 0);
    addRot(bones.leftArm, -0.6 * curl, 0.25 * curl, -0.25 * curl);
    addRot(bones.rightArm, -0.6 * curl, -0.25 * curl, 0.25 * curl);
  }

  // 5. Sprint-to-Stop Skid Brace
  if (st.skidTimer > 0) {
    const w = Math.min(1, st.skidTimer / 0.26);
    addRot(bones.spine, -0.22 * w, -0.25 * w, 0.08 * w);
    addRot(bones.leftUpLeg, -0.42 * w, 0, 0);
    addRot(bones.leftLeg, 0.52 * w, 0, 0);
    addRot(bones.rightUpLeg, 0.24 * w, 0, 0);
    addRot(bones.rightLeg, 0.36 * w, 0, 0);
    addRot(bones.leftArm, 0.18 * w, 0, -0.42 * w);
    addRot(bones.rightArm, -0.28 * w, 0, 0.38 * w);
  }

  return { rootPitch, rootYawSpin, rootOffsetY };
}
