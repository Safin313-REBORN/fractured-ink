import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { PlatformBox, physicsState } from '../core/PhysicsState';
import { getPBRTextures } from './ProceduralTextures';

export const FantasyWorld: React.FC<{ platforms: PlatformBox[] }> = ({ platforms }) => {
  const reality = usePhaseShiftStore((s) => s.reality);
  const isActive = reality === 'FANTASY' || reality === 'SYNC';
  const barkTex = useMemo(() => getPBRTextures('fantasyBark'), []);
  const stoneTex = useMemo(() => getPBRTextures('fantasyStone'), []);

  const trees = useMemo(
    () =>
      Array.from({ length: 14 }).map((_, i) => ({
        x: -8 + i * 5.6,
        z: -10 - (i % 3) * 5.5,
        h: 12 + ((i * 5) % 9),
        r: 0.75 + (i % 2) * 0.35,
      })),
    []
  );

  const lanterns = useMemo(
    () =>
      Array.from({ length: 18 }).map((_, i) => ({
        x: -4 + i * 3.8,
        y: 3.5 + ((i * 3.1) % 6.5),
        z: -6 - (i % 3) * 4,
      })),
    []
  );

  // Floating firefly embers
  const emberRef = useRef<THREE.Points>(null);
  const emberGeo = useMemo(() => {
    const count = 260;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = Math.random() * 64 - 8;
      arr[i * 3 + 1] = Math.random() * 14 - 2;
      arr[i * 3 + 2] = Math.random() * 18 - 9;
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
      {/* Mythic watercolor emerald-gold lighting & atmosphere */}
      {isActive && reality === 'FANTASY' && (
        <>
          <color attach="background" args={['#081d1a']} />
          <fog attach="fog" args={['#0b2622', 24, 88]} />
          <ambientLight intensity={0.55} color="#a7f3d0" />
          <hemisphereLight args={['#fde68a', '#064e3b', 1.15]} />
          <directionalLight
            position={[10, 20, 14]}
            intensity={2.1}
            color="#fef3c7"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight position={[-14, 10, -8]} intensity={1.0} color="#34d399" />
        </>
      )}

      {/* Ancient forest canopy, mossy stone arches & floating amber lanterns */}
      <group visible={isActive}>
        {trees.map((t, i) => (
          <group key={i} position={[t.x, -4, t.z]}>
            <mesh position={[0, t.h * 0.5, 0]}>
              <cylinderGeometry args={[t.r * 0.65, t.r, t.h, 8]} />
              <meshStandardMaterial map={barkTex.map} bumpMap={barkTex.bumpMap} bumpScale={0.08} roughness={0.94} />
            </mesh>
            {/* Glowing watercolor canopy crown */}
            <mesh position={[0, t.h + 0.5, 0]}>
              <dodecahedronGeometry args={[2.8 + (i % 2) * 0.7, 1]} />
              <meshStandardMaterial
                color="#0f5c44"
                emissive="#047857"
                emissiveIntensity={0.45}
                roughness={0.85}
              />
            </mesh>
            {/* Ruined mossy stone arch anchored solidly to the forest floor every 3rd tree */}
            {i % 3 === 0 && (
              <mesh position={[2.2, 0.2, 2.5]} rotation={[0, 0.18, 0]}>
                <torusGeometry args={[3.4, 0.48, 8, 20, Math.PI]} />
                <meshStandardMaterial map={stoneTex.map} bumpMap={stoneTex.bumpMap} bumpScale={0.08} roughness={0.92} />
              </mesh>
            )}
          </group>
        ))}

        {/* Warm floating golden sky lanterns */}
        {lanterns.map((l, i) => (
          <mesh key={i} position={[l.x, l.y, l.z]}>
            <sphereGeometry args={[0.26, 10, 10]} />
            <meshStandardMaterial color="#fef3c7" emissive="#f5b942" emissiveIntensity={3.2} />
          </mesh>
        ))}

        {/* Warm volumetric god-ray shafts streaming through forest canopy */}
        {[4, 16, 28, 40].map((gx, i) => (
          <mesh key={i} position={[gx, 7, -4.5]} rotation={[0, 0, -0.32]}>
            <cylinderGeometry args={[0.9, 3.8, 26, 8, 1, true]} />
            <meshBasicMaterial color="#fde68a" transparent opacity={0.055} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        ))}

        {/* Deep twilight jade valley floor anchoring all ancient trees & mossy stone arches */}
        <mesh position={[22, -6.8, -8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[180, 120]} />
          <meshStandardMaterial color="#0b241f" emissive="#064e3b" emissiveIntensity={0.28} roughness={0.95} />
        </mesh>

        {/* Golden-emerald firefly embers */}
        <points ref={emberRef} geometry={emberGeo}>
          <pointsMaterial color="#fde68a" size={0.14} transparent opacity={0.82} />
        </points>
      </group>

      {/* Fantasy-Only Platforms, Roots, Vine Anchors & Corrupted Ink Bridges */}
      {fantasyPlatforms.map((p) => (
        <FantasyPlatformMesh key={p.id} p={p} isActive={isActive} />
      ))}
    </group>
  );
};

const FantasyPlatformMesh: React.FC<{ p: PlatformBox; isActive: boolean }> = ({ p, isActive }) => {
  const meshRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  // Hooks MUST stay unconditionally at top of component!
  const stoneTex = useMemo(() => getPBRTextures('fantasyStone'), []);

  const solidRef = useRef<THREE.Mesh>(null);
  const capRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.position.set(p.pos[0], p.pos[1], p.pos[2]);
    }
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
    // Delicate translucent emerald-gold ink blueprint when in SCIFI mode!
    if (p.kind === 'bramble') return null;
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh>
          <boxGeometry args={p.size} />
          <meshBasicMaterial color="#f5b942" wireframe transparent opacity={0.28} />
        </mesh>
      </group>
    );
  }

  if (p.kind === 'vineAnchor') {
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh ref={pulseRef}>
          <dodecahedronGeometry args={[0.56, 0]} />
          <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={2.5} />
        </mesh>
        <mesh>
          <torusGeometry args={[0.78, 0.08, 8, 22]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.2} />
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
            <meshStandardMaterial color="#059669" emissive="#34d399" emissiveIntensity={1.2} />
          </mesh>
          <mesh position={[0, -p.size[1] * 0.15, 0]}>
            <sphereGeometry args={[0.3, 8, 8]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f5b942" emissiveIntensity={2.4} />
          </mesh>
        </group>
      );
    }
    return (
      <group ref={meshRef} position={p.pos}>
        <mesh>
          <boxGeometry args={p.size} />
          <meshStandardMaterial
            color="#3b0764"
            emissive="#9333ea"
            emissiveIntensity={1.4}
            roughness={0.8}
          />
        </mesh>
        {[-0.8, 0, 0.8].map((sx, idx) => (
          <mesh key={idx} position={[sx * (p.size[0] * 0.32), p.size[1] * 0.5 + 0.35, 0]}>
            <coneGeometry args={[0.32, 0.85, 5]} />
            <meshStandardMaterial color="#581c87" emissive="#a855f7" emissiveIntensity={1.6} />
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
            <cylinderGeometry args={[0.08, 0.08, p.size[1], 6]} />
            <meshBasicMaterial color="#a7f3d0" transparent opacity={0.45} />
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
            emissiveIntensity={1.2}
            transparent
            opacity={0.75}
            wireframe
          />
        </mesh>
        <mesh ref={capRef} visible={Boolean(p.purified)} position={[0, p.size[1] * 0.5 + 0.04, 0]}>
          <boxGeometry args={[p.size[0], 0.09, p.size[2]]} />
          <meshStandardMaterial color="#34d399" emissive="#f5b942" emissiveIntensity={1.1} />
        </mesh>
      </group>
    );
  }

  // Glowing mossy stone ruin / giant ancient root bridge with weathered PBR bump relief
  return (
    <group ref={meshRef} position={p.pos}>
      <mesh receiveShadow castShadow>
        <boxGeometry args={p.size} />
        <meshStandardMaterial map={stoneTex.map} bumpMap={stoneTex.bumpMap} bumpScale={0.09} roughness={0.88} metalness={0.06} />
      </mesh>
      {/* Lush glowing emerald moss cap */}
      <mesh position={[0, p.size[1] * 0.5 + 0.04, 0]}>
        <boxGeometry args={[p.size[0] + 0.08, 0.12, p.size[2] + 0.08]} />
        <meshStandardMaterial color="#15805b" emissive="#059669" emissiveIntensity={0.42} roughness={0.82} />
      </mesh>
      {/* Golden-amber root glow accents */}
      <mesh position={[0, -p.size[1] * 0.42, p.size[2] * 0.5]}>
        <boxGeometry args={[p.size[0] * 0.72, 0.14, 0.08]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.8} />
      </mesh>
    </group>
  );
};
