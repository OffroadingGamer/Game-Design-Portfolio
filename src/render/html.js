// Build-time renderer: content.json -> static HTML.
// Runs inside vite.config.js (Node), so every word is in the page before any JS runs:
// readable without JS, indexable, and the no-WebGL fallback for free.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** Tiny markdown subset used in content: **bold** and *em*. Escapes first. */
export const md = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');

const isExternal = (href) => /^(https?:|mailto:)/.test(href);
const linkAttrs = (href) =>
  `href="${esc(href)}"` + (isExternal(href) && !href.startsWith('mailto:') ? ' target="_blank" rel="noopener"' : '');

const ICON = {
  arrow: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  play: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  close: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  ext: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>',
};

/** "1-2" style level number for a project slug. */
export function levelIndex(c) {
  const idx = {};
  for (const w of c.worlds) w.levels.forEach((slug, i) => (idx[slug] = { world: w, n: `${w.number}-${i + 1}` }));
  return idx;
}

const yearsOf = (p) => [p.studio, p.years].filter(Boolean).join(' · ');

export function renderHud(c) {
  const [first, ...rest] = c.identity.name.split(' ');
  const m = c.menus;
  const btn = (id, label) =>
    `<a class="hud-btn" href="#panel-menu-${id}" data-open="menu/${id}">${esc(label)}</a>`;
  return `
<header class="hud" id="hud">
  <a class="brand" href="#top" aria-label="${esc(c.identity.name)}, back to start">${esc(first)}<span class="brand-dot">.</span>${esc(rest.join(' '))}</a>
  <nav class="hud-menu" aria-label="Menus">
    ${btn('character', m.character)}${btn('skills', m.skills)}${btn('achievements', m.achievements)}
    <a class="hud-btn hud-btn-coin" href="#panel-menu-contact" data-open="menu/contact">${esc(m.contact)}</a>
  </nav>
</header>`;
}

export function renderIntro(c) {
  const i = c.identity;
  const [first, ...rest] = i.name.split(' ');
  const worldBtn = (w, cls) =>
    `<a class="btn ${cls}" href="#world-${esc(w.id)}" data-world="${esc(w.id)}">${cls.includes('coin') ? ICON.play : ''}${esc(w.name)}</a>`;
  const [games, breakdowns] = [c.worlds.find((w) => w.kind === 'game'), c.worlds.find((w) => w.kind === 'breakdown')];
  const stats = c.stats
    .map(
      (s) =>
        `<li class="stat"><span class="stat-num"${/^[a-z]/i.test(s.suffix) ? '' : ` data-target="${s.value}" data-suffix="${esc(s.suffix)}"`}>${s.value}${esc(s.suffix)}</span><span class="stat-lbl">${esc(s.label)}</span></li>`,
    )
    .join('');
  return `
<section class="intro" id="top" data-focus="overview" aria-labelledby="intro-name">
  <div class="intro-card">
    ${i.seeking.open_to_work ? `<p class="badge"><span class="badge-dot" aria-hidden="true"></span>${esc(c.intro.badge)}</p>` : ''}
    <h1 class="name" id="intro-name">${esc(first)}<br>${esc(rest.join(' '))}</h1>
    <p class="role-tag">${esc(i.headline)}</p>
    <p class="focus">${esc(i.focus)}</p>
    <p class="pitch">${md(i.pitch)}</p>
    <div class="cta-row">
      ${games ? worldBtn(games, 'btn-coin') : ''}
      ${breakdowns ? worldBtn(breakdowns, 'btn-paper') : ''}
    </div>
  </div>
  <ul class="stats" aria-label="At a glance">${stats}</ul>
  <p class="scroll-cue" aria-hidden="true">Scroll to choose a level</p>
</section>`;
}

