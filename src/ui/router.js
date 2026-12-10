// Hash router for deep links: #/level/<slug>, #/menu/<id>.
// Also accepts the no-JS anchors (#panel-level-<slug>) so shared links work either way.
const ROUTE = /^#\/((?:level|menu)\/[\w-]+)$/;
const ANCHOR = /^#panel-(level|menu)-([\w-]+)$/;

export function parseHash(hash = location.hash) {
  const h = decodeURIComponent(hash);
  let m = h.match(ROUTE);
  if (m) return m[1];
  m = h.match(ANCHOR);
  return m ? `${m[1]}/${m[2]}` : null;
}

export function createRouter(onChange) {
  const emit = () => onChange(parseHash());
  addEventListener('hashchange', emit);
  return {
    start: emit,
    go(route) {
      if (parseHash() === route) emit();
      else location.hash = `/${route}`;
    },
    /** Drop the route from the URL without adding a history entry. */
    clear() {
      if (parseHash()) history.replaceState(null, '', location.pathname + location.search);
    },
  };
}
