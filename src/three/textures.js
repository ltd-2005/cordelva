import * as THREE from 'three';
import { BLENDS } from '../blends.js';
import { contours, strokeContours } from '../noise.js';
import { baked } from '../bake/index.js';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: false })]; };
export function tex(c, { srgb = false, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const font = (ctx, px, wght = 500, stretch = 'normal', ls = 0, narrow = false) => {
  ctx.fontStretch = stretch; ctx.letterSpacing = ls + 'px'; ctx.font = `${wght} ${px}px "${narrow ? 'Archivo Narrow Variable' : 'Archivo Variable'}", Arial, sans-serif`;
};

/* Printed artwork. Every element is drawn twice: colour, and an ORM map
   (green = roughness, blue = metalness) so the foil really behaves like foil. */
const ART = matchMedia('(pointer: coarse)').matches ? 0.65 : 0.8; // print size: 820 px wide on computers, 666 on phones
export function packArt(id, kind, scale = ART) {
  const b = BLENDS[id];
  const [w, h] = { sachet: [1024, 1568], front: [1024, 1330], side: [480, 1330], top: [1024, 480] }[kind];
  const W = Math.round(w * scale), H = Math.round(h * scale), [c, x] = cv(W, H), [o, y] = cv(W, H);
  x.scale(scale, scale); y.scale(scale, scale);
  const paper = kind === 'sachet' ? 'rgb(0,112,30)' : 'rgb(0,172,0)', FOIL = 'rgb(0,66,255)', INK = kind === 'sachet' ? 'rgb(0,122,18)' : 'rgb(0,150,0)';
  const both = (fn, col, orm) => { x.fillStyle = x.strokeStyle = col; fn(x); if (orm) { y.fillStyle = y.strokeStyle = orm; fn(y); } };
  both((q) => q.fillRect(0, 0, w, h), b.base, paper);
  // tonal field with a slanted deep block
  const g = x.createLinearGradient(0, 0, w * 0.3, h); g.addColorStop(0, b.base); g.addColorStop(1, b.deep); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const set = contours(w, h, { cell: 9, levels: 26, seed: b.seed + (kind === 'side' ? 3 : kind === 'top' ? 7 : 0), period: 2, oct: 3 });
  x.globalAlpha = 0.85; both((q) => strokeContours(q, set, 5, 1.6, 4), b.foil, FOIL); x.globalAlpha = 1;
  const T = (s, px, X, Y, al = 'left', wg = 500, st = 'normal', ls = 0, col = b.text, orm = INK, nar = false) => both((q) => { q.textAlign = al; q.textBaseline = 'alphabetic'; font(q, px, wg, st, ls, nar); q.fillText(s, X, Y); }, col, orm);
  const block = (X, Y, W, H, col = b.base, orm = paper) => both((q) => q.fillRect(X, Y, W, H), col, orm);
  if (kind === 'sachet' || kind === 'front') {
    const top = kind === 'sachet' ? 170 : 70, m = kind === 'sachet' ? 108 : 70, bot = kind === 'sachet' ? h - 190 : h - 70;
    block(m, top, w - m * 2, 118); T('CORDELVA', 96, w / 2 + 4, top + 92, 'center', 640, 'expanded', 8, b.foil, FOIL);
    const nh = 300, ny = h * 0.5 - (kind === 'sachet' ? 30 : 60);
    block(m, ny - nh / 2, w - m * 2, nh, b.deep); 
    font(x, 300, 560, 'normal', -14); const fit = Math.min(300, (300 * (w - m * 2 - 60)) / x.measureText(b.name).width);
    T(b.name, fit, w / 2 - 6, ny + fit * 0.33, 'center', 560, 'normal', -12);
    block(m, bot - 150, w - m * 2, 150);
    T(b.roast, 48, m + 26, bot - 88, 'left', 560, 'normal', -1); T(b.notes.join(', '), 36, m + 26, bot - 36, 'left', 440, 'normal', 0);
    T(kind === 'sachet' ? '2.4 g' : '24 cups', 48, w - m - 26, bot - 88, 'right', 560, 'normal', -1); T(b.alt, 36, w - m - 26, bot - 36, 'right', 440);
  } else if (kind === 'side') {
    block(60, 60, w - 120, h - 120, b.deep);
    [x, y].forEach((q) => { q.save(); q.translate(w / 2 + 56, h - 110); q.rotate(-Math.PI / 2); });
    T('CORDELVA', 158, 0, 0, 'left', 640, 'expanded', 10, b.foil, FOIL);
    [x, y].forEach((q) => q.restore());
  } else { block(60, 60, w - 120, h - 120, b.deep); T('CORDELVA', 118, w / 2, h / 2 + 42, 'center', 640, 'expanded', 10, b.foil, FOIL); }
  if (kind === 'sachet') { // sealed ends stay plain foil-lined film
    const s = 104; [[0, s], [h - s, s]].forEach(([Y, H]) => both((q) => q.fillRect(0, Y, w, H), b.foil, 'rgb(0,84,210)'));
  }
  return { map: tex(c, { srgb: true }), orm: tex(o) };
}

/* Drawn textures: the pixels come from the bake worker, or are drawn here if it could not deliver. */
const memo = {}; const once = (k, f) => (memo[k] ??= f(...[].concat(baked(k))));
export const plaster = () => once('plaster', (n, m) => ({ normal: tex(n, { repeat: [2.4, 1.6] }), map: tex(m, { repeat: [2.4, 1.6], srgb: true }) }));
export const stone = () => once('stone', (n, r, m) => ({ normal: tex(n, { repeat: [3, 3] }), rough: tex(r, { repeat: [3, 3] }), map: tex(m, { repeat: [3, 3], srgb: true }) }));
export const board = () => once('board', (c) => tex(c, { repeat: [2, 2] }));
export const film = () => once('film', (c) => tex(c, { repeat: [1, 1] }));
export const glaze = () => once('glaze', (c) => tex(c, { srgb: true, repeat: [2, 1] }));
export const crema = () => once('crema', (c) => tex(c, { srgb: true }));
export const gobo = () => once('gobo', (c) => tex(c, { srgb: true }));
export const contact = () => once('contact', (c) => tex(c));
