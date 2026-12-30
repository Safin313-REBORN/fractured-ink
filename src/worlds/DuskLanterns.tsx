import React, { useEffect, useMemo, useRef } from 'react';
import { useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { isLayerActive, PlatformBox, physicsState } from '../core/PhysicsState';
import { CLOUD_TEXTURE_URL, usePBRMaterialSet } from './PBRTextureLoader';

interface LanternAnchor {
  id: string;
  x: number;
  y: number;
  z: number;
  bulbY: number;
  layer: PlatformBox['layer'];
  variant: 'post' | 'pedestal' | 'sky';
  yaw: number;
  phase: number;
}

const POOL_SIZE = 6;
const _tmpWarm = new THREE.Color('#ff9436');
const _tmpAmber = new THREE.Color('#ffb259');

const CONE_VERT = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CONE_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(max(0.0001, abs(dot(viewDir, normalize(vWorldNormal)))), 2.1);
    float vFade = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    float camFade = smoothstep(1.2, 3.6, distance(cameraPosition, vWorldPos));
    float alpha = fresnel * vFade * camFade * uOpacity;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/** Compute organic candle-like flicker in [0.94, 1.06] (±6% smooth layered sine wave) */
function candleFlicker(t: number, phase: number): number {
  return (
    1.0 +
    Math.sin(t * 7.3 + phase) * 0.032 +
    Math.sin(t * 13.1 + phase * 2.1) * 0.018 +
    Math.sin(t * 3.7 + phase * 0.7) * 0.012
  );
}

/**
 * Real-Scale 3D Dusk Lanterns with Distance-Culled Warm Flickering Point Lights:
 *   - Fantasy: 2.2m wrought-iron hanging wooden post lanterns, 1.35m mossy stone pedestal lanterns & sky-lanterns
 *   - Sci-Fi:  2.35m cantilevered carbon-fiber warm-amber street lanterns contrasting cool cyan neon
 *   - Locked 60 FPS: 6 pooled non-shadow warm pointLights dynamically follow the 6 nearest active lanterns!
 */
export const DuskLanterns: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const volumetricFog = usePhaseShiftStore((s) => s.settings.volumetricFog);
  const isFan = reality === 'FANTASY';

  const barkTex = usePBRMaterialSet('fantasyBark', 1, 2);
  const cobbleTex = usePBRMaterialSet('fantasyCobble', 1, 1);
  const carbonTex = usePBRMaterialSet('scifiCarbon', 1, 2);
  const puffTex = useTexture(CLOUD_TEXTURE_URL);

  const bulbMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const spriteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const coneMatsRef = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const cyanHaloMatsRef = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const skyGroupRef = useRef<THREE.Group>(null);
  const poolRefs = useRef<(THREE.PointLight | null)[]>([]);
  const motesRef = useRef<THREE.Points>(null);

  const warmConeGeo = useMemo(() => new THREE.CylinderGeometry(0.14, 1.35, 2.25, 16, 1, true), []);
  const cyanHaloGeo = useMemo(() => new THREE.CylinderGeometry(0.12, 0.72, 0.95, 14, 1, true), []);

  // Curved iron swan-neck bracket geometry shared across Fantasy post lanterns
  const armCurveGeo = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.82, 0),
      new THREE.Vector3(0.08, 2.12, 0),
      new THREE.Vector3(0.42, 2.16, 0),
      new THREE.Vector3(0.56, 2.04, 0),
    ]);
    return new THREE.TubeGeometry(c, 14, 0.032, 6, false);
  }, []);

  // Deterministic placement along playable decks, keeping center sightline clear!
  const lanterns = useMemo<LanternAnchor[]>(() => {
    const out: LanternAnchor[] = [];
    let seq = 0;

    for (const p of platforms) {
      if (p.kind !== 'solid' || p.size[0] < 3.4) continue;
      const topY = p.pos[1] + p.size[1] * 0.5;
      const count = Math.max(1, Math.min(3, Math.floor(p.size[0] / 7.2)));
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
        const x = p.pos[0] + frac * (p.size[0] - 2.2);
        const side = seq % 2 === 0 ? -1 : 1;
        const z = p.pos[2] + side * (p.size[2] * 0.5 - 0.44);
        const variant: LanternAnchor['variant'] = seq % 3 === 1 ? 'pedestal' : 'post';
        const bulbY = topY + (variant === 'post' ? 1.84 : 0.92);
        out.push({
          id: `ln-${p.id}-${i}`,
          x,
          y: topY,
          z,
          bulbY,
          layer: p.layer,
          variant,
          yaw: side < 0 ? 0 : Math.PI,
          phase: seq * 1.73,
        });
        seq++;
      }
    }

    // Floating warm rice-paper sky-lanterns drifting above the Fantasy forest
    for (let i = 0; i < 10; i++) {
      out.push({
        id: `sky-ln-${i}`,
        x: -6 + i * 6.4,
        y: 4.8 + ((i * 2.7) % 5.5),
        z: -8.5 - (i % 3) * 4.5,
        bulbY: 4.8 + ((i * 2.7) % 5.5),
        layer: 'fantasy-only',
        variant: 'sky',
        yaw: 0,
        phase: i * 2.17 + 0.5,
      });
    }
    return out;
  }, [platforms]);

  // Warm dust motes illuminated inside lantern radii
  const motesGeo = useMemo(() => {
    const groundLanterns = lanterns.filter((l) => l.variant !== 'sky');
    const perLantern = 6;
    const total = Math.max(1, groundLanterns.length * perLantern);
    const arr = new Float32Array(total * 3);
    let idx = 0;
    for (const l of groundLanterns) {
      for (let k = 0; k < perLantern; k++) {
        const ang = (k / perLantern) * Math.PI * 2 + l.phase;
        const r = 0.45 + (k % 3) * 0.45;
        arr[idx++] = l.x + Math.cos(ang) * r;
        arr[idx++] = l.bulbY + (Math.sin(ang * 2) * 0.42);
        arr[idx++] = l.z + Math.sin(ang) * r;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, [lanterns]);

  useEffect(() => {
    return () => {
      armCurveGeo.dispose();
      motesGeo.dispose();
      warmConeGeo.dispose();
      cyanHaloGeo.dispose();
    };
  }, [armCurveGeo, motesGeo, warmConeGeo, cyanHaloGeo]);

  // Scratch array for sorting nearest active lanterns without allocating every frame
  const rankedRef = useRef<{ idx: number; distSq: number }[]>([]);

  useFrame(() => {
    const t = physicsState.time;
    const px = physicsState.pos.x;
    const py = physicsState.pos.y;
    const pz = physicsState.pos.z;
    const curReality = usePhaseShiftStore.getState().reality;
    const curVol = usePhaseShiftStore.getState().settings.volumetricFog;
    const volScale = curVol === 'high' ? 1.0 : curVol === 'medium' ? 0.72 : 0.0;

    // 1. Update bulb emissive & additive glow sprite flicker + gather nearest lanterns
    const ranked = rankedRef.current;
    ranked.length = 0;

    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      const active = isLayerActive(l.layer, curReality);
      const fl = candleFlicker(t, l.phase);

      const mat = bulbMatsRef.current[i];
      if (mat) {
        mat.emissiveIntensity = (l.variant === 'sky' ? 2.4 : 2.9) * fl;
      }
      const sp = spriteRefs.current[i];
      if (sp) {
        const baseScale = l.variant === 'sky' ? 1.85 : l.variant === 'post' ? 2.15 : 1.75;
        const sc = baseScale * (0.94 + (fl - 1.0) * 1.4);
        sp.scale.set(sc, sc, 1);
      }
      const cm = coneMatsRef.current[i];
      if (cm) {
        const baseCone = l.variant === 'post' ? 0.16 : 0.11;
        cm.uniforms.uOpacity.value = baseCone * fl * volScale;
      }
      const ch = cyanHaloMatsRef.current[i];
      if (ch) {
        ch.uniforms.uOpacity.value = 0.13 * (0.95 + Math.sin(t * 2.4 + l.phase) * 0.05) * volScale;
      }

      if (active && l.variant !== 'sky') {
        const dx = l.x - px;
        const dy = l.bulbY - (py + 1.0);
        const dz = l.z - pz;
        ranked.push({ idx: i, distSq: dx * dx + dy * dy + dz * dz });
      }
    }

    // Gentle drift for floating Fantasy paper sky-lanterns
    if (skyGroupRef.current) {
      skyGroupRef.current.children.forEach((child, k) => {
        child.position.y = Math.sin(t * 0.75 + k * 1.1) * 0.35;
      });
    }

    // Gentle swirl for warm lantern dust motes
    if (motesRef.current) {
      motesRef.current.position.y = Math.sin(t * 1.2) * 0.08;
    }

    // 2. Assign the 6 pooled warm pointLights to the 6 nearest active lanterns
    ranked.sort((a, b) => a.distSq - b.distSq);
    for (let s = 0; s < POOL_SIZE; s++) {
      const light = poolRefs.current[s];
      if (!light) continue;
      const entry = ranked[s];
      if (!entry) {
        light.intensity = 0;
        continue;
      }
      const l = lanterns[entry.idx];
      const fl = candleFlicker(t, l.phase);
      const bx = l.variant === 'post' && isFan ? l.x + Math.cos(l.yaw) * 0.56 : l.x;
      const bz = l.variant === 'post' && isFan ? l.z - Math.sin(l.yaw) * 0.56 : l.z;
      light.position.set(bx, l.bulbY, bz);
      // Soft distance fade on far lanterns to prevent popping when walking across decks
      const dist = Math.sqrt(entry.distSq);
      const fade = dist > 18 ? Math.max(0, 1 - (dist - 18) / 8) : 1.0;
      // Stronger warm intensity on matte Fantasy stone/grass so inviting amber pools pop clearly!
      const baseInt = curReality === 'FANTASY' ? 28.0 : 17.5;
      light.intensity = baseInt * fl * fade;
      light.color.copy(_tmpWarm).lerp(_tmpAmber, (fl - 0.94) / 0.12);
    }
  });

  const groundLanterns = lanterns.filter((l) => l.variant !== 'sky');
  const skyLanterns = lanterns.filter((l) => l.variant === 'sky');

  return (
    <group>
      {/* Pooled Distance-Culled Warm Amber Point Lights (60 FPS safe, non-shadow!) */}
      {Array.from({ length: POOL_SIZE }).map((_, i) => (
        <pointLight
          key={i}
          ref={(el) => {
            poolRefs.current[i] = el;
          }}
          color="#ff9436"
          intensity={0}
          distance={16}
          decay={2}
        />
      ))}

      {/* Grounded Real-Scale Lantern Props */}
      {groundLanterns.map((l, i) => {
        const active = isLayerActive(l.layer, reality);
        const bulbOffX = l.variant === 'post' && isFan ? 0.56 : 0;
        return (
          <group key={l.id} position={[l.x, l.y, l.z]} rotation={[0, l.yaw, 0]} visible={active}>
            {isFan ? (
              l.variant === 'post' ? (
                /* Fantasy 2.2m Weathered Wooden Post + Wrought-Iron Hanging Lantern */
                <>
                  <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
                    <cylinderGeometry args={[0.075, 0.105, 2.0, 8]} />
                    <meshStandardMaterial
                      map={barkTex.map}
                      normalMap={barkTex.normalMap}
                      roughnessMap={barkTex.roughnessMap}
                      roughness={0.94}
                    />
                  </mesh>
                  <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
                    <cylinderGeometry args={[0.2, 0.25, 0.2, 6]} />
                    <meshStandardMaterial map={cobbleTex.map} normalMap={cobbleTex.normalMap} roughness={0.92} />
                  </mesh>
                  <mesh geometry={armCurveGeo} castShadow>
                    <meshStandardMaterial color="#1f2429" metalness={0.86} roughness={0.42} />
                  </mesh>
                  {/* Hanging iron lantern cage */}
                  <group position={[0.56, 1.84, 0]}>
                    <mesh position={[0, 0.18, 0]}>
                      <coneGeometry args={[0.2, 0.14, 6]} />
                      <meshStandardMaterial color="#1a1f24" metalness={0.88} roughness={0.38} />
                    </mesh>
                    <mesh>
                      <cylinderGeometry args={[0.11, 0.095, 0.28, 6]} />
                      <meshStandardMaterial
                        ref={(el) => { bulbMatsRef.current[i] = el; }}
                        color="#ffe3b8"
                        emissive="#ff9436"
                        emissiveIntensity={2.9}
                        toneMapped={false}
                      />
                    </mesh>
                    <mesh position={[0, -0.15, 0]}>
                      <cylinderGeometry args={[0.13, 0.08, 0.06, 6]} />
                      <meshStandardMaterial color="#1a1f24" metalness={0.88} roughness={0.4} />
                    </mesh>
                  </group>
                </>
              ) : (
                /* Fantasy 1.35m Carved Mossy Stone Pedestal Lantern */
                <>
                  <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
                    <boxGeometry args={[0.38, 0.72, 0.38]} />
                    <meshStandardMaterial
                      map={cobbleTex.map}
                      normalMap={cobbleTex.normalMap}
                      roughnessMap={cobbleTex.roughnessMap}
                      aoMap={cobbleTex.aoMap}
                      roughness={0.94}
                    />
                  </mesh>
                  <mesh position={[0, 0.92, 0]}>
                    <cylinderGeometry args={[0.12, 0.12, 0.28, 6]} />
                    <meshStandardMaterial
                      ref={(el) => { bulbMatsRef.current[i] = el; }}
                      color="#ffe6c0"
                      emissive="#ff9436"
                      emissiveIntensity={2.9}
                      toneMapped={false}
                    />
                  </mesh>
                  <mesh position={[0, 1.18, 0]} castShadow>
                    <coneGeometry args={[0.32, 0.24, 4]} />
                    <meshStandardMaterial
                      map={cobbleTex.map}
                      normalMap={cobbleTex.normalMap}
                      roughness={0.92}
                    />
                  </mesh>
                </>
              )
            ) : (
              /* Sci-Fi 2.35m Cantilevered Carbon-Fiber Warm-Amber Street Lantern */
              <>
                <mesh position={[0, 1.12, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.11, 2.24, 0.11]} />
                  <meshStandardMaterial
                    map={carbonTex.map}
                    normalMap={carbonTex.normalMap}
                    roughnessMap={carbonTex.roughnessMap}
                    metalnessMap={carbonTex.metalnessMap}
                    metalness={0.86}
                    roughness={0.4}
                  />
                </mesh>
                <mesh position={[0.24, 2.22, 0]} castShadow>
                  <boxGeometry args={[0.62, 0.08, 0.18]} />
                  <meshStandardMaterial color="#162130" metalness={0.9} roughness={0.28} />
                </mesh>
                {/* Thin cyan telemetry strip on top hood */}
                <mesh position={[0.28, 2.27, 0]}>
                  <boxGeometry args={[0.42, 0.025, 0.05]} />
                  <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.0} toneMapped={false} />
                </mesh>
                {/* Warm-amber sodium beacon glass core */}
                <mesh position={[0, 1.84, 0]}>
                  <cylinderGeometry args={[0.105, 0.105, 0.36, 8]} />
                  <meshStandardMaterial
                    ref={(el) => { bulbMatsRef.current[i] = el; }}
                    color="#ffe3b5"
                    emissive="#ff9436"
                    emissiveIntensity={2.9}
                    toneMapped={false}
                  />
                </mesh>
              </>
            )}

            {/* Soft Additive Volumetric Glow Halo Sprite */}
            <sprite
              ref={(el) => { spriteRefs.current[i] = el; }}
              position={[bulbOffX, l.bulbY - l.y, 0]}
              scale={[2.1, 2.1, 1]}
            >
              <spriteMaterial
                map={puffTex}
                color="#ff9c42"
                transparent
                opacity={0.42}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>

            {/* Volumetric Warm Amber Downward Scatter Cone (synced to candle flicker!) */}
            {volumetricFog !== 'off' && (
              <mesh
                geometry={warmConeGeo}
                position={[bulbOffX, l.bulbY - l.y - 1.02, 0]}
                scale={l.variant === 'post' ? [1.0, 1.0, 1.0] : [0.72, 0.56, 0.72]}
                renderOrder={3}
              >
                <shaderMaterial
                  ref={(el) => { coneMatsRef.current[i] = el; }}
                  vertexShader={CONE_VERT}
                  fragmentShader={CONE_FRAG}
                  uniforms={{
                    uColor: { value: new THREE.Color('#ff9436') },
                    uOpacity: { value: l.variant === 'post' ? 0.16 : 0.11 },
                  }}
                  transparent
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            )}

            {/* Subtle Cyan Top-Hood Volumetric Scatter Halo on Sci-Fi Streetlamps */}
            {!isFan && volumetricFog !== 'off' && (
              <mesh
                geometry={cyanHaloGeo}
                position={[0.28, 2.74, 0]}
                rotation={[Math.PI, 0, 0]}
                renderOrder={3}
              >
                <shaderMaterial
                  ref={(el) => { cyanHaloMatsRef.current[i] = el; }}
                  vertexShader={CONE_VERT}
                  fragmentShader={CONE_FRAG}
                  uniforms={{
                    uColor: { value: new THREE.Color('#00e5ff') },
                    uOpacity: { value: 0.13 },
                  }}
                  transparent
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Floating Fantasy Rice-Paper Sky Lanterns */}
      <group ref={skyGroupRef} visible={isFan || reality === 'SYNC'}>
        {skyLanterns.map((l, k) => {
          const arrIdx = groundLanterns.length + k;
          return (
            <group key={l.id} position={[l.x, l.y, l.z]}>
              <mesh>
                <cylinderGeometry args={[0.22, 0.18, 0.44, 8]} />
                <meshStandardMaterial
                  ref={(el) => { bulbMatsRef.current[arrIdx] = el; }}
                  color="#ffe7c2"
                  emissive="#ff9436"
                  emissiveIntensity={2.4}
                  toneMapped={false}
                />
              </mesh>
              <sprite
                ref={(el) => { spriteRefs.current[arrIdx] = el; }}
                scale={[1.85, 1.85, 1]}
              >
                <spriteMaterial
                  map={puffTex}
                  color="#ffaa55"
                  transparent
                  opacity={0.34}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </sprite>
            </group>
          );
        })}
      </group>

      {/* Warm Drifting Dust Motes Illuminated Around Lanterns */}
      <points ref={motesRef} geometry={motesGeo}>
        <pointsMaterial
          map={puffTex}
          color="#ffd199"
          size={0.18}
          transparent
          opacity={0.68}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};
