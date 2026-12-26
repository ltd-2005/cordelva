import * as THREE from 'three';
import gsap from 'gsap';

/* One WebGL context for the whole site. Each stage owns a plain canvas and receives finished frames. */
const Q = [{ dpr: 0.8, shadow: 1024 }, { dpr: 1.25, shadow: 1024 }, { dpr: 1.75, shadow: 2048 }, { dpr: 2, shadow: 2048 }];
const forced = new URLSearchParams(location.search).get('quality');
const still = new URLSearchParams(location.search).has('still'); // QA: draw only when asked
export const pointer = { x: 0, y: 0, tx: 0, ty: 0, moved: 0 };
addEventListener('pointermove', (e) => { pointer.tx = (e.clientX / innerWidth) * 2 - 1; pointer.ty = (e.clientY / innerHeight) * 2 - 1; pointer.moved = performance.now(); }, { passive: true });
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let R, env, off, bitmap, level = 2; const stages = new Set();
function start(r) {
  if (forced !== null) return Math.min(3, Math.max(0, +forced || 0));
  let s = ''; try { const g = r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); s = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)).toLowerCase(); } catch {}
  if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(s)) return 0;
  const phone = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  return Math.min(phone || /intel.*\b(hd|uhd)\b|mali-(4|t|g[1-5]\d\b)|adreno\D*[2-5]\d\d\b|powervr/.test(s) ? 1 : 2, +(sessionStorage.getItem('q') ?? 3));
}
function boot() {
  if (R) return R;
  bitmap = typeof OffscreenCanvas !== 'undefined' && !!window.ImageBitmapRenderingContext;
  off = bitmap ? new OffscreenCanvas(4, 4) : document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: off, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !bitmap });
  level = start(R); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setPixelRatio(1);
  // A dark, warm room with one tall window, a skylight strip and a pale floor: the reflections on every object.
  const room = new THREE.Scene(), P = (w, h, c, i, p, look = [0, 0, 0]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(...look); room.add(m); };
  room.add(new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5d4632').multiplyScalar(0.42), side: THREE.BackSide })));
  P(3.4, 6, '#ffe9cb', 9, [-7, 2.5, 3.5]); P(1.1, 6, '#fff3df', 5, [6.5, 2, 4.5]); P(6, 1.6, '#ffdcae', 4.2, [0, 7.5, 1]); P(14, 14, '#8a6544', 0.5, [0, -6, 0]); P(5, 2.5, '#c98a55', 0.8, [3, 0, 9]);
  const pm = new THREE.PMREMGenerator(R); env = pm.fromScene(room, 0.03).texture; pm.dispose(); gsap.ticker.add(tick); return R;
}

let last = 0, slow = 0, n = 0, hold = 0;
function tick() {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); 
  const k = 1 - Math.pow(0.9, dt * 60); pointer.x += (pointer.tx - pointer.x) * k; pointer.y += (pointer.ty - pointer.y) * k;
  let drew = false; for (const s of stages) drew = s.frame(now, dt) || drew;
  if (drew && level > 0 && forced === null && !document.hidden && now > hold) { slow += Math.min(200, now - last); if (++n >= 60) { if (slow / n > 40) { level--; try { sessionStorage.setItem('q', level); } catch {} stages.forEach((s) => s.requality()); hold = now + 3000; } slow = n = 0; } }
  last = now;
}
const idleYield = () => new Promise((r) => setTimeout(r, 0));

