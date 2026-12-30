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
 * Rayan // The Architect — Realistic matte dark charcoal/gunmetal tactical fabric & ballistic armor,
 * with ultra-subtle neutral physical grazing sky reflection (ZERO neon glow!).
 */
export function applyRayanCyberpunkPBR(root: THREE.Object3D) {
  forEachStdMaterial(root, (mat, label) => {
    const low = label.toLowerCase();
    if (low.includes('visor')) {
      mat.color.set('#1b242e');
      mat.emissive.set('#3d5a6d');
      mat.emissiveIntensity = 0.25;
      mat.metalness = 0.88;
      mat.roughness = 0.14;
      injectFresnelRim(mat, '#cad6e4', 0.18, 'rayan-rim-visor');
    } else {
      mat.color.set('#48505a');
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0.0;
      mat.metalness = 0.45;
      mat.roughness = 0.42;
      injectFresnelRim(mat, '#cad6e4', 0.14, 'rayan-rim-armor');
    }
    mat.needsUpdate = true;
  });
}

/**
 * Maya // The Memory-AI — Natural matte olive-forest woven tunic & weathered cognac leather wraps.
 */
export function applyMayaFantasyPBR(root: THREE.Object3D) {
  forEachStdMaterial(root, (mat, label) => {
    const low = label.toLowerCase();
    if (low.includes('joint')) {
      mat.color.set('#7a5a3a');
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0.0;
      mat.metalness = 0.08;
      mat.roughness = 0.78;
      injectFresnelRim(mat, '#e6dac8', 0.10, 'maya-rim-joint');
    } else {
      mat.color.set('#4a5b46');
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0.0;
      mat.metalness = 0.06;
      mat.roughness = 0.84;
      injectFresnelRim(mat, '#e6dac8', 0.12, 'maya-rim-tunic');
    }
    mat.needsUpdate = true;
  });
}

/**
 * Dual-Reality Boss & Brute PBR restyler — natural dark gunmetal titanium & weathered basalt stone.
 */
export function applyBossPBR(root: THREE.Object3D, mode: 'SCIFI' | 'FANTASY' | 'CORRUPTED') {
  forEachStdMaterial(root, (mat, label) => {
    const low = label.toLowerCase();
    if (mode === 'SCIFI') {
      if (low.includes('main')) {
        mat.color.set('#2b313a');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
        mat.metalness = 0.82;
        mat.roughness = 0.34;
      } else if (low.includes('black')) {
        mat.color.set('#1a1e24');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
        mat.metalness = 0.88;
        mat.roughness = 0.28;
      } else {
        mat.color.set('#434b56');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
        mat.metalness = 0.78;
        mat.roughness = 0.38;
      }
    } else if (mode === 'FANTASY') {
      if (low.includes('main')) {
        mat.color.set('#434740');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
        mat.metalness = 0.08;
        mat.roughness = 0.9;
      } else if (low.includes('black')) {
        mat.color.set('#2e312c');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
        mat.metalness = 0.12;
        mat.roughness = 0.86;
      } else {
        mat.color.set('#555952');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
        mat.metalness = 0.06;
        mat.roughness = 0.92;
      }
    } else {
      if (low.includes('black')) {
        mat.color.set('#262321');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
      } else if (low.includes('main')) {
        mat.color.set('#383330');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
      } else {
        mat.color.set('#47423e');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0.0;
      }
      mat.metalness = 0.18;
      mat.roughness = 0.86;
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
    mat.color.set('#464e58');
    mat.emissive.set('#000000');
    mat.emissiveIntensity = 0.0;
    mat.metalness = 0.78;
    mat.roughness = 0.38;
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
