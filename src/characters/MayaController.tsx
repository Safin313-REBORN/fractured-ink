import React, { useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  applyMayaFantasyPBR,
  applySpiritFormPBR,
  cloneAndNormalizeGLB,
  DRACO_PATH,
  MODEL_PATHS,
} from '../core/ModelUtils';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

/**
 * Builds Maya's sculpted twisting ancient wooden Spirit Staff (~1.68m real-world height)
 * topped with a glowing emerald crystal core & orbiting amber-gold rune ring.
 */
function buildSpiritStaff(scaleCompensate = 1): { group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();
  group.scale.setScalar(scaleCompensate);

  // Naturally curving wooden shaft via TubeGeometry
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.78, 0),
    new THREE.Vector3(-0.025, -0.25, 0.015),
    new THREE.Vector3(0.03, 0.25, -0.015),
    new THREE.Vector3(-0.02, 0.62, 0.02),
    new THREE.Vector3(0.01, 0.78, 0),
  ]);
  const shaftGeo = new THREE.TubeGeometry(curve, 24, 0.024, 8, false);
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#5c3a21',
    roughness: 0.88,
    metalness: 0.06,
  });
  const shaft = new THREE.Mesh(shaftGeo, woodMat);
  shaft.castShadow = true;
  group.add(shaft);

  // Twisting organic golden vine cradle wrapped around crystal crown
  const vineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.66, -0.04),
    new THREE.Vector3(0.09, 0.78, 0.04),
    new THREE.Vector3(0.0, 0.94, -0.06),
    new THREE.Vector3(-0.1, 0.84, 0.05),
    new THREE.Vector3(0.0, 0.74, 0.0),
  ]);
  const vineGeo = new THREE.TubeGeometry(vineCurve, 24, 0.012, 6, false);
  const vineMat = new THREE.MeshStandardMaterial({
    color: '#84cc16',
    emissive: '#10b981',
    emissiveIntensity: 0.65,
    roughness: 0.6,
  });
  group.add(new THREE.Mesh(vineGeo, vineMat));

  // Glowing emerald crystal core
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.115, 0),
    new THREE.MeshStandardMaterial({
      color: '#6ee7b7',
      emissive: '#10b981',
      emissiveIntensity: 2.8,
      toneMapped: false,
    })
  );
  orb.position.set(0, 0.90, 0);
  group.add(orb);

  // Golden floating rune ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.018, 8, 22),
    new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#f5b942',
      emissiveIntensity: 2.4,
      toneMapped: false,
    })
  );
  ring.position.set(0, 0.90, 0);
  ring.rotation.set(0.6, 0.4, 0);
  group.add(ring);

  return { group, orb, ring };
}

/**
 * Maya // The Memory-AI (FANTASY Persona)
 * Real-scale 1.62m rigged humanoid GLB with moss-green & amber-ochre PBR styling,
 * skeletal idle/walk/run crossfading, bone-attached Spirit Staff, plus real GLB
 * Ethereal Wolf (wolf.glb) and Ethereal Hawk (hawk.glb) transformations!
 */
