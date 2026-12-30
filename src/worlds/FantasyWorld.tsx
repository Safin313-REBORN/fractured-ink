import React, { useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  cloneAndNormalizeMaxDim,
  DRACO_PATH,
  MODEL_PATHS,
} from '../core/ModelUtils';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { PlatformBox, physicsState } from '../core/PhysicsState';
import { getPBRTextures } from './ProceduralTextures';

/**
 * Real-scale ancient carved stone shrine ruins loaded from fantasy_env.glb (nemetona.glb)
 * grounded cleanly on the twilight valley floor.
 */
const FantasyShrineRuins: React.FC = () => {
  const gltf = useGLTF(MODEL_PATHS.fantasyEnv, DRACO_PATH);
  const ruins = useMemo(() => {
    const spots = [
      { x: 4, y: -6.8, z: -13.5, rotY: 0.25, size: 10.5 },
      { x: 24, y: -6.8, z: -14.2, rotY: -0.35, size: 12.0 },
      { x: 43, y: -6.8, z: -13.0, rotY: 0.15, size: 11.2 },
    ];
    return spots.map((s) => {
      const norm = cloneAndNormalizeMaxDim(gltf.scene, s.size, s.rotY, true);
      norm.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const sm = m as THREE.MeshStandardMaterial;
          if (!sm.isMeshStandardMaterial) return;
          sm.color.multiply(new THREE.Color('#95c5b0'));
          sm.emissive.set('#064e3b');
          sm.emissiveIntensity = 0.2;
          sm.roughness = Math.max(sm.roughness, 0.72);
          sm.needsUpdate = true;
        });
      });
      return { ...s, wrapper: norm.wrapper };
    });
  }, [gltf.scene]);

  return (
    <group>
      {ruins.map((r, i) => (
        <group key={i} position={[r.x, r.y, r.z]}>
          <primitive object={r.wrapper} />
        </group>
      ))}
    </group>
  );
};

/**
 * Organic multi-branch gnarled tree (7m–12m real-world scale) built with curving
 * TubeGeometry trunks, diverging limbs, and layered mossy canopy clusters.
 */
const OrganicTree: React.FC<{
  position: [number, number, number];
  height: number;
  seed: number;
  barkTex: ReturnType<typeof getPBRTextures>;
}> = ({ position, height, seed, barkTex }) => {
  const { trunkGeo, limbGeos, leaves } = useMemo(() => {
    const lean = ((seed % 5) - 2) * 0.35;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.4, height * 0.35, 0.2),
      new THREE.Vector3(-lean * 0.25, height * 0.72, -0.15),
      new THREE.Vector3(lean * 0.3, height, 0.1),
    ]);
    const tGeo = new THREE.TubeGeometry(tCurve, 14, 0.52 + (seed % 2) * 0.16, 8, false);

    const limbs = [0, 1, 2].map((li) => {
      const ang = (li * Math.PI * 2) / 3 + seed * 0.7;
      const startH = height * (0.52 + li * 0.12);
      const rOut = 2.1 + (li % 2) * 0.9;
      const lCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, startH, 0),
        new THREE.Vector3(Math.cos(ang) * rOut * 0.55, startH + 1.1, Math.sin(ang) * rOut * 0.55),
        new THREE.Vector3(Math.cos(ang) * rOut, startH + 1.85, Math.sin(ang) * rOut),
      ]);
      return {
        geo: new THREE.TubeGeometry(lCurve, 10, 0.22, 6, false),
        tip: [Math.cos(ang) * rOut, startH + 2.0, Math.sin(ang) * rOut] as [number, number, number],
      };
    });

    const leafClusters = [
      { pos: [0, height + 0.35, 0] as [number, number, number], s: [2.9, 1.8, 2.7] as [number, number, number] },
      ...limbs.map((l) => ({
        pos: l.tip,
        s: [1.9, 1.25, 1.8] as [number, number, number],
      })),
    ];

    return { trunkGeo: tGeo, limbGeos: limbs, leaves: leafClusters };
  }, [height, seed]);

  return (
    <group position={position}>
      <mesh geometry={trunkGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={barkTex.map}
          normalMap={barkTex.normalMap}
          roughnessMap={barkTex.roughnessMap}
          roughness={0.95}
          metalness={0.05}
        />
      </mesh>
      {limbGeos.map((l, i) => (
        <mesh key={i} geometry={l.geo} castShadow>
          <meshStandardMaterial
            map={barkTex.map}
            normalMap={barkTex.normalMap}
            roughness={0.94}
          />
        </mesh>
      ))}
      {leaves.map((lf, i) => (
        <mesh key={i} position={lf.pos} scale={lf.s} castShadow>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#0f5c44' : '#146e52'}
            emissive="#047857"
            emissiveIntensity={0.35}
            roughness={0.86}
          />
        </mesh>
      ))}
    </group>
  );
};

