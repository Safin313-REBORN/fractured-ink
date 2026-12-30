import React, { useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  applyRayanCyberpunkPBR,
  cloneAndNormalizeGLB,
  DRACO_PATH,
  MODEL_PATHS,
} from '../core/ModelUtils';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

/**
 * Builds a sleek sculpted Cyber-Katana (real-world ~1.05m total length)
 * with curved tapered steel blade, cyan plasma edge, tsuba guard, and tactical hilt.
 */
function buildCyberKatana(scaleCompensate = 1): THREE.Group {
  const katana = new THREE.Group();
  katana.scale.setScalar(scaleCompensate);

  // Curved katana blade profile via ExtrudeGeometry
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.036, 0);
  bladeShape.quadraticCurveTo(0.048, 0.45, 0.024, 0.86);
  bladeShape.lineTo(0.002, 0.94); // kissaki tip
  bladeShape.quadraticCurveTo(0.012, 0.45, -0.004, 0);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  bladeGeo.translate(-0.015, 0.04, -0.006);

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.94,
    roughness: 0.16,
  });
  const blade = new THREE.Mesh(bladeGeo, steelMat);
  blade.castShadow = true;
  katana.add(blade);

  // Glowing cyan plasma cutting edge along blade spine
  const edgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.022, 0.05, 0),
    new THREE.Vector3(0.034, 0.44, 0),
    new THREE.Vector3(0.011, 0.86, 0),
    new THREE.Vector3(-0.013, 0.94, 0),
  ]);
  const edgeGeo = new THREE.TubeGeometry(edgeCurve, 20, 0.016, 6, false);
  const plasmaMat = new THREE.MeshStandardMaterial({
    color: '#e0f9ff',
    emissive: '#22d3ee',
    emissiveIntensity: 4.2,
    toneMapped: false,
  });
  katana.add(new THREE.Mesh(edgeGeo, plasmaMat));

  // Tsuba cross-guard
  const guardGeo = new THREE.BoxGeometry(0.11, 0.02, 0.06);
  const guard = new THREE.Mesh(guardGeo, new THREE.MeshStandardMaterial({
    color: '#1e293b',
    emissive: '#06b6d4',
    emissiveIntensity: 1.2,
    metalness: 0.9,
    roughness: 0.25,
  }));
  guard.position.set(0.002, 0.03, 0);
  katana.add(guard);

  // Tactical wrapped hilt
  const hiltGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.24, 10);
  const hilt = new THREE.Mesh(hiltGeo, new THREE.MeshStandardMaterial({
    color: '#090d14',
    roughness: 0.72,
    metalness: 0.35,
  }));
  hilt.position.set(0.002, -0.1, 0);
  katana.add(hilt);

  // Pommel cyan beacon
  const pommel = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.022, 0),
    new THREE.MeshStandardMaterial({ color: '#67e8f9', emissive: '#22d3ee', emissiveIntensity: 2.6, toneMapped: false })
  );
  pommel.position.set(0.002, -0.23, 0);
  katana.add(pommel);

  return katana;
}

/**
 * Rayan // The Architect (SCIFI Persona)
 * Real-scale 1.80m rigged humanoid GLB with cyberpunk matte-black & cyan PBR styling,
 * skeletal Idle/Walk/Run animation crossfading, bone-attached Cyber-Katana, and FP viewmodel.
 */