function levelCard(c, slug, idx) {
  const p = c.projects[slug];
  const { n } = idx[slug];
  return `
    <li>
      <a class="level-card kind-${esc(p.kind)}${p.flagship ? ' is-flagship' : ''}" href="#panel-level-${esc(slug)}" data-open="level/${esc(slug)}" data-level="${esc(slug)}">
        <span class="lvl-top"><span class="lvl-num">${n}</span>${p.flagship ? '<span class="lvl-flag">Boss level</span>' : ''}<span class="lvl-tagline">${esc(p.tagline)}</span></span>
        <span class="lvl-title">${esc(p.short_title || p.title)}</span>
        <span class="lvl-meta">${esc(yearsOf(p))}</span>
        <span class="lvl-blurb">${md(p.blurb)}</span>
        <span class="lvl-go">Enter level ${ICON.arrow}</span>
      </a>
    </li>`;
}

export function renderWorlds(c) {
  const idx = levelIndex(c);
  return c.worlds
    .map(
      (w) => `
<section class="world world-${esc(w.kind)}" id="world-${esc(w.id)}" data-focus="world:${esc(w.id)}" aria-labelledby="world-${esc(w.id)}-h">
  <p class="world-pill">World ${w.number}</p>
  <h2 class="world-h" id="world-${esc(w.id)}-h">${esc(w.name)}</h2>
  ${w.blurb ? `<p class="world-blurb">${md(w.blurb)}</p>` : ''}
  <ol class="levels">${w.levels.map((slug) => levelCard(c, slug, idx)).join('')}</ol>
</section>`,
    )
    .join('');
}

function media(m) {
  if (m.type === 'video')
    return `<figure class="media media-video"><video src="${esc(m.src)}"${m.poster ? ` poster="${esc(m.poster)}"` : ''} controls loop muted playsinline preload="none" aria-label="${esc(m.alt)}"></video></figure>`;
  return `<figure class="media"><img src="${esc(m.src)}" alt="${esc(m.alt)}" loading="lazy" decoding="async">${m.caption ? `<figcaption>${md(m.caption)}</figcaption>` : ''}</figure>`;
}

function levelPanel(c, slug, idx) {
  const p = c.projects[slug];
  const { n, world } = idx[slug];
  const meta = Object.entries(p.meta)
    .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join('');
  const beats = p.beats
    .map((b, i) => `<li class="beat beat-${i % 4}"><span class="beat-tag">${esc(b.tag)}</span><p>${md(b.text)}</p></li>`)
    .join('');
  const links = p.links
    .map((l) => `<a class="btn btn-paper btn-sm" ${linkAttrs(l.href)}>${esc(l.label)} ${isExternal(l.href) ? ICON.ext : ICON.arrow}</a>`)
    .join('');
  return `
  <section class="panel panel-level kind-${esc(p.kind)}" id="panel-level-${esc(slug)}" data-panel="level/${esc(slug)}" aria-labelledby="panel-level-${esc(slug)}-h">
    <header class="panel-head">
      <p class="panel-kicker"><span class="lvl-num">${n}</span>${esc(world.name)} · ${esc(p.tagline)}</p>
      <h2 class="panel-h" id="panel-level-${esc(slug)}-h">${esc(p.title)}</h2>
    </header>
    ${meta ? `<dl class="panel-meta">${meta}</dl>` : ''}
    ${p.media.slice(0, 1).map(media).join('')}
    <h3 class="sub-h">Level briefing</h3>
    <ol class="beats">${beats}</ol>
    ${p.media.length > 1 ? `<h3 class="sub-h">From the work</h3>${p.media.slice(1).map(media).join('')}` : ''}
    ${links ? `<div class="panel-links">${links}</div>` : ''}
  </section>`;
}

