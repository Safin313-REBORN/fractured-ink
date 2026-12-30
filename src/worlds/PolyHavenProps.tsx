import React, { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { cloneAndNormalizeGLB } from '../core/ModelUtils';

export const PH_MODELS = {
  streetLamp: '/models/ph/street_lamp_01/street_lamp_01.gltf',
  barrier: '/models/ph/concrete_road_barrier/concrete_road_barrier.gltf',
  barrel: '/models/ph/Barrel_01/Barrel_01.gltf',
  utilityBox: '/models/ph/utility_box_01/utility_box_01.gltf',
  aircon: '/models/ph/exterior_aircon_unit/exterior_aircon_unit.gltf',
  boulder: '/models/ph/boulder_01/boulder_01.gltf',
  stump: '/models/ph/tree_stump_01/tree_stump_01.gltf',
  shrub: '/models/ph/shrub_02/shrub_02.gltf',
} as const;

Object.values(PH_MODELS).forEach((url) => useGLTF.preload(url));

/** Single normalized Poly Haven photogrammetry prop with feet/base cleanly seated at y = 0 */
export const PHProp: React.FC<{
  url: string;
  height: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scaleJitter?: number;
  tint?: string;
}> = ({ url, height, position = [0, 0, 0], rotation = [0, 0, 0], scaleJitter = 1, tint }) => {
  const gltf = useGLTF(url);
  const norm = useMemo(() => {
    const res = cloneAndNormalizeGLB(gltf.scene, height * scaleJitter, 0);
    if (tint) {
      const tc = new THREE.Color(tint);
      res.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const sm = m as THREE.MeshStandardMaterial;
          if (sm.isMeshStandardMaterial) {
            sm.color.multiply(tc);
            sm.needsUpdate = true;
          }
        });
      });
    }
    return res;
  }, [gltf.scene, height, scaleJitter, tint]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={norm.wrapper} />
    </group>
  );
};

let cachedBranchTex: THREE.CanvasTexture | null = null;

/**
 * Generates a high-resolution 512x512 alpha-cutout botanical branch-with-leaves texture
 * (natural dull olive/forest hues #4b5a2e / #5d6b39 / #3b4724 — ZERO glossy blob spheres!).
 */
export function getBotanicalBranchTexture(): THREE.CanvasTexture {
  if (cachedBranchTex) return cachedBranchTex;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Deterministic PRNG
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Main gnarled woody twig + 5 sub-twigs
  ctx.strokeStyle = '#3b2f24';
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(256, 496);
  ctx.quadraticCurveTo(246, 320, 258, 92);
  ctx.stroke();

  const twigs: Array<[number, number, number, number]> = [
    [252, 390, 128, 300],
    [252, 370, 384, 285],
    [254, 290, 118, 195],
    [256, 265, 396, 178],
    [256, 190, 168, 96],
    [256, 176, 344, 88],
  ];
  ctx.lineWidth = 5;
  for (const [x1, y1, x2, y2] of twigs) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 - 12, x2, y2);
    ctx.stroke();
  }

  // Draw 62 overlapping tapered natural leaves along twigs
  const leafPalette = ['#4b5a2e', '#566434', '#3d4a25', '#616d3b', '#445229', '#6e723d'];
  for (let i = 0; i < 62; i++) {
    const twig = twigs[i % twigs.length];
    const t = 0.15 + rand() * 0.9;
    const lx = twig[0] + (twig[2] - twig[0]) * t + (rand() - 0.5) * 84;
    const ly = twig[1] + (twig[3] - twig[1]) * t + (rand() - 0.5) * 72;
    const ang = Math.atan2(twig[3] - twig[1], twig[2] - twig[0]) + (rand() - 0.5) * 1.6;
    const len = 36 + rand() * 34;
    const wid = len * (0.38 + rand() * 0.18);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    ctx.fillStyle = leafPalette[Math.floor(rand() * leafPalette.length)];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle midrib vein
    ctx.strokeStyle = 'rgba(34, 42, 20, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(len * 0.88, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  cachedBranchTex = tex;
  return tex;
}
