// Toybox look: 3-step toon ramp + inverted-hull ink outlines.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const ramp = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const toonCache = new Map();
/** Shared toon material per colour (pass `map` for textured GLB meshes). */
export function toon(color, map = null) {
  if (map) return new THREE.MeshToonMaterial({ color, map, gradientMap: ramp });
  const key = new THREE.Color(color).getHexString();
  if (!toonCache.has(key)) toonCache.set(key, new THREE.MeshToonMaterial({ color, gradientMap: ramp }));
  return toonCache.get(key);
}

const outlineMats = new Map(); // thickness -> material
function outlineMaterial(ink, thickness) {
  const key = thickness.toFixed(4);
  if (outlineMats.has(key)) return outlineMats.get(key);
  const mat = new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.thickness = { value: thickness };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float thickness;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * thickness;');
  };
  mat.customProgramCacheKey = () => `outline-${key}`;
  outlineMats.set(key, mat);
  return mat;
}

const hullCache = new WeakMap();
/** Smooth-normal copy of a geometry so the pushed-out hull has no gaps at hard edges. */
function hullGeometry(geo) {
  if (hullCache.has(geo)) return hullCache.get(geo);
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
  const merged = mergeVertices(g, 1e-3);
  merged.computeVertexNormals();
  hullCache.set(geo, merged);
  return merged;
}

/** Adds an ink outline child to a mesh. Thickness is in the mesh's local units. */
export function addOutline(mesh, ink, thickness = 0.045) {
  const hull = new THREE.Mesh(hullGeometry(mesh.geometry), outlineMaterial(ink, thickness));
  hull.raycast = () => {}; // never pickable
  hull.userData.isOutline = true;
  mesh.add(hull);
  return hull;
}

/** Toon mesh with outline, positioned. */
export function part(geometry, color, ink, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, outline = true } = {}) {
  const m = new THREE.Mesh(geometry, toon(color));
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  if (outline) addOutline(m, ink);
  return m;
}