export const FantasyWorld: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const isActive = reality === 'FANTASY' || reality === 'SYNC';
  const barkTex = useMemo(() => getPBRTextures('fantasyBark'), []);

  const trees = useMemo(
    () =>
      Array.from({ length: 10 }).map((_, i) => ({
        x: -6 + i * 6.8,
        z: -10.5 - (i % 3) * 4.5,
        h: 9.5 + ((i * 5) % 4.5),
        seed: i + 1,
      })),
    []
  );

  const lanterns = useMemo(
    () =>
      Array.from({ length: 14 }).map((_, i) => ({
        x: -4 + i * 4.5,
        y: 3.4 + ((i * 3.1) % 6.0),
        z: -6.2 - (i % 3) * 3.6,
      })),
    []
  );

  // Floating firefly embers
  const emberRef = useRef<THREE.Points>(null);
  const emberGeo = useMemo(() => {
    const count = 260;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = Math.random() * 64 - 8;
      arr[i * 3 + 1] = Math.random() * 14 - 2;
      arr[i * 3 + 2] = Math.random() * 18 - 9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, []);

  useFrame((_, delta) => {
    if (emberRef.current && isActive) {
      const attr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
      const t = physicsState.time;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) + delta * 0.45 + Math.sin(t + i) * 0.008;
        if (y > 12) y = -2;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  });

  const fantasyPlatforms = platforms.filter((p) => p.layer === 'fantasy-only');

  return (
    <group>
      {/* Mythic watercolor emerald-gold lighting & atmosphere */}
      {isActive && reality === 'FANTASY' && (
        <>
          <color attach="background" args={['#081d1a']} />
          <fog attach="fog" args={['#081d1a', 18, 64]} />
          <ambientLight intensity={0.55} color="#a7f3d0" />
          <hemisphereLight args={['#fde68a', '#064e3b', 1.2]} />
          <directionalLight
            position={[10, 20, 14]}
            intensity={2.2}
            color="#fef3c7"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight position={[-14, 10, -8]} intensity={1.05} color="#34d399" />
        </>
      )}

      {/* Real-scale carved stone shrines (GLB), gnarled organic trees & glowing lanterns */}
      <group visible={isActive}>
        <FantasyShrineRuins />

        {trees.map((t, i) => (
          <OrganicTree key={i} position={[t.x, -6.8, t.z]} height={t.h} seed={t.seed} barkTex={barkTex} />
        ))}

        {/* Framed floating amber sky lanterns */}
        {lanterns.map((l, i) => (
          <group key={i} position={[l.x, l.y, l.z]}>
            <mesh>
              <octahedronGeometry args={[0.26, 0]} />
              <meshStandardMaterial color="#fef3c7" emissive="#f5b942" emissiveIntensity={3.2} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.08, 0.14, 0.08, 6]} />
              <meshStandardMaterial color="#422006" metalness={0.6} roughness={0.45} />
            </mesh>
          </group>
        ))}

        {/* Soft translucent sunbeam shafts */}
        {[4, 16, 28, 40].map((gx, i) => (
          <mesh key={i} position={[gx, 7.5, -5.5]} rotation={[0, 0, -0.34]}>
            <cylinderGeometry args={[1.4, 5.2, 28, 14, 1, true]} />
            <meshBasicMaterial color="#fde68a" transparent opacity={0.022} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        ))}

        {/* Vast twilight jade valley floor eliminating horizon clip arcs */}
        <mesh position={[20, -6.8, -8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[280, 220]} />
          <meshStandardMaterial color="#091f1b" emissive="#043326" emissiveIntensity={0.22} roughness={0.95} />
        </mesh>

        {/* Golden-emerald firefly embers */}
        <points ref={emberRef} geometry={emberGeo}>
          <pointsMaterial color="#fde68a" size={0.14} transparent opacity={0.85} />
        </points>
      </group>

      {/* Fantasy-Only Platforms, Roots, Vine Anchors & Corrupted Ink Bridges */}
      {fantasyPlatforms.map((p) => (
        <FantasyPlatformMesh key={p.id} p={p} isActive={isActive} />
      ))}
    </group>
  );
};

