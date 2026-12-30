import React, { useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HumanoidLocomotion } from '../core/HumanoidLocomotion';
import {
  applyMayaFantasyPBR,
  applySpiritFormPBR,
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
 * Builds Maya's sculpted twisting ancient wooden Spirit Staff (~1.68m real-world height)
 * topped with a glowing emerald crystal core & orbiting amber-gold rune ring.
 */
function buildSpiritStaff(scaleCompensate = 1): { group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();
  group.scale.setScalar(scaleCompensate);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.78, 0),
    new THREE.Vector3(-0.025, -0.25, 0.015),
    new THREE.Vector3(0.03, 0.25, -0.015),
    new THREE.Vector3(-0.02, 0.62, 0.02),
    new THREE.Vector3(0.01, 0.78, 0),
  ]);
  const shaft = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, 0.024, 8, false),
    new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.88, metalness: 0.06 })
  );
  shaft.castShadow = true;
  group.add(shaft);

  const vineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.66, -0.04),
    new THREE.Vector3(0.09, 0.78, 0.04),
    new THREE.Vector3(0.0, 0.94, -0.06),
    new THREE.Vector3(-0.1, 0.84, 0.05),
    new THREE.Vector3(0.0, 0.74, 0.0),
  ]);
  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(vineCurve, 24, 0.012, 6, false),
      new THREE.MeshStandardMaterial({ color: '#84cc16', emissive: '#10b981', emissiveIntensity: 0.65, roughness: 0.6 })
    )
  );

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.115, 0),
    new THREE.MeshStandardMaterial({ color: '#6ee7b7', emissive: '#10b981', emissiveIntensity: 2.8, toneMapped: false })
  );
  orb.position.set(0, 0.9, 0);
  group.add(orb);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.018, 8, 22),
    new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f5b942', emissiveIntensity: 2.4, toneMapped: false })
  );
  ring.position.set(0, 0.9, 0);
  ring.rotation.set(0.6, 0.4, 0);
  group.add(ring);

  return { group, orb, ring };
}

/**
 * Maya // The Memory-AI (FANTASY Persona)
 * Real-scale 1.62m rigged Mixamo humanoid GLB with full HumanoidLocomotion
 * (0.20s crossfading, anti-foot-sliding speed scale, Jump/Fall/Land/Lean/Bank kinematics),
 * smooth quaternion.slerp turning, Spirit Staff, and real GLB Wolf & Hawk morphs!
 */
