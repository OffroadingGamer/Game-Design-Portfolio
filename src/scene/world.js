// The level-select overworld: floating islands (one per world), level nodes on dotted paths,
// a hopping player marker, DOM labels projected from 3D, and a scroll/route-driven camera.
import * as THREE from 'three';
import { part, toon } from './toon.js';
import { landmark, tree, cloud, avatar as makeAvatar } from './placeholders.js';
import { loadSlot, slotParts } from './models.js';
import { CameraRig } from './camera.js';

const LEVEL_SPACING = 4.4;
const WORLD_GAP = 4.5;
const DESKTOP = 960;
const MOBILE_BAND = 0.34; // phones: the map lives in the top third, content scrolls below

export async function createWorld({ container, labelsEl, tipEl, data, reducedMotion, assetBase, onSelect }) {
  const C = data.colors;
  const ink = C.ink;

  // ---- renderer / scene ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(C.sky);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'stage-canvas';
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.sky, 45, 110);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 1000);
  const rig = new CameraRig(camera, reducedMotion);

  scene.add(new THREE.HemisphereLight(0xffffff, C.grass, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(6, 14, 9);
  scene.add(sun);

  // ---- layout: worlds left to right, levels spaced along each island ----
  const worlds = [];
  const levels = new Map(); // slug -> level record
  let cursorX = 0;
  data.worlds.forEach((w, wi) => {
    const n = Math.max(1, w.levels.length);
    const R = Math.max(4.2, ((n - 1) * LEVEL_SPACING) / 2 + 3.4);
    const cx = wi === 0 ? 0 : cursorX + R;
    const center = new THREE.Vector3(cx, wi % 2 ? 1.4 : 0, wi % 2 ? -3.5 : 0);
    cursorX = cx + R + WORLD_GAP;

    const island = buildIsland(R, C, wi);
    island.position.copy(center);
    scene.add(island);

    const rec = { ...w, center, R, island, levelRecs: [] };
    w.levels.forEach((lv, li) => {
      const local = new THREE.Vector3((li - (n - 1) / 2) * LEVEL_SPACING, 0.25, n > 1 ? (li % 2 ? -0.9 : 0.9) : 0);
      const group = new THREE.Group();
      group.position.copy(center).add(local);
      const pedColor = lv.flagship ? C.heart : lv.kind === 'breakdown' ? C.cobalt : C.coin;
      group.add(part(new THREE.CylinderGeometry(1.25, 1.35, 0.3, 14), pedColor, ink, { y: 0.15 }));
      const holder = new THREE.Group();
      holder.position.y = 0.3;
      holder.add(landmark(lv.slug, lv.kind, C));
      group.add(holder);
      group.traverse((o) => (o.userData.slug = lv.slug));
      scene.add(group);

      const label = document.createElement('span');
      label.className = `map-label kind-${lv.kind}${lv.flagship ? ' is-flagship' : ''}`;
      label.innerHTML = `<b>${lv.n}</b>${lv.flagship ? '<i>Boss</i>' : ''}`;
      labelsEl.append(label);

      const L = { ...lv, world: rec, group, holder, label, base: group.position.clone(), scale: 1, lift: 0, labelY: 3 };
      measureLabel(L);
      levels.set(lv.slug, L);
      rec.levelRecs.push(L);
    });

    const wl = document.createElement('span');
    wl.className = `map-world kind-${w.kind}`;
    wl.textContent = `World ${w.number} · ${w.name}`;
    labelsEl.append(wl);
    rec.label = wl;
    worlds.push(rec);
  });

  // Decorative trees on each island, kept clear of the level pedestals.
  worlds.forEach((w, wi) => {
    const rand = mulberry32(17 + wi);
    let placed = 0;
    for (let tries = 0; tries < 60 && placed < 3 + w.levelRecs.length * 2; tries++) {
      const a = rand() * Math.PI * 2;
      const r = w.R * (0.55 + rand() * 0.35);
      const p = new THREE.Vector3(Math.cos(a) * r, 0.25, Math.sin(a) * r * 0.62).add(w.center);
      if (w.levelRecs.some((L) => L.base.distanceTo(p) < 2.2)) continue;
      const t = tree(C, 0.8 + rand() * 0.5);
      t.position.copy(p);
      t.rotation.y = rand() * 6;
      scene.add(t);
      placed++;
    }
  });

  // ---- dotted paths: within worlds, and sky bridges between worlds ----
  const all = worlds.flatMap((w) => w.levelRecs);
  const dotPoints = [];
  for (let i = 0; i < all.length - 1; i++) {
    const a = all[i].base.clone().setY(all[i].base.y + 0.06);
    const b = all[i + 1].base.clone().setY(all[i + 1].base.y + 0.06);
    const bridge = all[i].world !== all[i + 1].world;
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, bridge ? 2.2 : 0, bridge ? 1.5 : 1.2));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const count = Math.floor(curve.getLength() / 0.5);
    for (let k = 2; k < count - 1; k++) dotPoints.push(curve.getPointAt(k / count));
  }
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), toon(C.paper), dotPoints.length);
  const m4 = new THREE.Matrix4();
  dotPoints.forEach((p, i) => dots.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
  dots.raycast = () => {};
  scene.add(dots);

  // ---- clouds ----
  const minX = -8;
  const maxX = cursorX + 4;
  const clouds = [];
  const rand = mulberry32(99);
  for (let i = 0; i < 7; i++) {
    const c = cloud(C);
    const s = 0.7 + rand() * 0.8;
    c.scale.setScalar(s);
    c.position.set(minX + rand() * (maxX - minX), i % 3 === 0 ? -3.5 : 5 + rand() * 3, -9 + rand() * 6);
    c.userData.speed = 0.15 + rand() * 0.25;
    c.traverse((o) => (o.raycast = () => {}));
    scene.add(c);
    clouds.push(c);
  }

  // ---- player marker ----
  const player = new THREE.Group();
  player.add(makeAvatar(C));
  player.traverse((o) => (o.raycast = () => {}));
  scene.add(player);
  const hop = { from: new THREE.Vector3(), to: new THREE.Vector3(), k: 1 };
  const standAt = (L) => L.base.clone().add(new THREE.Vector3(0.95, 0.3, 1.05));
  if (all[0]) player.position.copy(standAt(all[0]));

  // ---- user GLBs replace placeholders (non-blocking) ----
  const mixers = [];
  let setPlayerWalking = () => {};
  for (const [slot, value] of Object.entries(data.models || {})) {
    const parts = slotParts(value, slot === 'avatar' ? 0.9 : 2.1);
    if (!parts.length) continue;
    const L = levels.get(slot);
    const holder = L ? L.holder : slot === 'avatar' ? player : null;
    if (!holder) continue;
    loadSlot(parts, C, assetBase)
      .then(({ root, mixers: ms, setWalking }) => {
        holder.clear();
        if (L) root.traverse((o) => (o.userData.slug = slot));
        else root.traverse((o) => (o.raycast = () => {}));
        holder.add(root);
        if (L) measureLabel(L);
        else setPlayerWalking = setWalking;
        mixers.push(...ms);
      })
      .catch((err) => console.warn(`Model for slot "${slot}" failed to load, keeping placeholder.`, err));
  }

  // ---- framing targets ----
  const sphereOf = (pts, pad) => {
    const box = new THREE.Box3().setFromPoints(pts);
    const s = box.getBoundingSphere(new THREE.Sphere());
    return { target: s.center, radius: s.radius + pad };
  };
  const focusTargets = (key) => {
    if (key === 'overview' || !key) {
      return sphereOf(worlds.flatMap((w) => [w.center.clone().addScalar(-w.R * 0.75), w.center.clone().addScalar(w.R * 0.75)]), 0.5);
    }
    const [type, id] = key.split(':');
    if (type === 'world') {
      const w = worlds.find((x) => x.id === id);
      if (w) return { target: w.center.clone().setY(w.center.y + 0.8), radius: w.R + 1.2 };
    }
    if (type === 'level') {
      const L = levels.get(id);
      if (L) return { target: L.base.clone().setY(L.base.y + 1.2), radius: 3.4 };
    }
    return focusTargets('overview');
  };

  // ---- sizing (keeps the map clear of the content column on desktop) ----
  const size = { w: 1, h: 1 };
  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    size.w = w;
    size.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (w >= DESKTOP) {
      const col = Math.min(660, w * 0.46);
      camera.setViewOffset(w, h, -col / 2, 0, w, h);
      rig.availableAspect = (w - col) / h;
      rig.vFrac = 1;
    } else {
      // Shift the picture up so the map is centred in the top band.
      camera.setViewOffset(w, h, 0, h * (0.5 - MOBILE_BAND / 2), w, h);
      rig.availableAspect = (w / h) * 0.92;
      rig.vFrac = MOBILE_BAND * 0.92;
    }
    camera.updateProjectionMatrix();
    renderOnce();
  }
  new ResizeObserver(resize).observe(container);

  // ---- picking ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null; // from the canvas
  let highlighted = null; // from DOM cards
  let downAt = null;
  const pickables = [...levels.values()].map((L) => L.group);

  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, true)[0];
    return hit ? hit.object.userData.slug : null;
  }
  const canvas = renderer.domElement;
  canvas.addEventListener('pointermove', (ev) => {
    const slug = pick(ev);
    hovered = slug;
    canvas.style.cursor = slug ? 'pointer' : '';
    if (slug) {
      const L = levels.get(slug);
      tipEl.innerHTML = `<b>${escapeHtml(L.n)} · ${escapeHtml(L.title)}</b><span>${escapeHtml(L.tagline)}</span>${L.meta ? `<span>${escapeHtml(L.meta)}</span>` : ''}`;
      tipEl.style.transform = `translate(${ev.clientX + 16}px, ${ev.clientY + 12}px)`;
      tipEl.hidden = false;
    } else tipEl.hidden = true;
    wake();
  });
  canvas.addEventListener('pointerleave', () => {
    hovered = null;
    tipEl.hidden = true;
  });
  canvas.addEventListener('pointerdown', (ev) => (downAt = { x: ev.clientX, y: ev.clientY }));
  canvas.addEventListener('pointerup', (ev) => {
    if (!downAt || Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > 6) return;
    const slug = pick(ev);
    if (slug) {
      tipEl.hidden = true;
      onSelect(slug);
    }
  });

  // ---- loop ----
  // Minimal clock (THREE.Clock is deprecated).
  const clock = { last: performance.now(), elapsedTime: 0, getDelta() { const n = performance.now(); const d = (n - this.last) / 1000; this.last = n; this.elapsedTime += d; return d; } };
  const v = new THREE.Vector3();
  let running = false;
  let paused = false;

  function placeLabel(el, pos) {
    v.copy(pos).project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
    el.style.opacity = vis ? '' : '0';
    el.style.transform = `translate(${((v.x + 1) / 2) * size.w}px, ${((1 - v.y) / 2) * size.h}px) translate(-50%, -100%)`;
  }

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    rig.update(dt, t);
    // Fog tracks the camera distance so far framings (phones) don't fade to sky.
    scene.fog.near = rig.dist + 12;
    scene.fog.far = rig.dist + 70;

    for (const L of levels.values()) {
      const active = L.slug === hovered || L.slug === highlighted;
      L.scale += ((active ? 1.12 : 1) - L.scale) * Math.min(1, dt * 10);
      L.lift += ((active ? 0.35 : 0) - L.lift) * Math.min(1, dt * 10);
      const bob = reducedMotion ? 0 : Math.sin(t * 1.6 + L.base.x) * 0.06;
      L.holder.position.y = 0.3 + L.lift + bob;
      L.holder.scale.setScalar(L.scale);
      L.holder.children[0]?.userData.animate?.(reducedMotion ? 0 : t);
      L.label.classList.toggle('is-active', active);
      placeLabel(L.label, v.copy(L.base).setY(L.base.y + L.labelY + L.lift));
    }
    for (const w of worlds) {
      w.island.position.y = w.center.y + (reducedMotion ? 0 : Math.sin(t * 0.6 + w.number) * 0.04);
      placeLabel(w.label, v.copy(w.center).setY(w.center.y - 1.2).setZ(w.center.z + w.R * 0.72));
    }
    if (!reducedMotion) {
      for (const c of clouds) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > maxX + 4) c.position.x = minX - 4;
      }
    }
    if (hop.k < 1) {
      setPlayerWalking(true);
      hop.k = Math.min(1, hop.k + dt / 0.7);
      if (hop.k === 1) setPlayerWalking(false);
      player.position.lerpVectors(hop.from, hop.to, hop.k);
      player.position.y += Math.sin(hop.k * Math.PI) * 1.6;
      player.lookAt(hop.to.x, player.position.y, hop.to.z);
    }
    mixers.forEach((m) => m.update(dt));
    renderer.render(scene, camera);
  }

  function start() {
    if (running || paused || document.hidden) return;
    running = true;
    clock.getDelta();
    renderer.setAnimationLoop(frame);
  }
  function stop() {
    running = false;
    renderer.setAnimationLoop(null);
  }
  function renderOnce() {
    if (!running) frame();
  }
  function wake() {
    if (!paused) start();
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  resize();
  rig.go(focusTargets('overview').target, focusTargets('overview').radius, { instant: true });
  start();

  return {
    focus(key, { instant = false, hop: doHop = false } = {}) {
      const f = focusTargets(key);
      rig.go(f.target, f.radius, { instant });
      if (doHop && key.startsWith('level:')) {
        const L = levels.get(key.slice(6));
        if (L) {
          hop.from.copy(player.position);
          hop.to.copy(standAt(L));
          hop.k = reducedMotion || instant ? 1 : 0;
          if (hop.k === 1) {
            player.position.copy(hop.to);
            setPlayerWalking(false);
          }
        }
      }
      // Render the end state even while paused (e.g. a panel is open on top).
      if (paused) {
        rig.update(10, clock.elapsedTime);
        if (hop.k < 1) {
          hop.k = 1;
          player.position.copy(hop.to);
          setPlayerWalking(false);
        }
        renderer.render(scene, camera);
      }
    },
    highlight(slug) {
      highlighted = slug;
    },
    pause() {
      paused = true;
      stop();
      // finish any in-flight move so the frozen frame is the destination
      rig.update(10, clock.elapsedTime);
      if (hop.k < 1) {
        hop.k = 1;
        player.position.copy(hop.to);
        setPlayerWalking(false);
      }
      renderer.render(scene, camera);
    },
    resume() {
      paused = false;
      start();
    },
  };
}

/** Label floats just above the landmark's tallest point. */
function measureLabel(L) {
  L.group.updateMatrixWorld(true);
  const top = new THREE.Box3().setFromObject(L.holder).max.y;
  L.labelY = Math.max(1.6, top - L.base.y + 0.55);
}

function buildIsland(R, C, seed) {
  const g = new THREE.Group();
  const ink = C.ink;
  const squash = 0.62;
  const top = new THREE.CylinderGeometry(R, R * 0.97, 0.5, 14);
  top.scale(1, 1, squash);
  g.add(part(top, C.grass, ink, { y: 0 }));
  const rim = new THREE.CylinderGeometry(R * 0.97, R * 0.9, 0.55, 14);
  rim.scale(1, 1, squash);
  g.add(part(rim, C.sand, ink, { y: -0.5 }));
  const rock = new THREE.ConeGeometry(R * 0.9, R * 0.95, 9);
  rock.rotateX(Math.PI);
  rock.scale(1, 1, squash);
  const rockColor = new THREE.Color(C.sand).multiplyScalar(0.72);
  g.add(part(rock, rockColor, ink, { y: -0.78 - (R * 0.95) / 2, ry: seed }));
  g.traverse((o) => (o.raycast = () => {}));
  return g;
}

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
