import React, { useMemo, useRef } from 'react';
import { Cloud, Clouds, Sky, useGLTF, useTexture } from '@react-three/drei';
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
function sampleValleyHeight(x: number, z: number): number {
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
          sm.emissive.set('#064e3b');
          sm.emissiveIntensity = 0.22;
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

  const grassRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const fernRef = useRef<THREE.InstancedMesh>(null);
  const shroomRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const windUniform = useRef({ value: 0 });

  // Build tapered 3-blade curved grass tuft geometry
  const grassGeo = useMemo(() => {
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const blades = [
      { ox: 0, oz: 0, rot: 0, h: 0.42, w: 0.045, lean: 0.08 },
      { ox: -0.05, oz: 0.03, rot: 1.9, h: 0.34, w: 0.04, lean: 0.1 },
      { ox: 0.05, oz: -0.03, rot: -1.8, h: 0.36, w: 0.04, lean: 0.09 },
    ];
    let vi = 0;
    for (const b of blades) {
      const c = Math.cos(b.rot), s = Math.sin(b.rot);
      const pts: [number, number, number, number, number][] = [
        [-b.w, 0, 0, 0, 0],
        [b.w, 0, 0, 1, 0],
        [-b.w * 0.55, b.h * 0.55, b.lean * 0.35, 0.2, 0.55],
        [b.w * 0.55, b.h * 0.55, b.lean * 0.35, 0.8, 0.55],
        [0, b.h, b.lean, 0.5, 1],
      ];
      for (const [px, py, pz, u, v] of pts) {
        pos.push(b.ox + px * c - pz * s, py, b.oz + px * s + pz * c);
        norm.push(0, 0.7, 0.7);
        uv.push(u, v);
      }
      idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2, vi + 2, vi + 3, vi + 4);
      vi += 5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Lightweight GPU wind-sway material for grass tufts
  const grassMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#2e9e68',
      emissive: '#064e3b',
      emissiveIntensity: 0.22,
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniform.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWindTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float hFactor = max(0.0, position.y);
           #ifdef USE_INSTANCING
             float phase = instanceMatrix[3][0] * 0.45 + instanceMatrix[3][2] * 0.35;
           #else
             float phase = 0.0;
           #endif
           transformed.x += sin(uWindTime * 2.1 + phase) * 0.14 * hFactor * hFactor;
           transformed.z += cos(uWindTime * 1.6 + phase * 1.2) * 0.08 * hFactor * hFactor;`
        );
    };
    return mat;
  }, []);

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

    // 1. Grass Tufts (valley + playable bridge edges!)
    if (grassRef.current) {
      let idx = 0;
      const total = 750;
      // First ~220 tufts framing playable Fantasy/shared deck shoulders
      for (const p of solidDecks) {
        if (idx >= 220) break;
        const per = Math.min(28, Math.floor(p.size[0] * 2.2));
        for (let k = 0; k < per && idx < 220; k++) {
          const edge = rng() > 0.5 ? 1 : -1;
          const x = p.pos[0] + (rng() - 0.5) * (p.size[0] - 0.4);
          const z = p.pos[2] + edge * (p.size[2] * 0.5 - 0.28 - rng() * 0.38);
          dummy.position.set(x, p.pos[1] + p.size[1] * 0.5 - 0.02, z);
          dummy.rotation.set(0, rng() * Math.PI * 2, 0);
          const sc = 0.72 + rng() * 0.65;
          dummy.scale.set(sc, sc * (0.8 + rng() * 0.55), sc);
          dummy.updateMatrix();
          grassRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      // Remaining valley floor grass
      while (idx < total) {
        const x = -22 + rng() * 96;
        const z = -34 + rng() * 56;
        dummy.position.set(x, sampleValleyHeight(x, z) - 0.02, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        const sc = 1.4 + rng() * 1.9;
        dummy.scale.set(sc, sc * (0.8 + rng() * 0.7), sc);
        dummy.updateMatrix();
        grassRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      grassRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Mossy Boulders & Pebbles (valley + a few edge pebbles)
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

    // 5. Fallen Amber Leaves on decks & valley floor
    if (leafRef.current) {
      let idx = 0;
      for (const p of solidDecks) {
        if (idx >= 110) break;
        const per = Math.min(16, Math.floor(p.size[0] * 1.4));
        for (let k = 0; k < per && idx < 110; k++) {
          dummy.position.set(
            p.pos[0] + (rng() - 0.5) * (p.size[0] - 0.5),
            p.pos[1] + p.size[1] * 0.5 + 0.032,
            p.pos[2] + (rng() - 0.5) * (p.size[2] - 0.5)
          );
          dummy.rotation.set(-Math.PI / 2, 0, rng() * Math.PI * 2);
          const sc = 0.75 + rng() * 0.65;
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          leafRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      while (idx < 180) {
        const x = -20 + rng() * 90;
        const z = -26 + rng() * 42;
        dummy.position.set(x, sampleValleyHeight(x, z) + 0.04, z);
        dummy.rotation.set(-Math.PI / 2, 0, rng() * Math.PI * 2);
        const sc = 1.0 + rng() * 0.9;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        leafRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      leafRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [solidDecks]);

  useFrame(() => {
    windUniform.current.value = physicsState.time;
  });

  return (
    <group>
      <instancedMesh ref={grassRef} args={[grassGeo, grassMat, 750]} receiveShadow />
      <instancedMesh ref={rockRef} args={[undefined, undefined, 160]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.5, 1]} />
        <meshStandardMaterial
          map={rockTex.map}
          normalMap={rockTex.normalMap}
          roughnessMap={rockTex.roughnessMap}
          aoMap={rockTex.aoMap}
          aoMapIntensity={0.85}
          color="#6c7d73"
          roughness={0.94}
        />
      </instancedMesh>
      <instancedMesh ref={fernRef} args={[undefined, undefined, 140]} castShadow receiveShadow>
        <icosahedronGeometry args={[0.68, 1]} />
        <meshStandardMaterial
          map={foliageTex.map}
          normalMap={foliageTex.normalMap}
          roughnessMap={foliageTex.roughnessMap}
          color="#247d58"
          roughness={0.84}
        />
      </instancedMesh>
      <instancedMesh ref={shroomRef} args={[undefined, undefined, 80]}>
        <coneGeometry args={[0.18, 0.22, 7]} />
        <meshStandardMaterial
          color="#6ee7b7"
          emissive="#10b981"
          emissiveIntensity={2.1}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh ref={leafRef} args={[undefined, undefined, 180]}>
        <planeGeometry args={[0.2, 0.12]} />
        <meshStandardMaterial color="#d97706" emissive="#92400e" emissiveIntensity={0.18} roughness={0.82} side={THREE.DoubleSide} />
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
  const foliageTex = usePBRMaterialSet('fantasyFoliage', 2.0, 2.0);

  const { trunkGeo, limbGeos, vineGeo, leaves } = useMemo(() => {
    const lean = ((seed % 5) - 2) * 0.35;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.4, height * 0.35, 0.2),
      new THREE.Vector3(-lean * 0.25, height * 0.72, -0.15),
      new THREE.Vector3(lean * 0.3, height, 0.1),
    ]);
    const tGeo = new THREE.TubeGeometry(tCurve, 14, 0.56 + (seed % 2) * 0.16, 9, false);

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
        geo: new THREE.TubeGeometry(lCurve, 10, 0.22, 6, false),
        tip: [Math.cos(ang) * rOut, startH + 2.0, Math.sin(ang) * rOut] as [number, number, number],
      };
    });

    const vCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.8, height * 0.78, 0.5),
      new THREE.Vector3(2.1, height * 0.56, 0.9),
      new THREE.Vector3(1.75, height * 0.38, 0.6),
    ]);
    const vGeo = new THREE.TubeGeometry(vCurve, 12, 0.045, 5, false);

    const leafClusters = [
      { pos: [0, height + 0.55, 0] as [number, number, number], s: [3.2, 2.0, 3.0] as [number, number, number] },
      ...limbs.map((l) => ({
        pos: l.tip,
        s: [2.1, 1.35, 2.0] as [number, number, number],
      })),
    ];

    return { trunkGeo: tGeo, limbGeos: limbs, vineGeo: vGeo, leaves: leafClusters };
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
          metalness={0.05}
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
      <mesh geometry={vineGeo}>
        <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.25} toneMapped={false} />
      </mesh>
      {leaves.map((lf, i) => (
        <mesh key={i} position={lf.pos} scale={lf.s} castShadow receiveShadow>
          <icosahedronGeometry args={[1, 2]} />
          <meshStandardMaterial
            map={foliageTex.map}
            normalMap={foliageTex.normalMap}
            roughnessMap={foliageTex.roughnessMap}
            color={i % 2 === 0 ? '#1b7a54' : '#268a5e'}
            emissive="#064e3b"
            emissiveIntensity={0.22}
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
  const terrainTex = usePBRMaterialSet('fantasyTerrain', 34, 28);
  const puffTex = useTexture(CLOUD_TEXTURE_URL);

  // Displaced rolling valley terrain mesh
  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(240, 200, 64, 64);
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

  const lanterns = useMemo(
    () =>
      Array.from({ length: 14 }).map((_, i) => ({
        x: -4 + i * 4.5,
        y: 3.4 + ((i * 3.1) % 6.0),
        z: -6.2 - (i % 3) * 3.6,
      })),
    []
  );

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
      {/* Golden-hour mystical atmospheric sky, clouds & crisp 2048px shadows */}
      {isActive && reality === 'FANTASY' && (
        <>
          <color attach="background" args={['#102e28']} />
          <fog attach="fog" args={['#102e28', 24, 96]} />
          <Sky
            sunPosition={[48, 11, -62]}
            turbidity={7.2}
            rayleigh={2.4}
            mieCoefficient={0.009}
            mieDirectionalG={0.86}
            distance={320}
          />
          <Clouds texture={CLOUD_TEXTURE_URL} material={THREE.MeshBasicMaterial}>
            <Cloud position={[-10, 17, -38]} speed={0.14} opacity={0.62} segments={10} bounds={[16, 3.6, 8]} volume={8} color="#fde6c4" />
            <Cloud position={[26, 20, -44]} speed={0.12} opacity={0.58} segments={10} bounds={[20, 4, 9]} volume={9} color="#fbd5a8" />
            <Cloud position={[54, 16, -34]} speed={0.16} opacity={0.55} segments={8} bounds={[14, 3.2, 7]} volume={7} color="#d1fae5" />
          </Clouds>
          <ambientLight intensity={0.48} color="#b7e4d3" />
          <hemisphereLight args={['#fde68a', '#064e3b', 1.25]} />
          <directionalLight
            position={[22, 28, 16]}
            intensity={2.35}
            color="#fef3c7"
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0004}
            shadow-camera-left={-35}
            shadow-camera-right={35}
            shadow-camera-top={25}
            shadow-camera-bottom={-25}
            shadow-camera-near={1}
            shadow-camera-far={95}
          />
          <directionalLight position={[-18, 10, -12]} intensity={1.0} color="#34d399" />
        </>
      )}

      {/* Living nature, ancient shrine ruins, displaced PBR terrain & InstancedMesh ground scatter */}
      <group visible={isActive}>
        <FantasyShrineRuins />

        {trees.map((t, i) => (
          <OrganicTree key={i} position={[t.x, t.y, t.z]} height={t.h} seed={t.seed} />
        ))}

        {/* Framed floating golden sky lanterns */}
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

        {/* Soft dappled sunlight shafts */}
        {[4, 16, 28, 40].map((gx, i) => (
          <mesh key={i} position={[gx, 7.5, -5.5]} rotation={[0, 0, -0.34]}>
            <cylinderGeometry args={[1.4, 5.2, 28, 14, 1, true]} />
            <meshBasicMaterial color="#fde68a" transparent opacity={0.022} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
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

        {/* Instanced 3D Grass (wind sway), Rocks, Ferns, Glowing Mushrooms & Fallen Leaves */}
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
          roughness={0.95}
          metalness={0.1}
        />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.025, p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] + 0.06, 0.09, 0.22]} />
        <meshStandardMaterial color="#15805b" emissive="#059669" emissiveIntensity={0.45} roughness={0.85} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.025, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] + 0.06, 0.09, 0.22]} />
        <meshStandardMaterial color="#15805b" emissive="#059669" emissiveIntensity={0.45} roughness={0.85} />
      </mesh>
      <mesh geometry={vineGeo}>
        <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, p.size[2] * 0.51]}>
        <boxGeometry args={[p.size[0] * 0.55, 0.12, 0.05]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.1} toneMapped={false} />
      </mesh>
    </group>
  );
};
