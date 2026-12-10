// Loads a model slot (one or more GLB parts) into the map: toon-shades each part, outlines
// static meshes, fits and places it, and plays shared animation clips on rigged characters.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { toon, addOutline } from './toon.js';

let loader = null;
const cache = new Map(); // url -> Promise<gltf>

function load(url) {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
  return cache.get(url);
}

/** Normalises a slot value from content.json into a list of parts. */
export function slotParts(value, defaultSize) {
  if (!value) return [];
  if (typeof value === 'string') return [{ src: value, size: defaultSize }];
  return value;
}

async function clipFrom(url) {
  if (!url) return null;
  const g = await load(url);
  return g.animations[0] || null;
}

async function loadPart(part, C, base) {
  const gltf = await load(base + part.src);
  // Rigged models must be cloned with their skeleton; SkeletonUtils is only needed then.
  let model;
  const skinned = (() => {
    let s = false;
    gltf.scene.traverse((o) => (s ||= o.isSkinnedMesh));
    return s;
  })();
  if (skinned) {
    const { clone } = await import('three/addons/utils/SkeletonUtils.js');
    model = clone(gltf.scene);
  } else {
    model = gltf.scene.clone(true);
  }

  // Fit: by height (characters) or by larger horizontal side; base on y = 0, centred.
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = part.height
    ? part.height / Math.max(size.y, 1e-3)
    : (part.size ?? 2) / Math.max(size.x, size.z, 1e-3);
  const center = box.getCenter(new THREE.Vector3());
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  // Collect first: adding outline children while traversing would visit (and outline) them too.
  const meshes = [];
  model.traverse((o) => o.isMesh && !o.userData.isOutline && meshes.push(o));
  for (const o of meshes) {
    const src = Array.isArray(o.material) ? o.material[0] : o.material;
    o.material = toon(src?.color ?? C.paper, src?.map ?? null);
    if (!o.isSkinnedMesh) addOutline(o, C.ink, 0.04 / scale);
  }

  const root = new THREE.Group();
  root.add(model);
  root.position.set(part.x || 0, part.y || 0, part.z || 0);
  root.rotation.y = THREE.MathUtils.degToRad(part.ry || 0);

  let mixer = null;
  let walk = null;
  const [idleClip, walkClip] = await Promise.all([clipFrom(part.idle ? base + part.idle : null), clipFrom(part.walk ? base + part.walk : null)]);
  const own = gltf.animations.find((a) => /idle/i.test(a.name)) || gltf.animations[0];
  if (idleClip || own || walkClip) {
    mixer = new THREE.AnimationMixer(model);
    const idle = mixer.clipAction(idleClip || own || walkClip);
    idle.play();
    if (walkClip) {
      walk = mixer.clipAction(walkClip);
      walk.setEffectiveWeight(0);
      walk.play();
    }
    mixer.timeScale = 1;
    // Desync identical idles so neighbouring characters don't move in lockstep.
    mixer.setTime(Math.random() * 2);
    root.userData.setWalking = (on) => {
      if (!walk) return;
      walk.setEffectiveWeight(on ? 1 : 0);
      idle.setEffectiveWeight(on ? 0 : 1);
    };
  }
  return { root, mixer };
}

/**
 * Builds a whole slot. Resolves to { root, mixers, setWalking } or rejects if any part fails
 * (the caller then keeps the procedural placeholder).
 */
export async function loadSlot(parts, C, base) {
  const loaded = await Promise.all(parts.map((p) => loadPart(p, C, base)));
  const root = new THREE.Group();
  const mixers = [];
  const walkers = [];
  for (const { root: r, mixer } of loaded) {
    root.add(r);
    if (mixer) mixers.push(mixer);
    if (r.userData.setWalking) walkers.push(r.userData.setWalking);
  }
  return { root, mixers, setWalking: (on) => walkers.forEach((f) => f(on)) };
}
