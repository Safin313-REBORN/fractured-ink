import React, { useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  applyArchivistPBR,
  cloneAndNormalizeMaxDim,
  DRACO_PATH,
  MODEL_PATHS,
} from '../core/ModelUtils';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { PlatformBox, physicsState } from '../core/PhysicsState';
import { getPBRTextures } from './ProceduralTextures';

/**
 * Towering 4.50m biomechanical Archivist monolith using real rigged GLB (BrainStem.glb)
 * with glossy obsidian chrome PBR, amber-gold core, neural ceiling conduits,
 * and two hovering disconnected golden holographic masks.
 */
const ArchivistMonolith: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const groupRef = useRef<THREE.Group>(null);
  const hostRef = useRef<THREE.Group>(null);
  const leftMaskRef = useRef<THREE.Group>(null);
  const rightMaskRef = useRef<THREE.Group>(null);

  const gltf = useGLTF(MODEL_PATHS.archivist, DRACO_PATH);
  const norm = useMemo(() => {
    // Use gltf.scene directly because BrainStem.glb nodes are unnamed (keeps UUID animation tracks bound -> 0 warnings!)
    const root = gltf.scene;
    root.rotation.set(0, 0, 0);
    root.position.set(0, 0, 0);
    root.scale.set(1, 1, 1);
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = 4.50 / Math.max(0.001, size.y);
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    applyArchivistPBR(root);
    const wrapper = new THREE.Group();
    wrapper.add(root);
    return { wrapper, root, scale, size };
  }, [gltf.scene]);

  const { actions, names } = useAnimations(gltf.animations, hostRef);

  useEffect(() => {
    const clip = names[0];
    if (clip && actions[clip]) {
      actions[clip]!.reset().play();
      actions[clip]!.timeScale = 0.65;
    }
    return () => {
      Object.values(actions).forEach((a) => a?.stop());
    };
  }, [actions, names]);

  // Sculpted ceiling neural fiber cable tubes
  const cableGeos = useMemo(() => {
    return [-1.5, -0.75, 0, 0.75, 1.5].map((cx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx * 0.45, 3.8, -0.25),
        new THREE.Vector3(cx * 0.85, 6.2, -0.65),
        new THREE.Vector3(cx * 1.15, 9.6, -0.15),
      ]);
      return new THREE.TubeGeometry(curve, 16, 0.065, 6, false);
    });
  }, []);

  useFrame(() => {
    const t = physicsState.time;
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(t * 1.35) * 0.35;
    }
    if (leftMaskRef.current) {
      leftMaskRef.current.position.y = 3.55 + Math.sin(t * 2.1) * 0.22;
      leftMaskRef.current.rotation.y = 0.28 + Math.sin(t * 1.2) * 0.22;
    }
    if (rightMaskRef.current) {
      rightMaskRef.current.position.y = 3.55 + Math.cos(t * 2.1) * 0.22;
      rightMaskRef.current.rotation.y = -0.28 - Math.sin(t * 1.2) * 0.22;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Curved neural fiber cables descending from vault ceiling */}
      {cableGeos.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial color="#0b1220" metalness={0.88} roughness={0.28} />
        </mesh>
      ))}

      {/* Real-scale 4.50m biomechanical Archivist rig */}
      <group ref={hostRef}>
        <primitive object={norm.wrapper} />
      </group>

      {/* Internal glowing amber-gold energy core */}
      <mesh position={[0, 2.55, 0.62]}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={3.4} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 2.6, 1.4]} color="#f59e0b" intensity={8} distance={16} />

      {/* Hovering disconnected golden holographic masks */}
      <group ref={leftMaskRef} position={[-1.95, 3.55, 0.7]}>
        <mesh>
          <octahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={2.1}
            transparent
            opacity={0.78}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.05, 0.34]}>
          <boxGeometry args={[0.34, 0.05, 0.04]} />
          <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={3.8} toneMapped={false} />
        </mesh>
      </group>
      <group ref={rightMaskRef} position={[1.95, 3.55, 0.7]}>
        <mesh>
          <octahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={2.1}
            transparent
            opacity={0.78}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.05, 0.34]}>
          <boxGeometry args={[0.34, 0.05, 0.04]} />
          <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={3.8} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Real-scale architectural sci-fi bay & server corridor backdrop using scifi_env.glb
 * (space_ship_hallway.glb — cyber doorways, angled ribs, vents, blue neon strips).
 */
