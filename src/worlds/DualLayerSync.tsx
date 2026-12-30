import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { audioEngine } from '../core/AudioEngine';
import { InputController } from '../core/InputController';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { getBossHud, PlatformBox, physicsState, stepPlayerPhysics } from '../core/PhysicsState';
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
    float fresnel = pow(1.0 - abs(vNormal.z), 2.2);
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
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();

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

  const scifiMetalTex = useMemo(() => getPBRTextures('scifiMetal'), []);
  const fantasyStoneTex = useMemo(() => getPBRTextures('fantasyStone'), []);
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

    let lookOffX = 0;
    let lookOffY = 0;
    if (!store.codexOpen && !store.settingsOpen && !store.helpOpen && !store.paused && !store.chapterCleared && !store.failed) {
      const input = InputController.sample();
      lookOffX = input.lookOffsetX ?? 0;
      lookOffY = input.lookOffsetY ?? 0;
      stepPlayerPhysics(dt, input, store.reality, {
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

    // Tactile Footstep & Landing Foley + Landing Ripple
    const s = physicsState;
    const hSpd = Math.hypot(s.vel.x, s.vel.z);
    if (s.grounded && hSpd > 1.2) {
      const stepPhase = Math.floor(s.walkCycle / Math.PI);
      if (stepPhase !== prevStepPhase.current) {
        prevStepPhase.current = stepPhase;
        audioEngine.sfxFootstep(store.reality, hSpd > 10.5);
      }
    }
    if (!wasGrounded.current && s.grounded) {
      audioEngine.sfxLand(store.reality, Math.abs(s.vel.y) / 14);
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

    // Dynamic Ground Contact Shadow beneath character for realistic depth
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
        (shadowDiscRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0.22, 0.78 - h * 0.08);
      } else {
        shadowDiscRef.current.visible = false;
      }
    }

    // 3 Real-Life Camera Modes: Action 3D | 1st-Person Immersive | Tactical Side 3D
    const shakeScale = store.settings.screenShake ? s.cameraShake * 0.35 : 0;
    const shakeX = shakeScale > 0 ? (Math.random() - 0.5) * shakeScale : 0;
    const shakeY = shakeScale > 0 ? (Math.random() - 0.5) * shakeScale : 0;
    const perspCam = camera as THREE.PerspectiveCamera;
    const targetFov =
      store.cameraMode === 'firstperson'
        ? Math.min(78, 66 + hSpd * 0.7)
        : Math.min(58, 48 + Math.max(0, hSpd - 6) * 1.15);
    perspCam.fov += (targetFov - perspCam.fov) * Math.min(1, dt * 7);
    perspCam.updateProjectionMatrix();

    const eyeH = store.reality === 'FANTASY' ? 1.48 : 1.62;
    if (store.cameraMode === 'firstperson') {
      const bob = s.grounded && hSpd > 0.6 ? Math.sin(s.walkCycle * 2) * 0.085 : Math.sin(s.time * 2.1) * 0.025;
      const fx = Math.sin(s.facingYaw);
      const fz = Math.cos(s.facingYaw);
      _camTarget.set(s.pos.x + fx * 0.25 + shakeX * 0.25, s.pos.y + eyeH + bob + shakeY * 0.25, s.pos.z + fz * 0.25);
      camera.position.lerp(_camTarget, Math.min(1, dt * 16));
      _camLook.set(s.pos.x + fx * 12 + lookOffX * 5, s.pos.y + (eyeH - 0.06) - lookOffY * 4, s.pos.z + fz * 12);
      camera.lookAt(_camLook);
    } else if (store.cameraMode === 'side') {
      const lookX = s.boss ? s.pos.x * 0.5 + s.boss.pos[0] * 0.5 : s.pos.x + 2.5;
      _camTarget.set(lookX + shakeX, Math.max(2.6, s.pos.y + 2.8) + shakeY, s.boss ? 21 : 17.5);
      camera.position.lerp(_camTarget, Math.min(1, dt * 6.5));
      _camLook.set(lookX, Math.max(1.0, s.pos.y + 1.4), 0);
      camera.lookAt(_camLook);
    } else {
      const lookX = s.boss ? s.pos.x * 0.55 + s.boss.pos[0] * 0.45 : s.pos.x + 2.2;
      const camZ = s.boss ? 19.0 : 12.6 + s.pos.z * 0.4;
      const breathe = Math.sin(s.time * 1.4) * 0.1;
      _camTarget.set(
        lookX - 0.8 + lookOffX + (s.boss ? 0 : s.vel.x * 0.14) + shakeX,
        Math.max(2.9, s.pos.y + 3.6) + breathe + shakeY,
        camZ
      );
      camera.position.lerp(_camTarget, Math.min(1, dt * 6.0));
      _camLook.set(lookX + 0.4, Math.max(1.05, s.pos.y + 1.25), s.pos.z * 0.65);
      camera.lookAt(_camLook);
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
      {/* Shared Real-Scale Platforms with Full Multi-Map PBR */}
      {sharedPlatforms.map((p) => (
        <group key={p.id} position={p.pos}>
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
                  map={reality === 'FANTASY' ? fantasyStoneTex.map : scifiMetalTex.map}
                  normalMap={reality === 'FANTASY' ? fantasyStoneTex.normalMap : scifiMetalTex.normalMap}
                  roughnessMap={reality === 'FANTASY' ? fantasyStoneTex.roughnessMap : scifiMetalTex.roughnessMap}
                  metalnessMap={reality === 'FANTASY' ? fantasyStoneTex.metalnessMap : scifiMetalTex.metalnessMap}
                  roughness={0.9}
                  metalness={reality === 'SCIFI' ? 0.88 : 0.14}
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
              {/* Sleek edge trim rails (leaves multi-map PBR steel/stone deck fully visible underfoot!) */}
              <mesh position={[0, p.size[1] * 0.5 + 0.02, p.size[2] * 0.48]}>
                <boxGeometry args={[p.size[0], 0.045, 0.14]} />
                <meshStandardMaterial
                  color={reality === 'SYNC' ? '#f5b942' : reality === 'SCIFI' ? '#22d3ee' : '#15805b'}
                  emissive={reality === 'SYNC' ? '#22d3ee' : reality === 'SCIFI' ? '#0891b2' : '#059669'}
                  emissiveIntensity={reality === 'SYNC' ? 1.1 : 0.72}
                />
              </mesh>
              <mesh position={[0, p.size[1] * 0.5 + 0.02, -p.size[2] * 0.48]}>
                <boxGeometry args={[p.size[0], 0.045, 0.14]} />
                <meshStandardMaterial
                  color={reality === 'SYNC' ? '#f5b942' : reality === 'SCIFI' ? '#22d3ee' : '#15805b'}
                  emissive={reality === 'SYNC' ? '#22d3ee' : reality === 'SCIFI' ? '#0891b2' : '#059669'}
                  emissiveIntensity={reality === 'SYNC' ? 1.1 : 0.72}
                />
              </mesh>
            </>
          )}
        </group>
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

      {/* Ground Contact Shadow Disc */}
      <mesh ref={shadowDiscRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
        <circleGeometry args={[0.72, 24]} />
        <meshBasicMaterial color="#010306" transparent opacity={0.78} depthWrite={false} />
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
