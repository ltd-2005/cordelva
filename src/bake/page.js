// Page textures are drawn once in the browser (in the bake worker when there is one) and handed to CSS as variables. No image files.
import { contours, fbm, rng } from '../noise.js';
const tile = async (s, fn) => { const off = typeof OffscreenCanvas !== 'undefined', c = off ? new OffscreenCanvas(s, s) : Object.assign(document.createElement('canvas'), { width: s, height: s }); fn(c.getContext('2d'), s); return off ? c.convertToBlob() : new Promise((r) => c.toBlob(r)); };
const px = (x, s, fn) => { const im = x.createImageData(s, s); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const [v, a] = fn(i, j), k = (j * s + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = a; } x.putImageData(im, 0, 0); };
export async function pageTextures(set) {
  const r = rng(7);
  set('--grain', await tile(220, (x, s) => px(x, s, () => { const v = r(); return [v > 0.5 ? 255 : 30, Math.abs(v - 0.5) * 62]; })), ' 0 0/220px');
  const f = fbm(3, 8, 3);
  set('--linen', await tile(256, (x, s) => px(x, s, (i, j) => { const w = Math.sin((i / 256) * Math.PI * 128) * (0.6 + f(i / s, j / 64)), h = Math.sin((j / 256) * Math.PI * 128) * (0.6 + f(j / s, i / 64)), v = (i >> 1) + (j >> 1) & 1 ? w : h; return [v > 0 ? 255 : 60, Math.abs(v) * 21 + r() * 10]; })), ' 0 0/256px');
  set('--sack', await tile(384, (x, s) => px(x, s, (i, j) => { const a = Math.abs(Math.sin((i / s) * Math.PI * 48 + f(i / s, j / s) * 1.4)), b = Math.abs(Math.sin((j / s) * Math.PI * 48 + f(j / s, i / s) * 1.4)), o = (Math.floor((i / s) * 48) + Math.floor((j / s) * 48)) & 1, v = o ? a : b; return [v < 0.34 ? 70 : 255, v < 0.34 ? (0.34 - v) * 210 + r() * 12 : v * 26 + r() * 14]; })), ' 0 0/384px');
  const S = 1100, N = 220; // tileable contour map: the noise lattice wraps at the tile edge
  const g = contours(S, S, { cell: S / N, levels: 17, seed: 19, period: 4, oct: 2 });
  const d = g.map((q, l) => { let p = ''; for (let i = 0; i < q.length; i += 2) p += `M${q[i][0].toFixed(1)} ${q[i][1].toFixed(1)}L${q[i + 1][0].toFixed(1)} ${q[i + 1][1].toFixed(1)}`; return `<path d='${p}' stroke-width='${l % 5 ? 1 : 1.9}'/>`; }).join('');
  set('--topo', new Blob([`<svg xmlns='http://www.w3.org/2000/svg' width='${S}' height='${S}' fill='none' stroke='#000'>${d}</svg>`], { type: 'image/svg+xml' }), '');
}