const SciFiArchitecturalBackdrop: React.FC = () => {
  const gltf = useGLTF(MODEL_PATHS.scifiEnv, DRACO_PATH);

  const modules = useMemo(() => {
    const placements: { x: number; y: number; z: number; rotY: number; scale: number }[] = [
      { x: 2, y: -6.8, z: -14, rotY: 0, scale: 16 },
      { x: 18, y: -6.8, z: -15.5, rotY: Math.PI * 0.5, scale: 18 },
      { x: 35, y: -6.8, z: -14, rotY: 0, scale: 16 },
      { x: 52, y: -6.8, z: -15, rotY: -Math.PI * 0.5, scale: 17 },
      { x: -12, y: -6.8, z: -16, rotY: Math.PI * 0.5, scale: 16 },
    ];
    return placements.map((p) => {
      const norm = cloneAndNormalizeMaxDim(gltf.scene, p.scale, p.rotY, true);
      norm.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const sm = m as THREE.MeshStandardMaterial;
          if (!sm.isMeshStandardMaterial) return;
          const n = sm.name.toLowerCase();
          if (n.includes('blue') || n.includes('light')) {
            sm.emissive.set('#0891b2');
            sm.emissiveIntensity = 1.65;
            sm.toneMapped = false;
          } else {
            sm.color.multiply(new THREE.Color('#6b88a8'));
            sm.metalness = Math.max(sm.metalness, 0.55);
            sm.roughness = Math.min(sm.roughness, 0.52);
          }
          sm.needsUpdate = true;
        });
      });
      return { ...p, wrapper: norm.wrapper };
    });
  }, [gltf.scene]);

  return (
    <group>
      {modules.map((m, i) => (
        <group key={i} position={[m.x, m.y, m.z]}>
          <primitive object={m.wrapper} />
        </group>
      ))}
    </group>
  );
};

