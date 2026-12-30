import React, { useEffect, useMemo, useRef } from 'react';
import { useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  clearCombatVFXQueues,
  drainJumpGhosts,
  drainSmokePuffs,
  drainSparkBursts,
  JumpGhostEvent,
  SmokePuffEvent,
  SparkBurstEvent,
} from '../core/CombatVFXBridge';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState, sampleGroundSurface } from '../core/PhysicsState';
import { CLOUD_TEXTURE_URL } from './PBRTextureLoader';

const MAX_SPARKS = 360;
const MAX_GHOSTS = 6;
const MAX_PUFFS = 96;

const _dummy = new THREE.Object3D();
const _velDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _col = new THREE.Color();

// Pre-allocated drain scratch arrays (zero per-frame allocations!)
const _sparkEvents: SparkBurstEvent[] = [];
const _ghostEvents: JumpGhostEvent[] = [];
const _smokeEvents: SmokePuffEvent[] = [];

interface GhostSlot {
  active: boolean;
  age: number;
  dur: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isSci: boolean;
  isFlip: boolean;
}

/**
 * Unified Zero-GC GPU Combat & Traversal VFX System:
 *   - Pillar 4: Steel-on-Steel Contact Sparks (360 stretched emissive sparks, directional cone,
 *               gravity, air drag, real ground-bounce off decks + 0.06s white-amber impact flash light!)
 *   - Pillar 7: Jump Ghost Afterimages (6 pooled holographic/ink humanoid silhouettes fading 0.45 -> 0.0)
 *               + Volumetric Smoke/Mist Puffs along jump, double-jump, dash & Phase-Shift arcs.
 *   - Driven by physicsState.vfxDt: stays LIVE during 3-frame Hit-Stop, freezes dead in Time-Stop Orbit!
 */