export const MayaController: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const cameraMode = usePhaseShiftStore((s) => s.cameraMode);

  const rootRef = useRef<THREE.Group>(null);
  const humanRef = useRef<THREE.Group>(null);
  const acroRef = useRef<THREE.Group>(null);
  const clothRef = useRef<THREE.Group>(null);
  const wolfRef = useRef<THREE.Group>(null);
  const wolfHostRef = useRef<THREE.Group>(null);
  const hawkRef = useRef<THREE.Group>(null);
  const hawkHostRef = useRef<THREE.Group>(null);
  const fpRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const wasActiveRef = useRef(false);

  const mayaGltf = useGLTF(MODEL_PATHS.maya, DRACO_PATH);
  const wolfGltf = useGLTF(MODEL_PATHS.wolf, DRACO_PATH);
  const hawkGltf = useGLTF(MODEL_PATHS.hawk, DRACO_PATH);

  const mayaNorm = useMemo(() => {
    const res = cloneAndNormalizeGLB(mayaGltf.scene, 1.62, 0);
    applyMayaFantasyPBR(res.root);
    return res;
  }, [mayaGltf.scene]);

  const locomotion = useMemo(
    () =>
      new HumanoidLocomotion(mayaNorm.root, mayaGltf.animations, {
        walkRefSpeed: 2.4,
        runRefSpeed: 6.4,
        blendSec: 0.2,
        hipsDipScale: 0.92,
      }),
    [mayaNorm.root, mayaGltf.animations]
  );

  const wolfNorm = useMemo(() => {
    const res = cloneAndNormalizeGLB(wolfGltf.scene, 0.96, 0);
    applySpiritFormPBR(res.root, '#a7f3d0', '#10b981', 0.88);
    return res;
  }, [wolfGltf.scene]);

  const hawkNorm = useMemo(() => {
    // Use hawkGltf.scene directly so unnamed-node UUID animation tracks stay 100% bound (0 warnings!)
    const cloned = hawkGltf.scene;
    cloned.rotation.set(0, Math.PI, 0);
    cloned.position.set(0, 0, 0);
    cloned.scale.set(1, 1, 1);
    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(0.001, size.x, size.y, size.z);
    const scale = 1.75 / maxDim;
    cloned.scale.setScalar(scale);
    cloned.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    applySpiritFormPBR(cloned, '#fef3c7', '#34d399', 0.88);
    const wrapper = new THREE.Group();
    wrapper.add(cloned);
    return { wrapper, root: cloned, scale, size };
  }, [hawkGltf.scene]);

  const worldStaff = useMemo(() => buildSpiritStaff(1.06), []);
  const fpStaff = useMemo(() => buildSpiritStaff(0.76), []);
  const staffSpring = useMemo(() => new WeaponFollowThrough(135, 13.0), []);

  const { actions: wolfActions, names: wolfNames } = useAnimations(wolfGltf.animations, wolfHostRef);
  const { actions: hawkActions, names: hawkNames } = useAnimations(hawkGltf.animations, hawkHostRef);

  useEffect(() => {
    const wolfRun = wolfNames.find((n) => /run/i.test(n)) || wolfNames[0];
    if (wolfRun && wolfActions[wolfRun]) {
      wolfActions[wolfRun]!.reset().play();
      wolfActions[wolfRun]!.timeScale = 1.45;
    }
    const hawkFly = hawkNames[0];
    if (hawkFly && hawkActions[hawkFly]) {
      hawkActions[hawkFly]!.reset().play();
      hawkActions[hawkFly]!.timeScale = 1.8;
    }
    return () => {
      locomotion.dispose();
      Object.values(wolfActions).forEach((a) => a?.stop());
      Object.values(hawkActions).forEach((a) => a?.stop());
    };
  }, [locomotion, wolfActions, wolfNames, hawkActions, hawkNames]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const s = physicsState;
    const simDt = s.simDt;
    if (!rootRef.current) return;
    const active = reality === 'FANTASY';
    rootRef.current.visible = active;

    const isWolf = s.wolfTimer > 0;
    if (clothRef.current) clothRef.current.visible = active && !isWolf && cameraMode !== 'firstperson';
    locomotion.update(simDt, active && !isWolf, true, false);
    if (!active) {
      wasActiveRef.current = false;
      return;
    }

    rootRef.current.position.set(s.pos.x, s.pos.y, s.pos.z);
    _targetEuler.set(0, s.facingYaw, 0, 'YXZ');
    _targetQuat.setFromEuler(_targetEuler);
    if (!wasActiveRef.current) {
      rootRef.current.quaternion.copy(_targetQuat);
      staffSpring.reset(0.14, 0, -0.08);
      wasActiveRef.current = true;
    } else if (simDt > 0) {
      rootRef.current.quaternion.slerp(_targetQuat, 1 - Math.exp(-13 * simDt));
    }

    const isFP = cameraMode === 'firstperson';
    if (humanRef.current) humanRef.current.visible = !isWolf && !isFP;
    if (acroRef.current) {
      acroRef.current.position.y = 0.82 + locomotion.rootOffsetY;
      acroRef.current.rotation.set(locomotion.rootPitch, locomotion.rootYawSpin, 0);
    }

    // Pillar 3: Damped spring-mass follow-through on Maya's Spirit Staff
    const hSpd = Math.hypot(s.vel.x, s.vel.z);
    const staffLag = staffSpring.step(
      simDt,
      s.slashTimer > 0 ? 0.55 : 0.14,
      s.slashTimer > 0 ? -0.35 : 0,
      s.slashTimer > 0 ? 0.42 : -0.08,
      s.turnRate,
      hSpd,
      s.slashTimer,
      s.slashCombo
    );
    worldStaff.group.rotation.set(staffLag.pitch, staffLag.yaw, staffLag.roll);

    if (wolfRef.current) wolfRef.current.visible = isWolf;
    if (hawkRef.current) {
      hawkRef.current.visible = s.hawkActive && !isWolf;
      hawkRef.current.position.y = 1.65 + Math.sin(s.time * 8) * 0.08;
    }

    if (fpRef.current) {
      fpRef.current.visible = isFP && !isWolf;
      const castThrust = s.slashTimer > 0 ? 0.42 : 0;
      fpRef.current.position.set(-0.56, 1.02 + Math.sin(s.time * 2.4) * 0.02, 0.96 + castThrust);
      fpRef.current.rotation.set(0.28 + castThrust * 0.45, 0.24, -0.18);
    }
    if (shieldRef.current) shieldRef.current.visible = s.shieldActive;

    const p = 1 + Math.sin(s.time * 7) * 0.14;
    worldStaff.orb.scale.set(p, p, p);
    worldStaff.ring.rotation.y = s.time * 2.8;
    worldStaff.ring.rotation.x = Math.sin(s.time * 1.9) * 0.5;
    void dt;
  });

  return (
    <>
      {/* World-space Verlet Cloth Physics: Fantasy Traveler Cloak & Flowing Amber Sash */}
      <group ref={clothRef} visible={reality === 'FANTASY'}>
        <ClothSimMesh
          anchorOffset={[0, 1.24, -0.18]}
          widthTop={0.32}
          widthBot={0.50}
          length={0.68}
          color="#247a5c"
          emissive="#047857"
          emissiveIntensity={0.36}
          roughness={0.76}
          metalness={0.06}
          trimColor="#f5b942"
          biasZ={-0.24}
        />
        <ClothSimMesh
          anchorOffset={[-0.14, 1.08, -0.17]}
          widthTop={0.13}
          widthBot={0.18}
          length={0.56}
          color="#d97706"
          emissive="#b45309"
          emissiveIntensity={0.38}
          roughness={0.70}
          metalness={0.08}
          biasX={-0.12}
          biasZ={-0.22}
        />
      </group>

      <group ref={rootRef}>
        {/* First-Person Sculpted Spirit Staff Viewmodel */}
        <group ref={fpRef} visible={false}>
          <primitive object={fpStaff.group} />
        </group>

        {/* Real-scale 1.62m rigged humanoid GLB + iconic golden circlet, braid, mantle & Spirit Staff */}
        <group ref={humanRef}>
          <group ref={acroRef} position={[0, 0.82, 0]}>
            <group position={[0, -0.82, 0]}>
              <primitive object={mayaNorm.wrapper} />

              <mesh position={[0, 1.56, 0.0]} rotation={[Math.PI * 0.48, 0, 0]}>
                <torusGeometry args={[0.135, 0.016, 8, 22]} />
                <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={2.2} toneMapped={false} />
              </mesh>
              <mesh position={[0, 1.24, -0.18]} rotation={[0.25, 0, 0]}>
                <cylinderGeometry args={[0.045, 0.028, 0.56, 8]} />
                <meshStandardMaterial color="#1a120d" roughness={0.85} />
              </mesh>
              <mesh position={[0, 1.12, 0]} rotation={[0.08, 0, -0.18]}>
                <torusGeometry args={[0.175, 0.036, 8, 20]} />
                <meshStandardMaterial color="#d97706" emissive="#f59e0b" emissiveIntensity={0.42} roughness={0.75} />
              </mesh>
              <group position={[0.30, 0.88, 0.14]} rotation={[0.14, 0, -0.08]}>
                <primitive object={worldStaff.group} />
              </group>
            </group>
          </group>
        </group>

        {/* Real GLB Ethereal Wolf Dash Form */}
        <group ref={wolfRef} visible={false}>
          <group ref={wolfHostRef}>
            <primitive object={wolfNorm.wrapper} />
          </group>
        </group>

        {/* Real GLB Ethereal Hawk Glide Companion */}
        <group ref={hawkRef} visible={false} position={[0, 1.65, -0.2]}>
          <group ref={hawkHostRef}>
            <primitive object={hawkNorm.wrapper} />
          </group>
        </group>

        {/* Spirit Shield Dome */}
        <mesh ref={shieldRef} visible={false} position={[0, 0.92, 0]}>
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

        <pointLight position={[0.4, 1.5, 0.4]} color="#34d399" intensity={2.4} distance={6} />
      </group>
    </>
  );
};
