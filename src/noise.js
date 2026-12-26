// Small deterministic noise helpers shared by the 3D textures and the page backgrounds.
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Tileable value noise: period is in lattice cells.
export function noise2(seed, period) {
  const r = rng(seed), g = new Float32Array(period * period).map(() => r());
  const f = (t) => t * t * (3 - 2 * t), at = (x, y) => g[(((y % period) + period) % period) * period + (((x % period) + period) % period)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = f(x - xi), v = f(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
export function fbm(seed, period, oct = 4, gain = 0.5) {
  const n = Array.from({ length: oct }, (_, i) => noise2(seed + i * 17, period << i));
  let norm = 0, a = 1; for (let i = 0; i < oct; i++) { norm += a; a *= gain; }
  return (u, v) => { let s = 0, a = 1; for (let i = 0; i < oct; i++) { const k = period << i; s += a * n[i](u * k, v * k); a *= gain; } return s / norm; };
}
// Topographic contour lines (marching squares) as a list of segments per level.
export function contours(w, h, { cell = 8, levels = 14, seed = 5, period = 3, oct = 3 } = {}) {
  const f = fbm(seed, period, oct, 0.45), nx = Math.ceil(w / cell), ny = Math.ceil(h / cell), m = Math.max(nx, ny);
  const g = new Float32Array((nx + 1) * (ny + 1));
  for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) g[y * (nx + 1) + x] = f(x / m, y / m);
  const out = [];
  for (let l = 1; l < levels; l++) {
    const t = 0.18 + (l / levels) * 0.66, seg = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * (nx + 1) + x, a = g[i], b = g[i + 1], c = g[i + nx + 2], d = g[i + nx + 1];
      const k = (a > t) | ((b > t) << 1) | ((c > t) << 2) | ((d > t) << 3);
      if (!k || k === 15) continue;
      const T = [(x + (t - a) / (b - a)) * cell, y * cell], R = [(x + 1) * cell, (y + (t - b) / (c - b)) * cell];
      const B = [(x + (t - d) / (c - d)) * cell, (y + 1) * cell], L = [x * cell, (y + (t - a) / (d - a)) * cell];
      const p = { 1: [L, T], 2: [T, R], 3: [L, R], 4: [R, B], 5: [L, T, R, B], 6: [T, B], 7: [L, B], 8: [B, L], 9: [B, T], 10: [T, R, B, L], 11: [B, R], 12: [R, L], 13: [R, T], 14: [T, L] }[k];
      for (let q = 0; q < p.length; q += 2) seg.push(p[q], p[q + 1]);
    }
    out.push(seg);
  }
  return out;
}
export function strokeContours(ctx, set, every = 5, thin = 1, thick = 2.2) {
  set.forEach((seg, i) => {
    ctx.lineWidth = i % every === 0 ? thick : thin; ctx.beginPath();
    for (let q = 0; q < seg.length; q += 2) { ctx.moveTo(seg[q][0], seg[q][1]); ctx.lineTo(seg[q + 1][0], seg[q + 1][1]); }
    ctx.stroke();
  });
}
