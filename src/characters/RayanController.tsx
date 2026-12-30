import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HumanoidLocomotion } from '../core/HumanoidLocomotion';
import {
  applyRayanCyberpunkPBR,
  cloneAndNormalizeGLB,
  DRACO_PATH,
  MODEL_PATHS,
} from '../core/ModelUtils';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';
import { WeaponFollowThrough } from '../core/WeaponFollowThrough';
import { ClothSimMesh } from './ClothSimMesh';

// Pre-allocated scratch math objects (ZERO per-frame GC allocations)
const _targetEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _targetQuat = new THREE.Quaternion();

/**
 * Builds a sleek sculpted Cyber-Katana (real-world ~1.05m total length)
 * with curved tapered steel blade, cyan plasma edge, tsuba guard, and tactical hilt.
 */
function buildCyberKatana(scaleCompensate = 1): THREE.Group {
  const katana = new THREE.Group();
  katana.scale.setScalar(scaleCompensate);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.038, 0);
  bladeShape.quadraticCurveTo(0.05, 0.45, 0.026, 0.86);
  bladeShape.lineTo(0.002, 0.96);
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

  const edgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.022, 0.05, 0),
    new THREE.Vector3(0.035, 0.44, 0),
    new THREE.Vector3(0.012, 0.86, 0),
    new THREE.Vector3(-0.013, 0.96, 0),
  ]);
  const edgeGeo = new THREE.TubeGeometry(edgeCurve, 20, 0.016, 6, false);
  const plasmaMat = new THREE.MeshStandardMaterial({
    color: '#e0f9ff',
    emissive: '#22d3ee',
    emissiveIntensity: 4.2,
    toneMapped: false,
  });
  katana.add(new THREE.Mesh(edgeGeo, plasmaMat));

  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.02, 0.06),
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: '#06b6d4',
      emissiveIntensity: 1.2,
      metalness: 0.9,
      roughness: 0.25,
    })
  );
  guard.position.set(0.002, 0.03, 0);
  katana.add(guard);

  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.018, 0.24, 10),
    new THREE.MeshStandardMaterial({ color: '#090d14', roughness: 0.72, metalness: 0.35 })
  );
  hilt.position.set(0.002, -0.1, 0);
  katana.add(hilt);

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
 * Real-scale 1.80m rigged Mixamo humanoid GLB with full HumanoidLocomotion
 * (0.20s crossfading, anti-foot-sliding speed scale, Jump/Fall/Land/Lean/Bank kinematics),
 * smooth quaternion.slerp turning, Cyber-Katana, and FP viewmodel.
 */