export const RayanController: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const cameraMode = usePhaseShiftStore((s) => s.cameraMode);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const modelHostRef = useRef<THREE.Group>(null);
  const fpRef = useRef<THREE.Group>(null);
  const slashRef = useRef<THREE.Mesh>(null);
  const parryRef = useRef<THREE.Mesh>(null);
  const overclockRef = useRef<THREE.Mesh>(null);
  const currentClipRef = useRef<string>('');
  const katanaRef = useRef<THREE.Group | null>(null);
  const katanaBuilt = useMemo(() => buildCyberKatana(1.08), []);

  const gltf = useGLTF(MODEL_PATHS.rayan, DRACO_PATH);
  const norm = useMemo(() => {
    const res = cloneAndNormalizeGLB(gltf.scene, 1.80, Math.PI);
    applyRayanCyberpunkPBR(res.root);
    return res;
  }, [gltf.scene]);

  const fpKatana = useMemo(() => buildCyberKatana(0.88), []);
  const { actions, names } = useAnimations(gltf.animations, modelHostRef);

  // Keep katana ref synced to prominently visible world-scale Cyber-Katana on Rayan's body
  useEffect(() => {
    katanaRef.current = katanaBuilt;
    return () => {
      katanaRef.current = null;
    };
  }, [katanaBuilt]);

  // Start Idle clip cleanly once actions mount
  useEffect(() => {
    const idleName = names.find((n) => /idle/i.test(n)) || names[0];
    if (idleName && actions[idleName]) {
      actions[idleName]!.reset().fadeIn(0.15).play();
      currentClipRef.current = idleName;
    }
    return () => {
      Object.values(actions).forEach((a) => a?.stop());
    };
  }, [actions, names]);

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
    }

    // Drive skeletal animation state machine with smooth crossfading
    const hSpd = Math.hypot(s.vel.x, s.vel.z);
    let desiredKey = 'Idle';
    if (!s.grounded) {
      desiredKey = 'Run';
    } else if (hSpd > 6.5) {
      desiredKey = 'Run';
    } else if (hSpd > 0.65) {
      desiredKey = 'Walk';
    }
    const targetName =
      names.find((n) => n.toLowerCase() === desiredKey.toLowerCase()) ||
      names.find((n) => n.toLowerCase().includes(desiredKey.toLowerCase())) ||
      names[0];

    if (targetName && actions[targetName]) {
      if (currentClipRef.current !== targetName) {
        const prev = actions[currentClipRef.current];
        const next = actions[targetName]!;
        if (prev) prev.fadeOut(0.16);
        next.reset().fadeIn(0.16).play();
        currentClipRef.current = targetName;
      }
      const curAction = actions[targetName]!;
      if (!s.grounded) {
        curAction.timeScale = 0.25;
      } else if (desiredKey === 'Run') {
        curAction.timeScale = THREE.MathUtils.clamp(hSpd / 8.5, 0.85, 1.55);
      } else if (desiredKey === 'Walk') {
        curAction.timeScale = THREE.MathUtils.clamp(hSpd / 4.2, 0.75, 1.35);
      } else {
        curAction.timeScale = 1.0;
      }
    }

    // Dynamic weapon swing rotation when attacking
    if (katanaRef.current) {
      if (s.slashTimer > 0) {
        const prog = (0.24 - s.slashTimer) / 0.24;
        katanaRef.current.rotation.x = Math.PI * 0.15 + prog * 1.6;
        katanaRef.current.rotation.z = -1.1 + prog * 2.2;
      } else {
        katanaRef.current.rotation.x = Math.PI * 0.42;
        katanaRef.current.rotation.z = -0.35;
      }
    }

    if (fpRef.current) {
      fpRef.current.visible = isFP;
      const sway = Math.sin(s.time * 2.4) * 0.02;
      const slashAng = s.slashTimer > 0 ? -0.95 + (0.24 - s.slashTimer) * 5.2 : 0;
      const parryAng = s.parryTimer > 0 ? 1.05 : 0;
      fpRef.current.position.set(-0.56, 1.15 + sway, 0.92);
      fpRef.current.rotation.set(0.18 + slashAng * 0.5, 0.28 + slashAng * 0.55, -0.25 + parryAng);
    }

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
      {/* First-Person Sculpted Cyber-Katana Viewmodel */}
      <group ref={fpRef} visible={false}>
        <primitive object={fpKatana} />
      </group>

      {/* Real-scale 1.80m rigged humanoid GLB */}
      <group ref={bodyRef}>
        <group ref={modelHostRef}>
          <primitive object={norm.wrapper} />
        </group>

        {/* Prominent glowing Cyber-Katana held ready at right side (swings forward on slash!) */}
        <group position={[0.46, 0.96, 0.34]} rotation={[0.32, 0.14, -0.34]}>
          <primitive object={katanaBuilt} />
        </group>
        {/* Front tactical rim light so Rayan's dark armor & cyan accents pop */}
        <pointLight position={[0.2, 1.35, 1.4]} color="#bae6fd" intensity={2.6} distance={4.8} />

        {/* Cyber-Katana plasma slash crescent arc */}
        <mesh ref={slashRef} position={[0, 1.05, 0.78]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <torusGeometry args={[1.2, 0.09, 8, 28, Math.PI * 1.15]} />
          <meshStandardMaterial
            color="#e0f9ff"
            emissive="#22d3ee"
            emissiveIntensity={3.6}
            transparent
            opacity={0.92}
            toneMapped={false}
          />
        </mesh>

        {/* Plasma Parry holographic shield dome */}
        <mesh ref={parryRef} position={[0, 1.0, 0.35]} visible={false}>
          <sphereGeometry args={[1.08, 18, 16]} />
          <meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.62} />
        </mesh>

        {/* Overclock time-dilation ring */}
        <mesh ref={overclockRef} position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[1.15, 1.38, 36]} />
          <meshBasicMaterial color="#67e8f9" transparent opacity={0.78} side={THREE.DoubleSide} />
        </mesh>

        <pointLight position={[0, 1.35, 0.6]} color="#22d3ee" intensity={2.4} distance={6} />
      </group>
    </group>
  );
};