export class Stage {
  constructor(el, make, { front = null, margin = '20%' } = {}) {
    this.el = el; this.canvas = [el.querySelector('canvas') || el.appendChild(document.createElement('canvas'))]; if (front) this.canvas.unshift(this.canvas[0]), this.canvas[1] = front;
    this.make = make; this.progress = this.p = 0; this.visible = false; this.dirty = true; this.ready = false; this.lastDraw = 0; this.dead = false;
    this.done = new Promise((r) => (this._ok = r));
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) { this.dirty = true; this.build(); } }, { rootMargin: margin }); this.io.observe(el);
    this.ro = new ResizeObserver(() => { this.dirty = true; this.sized = false; }); this.ro.observe(el);
  }
  async build() {
    if (this.building || this.dead) return; this.building = true;
    await document.fonts.load('600 20px "Archivo Variable"').catch(() => {}); await idleYield(); if (this.dead) return;
    const r = boot(); const s = await this.make(this); if (this.dead) return;
    Object.defineProperties(this, Object.getOwnPropertyDescriptors(s)); this.scene.environment = env; this.scene.environmentIntensity = s.envI ?? 0.55; this.requality();
    const seen = new Set(); this.scene.traverse((o) => { [].concat(o.material || []).forEach((m) => Object.values(m).forEach((t) => t?.isTexture && seen.add(t))); if (o.isSpotLight && o.map) seen.add(o.map); });
    for (const t of seen) { r.initTexture(t); await idleYield(); }
    this.size(); this.update?.(0, 0, this); await r.compileAsync(this.scene, this.camera).catch(() => {}); if (this.dead) return;
    this.ready = true; this.draw(); this.el.classList.add('is-ready'); this._ok(this);
  }
  requality() { this.sized = false; this.dirty = true; this.scene?.traverse((o) => { if (o.isLight && o.castShadow) { o.shadow.mapSize.setScalar(Q[level].shadow); o.shadow.map?.dispose(); o.shadow.map = null; } }); }
  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return false; const d = Math.min(devicePixelRatio || 1, Q[level].dpr);
    this.w = Math.round(w * (level ? d : Math.min(d, Q[0].dpr))); this.h = Math.round(h * (level ? d : Math.min(d, Q[0].dpr))); this.sized = true; this.aspect = w / h; this.camera.aspect = this.aspect; this.fit?.(this.aspect, w, h); this.camera.updateProjectionMatrix(); return true;
  }
  frame(now, dt) {
    if (still || !this.ready || !this.visible || document.hidden) return false;
    const live = this.dirty || now - pointer.moved < 1400 || Math.abs(this.p - this.progress) > 0.0004 || this.busy; this.p += (this.progress - this.p) * (1 - Math.pow(0.86, dt * 60));
    if (!live) { if (reduced || level === 0 || !this.idle || now - this.lastDraw < 32) return false; } // idle steam runs at ~30 fps
    this.dirty = false; this.lastDraw = now; this.update?.(now / 1000, Math.max(dt, 0.016), this); this.draw(!live); return true;
  }
  draw(steamOnly = false) { // nothing but steam moved: keep the shadows, and leave the back layer as it is
    if (!this.sized && !this.size()) return; const r = R; if (off.width !== this.w || off.height !== this.h) r.setSize(this.w, this.h, false);
    const passes = this.passes || [null]; passes.forEach((p, i) => { if (steamOnly && i < passes.length - 1) return; r.shadowMap.autoUpdate = i === 0 && !steamOnly; p?.(); r.setClearColor(0, 0); r.clear(); r.render(this.scene, this.camera); this.show(this.canvas[Math.min(i, this.canvas.length - 1)]); }); r.shadowMap.autoUpdate = true;
  }
  show(c) {
    if (bitmap) { const b = off.transferToImageBitmap(); (c._x ??= c.getContext('bitmaprenderer')).transferFromImageBitmap(b); }
    else { if (c.width !== this.w || c.height !== this.h) { c.width = this.w; c.height = this.h; } const x = (c._x ??= c.getContext('2d')); x.clearRect(0, 0, this.w, this.h); x.drawImage(off, 0, 0); }
  }
  set(p) { this.progress = p; }
  destroy() { this.dead = true; this.io.disconnect(); this.ro.disconnect(); stages.delete(this); this.kill?.(); }
}
export function stage(el, make, o) { if (!window.WebGL2RenderingContext) { el.classList.add('no-gl'); return null; } const s = new Stage(el, make, o); stages.add(s); return s; }
export const debug = { stages, redraw: (p) => stages.forEach((s) => { if (s.ready && s.visible) { if (p != null) s.progress = p; s.p = s.progress; pointer.x = pointer.tx; pointer.y = pointer.ty; s.update?.(1.7, 0.5, s); s.draw(); } }) };

// Build the scenes further down the page while nobody is scrolling, nearest first.
let quiet = 0; ['wheel', 'touchmove', 'keydown', 'pointerdown', 'scroll'].forEach((k) => addEventListener(k, () => (quiet = performance.now()), { passive: true, capture: true }));
let warming = false; export async function warm() {
  if (warming) return; warming = true;
  for (;;) { const s = [...stages].filter((x) => !x.building).sort((a, b) => Math.abs(a.el.getBoundingClientRect().top) - Math.abs(b.el.getBoundingClientRect().top))[0]; if (!s) break; if (performance.now() - quiet > 700 && ![...stages].some((x) => x.building && !x.ready)) await s.build(); else await new Promise((r) => setTimeout(r, 250)); }
  warming = false;
}
