import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PlatformBox, physicsState } from '../core/PhysicsState';

const TOTAL_BLADES = 10500;
const DECK_EDGE_MAX = 2200;

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Builds a curved 4-segment tapered 3D grass blade (uv.y = 0 locked at root, 1 at tip). */
function buildCurvedBladeGeometry(): THREE.BufferGeometry {
  const segs = 4;
  const baseHalfW = 0.044;
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * 1.0; // normalized height; scaled per-instance to 0.25–0.65m
    const z = Math.pow(t, 1.8) * 0.14;
    const halfW = baseHalfW * (1.0 - Math.pow(t, 1.35));

    if (i === segs) {
      // Single crisp tip vertex
      pos.push(0, y, z);
      norm.push(0, 0.85, 0.52);
      uv.push(0.5, 1.0);
    } else {
      pos.push(-halfW, y, z, halfW, y, z);
      norm.push(-0.18, 0.86, 0.48, 0.18, 0.86, 0.48);
      uv.push(0.0, t, 1.0, t);
    }
  }

  for (let i = 0; i < segs - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    idx.push(a, b, c, b, d, c);
  }
  // Tip triangle
  const lastPair = (segs - 1) * 2;
  idx.push(lastPair, lastPair + 1, lastPair + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

const SHRINE_SPOTS: [number, number, number][] = [
  [4, -13.5, 4.2],
  [24, -14.2, 4.6],
  [43, -13.0, 4.4],
];

/**
 * High-Density GPU-Instanced Wind-Reactive 3D Grass (10,500 blades, single draw call).
 * - Multi-segment curved tapered blades with per-instance height, yaw, lean & color variation.
 * - Custom onBeforeCompile shader on MeshStandardMaterial so blades receive PCSS soft shadows
 *   and warm flickering dusk lantern pools!
 * - World-space 2D Simplex noise rolling wind gusts + secondary blade flutter.
 * - Interactive 1.25m-radius player-step bending with elevation gating.
 * - Root-to-tip ambient gradient + warm dusk/lantern backlit tip translucency.
 */
export const PremiumWindGrass: React.FC<{
  platforms: PlatformBox[];
  sampleValleyHeight: (x: number, z: number) => number;
}> = ({ platforms, sampleValleyHeight }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const uniformsRef = useRef({
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(0.86, 0.51).normalize() },
    uWindStrength: { value: 0.44 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
  });

  const bladeGeo = useMemo(() => buildCurvedBladeGeometry(), []);

  const grassMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff', // preserves per-instance mossy emerald/jade/olive variation
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniformsRef.current.uTime;
      shader.uniforms.uWindDir = uniformsRef.current.uWindDir;
      shader.uniforms.uWindStrength = uniformsRef.current.uWindStrength;
      shader.uniforms.uPlayerPos = uniformsRef.current.uPlayerPos;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform vec2 uWindDir;
           uniform float uWindStrength;
           uniform vec3 uPlayerPos;
           varying float vBladeTip;

           // Lightweight 2D Simplex Noise (Ashima Arts)
           vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
           vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
           vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }
           float snoise(vec2 v) {
             const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
             vec2 i  = floor(v + dot(v, C.yy));
             vec2 x0 = v - i + dot(i, C.xx);
             vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
             vec4 x12 = x0.xyxy + C.xxzz;
             x12.xy -= i1;
             i = mod289(i);
             vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
             vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
             m = m * m;
             m = m * m;
             vec3 x = 2.0 * fract(p * C.www) - 1.0;
             vec3 h = abs(x) - 0.5;
             vec3 ox = floor(x + 0.5);
             vec3 a0 = x - ox;
             m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
             vec3 g;
             g.x = a0.x * x0.x + h.x * x0.y;
             g.yz = a0.yz * x12.xz + h.yz * x12.yw;
             return 130.0 * dot(m, g);
           }`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vBladeTip = uv.y;
           float bendFactor = max(0.0, uv.y) * max(0.0, uv.y);
           vec2 worldDisp = vec2(0.0);
           float pressDown = 0.0;

           #ifdef USE_INSTANCING
             vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
             // 1. Primary rolling wind gust wave + secondary high-frequency blade flutter
             float gust = snoise(instOrigin.xz * 0.14 - uWindDir * uTime * 0.65);
             float flutter = snoise(instOrigin.xz * 0.92 + vec2(uTime * 2.3, -uTime * 1.85)) * 0.28;
             float windAmt = (gust * 0.72 + 0.35 + flutter) * uWindStrength;
             worldDisp += uWindDir * windAmt;

             // 2. Interactive Player-Step Bending (1.25m radius, elevation-gated!)
             vec3 toBlade = instOrigin - uPlayerPos;
             float distXZ = length(toBlade.xz);
             float elevMask = smoothstep(1.9, 0.2, abs(toBlade.y));
             float pushMask = smoothstep(1.25, 0.08, distXZ) * elevMask;
             if (pushMask > 0.001) {
               vec2 pushDir = distXZ > 0.01 ? (toBlade.xz / distXZ) : uWindDir;
               worldDisp += pushDir * (pushMask * 0.95);
               pressDown = pushMask * 0.36;
             }

             // Transform world XZ displacement into instance-local XZ space
             vec2 bX = vec2(instanceMatrix[0][0], instanceMatrix[0][2]);
             vec2 bZ = vec2(instanceMatrix[2][0], instanceMatrix[2][2]);
             float lenX2 = max(0.0001, dot(bX, bX));
             float lenZ2 = max(0.0001, dot(bZ, bZ));
             transformed.x += (dot(worldDisp, bX) / lenX2) * bendFactor;
             transformed.z += (dot(worldDisp, bZ) / lenZ2) * bendFactor;
             transformed.y -= pressDown * bendFactor;
           #endif`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vBladeTip;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           // Natural root-to-tip ambient shade + warm dusk/lantern backlit tip translucency
           float rootAO = mix(0.45, 1.15, vBladeTip);
           diffuseColor.rgb *= rootAO;
           totalEmissiveRadiance += vec3(0.08, 0.06, 0.02) * pow(max(0.0001, vBladeTip), 2.4);`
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

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const rng = mulberry32(90817);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [
      new THREE.Color('#1c5f3f'), // deep mossy green
      new THREE.Color('#287a4e'), // lush forest jade
      new THREE.Color('#388b4e'), // sunlit emerald
      new THREE.Color('#538e46'), // warm olive
      new THREE.Color('#6f8f43'), // dusk amber-tipped grass
    ];

    let idx = 0;

    // 1. Border tufts hugging mossy edges of Fantasy/Shared stone decks (never inside center walkway!)
    for (const p of solidDecks) {
      if (idx >= DECK_EDGE_MAX) break;
      const per = Math.min(260, Math.floor(p.size[0] * 18));
      for (let k = 0; k < per && idx < DECK_EDGE_MAX; k++) {
        const side = rng() > 0.5 ? 1 : -1;
        const x = p.pos[0] + (rng() - 0.5) * (p.size[0] - 0.25);
      // Border tufts hugging the outer mossy rim cleanly outside the walkway trim rail
      const z = p.pos[2] + side * (p.size[2] * 0.5 - 0.05 + (rng() - 0.5) * 0.08);
        const h = 0.26 + rng() * 0.34;
        dummy.position.set(x, p.pos[1] + p.size[1] * 0.5 - 0.02, z);
        dummy.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI * 2, (rng() - 0.5) * 0.22);
        dummy.scale.set(0.85 + rng() * 0.45, h, 0.85 + rng() * 0.45);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);

        color.copy(palette[Math.floor(rng() * palette.length)]).offsetHSL(0, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.08);
        mesh.setColorAt(idx, color);
        idx++;
      }
    }

    // 2. Lush rolling valley terrain field (excludes stone shrine footprints!)
    let guard = 0;
    while (idx < TOTAL_BLADES && guard < TOTAL_BLADES * 3) {
      guard++;
      const x = -28 + rng() * 108;
      const z = -42 + rng() * 68;

      // Exclude shrine statue footprints
      let blocked = false;
      for (const [sx, sz, sr] of SHRINE_SPOTS) {
        if ((x - sx) * (x - sx) + (z - sz) * (z - sz) < sr * sr) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const y = sampleValleyHeight(x, z);
      const h = 0.30 + rng() * 0.48;
      const widthScale = 1.45 + rng() * 1.1; // slightly fuller in valley midground
      dummy.position.set(x, y - 0.03, z);
      dummy.rotation.set((rng() - 0.5) * 0.26, rng() * Math.PI * 2, (rng() - 0.5) * 0.26);
      dummy.scale.set(widthScale, h * 1.6, widthScale);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);

      color.copy(palette[Math.floor(rng() * palette.length)]).offsetHSL(0, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.09);
      mesh.setColorAt(idx, color);
      idx++;
    }

    mesh.count = idx;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [solidDecks, sampleValleyHeight]);

  useEffect(() => {
    return () => {
      bladeGeo.dispose();
      grassMat.dispose();
    };
  }, [bladeGeo, grassMat]);

  useFrame(() => {
    const s = physicsState;
    uniformsRef.current.uTime.value = s.time;
    uniformsRef.current.uPlayerPos.value.set(s.pos.x, s.pos.y, s.pos.z);
    // Gentle organic wind strength swell
    uniformsRef.current.uWindStrength.value = 0.42 + Math.sin(s.time * 0.52) * 0.16;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[bladeGeo, grassMat, TOTAL_BLADES]}
      receiveShadow
      castShadow={false}
      frustumCulled={false}
    />
  );
};
