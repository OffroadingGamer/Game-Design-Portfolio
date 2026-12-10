import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import * as R from './src/render/html.js';

const CONTENT = new URL('./src/content/content.json', import.meta.url);

/** Renders content.json into index.html at dev/build time (static, JS-free content). */
function portfolioContent() {
  return {
    name: 'portfolio-content',
    configureServer(server) {
      // Pundi re-exports content.json -> reload the page in dev.
      server.watcher.add(CONTENT.pathname.replace(/^\/([A-Za-z]:)/, '$1'));
      server.watcher.on('change', (f) => f.endsWith('content.json') && server.ws.send({ type: 'full-reload' }));
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const c = JSON.parse(readFileSync(CONTENT, 'utf-8'));
        const data = JSON.stringify(R.sceneData(c)).replace(/</g, '\\u003c');
        const parts = {
          '<!--app-theme-->': `<style>${R.themeCss(c.theme)}</style>`,
          '<!--app-hud-->': R.renderHud(c),
          '<!--app-map2d-->': R.renderMap2d(),
          '<!--app-intro-->': R.renderIntro(c),
          '<!--app-worlds-->': R.renderWorlds(c),
          '<!--app-panels-->': R.renderPanels(c),
          '<!--app-footer-->': R.renderFooter(c),
          '<!--app-dialog-->': R.renderDialog(),
          '<!--app-scene-data-->': `<script type="application/json" id="scene-data">${data}</script>`,
        };
        let out = html
          .replaceAll('%SEO_TITLE%', R.esc(c.seo.title))
          .replaceAll('%SEO_DESCRIPTION%', R.esc(c.identity.summary))
          .replaceAll('%OG_DESCRIPTION%', R.esc(c.seo.og_description));
        for (const [k, v] of Object.entries(parts)) out = out.replace(k, () => v);
        return out;
      },
    },
  };
}

export default defineConfig({
  base: '/Game-Design-Portfolio/',
  plugins: [portfolioContent()],
  build: { target: 'es2020', chunkSizeWarningLimit: 800 },
});
