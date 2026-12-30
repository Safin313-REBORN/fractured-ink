import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';

const COUNT = 560;
const HALF_SPAN = 17.5; // 35m x 35m player-centered volume

/** Sculpted curved 3D leaf blade with central midrib crease (ZERO flat squares!). */
function buildCurvedLeafGeometry(): THREE.BufferGeometry {
  const pos = new Float32Array([
    // Tip
    0.0, 0.0, 0.14,
    // Upper pair (slightly raised curl)
    -0.055, 0.018, 0.06,
    0.055, 0.018, 0.06,
    // Midrib center
    0.0, -0.012, 0.01,
    // Wide mid pair
    -0.072, 0.022, -0.02,
    0.072, 0.022, -0.02,
    // Base pair
    -0.036, 0.008, -0.10,
    0.036, 0.008, -0.10,
    // Stem base
    0.0, -0.006, -0.135,
  ]);
  const idx = [
    0, 1, 3,   0, 3, 2,
    1, 4, 3,   3, 5, 2,
    4, 6, 3,   3, 7, 5,
    6, 8, 3,   3, 8, 7,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Sleek tapered diamond shard for Sci-Fi cyber-embers & data motes. */
function buildCyberEmberGeometry(): THREE.BufferGeometry {
  const g = new THREE.OctahedronGeometry(0.055, 0);
  g.scale(0.65, 2.2, 0.45);
  return g;
}

const _dummy = new THREE.Object3D();

/**
 * Aerodynamic 3D Falling Leaves (Fantasy) & Cyber-Embers / Data Motes (Sci-Fi).
 * - Single InstancedMesh draw call per reality, zero per-frame allocations via Typed Arrays.
 * - Recycled smoothly inside a 35m bounding volume centered around the player.
 * - Realistic downward gravity, sinusoidal side-to-side flutter, 3D tumbling pitch/roll/yaw,
 *   sweeping horizontal wind gusts, and brief ground settle + soft scale fade-out!
 */
export const FallingLeavesSystem: React.FC<{
  sampleValleyHeight: (x: number, z: number) => number;
}> = ({ sampleValleyHeight }) => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const leafMeshRef = useRef<THREE.InstancedMesh>(null);
  const emberMeshRef = useRef<THREE.InstancedMesh>(null);

  const leafGeo = useMemo(() => buildCurvedLeafGeometry(), []);
  const emberGeo = useMemo(() => buildCyberEmberGeometry(), []);

  // Pre-allocated simulation typed arrays (ZERO GC churn!)
  const sim = useMemo(() => {
    const x = new Float32Array(COUNT);
    const y = new Float32Array(COUNT);
    const z = new Float32Array(COUNT);
    const fallSpeed = new Float32Array(COUNT);
    const phase = new Float32Array(COUNT);
    const rotX = new Float32Array(COUNT);
    const rotY = new Float32Array(COUNT);
    const rotZ = new Float32Array(COUNT);
    const spin = new Float32Array(COUNT);
    const scale = new Float32Array(COUNT);
    const settle = new Float32Array(COUNT); // >0 when resting on ground before fading out

    for (let i = 0; i < COUNT; i++) {
      x[i] = (Math.random() - 0.5) * HALF_SPAN * 2;
      y[i] = -2 + Math.random() * 16;
      z[i] = (Math.random() - 0.5) * HALF_SPAN * 2;
      fallSpeed[i] = 0.55 + Math.random() * 0.72;
      phase[i] = Math.random() * Math.PI * 2;
      rotX[i] = Math.random() * Math.PI * 2;
      rotY[i] = Math.random() * Math.PI * 2;
      rotZ[i] = Math.random() * Math.PI * 2;
      spin[i] = 0.8 + Math.random() * 1.9;
      scale[i] = 0.78 + Math.random() * 0.92;
      settle[i] = 0;
    }
    return { x, y, z, fallSpeed, phase, rotX, rotY, rotZ, spin, scale, settle };
  }, []);

  // Seed cohesive dusk-forest leaf palette & Sci-Fi cyan-amber ember palette
  useEffect(() => {
    const color = new THREE.Color();
    if (leafMeshRef.current) {
      const leafColors = ['#2ca868', '#34d399', '#e5a23a', '#d96b27', '#ffd56b'];
      for (let i = 0; i < COUNT; i++) {
        color.set(leafColors[i % leafColors.length]).offsetHSL(0, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08);
        leafMeshRef.current.setColorAt(i, color);
      }
      if (leafMeshRef.current.instanceColor) leafMeshRef.current.instanceColor.needsUpdate = true;
    }
    if (emberMeshRef.current) {
      const emberColors = ['#38bdf8', '#7dd3fc', '#22d3ee', '#ff9436', '#fbbf24'];
      for (let i = 0; i < COUNT; i++) {
        color.set(emberColors[i % emberColors.length]);
        emberMeshRef.current.setColorAt(i, color);
      }
      if (emberMeshRef.current.instanceColor) emberMeshRef.current.instanceColor.needsUpdate = true;
    }
  }, []);

  useEffect(() => {
    return () => {
      leafGeo.dispose();
      emberGeo.dispose();
    };
  }, [leafGeo, emberGeo]);

  useFrame(() => {
    const dt = Math.min(0.05, physicsState.simDt);
    const s = physicsState;
    const t = s.time;
    const px = s.pos.x;
    const py = s.pos.y;
    const pz = s.pos.z;

    const showLeaves = reality === 'FANTASY' || reality === 'SYNC';
    const showEmbers = reality === 'SCIFI';

    const leafMesh = leafMeshRef.current;
    const emberMesh = emberMeshRef.current;
    if (leafMesh) leafMesh.visible = showLeaves;
    if (emberMesh) emberMesh.visible = showEmbers;

    // Occasional sweeping horizontal wind gust
    const gust = Math.max(0, Math.sin(t * 0.42)) * 2.8 + 0.55;

    for (let i = 0; i < COUNT; i++) {
      let lx = sim.x[i];
      let ly = sim.y[i];
      let lz = sim.z[i];
      let st = sim.settle[i];

      if (st > 0) {
        // Brief ground settle & soft fade-out scale shrink
        st += dt;
        sim.settle[i] = st;
        if (st >= 1.8) {
          // Respawn high in the canopy above the player volume
          sim.settle[i] = 0;
          lx = px + (Math.random() - 0.5) * HALF_SPAN * 2;
          lz = pz + (Math.random() - 0.5) * HALF_SPAN * 2;
          ly = py + 10.5 + Math.random() * 5.0;
        }
      } else {
        const ph = sim.phase[i];
        if (showEmbers) {
          // Cyber-embers drift upward slightly with subtle electric jitter
          ly += dt * (0.45 + sim.fallSpeed[i] * 0.4);
          lx += Math.sin(t * 1.4 + ph) * 0.9 * dt + gust * 0.45 * dt;
          lz += Math.cos(t * 1.1 + ph) * 0.7 * dt;
          if (ly > py + 14) ly = py - 5.5;
        } else {
          // Natural aerodynamic falling leaf motion: gravity + sinusoidal flutter + gusts
          ly -= sim.fallSpeed[i] * dt;
          lx += (gust + Math.sin(t * 1.9 + ph) * 1.35) * dt;
          lz += Math.cos(t * 1.4 + ph * 1.3) * 0.85 * dt;

          // Tumble pitch / roll / yaw
          const sp = sim.spin[i];
          sim.rotX[i] += sp * 1.1 * dt;
          sim.rotY[i] += sp * 0.75 * dt;
          sim.rotZ[i] += Math.sin(t * 2.5 + ph) * 1.8 * dt;

          // Ground contact check (valley floor)
          const groundY = sampleValleyHeight(lx, lz) + 0.04;
          if (ly <= groundY) {
            ly = groundY;
            sim.settle[i] = 0.001;
            sim.rotX[i] = 0;
            sim.rotZ[i] = 0;
          }
        }
      }

      // Wrap horizontally inside 35m x 35m player-centered volume
      if (lx - px > HALF_SPAN) lx -= HALF_SPAN * 2;
      else if (lx - px < -HALF_SPAN) lx += HALF_SPAN * 2;
      if (lz - pz > HALF_SPAN) lz -= HALF_SPAN * 2;
      else if (lz - pz < -HALF_SPAN) lz += HALF_SPAN * 2;
      if (ly < py - 9.0) ly = py + 12.0 + Math.random() * 3.0;

      sim.x[i] = lx;
      sim.y[i] = ly;
      sim.z[i] = lz;

      const fadeScale = st > 0 ? Math.max(0.01, 1.0 - Math.max(0, st - 0.8) / 1.0) : 1.0;
      const sc = sim.scale[i] * fadeScale;

      _dummy.position.set(lx, ly, lz);
      _dummy.rotation.set(sim.rotX[i], sim.rotY[i], sim.rotZ[i]);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();

      if (showLeaves && leafMesh) leafMesh.setMatrixAt(i, _dummy.matrix);
      if (showEmbers && emberMesh) emberMesh.setMatrixAt(i, _dummy.matrix);
    }

    if (showLeaves && leafMesh) leafMesh.instanceMatrix.needsUpdate = true;
    if (showEmbers && emberMesh) emberMesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* Fantasy Curved 3D Falling Leaves */}
      <instancedMesh ref={leafMeshRef} args={[leafGeo, undefined, COUNT]} frustumCulled={false}>
        <meshStandardMaterial
          color="#ffffff"
          emissive="#8a4f1c"
          emissiveIntensity={0.28}
          roughness={0.72}
          metalness={0.05}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Sci-Fi Glowing Cyan-Amber Cyber-Embers & Data Motes */}
      <instancedMesh ref={emberMeshRef} args={[emberGeo, undefined, COUNT]} frustumCulled={false} visible={false}>
        <meshStandardMaterial
          color="#ffffff"
          emissive="#38bdf8"
          emissiveIntensity={1.65}
          roughness={0.2}
          metalness={0.8}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
};
