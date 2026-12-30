import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { isLayerActive, physicsState } from '../core/PhysicsState';

/**
 * Renders 3D Enemies (Security Drones, Thorn Brutes), Dual-Core Bosses
 * (Firewall Sentinel & Twin Warden Echo), and all active glowing projectiles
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
      const flashScale = e.hitFlash > 0 ? 1.22 : 1.0;
      m.scale.set(flashScale, flashScale, flashScale);
    }

    // 2. Update Boss (Firewall Sentinel / Twin Warden Echo)
    if (bossRef.current) {
      const b = s.boss;
      if (!b) {
        bossRef.current.visible = false;
      } else {
        bossRef.current.visible = true;
        bossRef.current.position.set(b.pos[0], b.pos[1], b.pos[2]);
        const pulse = b.hitFlash > 0 ? 1.12 : 1.0;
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
      {/* Pooled Enemies */}
      {physicsState.enemies.slice(0, 8).map((e, i) => (
        <group
          key={e.id}
          ref={(el) => {
            enemyRefs.current[i] = el;
          }}
        >
          {e.kind === 'drone' ? (
            <>
              <mesh>
                <octahedronGeometry args={[0.68, 0]} />
                <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh>
                <torusGeometry args={[0.92, 0.08, 8, 18]} />
                <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={2.2} />
              </mesh>
              <mesh position={[0, 0, 0.55]}>
                <sphereGeometry args={[0.2, 8, 8]} />
                <meshStandardMaterial color="#ff1f4b" emissive="#dc2626" emissiveIntensity={2.6} />
              </mesh>
            </>
          ) : (
            <>
              <mesh>
                <dodecahedronGeometry args={[0.85, 0]} />
                <meshStandardMaterial color="#2e1065" emissive="#6b21a8" emissiveIntensity={0.9} roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.9, 0]}>
                <coneGeometry args={[0.35, 0.9, 5]} />
                <meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={1.6} />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* Dual-Reality 3D Boss */}
      <group ref={bossRef} visible={false}>
        {/* Telegraph ring */}
        <mesh ref={telegraphRef} visible={false} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.88, 1.0, 28]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.72} side={THREE.DoubleSide} />
        </mesh>

        {/* SCIFI Form: Obsidian-Cyan Armored Mech-Golem (high silhouette contrast) */}
        <group ref={scifiMeshRef}>
          <mesh castShadow>
            <boxGeometry args={[2.8, 3.0, 1.8]} />
            <meshStandardMaterial color="#1f354e" metalness={0.78} roughness={0.28} />
          </mesh>
          {/* Glowing cyan shoulder rim bars for crisp silhouette against dark skyline */}
          <mesh position={[0, 1.48, 0.92]}>
            <boxGeometry args={[2.86, 0.14, 0.1]} />
            <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.8} />
          </mesh>
          <mesh position={[0, 0.1, 0.96]}>
            <octahedronGeometry args={[0.72, 0]} />
            <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.6} />
          </mesh>
          {[-2.2, 2.2].map((ax, idx) => (
            <mesh key={idx} position={[ax, 0.2, 0.3]}>
              <boxGeometry args={[1.0, 1.9, 1.1]} />
              <meshStandardMaterial color="#213852" metalness={0.76} roughness={0.3} />
            </mesh>
          ))}
          <mesh position={[0, 1.9, 0]}>
            <boxGeometry args={[1.4, 0.9, 1.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.95, 0.64]}>
            <boxGeometry args={[0.9, 0.14, 0.1]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={3.2} />
          </mesh>
          <pointLight color="#22d3ee" intensity={5} distance={10} />
        </group>

        {/* FANTASY Form: Mossy Ancient Stone Colossus bound in purple vines */}
        <group ref={fantasyMeshRef} visible={false}>
          <mesh castShadow>
            <dodecahedronGeometry args={[1.9, 0]} />
            <meshStandardMaterial color="#2c3e35" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.1, 1.35]}>
            <octahedronGeometry args={[0.68, 0]} />
            <meshStandardMaterial color="#f5b942" emissive="#d97706" emissiveIntensity={2.2} />
          </mesh>
          <mesh rotation={[0.4, 0, 0.6]}>
            <torusGeometry args={[1.85, 0.16, 8, 20]} />
            <meshStandardMaterial color="#581c87" emissive="#9333ea" emissiveIntensity={1.4} />
          </mesh>
          {[-2.35, 2.35].map((ax, idx) => (
            <mesh key={idx} position={[ax, 0.1, 0.2]}>
              <dodecahedronGeometry args={[0.78, 0]} />
              <meshStandardMaterial color="#1f2d24" roughness={0.92} />
            </mesh>
          ))}
          <pointLight color="#34d399" intensity={5} distance={10} />
        </group>
      </group>

      {/* Pooled Projectiles */}
      {Array.from({ length: 24 }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            projRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.32, 10, 10]} />
          <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={2.8} />
        </mesh>
      ))}
    </group>
  );
};
