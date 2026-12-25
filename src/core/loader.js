import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** @type {KTX2Loader | null} */
let sharedKtx2 = null;
/** @type {GLTFLoader | null} */
let sharedGltf = null;

/**
 * Configure and return the shared GLTFLoader with meshopt and KTX2 support.
 * @param {THREE.WebGLRenderer} [renderer]
 * @returns {GLTFLoader}
 */
function getLoader(renderer) {
  if (!sharedGltf) {
    sharedGltf = new GLTFLoader();
    MeshoptDecoder.useWorkers?.(1); // unpack geometry off the main thread
    sharedGltf.setMeshoptDecoder(MeshoptDecoder);
    sharedKtx2 = new KTX2Loader();
    sharedKtx2.setTranscoderPath('basis/');
    sharedGltf.setKTX2Loader(sharedKtx2);
  }
  if (renderer && sharedKtx2) {
    sharedKtx2.detectSupport(renderer);
  }
  return sharedGltf;
}

/**
 * Load a GLB model with meshopt and KTX2 decoding.
 * @param {string} url Relative model URL (e.g. "models/ipod.glb")
 * @param {(ratio: number) => void} [onProgress]
 * @param {THREE.WebGLRenderer} [renderer]
 * @returns {Promise<THREE.Group>}
 */
export function loadModel(url, onProgress, renderer) {
  const loader = getLoader(renderer);
  return new Promise((resolve, reject) => {
    // Content hash (vite.config.js), so a returning visitor never gets an old cached model.
    const version = __MODEL_VERSIONS__[url];
    loader.load(
      version ? `${url}?v=${version}` : url,
      (gltf) => {
        onProgress?.(1);
        const root = gltf.scene || gltf.scenes?.[0];
        if (!root) {
          reject(new Error(`[loader] no scene in ${url}`));
          return;
        }
        // Keeps labels sharp on surfaces seen at an angle.
        const anisotropy = Math.min(renderer?.capabilities.getMaxAnisotropy() ?? 1, 8);
        root.traverse((o) => {
          for (const v of Object.values(o.material || {})) if (v?.isTexture) v.anisotropy = anisotropy;
        });
        resolve(root);
      },
      (event) => {
        if (event && event.lengthComputable && event.total > 0) {
          onProgress?.(Math.min(event.loaded / event.total, 0.99));
        }
      },
      (err) => reject(err),
    );
  });
}

/**
 * Find a descendant node by exact name.
 * @param {THREE.Object3D | null | undefined} root
 * @param {string} name
 * @param {boolean} [warn]
 * @returns {THREE.Object3D | null}
 */
export function findNode(root, name, warn = false) {
  if (!root || !name) return null;
  const node = root.getObjectByName(name) || null;
  if (!node && warn) {
    console.warn(`[loader] missing node "${name}"`);
  }
  return node;
}

/**
 * Recursively dispose geometries, materials, and textures under an Object3D.
 * @param {THREE.Object3D | null | undefined} root
 */
export function disposeObject(root) {
  if (!root) return;
  const mats = new Set();
  const textures = new Set();

  root.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (!obj.material) return;
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of list) {
      if (!m || mats.has(m)) continue;
      mats.add(m);
      for (const value of Object.values(m)) {
        if (value && value.isTexture) textures.add(value);
      }
    }
  });

  for (const tex of textures) tex.dispose();
  for (const mat of mats) mat.dispose();
}
