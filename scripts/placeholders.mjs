// Writes the numbered placeholders into photos/ for slots that have no photo yet. Never touches a real photo; --force redraws the placeholders.
import sharp from 'sharp'; import fs from 'node:fs'; import { PHOTOS } from '../src/photos.js'; import { fbm, rng, contours } from '../src/noise.js';
const force = process.argv.includes('--force'), SZ = { '16:9': [1920, 1080], '4:3': [1400, 1050], '4:5': [1200, 1500], '3:4': [1125, 1500], '1:1': [1100, 1100], '3:2': [1350, 900] };
const PAL = { open: ['#4a4f58', '#b98a58', '#f3d3a0'], table: ['#6d4227', '#c98d52', '#f0d3a4'], house: ['#8a6a4a', '#d3b088', '#f6e4c4'], valley: ['#4d4636', '#a08a64', '#f0cf98'], harvest: ['#5d4a26', '#ae7b34', '#e9c583'], works: ['#3f2c1f', '#96643b', '#dfb47c'], frost: ['#33465a', '#7f93a5', '#f0bd86'], dusk: ['#1f2938', '#4b5a70', '#d99e63'], night: ['#0e1420', '#26344a', '#c98d52'], guests: ['#40352a', '#927150', '#ecd0a2'] };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const wrap = (s, n) => s.split(' ').reduce((a, w) => { const l = a[a.length - 1]; (l + ' ' + w).trim().length > n ? a.push(w) : (a[a.length - 1] = (l + ' ' + w).trim()); return a; }, ['']);
let made = 0; fs.mkdirSync('photos', { recursive: true });
await Promise.all(PHOTOS.map(async (p, i) => {
  const n = i + 1, out = `photos/${n}-${p.slug}.placeholder.webp`; if (fs.readdirSync('photos').some((f) => f.startsWith(n + '-') && (!f.includes('.placeholder.') || !force))) return;
  const [w, h] = SZ[p.ratio], [a, b, c] = PAL[p.batch], r = rng(n * 31), f = fbm(n, 4, 4), u = Math.min(w, h) / 100;
  const ridge = (y0, amp, k) => { let d = `M0 ${h}`; for (let x = 0; x <= 60; x++) d += `L${((x / 60) * w).toFixed(0)} ${(y0 * h + (f((x / 60) * 0.7 + k * 0.17, k * 0.23) - 0.5) * amp * h).toFixed(0)}`; return d + `L${w} ${h}Z`; };
  const hill = ['valley', 'harvest', 'frost', 'dusk', 'night'].includes(p.batch), sx = (0.55 + r() * 0.35) * w, sy = (0.2 + r() * 0.2) * h, sk = -18 - r() * 22;
  const scene = hill
    ? `<circle cx="${sx}" cy="${sy}" r="${h * 0.09}" fill="${c}" opacity=".85"/>` + [0.42, 0.55, 0.68, 0.82].map((y, k) => `<path d="${ridge(y, 0.5 - k * 0.07, k + 1)}" fill="${a}" opacity="${0.28 + k * 0.17}"/>`).join('')
    : `<g transform="translate(${sx} ${h * 0.45}) skewX(${sk})" fill="${c}" filter="url(#b)" opacity=".62">${[0, 1].map((x) => [0, 1, 2].map((y) => `<rect x="${(x - 1) * w * 0.2}" y="${(y - 1.6) * h * 0.24}" width="${w * 0.18}" height="${h * 0.21}"/>`).join('')).join('')}</g><path d="M0 ${h * 0.78}L${w} ${h * (0.72 + r() * 0.08)}V${h}H0Z" fill="${a}" opacity=".5"/><ellipse cx="${w * 0.55}" cy="${h * 0.79}" rx="${u * 13}" ry="${u * 3.4}" fill="#1c120b" opacity=".35"/><path d="M${w * 0.5 - u * 10} ${h * 0.6}h${u * 20}q0 ${u * 17} -${u * 7} ${u * 19}h-${u * 6}q-${u * 7} -${u * 2} -${u * 7} -${u * 19}Z" fill="${c}" opacity=".78"/>`;
  const lines = contours(w, h, { cell: 14, levels: 14, seed: n + 60, period: 2, oct: 2 }).map((s) => { let d = ''; for (let q = 0; q < s.length; q += 2) d += `M${s[q][0].toFixed(0)} ${s[q][1].toFixed(0)}L${s[q + 1][0].toFixed(0)} ${s[q + 1][1].toFixed(0)}`; return d; }).join('');
  const cap = wrap(p.alt, 26), wide = p.ratio === '16:9', tx = w * (wide ? 0.74 : 0.14), ty = h * (wide ? 0.63 : 0.82) - (cap.length - 1) * u * 3.6;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${hill ? c : b}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient><filter id="b"><feGaussianBlur stdDeviation="${u * 0.9}"/></filter></defs><rect width="100%" height="100%" fill="url(#g)"/>${scene}<path d="${lines}" stroke="#fff3dd" stroke-width="1.3" opacity=".13" fill="none"/><g fill="#fff6e6" font-family="Archivo, Arial, sans-serif"><text x="${tx}" y="${ty - u * 4}" font-size="${u * 11}" font-weight="600">${n}</text>${cap.map((l, k) => `<text x="${tx}" y="${ty + u * (1.2 + k * 3.8)}" font-size="${u * 3}" font-weight="500">${esc(l)}</text>`).join('')}</g></svg>`;
  const noise = Buffer.alloc((w >> 1) * (h >> 1)); for (let k = 0; k < noise.length; k++) noise[k] = 128 + (r() - 0.5) * 46;
  const grain = await sharp(noise, { raw: { width: w >> 1, height: h >> 1, channels: 1 } }).resize(w, h).toColourspace('srgb').png({ compressionLevel: 1 }).toBuffer();
  await sharp(Buffer.from(svg)).composite([{ input: grain, blend: 'soft-light' }]).webp({ quality: 90 }).toFile(out); made++;
}));
console.log('placeholders written:', made, 'total files:', fs.readdirSync('photos').length);