export const CombatVFXSystem: React.FC = () => {
  const puffTex = useTexture(CLOUD_TEXTURE_URL);

  const sparkRef = useRef<THREE.InstancedMesh>(null);
  const flashLightRef = useRef<THREE.PointLight>(null);
  const ghostGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const ghostMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const puffGroupRef = useRef<THREE.Group>(null);
  const puffSpriteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const puffMatRefs = useRef<(THREE.SpriteMaterial | null)[]>([]);

  const sparkGeo = useMemo(() => {
    const g = new THREE.BoxGeometry(0.018, 0.24, 0.018);
    return g;
  }, []);

  // Pre-allocated Spark simulation typed arrays
  const sparks = useMemo(() => {
    return {
      alive: new Uint8Array(MAX_SPARKS),
      x: new Float32Array(MAX_SPARKS),
      y: new Float32Array(MAX_SPARKS),
      z: new Float32Array(MAX_SPARKS),
      vx: new Float32Array(MAX_SPARKS),
      vy: new Float32Array(MAX_SPARKS),
      vz: new Float32Array(MAX_SPARKS),
      life: new Float32Array(MAX_SPARKS),
      maxLife: new Float32Array(MAX_SPARKS),
      cursor: 0,
      flashTimer: 0,
      flashX: 0,
      flashY: 0,
      flashZ: 0,
    };
  }, []);

  // Pre-allocated Ghost silhouette pool
  const ghosts = useMemo<GhostSlot[]>(
    () =>
      Array.from({ length: MAX_GHOSTS }).map(() => ({
        active: false,
        age: 0,
        dur: 0.42,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        isSci: true,
        isFlip: false,
      })),
    []
  );
  const ghostCursorRef = useRef(0);

  // Staggered echo queue for 2nd/3rd ghost snapshot at takeoff
  const echoTimerRef = useRef<{ remaining: number; timer: number; yaw: number; reality: 'SCIFI' | 'FANTASY' | 'SYNC'; isFlip: boolean } | null>(null);

  // Pre-allocated Smoke Puff typed arrays
  const puffs = useMemo(() => {
    return {
      alive: new Uint8Array(MAX_PUFFS),
      x: new Float32Array(MAX_PUFFS),
      y: new Float32Array(MAX_PUFFS),
      z: new Float32Array(MAX_PUFFS),
      vx: new Float32Array(MAX_PUFFS),
      vy: new Float32Array(MAX_PUFFS),
      vz: new Float32Array(MAX_PUFFS),
      age: new Float32Array(MAX_PUFFS),
      dur: new Float32Array(MAX_PUFFS),
      size: new Float32Array(MAX_PUFFS),
      cursor: 0,
    };
  }, []);

  useEffect(() => {
    return () => {
      sparkGeo.dispose();
      clearCombatVFXQueues();
    };
  }, [sparkGeo]);

  const spawnGhostSlot = (x: number, y: number, z: number, yaw: number, isSci: boolean, isFlip: boolean) => {
    const idx = ghostCursorRef.current % MAX_GHOSTS;
    ghostCursorRef.current++;
    const sl = ghosts[idx];
    sl.active = true;
    sl.age = 0;
    sl.dur = 0.42;
    sl.x = x;
    sl.y = y;
    sl.z = z;
    sl.yaw = yaw;
    sl.isSci = isSci;
    sl.isFlip = isFlip;
  };

  useFrame(() => {
    const dt = physicsState.vfxDt; // LIVE during Hit-Stop (3 frames), 0.0 during Time-Stop Orbit!
    const reality = usePhaseShiftStore.getState().reality;

    // 1. Drain newly emitted VFX events (only when not frozen in Time-Stop)
    if (dt > 0) {
      _sparkEvents.length = 0;
      if (drainSparkBursts(_sparkEvents) > 0 && sparkRef.current) {
        for (let b = 0; b < _sparkEvents.length; b++) {
          const ev = _sparkEvents[b];
          // 0.06s high-intensity white-amber steel-on-steel flash light
          sparks.flashTimer = 0.065;
          sparks.flashX = ev.x;
          sparks.flashY = ev.y;
          sparks.flashZ = ev.z;

          const count = Math.min(140, Math.max(40, ev.count));
          for (let k = 0; k < count; k++) {
            const idx = sparks.cursor % MAX_SPARKS;
            sparks.cursor++;
            sparks.alive[idx] = 1;
            sparks.x[idx] = ev.x;
            sparks.y[idx] = ev.y;
            sparks.z[idx] = ev.z;

            // Directional cone spread along collision normal
            const spd = 6.5 + Math.random() * 14.5;
            const spread = 1.15;
            sparks.vx[idx] = (ev.nx + (Math.random() - 0.5) * spread * 2) * spd * 0.68;
            sparks.vy[idx] = (Math.max(0.25, ev.ny) + Math.random() * 0.9) * spd * 0.72;
            sparks.vz[idx] = (ev.nz + (Math.random() - 0.5) * spread * 2) * spd * 0.68;
            sparks.maxLife[idx] = 0.28 + Math.random() * 0.42;
            sparks.life[idx] = sparks.maxLife[idx];

            if (ev.style === 'emerald') _col.set(k % 2 === 0 ? '#6ee7b7' : '#fde68a');
            else if (ev.style === 'sync') _col.set(k % 2 === 0 ? '#67e8f9' : '#fbbf24');
            else _col.set(k % 3 === 0 ? '#ffffff' : k % 3 === 1 ? '#ffd88a' : '#ff9436');
            sparkRef.current.setColorAt(idx, _col);
          }
        }
        if (sparkRef.current.instanceColor) sparkRef.current.instanceColor.needsUpdate = true;
      }

      _ghostEvents.length = 0;
      if (drainJumpGhosts(_ghostEvents) > 0) {
        for (let i = 0; i < _ghostEvents.length; i++) {
          const g = _ghostEvents[i];
          const isSci = g.reality === 'SCIFI';
          spawnGhostSlot(g.x, g.y, g.z, g.yaw, isSci, g.pose === 'flip');
          // Queue 2 staggered trailing ghost silhouettes (55ms & 110ms)
          echoTimerRef.current = {
            remaining: 2,
            timer: 0.055,
            yaw: g.yaw,
            reality: g.reality,
            isFlip: g.pose === 'flip',
          };
        }
      }

      if (echoTimerRef.current) {
        echoTimerRef.current.timer -= dt;
        if (echoTimerRef.current.timer <= 0) {
          const ec = echoTimerRef.current;
          spawnGhostSlot(
            physicsState.pos.x,
            physicsState.pos.y,
            physicsState.pos.z,
            physicsState.facingYaw,
            ec.reality === 'SCIFI',
            ec.isFlip
          );
          ec.remaining--;
          if (ec.remaining <= 0) echoTimerRef.current = null;
          else ec.timer = 0.055;
        }
      }

      _smokeEvents.length = 0;
      if (drainSmokePuffs(_smokeEvents) > 0) {
        for (let i = 0; i < _smokeEvents.length; i++) {
          const sm = _smokeEvents[i];
          const idx = puffs.cursor % MAX_PUFFS;
          puffs.cursor++;
          puffs.alive[idx] = 1;
          puffs.x[idx] = sm.x;
          puffs.y[idx] = sm.y;
          puffs.z[idx] = sm.z;
          puffs.vx[idx] = sm.vx;
          puffs.vy[idx] = sm.vy;
          puffs.vz[idx] = sm.vz;
          puffs.age[idx] = 0;
          puffs.dur[idx] = 0.55 + Math.random() * 0.35;
          puffs.size[idx] = sm.size;
          const smMat = puffMatRefs.current[idx];
          if (smMat) smMat.color.set(sm.color);
        }
      }
    }

    // 2. Step Contact Sparks (gravity, drag, real ground bounce!)
    const sMesh = sparkRef.current;
    if (sMesh) {
      let activeCount = 0;
      for (let i = 0; i < MAX_SPARKS; i++) {
        if (!sparks.alive[i]) continue;
        if (dt > 0) {
          sparks.life[i] -= dt;
          if (sparks.life[i] <= 0) {
            sparks.alive[i] = 0;
            continue;
          }
          // Gravity + air drag
          sparks.vy[i] -= 22.0 * dt;
          const drag = Math.max(0, 1 - 1.8 * dt);
          sparks.vx[i] *= drag;
          sparks.vz[i] *= drag;

          let nx = sparks.x[i] + sparks.vx[i] * dt;
          let ny = sparks.y[i] + sparks.vy[i] * dt;
          let nz = sparks.z[i] + sparks.vz[i] * dt;

          // Real ground-bounce physics off active deck/stone surface!
          const gs = sampleGroundSurface(nx, nz, sparks.y[i] + 0.3, reality, 2.2);
          if (gs.found && ny <= gs.y + 0.02 && sparks.vy[i] < 0) {
            ny = gs.y + 0.02;
            sparks.vy[i] = -sparks.vy[i] * 0.44;
            sparks.vx[i] *= 0.72;
            sparks.vz[i] *= 0.72;
          }

          sparks.x[i] = nx;
          sparks.y[i] = ny;
          sparks.z[i] = nz;
        }

        const frac = Math.max(0.01, sparks.life[i] / sparks.maxLife[i]);
        const vx = sparks.vx[i];
        const vy = sparks.vy[i];
        const vz = sparks.vz[i];
        const spd = Math.hypot(vx, vy, vz);
        _dummy.position.set(sparks.x[i], sparks.y[i], sparks.z[i]);
        if (spd > 0.05) {
          _velDir.set(vx / spd, vy / spd, vz / spd);
          _dummy.quaternion.setFromUnitVectors(_upAxis, _velDir);
        }
        const stretch = Math.min(2.6, 0.45 + spd * 0.14) * frac;
        _dummy.scale.set(frac * 0.9, stretch, frac * 0.9);
        _dummy.updateMatrix();
        sMesh.setMatrixAt(activeCount++, _dummy.matrix);
      }
      sMesh.count = activeCount;
      sMesh.instanceMatrix.needsUpdate = true;
    }

    // Brief 0.06s white-amber steel-clash impact flash light
    if (flashLightRef.current) {
      if (dt > 0 && sparks.flashTimer > 0) {
        sparks.flashTimer = Math.max(0, sparks.flashTimer - dt);
      }
      if (sparks.flashTimer > 0) {
        const f = sparks.flashTimer / 0.065;
        flashLightRef.current.position.set(sparks.flashX, sparks.flashY, sparks.flashZ);
        flashLightRef.current.intensity = 42.0 * f;
      } else {
        flashLightRef.current.intensity = 0;
      }
    }

    // 3. Step Translucent Jump Ghost Afterimages (opacity 0.45 -> 0.0 over 0.42s)
    for (let i = 0; i < MAX_GHOSTS; i++) {
      const sl = ghosts[i];
      const grp = ghostGroupRefs.current[i];
      const mat = ghostMatRefs.current[i];
      if (!grp || !mat) continue;
      if (!sl.active) {
        grp.visible = false;
        continue;
      }
      if (dt > 0) {
        sl.age += dt;
        if (sl.age >= sl.dur) {
          sl.active = false;
          grp.visible = false;
          continue;
        }
      }
      const fade = 1 - sl.age / sl.dur;
      grp.visible = true;
      grp.position.set(sl.x, sl.y + 0.9, sl.z);
      grp.rotation.set(sl.isFlip ? sl.age * 7.5 : 0, sl.yaw, 0);
      grp.scale.setScalar(0.96 + (1 - fade) * 0.22);
      const colHex = sl.isSci ? '#38e8ff' : '#34d399';
      mat.color.set(colHex);
      mat.opacity = 0.28 * fade * fade;
      const bodyMesh = grp.children[1] as THREE.Mesh | undefined;
      if (bodyMesh?.material) {
        const bm = bodyMesh.material as THREE.MeshBasicMaterial;
        bm.color.set(sl.isSci ? '#22d3ee' : '#10b981');
        bm.opacity = 0.22 * fade * fade;
      }
      const ringMesh = grp.children[2] as THREE.Mesh | undefined;
      if (ringMesh?.material) {
        const rm = ringMesh.material as THREE.MeshBasicMaterial;
        rm.color.set(sl.isSci ? '#67e8f9' : '#fde68a');
        rm.opacity = 0.26 * fade;
      }
    }

    // 4. Step Volumetric Smoke / Mist Puffs (wind-drift + expand + fade)
    for (let i = 0; i < MAX_PUFFS; i++) {
      const sp = puffSpriteRefs.current[i];
      const mat = puffMatRefs.current[i];
      if (!sp || !mat) continue;
      if (!puffs.alive[i]) {
        sp.visible = false;
        continue;
      }
      if (dt > 0) {
        puffs.age[i] += dt;
        if (puffs.age[i] >= puffs.dur[i]) {
          puffs.alive[i] = 0;
          sp.visible = false;
          continue;
        }
        puffs.x[i] += (puffs.vx[i] + 0.86 * 0.9) * dt;
        puffs.y[i] += (puffs.vy[i] + 0.25) * dt;
        puffs.z[i] += (puffs.vz[i] + 0.51 * 0.9) * dt;
        puffs.vx[i] *= Math.max(0, 1 - 2.5 * dt);
        puffs.vz[i] *= Math.max(0, 1 - 2.5 * dt);
      }
      const p = puffs.age[i] / puffs.dur[i];
      const sc = puffs.size[i] * (0.7 + p * 1.45);
      sp.visible = true;
      sp.position.set(puffs.x[i], puffs.y[i], puffs.z[i]);
      sp.scale.set(sc, sc, 1);
      mat.opacity = (1 - p) * (1 - p) * 0.36;
    }
  });

  return (
    <group>
      {/* Pillar 4: High-Velocity Stretched Emissive Contact Sparks */}
      <instancedMesh ref={sparkRef} args={[sparkGeo, undefined, MAX_SPARKS]} frustumCulled={false}>
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>

      {/* Brief 0.06s Steel-on-Steel Impact Flash Light */}
      <pointLight ref={flashLightRef} color="#fff1d6" intensity={0} distance={14} decay={2} />

      {/* Pillar 7: 6 Pooled Sleek Translucent Jump Ghost Silhouette Afterimages */}
      {Array.from({ length: MAX_GHOSTS }).map((_, i) => (
        <group
          key={`ghost-${i}`}
          ref={(el) => { ghostGroupRefs.current[i] = el; }}
          visible={false}
        >
          {/* Head + tapered torso silhouette (NO raw wireframe debug capsules!) */}
          <mesh position={[0, 0.68, 0]}>
            <sphereGeometry args={[0.14, 12, 10]} />
            <meshBasicMaterial
              ref={(el) => { ghostMatRefs.current[i] = el; }}
              color="#38e8ff"
              transparent
              opacity={0.22}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.20, 0.14, 0.68, 12]} />
            <meshBasicMaterial
              color="#22d3ee"
              transparent
              opacity={0.14}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.38, 0.54, 24]} />
            <meshBasicMaterial
              color="#67e8f9"
              transparent
              opacity={0.18}
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      ))}

      {/* Pillar 7: 96 Soft Expanding Volumetric Smoke / Mist Puffs */}
      <group ref={puffGroupRef}>
        {Array.from({ length: MAX_PUFFS }).map((_, i) => (
          <sprite
            key={`puff-${i}`}
            ref={(el) => { puffSpriteRefs.current[i] = el; }}
            visible={false}
          >
            <spriteMaterial
              ref={(el) => { puffMatRefs.current[i] = el; }}
              map={puffTex}
              color="#a5f3fc"
              transparent
              opacity={0.32}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        ))}
      </group>
    </group>
  );
};
