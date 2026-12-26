// Photo pipeline.
//   npm run photos -- <folder>   import new photos (matched by the number their name starts with), then encode
//   npm run photos               encode only what changed
// Import: takes off the Gemini star, trims to the slot's shape and keeps one high-quality master per slot in photos/.
// Encode: bakes the site's soft grade and writes three WebP widths per photo to public/images/ (full, 640, 240).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import sharp from 'sharp';
import { PHOTOS, WIDTHS, file } from '../src/photos.js';
const OUT = 'public/', SRC = 'photos', VERSION = 1, from = process.argv[2];
fs.mkdirSync(SRC, { recursive: true }); fs.mkdirSync(OUT + 'images', { recursive: true });

/* The star is white at 30% over the photo, 48 px wide, centred 120 px in from the corner. The blend is reversed, which brings the
   real pixels back; then its thin outline, where rounding shows, is averaged with the colours on both sides. */
const S = 48, ALPHA = 0.3, mark = await sharp('scripts/gemini-mark.png').greyscale().raw().toBuffer();
function unstar(d, w, h) {
  const x0 = w - 120 - S / 2, y0 = h - 120 - S / 2, at = (x, y, c) => ((y0 + y) * w + x0 + x) * 3 + c, cov = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : mark[y * S + x] / 255);
  // Is it there? Compare pixels just inside the outline with those just outside.
  let step = 0, want = 0, n = 0; for (let y = 0; y < S; y++) for (let x = 2; x < S - 3; x++) for (const s of [1, -1]) if (cov(x, y) === 1 && cov(x - 2 * s, y) === 0) for (let c = 0; c < 3; c++) { const i = d[at(x, y, c)], o = d[at(x - 2 * s, y, c)]; step += i - o; want += ALPHA * (255 - o); n++; }
  const seen = step / want; if (!n || seen < 0.45) return { seen, removed: false };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = cov(x, y) * ALPHA; if (a) for (let c = 0; c < 3; c++) { const i = at(x, y, c); d[i] = Math.min(255, Math.max(0, Math.round((d[i] - a * 255) / (1 - a)))); } }
  const edge = (x, y) => { const k = cov(x, y); return (k > 0 && k < 1) || (k === 1 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => cov(x + p, y + q) < 1)); }, copy = Buffer.from(d);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (edge(x, y)) for (let c = 0; c < 3; c++) { let v = 0, t = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (!edge(x + i, y + j)) { const g = 1 / (i * i + j * j); v += copy[at(x + i, y + j, c)] * g; t += g; } if (t) d[at(x, y, c)] = Math.round(0.5 * copy[at(x, y, c)] + (0.5 * v) / t); }
  return { seen, removed: true };
}

const master = (n) => { const f = fs.readdirSync(SRC).filter((x) => x.startsWith(n + '-')); return f.find((x) => !x.includes('.placeholder.')) || f[0]; };
if (from) for (const f of fs.readdirSync(from).filter((x) => /\.(png|jpe?g|webp)$/i.test(x)).sort((a, b) => parseInt(a) - parseInt(b))) {
  const n = parseInt(f), p = PHOTOS[n - 1]; if (!p) { console.log('skipped, no slot:', f); continue; }
  const { data, info } = await sharp(path.join(from, f)).rotate().toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info, r = unstar(data, w, h);
  const [a, b] = p.ratio.split(':').map(Number), cw = Math.min(w, Math.round((h * a) / b)), ch = Math.min(h, Math.round((w * b) / a));
  fs.readdirSync(SRC).filter((x) => x.startsWith(n + '-')).forEach((x) => fs.rmSync(path.join(SRC, x)));
  await sharp(data, { raw: { width: w, height: h, channels: 3 } }).extract({ left: (w - cw) >> 1, top: (h - ch) >> 1, width: cw, height: ch }).webp({ quality: 96, smartSubsample: true, effort: 5 }).toFile(path.join(SRC, `${n}-${p.slug}.webp`));
  console.log(String(n).padStart(2), `${cw}x${ch}`, r.removed ? 'star removed' : 'no star found', r.seen.toFixed(2));
}

const lum = (d, n) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = 0.299 * d[i * 3] + 0.587 * d[i * 3 + 1] + 0.114 * d[i * 3 + 2]; return o; };
function ssim(a, b, w, h) { let s = 0, n = 0; for (let y = 0; y + 8 <= h; y += 4) for (let x = 0; x + 8 <= w; x += 4) { let ma = 0, mb = 0, aa = 0, bb = 0, ab = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const k = (y + j) * w + x + i, p = a[k], q = b[k]; ma += p; mb += q; aa += p * p; bb += q * q; ab += p * q; } ma /= 64; mb /= 64; s += ((2 * ma * mb + 6.5025) * (2 * (ab / 64 - ma * mb) + 58.5225)) / ((ma * ma + mb * mb + 6.5025) * (aa / 64 - ma * ma + bb / 64 - mb * mb + 58.5225)); n++; } return s / n; }
const stampFile = 'node_modules/.photos.json', stamp = fs.existsSync(stampFile) ? JSON.parse(fs.readFileSync(stampFile)) : {}, keep = new Set(), sizes = [], tints = []; let made = 0;
const jobs = PHOTOS.map((p, i) => i + 1);
await Promise.all([0, 1, 2, 3].map(async () => { let n; while ((n = jobs.shift())) {
  const m = master(n); if (!m) throw new Error(`No photo or placeholder for ${n}. Run npm run placeholders.`);
  const buf = fs.readFileSync(path.join(SRC, m)), sum = VERSION + crypto.createHash('md5').update(buf).digest('hex') + WIDTHS, outs = [0, ...WIDTHS].map((w) => OUT + file(n, w)); outs.forEach((o) => keep.add(path.basename(o)));
  if (stamp[n] !== sum || !outs.every((o) => fs.existsSync(o))) for (const [k, w] of [0, ...WIDTHS].entries()) {
    const { data, info } = await sharp(buf).resize(w ? { width: w } : {}).modulate({ saturation: 0.86 }).linear(0.97, 3.8).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }), raw = { width: info.width, height: info.height, channels: 3 }, L = lum(data, info.width * info.height); let out;
    for (let q = 80; q <= 94; q += 2) { out = await sharp(data, { raw }).webp({ quality: q, smartSubsample: true, effort: 5 }).toBuffer(); if (ssim(L, lum(await sharp(out).removeAlpha().raw().toBuffer(), L.length), info.width, info.height) >= 0.96) break; }
    fs.writeFileSync(outs[k], out); made++;
  }
  const mean = (await sharp(outs[2]).stats()).channels.map((c) => Math.round(c.mean)); tints[n - 1] = '#' + mean.map((v) => v.toString(16).padStart(2, '0')).join('');
  stamp[n] = sum; sizes[n - 1] = outs.map((o) => fs.statSync(o).size);
} }));
fs.readdirSync(OUT + 'images').filter((f) => !keep.has(f)).forEach((f) => fs.rmSync(OUT + 'images/' + f)); fs.writeFileSync(stampFile, JSON.stringify(stamp));
fs.writeFileSync('src/tints.js', `// Average colour of each photo, shown until it arrives. Written by scripts/photos.mjs.\nexport const TINTS = ${JSON.stringify(tints)};\n`);
const kb = (k) => Math.round(sizes.reduce((a, s) => a + s[k], 0) / 1024); console.log(`encoded ${made} files. Total KB: full ${kb(0)}, 640 ${kb(1)}, 240 ${kb(2)}; largest full ${Math.round(Math.max(...sizes.map((s) => s[0])) / 1024)} KB`);
