import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { audioEngine } from '../core/AudioEngine';
import { InputController } from '../core/InputController';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { getBossHud, isPlatformSolid, PlatformBox, physicsState, stepPlayerPhysics } from '../core/PhysicsState';
import { timeScaleManager } from '../core/TimeScaleManager';
import { usePBRMaterialSet } from './PBRTextureLoader';
import { getPBRTextures } from './ProceduralTextures';

const SHOCKWAVE_VERT = `
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCKWAVE_FRAG = `
  uniform float uProgress;
  uniform float uMode; // 0 = SCIFI, 1 = FANTASY, 2 = SYNC
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormal;

  void main() {
    float alpha = (1.0 - uProgress) * 0.72;
    float fresnel = pow(max(0.0001, 1.0 - abs(vNormal.z)), 2.2);
    float scan = sin(vUv.y * 85.0 + uTime * 28.0) * 0.5 + 0.5;
    vec3 scifiCol = mix(vec3(0.05, 0.65, 0.92), vec3(0.55, 0.97, 1.0), scan * 0.8 + fresnel);
    float ripple = sin(vUv.y * 24.0 - uTime * 10.0) * sin(vUv.x * 18.0 + uTime * 7.0);
    vec3 fantasyCol = mix(vec3(0.12, 0.82, 0.56), vec3(0.98, 0.74, 0.25), smoothstep(-0.3, 0.6, ripple + fresnel * 0.4));
    vec3 syncCol = mix(vec3(0.12, 0.86, 0.96), vec3(1.0, 0.82, 0.3), sin(uTime * 12.0 + vUv.x * 16.0) * 0.5 + 0.5);
    vec3 col = uMode > 1.5 ? syncCol : mix(scifiCol, fantasyCol, uMode);
    gl_FragColor = vec4(col, alpha * (0.35 + fresnel * 0.85));
  }
