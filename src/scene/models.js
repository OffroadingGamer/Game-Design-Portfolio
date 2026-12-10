// Loads a user-supplied GLB into a model slot: toon-shades it, outlines it, fits it to the slot.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { toon, addOutline } from './toon.js';

let loader = null;

/**
 * @param {string} url      resolved URL of the .glb
 * @param {object} C        theme colours
 * @param {number} footprint target max(x, z) size in world units
 * @returns {Promise<{root: THREE.Group, mixer: THREE.AnimationMixer|null}>}
 */
export async function loadSlotModel(url, C, footprint = 2) {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;

  // Fit: scale so the larger horizontal side equals `footprint`, base on y = 0, centred.
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = footprint / Math.max(size.x, size.z, 1e-3);
  const root = new THREE.Group();
  model.scale.setScalar(scale);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  root.add(model);

  model.traverse((o) => {
    if (!o.isMesh) return;
    const src = Array.isArray(o.material) ? o.material[0] : o.material;
    o.material = toon(src?.color ?? C.paper, src?.map ?? null);
    if (!o.isSkinnedMesh) addOutline(o, C.ink, 0.045 / scale);
  });

  let mixer = null;
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    const idle = gltf.animations.find((a) => /idle/i.test(a.name)) || gltf.animations[0];
    mixer.clipAction(idle).play();
  }
  return { root, mixer };
}
