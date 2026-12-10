import './styles/ui.css';
import { createRouter } from './ui/router.js';
import { createPanels } from './ui/panels.js';
import { countUp } from './ui/stats.js';

const root = document.documentElement;
root.classList.add('js');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const data = JSON.parse(document.getElementById('scene-data').textContent);

let world = null; // 3D API once the scene has loaded
let sectionFocus = 'overview'; // camera focus implied by the scrolled-to section
root.dataset.focus = sectionFocus;

const panels = createPanels({
  onClose() {
    router.clear();
    world?.resume();
    world?.focus(sectionFocus);
  },
});

const router = createRouter((route) => {
  if (route && panels.open(route)) {
    if (route.startsWith('level/')) world?.focus(`level:${route.slice(6)}`, { hop: true });
    world?.pause();
  } else {
    panels.close();
  }
});

// Anything with data-open="level/x" or "menu/x" opens that panel (falls back to its #anchor without JS).
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-open]');
  if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  router.go(a.dataset.open);
});

// Hovering/focusing a level card highlights its node on the map.
const onCard = (e) => {
  const card = e.target.closest?.('[data-level]');
  world?.highlight(card ? card.dataset.level : null);
};
document.addEventListener('pointerover', onCard);
document.addEventListener('focusin', onCard);

// Arrow keys move between level cards; Enter opens (native link behaviour).
document.addEventListener('keydown', (e) => {
  if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  if (document.querySelector('#panel-dialog[open]')) return;
  const cards = [...document.querySelectorAll('.world .level-card')];
  const i = cards.indexOf(document.activeElement);
  if (i === -1) return;
  e.preventDefault();
  const next = cards[(i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length];
  next.focus();
  next.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
});

// Scrolling through intro / world sections steers the camera.
const sectionIO = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      if (new URLSearchParams(location.search).has('view')) return;
      sectionFocus = e.target.dataset.focus;
      root.dataset.focus = sectionFocus;
      if (!panels.route) world?.focus(sectionFocus);
    }
  },
  { rootMargin: '-45% 0px -45% 0px' },
);
document.querySelectorAll('[data-focus]').forEach((s) => sectionIO.observe(s));

countUp(reducedMotion);
router.start();

// ---- 3D: progressive enhancement, loaded after first paint ----
function webglAvailable() {
  if (new URLSearchParams(location.search).has('no3d')) return false;
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

function boot3d() {
  import('./scene/world.js')
    .then(({ createWorld }) =>
      createWorld({
        container: document.getElementById('stage'),
        labelsEl: document.getElementById('map-labels'),
        tipEl: document.getElementById('map-tip'),
        data,
        reducedMotion,
        assetBase: import.meta.env.BASE_URL,
        onSelect: (slug) => router.go(`level/${slug}`),
      }),
    )
    .then((w) => {
      world = w;
      root.classList.add('webgl');
      const route = panels.route;
      // ?view=level:<slug> frames one level without opening its panel (model QA, screenshots).
      const view = new URLSearchParams(location.search).get('view');
      if (view) sectionFocus = view;
      world.focus(route?.startsWith('level/') ? `level:${route.slice(6)}` : sectionFocus, { instant: true });
      if (route) world.pause();
    })
    .catch((err) => {
      console.warn('3D map unavailable, using the 2D map.', err);
      root.classList.add('no-webgl');
    });
}

if (webglAvailable()) {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  addEventListener('load', () => idle(boot3d, { timeout: 1500 }), { once: true });
} else {
  root.classList.add('no-webgl');
}
