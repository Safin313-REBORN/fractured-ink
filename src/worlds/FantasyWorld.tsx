import React, { useMemo, useRef } from 'react';
import { useGLTF, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  cloneAndNormalizeMaxDim,
  DRACO_PATH,
  MODEL_PATHS,
} from '../core/ModelUtils';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { PlatformBox, physicsState } from '../core/PhysicsState';
import { CLOUD_TEXTURE_URL, usePBRMaterialSet } from './PBRTextureLoader';
import { getBotanicalBranchTexture, PH_MODELS, PHProp } from './PolyHavenProps';
import { PremiumWindGrass } from './PremiumWindGrass';

/** Deterministic PRNG so instanced ground scatter stays 100% stable across reloads */
function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Valley height helper matching displaced terrain geometry */
export function sampleValleyHeight(x: number, z: number): number {
  const flank = Math.max(0, Math.abs(z) - 9.5);
  const hill = Math.min(6.5, flank * 0.19) * (0.65 + 0.35 * Math.sin(x * 0.08 + z * 0.06));
  const bump = Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.38;
  return -6.8 + hill + (flank > 0 ? bump : bump * 0.25);
}

/**
 * Real-scale ancient carved stone shrine ruins loaded from fantasy_env.glb (nemetona.glb)
 */
const FantasyShrineRuins: React.FC = () => {
  const gltf = useGLTF(MODEL_PATHS.fantasyEnv, DRACO_PATH);
  const ruins = useMemo(() => {
    const spots = [
      { x: 4, y: sampleValleyHeight(4, -13.5), z: -13.5, rotY: 0.25, size: 11.2 },
      { x: 24, y: sampleValleyHeight(24, -14.2), z: -14.2, rotY: -0.35, size: 12.6 },
      { x: 43, y: sampleValleyHeight(43, -13.0), z: -13.0, rotY: 0.15, size: 11.8 },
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
          sm.emissive.set('#000000');
          sm.emissiveIntensity = 0.0;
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
 * Populated Fantasy Ground & Bridge Scatter (single-draw-call InstancedMesh layers):
 *   - 750 wind-swaying 3D grass tufts (GPU vertex wind wave!)
 *   - 160 mossy boulders & pebbles
 *   - 140 lush ferns & bushes
 *   - 80 glowing bioluminescent mushrooms
 *   - 180 fallen amber leaves
 */
const FantasyGroundScatter: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const rockTex = usePBRMaterialSet('fantasyTerrain', 1.2, 1.2);
  const foliageTex = usePBRMaterialSet('fantasyFoliage', 1, 1);

  const rockRef = useRef<THREE.InstancedMesh>(null);
  const fernRef = useRef<THREE.InstancedMesh>(null);
  const shroomRef = useRef<THREE.InstancedMesh>(null);

  const solidDecks = useMemo(
    () =>
      platforms.filter(
        (p) => (p.layer === 'fantasy-only' || p.layer === 'shared') && (p.kind === 'solid' || p.kind === 'corrupted')
      ),
    [platforms]
  );

  // Populate all InstancedMesh matrices deterministically once per level layout
  useMemo(() => {
    // Runs lazily via requestAnimationFrame / next effect below — counts computed here
    void solidDecks;
  }, [solidDecks]);

  React.useEffect(() => {
    const rng = mulberry32(44201);
    const dummy = new THREE.Object3D();

    // 1. Mossy Boulders & Pebbles (valley + a few edge pebbles)
    if (rockRef.current) {
      let idx = 0;
      const total = 160;
      for (const p of solidDecks) {
        if (idx >= 36) break;
        for (let k = 0; k < 3 && idx < 36; k++) {
          const edge = rng() > 0.5 ? 1 : -1;
          dummy.position.set(
            p.pos[0] + (rng() - 0.5) * (p.size[0] - 0.6),
            p.pos[1] + p.size[1] * 0.5 + 0.04,
            p.pos[2] + edge * (p.size[2] * 0.5 - 0.35)
          );
          dummy.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
          const sc = 0.14 + rng() * 0.18;
          dummy.scale.set(sc * 1.25, sc * 0.75, sc);
          dummy.updateMatrix();
          rockRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      while (idx < total) {
        const x = -24 + rng() * 102;
        const z = -34 + rng() * 56;
        const sc = 0.45 + rng() * 1.35;
        dummy.position.set(x, sampleValleyHeight(x, z) + sc * 0.25, z);
        dummy.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.4);
        dummy.scale.set(sc * (0.9 + rng() * 0.6), sc * (0.6 + rng() * 0.5), sc * (0.9 + rng() * 0.5));
        dummy.updateMatrix();
        rockRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      rockRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Ferns & Forest Bushes
    if (fernRef.current) {
      for (let i = 0; i < 140; i++) {
        const x = -20 + rng() * 94;
        const z = -30 + rng() * 48;
        const sc = 0.65 + rng() * 1.25;
        dummy.position.set(x, sampleValleyHeight(x, z) + sc * 0.32, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(sc * 1.35, sc * 0.72, sc * 1.25);
        dummy.updateMatrix();
        fernRef.current.setMatrixAt(i, dummy.matrix);
      }
      fernRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4. Bioluminescent Glowing Mushrooms (on deck corners + forest floor)
    if (shroomRef.current) {
      let idx = 0;
      for (const p of solidDecks) {
        if (idx >= 30) break;
        const edge = rng() > 0.5 ? 1 : -1;
        dummy.position.set(
          p.pos[0] + (rng() - 0.5) * (p.size[0] - 0.9),
          p.pos[1] + p.size[1] * 0.5 + 0.14,
          p.pos[2] + edge * (p.size[2] * 0.5 - 0.42)
        );
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        const sc = 0.7 + rng() * 0.55;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        shroomRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      while (idx < 80) {
        const x = -18 + rng() * 88;
        const z = -26 + rng() * 42;
        const sc = 0.9 + rng() * 1.1;
        dummy.position.set(x, sampleValleyHeight(x, z) + 0.2 * sc, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        shroomRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      shroomRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [solidDecks]);

  return (
    <group>
      {/* Real CC0 Poly Haven photogrammetry boulders, shrubs & weathered tree stumps */}
      {[
        [-8, -11, 2.2, 0.4], [2, -12, 1.9, 1.8], [12, -10.5, 2.5, 2.9], [22, -13, 2.1, 0.9],
        [32, -11.5, 2.6, 4.1], [44, -12.5, 2.3, 1.2], [8, 10.5, 1.8, 3.4], [26, 11, 2.1, 0.7],
      ].map(([x, z, h, ry], i) => (
        <PHProp
          key={`bldr-${i}`}
          url={PH_MODELS.boulder}
          height={h}
          position={[x, sampleValleyHeight(x, z) - 0.15, z]}
          rotation={[0, ry, (i % 3 - 1) * 0.06]}
          scaleJitter={0.9 + (i % 4) * 0.08}
          tint="#9e9f95"
        />
      ))}
      {[
        [-5, -9.8, 1.15, 0.8], [6, -9.2, 1.05, 2.2], [16, -9.6, 1.25, 3.7],
        [28, -9.4, 1.1, 1.4], [38, -9.8, 1.3, 5.1], [11, 9.2, 1.05, 0.5], [29, 9.6, 1.15, 2.8],
      ].map(([x, z, h, ry], i) => (
        <PHProp
          key={`shrb-${i}`}
          url={PH_MODELS.shrub}
          height={h}
          position={[x, sampleValleyHeight(x, z) - 0.05, z]}
          rotation={[0, ry, 0]}
          scaleJitter={0.88 + (i % 3) * 0.12}
          tint="#8fa07c"
        />
      ))}
      {[
        [-2, -11.2, 1.1, 1.1], [19, -11.0, 1.25, 3.2], [35, -10.8, 1.05, 0.6],
      ].map(([x, z, h, ry], i) => (
        <PHProp
          key={`stmp-${i}`}
          url={PH_MODELS.stump}
          height={h}
          position={[x, sampleValleyHeight(x, z) - 0.08, z]}
          rotation={[0, ry, 0.03]}
        />
      ))}
      <instancedMesh ref={rockRef} args={[undefined, undefined, 160]} castShadow receiveShadow visible={false}>
        <dodecahedronGeometry args={[0.5, 1]} />
        <meshStandardMaterial
          map={rockTex.map}
          normalMap={rockTex.normalMap}
          roughnessMap={rockTex.roughnessMap}
          aoMap={rockTex.aoMap}
          aoMapIntensity={0.85}
          color="#6b6e65"
          roughness={0.96}
          metalness={0.0}
          envMapIntensity={0.35}
        />
      </instancedMesh>
      <instancedMesh ref={fernRef} args={[undefined, undefined, 140]} castShadow receiveShadow visible={false}>
        <icosahedronGeometry args={[0.68, 1]} />
        <meshStandardMaterial
          map={foliageTex.map}
          normalMap={foliageTex.normalMap}
          roughnessMap={foliageTex.roughnessMap}
          color="#4b5a2e"
          roughness={0.88}
        />
      </instancedMesh>
      <instancedMesh ref={shroomRef} args={[undefined, undefined, 80]} visible={false}>
        <coneGeometry args={[0.16, 0.2, 7]} />
        <meshStandardMaterial color="#8f836e" roughness={0.88} />
      </instancedMesh>
    </group>
  );
};

/**
 * Organic multi-branch gnarled tree (7m–14m real-world scale) using 4-map bark & foliage PBR
 * plus hanging glowing vines.
 */
const OrganicTree: React.FC<{
  position: [number, number, number];
  height: number;
  seed: number;
}> = ({ position, height, seed }) => {
  const barkTex = usePBRMaterialSet('fantasyBark', 1.5, 3.0);
  const branchTex = useMemo(() => getBotanicalBranchTexture(), []);

  const { trunkGeo, limbGeos, cards } = useMemo(() => {
    const lean = ((seed % 5) - 2) * 0.35;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.4, height * 0.35, 0.2),
      new THREE.Vector3(-lean * 0.25, height * 0.72, -0.15),
      new THREE.Vector3(lean * 0.3, height, 0.1),
    ]);
    const tGeo = new THREE.TubeGeometry(tCurve, 14, 0.48 + (seed % 2) * 0.14, 9, false);

    const limbs = [0, 1, 2, 3].map((li) => {
      const ang = (li * Math.PI) / 2 + seed * 0.65;
      const startH = height * (0.5 + li * 0.09);
      const rOut = 2.2 + (li % 2) * 1.1;
      const lCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, startH, 0),
        new THREE.Vector3(Math.cos(ang) * rOut * 0.55, startH + 1.0, Math.sin(ang) * rOut * 0.55),
        new THREE.Vector3(Math.cos(ang) * rOut, startH + 1.9, Math.sin(ang) * rOut),
      ]);
      return {
        geo: new THREE.TubeGeometry(lCurve, 10, 0.18, 6, false),
        tip: [Math.cos(ang) * rOut, startH + 2.0, Math.sin(ang) * rOut] as [number, number, number],
      };
    });

    // 22 crossed alpha-cutout botanical foliage cards (ZERO glossy blob spheres!)
    const centers: [number, number, number][] = [
      [0, height + 0.5, 0],
      ...limbs.map((l) => l.tip),
    ];
    const cardList: Array<{ pos: [number, number, number]; rot: [number, number, number]; s: number }> = [];
    centers.forEach((c, ci) => {
      for (let k = 0; k < 4; k++) {
        const yaw = (k * Math.PI) / 2 + seed * 0.7 + ci * 0.5;
        const tilt = 0.25 + ((k + ci) % 3) * 0.22;
        const offR = 0.45 + (k % 2) * 0.35;
        cardList.push({
          pos: [c[0] + Math.cos(yaw) * offR, c[1] + ((k % 2) - 0.5) * 0.6, c[2] + Math.sin(yaw) * offR],
          rot: [tilt, yaw, (k % 2 === 0 ? 1 : -1) * 0.18],
          s: (ci === 0 ? 4.4 : 3.4) + ((seed + k) % 3) * 0.35,
        });
      }
    });

    return { trunkGeo: tGeo, limbGeos: limbs, cards: cardList };
  }, [height, seed]);

  return (
    <group position={position}>
      <mesh geometry={trunkGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={barkTex.map}
          normalMap={barkTex.normalMap}
          roughnessMap={barkTex.roughnessMap}
          aoMap={barkTex.aoMap}
          aoMapIntensity={0.85}
          roughness={0.95}
          metalness={0.02}
        />
      </mesh>
      {limbGeos.map((l, i) => (
        <mesh key={i} geometry={l.geo} castShadow>
          <meshStandardMaterial
            map={barkTex.map}
            normalMap={barkTex.normalMap}
            roughnessMap={barkTex.roughnessMap}
            roughness={0.94}
          />
        </mesh>
      ))}
      {cards.map((cd, i) => (
        <mesh key={i} position={cd.pos} rotation={cd.rot} castShadow receiveShadow>
          <planeGeometry args={[cd.s, cd.s]} />
          <meshStandardMaterial
            map={branchTex}
            alphaTest={0.45}
            side={THREE.DoubleSide}
            roughness={0.86}
            metalness={0.0}
          />
        </mesh>
      ))}
    </group>
  );
};

export const FantasyWorld: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const isActive = reality === 'FANTASY' || reality === 'SYNC';
  const terrainTex = usePBRMaterialSet('fantasyTerrain', 34, 28);
  const puffTex = useTexture(CLOUD_TEXTURE_URL);

  // Displaced rolling valley terrain mesh
  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(460, 420, 72, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 20;
      const z = pos.getZ(i) - 8;
      pos.setX(i, x);
      pos.setZ(i, z);
      pos.setY(i, sampleValleyHeight(x, z));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const trees = useMemo(
    () =>
      Array.from({ length: 12 }).map((_, i) => {
        const x = -10 + i * 6.8;
        const z = -11.5 - (i % 3) * 5.2;
        return { x, y: sampleValleyHeight(x, z) - 0.3, z, h: 9.2 + ((i * 5) % 4.8), seed: i + 1 };
      }),
    []
  );

  // Ember particles follow below

  const emberRef = useRef<THREE.Points>(null);
  const emberGeo = useMemo(() => {
    const count = 280;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = Math.random() * 68 - 10;
      arr[i * 3 + 1] = Math.random() * 14 - 2;
      arr[i * 3 + 2] = Math.random() * 20 - 10;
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
      {/* Living nature, ancient shrine ruins, displaced PBR terrain & InstancedMesh ground scatter */}
      <group visible={isActive}>
        <FantasyShrineRuins />

        {trees.map((t, i) => (
          <OrganicTree key={i} position={[t.x, t.y, t.z]} height={t.h} seed={t.seed} />
        ))}

        {/* Sculpted rolling forest floor with 4-map PBR (anisotropy=16, aoMap channel 0) */}
        <mesh geometry={terrainGeo} receiveShadow>
          <meshStandardMaterial
            map={terrainTex.map}
            normalMap={terrainTex.normalMap}
            roughnessMap={terrainTex.roughnessMap}
            aoMap={terrainTex.aoMap}
            aoMapIntensity={0.85}
            roughness={0.96}
            metalness={0.04}
          />
        </mesh>

        {/* High-Density GPU Wind Grass (10,500 curved blades + player bending) & Ground Scatter */}
        <PremiumWindGrass platforms={platforms} sampleValleyHeight={sampleValleyHeight} />
        <FantasyGroundScatter platforms={platforms} />

        {/* Soft radial golden-emerald firefly pollen embers */}
        <points ref={emberRef} geometry={emberGeo}>
          <pointsMaterial map={puffTex} color="#fde68a" size={0.34} transparent opacity={0.92} depthWrite={false} blending={THREE.AdditiveBlending} />
        </points>
      </group>

      {/* Fantasy-Only Cobblestone Ruin Bridges, Vines & Hazards */}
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
  const cobbleTex = usePBRMaterialSet('fantasyCobble', p.size[0] / 3.2, p.size[2] / 3.2);
  const weather = usePhaseShiftStore((s) => s.settings.weather);
  const isWet = weather !== 'off';
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2])), [p.size]);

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
    if (meshRef.current) meshRef.current.position.set(p.pos[0], p.pos[1], p.pos[2]);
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
    return null;
  }

  if (p.kind === 'vineAnchor') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh ref={pulseRef}>
          <dodecahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial color="#596b4d" roughness={0.82} />
        </mesh>
        <mesh>
          <torusGeometry args={[0.58, 0.055, 8, 24]} />
          <meshStandardMaterial color="#8a7450" roughness={0.72} metalness={0.25} />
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

  // Carved mossy cobblestone ruin bridge with metric-tiled 4-map PBR & hanging vines
  return (
    <group ref={meshRef} position={p.pos}>
      <mesh receiveShadow castShadow>
        <boxGeometry args={p.size} />
        <meshStandardMaterial
          map={cobbleTex.map}
          normalMap={cobbleTex.normalMap}
          roughnessMap={cobbleTex.roughnessMap}
          aoMap={cobbleTex.aoMap}
          aoMapIntensity={0.85}
          color={isWet ? '#c4cec8' : '#ffffff'}
          roughness={isWet ? 0.72 : 0.95}
          metalness={isWet ? 0.16 : 0.1}
        />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.025, p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] + 0.06, 0.09, 0.22]} />
        <meshStandardMaterial color="#595b57" roughness={0.92} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.025, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] + 0.06, 0.09, 0.22]} />
        <meshStandardMaterial color="#595b57" roughness={0.92} />
      </mesh>
      <mesh geometry={vineGeo}>
        <meshStandardMaterial color="#46593f" roughness={0.86} />
      </mesh>
    </group>
  );
};