const FantasyPlatformMesh: React.FC<{ p: PlatformBox; isActive: boolean }> = ({ p, isActive }) => {
  const meshRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const solidRef = useRef<THREE.Mesh>(null);
  const capRef = useRef<THREE.Mesh>(null);
  // Hooks MUST stay unconditionally at top of component!
  const stoneTex = useMemo(() => getPBRTextures('fantasyStone'), []);
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2])), [p.size]);

  // Organic curving vine tubes dangling beneath stone bridges
  const vineGeo = useMemo(() => {
    const hw = p.size[0] * 0.36;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-hw, -p.size[1] * 0.45, p.size[2] * 0.48),
      new THREE.Vector3(-hw * 0.4, -p.size[1] * 0.5 - 0.85, p.size[2] * 0.58),
      new THREE.Vector3(0, -p.size[1] * 0.5 - 0.35, p.size[2] * 0.52),
      new THREE.Vector3(hw * 0.5, -p.size[1] * 0.5 - 0.9, p.size[2] * 0.55),
      new THREE.Vector3(hw, -p.size[1] * 0.45, p.size[2] * 0.48),
    ]);
    return new THREE.TubeGeometry(curve, 18, 0.065, 6, false);
  }, [p.size]);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.position.set(p.pos[0], p.pos[1], p.pos[2]);
    }
    if (pulseRef.current && p.kind === 'vineAnchor') {
      const s = 1 + Math.sin(physicsState.time * 5.5) * 0.12;
      pulseRef.current.scale.set(s, s, s);
      pulseRef.current.rotation.y -= 0.025;
    }
    if (p.kind === 'corrupted' && solidRef.current) {
      const mat = solidRef.current.material as THREE.MeshStandardMaterial;
      if (p.purified) {
        mat.wireframe = false;
        mat.color.set('#14532d');
        mat.emissive.set('#059669');
        mat.opacity = 1;
        if (capRef.current) capRef.current.visible = true;
      }
    }
    if (p.kind === 'bramble' && p.purified && meshRef.current) {
      meshRef.current.scale.set(1, 0.25, 1);
    }
  });

  if (!isActive) {
    if (p.kind === 'bramble') return null;
    return (
      <group ref={meshRef} position={p.pos}>
        <lineSegments geometry={edgeGeo}>
          <lineBasicMaterial color="#f5b942" transparent opacity={0.32} />
        </lineSegments>
      </group>
    );
  }

  if (p.kind === 'vineAnchor') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh ref={pulseRef}>
          <dodecahedronGeometry args={[0.56, 0]} />
          <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={2.8} toneMapped={false} />
        </mesh>
        <mesh>
          <torusGeometry args={[0.78, 0.075, 8, 26]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.4} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  if (p.kind === 'bramble') {
    if (p.purified) {
      return (
        <group ref={meshRef} position={p.pos}>
          <mesh position={[0, -p.size[1] * 0.38, 0]}>
            <boxGeometry args={[p.size[0], 0.25, p.size[2]]} />
            <meshStandardMaterial color="#059669" emissive="#34d399" emissiveIntensity={1.4} />
          </mesh>
          <mesh position={[0, -p.size[1] * 0.15, 0]}>
            <octahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f5b942" emissiveIntensity={2.8} toneMapped={false} />
          </mesh>
        </group>
      );
    }
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh>
          <boxGeometry args={p.size} />
          <meshStandardMaterial color="#1f1130" emissive="#581c87" emissiveIntensity={0.7} roughness={0.88} />
        </mesh>
        {[-0.8, 0, 0.8].map((sx, idx) => (
          <mesh key={idx} position={[sx * (p.size[0] * 0.32), p.size[1] * 0.5 + 0.35, 0]}>
            <coneGeometry args={[0.26, 0.82, 5]} />
            <meshStandardMaterial color="#2e1547" emissive="#9333ea" emissiveIntensity={0.95} roughness={0.82} />
          </mesh>
        ))}
      </group>
    );
  }

  if (p.kind === 'updraft') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh>
          <boxGeometry args={p.size} />
          <meshBasicMaterial color="#34d399" transparent opacity={0.14} depthWrite={false} />
        </mesh>
        {[-0.8, 0, 0.8].map((ox, i) => (
          <mesh key={i} position={[ox, 0, 0]}>
            <cylinderGeometry args={[0.075, 0.075, p.size[1], 6]} />
            <meshBasicMaterial color="#a7f3d0" transparent opacity={0.48} />
          </mesh>
        ))}
      </group>
    );
  }

  if (p.kind === 'corrupted') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh ref={solidRef} receiveShadow castShadow>
          <boxGeometry args={p.size} />
          <meshStandardMaterial
            color="#2e1065"
            emissive="#9333ea"
            emissiveIntensity={1.3}
            transparent
            opacity={0.76}
            wireframe
          />
        </mesh>
        <mesh ref={capRef} visible={Boolean(p.purified)} position={[0, p.size[1] * 0.5 + 0.04, 0]}>
          <boxGeometry args={[p.size[0], 0.09, p.size[2]]} />
          <meshStandardMaterial color="#34d399" emissive="#f5b942" emissiveIntensity={1.5} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  // Carved mossy weathered stone bridge with full multi-map PBR & organic dangling glowing vines
  return (
    <group ref={meshRef} position={p.pos}>
      <mesh receiveShadow castShadow>
        <boxGeometry args={p.size} />
        <meshStandardMaterial
          map={stoneTex.map}
          normalMap={stoneTex.normalMap}
          roughnessMap={stoneTex.roughnessMap}
          metalnessMap={stoneTex.metalnessMap}
          roughness={0.95}
          metalness={0.15}
        />
      </mesh>
      {/* Sleek emerald moss edge coping rails (revealing carved PBR stone blocks directly underfoot!) */}
      <mesh position={[0, p.size[1] * 0.5 + 0.025, p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] + 0.06, 0.09, 0.22]} />
        <meshStandardMaterial color="#15805b" emissive="#059669" emissiveIntensity={0.48} roughness={0.85} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.025, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] + 0.06, 0.09, 0.22]} />
        <meshStandardMaterial color="#15805b" emissive="#059669" emissiveIntensity={0.48} roughness={0.85} />
      </mesh>
      {/* Hanging curving glowing vine beneath bridge */}
      <mesh geometry={vineGeo}>
        <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      {/* Golden-amber carved rune accent */}
      <mesh position={[0, 0, p.size[2] * 0.51]}>
        <boxGeometry args={[p.size[0] * 0.55, 0.12, 0.05]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.1} toneMapped={false} />
      </mesh>
    </group>
  );
};
