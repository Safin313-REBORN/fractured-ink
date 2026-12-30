import React, { useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  applyBossPBR,
  applyDronePBR,
  cloneAndNormalizeGLB,
  cloneAndNormalizeMaxDim,
  DRACO_PATH,
  MODEL_PATHS,
} from '../core/ModelUtils';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { Enemy3D, isLayerActive, physicsState } from '../core/PhysicsState';

/** Individual real-GLB Security Drone (DamagedHelmet.glb PBR chassis + thruster ring) */
const DroneEnemyModel: React.FC = () => {
  const gltf = useGLTF(MODEL_PATHS.drone, DRACO_PATH);
  const norm = useMemo(() => {
    const res = cloneAndNormalizeMaxDim(gltf.scene, 1.25, 0, false);
    applyDronePBR(res.root);
    return res;
  }, [gltf.scene]);

  return (
    <group>
      <primitive object={norm.wrapper} />
      {/* Thin glowing thruster stabilizer ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <torusGeometry args={[0.88, 0.045, 8, 28]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.6} toneMapped={false} />
      </mesh>
      {/* Crimson targeting eye visor */}
      <mesh position={[0, 0.02, 0.56]}>
        <boxGeometry args={[0.38, 0.08, 0.08]} />
        <meshStandardMaterial color="#ff1f4b" emissive="#ef4444" emissiveIntensity={3.6} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** Individual real-GLB Corrupted Thorn Brute (RobotExpressive.glb restyled corrupted stone) */
const ThornBruteModel: React.FC<{ enemyIndex: number }> = ({ enemyIndex }) => {
  const hostRef = useRef<THREE.Group>(null);
  const gltf = useGLTF(MODEL_PATHS.boss, DRACO_PATH);
  const norm = useMemo(() => {
    const res = cloneAndNormalizeGLB(gltf.scene, 2.05, 0);
    applyBossPBR(res.root, 'CORRUPTED');
    return res;
  }, [gltf.scene]);
  const { actions, names } = useAnimations(gltf.animations, hostRef);

  useEffect(() => {
    const walk = names.find((n) => /walk/i.test(n)) || names.find((n) => /idle/i.test(n)) || names[0];
    if (walk && actions[walk]) {
      actions[walk]!.reset().play();
      actions[walk]!.timeScale = 0.9 + (enemyIndex % 3) * 0.12;
    }
    return () => {
      Object.values(actions).forEach((a) => a?.stop());
    };
  }, [actions, names, enemyIndex]);

  return (
    <group ref={hostRef} position={[0, -0.95, 0]}>
      <primitive object={norm.wrapper} />
    </group>
  );
};

const EnemyPoolItem: React.FC<{
  enemy: Enemy3D;
  index: number;
  registerRef: (el: THREE.Group | null) => void;
}> = ({ enemy, index, registerRef }) => {
  return (
    <group ref={registerRef}>
      {enemy.kind === 'drone' ? <DroneEnemyModel /> : <ThornBruteModel enemyIndex={index} />}
    </group>
  );
};

/**
 * Towering 4.20m Dual-Reality Boss (RobotExpressive.glb rigged skeleton)
 * Swaps instantly between obsidian-chrome SCIFI mech and mossy-rune FANTASY colossus.
 */
const BossDualRig: React.FC<{
  mode: 'SCIFI' | 'FANTASY';
  visibleRef: React.RefObject<THREE.Group>;
}> = ({ mode, visibleRef }) => {
  const hostRef = useRef<THREE.Group>(null);
  const currentClip = useRef<string>('');
  const gltf = useGLTF(MODEL_PATHS.boss, DRACO_PATH);

  const norm = useMemo(() => {
    const res = cloneAndNormalizeGLB(gltf.scene, 4.20, Math.PI * 0.05);
    applyBossPBR(res.root, mode);
    // Hide the underlying GLB cartoon Head/eye meshes (Head, Head_1, Head_2, etc.) so ZERO amber eyes peek beneath the dark horned visor helm!
    res.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && (/^head/i.test(obj.name) || /^head/i.test(obj.parent?.name ?? ''))) {
        obj.visible = false;
      }
    });
    return res;
  }, [gltf.scene, mode]);

  const { actions, names } = useAnimations(gltf.animations, hostRef);

  useEffect(() => {
    const idle = names.find((n) => /^idle$/i.test(n)) || names[0];
    if (idle && actions[idle]) {
      actions[idle]!.reset().play();
      currentClip.current = idle;
    }
    return () => {
      Object.values(actions).forEach((a) => a?.stop());
    };
  }, [actions, names]);

  useFrame(() => {
    const b = physicsState.boss;
    if (!b) return;
    const isFrozen = physicsState.simDt <= 0;
    const dead = mode === 'SCIFI' ? b.scifiHp <= 0 : b.fantasyHp <= 0;
    const desired = dead
      ? 'Death'
      : b.telegraph > 0
      ? 'Punch'
      : 'Walking';
    const match = names.find((n) => n.toLowerCase() === desired.toLowerCase()) || names[0];
    if (match && actions[match]) {
      actions[match]!.timeScale = isFrozen ? 0 : Math.max(0.18, physicsState.worldTimeScale);
      if (currentClip.current !== match && !isFrozen) {
        const prev = actions[currentClip.current];
        const next = actions[match]!;
        if (prev) prev.fadeOut(0.18);
        next.reset().fadeIn(0.18).play();
        if (desired === 'Death') {
          next.setLoop(THREE.LoopOnce, 1);
          next.clampWhenFinished = true;
        } else {
          next.setLoop(THREE.LoopRepeat, Infinity);
          next.clampWhenFinished = false;
        }
        currentClip.current = match;
      }
    }
  });

  return (
    <group ref={visibleRef} visible={mode === 'SCIFI'}>
      {/* Feet grounded flush on arena floor (boss.pos.y = 2.75, floor top = 0.70) */}
      <group ref={hostRef} position={[0, -2.05, 0]}>
        <primitive object={norm.wrapper} />
      </group>
      {/* Menacing dark obsidian armored helm visor mask & twin horned crests seated flush onto GLB neck/torso */}
      <group position={[0, 0.78, 0.14]}>
        <mesh>
          <boxGeometry args={[1.28, 0.62, 0.86]} />
          <meshStandardMaterial
            color={mode === 'SCIFI' ? '#090f1a' : '#1b2b24'}
            metalness={mode === 'SCIFI' ? 0.94 : 0.22}
            roughness={mode === 'SCIFI' ? 0.16 : 0.82}
          />
        </mesh>
        <mesh position={[0, 0.04, 0.45]}>
          <boxGeometry args={[0.98, 0.1, 0.06]} />
          <meshStandardMaterial
            color={mode === 'SCIFI' ? '#67e8f9' : '#fde68a'}
            emissive={mode === 'SCIFI' ? '#22d3ee' : '#f5b942'}
            emissiveIntensity={3.8}
            toneMapped={false}
          />
        </mesh>
        {[-0.56, 0.56].map((hx, idx) => (
          <mesh key={idx} position={[hx, 0.54, -0.05]} rotation={[0.15, 0, hx < 0 ? 0.34 : -0.34]}>
            <coneGeometry args={[0.13, 0.82, 6]} />
            <meshStandardMaterial
              color={mode === 'SCIFI' ? '#0f172a' : '#26382f'}
              metalness={mode === 'SCIFI' ? 0.9 : 0.18}
              roughness={mode === 'SCIFI' ? 0.2 : 0.85}
            />
          </mesh>
        ))}
      </group>
      {/* Armored shoulder pauldrons seated tightly onto GLB shoulders */}
      {[-0.92, 0.92].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.28, 0]} rotation={[0, 0, sx < 0 ? 0.22 : -0.22]} castShadow>
          <boxGeometry args={[0.68, 0.38, 0.86]} />
          <meshStandardMaterial
            color={mode === 'SCIFI' ? '#13243b' : '#233d32'}
            metalness={mode === 'SCIFI' ? 0.88 : 0.15}
            roughness={mode === 'SCIFI' ? 0.24 : 0.88}
          />
        </mesh>
      ))}
      {/* Glowing energy reactor core mounted on chest */}
      <mesh position={[0, -0.15, 0.68]}>
        <octahedronGeometry args={[0.36, 0]} />
        <meshStandardMaterial
          color={mode === 'SCIFI' ? '#67e8f9' : '#fde68a'}
          emissive={mode === 'SCIFI' ? '#22d3ee' : '#f5b942'}
          emissiveIntensity={3.0}
          toneMapped={false}
        />
      </mesh>
      {mode === 'FANTASY' && (
        <mesh rotation={[0.2, 0.12, 0]} position={[0, 0.25, -0.65]}>
          <torusGeometry args={[2.35, 0.08, 8, 36]} />
          <meshStandardMaterial color="#a855f7" emissive="#9333ea" emissiveIntensity={1.6} />
        </mesh>
      )}
      <pointLight color={mode === 'SCIFI' ? '#22d3ee' : '#34d399'} intensity={6} distance={12} />
    </group>
  );
};

