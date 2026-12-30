import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { InputController } from '../core/InputController';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { getBossHud, PlatformBox, physicsState, stepPlayerPhysics } from '../core/PhysicsState';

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
  const grappleLineRef = useRef<THREE.Mesh>(null);
  const portalRef = useRef<THREE.Group>(null);
  const trainScrollRef = useRef<THREE.Group>(null);
  const telemetryAcc = useRef(0);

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

    const s = physicsState;
    const shakeScale = store.settings.screenShake ? s.cameraShake * 0.35 : 0;
    const shakeX = shakeScale > 0 ? (Math.random() - 0.5) * shakeScale : 0;
    const shakeY = shakeScale > 0 ? (Math.random() - 0.5) * shakeScale : 0;

    // Frame boss arenas centered nicely, normal stages with forward lookahead + gentle mouse look
    const lookX = s.boss ? s.pos.x * 0.55 + s.boss.pos[0] * 0.45 : s.pos.x + 2.2;
    const camZ = s.boss ? 19.5 : 14.5 + s.pos.z * 0.4;

    _camTarget.set(
      lookX + lookOffX + (s.boss ? 0 : s.vel.x * 0.12) + shakeX,
      Math.max(3.2, s.pos.y + 4.4 - lookOffY) + shakeY,
      camZ
    );
    camera.position.lerp(_camTarget, Math.min(1, dt * 6.0));
    _camLook.set(lookX, Math.max(1.2, s.pos.y + 1.4), s.pos.z * 0.65);
    camera.lookAt(_camLook);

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
      {/* Shared Solid Platforms, Bounce Pads, and Lava Conduits */}
      {sharedPlatforms.map((p) => (
        <group key={p.id} position={p.pos}>
          {p.kind === 'bounce' ? (
            <mesh receiveShadow castShadow>
              <cylinderGeometry args={[p.size[0] * 0.5, p.size[0] * 0.55, p.size[1], 16]} />
              <meshStandardMaterial
                color={reality === 'SCIFI' ? '#0891b2' : '#059669'}
                emissive={reality === 'SCIFI' ? '#22d3ee' : '#f5b942'}
                emissiveIntensity={1.6}
              />
            </mesh>
          ) : p.kind === 'lava' ? (
            <mesh>
              <boxGeometry args={p.size} />
              <meshStandardMaterial color="#ea580c" emissive="#f97316" emissiveIntensity={1.65} />
            </mesh>
          ) : isTrain && reality === 'FANTASY' ? (
            // Folded Cream Origami Paper Train Car!
            <>
              <mesh receiveShadow castShadow>
                <boxGeometry args={p.size} />
                <meshStandardMaterial color="#efe6d4" roughness={0.85} />
              </mesh>
              <mesh position={[0, p.size[1] * 0.5 + 0.03, 0]}>
                <boxGeometry args={[p.size[0], 0.08, p.size[2]]} />
                <meshStandardMaterial color="#15805b" emissive="#059669" emissiveIntensity={0.45} />
              </mesh>
              <mesh position={[0, 0, p.size[2] * 0.51]}>
                <boxGeometry args={[p.size[0] * 0.9, 0.14, 0.04]} />
                <meshStandardMaterial color="#f5b942" emissive="#d97706" emissiveIntensity={0.8} />
              </mesh>
            </>
          ) : (
            <>
              <mesh receiveShadow castShadow>
                <boxGeometry args={p.size} />
                <meshStandardMaterial
                  color={reality === 'SYNC' ? '#1e353d' : reality === 'SCIFI' ? '#1c334d' : '#2d4b3f'}
                  roughness={reality === 'SCIFI' ? 0.38 : 0.82}
                  metalness={reality === 'SCIFI' ? 0.55 : 0.12}
                />
              </mesh>
              <mesh position={[0, p.size[1] * 0.5 + 0.02, 0]}>
                <boxGeometry args={[p.size[0], 0.07, p.size[2]]} />
                <meshStandardMaterial
                  color={reality === 'SYNC' ? '#f5b942' : reality === 'SCIFI' ? '#0e7490' : '#15805b'}
                  emissive={reality === 'SYNC' ? '#22d3ee' : reality === 'SCIFI' ? '#0891b2' : '#059669'}
                  emissiveIntensity={reality === 'SYNC' ? 0.85 : 0.48}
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
                emissiveIntensity={0.5}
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
              <torusGeometry args={[1.65, 0.16, 12, 32, Math.PI]} />
              <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={2.8} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[1.65, 0.16, 12, 32, Math.PI]} />
              <meshStandardMaterial color="#f5b942" emissive="#f5b942" emissiveIntensity={2.8} />
            </mesh>
          </group>
          <mesh>
            <circleGeometry args={[1.45, 24]} />
            <meshBasicMaterial color="#34d399" transparent opacity={0.35} side={THREE.DoubleSide} />
          </mesh>
          <pointLight color="#fde68a" intensity={5} distance={10} />
        </group>
      )}

      <CollectiblesLayer />

      {/* Grapple / Vine Tether */}
      <mesh ref={grappleLineRef} visible={false}>
        <cylinderGeometry args={[0.06, 0.06, 1, 8]} />
        <meshStandardMaterial
          color={reality === 'FANTASY' ? '#34d399' : '#22d3ee'}
          emissive={reality === 'FANTASY' ? '#f5b942' : '#22d3ee'}
          emissiveIntensity={2.4}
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
                emissiveIntensity={active ? 2.0 : 0.4}
                transparent
                opacity={active ? 1 : 0.3}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
