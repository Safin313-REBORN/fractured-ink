import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { PlatformBox, physicsState } from '../core/PhysicsState';
import { getPBRTextures } from './ProceduralTextures';

/**
 * Towering 9-foot 4-armed biomechanical Archivist projection looming over the vault.
 * Faithfully matches Section 2: glossy obsidian chrome, neural ceiling cables,
 * horned helmet with gold eye slits, amber-gold core, and two hovering golden masks.
 */
const ArchivistMonolith: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftMaskRef = useRef<THREE.Mesh>(null);
  const rightMaskRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const t = physicsState.time;
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(t * 1.4) * 0.45;
    }
    if (leftMaskRef.current) {
      leftMaskRef.current.position.y = 2.6 + Math.sin(t * 2.2) * 0.25;
      leftMaskRef.current.rotation.y = Math.sin(t * 1.2) * 0.25;
    }
    if (rightMaskRef.current) {
      rightMaskRef.current.position.y = 2.6 + Math.cos(t * 2.2) * 0.25;
      rightMaskRef.current.rotation.y = -Math.sin(t * 1.2) * 0.25;
    }
  });

  return (
    <group ref={groupRef} position={position} scale={[1.15, 1.15, 1.15]}>
      {/* Ceiling neural fiber cables */}
      {[-1.2, -0.6, 0, 0.6, 1.2].map((cx, i) => (
        <mesh key={i} position={[cx, 6.2, -0.3]} rotation={[0, 0, cx * -0.15]}>
          <cylinderGeometry args={[0.06, 0.09, 8.2, 8]} />
          <meshStandardMaterial color="#0b0f17" roughness={0.35} metalness={0.85} />
        </mesh>
      ))}

      {/* Interlocking obsidian torso */}
      <mesh position={[0, 0.5, 0]}>
        <octahedronGeometry args={[1.3, 0]} />
        <meshStandardMaterial color="#080b12" metalness={0.95} roughness={0.18} />
      </mesh>
      <mesh position={[0, 1.1, 0]}>
        <boxGeometry args={[2.1, 1.5, 1.0]} />
        <meshStandardMaterial color="#0d1118" metalness={0.9} roughness={0.22} />
      </mesh>

      {/* Glowing internal amber-gold energy core */}
      <mesh position={[0, 1.05, 0.54]}>
        <octahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={3.2} />
      </mesh>
      <pointLight position={[0, 1.1, 1.4]} color="#f59e0b" intensity={8} distance={14} />

      {/* Horned crest helmet with gold eye slits */}
      <mesh position={[0, 2.5, 0.1]}>
        <cylinderGeometry args={[0.55, 0.45, 1.05, 6]} />
        <meshStandardMaterial color="#080b12" metalness={0.95} roughness={0.15} />
      </mesh>
      {[-0.45, 0.45].map((hx, i) => (
        <mesh key={i} position={[hx, 3.3, 0.0]} rotation={[0, 0, hx < 0 ? 0.35 : -0.35]}>
          <coneGeometry args={[0.16, 1.1, 6]} />
          <meshStandardMaterial color="#18181b" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}
      <mesh position={[-0.2, 2.55, 0.58]}>
        <boxGeometry args={[0.28, 0.07, 0.08]} />
        <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={4} />
      </mesh>
      <mesh position={[0.2, 2.55, 0.58]}>
        <boxGeometry args={[0.28, 0.07, 0.08]} />
        <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={4} />
      </mesh>

      {/* Four articulated obsidian biomechanical arms */}
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* Upper arm */}
          <mesh position={[side * 1.9, 1.4, 0.1]} rotation={[0, 0, side * -0.65]}>
            <boxGeometry args={[2.0, 0.28, 0.28]} />
            <meshStandardMaterial color="#0c1018" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[side * 2.75, 2.0, 0.4]}>
            <sphereGeometry args={[0.24, 10, 10]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.0} />
          </mesh>
          {/* Lower arm */}
          <mesh position={[side * 1.75, 0.2, 0.1]} rotation={[0, 0, side * 0.45]}>
            <boxGeometry args={[1.8, 0.24, 0.24]} />
            <meshStandardMaterial color="#0c1018" metalness={0.92} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Two hovering disconnected golden holographic masks */}
      <mesh ref={leftMaskRef} position={[-2.1, 2.6, 0.6]}>
        <octahedronGeometry args={[0.58, 0]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.8}
          transparent
          opacity={0.78}
          wireframe={false}
        />
      </mesh>
      <mesh ref={rightMaskRef} position={[2.1, 2.6, 0.6]}>
        <octahedronGeometry args={[0.58, 0]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.8}
          transparent
          opacity={0.78}
        />
      </mesh>
    </group>
  );
};

