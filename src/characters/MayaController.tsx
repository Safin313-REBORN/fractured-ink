import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

/**
 * Maya // The Memory-AI (FANTASY Persona) — Exact match to Section 2:
 * Moss-green woven tunic, warm amber-ochre sash, leather bodice, dark braids with leaves & golden trinket,
 * carved twisting wooden Spirit Staff with emerald-gold crystal core, plus Wolf Dash & Hawk Glide morphs!
 */
export const MayaController: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const cameraMode = usePhaseShiftStore((s) => s.cameraMode);
  const rootRef = useRef<THREE.Group>(null);
  const fpRef = useRef<THREE.Group>(null);
  const humanRef = useRef<THREE.Group>(null);
  const wolfRef = useRef<THREE.Group>(null);
  const wingsRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const staffOrbRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const s = physicsState;
    if (!rootRef.current) return;
    const active = reality === 'FANTASY';
    rootRef.current.visible = active;
    if (!active) return;

    rootRef.current.position.set(s.pos.x, s.pos.y, s.pos.z);
    rootRef.current.rotation.y = s.facingYaw;

    const isWolf = s.wolfTimer > 0;
    const isFP = cameraMode === 'firstperson';
    if (humanRef.current) {
      humanRef.current.visible = !isWolf && !isFP;
      humanRef.current.position.y = s.grounded ? Math.abs(Math.sin(s.walkCycle)) * 0.08 : Math.sin(s.time * 2.8) * 0.025;
    }
    if (fpRef.current) {
      fpRef.current.visible = isFP && !isWolf;
      const castThrust = s.slashTimer > 0 ? 0.45 : 0;
      fpRef.current.position.set(-0.58, 0.88 + Math.sin(s.time * 2.4) * 0.02, 1.02 + castThrust);
      fpRef.current.rotation.set(0.28 + castThrust * 0.45, 0.24, -0.18);
    }
    if (wolfRef.current) {
      wolfRef.current.visible = isWolf;
    }
    if (wingsRef.current) {
      wingsRef.current.visible = s.hawkActive && !isWolf;
      const flap = Math.sin(s.time * 16) * 0.35;
      wingsRef.current.rotation.x = flap * 0.25;
      if (wingsRef.current.children[0]) wingsRef.current.children[0].rotation.z = 0.2 + flap;
      if (wingsRef.current.children[1]) wingsRef.current.children[1].rotation.z = -0.2 - flap;
    }
    if (shieldRef.current) {
      shieldRef.current.visible = s.shieldActive;
    }
    if (staffOrbRef.current) {
      const p = 1 + Math.sin(s.time * 7) * 0.16;
      staffOrbRef.current.scale.set(p, p, p);
    }
  });

  return (
    <group ref={rootRef}>
      {/* First-Person 3D Spirit Staff Viewmodel */}
      <group ref={fpRef} visible={false} scale={[0.68, 0.68, 0.68]}>
        <mesh position={[0.04, -0.1, -0.16]} rotation={[0.45, 0, 0]}>
          <boxGeometry args={[0.13, 0.13, 0.42]} />
          <meshStandardMaterial color="#6b4226" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.25, 0.15]} rotation={[-0.25, 0, 0]}>
          <cylinderGeometry args={[0.038, 0.048, 1.5, 8]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.96, 0.34]}>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={2.8} />
        </mesh>
        <mesh position={[0, 0.96, 0.34]} rotation={[0.6, 0.4, 0]}>
          <torusGeometry args={[0.24, 0.03, 8, 18]} />
          <meshStandardMaterial color="#fde68a" emissive="#f5b942" emissiveIntensity={2.4} />
        </mesh>
      </group>

      {/* Standard Maya Avatar */}
      <group ref={humanRef}>
        {/* Legs & laced leather boots */}
        <mesh position={[-0.16, 0.36, 0]} castShadow>
          <boxGeometry args={[0.16, 0.56, 0.16]} />
          <meshStandardMaterial color="#cbd5c0" roughness={0.9} />
        </mesh>
        <mesh position={[0.16, 0.36, 0]} castShadow>
          <boxGeometry args={[0.16, 0.56, 0.16]} />
          <meshStandardMaterial color="#cbd5c0" roughness={0.9} />
        </mesh>
        <mesh position={[-0.16, 0.08, 0.02]}>
          <boxGeometry args={[0.18, 0.18, 0.24]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.85} />
        </mesh>
        <mesh position={[0.16, 0.08, 0.02]}>
          <boxGeometry args={[0.18, 0.18, 0.24]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.85} />
        </mesh>

        {/* Moss-green woven tunic */}
        <mesh position={[0, 0.88, 0]} castShadow>
          <coneGeometry args={[0.42, 0.86, 8]} />
          <meshStandardMaterial color="#1f5c45" roughness={0.82} />
        </mesh>
        {/* Stitched leather bodice */}
        <mesh position={[0, 1.02, 0.02]}>
          <boxGeometry args={[0.44, 0.42, 0.28]} />
          <meshStandardMaterial color="#6b4226" roughness={0.85} />
        </mesh>
        {/* Warm amber-ochre draped sash */}
        <mesh position={[0, 0.84, 0.15]} rotation={[0, 0, -0.35]}>
          <boxGeometry args={[0.56, 0.14, 0.08]} />
          <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.45} />
        </mesh>

        {/* Warm South Asian head, dark braid & golden head-trinket */}
        <mesh position={[0, 1.48, 0]} castShadow>
          <sphereGeometry args={[0.22, 14, 14]} />
          <meshStandardMaterial color="#c88c60" roughness={0.68} />
        </mesh>
        <mesh position={[0, 1.56, -0.02]}>
          <sphereGeometry args={[0.23, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
          <meshStandardMaterial color="#1b1411" roughness={0.88} />
        </mesh>
        {/* Golden head-trinket */}
        <mesh position={[0, 1.62, 0.21]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={2.8} />
        </mesh>
        {/* Braids + green leaf accent */}
        <mesh position={[-0.18, 1.15, -0.14]} rotation={[0.2, 0, 0.15]}>
          <cylinderGeometry args={[0.045, 0.03, 0.62, 6]} />
          <meshStandardMaterial color="#1b1411" />
        </mesh>
        <mesh position={[0.18, 1.15, -0.14]} rotation={[0.2, 0, -0.15]}>
          <cylinderGeometry args={[0.045, 0.03, 0.62, 6]} />
          <meshStandardMaterial color="#1b1411" />
        </mesh>

        {/* Carved twisting wooden Spirit Staff with emerald-gold crystal core */}
        <group position={[0.42, 0.92, 0.22]} rotation={[0.18, 0, -0.12]}>
          <mesh>
            <cylinderGeometry args={[0.04, 0.05, 1.85, 8]} />
            <meshStandardMaterial color="#5c3a21" roughness={0.88} />
          </mesh>
          <mesh ref={staffOrbRef} position={[0, 1.0, 0]}>
            <octahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.8} />
          </mesh>
          <mesh position={[0, 1.0, 0]} rotation={[0.6, 0.5, 0]}>
            <torusGeometry args={[0.26, 0.035, 8, 16]} />
            <meshStandardMaterial color="#f5b942" emissive="#d97706" emissiveIntensity={1.6} />
          </mesh>
        </group>
      </group>

      {/* Ethereal Wolf Dash Form */}
      <group ref={wolfRef} visible={false} position={[0, 0.55, 0]}>
        <mesh scale={[0.7, 0.55, 1.4]}>
          <sphereGeometry args={[0.62, 12, 10]} />
          <meshStandardMaterial color="#a7f3d0" emissive="#34d399" emissiveIntensity={2.8} transparent opacity={0.85} />
        </mesh>
        <mesh position={[0, 0.22, 0.85]} scale={[0.5, 0.45, 0.65]}>
          <coneGeometry args={[0.55, 1.1, 6]} />
          <meshStandardMaterial color="#fef3c7" emissive="#f5b942" emissiveIntensity={3.0} transparent opacity={0.9} />
        </mesh>
      </group>

      {/* Ethereal Hawk Glide Wings */}
      <group ref={wingsRef} visible={false} position={[0, 1.15, -0.25]}>
        <mesh position={[-1.05, 0.1, 0]}>
          <boxGeometry args={[1.9, 0.08, 0.72]} />
          <meshStandardMaterial color="#34d399" emissive="#f5b942" emissiveIntensity={2.0} transparent opacity={0.82} />
        </mesh>
        <mesh position={[1.05, 0.1, 0]}>
          <boxGeometry args={[1.9, 0.08, 0.72]} />
          <meshStandardMaterial color="#34d399" emissive="#f5b942" emissiveIntensity={2.0} transparent opacity={0.82} />
        </mesh>
      </group>

      {/* Spirit Shield Dome */}
      <mesh ref={shieldRef} visible={false} position={[0, 0.95, 0]}>
        <sphereGeometry args={[1.18, 18, 14]} />
        <meshStandardMaterial
          color="#34d399"
          emissive="#f5b942"
          emissiveIntensity={1.6}
          transparent
          opacity={0.28}
          wireframe
        />
      </mesh>

      <pointLight position={[0.4, 1.5, 0.4]} color="#34d399" intensity={2.4} distance={5.5} />
    </group>
  );
};
