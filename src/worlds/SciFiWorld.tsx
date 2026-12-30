import React, { useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF, useTexture } from '@react-three/drei';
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
import { PH_MODELS, PHProp } from './PolyHavenProps';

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
      { x: 4, y: 11.5, z: -26, tex: makeHoloBillboardTexture('AETHER CORP', 'SECTOR 09 FACILITY', '#9aa5b1') },
      { x: 22, y: 14.0, z: -28, tex: makeHoloBillboardTexture('VAULT DECK', 'RESTRICTED ACCESS', '#c8a46b') },
      { x: 42, y: 12.0, z: -26, tex: makeHoloBillboardTexture('TRANSIT BAY', 'LEVEL B4', '#9aa5b1') },
      { x: -12, y: 10.5, z: -27, tex: makeHoloBillboardTexture('ARCHIVE TOWER', 'OPERATIONS', '#9aa5b1') },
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
        <group key={i} position={[t.x, t.h * 0.5 - 7.8, t.z]}>
          <mesh>
            <boxGeometry args={[t.w, t.h, t.w]} />
            <meshStandardMaterial
              map={carbonTex.map}
              normalMap={carbonTex.normalMap}
              roughnessMap={carbonTex.roughnessMap}
              metalnessMap={carbonTex.metalnessMap}
              metalness={0.72}
              roughness={0.68}
            />
          </mesh>
          {/* Wide grounded foundation plinth seated into wet asphalt */}
          <mesh position={[0, -t.h * 0.5 + 1.8, 0]}>
            <boxGeometry args={[t.w + 1.6, 4.0, t.w + 1.6]} />
            <meshStandardMaterial color="#1a1f26" roughness={0.9} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0, t.w * 0.51]}>
            <boxGeometry args={[0.18, t.h * 0.84, 0.06]} />
            <meshStandardMaterial
              color={i % 3 === 0 ? '#a89f92' : '#6c7a89'}
              emissive={i % 3 === 0 ? '#8c7a62' : '#4a5562'}
              emissiveIntensity={0.35}
              roughness={0.32}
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
        <meshBasicMaterial color="#7a8694" transparent opacity={0.18} side={THREE.DoubleSide} />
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
            sm.emissive.set('#2a313a');
            sm.emissiveIntensity = 0.25;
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
  const weather = usePhaseShiftStore((s) => s.settings.weather);
  const isWet = weather !== 'off';
  const isActive = reality === 'SCIFI' || reality === 'SYNC';
  const asphaltTex = usePBRMaterialSet('scifiAsphalt', 28, 20);

  const scifiPlatforms = platforms.filter((p) => p.layer === 'scifi-only');

  return (
    <group>
      {/* Real-scale skyline, holo-billboards, wet asphalt PBR, steam vents & rain */}
      <group visible={isActive}>
        <SciFiArchitecturalBackdrop />
        <SciFiSkylineAndBillboards />
        <SciFiGroundDetails platforms={platforms} />

        {/* Vast wet asphalt street deck with 4-map PBR (dissolves cleanly into dusk fogExp2!) */}
        <mesh position={[22, -6.8, -8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[520, 520]} />
          <meshStandardMaterial
            map={asphaltTex.map}
            normalMap={asphaltTex.normalMap}
            roughnessMap={asphaltTex.roughnessMap}
            aoMap={asphaltTex.aoMap}
            aoMapIntensity={0.85}
            color={isWet ? '#b8c4d0' : '#ffffff'}
            roughness={isWet ? 0.78 : 1.0}
            metalness={isWet ? 0.45 : 0.35}
          />
        </mesh>
        <ArchivistMonolith position={[chapter === 1 ? 39 : 46, 2.5, -7.2]} />

        {/* Dynamic deck-seated Poly Haven photogrammetry clutter (ZERO hardcoded y=0 -> 0 sunk props!) */}
        {platforms
          .filter((p) => p.kind === 'solid' && (p.layer === 'shared' || p.layer === 'scifi-only') && p.size[0] >= 5.0)
          .slice(0, 4)
          .map((p, idx) => {
            const topY = p.pos[1] + p.size[1] * 0.5;
            const backZ = p.pos[2] - p.size[2] * 0.5 + 0.58;
            const frontZ = p.pos[2] + p.size[2] * 0.5 - 0.58;
            return (
              <React.Fragment key={`clutter-${p.id}`}>
                <PHProp
                  url={PH_MODELS.barrier}
                  height={0.95}
                  position={[p.pos[0] + p.size[0] * 0.22, topY, backZ]}
                  rotation={[0, (idx % 2 === 0 ? 1 : -1) * 0.08, 0]}
                  scaleJitter={0.94 + (idx % 3) * 0.04}
                />
                <PHProp
                  url={idx % 2 === 0 ? PH_MODELS.barrel : PH_MODELS.aircon}
                  height={idx % 2 === 0 ? 0.92 : 0.78}
                  position={[p.pos[0] - p.size[0] * 0.28, topY, idx % 2 === 0 ? backZ : frontZ]}
                  rotation={[0, idx * 1.15, 0]}
                  scaleJitter={0.96 + (idx % 2) * 0.06}
                  tint={idx % 2 === 0 ? '#8b9298' : undefined}
                />
              </React.Fragment>
            );
          })}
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
  const weather = usePhaseShiftStore((s) => s.settings.weather);
  const isWet = weather !== 'off';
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
        mat.color.set(p.purified ? '#688f76' : '#c8a46b');
        mat.emissive.set(p.purified ? '#4f7a60' : '#b88e4e');
      }
    }
  });

  if (p.disabled) return null;

  if (!isActive) {
    return null;
  }

  if (p.kind === 'laserGate') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh position={[0, p.size[1] * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[p.size[0] + 0.35, 0.24, p.size[2] + 0.28]} />
          <meshStandardMaterial color="#303740" metalness={0.78} roughness={0.38} />
        </mesh>
        <mesh position={[0, -p.size[1] * 0.5, 0]} receiveShadow>
          <boxGeometry args={[p.size[0] + 0.35, 0.24, p.size[2] + 0.28]} />
          <meshStandardMaterial color="#303740" metalness={0.78} roughness={0.38} />
        </mesh>
        {[-0.6, 0, 0.6].map((lz, idx) => (
          <mesh key={idx} position={[0, 0, lz]}>
            <cylinderGeometry args={[0.024, 0.024, p.size[1], 8]} />
            <meshStandardMaterial color="#d62828" emissive="#c92a2a" emissiveIntensity={1.65} transparent opacity={0.85} />
          </mesh>
        ))}
        <pointLight color="#d62828" intensity={1.8} distance={5} />
      </group>
    );
  }

  if (p.kind === 'hackNode') {
    const hacked = Boolean(p.purified);
    return (
      <group ref={meshRef} position={p.pos}>
        {/* Real CC0 Poly Haven industrial utility box with tiny physical status LED */}
        <PHProp url={PH_MODELS.utilityBox} height={1.05} position={[0, -0.5, 0]} rotation={[0, Math.PI * 0.12, 0]} />
        <mesh position={[0, 0.18, 0.24]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshStandardMaterial
            color={hacked ? '#6fa07c' : '#c95c54'}
            emissive={hacked ? '#568c64' : '#b8423a'}
            emissiveIntensity={1.6}
          />
        </mesh>
        <pointLight color={hacked ? '#8cb898' : '#d6998e'} intensity={1.1} distance={3.5} />
      </group>
    );
  }

  if (p.kind === 'grappleNode') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh ref={pulseRef}>
          <torusGeometry args={[0.44, 0.055, 8, 24]} />
          <meshStandardMaterial color="#8d99a6" metalness={0.82} roughness={0.28} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.16, 12, 12]} />
          <meshStandardMaterial color="#c8a46b" emissive="#b08b52" emissiveIntensity={0.6} />
        </mesh>
      </group>
    );
  }

  // Real-scale steel catwalk deck with 5-map metric-tiled PBR & industrial brushed steel curbs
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
          color={isWet ? '#b2bac2' : '#c8cfd6'}
          metalness={0.78}
          roughness={isWet ? 0.62 : 0.85}
        />
      </mesh>
      <mesh position={[0, -p.size[1] * 0.5 - 0.14, 0]}>
        <boxGeometry args={[p.size[0] * 0.94, 0.22, p.size[2] * 0.72]} />
        <meshStandardMaterial color="#232830" metalness={0.80} roughness={0.44} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.55, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0] * 0.98, 0.06, 0.06]} />
        <meshStandardMaterial color="#3a4149" metalness={0.82} roughness={0.36} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.02, p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0], 0.055, 0.14]} />
        <meshStandardMaterial color="#3a4149" metalness={0.78} roughness={0.42} />
      </mesh>
      <mesh position={[0, p.size[1] * 0.5 + 0.02, -p.size[2] * 0.48]}>
        <boxGeometry args={[p.size[0], 0.055, 0.14]} />
        <meshStandardMaterial color="#3a4149" metalness={0.78} roughness={0.42} />
      </mesh>
    </group>
  );
};
