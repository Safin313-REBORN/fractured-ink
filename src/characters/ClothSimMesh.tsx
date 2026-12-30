import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { physicsState } from '../core/PhysicsState';
import { usePBRMaterialSet } from '../worlds/PBRTextureLoader';

interface ClothSimMeshProps {
  /** Local attachment offset relative to character origin (feet at y=0, forward=+Z) */
  anchorOffset: [number, number, number];
  /** Strip width (m) at top */
  widthTop: number;
  /** Strip width (m) at bottom hem */
  widthBot: number;
  /** Total cloth length (m) */
  length: number;
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  /** Optional glowing trim stripe color on bottom hem */
  trimColor?: string;
  /** Subtle flare outward in X/Z */
  biasX?: number;
  biasZ?: number;
}

const ROWS = 6;
const COLS = 3;
const COUNT = ROWS * COLS;

const _worldAnchor = new THREE.Vector3();
const _charRight = new THREE.Vector3();
const _charFwd = new THREE.Vector3();
const _charPos = new THREE.Vector3();
const _eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');
const _quatTmp = new THREE.Quaternion();

/**
 * Pillar 5: NaN-Proof Real-Time Verlet Cloth Physics Ribbon (6x3 grid, 3 iterations).
 * - Driven by gravity, rearward drape, character velocity air drag, rotational centrifugal flare,
 *   and global wind vector (0.86, 0.51).
 * - Capsule/floor collision keeps coat tails & cloak flowing cleanly above the ground & outside legs.
 * - Sanitizes all computed vertex normals to eliminate any degenerate zero-area triangle NaN values
 *   that could otherwise contaminate Bloom/DepthOfField mip buffers!
 * - Freezes solid mid-flare when physicsState.simDt === 0 (Hit-Stop / Time-Stop Orbit!).
 */
