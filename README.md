# Game Design Portfolio — Puneet Pandit

Live: https://offroadinggamer.github.io/Game-Design-Portfolio/

A level-select portfolio (Vite + three.js). All text is rendered to static HTML at build
time from `src/content/content.json`, so the site reads fine without WebGL or JavaScript;
the 3D overworld is layered on top.

`src/content/content.json` is **generated** by Pundi (`python -m pundi portfolio export`) —
edit the source YAML there, not this file.

```
npm ci
npm run dev        # local preview
npm run build      # production build + bundle budget check
npm run test:e2e   # Playwright (desktop + mobile, no-WebGL and no-JS fallbacks)
```
