// Measures how much of each photo its crops keep, on every page and at four screen sizes, and writes docs/crops.json for the prompt file.
// Usage: npm run build, serve dist on :5200, node scripts/crops.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { PHOTOS } from '../src/photos.js';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire(process.env.PW_ROOT || '/opt/node22/lib/node_modules/')('playwright'); }
const pages = fs.readdirSync('dist').filter((f) => f.endsWith('.html')), sizes = [[1920, 1080], [1440, 900], [1024, 768], [390, 844]], all = {};
const b = await pw.chromium.launch({ args: ['--no-sandbox'] }), jobs = pages.flatMap((p) => sizes.map((s) => [p, s]));
const run = async ([page, [w, h]]) => {
  const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); await p.addInitScript(() => { delete window.WebGL2RenderingContext; });
  await p.goto(`http://localhost:5200/${page}`); await p.waitForFunction(() => document.documentElement.classList.contains('live'), null, { timeout: 20000 }); await p.waitForTimeout(300);
  const l = await p.evaluate(() => [...document.querySelectorAll('.ph[data-slot]')].map((f) => { const i = f.querySelector('img'), kind = f.closest('#menu') ? 'menu' : f.matches('.p') ? 'pill' : f.closest('.next') ? 'banner' : f.closest('#foot') ? 'footer' : f.offsetWidth > innerWidth * 0.9 && f.offsetHeight > innerHeight * 0.6 ? 'screen' : f.offsetWidth < 130 ? 'thumb' : 'tile'; return { n: +f.dataset.slot, w: f.offsetWidth, h: f.offsetHeight, iw: i.offsetWidth, ih: i.offsetHeight, kind }; }));
  for (const x of l) if (x.w && x.h && x.iw) { const [a, d] = PHOTOS[x.n - 1].ratio.split(':').map(Number), r = a / d, s = Math.max(x.iw / r, x.ih); (all[PHOTOS[x.n - 1].id] ||= []).push({ page, vw: w, kind: x.kind, box: [x.w, x.h], keepW: +Math.min(1, x.w / (s * r)).toFixed(3), keepH: +Math.min(1, x.h / s).toFixed(3) }); }
  await c.close(); };
await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) await run(j); })); await b.close();
fs.writeFileSync('docs/crops.json', JSON.stringify(all)); console.log('photos measured', Object.keys(all).length);