export const SciFiWorld: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const chapter = usePhaseShiftStore((s) => s.chapter);
  const isActive = reality === 'SCIFI' || reality === 'SYNC';
  const abyssTex = useMemo(() => getPBRTextures('scifiAbyss'), []);
  const lightningRef = useRef<THREE.DirectionalLight>(null);

  // Rain particle points
  const rainRef = useRef<THREE.Points>(null);
  const rainGeo = useMemo(() => {
    const count = 420;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = Math.random() * 68 - 10;
      arr[i * 3 + 1] = Math.random() * 24 - 4;
      arr[i * 3 + 2] = Math.random() * 22 - 11;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, []);

  useFrame((_, delta) => {
    if (rainRef.current && isActive) {
      const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - delta * 18;
        if (y < -4) y = 20;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
    if (lightningRef.current && isActive) {
      const cycle = physicsState.time % 11.5;
      lightningRef.current.intensity = cycle > 11.15 && cycle < 11.3 ? 3.2 : 0.0;
    }
  });

  const scifiPlatforms = platforms.filter((p) => p.layer === 'scifi-only');

  return (
    <group>
      {/* Cyberpunk lighting & atmosphere */}
      {isActive && (
        <>
          <color attach="background" args={['#060d1b']} />
          <fog attach="fog" args={['#060d1b', 22, 82]} />
          <ambientLight intensity={0.62} color="#94d8f0" />
          <hemisphereLight args={['#38bdf8', '#142236', 1.1]} />
          <directionalLight
            position={[12, 22, 16]}
            intensity={2.0}
            color="#e0f9ff"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight position={[-15, 8, -10]} intensity={1.05} color="#06b6d4" />
          <directionalLight ref={lightningRef} position={[4, 24, -18]} intensity={0} color="#e0f2fe" />
        </>
      )}

      {/* Real-scale architectural sci-fi GLB bays, wet PBR asphalt & rain */}
      <group visible={isActive}>
        <SciFiArchitecturalBackdrop />

        {/* Deep wet neon-reflected asphalt abyss floor with full multi-map PBR */}
        <mesh position={[22, -6.8, -8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[180, 120]} />
          <meshStandardMaterial
            map={abyssTex.map}
            normalMap={abyssTex.normalMap}
            roughnessMap={abyssTex.roughnessMap}
            metalnessMap={abyssTex.metalnessMap}
            roughness={0.85}
            metalness={0.85}
          />
        </mesh>
        <gridHelper args={[140, 56, '#0891b2', '#0c2338']} position={[22, -6.72, -8]} />

        {/* Rain streaks */}
        <points ref={rainRef} geometry={rainGeo}>
          <pointsMaterial color="#67e8f9" size={0.09} transparent opacity={0.45} />
        </points>

        {/* Towering 4.50m biomechanical Archivist monolith */}
        <ArchivistMonolith position={[chapter === 1 ? 39 : 46, 2.5, -7.2]} />
      </group>

      {/* Sci-Fi Only Platforms & Hazards */}
      {scifiPlatforms.map((p) => (
        <SciFiPlatformMesh key={p.id} p={p} isActive={isActive} />
      ))}
    </group>
  );
};

const SciFiPlatformMesh: React.FC<{ p: PlatformBox; isActive: boolean }> = ({ p, isActive }) => {
  const meshRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  // Hooks MUST stay unconditionally at top of component!
  const metalTex = useMemo(() => getPBRTextures('scifiMetal'), []);
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2])), [p.size]);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.position.set(p.pos[0], p.pos[1], p.pos[2]);
      meshRef.current.visible = !p.disabled;
    }
    if (pulseRef.current && (p.kind === 'grappleNode' || p.kind === 'hackNode')) {
      const s = 1 + Math.sin(physicsState.time * 6) * 0.1;
      pulseRef.current.scale.set(s, s, s);
      pulseRef.current.rotation.y += 0.025;
      if (p.kind === 'hackNode') {
        const mat = pulseRef.current.material as THREE.MeshStandardMaterial;
        mat.color.set(p.purified ? '#34d399' : '#fbbf24');
        mat.emissive.set(p.purified ? '#10b981' : '#f59e0b');
      }
    }
  });

  if (p.disabled) return null;

  if (!isActive) {
    if (p.kind === 'laserGate') return null;
    return (
      <group ref={meshRef} position={p.pos}>
        <lineSegments geometry={edgeGeo}>
          <lineBasicMaterial color="#22d3ee" transparent opacity={0.28} />
        </lineSegments>
      </group>
    );
  }

  if (p.kind === 'laserGate') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh position={[0, p.size[1] * 0.5, 0]}>
          <boxGeometry args={[p.size[0] + 0.35, 0.25, p.size[2] + 0.3]} />
          <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, -p.size[1] * 0.5, 0]}>
          <boxGeometry args={[p.size[0] + 0.35, 0.25, p.size[2] + 0.3]} />
          <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
        </mesh>
        {[-0.6, 0, 0.6].map((lz, idx) => (
          <mesh key={idx} position={[0, 0, lz]}>
            <cylinderGeometry args={[0.075, 0.075, p.size[1], 10]} />
            <meshStandardMaterial
              color="#fda4af"
              emissive="#ef4444"
              emissiveIntensity={2.8}
              transparent
              opacity={0.94}
              toneMapped={false}
            />
          </mesh>
        ))}
        <pointLight color="#f43f5e" intensity={4.5} distance={6} />
      </group>
    );
  }

  if (p.kind === 'hackNode') {
    const hacked = Boolean(p.purified);
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh ref={pulseRef}>
          <octahedronGeometry args={[0.58, 0]} />
          <meshStandardMaterial
            color={hacked ? '#34d399' : '#fbbf24'}
            emissive={hacked ? '#10b981' : '#f59e0b'}
            emissiveIntensity={hacked ? 2.0 : 3.0}
            metalness={0.45}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>
        <pointLight color={hacked ? '#34d399' : '#f59e0b'} intensity={3.5} distance={6} />
      </group>
    );
  }

  if (p.kind === 'grappleNode') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh ref={pulseRef}>
          <torusGeometry args={[0.56, 0.09, 10, 28]} />
          <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={3.2} toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.24, 14, 14]} />
          <meshStandardMaterial color="#e0f9ff" emissive="#22d3ee" emissiveIntensity={2.8} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  // Real-scale steel catwalk deck with full multi-map PBR, under-truss beams & safety rail
  return (
    <group ref={meshRef} position={p.pos}>
      <mesh receiveShadow castShadow>
        <boxGeometry args={p.size} />
        <meshStandardMaterial
          map={metalTex.map}
          normalMap={metalTex.normalMap}
          roughnessMap={metalTex.roughnessMap}
          metalnessMap={metalTex.metalnessMap}
          emissive="#0d2a45"
          emissiveIntensity={0.22}
          metalness={0.9}
          roughness={0.9}
        />
      </mesh>
      {/* Under-deck steel support flange */}
      <mesh position={[0, -p.size[1] * 0.5 - 0.14, 0]}>
        <boxGeometry args={[p.size[0] * 0.94, 0.22, p.size[2] * 0.72]} />
        <meshStandardMaterial color="#0f1c2e" metalness={0.86} roughness={0.34} />
      </mesh>
      {/* Rear safety rail stanchions */}
      <mesh position={[0, p.size[1] * 0.5 + 0.55, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] * 0.98, 0.06, 0.06]} />
        <meshStandardMaterial color="#1f354e" metalness={0.88} roughness={0.26} />
      </mesh>
      {/* Sleek narrow neon trim edge strips (leaves the PBR steel deck completely visible underfoot!) */}
      <mesh position={[0, p.size[1] * 0.5 + 0.02, p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0], 0.04, 0.1]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.65} toneMapped={false} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.02, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0], 0.04, 0.1]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.45} toneMapped={false} />
      </mesh>
      {/* Side edge neon rail catching Bloom */}
      <mesh position={[0, 0, p.size[2] * 0.515]}>
        <boxGeometry args={[p.size[0] * 0.98, 0.09, 0.04]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
    </group>
  );
};