function characterPanel(c) {
  const i = c.identity;
  const track = c.experience
    .map(
      (e) => `
      <li class="track-item">
        <span class="track-node" aria-hidden="true">${e.logo ? `<img src="${esc(e.logo)}" alt="" loading="lazy">` : ''}</span>
        <div class="track-body">
          <p class="track-when">${e.start}${e.end && e.end !== e.start ? `–${e.end}` : e.end ? '' : '–now'}</p>
          <h4 class="track-role">${esc(e.role)}</h4>
          <p class="track-org">${esc(e.org)}${e.org_kind ? ` · ${esc(e.org_kind)}` : ''}</p>
          <p>${md(e.summary)}</p>
          ${e.links.length ? `<p class="track-links">${e.links.map((l) => `<a ${linkAttrs(l.href)}>${esc(l.label)} ${ICON.ext}</a>`).join('')}</p>` : ''}
        </div>
      </li>`,
    )
    .join('');
  const chips = [...i.seeking.roles.map((r) => r), i.seeking.genres, i.seeking.locations]
    .map((s) => `<li class="chip">${esc(s)}</li>`)
    .join('');
  return `
  <section class="panel panel-character" id="panel-menu-character" data-panel="menu/character" aria-labelledby="panel-menu-character-h">
    <header class="panel-head"><p class="panel-kicker">Player profile</p><h2 class="panel-h" id="panel-menu-character-h">${esc(c.menus.character)}</h2></header>
    <div class="char-grid">
      ${i.portrait ? `<figure class="portrait"><img src="${esc(i.portrait)}" alt="${esc(i.name)}" loading="lazy"></figure>` : ''}
      <div class="char-about">
        <p class="char-name">${esc(i.name)} <span>· ${esc(i.headline)}</span></p>
        ${i.about.map((p) => `<p>${md(p)}</p>`).join('')}
        <h3 class="sub-h">Looking for</h3>
        <ul class="chips">${chips}</ul>
      </div>
    </div>
    <h3 class="sub-h">Career progression</h3>
    <ol class="track">${track}</ol>
  </section>`;
}

function skillsPanel(c) {
  const branch = (title, groups, cls) => `
    <div class="branch ${cls}">
      <h3 class="branch-h">${esc(title)}</h3>
      <ol class="branch-nodes">${groups
        .map(
          (g) => `
        <li class="skill-node">
          <h4 class="skill-group">${esc(g.group)}</h4>
          <ul class="chips">${g.items.map((s) => `<li class="chip">${esc(s)}</li>`).join('')}</ul>
        </li>`,
        )
        .join('')}</ol>
    </div>`;
  return `
  <section class="panel panel-skills" id="panel-menu-skills" data-panel="menu/skills" aria-labelledby="panel-menu-skills-h">
    <header class="panel-head"><p class="panel-kicker">Unlocked abilities</p><h2 class="panel-h" id="panel-menu-skills-h">${esc(c.menus.skills)}</h2></header>
    <div class="tree">${branch('Design', c.skills.design, 'branch-design')}${branch('Technical', c.skills.technical, 'branch-tech')}</div>
  </section>`;
}

function achievementsPanel(c) {
  const items = c.education
    .map(
      (e) => `
      <li class="medal-item">
        <span class="medal" aria-hidden="true">${String(e.year).slice(-2)}</span>
        <div>
          <p class="medal-year">${e.year}${e.note ? ` · ${esc(e.note)}` : ''}</p>
          <h4 class="medal-title">${esc(e.title)}</h4>
          <p class="medal-inst">${esc(e.institution)}</p>
          ${e.credential ? `<a class="medal-link" ${linkAttrs(e.credential)}>View certificate ${ICON.ext}</a>` : ''}
        </div>
      </li>`,
    )
    .join('');
  return `
  <section class="panel panel-achievements" id="panel-menu-achievements" data-panel="menu/achievements" aria-labelledby="panel-menu-achievements-h">
    <header class="panel-head"><p class="panel-kicker">Education &amp; certificates</p><h2 class="panel-h" id="panel-menu-achievements-h">${esc(c.menus.achievements)}</h2></header>
    <ol class="medals">${items}</ol>
  </section>`;
}

function contactPanel(c) {
  const k = c.identity.contact;
  return `
  <section class="panel panel-contact" id="panel-menu-contact" data-panel="menu/contact" aria-labelledby="panel-menu-contact-h">
    <header class="panel-head"><p class="panel-kicker">${esc(c.menus.contact)}</p><h2 class="panel-h" id="panel-menu-contact-h">${esc(c.contact_copy.heading)}</h2></header>
    <p class="contact-body">${md(c.contact_copy.body)}</p>
    <div class="panel-links">
      <a class="btn btn-coin" href="mailto:${esc(k.email)}">${esc(k.email)}</a>
      ${k.linkedin ? `<a class="btn btn-paper" ${linkAttrs(k.linkedin)}>LinkedIn ${ICON.ext}</a>` : ''}
      ${k.github ? `<a class="btn btn-paper" ${linkAttrs(k.github)}>GitHub ${ICON.ext}</a>` : ''}
    </div>
    <p class="contact-loc">${esc(c.identity.location)}</p>
  </section>`;
}