export const SciFiWorld: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const chapter = usePhaseShiftStore((s) => s.chapter);
  const isActive = reality === 'SCIFI' || reality === 'SYNC';
  const abyssTex = useMemo(() => getPBRTextures('scifiAbyss'), []);
  const lightningRef = useRef<THREE.DirectionalLight>(null);
  const towers = useMemo(
    () =>
      Array.from({ length: 18 }).map((_, i) => ({
        x: -10 + i * 5.2,
        z: -14 - (i % 3) * 8,
        h: 16 + ((i * 7) % 18),
        w: 2.6 + (i % 2) * 1.4,
      })),
    []
  );

  // Rain particle points
  const rainRef = useRef<THREE.Points>(null);
  const rainGeo = useMemo(() => {
    const count = 420;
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
    // Subtle realistic distant lightning flash across rainy skyline
    if (lightningRef.current && isActive) {
      const cycle = physicsState.time % 11.5;
      lightningRef.current.intensity = cycle > 11.15 && cycle < 11.3 ? 3.2 : 0.0;
    }
  });

  const scifiPlatforms = platforms.filter((p) => p.layer === 'scifi-only');

  return (
    <group>
      {/* Cyberpunk lighting & atmosphere */}
      {isActive && (
        <>
          <color attach="background" args={['#060d1b']} />
          <fog attach="fog" args={['#081526', 20, 68]} />
          <ambientLight intensity={0.72} color="#94d8f0" />
          <hemisphereLight args={['#38bdf8', '#142236', 1.15]} />
          <directionalLight
            position={[12, 22, 16]}
            intensity={1.9}
            color="#e0f9ff"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight position={[-15, 8, -10]} intensity={0.95} color="#06b6d4" />
          <directionalLight ref={lightningRef} position={[4, 24, -18]} intensity={0} color="#e0f2fe" />
        </>
      )}

      {/* Aether Corp distant neon skyline megastructures */}
      <group visible={isActive}>
        {towers.map((t, i) => (
          <group key={i} position={[t.x, t.h * 0.5 - 10, t.z]}>
            <mesh>
              <boxGeometry args={[t.w, t.h, t.w]} />
              <meshStandardMaterial color="#13243b" roughness={0.45} metalness={0.62} />
            </mesh>
            {/* Cyan circuit accent strip */}
            <mesh position={[0, 0, t.w * 0.51]}>
              <boxGeometry args={[0.14, t.h * 0.88, 0.05]} />
              <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.6} />
            </mesh>
          </group>
        ))}

        {/* Deep wet neon-reflected asphalt abyss floor */}
        <mesh position={[22, -6.8, -8]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[180, 120]} />
          <meshStandardMaterial map={abyssTex.map} roughness={0.28} metalness={0.82} />
        </mesh>
        <gridHelper args={[140, 56, '#0891b2', '#0c2338']} position={[22, -6.72, -8]} />

        {/* Rain streaks */}
        <points ref={rainRef} geometry={rainGeo}>
          <pointsMaterial color="#67e8f9" size={0.09} transparent opacity={0.45} />
        </points>

        {/* Towering Archivist projection in Ch 1 & end of Ch 2 */}
        <ArchivistMonolith position={[chapter === 1 ? 39 : 46, 4.8, -6.5]} />
      </group>

      {/* Sci-Fi Only Platforms & Hazards */}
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
  const metalTex = useMemo(() => getPBRTextures('scifiMetal'), []);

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
    // Translucent cyan wireframe ghost blueprint when in FANTASY mode!
    if (p.kind === 'laserGate') return null;
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh>
          <boxGeometry args={p.size} />
          <meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.28} />
        </mesh>
      </group>
    );
  }

  if (p.kind === 'laserGate') {
    return (
      <group ref={meshRef} position={p.pos}>
        {/* Emitter frame */}
        <mesh position={[0, p.size[1] * 0.5, 0]}>
          <boxGeometry args={[p.size[0] + 0.35, 0.25, p.size[2] + 0.3]} />
          <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, -p.size[1] * 0.5, 0]}>
          <boxGeometry args={[p.size[0] + 0.35, 0.25, p.size[2] + 0.3]} />
          <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Pulsing crimson laser bars */}
        {[-0.6, 0, 0.6].map((lz, idx) => (
          <mesh key={idx} position={[0, 0, lz]}>
            <boxGeometry args={[0.16, p.size[1], 0.16]} />
            <meshStandardMaterial
              color="#e11d48"
              emissive="#dc2626"
              emissiveIntensity={1.65}
              transparent
              opacity={0.92}
            />
          </mesh>
        ))}
        <pointLight color="#f43f5e" intensity={4} distance={6} />
      </group>
    );
  }

  if (p.kind === 'hackNode') {
    const hacked = Boolean(p.purified);
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh ref={pulseRef}>
          <octahedronGeometry args={[0.62, 0]} />
          <meshStandardMaterial
            color={hacked ? '#34d399' : '#fbbf24'}
            emissive={hacked ? '#10b981' : '#f59e0b'}
            emissiveIntensity={hacked ? 1.8 : 2.8}
            metalness={0.4}
            roughness={0.2}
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
          <torusGeometry args={[0.58, 0.1, 10, 24]} />
          <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={3} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.25, 12, 12]} />
          <meshStandardMaterial color="#e0f9ff" emissive="#22d3ee" emissiveIntensity={2.5} />
        </mesh>
      </group>
    );
  }

  // Sleek metallic cyan hard-light bridge / neon platform with wet brushed PBR texture
  return (
    <group ref={meshRef} position={p.pos}>
      <mesh receiveShadow castShadow>
        <boxGeometry args={p.size} />
        <meshStandardMaterial
          map={metalTex.map}
          bumpMap={metalTex.bumpMap}
          bumpScale={0.07}
          emissive="#0d2a45"
          emissiveIntensity={0.28}
          metalness={0.74}
          roughness={0.24}
        />
      </mesh>
      {/* Glowing cyan top trim strip */}
      <mesh position={[0, p.size[1] * 0.5 + 0.02, 0]}>
        <boxGeometry args={[p.size[0], 0.06, p.size[2] * 0.96]} />
        <meshStandardMaterial color="#0891b2" emissive="#06b6d4" emissiveIntensity={0.68} roughness={0.3} />
      </mesh>
      {/* Side edge neon rail */}
      <mesh position={[0, 0, p.size[2] * 0.51]}>
        <boxGeometry args={[p.size[0] * 0.98, 0.1, 0.04]} />
        <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.25} />
      </mesh>
    </group>
  );
};
