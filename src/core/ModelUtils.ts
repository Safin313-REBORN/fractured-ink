import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';

export const DRACO_PATH = '/draco/';

export const MODEL_PATHS = {
  rayan: '/models/rayan.glb',
  maya: '/models/maya.glb',
  boss: '/models/boss.glb',
  archivist: '/models/archivist.glb',
  drone: '/models/drone.glb',
  wolf: '/models/wolf.glb',
  hawk: '/models/hawk.glb',
  scifiEnv: '/models/scifi_env.glb',
  fantasyEnv: '/models/fantasy_env.glb',
} as const;

// Preload all local GLB models using local Draco decoder (zero external CDN requests)
Object.values(MODEL_PATHS).forEach((url) => {
  useGLTF.preload(url, DRACO_PATH);
});

export interface NormalizedGLBResult {
  wrapper: THREE.Group;
  root: THREE.Object3D;
  scale: number;
  size: THREE.Vector3;
}

/**
 * Clones a loaded GLB scene safely for skeletal animation (SkeletonUtils.clone),
 * clones all materials so restyling never mutates cached assets, disables frustum
 * culling on skinned meshes, and normalizes exact real-world height with feet at y = 0.
 */
export function cloneAndNormalizeGLB(
  source: THREE.Object3D,
  targetHeightMeters: number,
  yawOffsetRad = 0
): NormalizedGLBResult {
  const cloned = SkeletonUtils.clone(source);
  cloned.rotation.set(0, yawOffsetRad, 0);
  cloned.position.set(0, 0, 0);
  cloned.scale.set(1, 1, 1);

  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => m.clone());
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
    }
  });

  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeHeight = Math.max(0.001, size.y);
  const scale = targetHeightMeters / safeHeight;

  cloned.scale.setScalar(scale);
  cloned.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale
  );

  const wrapper = new THREE.Group();
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);

  return {
    wrapper,
    root: cloned,
    scale,
    size: size.multiplyScalar(scale),
  };
}

/**
 * Normalizes a GLB prop/creature by its largest horizontal or bounding dimension
 * and centers it symmetrically around origin (ideal for hovering drones, birds, ruins).
 */
export function cloneAndNormalizeMaxDim(
  source: THREE.Object3D,
  targetMaxMeters: number,
  yawOffsetRad = 0,
  groundFeet = false
): NormalizedGLBResult {
  const cloned = SkeletonUtils.clone(source);
  cloned.rotation.set(0, yawOffsetRad, 0);
  cloned.position.set(0, 0, 0);
  cloned.scale.set(1, 1, 1);

  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => m.clone());
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
    }
  });

  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(0.001, size.x, size.y, size.z);
  const scale = targetMaxMeters / maxDim;
  cloned.scale.setScalar(scale);
  cloned.position.set(
    -center.x * scale,
    groundFeet ? -box.min.y * scale : -center.y * scale,
    -center.z * scale
  );

  const wrapper = new THREE.Group();
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);

  return {
    wrapper,
    root: cloned,
    scale,
    size: size.multiplyScalar(scale),
  };
}

function forEachStdMaterial(root: THREE.Object3D, cb: (mat: THREE.MeshStandardMaterial, meshName: string) => void) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        cb(m as THREE.MeshStandardMaterial, `${mesh.name} ${m.name}`);
      }
    });
  });
}

/**
 * Injects a NaN-safe Fresnel edge rim highlight into a MeshStandardMaterial so character
 * silhouettes, shoulder pads, coat edges & blades pop razor-sharp against dark dusk shadows.
 */
