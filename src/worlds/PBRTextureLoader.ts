import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

export type PBRSetKind =
  | 'scifiMetal'
  | 'scifiAsphalt'
  | 'scifiCarbon'
  | 'fantasyCobble'
  | 'fantasyTerrain'
  | 'fantasyBark'
  | 'fantasyFoliage'
  | 'roughLinen';

export interface LoadedPBRSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  aoMap?: THREE.Texture;
  metalnessMap?: THREE.Texture;
}

/**
 * Real photographed CC0 Poly Haven 1K PBR surface scans (local under /public/textures/ph/).
 * Zero procedural plastic surfaces!
 */
const SET_URLS: Record<PBRSetKind, Record<string, string>> = {
  scifiMetal: {
    map: '/textures/ph/metal_plate/diff.jpg',
    normalMap: '/textures/ph/metal_plate/nor.jpg',
    roughnessMap: '/textures/ph/metal_plate/rough.jpg',
    aoMap: '/textures/ph/metal_plate/ao.jpg',
  },
  scifiAsphalt: {
    map: '/textures/ph/asphalt_02/diff.jpg',
    normalMap: '/textures/ph/asphalt_02/nor.jpg',
    roughnessMap: '/textures/ph/asphalt_02/rough.jpg',
    aoMap: '/textures/ph/asphalt_02/ao.jpg',
  },
  scifiCarbon: {
    map: '/textures/ph/concrete_floor_worn_001/diff.jpg',
    normalMap: '/textures/ph/concrete_floor_worn_001/nor.jpg',
    roughnessMap: '/textures/ph/concrete_floor_worn_001/rough.jpg',
    aoMap: '/textures/ph/concrete_floor_worn_001/ao.jpg',
  },
  fantasyCobble: {
    map: '/textures/ph/cobblestone_floor_08/diff.jpg',
    normalMap: '/textures/ph/cobblestone_floor_08/nor.jpg',
    roughnessMap: '/textures/ph/cobblestone_floor_08/rough.jpg',
    aoMap: '/textures/ph/cobblestone_floor_08/ao.jpg',
  },
  fantasyTerrain: {
    map: '/textures/ph/forest_ground_04/diff.jpg',
    normalMap: '/textures/ph/forest_ground_04/nor.jpg',
    roughnessMap: '/textures/ph/forest_ground_04/rough.jpg',
    aoMap: '/textures/ph/forest_ground_04/ao.jpg',
  },
  fantasyBark: {
    map: '/textures/ph/bark_brown_02/diff.jpg',
    normalMap: '/textures/ph/bark_brown_02/nor.jpg',
    roughnessMap: '/textures/ph/bark_brown_02/rough.jpg',
    aoMap: '/textures/ph/bark_brown_02/ao.jpg',
  },
  fantasyFoliage: {
    map: '/textures/ph/forest_ground_04/diff.jpg',
    normalMap: '/textures/ph/forest_ground_04/nor.jpg',
    roughnessMap: '/textures/ph/forest_ground_04/rough.jpg',
  },
  roughLinen: {
    map: '/textures/ph/rough_linen/diff.jpg',
    normalMap: '/textures/ph/rough_linen/nor.jpg',
    roughnessMap: '/textures/ph/rough_linen/rough.jpg',
    aoMap: '/textures/ph/rough_linen/ao.jpg',
  },
};

export const CLOUD_TEXTURE_URL = '/textures/cloud_puff.png';
export const PUDDLE_MASK_URL = '/textures/puddle_mask.png';
export const PUDDLE_ROUGHNESS_URL = '/textures/puddle_roughness.png';

// Preload local Poly Haven CC0 scans once (zero external CDN requests)
const preloadedUrls = new Set<string>();
Object.values(SET_URLS).forEach((entry) => {
  Object.values(entry).forEach((url) => {
    if (!preloadedUrls.has(url)) {
      preloadedUrls.add(url);
      useTexture.preload(url);
    }
  });
});
useTexture.preload(CLOUD_TEXTURE_URL);
useTexture.preload(PUDDLE_MASK_URL);
useTexture.preload(PUDDLE_ROUGHNESS_URL);

const tiledCache = new Map<string, LoadedPBRSet>();

function configureTiledClone(
  base: THREE.Texture,
  rx: number,
  ry: number,
  isColor: boolean,
  isAO: boolean,
  maxAniso: number
): THREE.Texture {
  const tex = base.clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = Math.min(16, maxAniso);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (isAO) tex.channel = 0;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Loads a cached, metric-tiled real Poly Haven CC0 1K PBR scan set with
 * RepeatWrapping, anisotropy=16, SRGB albedo, and channel-0 aoMap.
 */
export function usePBRMaterialSet(kind: PBRSetKind, repeatX = 1, repeatY = 1): LoadedPBRSet {
  const { gl } = useThree();
  const maxAniso = gl.capabilities.getMaxAnisotropy();
  const baseMaps = useTexture(SET_URLS[kind]) as Record<string, THREE.Texture>;

  const qx = Math.max(0.5, Math.round(repeatX * 2) / 2);
  const qy = Math.max(0.5, Math.round(repeatY * 2) / 2);
  const key = `${kind}:${qx}x${qy}`;

  return useMemo(() => {
    const existing = tiledCache.get(key);
    if (existing) return existing;

    const built: LoadedPBRSet = {
      map: configureTiledClone(baseMaps.map, qx, qy, true, false, maxAniso),
      normalMap: configureTiledClone(baseMaps.normalMap, qx, qy, false, false, maxAniso),
      roughnessMap: configureTiledClone(baseMaps.roughnessMap, qx, qy, false, false, maxAniso),
      ...(baseMaps.aoMap
        ? { aoMap: configureTiledClone(baseMaps.aoMap, qx, qy, false, true, maxAniso) }
        : {}),
      ...(baseMaps.metalnessMap
        ? { metalnessMap: configureTiledClone(baseMaps.metalnessMap, qx, qy, false, false, maxAniso) }
        : {}),
    };
    tiledCache.set(key, built);
    return built;
  }, [key, baseMaps, qx, qy, maxAniso]);
}
