import React, { useEffect, useMemo, useRef } from 'react';
import { useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { isPlatformSolid, PlatformBox, physicsState } from '../core/PhysicsState';
import { CLOUD_TEXTURE_URL } from './PBRTextureLoader';

const MAX_RAIN = 3400;
const SPLASH_COUNT = 96;
const MIST_COUNT = 44;
const HALF_SPAN = 15.0; // 30m x 30m player-centered rain volume

// Crossed X-quad streak so rain stays crisp from every 360° camera angle
function buildRainStreakGeometry(): THREE.BufferGeometry {
  const w = 0.0058;
  const h = 0.68;
  const pos = new Float32Array([
    -w, 0, 0,  w, 0, 0,  w, h, 0,   -w, h, 0,
     0, 0, -w, 0, 0, w,  0, h, w,    0, h, -w,
  ]);
  const idx = [
    0, 1, 2,  0, 2, 3,
    4, 5, 6,  4, 6, 7,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const _dummy = new THREE.Object3D();

/**
 * GPU-Instanced 3D Slanted Rain Streaks, Ground Splash Rings & Rain-Mist Puffs.
 * - Zero per-frame GC allocations via pre-allocated Float32Arrays.
 * - Heavy rain in SCIFI (3,400), mystical gentle drizzle in FANTASY (1,600), controlled by Settings.weather!
 * - Tilted along the active wind vector matching PremiumWindGrass (~11° slant).
 */
export const RainWeatherSystem: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const weather = usePhaseShiftStore((s) => s.settings.weather);
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const splashRef = useRef<THREE.InstancedMesh>(null);
  const mistRef = useRef<THREE.Points>(null);

  const puffTex = useTexture(CLOUD_TEXTURE_URL);
  const streakGeo = useMemo(() => buildRainStreakGeometry(), []);

  // Pre-allocated simulation buffers
  const drops = useMemo(() => {
    const x = new Float32Array(MAX_RAIN);
    const y = new Float32Array(MAX_RAIN);
    const z = new Float32Array(MAX_RAIN);
    const speed = new Float32Array(MAX_RAIN);
    for (let i = 0; i < MAX_RAIN; i++) {
      x[i] = (Math.random() - 0.5) * HALF_SPAN * 2;
      y[i] = -2 + Math.random() * 20;
      z[i] = (Math.random() - 0.5) * HALF_SPAN * 2;
      speed[i] = 17.5 + Math.random() * 7.5;
    }
    return { x, y, z, speed };
  }, []);

  const splashes = useMemo(() => {
    const x = new Float32Array(SPLASH_COUNT);
    const z = new Float32Array(SPLASH_COUNT);
    const age = new Float32Array(SPLASH_COUNT);
    const dur = new Float32Array(SPLASH_COUNT);
    // Seed directly over the first solid deck so splashes appear on frame 0 in Ch 1!
    const firstDeck = platforms.find((p) => p.kind === 'solid') ?? null;
    const cx = firstDeck ? firstDeck.pos[0] : 0;
    const cz = firstDeck ? firstDeck.pos[2] : 0;
    const hw = firstDeck ? firstDeck.size[0] * 0.44 : 5;
    const hd = firstDeck ? firstDeck.size[2] * 0.44 : 3;
    for (let i = 0; i < SPLASH_COUNT; i++) {
      x[i] = cx + (Math.random() - 0.5) * 2 * hw;
      z[i] = cz + (Math.random() - 0.5) * 2 * hd;
      age[i] = Math.random();
      dur[i] = 0.28 + Math.random() * 0.26;
    }
    return { x, z, age, dur };
  }, [platforms]);

  const mistGeo = useMemo(() => {
    const arr = new Float32Array(MIST_COUNT * 3);
    for (let i = 0; i < MIST_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 28;
      arr[i * 3 + 1] = -0.5 + Math.random() * 3.2;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);

  // Color variation: cool cyan/silver streaks mixed with warm amber lantern-lit rim streaks
  useEffect(() => {
    if (!rainRef.current) return;
    const c = new THREE.Color();
    for (let i = 0; i < MAX_RAIN; i++) {
      if (i % 7 === 0) c.set('#ffc58a');       // warm amber lantern glint
      else if (i % 3 === 0) c.set('#93e5ff');  // cool cyan neon glint
      else c.set('#cfe2f5');                   // natural raindrop silver
      rainRef.current.setColorAt(i, c);
    }
    if (rainRef.current.instanceColor) rainRef.current.instanceColor.needsUpdate = true;
  }, []);

  useEffect(() => {
    return () => {
      streakGeo.dispose();
      mistGeo.dispose();
    };
  }, [streakGeo, mistGeo]);

  useFrame(() => {
    const dt = Math.min(0.05, physicsState.simDt);
    const store = usePhaseShiftStore.getState();
    const curWeather = store.settings.weather;
    const curReality = store.reality;
    const s = physicsState;

    const rainMesh = rainRef.current;
    const splashMesh = splashRef.current;
    const mistPts = mistRef.current;
    if (!rainMesh || !splashMesh || !mistPts) return;

    if (curWeather === 'off') {
      rainMesh.visible = false;
      splashMesh.visible = false;
      mistPts.visible = false;
      return;
    }

    rainMesh.visible = true;
    splashMesh.visible = true;
    mistPts.visible = true;

    const activeDrops =
      curReality === 'SCIFI'
        ? (curWeather === 'light' ? 1500 : 3400)
        : curReality === 'SYNC'
          ? (curWeather === 'light' ? 1200 : 2600)
          : (curWeather === 'light' ? 750 : 1600);

    const speedMult = curReality === 'FANTASY' ? 0.72 : 1.0;
    const windX = 3.6 * speedMult;
    const windZ = 2.1 * speedMult;
    const slantZ = -0.19;
    const slantX = 0.11;

    const px = s.pos.x;
    const py = s.pos.y;
    const pz = s.pos.z;

    // 1. Update 3D Slanted Rain Streaks inside player-centered 30m volume
    rainMesh.count = activeDrops;
    for (let i = 0; i < activeDrops; i++) {
      let lx = drops.x[i] + windX * dt;
      let ly = drops.y[i] - drops.speed[i] * speedMult * dt;
      let lz = drops.z[i] + windZ * dt;

      if (ly < py - 6.0) {
        ly = py + 15.0 + Math.random() * 4.0;
        lx = px + (Math.random() - 0.5) * HALF_SPAN * 2;
        lz = pz + (Math.random() - 0.5) * HALF_SPAN * 2;
      }
      if (lx - px > HALF_SPAN) lx -= HALF_SPAN * 2;
      else if (lx - px < -HALF_SPAN) lx += HALF_SPAN * 2;
      if (lz - pz > HALF_SPAN) lz -= HALF_SPAN * 2;
      else if (lz - pz < -HALF_SPAN) lz += HALF_SPAN * 2;

      drops.x[i] = lx;
      drops.y[i] = ly;
      drops.z[i] = lz;

      _dummy.position.set(lx, ly, lz);
      _dummy.rotation.set(slantX, 0, slantZ);
      const lenScale = curReality === 'FANTASY' ? 0.78 : 1.08;
      _dummy.scale.set(1, lenScale, 1);
      _dummy.updateMatrix();
      rainMesh.setMatrixAt(i, _dummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;

    // 2. Find current floor top Y under player for crisp micro ground splash rings
    let floorY = py;
    let floorMinX = px - 12;
    let floorMaxX = px + 12;
    let floorMinZ = pz - 6;
    let floorMaxZ = pz + 6;
    let bestScore = Infinity;
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.kind !== 'solid' || !isPlatformSolid(p, curReality)) continue;
      const top = p.pos[1] + p.size[1] * 0.5;
      const dx = Math.abs(px - p.pos[0]);
      const dy = Math.abs(py - top);
      const score = dx + dy * 3;
      if (score < bestScore) {
        bestScore = score;
        floorY = top;
        floorMinX = p.pos[0] - p.size[0] * 0.46;
        floorMaxX = p.pos[0] + p.size[0] * 0.46;
        floorMinZ = p.pos[2] - p.size[2] * 0.46;
        floorMaxZ = p.pos[2] + p.size[2] * 0.46;
      }
    }

    const activeSplashes = curWeather === 'light' ? 44 : SPLASH_COUNT;
    splashMesh.count = activeSplashes;
    for (let i = 0; i < activeSplashes; i++) {
      let a = splashes.age[i] + dt / splashes.dur[i];
      if (a >= 1.0) {
        a = 0;
        splashes.x[i] = floorMinX + Math.random() * Math.max(1, floorMaxX - floorMinX);
        splashes.z[i] = floorMinZ + Math.random() * Math.max(1, floorMaxZ - floorMinZ);
      }
      splashes.age[i] = a;
      const r = 0.04 + a * 0.24;
      _dummy.position.set(splashes.x[i], floorY + 0.038, splashes.z[i]);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(r, r, 1);
      _dummy.updateMatrix();
      splashMesh.setMatrixAt(i, _dummy.matrix);
    }
    splashMesh.instanceMatrix.needsUpdate = true;

    // 3. Soft drifting ground rain-mist puffs around player
    mistPts.position.set(px, floorY + 0.35, pz);
    mistPts.rotation.y = Math.sin(s.time * 0.14) * 0.25;
  });

  if (weather === 'off') return null;

  return (
    <group>
      {/* 3D Slanted Rain Streaks */}
      <instancedMesh ref={rainRef} args={[streakGeo, undefined, MAX_RAIN]} frustumCulled={false}>
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={weather === 'light' ? 0.16 : 0.24}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Micro Ground Splash Impact Rings */}
      <instancedMesh ref={splashRef} args={[undefined, undefined, SPLASH_COUNT]} frustumCulled={false}>
        <ringGeometry args={[0.84, 1.0, 16]} />
        <meshBasicMaterial
          color="#cfe7ff"
          transparent
          opacity={weather === 'light' ? 0.12 : 0.19}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* Subtle Low Rain-Mist Spray */}
      <points ref={mistRef} geometry={mistGeo} frustumCulled={false}>
        <pointsMaterial
          map={puffTex}
          color="#cbd5e1"
          size={2.2}
          transparent
          opacity={weather === 'light' ? 0.05 : 0.09}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
