// Procedural low-poly placeholders, one per model slot, until real GLBs are dropped in.
// Each builder returns a THREE.Group whose base sits at y = 0 with a ~2 m footprint.
import * as THREE from 'three';
import { part } from './toon.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);

/** Food stall with striped awning and a steaming pot (Pakwan Rhapsody). */
function stall(C) {
  const g = new THREE.Group();
  const ink = C.ink;
  g.add(part(box(1.9, 0.8, 1.0), C.sand, ink, { y: 0.4 }));
  g.add(part(box(2.0, 0.1, 1.1), C.paper, ink, { y: 0.85 }));
  for (const x of [-0.9, 0.9]) g.add(part(cyl(0.05, 0.05, 1.2, 6), C.paper, ink, { x, y: 1.5, z: -0.45 }));
  for (let i = 0; i < 5; i++) {
    g.add(part(box(0.4, 0.08, 0.9), i % 2 ? C.paper : C.heart, ink, { x: -0.8 + i * 0.4, y: 2.15, z: -0.1, rx: 0.35 }));
  }
  const pot = part(cyl(0.32, 0.26, 0.36, 12), C.cobalt, ink, { x: 0.35, y: 1.08 });
  g.add(pot);
  g.add(part(cyl(0.18, 0.18, 0.08, 10), C.coin, ink, { x: -0.45, y: 0.94 }));
  const steam = new THREE.Group();
  for (let i = 0; i < 3; i++) steam.add(part(new THREE.IcosahedronGeometry(0.12 - i * 0.02, 0), C.paper, ink, { x: 0.35 + (i % 2) * 0.08, y: 1.45 + i * 0.25 }));
  g.add(steam);
  g.userData.animate = (t) => {
    steam.children.forEach((s, i) => (s.position.y = 1.45 + ((t * 0.4 + i / 3) % 1) * 0.75));
  };
  return g;
}

/** Little delivery van with a parcel (Delivery Driver). */
function van(C) {
  const g = new THREE.Group();
  const ink = C.ink;
  const body = new THREE.Group();
  body.add(part(box(1.5, 0.8, 0.95), C.coin, ink, { x: -0.2, y: 0.75 }));
  body.add(part(box(0.6, 0.6, 0.95), C.coin, ink, { x: 0.82, y: 0.65 }));
  body.add(part(box(0.05, 0.32, 0.8), C.sky, ink, { x: 1.13, y: 0.78, outline: false }));
  body.add(part(box(0.6, 0.38, 0.5), C.sand, ink, { x: -0.3, y: 1.35 }));
  body.add(part(box(0.62, 0.06, 0.12), C.heart, ink, { x: -0.3, y: 1.35, outline: false }));
  g.add(body);
  for (const [x, z] of [[-0.6, 0.48], [0.7, 0.48], [-0.6, -0.48], [0.7, -0.48]]) {
    g.add(part(cyl(0.24, 0.24, 0.16, 12), C.ink, ink, { x, y: 0.26, z, rx: Math.PI / 2, outline: false }));
  }
  g.rotation.y = -0.5;
  g.userData.animate = (t) => (body.position.y = Math.abs(Math.sin(t * 6)) * 0.03);
  return g;
}

/** Bar chart + spinning crystal on a plinth (DRG weapon-balance breakdown). */
function chart(C) {
  const g = new THREE.Group();
  const ink = C.ink;
  g.add(part(box(2.0, 0.2, 1.2), C.paper, ink, { y: 0.1 }));
  const bars = [[C.coin, 0.9], [C.heart, 1.5], [C.cobalt, 0.6], [C.grass, 1.1]];
  bars.forEach(([c, h], i) => g.add(part(box(0.34, h, 0.34), c, ink, { x: -0.66 + i * 0.44, y: 0.2 + h / 2 })));
  const gem = part(new THREE.OctahedronGeometry(0.28, 0), C.cobalt, ink, { x: 0.2, y: 2.3 });
  g.add(gem);
  g.userData.animate = (t) => {
    gem.rotation.y = t * 1.2;
    gem.position.y = 2.3 + Math.sin(t * 2) * 0.08;
  };
  return g;
}

/** Arcade cabinet: generic fallback for a new game project. */
function cabinet(C) {
  const g = new THREE.Group();
  g.add(part(box(0.9, 1.7, 0.8), C.cobalt, C.ink, { y: 0.85 }));
  g.add(part(box(0.7, 0.5, 0.05), C.sky, C.ink, { y: 1.25, z: 0.42, outline: false }));
  g.add(part(box(0.9, 0.12, 0.5), C.ink, C.ink, { y: 0.85, z: 0.5, rx: 0.4, outline: false }));
  return g;
}