/**
 * Renders real-scale GLB Enemies (DamagedHelmet drones, RobotExpressive thorn brutes),
 * Dual-Core 4.20m Rigged Bosses (Firewall Sentinel & Twin Warden), and active projectiles
 * directly from mutable physicsState at 60 FPS with ZERO React re-renders.
 */
export const BossController: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const bossRef = useRef<THREE.Group>(null);
  const scifiMeshRef = useRef<THREE.Group>(null);
  const fantasyMeshRef = useRef<THREE.Group>(null);
  const telegraphRef = useRef<THREE.Mesh>(null);
  const enemyRefs = useRef<(THREE.Group | null)[]>([]);
  const projRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(() => {
    const s = physicsState;

    // 1. Update Enemies
    for (let i = 0; i < 8; i++) {
      const m = enemyRefs.current[i];
      if (!m) continue;
      const e = s.enemies[i];
      if (!e || !e.alive) {
        m.visible = false;
        continue;
      }
      const active = isLayerActive(e.layer, reality);
      m.visible = active;
      m.position.set(e.pos[0], e.pos[1], e.pos[2]);
      m.rotation.y = Math.sin(s.time * 2.5 + i) * 0.4;
      const flashScale = e.hitFlash > 0 ? 1.18 : 1.0;
      m.scale.set(flashScale, flashScale, flashScale);
    }

    // 2. Update 4.20m Dual-Reality Boss
    if (bossRef.current) {
      const b = s.boss;
      if (!b) {
        bossRef.current.visible = false;
      } else {
        bossRef.current.visible = true;
        bossRef.current.position.set(b.pos[0], b.pos[1], b.pos[2]);
        // Face slightly toward player along X axis
        const dx = s.pos.x - b.pos[0];
        const dz = s.pos.z - b.pos[2];
        bossRef.current.rotation.y = Math.atan2(dx, Math.max(0.5, dz + 3));
        const pulse = b.hitFlash > 0 ? 1.08 : 1.0;
        bossRef.current.scale.set(pulse, pulse, pulse);
        if (scifiMeshRef.current) scifiMeshRef.current.visible = reality !== 'FANTASY';
        if (fantasyMeshRef.current) fantasyMeshRef.current.visible = reality !== 'SCIFI';
        if (telegraphRef.current) {
          telegraphRef.current.visible = b.telegraph > 0;
          const ts = 2.6 + Math.sin(s.time * 24) * 0.28;
          telegraphRef.current.scale.set(ts, ts, ts);
        }
      }
    }

    // 3. Update Projectile Pool
    for (let i = 0; i < 24; i++) {
      const pm = projRefs.current[i];
      if (!pm) continue;
      const p = s.projectiles[i];
      if (!p || !isLayerActive(p.layer, reality)) {
        pm.visible = false;
        continue;
      }
      pm.visible = true;
      pm.position.set(p.x, p.y, p.z);
      const sc = p.isWave ? 2.4 : p.fromPlayer ? 1.15 : 1.0;
      pm.scale.set(sc, sc, sc);
      (pm.material as THREE.MeshStandardMaterial).color.set(p.color);
      (pm.material as THREE.MeshStandardMaterial).emissive.set(p.color);
    }
  });

  return (
    <group>
      {/* Pooled Real-GLB Enemies */}
      {physicsState.enemies.slice(0, 8).map((e, i) => (
        <EnemyPoolItem
          key={e.id}
          enemy={e}
          index={i}
          registerRef={(el) => {
            enemyRefs.current[i] = el;
          }}
        />
      ))}

      {/* Towering 4.20m Dual-Reality Rigged Boss */}
      <group ref={bossRef} visible={false}>
        <mesh ref={telegraphRef} visible={false} rotation={[Math.PI / 2, 0, 0]} position={[0, -1.9, 0]}>
          <ringGeometry args={[0.88, 1.0, 32]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.78} side={THREE.DoubleSide} />
        </mesh>

        <BossDualRig mode="SCIFI" visibleRef={scifiMeshRef} />
        <BossDualRig mode="FANTASY" visibleRef={fantasyMeshRef} />
      </group>

      {/* Pooled Glowing Projectiles */}
      {Array.from({ length: 24 }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            projRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.3, 12, 12]} />
          <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={3.2} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
};
