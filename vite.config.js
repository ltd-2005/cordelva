import { defineConfig } from 'vite';
import fs from 'node:fs'; import path from 'node:path';
import { PAGES, shell, foot } from './src/pages.js'; import { file } from './src/photos.js';

/* Every page is written as real HTML at build time, so links, search and no-JS visits work.
   After the first load src/main.js swaps pages in place, which is why the scrollbar never leaves. */
const html = (slug) => { const [title, body, desc] = PAGES[slug]; return `<!DOCTYPE html>
<html lang="en" class="no-js"><head><meta charset="utf-8"><title>${title}</title>
<meta name="claude:search" content="Cordelva, a website for a fictional premium instant coffee brand. Visitors scroll a main page and 12 nested pages with live 3D sachets, boxes, tins and cups, moving text strips and warm documentary photographs. Warm cream, coffee brown and burnt copper with large plain type.">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${desc}"><meta name="theme-color" content="#27221a">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23b5411d'/%3E%3Cg fill='none' stroke='%23fcf6ec' stroke-width='2'%3E%3Ccircle cx='16' cy='16' r='10'/%3E%3Ccircle cx='17' cy='16' r='5.500'/%3E%3Ccircle cx='17' cy='16' r='1.500'/%3E%3C/g%3E%3C/svg%3E">
<script>document.documentElement.className='js';</script>
<style>html{background:#27221a}#boot{position:fixed;inset:0;right:14px;z-index:150;background:#27221a;color:#fcf6ec;display:flex;align-items:flex-end;justify-content:space-between;padding:0 24px 18px;font:500 14vw/.9 'Archivo Variable',Arial,sans-serif;letter-spacing:-.05em}#boot span{opacity:0;transition:opacity .4s}#boot.f span{opacity:1}.no-js #boot{display:none}</style>
</head><body><div id="boot" aria-hidden="true"><span>Cordelva</span><span id="pct">0</span></div>
${shell()}<div id="page"><div id="tone" aria-hidden="true"></div><main data-page="${slug}">${body()}</main><div class="seal" aria-hidden="true">${'<span>Tear here</span>'.repeat(3)}</div><div class="tear" aria-hidden="true"></div></div>${foot()}
<script type="module" src="/src/main.js"></script></body></html>`; };
const slugs = Object.keys(PAGES), tmp = path.resolve('.pages');
fs.mkdirSync(tmp, { recursive: true }); slugs.forEach((s) => fs.writeFileSync(path.join(tmp, s + '.html'), html(s)));

export default defineConfig({
  base: './', plugins: [{ name: 'cordelva-pages',
    // Start the main font, the 3D code and the opening photo straight from the head, not after the script has run.
    transformIndexHtml: { order: 'post', handler(h, { bundle }) { if (!bundle) return h; const f = Object.values(bundle), out = [], font = f.find((x) => /archivo-latin.*woff2$/.test(x.fileName)), slug = h.match(/data-page="([^"]+)"/)[1], open = h.match(/class="ph full[^>]*><img data-n="(\d+)"/);
      if (font) out.push(`<link rel="preload" as="font" type="font/woff2" crossorigin href="../${font.fileName}">`);
      if (['index', 'blend'].includes(slug)) f.filter((x) => x.type === 'chunk' && /^assets\/(core|scenes)/.test(x.fileName)).forEach((x) => out.push(`<link rel="modulepreload" crossorigin href="../${x.fileName}">`));
      else if (open) out.push(`<link rel="preload" as="image" fetchpriority="high" href="../${file(+open[1])}">`);
      return h.replace('<meta name="viewport"', out.join('\n') + '\n<meta name="viewport"'); } },
    configureServer(server) { server.middlewares.use(async (q, r, n) => { const u = q.url.split('?')[0], s = u === '/' ? 'index' : u.replace(/^\/|\.html$/g, ''); if (!PAGES[s] || (u !== '/' && !u.endsWith('.html'))) return n(); r.setHeader('content-type', 'text/html'); r.end(await server.transformIndexHtml(u, html(s))); }); },
    closeBundle() { const d = path.resolve('dist/.pages'); if (!fs.existsSync(d)) return; for (const f of fs.readdirSync(d)) fs.writeFileSync(path.resolve('dist', f), fs.readFileSync(path.join(d, f), 'utf8').replaceAll('../assets/', './assets/').replaceAll('../images/', './images/')); fs.rmSync(d, { recursive: true }); fs.writeFileSync(path.resolve('dist/.nojekyll'), ''); } }],
  build: { assetsInlineLimit: 0, target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input: Object.fromEntries(slugs.map((s) => [s, path.join(tmp, s + '.html')])) } },
});
