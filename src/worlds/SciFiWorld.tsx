import React, { useEffect, useMemo, useRef } from 'react';
import { Cloud, Clouds, Stars, useAnimations, useGLTF, useTexture } from '@react-three/drei';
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
import { CLOUD_TEXTURE_URL, usePBRMaterialSet } from './PBRTextureLoader';

const SCIFI_SKY_VERT = `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SCIFI_SKY_FRAG = `
  varying vec3 vWorldDir;
  void main() {
    float h = clamp(vWorldDir.y, -0.2, 1.0);
    vec3 zenith = vec3(0.015, 0.032, 0.075);
    vec3 mid = vec3(0.032, 0.082, 0.155);
    vec3 horizonGlow = vec3(0.045, 0.22, 0.30);
    vec3 col = mix(horizonGlow, mid, smoothstep(-0.04, 0.28, h));
    col = mix(col, zenith, smoothstep(0.24, 0.9, h));
    // Subtle stratified night cloud bands catching distant city cyan light
    float band = sin(vWorldDir.x * 11.0 + vWorldDir.z * 7.0) * sin(h * 26.0);
    col += vec3(0.02, 0.06, 0.08) * smoothstep(0.35, 0.9, band) * smoothstep(0.02, 0.3, h) * (1.0 - smoothstep(0.45, 0.9, h));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function makeHoloBillboardTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(6, 18, 32, 0.86)';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 92);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(subtitle, 256, 140);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Cyberpunk Night Sky Dome, Stars, Luminous Moon, Inclined Orbital Ring & Drifting Clouds
 */
const SciFiNightSky: React.FC = () => {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[155, 32, 20]} />
        <shaderMaterial
          vertexShader={SCIFI_SKY_VERT}
          fragmentShader={SCIFI_SKY_FRAG}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>
      <Stars radius={115} depth={45} count={1400} factor={3.2} saturation={0.25} fade speed={0.4} />
      {/* Luminous Moon + Aether Orbital Ring silhouette */}
      <mesh position={[34, 42, -92]}>
        <sphereGeometry args={[6.2, 24, 24]} />
        <meshBasicMaterial color="#dbeafe" />
      </mesh>
      <mesh position={[34, 42, -92]} rotation={[1.22, 0.35, -0.25]}>
        <torusGeometry args={[14.5, 0.42, 8, 64]} />
        <meshStandardMaterial color="#38bdf8" emissive="#22d3ee" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <Clouds texture={CLOUD_TEXTURE_URL} material={THREE.MeshBasicMaterial}>
        <Cloud position={[-18, 28, -58]} speed={0.1} opacity={0.22} segments={8} bounds={[18, 4, 8]} volume={8} color="#1e3a5f" />
        <Cloud position={[36, 32, -62]} speed={0.12} opacity={0.2} segments={8} bounds={[22, 4, 8]} volume={9} color="#164e63" />
      </Clouds>
    </group>
  );
};

