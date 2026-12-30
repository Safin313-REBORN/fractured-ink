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
  | 'fantasyFoliage';

export interface LoadedPBRSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  aoMap?: THREE.Texture;
  metalnessMap?: THREE.Texture;
}

const SET_URLS: Record<PBRSetKind, Record<string, string>> = {
  scifiMetal: {
    map: '/textures/scifi_metal_albedo.png',
    normalMap: '/textures/scifi_metal_normal.png',
    roughnessMap: '/textures/scifi_metal_roughness.png',
    aoMap: '/textures/scifi_metal_ao.png',
    metalnessMap: '/textures/scifi_metal_metalness.png',
  },
  scifiAsphalt: {
    map: '/textures/scifi_asphalt_albedo.png',
    normalMap: '/textures/scifi_asphalt_normal.png',
    roughnessMap: '/textures/scifi_asphalt_roughness.png',
    aoMap: '/textures/scifi_asphalt_ao.png',
  },
  scifiCarbon: {
    map: '/textures/scifi_carbon_albedo.png',
    normalMap: '/textures/scifi_carbon_normal.png',
    roughnessMap: '/textures/scifi_carbon_roughness.png',
    metalnessMap: '/textures/scifi_carbon_metalness.png',
  },
  fantasyCobble: {
    map: '/textures/fantasy_cobble_albedo.png',
    normalMap: '/textures/fantasy_cobble_normal.png',
    roughnessMap: '/textures/fantasy_cobble_roughness.png',
    aoMap: '/textures/fantasy_cobble_ao.png',
  },
  fantasyTerrain: {
    map: '/textures/fantasy_terrain_albedo.png',
    normalMap: '/textures/fantasy_terrain_normal.png',
    roughnessMap: '/textures/fantasy_terrain_roughness.png',
    aoMap: '/textures/fantasy_terrain_ao.png',
  },
  fantasyBark: {
    map: '/textures/fantasy_bark_albedo.png',
    normalMap: '/textures/fantasy_bark_normal.png',
    roughnessMap: '/textures/fantasy_bark_roughness.png',
    aoMap: '/textures/fantasy_bark_ao.png',
  },
  fantasyFoliage: {
    map: '/textures/fantasy_foliage_albedo.png',
    normalMap: '/textures/fantasy_foliage_normal.png',
    roughnessMap: '/textures/fantasy_foliage_roughness.png',
  },
};

export const CLOUD_TEXTURE_URL = '/textures/cloud_puff.png';
export const PUDDLE_MASK_URL = '/textures/puddle_mask.png';
export const PUDDLE_ROUGHNESS_URL = '/textures/puddle_roughness.png';

// Preload all local PBR PNGs, cloud billow & puddle maps so Suspense streams everything before mount (0 404s, 0 external CDNs)
Object.values(SET_URLS).forEach((entry) => {
  Object.values(entry).forEach((url) => useTexture.preload(url));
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
  if (isAO) {
    // Critical Three.js r152+/0.169 setting: sample aoMap from default UV channel 0!
    tex.channel = 0;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Loads a cached, metric-tiled PBR texture set from /public/textures/ with
 * RepeatWrapping, anisotropy=16 (clamped to device max), SRGB albedo, and channel-0 aoMap.
 */
export function usePBRMaterialSet(kind: PBRSetKind, repeatX = 1, repeatY = 1): LoadedPBRSet {
  const { gl } = useThree();
  const maxAniso = gl.capabilities.getMaxAnisotropy();
  const baseMaps = useTexture(SET_URLS[kind]) as Record<string, THREE.Texture>;

  // Quantize repeat to 0.5 increments to maximize cache sharing across similar platforms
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
