import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

/**
 * Rayan // The Architect (SCIFI Persona) — Exact match to Section 2:
 * Matte-black cyberpunk trench coat with cyan circuit seams & illuminated high collar,
 * carbon-fiber plating, glowing blue holo wrist gauntlet, gravity boots, and diagonal cyan Cyber-Katana.
 */
export const RayanController: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const cameraMode = usePhaseShiftStore((s) => s.cameraMode);
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const fpRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const slashRef = useRef<THREE.Mesh>(null);
  const parryRef = useRef<THREE.Mesh>(null);
  const overclockRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const s = physicsState;
    if (!rootRef.current) return;
    const active = reality === 'SCIFI' || reality === 'SYNC';
    rootRef.current.visible = active;
    if (!active) return;

    rootRef.current.position.set(s.pos.x, s.pos.y, s.pos.z);
    rootRef.current.rotation.y = s.facingYaw;
    rootRef.current.rotation.z = s.gravityInverted ? Math.PI : 0;

    const isFP = cameraMode === 'firstperson';
    if (bodyRef.current) {
      bodyRef.current.visible = !isFP;
      bodyRef.current.position.y = Math.sin(s.time * 3.0) * 0.02;
    }
    if (fpRef.current) {
      fpRef.current.visible = isFP;
      const sway = Math.sin(s.time * 2.4) * 0.02;
      const slashAng = s.slashTimer > 0 ? -0.95 + (0.24 - s.slashTimer) * 5.2 : 0;
      const parryAng = s.parryTimer > 0 ? 1.05 : 0;
      fpRef.current.position.set(-0.56, 0.96 + sway, 0.98);
      fpRef.current.rotation.set(0.18 + slashAng * 0.5, 0.28 + slashAng * 0.55, -0.25 + parryAng);
    }

    const swing = s.grounded ? Math.sin(s.walkCycle) * 0.48 : 0.3;
    if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;

    if (slashRef.current) {
      slashRef.current.visible = s.slashTimer > 0;
      slashRef.current.rotation.z = (0.24 - s.slashTimer) * 8;
    }
    if (parryRef.current) {
      parryRef.current.visible = s.parryTimer > 0;
    }
    if (overclockRef.current) {
      overclockRef.current.visible = s.overclockTimer > 0;
      overclockRef.current.rotation.z = s.time * 4;
    }
  });

  return (
    <group ref={rootRef}>
      {/* First-Person 3D Cyber-Katana Viewmodel */}
      <group ref={fpRef} visible={false} scale={[0.72, 0.72, 0.72]}>
        <mesh position={[0.04, -0.1, -0.18]} rotation={[0.5, 0, 0]}>
          <boxGeometry args={[0.14, 0.14, 0.45]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0.04, 0.02, -0.22]}>
          <boxGeometry args={[0.16, 0.04, 0.12]} />
          <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.8} />
        </mesh>
        <mesh position={[0, 0.48, 0.25]} rotation={[-0.35, 0, 0]}>
          <boxGeometry args={[0.05, 1.25, 0.08]} />
          <meshStandardMaterial color="#e0f9ff" emissive="#22d3ee" emissiveIntensity={3.2} />
        </mesh>
      </group>

      <group ref={bodyRef}>
      {/* Left & Right legs + blue-lit Gravity Boots */}
      <mesh ref={leftLegRef} position={[-0.18, 0.44, 0]} castShadow>
        <boxGeometry args={[0.2, 0.72, 0.22]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} />
      </mesh>
      <mesh ref={rightLegRef} position={[0.18, 0.44, 0]} castShadow>
        <boxGeometry args={[0.2, 0.72, 0.22]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} />
      </mesh>
      {/* Glowing gravity-boot soles */}
      <mesh position={[-0.18, 0.05, 0]}>
        <boxGeometry args={[0.22, 0.09, 0.28]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.8} />
      </mesh>
      <mesh position={[0.18, 0.05, 0]}>
        <boxGeometry args={[0.22, 0.09, 0.28]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.8} />
      </mesh>

      {/* Matte-black tactical cyberpunk trench coat + carbon-fiber chest armor */}
      <mesh position={[0, 0.96, 0]} castShadow>
        <boxGeometry args={[0.58, 0.78, 0.34]} />
        <meshStandardMaterial color="#0c1118" roughness={0.45} metalness={0.55} />
      </mesh>
      {/* Coat flared skirt tail */}
      <mesh position={[0, 0.56, -0.14]} rotation={[0.22, 0, 0]}>
        <boxGeometry args={[0.54, 0.52, 0.14]} />
        <meshStandardMaterial color="#0b1017" roughness={0.5} />
      </mesh>
      {/* Glowing cyan neon circuit seams along coat front */}
      <mesh position={[0, 1.0, 0.18]}>
        <boxGeometry args={[0.05, 0.62, 0.02]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.8} />
      </mesh>
      <mesh position={[-0.22, 1.08, 0.18]}>
        <boxGeometry args={[0.04, 0.45, 0.02]} />
        <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={2.4} />
      </mesh>
      <mesh position={[0.22, 1.08, 0.18]}>
        <boxGeometry args={[0.04, 0.45, 0.02]} />
        <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={2.4} />
      </mesh>

      {/* High collar with cyan interior illumination */}
      <mesh position={[0, 1.38, -0.02]}>
        <cylinderGeometry args={[0.26, 0.3, 0.18, 8]} />
        <meshStandardMaterial color="#0e1621" emissive="#0891b2" emissiveIntensity={0.9} />
      </mesh>

      {/* South Asian head + short messy dark hair + glowing holo gauntlet */}
      <mesh position={[0, 1.56, 0]} castShadow>
        <sphereGeometry args={[0.23, 14, 14]} />
        <meshStandardMaterial color="#b97f54" roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.66, -0.03]}>
        <sphereGeometry args={[0.24, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
        <meshStandardMaterial color="#15181e" roughness={0.85} />
      </mesh>

      {/* Right arm + glowing cyan holographic wrist display */}
      <mesh position={[0.38, 1.02, 0.12]} rotation={[0.4, 0, -0.15]}>
        <boxGeometry args={[0.16, 0.52, 0.16]} />
        <meshStandardMaterial color="#111827" roughness={0.5} />
      </mesh>
      <mesh position={[0.42, 0.88, 0.28]}>
        <boxGeometry args={[0.18, 0.08, 0.14]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={3.2} />
      </mesh>

      {/* Diagonal Cyber-Katana strapped across back */}
      <group position={[0, 1.08, -0.22]} rotation={[0, 0, 0.65]}>
        <mesh>
          <boxGeometry args={[0.07, 1.4, 0.05]} />
          <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0.04, 0, 0]}>
          <boxGeometry args={[0.025, 1.25, 0.04]} />
          <meshStandardMaterial color="#e0f9ff" emissive="#22d3ee" emissiveIntensity={3.4} />
        </mesh>
      </group>

      {/* Cyber-Katana plasma slash crescent arc */}
      <mesh ref={slashRef} position={[0, 1.0, 0.72]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[1.15, 0.11, 8, 22, Math.PI * 1.1]} />
        <meshStandardMaterial color="#e0f9ff" emissive="#22d3ee" emissiveIntensity={4.0} transparent opacity={0.9} />
      </mesh>

      {/* Plasma Parry shield dome */}
      <mesh ref={parryRef} position={[0, 1.0, 0.35]} visible={false}>
        <sphereGeometry args={[1.05, 16, 14]} />
        <meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.65} />
      </mesh>

      {/* Overclock time-dilation ring */}
      <mesh ref={overclockRef} position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[1.1, 1.32, 32]} />
        <meshBasicMaterial color="#67e8f9" transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>

      <pointLight position={[0, 1.2, 0.5]} color="#22d3ee" intensity={2.2} distance={5} />
      </group>
    </group>
  );
};
