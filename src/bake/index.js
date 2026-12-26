// Heavy drawing off the main thread. One worker draws the page textures first, then whatever the 3D scenes ask for.
import { DRAW } from './draw.js'; import { pageTextures as drawPage } from './page.js';
const pix = {}, wait = {}, apply = (name, blob, tail) => document.documentElement.style.setProperty(name, `url(${URL.createObjectURL(blob)})${tail}`);
let w = null, dead = false;
const fail = () => { dead = true; w?.terminate(); Object.values(wait).forEach((x) => x.ok(false)); };
try {
  if (typeof OffscreenCanvas === 'undefined' || !window.ImageBitmapRenderingContext) throw 0;
  w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onerror = fail;
  w.onmessage = ({ data: d }) => { if (d.name) return apply(d.name, d.blob, d.tail); if (d.out) pix[d.k] = d.out.map((b) => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('bitmaprenderer').transferFromImageBitmap(b); return c; }); wait[d.k]?.ok(!d.fail); };
} catch { dead = true; }
const ask = (k) => (wait[k] ??= (() => { let ok; const p = new Promise((r) => (ok = r)); p.ok = ok; dead ? ok(false) : w.postMessage(k); return p; })());
export const pageTextures = async () => (await ask('page')) || drawPage(apply);
export const bake = (names) => Promise.all(names.filter((k) => DRAW[k]).map(ask));
export const baked = (k) => { const c = pix[k] || DRAW[k](); delete pix[k]; return c; };