function injectFresnelRim(mat: THREE.MeshStandardMaterial, colorHex: string, strength: number, cacheKey: string) {
  const c = new THREE.Color(colorHex);
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: c };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uRimColor;
         uniform float uRimStrength;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         {
           vec3 _rimV = normalize(vViewPosition + vec3(0.0001, 0.0, 0.0));
           vec3 _rimN = normalize(normal + vec3(0.0, 0.0001, 0.0));
           float _r = clamp(1.0 - max(dot(_rimV, _rimN), 0.0), 0.0, 1.0);
           float _rim = _r * _r * _r * uRimStrength;
           totalEmissiveRadiance += uRimColor * _rim;
         }`
      );
  };
}

/**
 * Rayan // The Architect — Matte-black tactical cyberpunk armor with crisp cyan neon trim,
 * preserving embedded normal/roughness maps + electric cyan Fresnel rim edge glow (#38e8ff).
 */
export function applyRayanCyberpunkPBR(root: THREE.Object3D) {
  forEachStdMaterial(root, (mat, label) => {
    const low = label.toLowerCase();
    if (low.includes('visor')) {
      mat.color.set('#0e324d');
      mat.emissive.set('#22d3ee');
      mat.emissiveIntensity = 2.2;
      mat.metalness = 0.92;
      mat.roughness = 0.12;
      injectFresnelRim(mat, '#38e8ff', 1.15, 'rayan-rim-visor');
    } else {
      // Tactical dark slate carbon-fiber armor so moonlight + Fresnel cyan rim cut sharply out of night!
      mat.color.set('#4c6078');
      mat.emissive.set('#0891b2');
      mat.emissiveIntensity = 0.12;
      mat.metalness = 0.56;
      mat.roughness = 0.36;
      injectFresnelRim(mat, '#38e8ff', 0.72, 'rayan-rim-armor');
    }
    mat.needsUpdate = true;
  });
}

/**
 * Maya // The Memory-AI — Organic moss-green woven tunic with warm amber-ochre & emerald-gold Fresnel rim.
 */
export function applyMayaFantasyPBR(root: THREE.Object3D) {
  forEachStdMaterial(root, (mat, label) => {
    const low = label.toLowerCase();
    if (low.includes('joint')) {
      // Warm amber-ochre leather wraps / sash joints
      mat.color.set('#d48b35');
      mat.emissive.set('#f59e0b');
      mat.emissiveIntensity = 0.26;
      mat.metalness = 0.2;
      mat.roughness = 0.68;
      injectFresnelRim(mat, '#ffd166', 0.72, 'maya-rim-joint');
    } else {
      // Lush moss-green traveler tunic with warm gold dusk rim
      mat.color.set('#247a5c');
      mat.emissive.set('#10b981');
      mat.emissiveIntensity = 0.22;
      mat.metalness = 0.12;
      mat.roughness = 0.65;
      injectFresnelRim(mat, '#ffd166', 0.82, 'maya-rim-tunic');
    }
    mat.needsUpdate = true;
  });
}

/**
 * Dual-Reality Boss & Brute PBR restyler (RobotExpressive.glb materials: Main, Grey, Black).
 */
export function applyBossPBR(root: THREE.Object3D, mode: 'SCIFI' | 'FANTASY' | 'CORRUPTED') {
  forEachStdMaterial(root, (mat, label) => {
    const low = label.toLowerCase();
    if (mode === 'SCIFI') {
      if (low.includes('main')) {
        mat.color.set('#16283e');
        mat.emissive.set('#06b6d4');
        mat.emissiveIntensity = 0.24;
        mat.metalness = 0.88;
        mat.roughness = 0.22;
      } else if (low.includes('black')) {
        mat.color.set('#090f1a');
        mat.emissive.set('#0891b2');
        mat.emissiveIntensity = 0.35;
        mat.metalness = 0.94;
        mat.roughness = 0.16;
      } else {
        mat.color.set('#253e59');
        mat.emissive.set('#0e7490');
        mat.emissiveIntensity = 0.16;
        mat.metalness = 0.84;
        mat.roughness = 0.28;
      }
    } else if (mode === 'FANTASY') {
      if (low.includes('main')) {
        mat.color.set('#223c32');
        mat.emissive.set('#059669');
        mat.emissiveIntensity = 0.22;
        mat.metalness = 0.18;
        mat.roughness = 0.86;
      } else if (low.includes('black')) {
        mat.color.set('#1f162e');
        mat.emissive.set('#f5b942');
        mat.emissiveIntensity = 0.42;
        mat.metalness = 0.3;
        mat.roughness = 0.65;
      } else {
        mat.color.set('#345244');
        mat.emissive.set('#047857');
        mat.emissiveIntensity = 0.14;
        mat.metalness = 0.12;
        mat.roughness = 0.9;
      }
    } else {
      // Corrupted Thorn Brute — grounded dark charred obsidian bark with subtle amethyst veins
      if (low.includes('black')) {
        mat.color.set('#140a21');
        mat.emissive.set('#9333ea');
        mat.emissiveIntensity = 0.55;
      } else if (low.includes('main')) {
        mat.color.set('#241838');
        mat.emissive.set('#581c87');
        mat.emissiveIntensity = 0.18;
      } else {
        mat.color.set('#2e2242');
        mat.emissive.set('#6b21a8');
        mat.emissiveIntensity = 0.12;
      }
      mat.metalness = 0.28;
      mat.roughness = 0.82;
    }
    mat.needsUpdate = true;
  });
}

/**
 * The Archivist — Glossy obsidian chrome biomechanical monolith with internal amber-gold cores.
 */
export function applyArchivistPBR(root: THREE.Object3D) {
  forEachStdMaterial(root, (mat, label) => {
    const low = label.toLowerCase();
    if (low.includes('sphere') || low.includes('fillet') || low.includes('component')) {
      mat.color.set('#1c1917');
      mat.emissive.set('#f59e0b');
      mat.emissiveIntensity = 0.9;
      mat.metalness = 0.92;
      mat.roughness = 0.16;
    } else {
      mat.color.set('#0e1522');
      mat.emissive.set('#b45309');
      mat.emissiveIntensity = 0.14;
      mat.metalness = 0.94;
      mat.roughness = 0.2;
    }
    mat.needsUpdate = true;
  });
}

/**
 * Security Drone — Armored obsidian-cyan PBR hull preserving DamagedHelmet textures.
 */
export function applyDronePBR(root: THREE.Object3D) {
  forEachStdMaterial(root, (mat) => {
    mat.color.set('#80a8c8');
    mat.emissive.set('#0891b2');
    mat.emissiveIntensity = Math.max(mat.emissiveIntensity ?? 0, 0.48);
    mat.metalness = 0.85;
    mat.roughness = 0.25;
    mat.needsUpdate = true;
  });
}

/**
 * Ethereal Spirit Morph PBR for Maya's Wolf & Hawk transformations.
 */
export function applySpiritFormPBR(
  root: THREE.Object3D,
  primaryHex: string,
  emissiveHex: string,
  opacity = 0.9
) {
  forEachStdMaterial(root, (mat) => {
    mat.color.set(primaryHex);
    mat.emissive.set(emissiveHex);
    mat.emissiveIntensity = 1.15;
    mat.metalness = 0.15;
    mat.roughness = 0.35;
    mat.transparent = true;
    mat.opacity = opacity;
    mat.needsUpdate = true;
  });
}

/**
 * Finds a skeletal bone matching any of the supplied regex patterns (works for both
 * Mixamo colon-preserved and Three.js colon-stripped bone names).
 */
export function findBoneByPatterns(root: THREE.Object3D, patterns: RegExp[]): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    for (const re of patterns) {
      if (re.test(obj.name)) {
        found = obj;
        return;
      }
    }
  });
  return found;
}