`;

// Pre-allocated scratch vectors for ZERO per-frame allocations (rock-solid 60 FPS)
const _vStart = new THREE.Vector3();
const _vEnd = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _pivot = new THREE.Vector3();
const _desiredCam = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _introCam = new THREE.Vector3();
const _introLook = new THREE.Vector3();
const _fwdAxis = new THREE.Vector3();

/**
 * Analytical Ray-vs-AABB slab intersection (zero allocations)
 * Returns hit fraction t in [0, 1] along segment origin -> origin + dir, or 1.0 if clear.
 */
function intersectSegmentAABB(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  minX: number, minY: number, minZ: number,
  maxX: number, maxY: number, maxZ: number
): number {
  let tmin = 0.0;
  let tmax = 1.0;

  // X slab
  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return 1.0;
  } else {
    const inv = 1.0 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return 1.0;
  }

  // Y slab
  if (Math.abs(dy) < 1e-6) {
    if (oy < minY || oy > maxY) return 1.0;
  } else {
    const inv = 1.0 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return 1.0;
  }

  // Z slab
  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return 1.0;
  } else {
    const inv = 1.0 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return 1.0;
  }

  return tmin > 0.01 ? tmin : 1.0;
}

export const DualLayerSync: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const { camera } = useThree();
  const reality = usePhaseShiftStore((s) => s.reality);

  const shockRef = useRef<THREE.Mesh>(null);
  const bloomRef = useRef<THREE.Mesh>(null);
  const shadowDiscRef = useRef<THREE.Mesh>(null);
  const landRippleRef = useRef<THREE.Mesh>(null);
  const grappleLineRef = useRef<THREE.Mesh>(null);
  const portalRef = useRef<THREE.Group>(null);
  const trainScrollRef = useRef<THREE.Group>(null);
  const telemetryAcc = useRef(0);
  const wasGrounded = useRef(true);
  const prevStepPhase = useRef(0);
  const landRippleTimer = useRef(0);
  const smoothLookInit = useRef(false);

  const origamiTex = useMemo(() => getPBRTextures('origamiPaper'), []);
  const moltenTex = useMemo(() => getPBRTextures('moltenRock'), []);

  const shockUniforms = useMemo(
    () => ({
      uProgress: { value: 1 },
      uMode: { value: 0 },
      uTime: { value: 0 },
    }),
    []
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const store = usePhaseShiftStore.getState();
    const s = physicsState;

    const isPausedOrBlocked = store.codexOpen || store.settingsOpen || store.helpOpen || store.paused || store.chapterCleared || store.failed;
    const input = isPausedOrBlocked ? null : InputController.sample();

    // Centralized Time-Scale, 3-Frame Hit-Stop, Dynamic Speed Ramp & Time-Stop Bullet-Time Orbit!
    const tt = timeScaleManager.tick(
      isPausedOrBlocked ? 0 : dt,
      s.overclockTimer > 0,
      s.tutorialSlowMoTimer > 0
    );
    s.simDt = tt.simDt;
    s.vfxDt = tt.vfxDt;
    s.worldTimeScale = tt.timeScale;
    s.slowMoAmount = tt.slowMoAmount;
    audioEngine.setTimeScale(tt.isTimeStop ? 0 : tt.timeScale);

    // Step player & world physics ONLY when simDt > 0 (freezes solid in Hit-Stop & Time-Stop Orbit!)
    if (input && tt.simDt > 0) {
      stepPlayerPhysics(tt.simDt, input, store.reality, {
        onToast: (msg) => store.showToast(msg),
        onCollectPage: (id, title) => store.collectPage(id, title),
        onDialogueZone: (id, lines) => store.queueDialogue(id, lines),
        onGoalReached: () => store.completeChapter(),
        onPlayerDied: () => store.setFailed(true),
        onSyncEnded: () => store.endSyncMode(),
        isDialogueActive: Boolean(store.activeDialogue),
        chapter: store.chapter,
        skipTutorial: store.settings.skipTutorial,
        onTutorialStep: (stepId) => store.completeTutorialStep(stepId),
        onTutorialSlowMo: (active) => store.setTutorialSlowMo(active),
      });
    }

    // Update Time-Stop Orbit controls using rawDt so camera glides at crisp 60 FPS while world is frozen!
    if (tt.isTimeStop && input) {
      if (input.orbitDeltaX !== 0 || input.orbitDeltaY !== 0) {
        timeScaleManager.orbitYaw -= input.orbitDeltaX * 0.0045;
        timeScaleManager.orbitPitch = Math.max(-0.22, Math.min(1.12, timeScaleManager.orbitPitch + input.orbitDeltaY * 0.0045));
      }
      if (input.moveRight !== 0) timeScaleManager.orbitYaw += input.moveRight * dt * 2.1;
      if (input.moveForward !== 0) timeScaleManager.orbitZoom = Math.max(1.6, Math.min(9.5, timeScaleManager.orbitZoom - input.moveForward * dt * 4.5));
      if (input.wheelDelta !== 0) timeScaleManager.orbitZoom = Math.max(1.6, Math.min(9.5, timeScaleManager.orbitZoom + input.wheelDelta * 0.004));
    }

    // Tactile Footstep & Landing Foley + Landing Ripple
    const hSpd = Math.hypot(s.vel.x, s.vel.z);
    if (s.grounded && hSpd > 0.9) {
      const stepPhase = Math.floor(s.walkCycle / Math.PI);
      if (stepPhase !== prevStepPhase.current) {
        prevStepPhase.current = stepPhase;
        audioEngine.sfxFootstep(store.reality, hSpd > 7.2);
      }
    }
    if (!wasGrounded.current && s.grounded) {
      const impact = Math.abs(s.lastAirVelY || s.vel.y);
      audioEngine.sfxLand(store.reality, impact / 14);
      if (impact > 7.5) {
        s.landImpactKick = Math.min(1.0, (impact - 6.0) / 10.0);
        s.cameraShake = Math.max(s.cameraShake, Math.min(0.42, impact * 0.028));
      }
      landRippleTimer.current = 0.42;
      if (landRippleRef.current) {
        landRippleRef.current.position.set(s.pos.x, s.pos.y + 0.04, s.pos.z);
      }
    }
    wasGrounded.current = s.grounded;

    if (landRippleRef.current) {
      if (landRippleTimer.current > 0) {
        landRippleTimer.current = Math.max(0, landRippleTimer.current - dt);
        const prog = 1 - landRippleTimer.current / 0.42;
        const r = 0.35 + prog * 1.9;
        landRippleRef.current.visible = true;
        landRippleRef.current.scale.set(r, r, r);
        (landRippleRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.6;
      } else {
        landRippleRef.current.visible = false;
      }
    }

    // Dynamic Ground Contact Shadow beneath character
    if (shadowDiscRef.current) {
      let floorY = -99;
      for (const p of s.platforms) {
        if (p.disabled || p.kind === 'goal' || p.kind === 'updraft' || p.kind === 'laserGate') continue;
        if (store.reality !== 'SYNC' && p.layer !== 'shared' && ((p.layer === 'scifi-only' && store.reality !== 'SCIFI') || (p.layer === 'fantasy-only' && store.reality !== 'FANTASY'))) continue;
        if (Math.abs(s.pos.x - p.pos[0]) < p.size[0] * 0.52 && Math.abs(s.pos.z - p.pos[2]) < p.size[2] * 0.52) {
          const top = p.pos[1] + p.size[1] * 0.5;
          if (top <= s.pos.y + 0.25 && top > floorY) floorY = top;
        }
      }
      if (floorY > -50 && store.cameraMode !== 'firstperson') {
        const h = Math.max(0, s.pos.y - floorY);
        const sc = Math.max(0.42, 1.0 - h * 0.08);
        shadowDiscRef.current.visible = true;
        shadowDiscRef.current.position.set(s.pos.x, floorY + 0.06, s.pos.z);
        shadowDiscRef.current.scale.set(sc, sc, sc);
        // Subtle grounding AO so the real elongated PCSS directional shadow stands out clearly!
        (shadowDiscRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.28 - h * 0.04);
      } else {
        shadowDiscRef.current.visible = false;
      }
    }

    // === CINEMATIC 360° OVER-THE-SHOULDER CAMERA (BREATHING, BOB, DYNAMIC FOV, LENS KICK & INTRO PAN) ===
    const tNow = s.time;
    const shakeScale = store.settings.screenShake ? s.cameraShake : 0;
    const shakeRotPitch = shakeScale > 0 ? Math.sin(tNow * 53.0) * shakeScale * 0.014 : 0;
    const shakeRotRoll = shakeScale > 0 ? Math.cos(tNow * 47.0) * shakeScale * 0.022 : 0;
    const shakeX = shakeScale > 0 ? Math.sin(tNow * 41.0) * shakeScale * 0.09 : 0;
    const shakeY = shakeScale > 0 ? Math.cos(tNow * 59.0) * shakeScale * 0.07 : 0;

    // 0.15s crisp Phase-Shift lens kick
    const kickFrac = s.shiftKickTimer > 0 ? s.shiftKickTimer / 0.15 : 0;
    const shiftRoll = kickFrac * 0.022 * (store.reality === 'FANTASY' ? -1 : 1);
    const shiftZPunch = Math.sin(kickFrac * Math.PI) * 0.34;

    // Dynamic FOV: 50° idle/walk -> 58° sprint/run -> 66° mid-air Phase-Shift / dash burst
    const perspCam = camera as THREE.PerspectiveCamera;
    let targetFov: number;
    if (tt.isTimeStop) {
      targetFov = 48;
    } else if (store.cameraMode === 'firstperson') {
      targetFov = s.fovBoostTimer > 0 ? 80 : Math.min(78, 68 + hSpd * 0.9);
    } else if (s.fovBoostTimer > 0) {
      targetFov = 66;
    } else if (hSpd > 6.5 || s.locomotionState === 'run') {
      targetFov = 58;
    } else {
      targetFov = 50 + Math.max(0, hSpd - 1.5) * 0.55;
    }
    const fovRate = s.fovBoostTimer > 0 ? 9.5 : 6.8;
    perspCam.fov += (targetFov - perspCam.fov) * (1 - Math.exp(-fovRate * dt));
    perspCam.updateProjectionMatrix();

    // Subtle organic handheld breathing (±0.008m idle sway + ±0.0025 rad roll)
    const breathX = (Math.sin(tNow * 0.93) * 0.6 + Math.sin(tNow * 1.71) * 0.4) * 0.008;
    const breathY = (Math.cos(tNow * 0.77) * 0.65 + Math.sin(tNow * 1.39) * 0.35) * 0.008;
    const breathRoll = Math.sin(tNow * 0.61) * 0.0025;

    const sinY = Math.sin(s.cameraYaw);
    const cosY = Math.cos(s.cameraYaw);
    const sinP = Math.sin(s.cameraPitch);
    const cosP = Math.cos(s.cameraPitch);

    // Camera-forward & camera-right ground basis
    const fwdX = sinY;
    const fwdZ = cosY;
    const rightX = -cosY;
    const rightZ = sinY;

    // Sync React intro flag only on transition to finished (zero per-frame React churn!)
    if (s.cinematicIntroTimer <= 0 && store.cinematicIntroActive) {
      store.setCinematicIntroActive(false);
    }

    if (tt.isTimeStop) {
      // Pillar 10: Time-Stop 360° Bullet-Time Orbit Camera — walk/orbit freely around the frozen sculpture!
      const oy = timeScaleManager.orbitYaw;
      const op = timeScaleManager.orbitPitch;
      const dist = timeScaleManager.orbitZoom;
      _pivot.set(s.pos.x, s.pos.y + 1.15, s.pos.z);
      _camTarget.set(
        _pivot.x - Math.sin(oy) * Math.cos(op) * dist,
        Math.max(-4.5, _pivot.y + Math.sin(op) * dist),
        _pivot.z - Math.cos(oy) * Math.cos(op) * dist
      );
      camera.position.lerp(_camTarget, 1 - Math.exp(-16 * dt));
      camera.lookAt(_pivot);
    } else if (store.cameraMode === 'firstperson') {
      const eyeH = store.reality === 'FANTASY' ? 1.48 : 1.62;
      const bobY = s.grounded && hSpd > 0.6 ? Math.sin(s.walkCycle * 2) * 0.075 : breathY * 1.5;
      const landDip = s.landImpactKick * 0.14;
      _camTarget.set(
        s.pos.x + fwdX * 0.22 + shakeX * 0.35,
        s.pos.y + eyeH + bobY - landDip + shakeY * 0.35,
        s.pos.z + fwdZ * 0.22
      );
      camera.position.lerp(_camTarget, 1 - Math.exp(-18 * dt));
      _camLook.set(
        s.pos.x + fwdX * cosP * 12,
        s.pos.y + eyeH - sinP * 12 - landDip * 0.6 + shakeRotPitch * 10,
        s.pos.z + fwdZ * cosP * 12
      );
      camera.lookAt(_camLook);
      _fwdAxis.subVectors(_camLook, camera.position).normalize();
      camera.rotateOnAxis(_fwdAxis, breathRoll + shakeRotRoll + shiftRoll);
    } else {
      // Over-the-shoulder rule-of-thirds framing (+0.45m right shoulder, +1.55m eye-level)
      const shoulderOffset = 0.45;
      const isMovingGround = s.grounded && hSpd > 0.65;
      const bobAmp = hSpd > 6.5 ? 1.2 : 0.8;
      const stepBobY = isMovingGround ? Math.sin(s.walkCycle * 2) * 0.032 * bobAmp : 0;
      const stepBobX = isMovingGround ? Math.cos(s.walkCycle) * 0.014 * bobAmp : 0;
      const landDip = s.landImpactKick * 0.16;

      _pivot.set(
        s.pos.x + rightX * (shoulderOffset + stepBobX + breathX),
        s.pos.y + 1.55 + stepBobY + breathY - landDip,
        s.pos.z + rightZ * (shoulderOffset + stepBobX + breathX)
      );

      // Desired spherical orbit arm behind character along (-forward) + vertical pitch
      const desiredArm = (s.boss ? 7.4 : 5.6) + shiftZPunch;
      const offX = -fwdX * cosP * desiredArm;
      const offY = sinP * desiredArm + 0.25;
      const offZ = -fwdZ * cosP * desiredArm;

      _desiredCam.set(_pivot.x + offX, _pivot.y + offY, _pivot.z + offZ);

      // Raycast pivot -> desiredCam against active solid AABB walls & floors (cushion 0.28m)
      let hitT = 1.0;
      const pad = 0.28;
      for (let i = 0; i < s.platforms.length; i++) {
        const p = s.platforms[i];
        if (!isPlatformSolid(p, store.reality)) continue;
        const hx = p.size[0] * 0.5 + pad;
        const hy = p.size[1] * 0.5 + pad;
        const hz = p.size[2] * 0.5 + pad;
        const t = intersectSegmentAABB(
          _pivot.x, _pivot.y, _pivot.z,
          offX, offY, offZ,
          p.pos[0] - hx, p.pos[1] - hy, p.pos[2] - hz,
          p.pos[0] + hx, p.pos[1] + hy, p.pos[2] + hz
        );
        if (t < hitT) hitT = t;
      }

      const clampedDist = hitT < 1.0 ? Math.max(1.45, hitT * desiredArm - 0.22) : desiredArm;
      const armRate = clampedDist < s.cameraArmDist ? 20 : 8;
      s.cameraArmDist += (clampedDist - s.cameraArmDist) * (1 - Math.exp(-armRate * dt));

      const armRatio = s.cameraArmDist / desiredArm;
      const finalY = Math.max(-5.2, _pivot.y + offY * armRatio);
      _camTarget.set(
        _pivot.x + offX * armRatio + shakeX,
        finalY + shakeY,
        _pivot.z + offZ * armRatio
      );

      const lookTargetY = _pivot.y - sinP * 1.4 + shakeRotPitch * 4.5;
      _camLook.set(
        _pivot.x + fwdX * 4.5,
        Math.max(-2.0, lookTargetY),
        _pivot.z + fwdZ * 4.5
      );

      // Sweeping Cinematic Chapter Intro & Ch 8 Boss Reveal blend seamlessly into player shoulder cam!
      if (s.cinematicIntroTimer > 0) {
        const rawP = 1 - s.cinematicIntroTimer / Math.max(0.01, s.cinematicIntroDuration);
        const ease = rawP * rawP * (3 - 2 * rawP);
        if (s.boss && s.cinematicIntroKind === 'boss') {
          const arcAngle = -0.55 + ease * 0.55;
          _introCam.set(
            s.pos.x - 5.2 + Math.sin(arcAngle) * 2.8,
            s.pos.y + 1.85 + ease * 0.8,
            s.pos.z + 6.4 - ease * 1.8
          );
          _introLook.set(
            s.boss.pos[0] * (1 - ease * 0.35) + _camLook.x * (ease * 0.35),
            s.boss.pos[1] + 0.5,
            s.boss.pos[2]
          );
        } else {
          // Standard establishing arc framing player, dusk sky, lanterns, and bridge ahead
          const yawArc = s.cameraYaw - 0.68 * (1 - ease);
          _introCam.set(
            s.pos.x - Math.sin(yawArc) * (7.2 - 1.6 * ease),
            s.pos.y + 2.85 - 0.4 * ease,
            s.pos.z - Math.cos(yawArc) * (7.2 - 1.6 * ease) + 1.4 * (1 - ease)
          );
          _introLook.set(
            s.pos.x + fwdX * (3.2 + 1.3 * ease),
            s.pos.y + 1.55,
            s.pos.z + fwdZ * (3.2 + 1.3 * ease)
          );
        }
        _camTarget.copy(_introCam).lerp(_camTarget, ease);
        _camLook.copy(_introLook).lerp(_camLook, ease);
      }

      if (!smoothLookInit.current) {
        camera.position.copy(_camTarget);
        smoothLookInit.current = true;
      } else {
        const blendRate = timeScaleManager.resumeBlendTimer > 0 ? 7.5 : 13;
        camera.position.lerp(_camTarget, 1 - Math.exp(-blendRate * dt));
      }

      camera.lookAt(_camLook);
      _fwdAxis.subVectors(_camLook, camera.position).normalize();
      camera.rotateOnAxis(_fwdAxis, breathRoll + shakeRotRoll + shiftRoll);
    }

    // High-speed passing beams for Ch 6 Paper Train
    if (trainScrollRef.current && s.isMovingTrain) {
      trainScrollRef.current.position.x = -((s.time * 24) % 14);
    }

    // GLSL Phase-Shift shockwave dome
    shockUniforms.uTime.value = s.time;
    if (shockRef.current && store.shiftPulse) {
      const age = (performance.now() - store.shiftPulse.timestamp) / 560;
      if (age < 1) {
        shockRef.current.visible = true;
        const r = 0.8 + age * 28;
        shockRef.current.scale.set(r, r, r);
        shockRef.current.position.set(store.shiftPulse.origin[0], store.shiftPulse.origin[1], store.shiftPulse.origin[2]);
        shockUniforms.uProgress.value = age;
        shockUniforms.uMode.value = store.shiftPulse.to === 'SYNC' ? 2 : store.shiftPulse.to === 'FANTASY' ? 1 : 0;
      } else {
        shockRef.current.visible = false;
      }
    }

    // Ink Bloom ring
    if (bloomRef.current) {
      if (s.inkBloomPulse > 0) {
        bloomRef.current.visible = true;
        const prog = 1 - s.inkBloomPulse / 0.7;
        const r = 0.8 + prog * 7.5;
        bloomRef.current.scale.set(r, r, r);
        bloomRef.current.position.set(s.inkBloomPos.x, s.inkBloomPos.y + 0.5, s.inkBloomPos.z);
      } else {
        bloomRef.current.visible = false;
      }
    }

    // Grapple / Vine tether beam (zero allocations!)
    if (grappleLineRef.current) {
      if (s.grappleActive && s.grappleTarget) {
        _vStart.set(s.pos.x, s.pos.y + 1.0, s.pos.z);
        _vEnd.set(s.grappleTarget.x, s.grappleTarget.y, s.grappleTarget.z);
        _vMid.copy(_vStart).add(_vEnd).multiplyScalar(0.5);
        const len = _vStart.distanceTo(_vEnd);
        _vDir.copy(_vEnd).sub(_vStart).normalize();
        grappleLineRef.current.visible = true;
        grappleLineRef.current.position.copy(_vMid);
        grappleLineRef.current.scale.set(1, len, 1);
        grappleLineRef.current.quaternion.setFromUnitVectors(_vUp, _vDir);
      } else {
        grappleLineRef.current.visible = false;
      }
    }

    if (portalRef.current) {
      portalRef.current.rotation.z = s.time * 1.6;
    }

    telemetryAcc.current += dt;
    if (telemetryAcc.current >= 0.06) {
      telemetryAcc.current = 0;
      store.updateTelemetry({
        hp: s.hp,
        overclock: s.overclock,
        overclockActive: s.overclockTimer > 0,
        katanaCharge: s.katanaCharge,
        parryActive: s.parryTimer > 0,
        gravityInverted: s.gravityInverted,
        spiritEnergy: s.spiritEnergy,
        wolfActive: s.wolfTimer > 0,
        hawkActive: s.hawkActive,
        shieldActive: s.shieldActive,
        syncCharge: s.syncCharge,
        syncActive: s.syncActive,
        syncTimeLeft: s.syncTimeLeft,
        bossHud: getBossHud(),
        velX: s.vel.x,
        velY: s.vel.y,
        velZ: s.vel.z,
        speed: Math.hypot(s.vel.x, s.vel.y, s.vel.z),
        grounded: s.grounded,
        elapsedSec: s.elapsedSec,
      });
    }
  });

  const sharedPlatforms = platforms.filter((p) => p.layer === 'shared' && p.kind !== 'goal');
  const goalBox = platforms.find((p) => p.kind === 'goal');
  const isTrain = physicsState.isMovingTrain;

  return (
    <group>
      {/* Shared Real-Scale Platforms with Full Metric-Tiled Multi-Map PBR */}
      {sharedPlatforms.map((p) => (
        <SharedPlatformMesh
          key={p.id}
          p={p}
          reality={reality}
          isTrain={isTrain}
          origamiTex={origamiTex}
          moltenTex={moltenTex}
        />
      ))}

      {/* Speed tunnel pillars for Ch 6 Paper Train */}
      {isTrain && (
        <group ref={trainScrollRef}>
          {Array.from({ length: 8 }).map((_, i) => (
            <mesh key={i} position={[i * 14 - 14, 3, -7.5]}>
              <boxGeometry args={[0.9, 18, 0.9]} />
              <meshStandardMaterial
                color={reality === 'FANTASY' ? '#f59e0b' : '#0e7490'}
                emissive={reality === 'FANTASY' ? '#f5b942' : '#22d3ee'}
                emissiveIntensity={0.6}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Exit Rift Portal */}
      {goalBox && (
        <group position={goalBox.pos}>
          <group ref={portalRef}>
            <mesh>
              <torusGeometry args={[1.65, 0.15, 12, 36, Math.PI]} />
              <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={3.0} toneMapped={false} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[1.65, 0.15, 12, 36, Math.PI]} />
              <meshStandardMaterial color="#f5b942" emissive="#f5b942" emissiveIntensity={3.0} toneMapped={false} />
            </mesh>
          </group>
          <mesh>
            <circleGeometry args={[1.45, 28]} />
            <meshBasicMaterial color="#34d399" transparent opacity={0.35} side={THREE.DoubleSide} />
          </mesh>
          <pointLight color="#fde68a" intensity={5.5} distance={10} />
        </group>
      )}

      <CollectiblesLayer />

      {/* Subtle Foot Contact Grounding AO Disc */}
      <mesh ref={shadowDiscRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
        <circleGeometry args={[0.56, 24]} />
        <meshBasicMaterial color="#010306" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      {/* Landing Impact Water / Petal Ripple */}
      <mesh ref={landRippleRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.6, 0.95, 24]} />
        <meshBasicMaterial
          color={reality === 'FANTASY' ? '#34d399' : '#67e8f9'}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>

      {/* Grapple / Vine Tether */}
      <mesh ref={grappleLineRef} visible={false}>
        <cylinderGeometry args={[0.05, 0.05, 1, 8]} />
        <meshStandardMaterial
          color={reality === 'FANTASY' ? '#34d399' : '#22d3ee'}
          emissive={reality === 'FANTASY' ? '#f5b942' : '#22d3ee'}
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>

      {/* Ink Bloom Ring */}
      <mesh ref={bloomRef} visible={false} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.75, 1.0, 32]} />
        <meshBasicMaterial color="#f5b942" transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>

      {/* Custom GLSL Phase-Shift Shockwave Dome */}
      <mesh ref={shockRef} visible={false}>
        <sphereGeometry args={[1, 28, 20]} />
        <shaderMaterial
          vertexShader={SHOCKWAVE_VERT}
          fragmentShader={SHOCKWAVE_FRAG}
          uniforms={shockUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

const SharedPlatformMesh: React.FC<{
  p: PlatformBox;
  reality: 'SCIFI' | 'FANTASY' | 'SYNC';
  isTrain: boolean;
  origamiTex: ReturnType<typeof getPBRTextures>;
  moltenTex: ReturnType<typeof getPBRTextures>;
}> = ({ p, reality, isTrain, origamiTex, moltenTex }) => {
  const scifiMetalTex = usePBRMaterialSet('scifiMetal', p.size[0] / 3.2, p.size[2] / 3.2);
  const fantasyCobbleTex = usePBRMaterialSet('fantasyCobble', p.size[0] / 3.2, p.size[2] / 3.2);
  const weather = usePhaseShiftStore((s) => s.settings.weather);
  const isWet = weather !== 'off';

  return (
    <group position={p.pos}>
      {p.kind === 'bounce' ? (
        <mesh receiveShadow castShadow>
          <cylinderGeometry args={[p.size[0] * 0.5, p.size[0] * 0.55, p.size[1], 24]} />
          <meshStandardMaterial
            color={reality === 'SCIFI' ? '#0891b2' : '#059669'}
            emissive={reality === 'SCIFI' ? '#22d3ee' : '#f5b942'}
            emissiveIntensity={2.0}
            toneMapped={false}
          />
        </mesh>
      ) : p.kind === 'lava' ? (
        <mesh>
          <boxGeometry args={p.size} />
          <meshStandardMaterial
            map={moltenTex.map}
            normalMap={moltenTex.normalMap}
            roughnessMap={moltenTex.roughnessMap}
            emissive="#f97316"
            emissiveMap={moltenTex.map}
            emissiveIntensity={1.65}
          />
        </mesh>
      ) : isTrain && reality === 'FANTASY' ? (
        <>
          <mesh receiveShadow castShadow>
            <boxGeometry args={p.size} />
            <meshStandardMaterial
              map={origamiTex.map}
              normalMap={origamiTex.normalMap}
              roughnessMap={origamiTex.roughnessMap}
              roughness={0.9}
              metalness={0.08}
            />
          </mesh>
          <mesh position={[0, p.size[1] * 0.5 + 0.03, 0]}>
            <boxGeometry args={[p.size[0], 0.08, p.size[2]]} />
            <meshStandardMaterial color="#15805b" emissive="#059669" emissiveIntensity={0.45} />
          </mesh>
          <mesh position={[0, 0, p.size[2] * 0.51]}>
            <boxGeometry args={[p.size[0] * 0.9, 0.14, 0.04]} />
            <meshStandardMaterial color="#f5b942" emissive="#d97706" emissiveIntensity={1.2} toneMapped={false} />
          </mesh>
        </>
      ) : (
        <>
          <mesh receiveShadow castShadow>
            <boxGeometry args={p.size} />
            <meshStandardMaterial
              map={reality === 'FANTASY' ? fantasyCobbleTex.map : scifiMetalTex.map}
              normalMap={reality === 'FANTASY' ? fantasyCobbleTex.normalMap : scifiMetalTex.normalMap}
              roughnessMap={reality === 'FANTASY' ? fantasyCobbleTex.roughnessMap : scifiMetalTex.roughnessMap}
              aoMap={reality === 'FANTASY' ? fantasyCobbleTex.aoMap : scifiMetalTex.aoMap}
              metalnessMap={reality === 'FANTASY' ? undefined : scifiMetalTex.metalnessMap}
              aoMapIntensity={0.85}
              color={isWet ? (reality === 'FANTASY' ? '#c2cec6' : '#bac6d2') : '#ffffff'}
              roughness={isWet ? 0.72 : 1.0}
              metalness={reality === 'SCIFI' || reality === 'SYNC' ? 0.9 : isWet ? 0.18 : 0.12}
            />
          </mesh>
          {/* Under-deck structural flange */}
          <mesh position={[0, -p.size[1] * 0.5 - 0.12, 0]}>
            <boxGeometry args={[p.size[0] * 0.95, 0.2, p.size[2] * 0.78]} />
            <meshStandardMaterial
              color={reality === 'FANTASY' ? '#162821' : '#0f1c2e'}
              metalness={reality === 'SCIFI' ? 0.85 : 0.1}
              roughness={reality === 'SCIFI' ? 0.35 : 0.9}
            />
          </mesh>
          {/* Sleek edge trim rails */}
          <mesh position={[0, p.size[1] * 0.5 + 0.02, p.size[2] * 0.48]}>
            <boxGeometry args={[p.size[0], 0.045, 0.14]} />
            <meshStandardMaterial
              color={reality === 'SYNC' ? '#f5b942' : reality === 'SCIFI' ? '#22d3ee' : '#15805b'}
              emissive={reality === 'SYNC' ? '#22d3ee' : reality === 'SCIFI' ? '#0891b2' : '#059669'}
              emissiveIntensity={reality === 'SYNC' ? 0.95 : reality === 'SCIFI' ? 0.52 : 0.25}
            />
          </mesh>
          <mesh position={[0, p.size[1] * 0.5 + 0.02, -p.size[2] * 0.48]}>
            <boxGeometry args={[p.size[0], 0.045, 0.14]} />
            <meshStandardMaterial
              color={reality === 'SYNC' ? '#f5b942' : reality === 'SCIFI' ? '#22d3ee' : '#15805b'}
              emissive={reality === 'SYNC' ? '#22d3ee' : reality === 'SCIFI' ? '#0891b2' : '#059669'}
              emissiveIntensity={reality === 'SYNC' ? 0.95 : reality === 'SCIFI' ? 0.52 : 0.25}
            />
          </mesh>
        </>
      )}
    </group>
  );
};

const CollectiblesLayer: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const collected = usePhaseShiftStore((s) => s.collectedPages);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;
    const t = physicsState.time;
    groupRef.current.children.forEach((child, i) => {
      const c = physicsState.collectibles[i];
      if (!c) return;
      child.visible = !c.collected;
      child.position.y = c.pos[1] + Math.sin(t * 3.2 + i) * 0.22;
      child.rotation.y = t * 1.8 + i;
    });
  });

  return (
    <group ref={groupRef}>
      {physicsState.collectibles.map((c) => {
        const active =
          reality === 'SYNC' ||
          c.layer === 'shared' ||
          (c.layer === 'scifi-only' && reality === 'SCIFI') ||
          (c.layer === 'fantasy-only' && reality === 'FANTASY');
        const isDone = collected.includes(c.id);
        return (
          <group key={c.id} position={c.pos} visible={!isDone}>
            <mesh>
              <boxGeometry args={[0.55, 0.72, 0.08]} />
              <meshStandardMaterial
                color={c.layer === 'scifi-only' ? '#67e8f9' : '#fef3c7'}
                emissive={c.layer === 'scifi-only' ? '#22d3ee' : '#f5b942'}
                emissiveIntensity={active ? 2.4 : 0.4}
                transparent
                opacity={active ? 1 : 0.3}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