export const ClothSimMesh: React.FC<ClothSimMeshProps> = ({
  anchorOffset,
  widthTop,
  widthBot,
  length,
  color,
  emissive = '#000000',
  emissiveIntensity = 0,
  roughness = 0.72,
  metalness = 0.22,
  trimColor,
  biasX = 0,
  biasZ = -0.22,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const trimRef = useRef<THREE.Mesh>(null);
  const linenTex = usePBRMaterialSet('roughLinen', 2, 2);
  const initializedRef = useRef(false);
  const lastXRef = useRef(0);
  const lastYRef = useRef(0);
  const lastZRef = useRef(0);

  // Pre-allocated typed arrays (ZERO per-frame GC allocations)
  const sim = useMemo(() => {
    const px = new Float32Array(COUNT);
    const py = new Float32Array(COUNT);
    const pz = new Float32Array(COUNT);
    const ox = new Float32Array(COUNT);
    const oy = new Float32Array(COUNT);
    const oz = new Float32Array(COUNT);
    const restH = new Float32Array(ROWS);
    const segV = length / (ROWS - 1);
    for (let r = 0; r < ROWS; r++) {
      const f = r / (ROWS - 1);
      restH[r] = THREE.MathUtils.lerp(widthTop, widthBot, f) / (COLS - 1);
    }
    return { px, py, pz, ox, oy, oz, restH, segV };
  }, [widthTop, widthBot, length]);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(COUNT * 3);
    const norm = new Float32Array(COUNT * 3);
    const uvs = new Float32Array(COUNT * 2);
    for (let i = 0; i < COUNT; i++) {
      norm[i * 3 + 2] = -1;
      const r = Math.floor(i / COLS);
      const c = i % COLS;
      uvs[i * 2] = c / (COLS - 1);
      uvs[i * 2 + 1] = r / (ROWS - 1);
    }
    const idx: number[] = [];
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = r * COLS + c;
        const b = a + 1;
        const d = (r + 1) * COLS + c;
        const e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(idx);
    return g;
  }, []);

  const trimGeo = useMemo(() => {
    if (!trimColor) return null;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(COLS * 2 * 3);
    const idx = [0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  }, [trimColor]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      trimGeo?.dispose();
    };
  }, [geometry, trimGeo]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const s = physicsState;
    const simDt = s.simDt;

    _eulerTmp.set(0, s.facingYaw, 0, 'YXZ');
    _quatTmp.setFromEuler(_eulerTmp);
    _charRight.set(1, 0, 0).applyQuaternion(_quatTmp);
    _charFwd.set(0, 0, 1).applyQuaternion(_quatTmp);
    _charPos.set(s.pos.x, s.pos.y, s.pos.z);

    // Anchor world position
    _worldAnchor.set(anchorOffset[0], anchorOffset[1], anchorOffset[2]).applyQuaternion(_quatTmp).add(_charPos);

    // Detect teleport / respawn / first init -> reset cloth cleanly with zero stretching!
    const jumpDist = Math.hypot(
      _worldAnchor.x - lastXRef.current,
      _worldAnchor.y - lastYRef.current,
      _worldAnchor.z - lastZRef.current
    );
    if (!initializedRef.current || jumpDist > 2.8) {
      initializedRef.current = true;
      for (let r = 0; r < ROWS; r++) {
        const f = r / (ROWS - 1);
        const halfW = THREE.MathUtils.lerp(widthTop, widthBot, f) * 0.5;
        for (let c = 0; c < COLS; c++) {
          const i = r * COLS + c;
          const t = c / (COLS - 1) - 0.5;
          const x = _worldAnchor.x + _charRight.x * (t * 2 * halfW + biasX * f) + _charFwd.x * (biasZ * f);
          const y = _worldAnchor.y - r * sim.segV * 0.94;
          const z = _worldAnchor.z + _charRight.z * (t * 2 * halfW + biasX * f) + _charFwd.z * (biasZ * f);
          sim.px[i] = sim.ox[i] = x;
          sim.py[i] = sim.oy[i] = y;
          sim.pz[i] = sim.oz[i] = z;
        }
      }
    }
    lastXRef.current = _worldAnchor.x;
    lastYRef.current = _worldAnchor.y;
    lastZRef.current = _worldAnchor.z;

    // Pin top row firmly to character torso/shoulders
    for (let c = 0; c < COLS; c++) {
      const tc = c / (COLS - 1) - 0.5;
      sim.px[c] = _worldAnchor.x + _charRight.x * tc * widthTop;
      sim.py[c] = _worldAnchor.y;
      sim.pz[c] = _worldAnchor.z + _charRight.z * tc * widthTop;
      sim.ox[c] = sim.px[c];
      sim.oy[c] = sim.py[c];
      sim.oz[c] = sim.pz[c];
    }

    // Verlet integration (freezes solid mid-flare when simDt === 0!)
    if (simDt > 0) {
      const dt = Math.min(0.022, simDt);
      const dt2 = dt * dt;
      const tNow = s.time;
      const damping = 0.88;

      const gust = 1.45 + Math.sin(tNow * 2.1 + anchorOffset[0] * 4) * 0.95;
      const windX = 0.86 * gust;
      const windZ = 0.51 * gust;

      // Natural rearward drape + centrifugal flare on turns & slashes
      const spinFlare = Math.min(14, Math.abs(s.turnRate) * 6.5 + (s.slashTimer > 0 ? 9.5 : 0));
      const drapeBack = 3.2 + spinFlare;

      for (let r = 1; r < ROWS; r++) {
        const rowFrac = r / (ROWS - 1);
        for (let c = 0; c < COLS; c++) {
          const i = r * COLS + c;
          const vx = (sim.px[i] - sim.ox[i]) * damping;
          const vy = (sim.py[i] - sim.oy[i]) * damping;
          const vz = (sim.pz[i] - sim.oz[i]) * damping;
          sim.ox[i] = sim.px[i];
          sim.oy[i] = sim.py[i];
          sim.oz[i] = sim.pz[i];

          const flutter = Math.sin(tNow * 8.2 + r * 1.4 + c * 2.1) * 1.15 * rowFrac;
          const ax = windX + flutter - s.vel.x * 1.1 - _charFwd.x * drapeBack + _charRight.x * (biasX * 4.0);
          const ay = -13.5 + Math.abs(s.vel.y) * 0.15;
          const az = windZ - s.vel.z * 1.1 - _charFwd.z * drapeBack + _charRight.z * (biasX * 4.0);

          sim.px[i] += vx + ax * dt2;
          sim.py[i] += vy + ay * dt2;
          sim.pz[i] += vz + az * dt2;
        }
      }

      // 3-iteration distance constraints + torso/thigh collision push-out + floor clearance
      const colCenterX = s.pos.x + _charFwd.x * 0.04;
      const colCenterZ = s.pos.z + _charFwd.z * 0.04;
      const minFloorY = s.pos.y + 0.24; // keeps hem cleanly above boots/ground so cloth never pools flat!

      for (let iter = 0; iter < 3; iter++) {
        for (let r = 0; r < ROWS - 1; r++) {
          for (let c = 0; c < COLS; c++) {
            const a = r * COLS + c;
            const b = (r + 1) * COLS + c;
            const dx = sim.px[b] - sim.px[a];
            const dy = sim.py[b] - sim.py[a];
            const dz = sim.pz[b] - sim.pz[a];
            const d = Math.hypot(dx, dy, dz) || 0.0001;
            const diff = (d - sim.segV) / d;
            if (r === 0) {
              sim.px[b] -= dx * diff;
              sim.py[b] -= dy * diff;
              sim.pz[b] -= dz * diff;
            } else {
              sim.px[a] += dx * diff * 0.5;
              sim.py[a] += dy * diff * 0.5;
              sim.pz[a] += dz * diff * 0.5;
              sim.px[b] -= dx * diff * 0.5;
              sim.py[b] -= dy * diff * 0.5;
              sim.pz[b] -= dz * diff * 0.5;
            }
          }
        }
        for (let r = 1; r < ROWS; r++) {
          const rest = sim.restH[r];
          for (let c = 0; c < COLS - 1; c++) {
            const a = r * COLS + c;
            const b = a + 1;
            const dx = sim.px[b] - sim.px[a];
            const dy = sim.py[b] - sim.py[a];
            const dz = sim.pz[b] - sim.pz[a];
            const d = Math.hypot(dx, dy, dz) || 0.0001;
            const diff = (d - rest) / d;
            sim.px[a] += dx * diff * 0.5;
            sim.py[a] += dy * diff * 0.5;
            sim.pz[a] += dz * diff * 0.5;
            sim.px[b] -= dx * diff * 0.5;
            sim.py[b] -= dy * diff * 0.5;
            sim.pz[b] -= dz * diff * 0.5;
          }
        }
        for (let i = COLS; i < COUNT; i++) {
          const relY = sim.py[i] - s.pos.y;
          if (relY > 0.05 && relY < 1.38) {
            const dx = sim.px[i] - colCenterX;
            const dz = sim.pz[i] - colCenterZ;
            const dist = Math.hypot(dx, dz);
            const minR = 0.25;
            if (dist < minR && dist > 0.0001) {
              const push = (minR - dist) / dist;
              sim.px[i] += dx * push;
              sim.pz[i] += dz * push;
            }
          }
          if (sim.py[i] < minFloorY) sim.py[i] = minFloorY;
        }
      }
    }

    // Write sanitized positions & compute NaN-safe normals (prevents Bloom/DoF blackouts!)
    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < COUNT; i++) {
      const x = Number.isFinite(sim.px[i]) ? sim.px[i] : _worldAnchor.x;
      const y = Number.isFinite(sim.py[i]) ? sim.py[i] : _worldAnchor.y;
      const z = Number.isFinite(sim.pz[i]) ? sim.pz[i] : _worldAnchor.z;
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
    geometry.computeVertexNormals();

    const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < COUNT; i++) {
      const nx = normAttr.getX(i);
      const ny = normAttr.getY(i);
      const nz = normAttr.getZ(i);
      const lenSq = nx * nx + ny * ny + nz * nz;
      if (!Number.isFinite(lenSq) || lenSq < 0.0001) {
        normAttr.setXYZ(i, -_charFwd.x, 0.15, -_charFwd.z);
      }
    }
    normAttr.needsUpdate = true;

    // Hem trim ribbon uses MeshBasicMaterial (zero normal dependency, crisp glow!)
    if (trimRef.current && trimGeo) {
      const tAttr = trimGeo.getAttribute('position') as THREE.BufferAttribute;
      const rBot = ROWS - 1;
      for (let c = 0; c < COLS; c++) {
        const iTop = (rBot - 1) * COLS + c;
        const iBot = rBot * COLS + c;
        const mx = sim.px[iBot] + (sim.px[iTop] - sim.px[iBot]) * 0.32;
        const my = sim.py[iBot] + (sim.py[iTop] - sim.py[iBot]) * 0.32;
        const mz = sim.pz[iBot] + (sim.pz[iTop] - sim.pz[iBot]) * 0.32;
        tAttr.setXYZ(c, mx, my, mz);
        tAttr.setXYZ(COLS + c, sim.px[iBot], sim.py[iBot], sim.pz[iBot]);
      }
      tAttr.needsUpdate = true;
    }
  });

  return (
    <group>
      <mesh ref={meshRef} geometry={geometry} frustumCulled={false} castShadow>
        <meshStandardMaterial
          map={linenTex.map}
          normalMap={linenTex.normalMap}
          roughnessMap={linenTex.roughnessMap}
          aoMap={linenTex.aoMap}
          aoMapIntensity={0.65}
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          roughness={roughness}
          metalness={metalness}
          side={THREE.DoubleSide}
        />
      </mesh>
      {trimGeo && trimColor && (
        <mesh ref={trimRef} geometry={trimGeo} frustumCulled={false}>
          <meshBasicMaterial
            color={trimColor}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
};