export function renderPanels(c) {
  const idx = levelIndex(c);
  const levels = c.worlds.flatMap((w) => w.levels).map((slug) => levelPanel(c, slug, idx)).join('');
  return `
<div class="panels" id="panels">
  ${levels}
  ${characterPanel(c)}
  ${skillsPanel(c)}
  ${achievementsPanel(c)}
  ${contactPanel(c)}
</div>`;
}

export function renderDialog() {
  return `
<dialog class="panel-dialog" id="panel-dialog">
  <button class="dialog-close" type="button" data-close aria-label="Close">${ICON.close}</button>
  <div class="dialog-body"></div>
</dialog>`;
}

export function renderFooter(c) {
  const k = c.identity.contact;
  return `
<footer class="foot">
  <p>© ${new Date().getFullYear()} ${esc(c.identity.name)} · ${esc(c.identity.location)}</p>
  <p class="foot-links"><a href="mailto:${esc(k.email)}">Email</a>${k.linkedin ? `<a ${linkAttrs(k.linkedin)}>LinkedIn</a>` : ''}${k.github ? `<a ${linkAttrs(k.github)}>GitHub</a>` : ''}</p>
</footer>`;
}

/** Static 2D map shown until WebGL is ready, and instead of it when unavailable. */
export function renderMap2d() {
  return `
<div class="map2d" aria-hidden="true">
  <svg viewBox="0 0 600 420" width="600" height="420">
    <ellipse cx="250" cy="250" rx="220" ry="110" fill="var(--grass-dark)" stroke="var(--ink)" stroke-width="4"/>
    <ellipse cx="250" cy="234" rx="210" ry="98" fill="var(--grass)" stroke="var(--ink)" stroke-width="4"/>
    <ellipse cx="500" cy="150" rx="80" ry="42" fill="var(--sand)" stroke="var(--ink)" stroke-width="4"/>
    <path d="M120 260 C 170 210, 230 200, 280 200 S 420 150, 490 150" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="2 16" stroke-linecap="round"/>
    <circle cx="280" cy="200" r="34" fill="var(--heart)" stroke="var(--ink)" stroke-width="4"/>
    <circle cx="120" cy="262" r="26" fill="var(--coin)" stroke="var(--ink)" stroke-width="4"/>
    <rect x="474" y="124" width="52" height="52" rx="10" fill="var(--cobalt)" stroke="var(--ink)" stroke-width="4"/>
  </svg>
</div>`;
}

/** Minimal data the 3D scene needs, inlined as JSON (keeps the entry bundle small). */
export function sceneData(c) {
  const idx = levelIndex(c);
  return {
    worlds: c.worlds.map((w) => ({
      id: w.id,
      number: w.number,
      name: w.name,
      kind: w.kind,
      levels: w.levels.map((slug) => {
        const p = c.projects[slug];
        return { slug, n: idx[slug].n, title: p.short_title || p.title, tagline: p.tagline, meta: yearsOf(p), flagship: !!p.flagship, kind: p.kind };
      }),
    })),
    models: c.models,
    colors: c.theme.colors,
  };
}

export function themeCss(theme) {
  const vars = Object.entries(theme.colors || {})
    .map(([k, v]) => `--${k.replace(/_/g, '-')}:${v};`)
    .join('');
  return `:root{${vars}--ol:${theme.outline_px ?? 3}px;--sh:${theme.shadow_px ?? 4}px;--r:${theme.radius_px ?? 14}px;--font-display:"${theme.fonts?.display ?? 'Rubik'}",system-ui,sans-serif;--font-body:"${theme.fonts?.body ?? 'Inter'}",system-ui,sans-serif}`;
}
