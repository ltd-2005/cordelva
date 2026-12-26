// Every texture that needs no lettering, as plain canvas drawing. No three.js here, so it can run in a worker.
import { fbm, rng } from '../noise.js';
const cv = (w, h) => { const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };

// Height field -> tangent-space normal map.
function normalFrom(size, fn, strength = 2) {
  strength *= size / 1024; // same bumps at any size
  const [c, x] = cv(size, size), im = x.createImageData(size, size), hgt = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) hgt[j * size + i] = fn(i / size, j / size, i, j);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const l = hgt[j * size + ((i + size - 1) % size)], r = hgt[j * size + ((i + 1) % size)], u = hgt[((j + size - 1) % size) * size + i], d = hgt[((j + 1) % size) * size + i];
    const nx = (l - r) * strength, ny = (d - u) * strength, n = 1 / Math.hypot(nx, ny, 1), k = (j * size + i) * 4;
    im.data[k] = (nx * n * 0.5 + 0.5) * 255; im.data[k + 1] = (ny * n * 0.5 + 0.5) * 255; im.data[k + 2] = (n * 0.5 + 0.5) * 255; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}
function grey(size, fn) {
  const [c, x] = cv(size, size), im = x.createImageData(size, size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const v = Math.max(0, Math.min(1, fn(i / size, j / size))) * 255, k = (j * size + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; }
  x.putImageData(im, 0, 0); return c;
}
const shrink = (c, k = 0.75) => { const [d, x] = cv(c.width * k, c.height * k); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, d.width, d.height); return d; };
export const DRAW = {};

DRAW.plaster = (() => {
  const a = fbm(3, 4, 7, 0.62), b = fbm(9, 6, 3), r = rng(4);
  const h = (u, v) => a(u, v) * 1.0 + Math.max(0, b(u, v) - 0.56) * 1.6 + r() * 0.012;
  return [normalFrom(768, h, 15), grey(512, (u, v) => 0.86 + (b(u, v) - 0.5) * 0.24 + (a(u, v) - 0.5) * 0.14)];
});
DRAW.stone = (() => {
  const a = fbm(21, 5, 7, 0.6), p = fbm(33, 48, 2);
  return [normalFrom(768, (u, v) => a(u, v) * 0.7 - Math.max(0, p(u, v) - 0.74) * 1.6, 9), grey(512, (u, v) => 0.62 + (a(u, v) - 0.5) * 0.7), grey(512, (u, v) => 0.84 + (a(u, v) - 0.5) * 0.4 - Math.max(0, p(u, v) - 0.72) * 0.9)];
});
DRAW.board = (() => { const f = fbm(41, 64, 3, 0.6); return normalFrom(384, (u, v) => f(u, v) + f(u * 0.25, v) * 0.3, 2.2); });
DRAW.film = (() => { // creased film: ridged noise
  const f = fbm(61, 5, 4, 0.5), k = fbm(71, 9, 3, 0.55);
  return normalFrom(768, (u, v) => (1 - Math.abs(f(u, v) - 0.5) * 2) * 0.55 + (1 - Math.abs(k(u, v) - 0.5) * 2) * 0.28, 5.5);
});
DRAW.glaze = (() => {
  const [c, x] = cv(1024, 512), r = rng(8); x.fillStyle = '#e2d3b8'; x.fillRect(0, 0, 1024, 512);
  const f = fbm(81, 4, 4); const im = x.getImageData(0, 0, 1024, 512);
  for (let i = 0; i < 1024 * 512; i++) { const v = (f((i % 1024) / 1024, ((i / 1024) | 0) / 512) - 0.5) * 22; im.data[i * 4] += v; im.data[i * 4 + 1] += v; im.data[i * 4 + 2] += v; } x.putImageData(im, 0, 0);
  for (let i = 0; i < 1500; i++) { x.globalAlpha = 0.35 + r() * 0.6; x.fillStyle = r() > 0.35 ? '#5b3a22' : '#a8683a'; x.beginPath(); x.ellipse(r() * 1024, r() * 512, 0.6 + r() * r() * 3.6, 0.6 + r() * r() * 3.2, r() * 3, 0, 7); x.fill(); }
  return shrink(c);
});
DRAW.crema = (() => {
  const s = 1024, [c, x] = cv(s, s), f = fbm(91, 5, 6, 0.6), w = fbm(95, 4, 3), im = x.createImageData(s, s);
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const u = i / s, v = j / s, dx = u - 0.5, dy = v - 0.5, d = Math.hypot(dx, dy) * 2, a = Math.atan2(dy, dx) + d * 2.6 + w(u, v) * 2.2;
    const n = f((Math.cos(a) * d * 0.5 + 0.5) * 0.999, (Math.sin(a) * d * 0.5 + 0.5) * 0.999), t = Math.min(1, Math.max(0, (n - 0.4) * 3.2 * (0.35 + d * 0.8) + Math.max(0, d - 0.86) * 4.5)), k = (j * s + i) * 4;
    im.data[k] = 34 + t * 152; im.data[k + 1] = 15 + t * 96; im.data[k + 2] = 7 + t * 47; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); const r = rng(5);
  for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = (0.72 + r() * 0.25) * s * 0.5; x.strokeStyle = `rgba(226,170,110,${0.15 + r() * 0.4})`; x.lineWidth = 1.4; x.beginPath(); x.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, 1.5 + r() * r() * 8, 0, 7); x.stroke(); }
  return shrink(c);
});
// Window light with leaves, projected by the key light.
DRAW.gobo = (() => {
  const s = 1024, [c, x] = cv(s, s), r = rng(12); x.fillStyle = '#000'; x.fillRect(0, 0, s, s);
  x.filter = 'blur(9px)'; x.save(); x.translate(s / 2, s / 2); x.rotate(-0.42); x.transform(1, 0, 0.28, 1, 0, 0); x.fillStyle = '#fff';
  for (let i = -3; i < 4; i++) x.fillRect(-s, i * 250 - 84, s * 2, 172);
  x.fillStyle = '#000'; for (let i = -2; i < 3; i++) x.fillRect(i * 330 - 14, -s, 28, s * 2);
  x.restore(); x.filter = 'blur(11px)'; x.fillStyle = 'rgba(0,0,0,.72)';
  for (let b = 0; b < 7; b++) { let X = s * (0.52 + r() * 0.5), Y = s * (r() * 0.42), a = 2.2 + r() * 0.9;
    for (let l = 0; l < 13; l++) { X += Math.cos(a) * 30; Y += Math.sin(a) * 30; a += (r() - 0.5) * 0.3; for (const q of [-1, 1]) { x.save(); x.translate(X, Y); x.rotate(a + q * 0.9); x.beginPath(); x.ellipse(28, 0, 34, 10, 0, 0, 7); x.fill(); x.restore(); } } }
  x.filter = 'none'; const g = x.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s * 0.5); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  return shrink(c);
});
DRAW.contact = (() => { const [c, x] = cv(256, 256); x.filter = 'blur(22px)'; x.fillStyle = '#000'; x.fillRect(58, 58, 140, 140); return c; });