/** Ruined shrine with a floating memory shard (Remnants: A Monster's Mourning). */
function shrine(C) {
  const g = new THREE.Group();
  const ink = C.ink;
  const stone = new THREE.Color(C.sand).multiplyScalar(0.62);
  g.add(part(box(1.9, 0.22, 1.3), stone, ink, { y: 0.11 }));
  g.add(part(cyl(0.2, 0.24, 1.7, 7), stone, ink, { x: -0.65, y: 1.07, z: -0.3 }));
  g.add(part(cyl(0.2, 0.24, 0.9, 7), stone, ink, { x: 0.65, y: 0.67, z: -0.3 }));
  g.add(part(box(0.5, 0.18, 0.4), stone, ink, { x: 0.75, y: 0.3, z: 0.35, ry: 0.5, rz: 0.2 })); // fallen chunk
  g.add(part(box(0.5, 0.7, 0.16), C.ink_soft, ink, { x: 0, y: 0.57, z: 0.25 })); // tombstone
  const shard = part(new THREE.OctahedronGeometry(0.26, 0), C.coin, ink, { y: 1.75 });
  shard.scale.set(0.7, 1.3, 0.7);
  g.add(shard);
  g.userData.animate = (t) => {
    shard.rotation.y = t * 0.9;
    shard.position.y = 1.75 + Math.sin(t * 1.7) * 0.1;
  };
  return g;
}

/** Spice tray of coloured mounds beside a kadhai (Spice Expert: Ramu). */
function spices(C) {
  const g = new THREE.Group();
  const ink = C.ink;
  g.add(part(box(1.9, 0.18, 1.2), C.sand, ink, { y: 0.09 }));
  const mounds = [C.heart, C.coin, C.grass_dark, '#B5651D', C.heart, C.coin];
  mounds.forEach((c, i) => {
    const x = -0.6 + (i % 3) * 0.6;
    const z = i < 3 ? -0.28 : 0.3;
    g.add(part(cyl(0.22, 0.24, 0.1, 10), C.paper, ink, { x, y: 0.23, z }));
    g.add(part(new THREE.ConeGeometry(0.17, 0.2, 9), c, ink, { x, y: 0.38, z, outline: false }));
  });
  const kadhai = part(new THREE.SphereGeometry(0.42, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C.ink_soft, ink, { x: 0.15, y: 0.95, z: 0.05 });
  g.add(part(cyl(0.12, 0.12, 0.4, 8), C.ink_soft, ink, { x: 0.15, y: 0.55, z: 0.05 }));
  g.add(kadhai);
  const flame = part(new THREE.ConeGeometry(0.12, 0.3, 7), C.coin, ink, { x: 0.15, y: 0.64, z: 0.05, rx: Math.PI, outline: false });
  g.add(flame);
  g.userData.animate = (t) => flame.scale.set(1, 0.8 + Math.abs(Math.sin(t * 9)) * 0.4, 1);
  return g;
}

const BY_SLUG = {
  'pakwan-rhapsody': stall,
  'delivery-driver': van,
  'drg-weapon-balance': chart,
  'remnants-a-monsters-mourning': shrine,
  'spice-expert-ramu': spices,
};
const BY_KIND = { game: cabinet, breakdown: chart };

export function landmark(slug, kind, C) {
  return (BY_SLUG[slug] || BY_KIND[kind] || cabinet)(C);
}

export function tree(C, s = 1) {
  const g = new THREE.Group();
  g.add(part(cyl(0.1 * s, 0.14 * s, 0.5 * s, 6), C.sand, C.ink, { y: 0.25 * s }));
  g.add(part(new THREE.ConeGeometry(0.55 * s, 1.1 * s, 7), C.grass_dark, C.ink, { y: 1.0 * s }));
  return g;
}

export function cloud(C) {
  const g = new THREE.Group();
  const puffs = [[0, 0, 0, 0.7], [0.75, -0.1, 0.1, 0.5], [-0.7, -0.15, 0, 0.5], [0.2, 0.35, -0.1, 0.5]];
  for (const [x, y, z, r] of puffs) g.add(part(new THREE.IcosahedronGeometry(r, 1), C.paper, C.ink, { x, y, z }));
  return g;
}

/** Chibi player marker that hops between levels. */
export function avatar(C) {
  const g = new THREE.Group();
  g.add(part(new THREE.CapsuleGeometry(0.28, 0.35, 4, 10), C.coin, C.ink, { y: 0.48 }));
  g.add(part(new THREE.IcosahedronGeometry(0.3, 2), C.sand, C.ink, { y: 1.15 }));
  g.add(part(box(0.5, 0.1, 0.4), C.heart, C.ink, { y: 1.38, z: 0.04 })); // cap
  for (const x of [-0.1, 0.1]) g.add(part(new THREE.SphereGeometry(0.045, 6, 6), C.ink, C.ink, { x, y: 1.17, z: 0.27, outline: false }));
  return g;
}