/** Distant carbon-fiber cyberpunk skyline silhouettes & glowing holographic billboards */
const SciFiSkylineAndBillboards: React.FC = () => {
  const carbonTex = usePBRMaterialSet('scifiCarbon', 2, 6);
  const towers = useMemo(
    () =>
      Array.from({ length: 16 }).map((_, i) => ({
        x: -26 + i * 7.2,
        z: -34 - (i % 3) * 11,
        w: 4.4 + (i % 3) * 1.4,
        h: 26 + ((i * 11) % 24),
      })),
    []
  );

  const billboards = useMemo(
    () => [
      { x: 4, y: 11.5, z: -26, tex: makeHoloBillboardTexture('AETHER CORP', 'NEURAL EXTRACTION GRID', '#22d3ee') },
      { x: 22, y: 14.0, z: -28, tex: makeHoloBillboardTexture('SECTOR 09', 'RESTRICTED VAULT DECK', '#f59e0b') },
      { x: 42, y: 12.0, z: -26, tex: makeHoloBillboardTexture('SYNAPSE LINK', 'PHASE-SHIFT PROTOCOL', '#34d399') },
      { x: -12, y: 10.5, z: -27, tex: makeHoloBillboardTexture('ARCHIVIST OS', 'MEMORY INDEX ACTIVE', '#38bdf8') },
    ],
    []
  );

  useEffect(() => {
    return () => {
      billboards.forEach((b) => b.tex.dispose());
    };
  }, [billboards]);

  return (
    <group>
      {towers.map((t, i) => (
        <group key={i} position={[t.x, t.h * 0.5 - 6.8, t.z]}>
          <mesh>
            <boxGeometry args={[t.w, t.h, t.w]} />
            <meshStandardMaterial
              map={carbonTex.map}
              normalMap={carbonTex.normalMap}
              roughnessMap={carbonTex.roughnessMap}
              metalnessMap={carbonTex.metalnessMap}
              metalness={0.85}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[0, 0, t.w * 0.51]}>
            <boxGeometry args={[0.22, t.h * 0.88, 0.08]} />
            <meshStandardMaterial
              color={i % 3 === 0 ? '#fde68a' : '#67e8f9'}
              emissive={i % 3 === 0 ? '#f59e0b' : '#22d3ee'}
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      {billboards.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]}>
          <planeGeometry args={[8.5, 3.2]} />
          <meshBasicMaterial map={b.tex} transparent opacity={0.88} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Populated Industrial Ground Details across playable Sci-Fi/Shared catwalks:
 *   - Raised braided cable conduits & junction boxes (carbon-fiber PBR)
 *   - Glowing cyan floor direction chevrons
 *   - Rising soft exhaust steam/mist particles
 */
const SciFiGroundDetails: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const carbonTex = usePBRMaterialSet('scifiCarbon', 2, 1);
  const puffTex = useTexture(CLOUD_TEXTURE_URL);
  const conduitRef = useRef<THREE.InstancedMesh>(null);
  const chevronRef = useRef<THREE.InstancedMesh>(null);
  const steamRef = useRef<THREE.Points>(null);

  const solidDecks = useMemo(
    () =>
      platforms.filter(
        (p) => (p.layer === 'scifi-only' || p.layer === 'shared') && p.kind === 'solid'
      ),
    [platforms]
  );

  const steamGeo = useMemo(() => {
    const count = 90;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = -4 + (i % 15) * 3.8 + (Math.random() - 0.5) * 1.4;
      arr[i * 3 + 1] = -6.5 + Math.random() * 8;
      arr[i * 3 + 2] = (i % 2 === 0 ? -1 : 1) * (2.6 + Math.random() * 3.5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (conduitRef.current) {
      let idx = 0;
      for (const p of solidDecks) {
        if (idx >= 60) break;
        for (const side of [-1, 1]) {
          if (idx >= 60) break;
          dummy.position.set(p.pos[0], p.pos[1] + p.size[1] * 0.5 + 0.08, p.pos[2] + side * (p.size[2] * 0.5 - 0.28));
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(Math.max(1, p.size[0] * 0.85), 1, 1);
          dummy.updateMatrix();
          conduitRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      conduitRef.current.count = idx;
      conduitRef.current.instanceMatrix.needsUpdate = true;
    }

    if (chevronRef.current) {
      let idx = 0;
      for (const p of solidDecks) {
        const steps = Math.max(1, Math.floor(p.size[0] / 3.8));
        for (let k = 0; k < steps && idx < 64; k++) {
          const x = p.pos[0] - p.size[0] * 0.35 + k * 3.4;
          dummy.position.set(x, p.pos[1] + p.size[1] * 0.5 + 0.025, p.pos[2]);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          chevronRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      chevronRef.current.count = idx;
      chevronRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [solidDecks]);

  useFrame((_, dt) => {
    if (!steamRef.current) return;
    const attr = steamGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      let y = attr.getY(i) + dt * 1.35;
      if (y > 4.2) y = -6.5;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={conduitRef} args={[undefined, undefined, 60]} castShadow receiveShadow>
        <boxGeometry args={[1, 0.14, 0.22]} />
        <meshStandardMaterial
          map={carbonTex.map}
          normalMap={carbonTex.normalMap}
          roughnessMap={carbonTex.roughnessMap}
          metalnessMap={carbonTex.metalnessMap}
          metalness={0.85}
          roughness={0.45}
        />
      </instancedMesh>
      <instancedMesh ref={chevronRef} args={[undefined, undefined, 64]}>
        <ringGeometry args={[0.26, 0.34, 4]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.34} side={THREE.DoubleSide} />
      </instancedMesh>
      <points ref={steamRef} geometry={steamGeo}>
        <pointsMaterial map={puffTex} color="#a5f3fc" size={1.85} transparent opacity={0.22} depthWrite={false} />
      </points>
    </group>
  );
};

/**
 * Towering 4.50m biomechanical Archivist monolith using real rigged GLB (BrainStem.glb)
 */
const ArchivistMonolith: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const groupRef = useRef<THREE.Group>(null);
  const hostRef = useRef<THREE.Group>(null);
  const leftMaskRef = useRef<THREE.Group>(null);
  const rightMaskRef = useRef<THREE.Group>(null);

  const gltf = useGLTF(MODEL_PATHS.archivist, DRACO_PATH);
  const norm = useMemo(() => {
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
    if (groupRef.current) groupRef.current.position.y = position[1] + Math.sin(t * 1.35) * 0.35;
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
      {cableGeos.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial color="#0b1220" metalness={0.88} roughness={0.28} />
        </mesh>
      ))}
      <group ref={hostRef}>
        <primitive object={norm.wrapper} />
      </group>
      <mesh position={[0, 2.55, 0.62]}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={3.4} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 2.6, 1.4]} color="#f59e0b" intensity={8} distance={16} />
      <group ref={leftMaskRef} position={[-1.95, 3.55, 0.7]}>
        <mesh>
          <octahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.1} transparent opacity={0.78} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.05, 0.34]}>
          <boxGeometry args={[0.34, 0.05, 0.04]} />
          <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={3.8} toneMapped={false} />
        </mesh>
      </group>
      <group ref={rightMaskRef} position={[1.95, 3.55, 0.7]}>
        <mesh>
          <octahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.1} transparent opacity={0.78} toneMapped={false} />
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
 */
const SciFiArchitecturalBackdrop: React.FC = () => {
  const gltf = useGLTF(MODEL_PATHS.scifiEnv, DRACO_PATH);

  const modules = useMemo(() => {
    const placements = [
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
  const asphaltTex = usePBRMaterialSet('scifiAsphalt', 28, 20);
  const lightningRef = useRef<THREE.DirectionalLight>(null);

  const rainRef = useRef<THREE.Points>(null);
  const rainGeo = useMemo(() => {
    const count = 460;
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
      {/* Cyberpunk night sky dome, stars, moon, orbital ring, clouds & 2048px shadows */}
      {isActive && (
        <>
          <color attach="background" args={['#060e1d']} />
          <fog attach="fog" args={['#060e1d', 20, 74]} />
          <SciFiNightSky />
          <ambientLight intensity={0.58} color="#94d8f0" />
          <hemisphereLight args={['#38bdf8', '#142236', 1.1]} />
          <directionalLight
            position={[14, 26, 16]}
            intensity={2.1}
            color="#e0f9ff"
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
          <directionalLight position={[-15, 8, -10]} intensity={1.05} color="#06b6d4" />
          <directionalLight ref={lightningRef} position={[4, 24, -18]} intensity={0} color="#e0f2fe" />
        </>
      )}

      {/* Real-scale skyline, holo-billboards, wet asphalt PBR, steam vents & rain */}
      <group visible={isActive}>
        <SciFiArchitecturalBackdrop />
        <SciFiSkylineAndBillboards />
        <SciFiGroundDetails platforms={platforms} />

        {/* Deep wet asphalt street deck with 4-map PBR (anisotropy=16, puddle roughness contrast!) */}
        <mesh position={[22, -6.8, -8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[240, 180]} />
          <meshStandardMaterial
            map={asphaltTex.map}
            normalMap={asphaltTex.normalMap}
            roughnessMap={asphaltTex.roughnessMap}
            aoMap={asphaltTex.aoMap}
            aoMapIntensity={0.85}
            roughness={1.0}
            metalness={0.35}
          />
        </mesh>
        <gridHelper args={[140, 56, '#0891b2', '#0c2338']} position={[22, -6.72, -8]} />

        <points ref={rainRef} geometry={rainGeo}>
          <pointsMaterial color="#67e8f9" size={0.09} transparent opacity={0.45} />
        </points>

        <ArchivistMonolith position={[chapter === 1 ? 39 : 46, 2.5, -7.2]} />
      </group>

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
  const metalTex = usePBRMaterialSet('scifiMetal', p.size[0] / 3.2, p.size[2] / 3.2);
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
            <meshStandardMaterial color="#fda4af" emissive="#ef4444" emissiveIntensity={2.8} transparent opacity={0.94} toneMapped={false} />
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

  // Real-scale steel catwalk deck with 5-map metric-tiled PBR, under-truss beams & safety rail
  return (
    <group ref={meshRef} position={p.pos}>
      <mesh receiveShadow castShadow>
        <boxGeometry args={p.size} />
        <meshStandardMaterial
          map={metalTex.map}
          normalMap={metalTex.normalMap}
          roughnessMap={metalTex.roughnessMap}
          aoMap={metalTex.aoMap}
          metalnessMap={metalTex.metalnessMap}
          aoMapIntensity={0.85}
          metalness={0.92}
          roughness={1.0}
        />
      </mesh>
      <mesh position={[0, -p.size[1] * 0.5 - 0.14, 0]}>
        <boxGeometry args={[p.size[0] * 0.94, 0.22, p.size[2] * 0.72]} />
        <meshStandardMaterial color="#0f1c2e" metalness={0.86} roughness={0.34} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.55, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] * 0.98, 0.06, 0.06]} />
        <meshStandardMaterial color="#1f354e" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.02, p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0], 0.04, 0.1]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.65} toneMapped={false} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.02, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0], 0.04, 0.1]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.45} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, p.size[2] * 0.515]}>
        <boxGeometry args={[p.size[0] * 0.98, 0.09, 0.04]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
    </group>
  );
};