export const MayaController: React.FC = () => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const cameraMode = usePhaseShiftStore((s) => s.cameraMode);

  const rootRef = useRef<THREE.Group>(null);
  const humanRef = useRef<THREE.Group>(null);
  const mayaHostRef = useRef<THREE.Group>(null);
  const wolfRef = useRef<THREE.Group>(null);
  const wolfHostRef = useRef<THREE.Group>(null);
  const hawkRef = useRef<THREE.Group>(null);
  const hawkHostRef = useRef<THREE.Group>(null);
  const fpRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const staffOrbRef = useRef<THREE.Mesh | null>(null);
  const staffRingRef = useRef<THREE.Mesh | null>(null);
  const currentClipRef = useRef<string>('');

  const mayaGltf = useGLTF(MODEL_PATHS.maya, DRACO_PATH);
  const wolfGltf = useGLTF(MODEL_PATHS.wolf, DRACO_PATH);
  const hawkGltf = useGLTF(MODEL_PATHS.hawk, DRACO_PATH);

  const mayaNorm = useMemo(() => {
    const res = cloneAndNormalizeGLB(mayaGltf.scene, 1.62, 0);
    applyMayaFantasyPBR(res.root);
    return res;
  }, [mayaGltf.scene]);

  const wolfNorm = useMemo(() => {
    const res = cloneAndNormalizeGLB(wolfGltf.scene, 0.96, 0);
    applySpiritFormPBR(res.root, '#a7f3d0', '#10b981', 0.88);
    return res;
  }, [wolfGltf.scene]);

  const hawkNorm = useMemo(() => {
    // Use hawkGltf.scene directly so unnamed-node UUID animation tracks stay 100% bound (0 console warnings!)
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

  const { actions: mayaActions, names: mayaNames } = useAnimations(mayaGltf.animations, mayaHostRef);
  const { actions: wolfActions, names: wolfNames } = useAnimations(wolfGltf.animations, wolfHostRef);
  const { actions: hawkActions, names: hawkNames } = useAnimations(hawkGltf.animations, hawkHostRef);

  // Keep refs synced to prominently visible world-scale Spirit Staff beside Maya
  useEffect(() => {
    staffOrbRef.current = worldStaff.orb;
    staffRingRef.current = worldStaff.ring;
    return () => {
      staffOrbRef.current = null;
      staffRingRef.current = null;
    };
  }, [worldStaff]);

  // Start base clips for Maya, Wolf & Hawk
  useEffect(() => {
    const idleName = mayaNames.find((n) => /idle/i.test(n)) || mayaNames[0];
    if (idleName && mayaActions[idleName]) {
      mayaActions[idleName]!.reset().fadeIn(0.15).play();
      currentClipRef.current = idleName;
    }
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
      Object.values(mayaActions).forEach((a) => a?.stop());
      Object.values(wolfActions).forEach((a) => a?.stop());
      Object.values(hawkActions).forEach((a) => a?.stop());
    };
  }, [mayaActions, mayaNames, wolfActions, wolfNames, hawkActions, hawkNames]);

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
    if (humanRef.current) humanRef.current.visible = !isWolf && !isFP;
    if (wolfRef.current) wolfRef.current.visible = isWolf;
    if (hawkRef.current) {
      hawkRef.current.visible = s.hawkActive && !isWolf;
      hawkRef.current.position.y = 1.65 + Math.sin(s.time * 8) * 0.08;
    }

    // Drive Maya's skeletal animation state machine
    if (!isWolf) {
      const hSpd = Math.hypot(s.vel.x, s.vel.z);
      let desired = 'idle';
      if (!s.grounded) {
        desired = 'run';
      } else if (hSpd > 6.5) {
        desired = 'run';
      } else if (hSpd > 0.65) {
        desired = 'walk';
      }
      const targetName =
        mayaNames.find((n) => n.toLowerCase() === desired) ||
        mayaNames.find((n) => n.toLowerCase().includes(desired)) ||
        mayaNames[0];

      if (targetName && mayaActions[targetName]) {
        if (currentClipRef.current !== targetName) {
          const prev = mayaActions[currentClipRef.current];
          const next = mayaActions[targetName]!;
          if (prev) prev.fadeOut(0.16);
          next.reset().fadeIn(0.16).play();
          currentClipRef.current = targetName;
        }
        const act = mayaActions[targetName]!;
        if (!s.grounded) {
          act.timeScale = 0.25;
        } else if (desired === 'run') {
          act.timeScale = THREE.MathUtils.clamp(hSpd / 8.0, 0.85, 1.5);
        } else if (desired === 'walk') {
          act.timeScale = THREE.MathUtils.clamp(hSpd / 4.0, 0.75, 1.3);
        } else {
          act.timeScale = 1.0;
        }
      }
    }

    if (fpRef.current) {
      fpRef.current.visible = isFP && !isWolf;
      const castThrust = s.slashTimer > 0 ? 0.42 : 0;
      fpRef.current.position.set(-0.56, 1.02 + Math.sin(s.time * 2.4) * 0.02, 0.96 + castThrust);
      fpRef.current.rotation.set(0.28 + castThrust * 0.45, 0.24, -0.18);
    }
    if (shieldRef.current) {
      shieldRef.current.visible = s.shieldActive;
    }
    if (staffOrbRef.current) {
      const p = 1 + Math.sin(s.time * 7) * 0.14;
      staffOrbRef.current.scale.set(p, p, p);
    }
    if (staffRingRef.current) {
      staffRingRef.current.rotation.y = s.time * 2.8;
      staffRingRef.current.rotation.x = Math.sin(s.time * 1.9) * 0.5;
    }
  });

  return (
    <group ref={rootRef}>
      {/* First-Person Sculpted Spirit Staff Viewmodel */}
      <group ref={fpRef} visible={false}>
        <primitive object={fpStaff.group} />
      </group>

      {/* Real-scale 1.62m rigged humanoid GLB + iconic golden circlet, flowing scarf & Spirit Staff */}
      <group ref={humanRef}>
        <group ref={mayaHostRef}>
          <primitive object={mayaNorm.wrapper} />
        </group>

        {/* Golden hair circlet & emerald braid accent */}
        <mesh position={[0, 1.56, 0.0]} rotation={[Math.PI * 0.48, 0, 0]}>
          <torusGeometry args={[0.135, 0.016, 8, 22]} />
          <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.24, -0.18]} rotation={[0.25, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.028, 0.56, 8]} />
          <meshStandardMaterial color="#1a120d" roughness={0.85} />
        </mesh>
        {/* Warm amber-ochre traveler sash / draped shoulder mantle */}
        <mesh position={[0, 1.18, 0]} rotation={[0.1, 0, -0.22]}>
          <torusGeometry args={[0.22, 0.042, 8, 20]} />
          <meshStandardMaterial color="#d97706" emissive="#f59e0b" emissiveIntensity={0.45} roughness={0.75} />
        </mesh>
        {/* Prominent glowing Spirit Staff held beside Maya's right hand */}
        <group position={[0.42, 0.90, 0.22]} rotation={[0.18, 0, -0.12]}>
          <primitive object={worldStaff.group} />
        </group>
      </group>

      {/* Real GLB Ethereal Wolf Dash Form (Fox.glb running skeleton) */}
      <group ref={wolfRef} visible={false}>
        <group ref={wolfHostRef}>
          <primitive object={wolfNorm.wrapper} />
        </group>
      </group>

      {/* Real GLB Ethereal Hawk Glide Companion (Parrot.glb flying skeleton) */}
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
  );
};
