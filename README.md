# Cordelva

**Live site: https://ltd-2005.github.io/cordelva/**

Fictional premium instant coffee brand. One main page, 12 nested pages, live 3D packaging, 50 numbered photo slots.

    npm install
    npm run dev        # local
    npm run build      # static site in dist/, works on any static host or sub-folder

- **Photos:** all 50 are in. The cleaned masters live in `photos/`; `public/images/` is generated from them in three widths. To swap any, put the new pictures in a folder, each file name starting with its photo number, and run `npm run photos -- <folder>`: it removes a Gemini corner logo, crops to the slot, encodes to WebP and updates the average colours. `docs/image-prompts.md` has the prompt for each. Order and captions live in `src/photos.js`.
- **Copy and pages:** `src/pages.js`. **Blends and pack colours:** `src/blends.js`. **3D models, scenes, renderer:** `src/three/`. **Motion:** `src/fx.js`. **Scrollbar, menu, page transitions:** `src/main.js`.
- **Checks:** serve `dist` on port 5200, then `npm run audit` (cut-off text, overflow, 50 slots, scrollbar, italics).
- **Speed checks:** `node scripts/serve.mjs dist 5200`, then `node scripts/perf.mjs jank|load|blank <url> desktop|phone`. They need Playwright. Without a real GPU the 3D frame times mean little.
- `?quality=0..3` forces a 3D quality level; otherwise it is picked from the graphics card and steps down if frames are slow.
- Add to bag, orders and forms are front-end only. Nothing is sent or charged.
- **Hosting:** every push to `main` builds the site and sends it to the `gh-pages` branch, which GitHub Pages serves (`.github/workflows/deploy.yml`). A small service worker keeps photos on the visitor's device; add `?nosw` to the address to turn it off.