export const RayanController: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const cameraMode = usePhaseShiftStore((s) => s.cameraMode);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const acroRef = useRef<THREE.Group>(null);
  const clothRef = useRef<THREE.Group>(null);
  const fpRef = useRef<THREE.Group>(null);
  const slashRef = useRef<THREE.Mesh>(null);
  const parryRef = useRef<THREE.Mesh>(null);
  const overclockRef = useRef<THREE.Mesh>(null);
  const wasActiveRef = useRef(false);

  const gltf = useGLTF(MODEL_PATHS.rayan, DRACO_PATH);
  const norm = useMemo(() => {
    const res = cloneAndNormalizeGLB(gltf.scene, 1.80, Math.PI);
    applyRayanCyberpunkPBR(res.root);
    return res;
  }, [gltf.scene]);

  const locomotion = useMemo(
    () =>
      new HumanoidLocomotion(norm.root, gltf.animations, {
        walkRefSpeed: 2.7,
        runRefSpeed: 6.8,
        blendSec: 0.2,
        hipsDipScale: 1.0,
      }),
    [norm.root, gltf.animations]
  );

  const katanaBuilt = useMemo(() => buildCyberKatana(1.08), []);
  const fpKatana = useMemo(() => buildCyberKatana(0.88), []);
  const bladeSpring = useMemo(() => new WeaponFollowThrough(165, 14.5), []);

  useEffect(() => {
    return () => {
      locomotion.dispose();
    };
  }, [locomotion]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const s = physicsState;
    const simDt = s.simDt;
    if (!rootRef.current) return;
    const active = reality === 'SCIFI' || reality === 'SYNC';
    rootRef.current.visible = active;
    if (clothRef.current) clothRef.current.visible = active && cameraMode !== 'firstperson';

    locomotion.update(simDt, active, true, true);
    if (!active) {
      wasActiveRef.current = false;
      return;
    }

    rootRef.current.position.set(s.pos.x, s.pos.y, s.pos.z);
    _targetEuler.set(0, s.facingYaw, s.gravityInverted ? Math.PI : 0, 'YXZ');
    _targetQuat.setFromEuler(_targetEuler);

    if (!wasActiveRef.current) {
      // Snap immediately on Phase-Shift frame so character never spins from stale rotation
      rootRef.current.quaternion.copy(_targetQuat);
      bladeSpring.reset(0.28, 0, -0.34);
      wasActiveRef.current = true;
    } else if (simDt > 0) {
      rootRef.current.quaternion.slerp(_targetQuat, 1 - Math.exp(-13 * simDt));
    }

    const isFP = cameraMode === 'firstperson';
    if (bodyRef.current) bodyRef.current.visible = !isFP;

    // Apply acrobatic aerial flip / combat roll / spin-finisher root motion cleanly
    if (acroRef.current) {
      acroRef.current.position.y = 0.9 + locomotion.rootOffsetY;
      acroRef.current.rotation.set(locomotion.rootPitch, locomotion.rootYawSpin, 0);
    }

    // Pillar 3: Damped spring-mass follow-through on the Cyber-Katana (body turns first, blade lags & settles!)
    const hSpd = Math.hypot(s.vel.x, s.vel.z);
    let tgtP = 0.28;
    let tgtY = 0.0;
    let tgtR = -0.34;
    if (s.slashTimer > 0) {
      const prog = (0.24 - s.slashTimer) / 0.24;
      if (s.slashCombo === 1) {
        tgtP = 1.45 - prog * 1.95;
        tgtR = 0.95 - prog * 2.1;
      } else {
        tgtP = Math.PI * 0.12 + prog * 1.65;
        tgtR = -1.1 + prog * 2.2;
      }
      tgtY = (prog - 0.5) * 0.85;
    } else if (s.parryTimer > 0) {
      tgtP = 0.62;
      tgtY = 0.45;
      tgtR = 0.82;
    }
    const lag = bladeSpring.step(simDt, tgtP, tgtY, tgtR, s.turnRate, hSpd, s.slashTimer, s.slashCombo);
    katanaBuilt.rotation.set(lag.pitch, lag.yaw, lag.roll);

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
      slashRef.current.rotation.z = (0.24 - s.slashTimer) * 8 * (s.slashCombo === 1 ? -1 : 1);
    }
    if (parryRef.current) parryRef.current.visible = s.parryTimer > 0;
    if (overclockRef.current) {
      overclockRef.current.visible = s.overclockTimer > 0;
      overclockRef.current.rotation.z = s.time * 4;
    }
    void dt;
  });

  return (
    <>
      {/* World-space Verlet Cloth Physics (tailored coat tails + cyan hem trim, clears deck cleanly!) */}
      <group ref={clothRef} visible={reality === 'SCIFI' || reality === 'SYNC'}>
        <ClothSimMesh
          anchorOffset={[-0.14, 0.96, -0.18]}
          widthTop={0.20}
          widthBot={0.30}
          length={0.56}
          color="#1e2d40"
          emissive="#0c4a6e"
          emissiveIntensity={0.42}
          roughness={0.52}
          metalness={0.38}
          trimColor="#22d3ee"
          biasX={-0.08}
          biasZ={-0.22}
        />
        <ClothSimMesh
          anchorOffset={[0.14, 0.96, -0.18]}
          widthTop={0.20}
          widthBot={0.30}
          length={0.56}
          color="#1e2d40"
          emissive="#0c4a6e"
          emissiveIntensity={0.42}
          roughness={0.52}
          metalness={0.38}
          trimColor="#22d3ee"
          biasX={0.08}
          biasZ={-0.22}
        />
        <ClothSimMesh
          anchorOffset={[-0.16, 1.44, -0.15]}
          widthTop={0.08}
          widthBot={0.10}
          length={0.42}
          color="#15324a"
          emissive="#0891b2"
          emissiveIntensity={0.35}
          trimColor="#38e8ff"
          biasX={-0.14}
          biasZ={-0.24}
        />
      </group>

      <group ref={rootRef}>
        {/* First-Person Sculpted Cyber-Katana Viewmodel */}
        <group ref={fpRef} visible={false}>
          <primitive object={fpKatana} />
        </group>

        {/* Real-scale 1.80m rigged humanoid GLB with acrobatic flip/roll pivot */}
        <group ref={bodyRef}>
          <group ref={acroRef} position={[0, 0.9, 0]}>
            <group position={[0, -0.9, 0]}>
              <primitive object={norm.wrapper} />

              {/* Prominent glowing Cyber-Katana driven by spring-mass follow-through */}
              <group position={[0.46, 0.96, 0.34]} rotation={[0.04, 0.14, 0]}>
                <primitive object={katanaBuilt} />
              </group>
            </group>
          </group>

          {/* Front tactical fill light so Rayan's armor & cyan accents pop */}
          <pointLight position={[0.2, 1.35, 1.4]} color="#bae6fd" intensity={3.2} distance={5.2} />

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
    </>
  );
};
