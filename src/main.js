import './style.css'; import 'lenis/dist/lenis.css'; import Lenis from 'lenis';
import { PAGES } from './pages.js'; import { PHOTOS, file } from './photos.js'; import { bake, pageTextures } from './bake/index.js'; import { gsap, ScrollTrigger, init } from './fx.js'; import { after, hint, load, prime } from './photo-loader.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
history.scrollRestoration = 'manual';

/* one clock for scroll and motion */
const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, smoothWheel: !reduced, autoRaf: false });
gsap.ticker.add((t) => lenis.raf(t * 1000), false, true); gsap.ticker.lagSmoothing(0);
document.addEventListener('scroll', (e) => { if (e.target === document && lenis.isScrolling === 'smooth') e.stopImmediatePropagation(); }, { capture: true, passive: true });

/* scrollbar: lives outside the pages, so nothing ever removes it */
const bar = $('#bar'), thumb = $('i', bar); let H = 0, V = 0, T = 0;
const measure = () => { V = innerHeight; H = root.scrollHeight; T = Math.max(48, (V / Math.max(H, 1)) * V); thumb.style.height = T + 'px'; paint(); };
let told = -1; const paint = () => { const m = Math.max(1, H - V), y = Math.min(1, Math.max(0, (lenis.animatedScroll || scrollY) / m)); thumb.style.transform = `translateY(${y * (V - T)}px)`; const v = Math.round(y * 100); if (v !== told) bar.setAttribute('aria-valuenow', (told = v)); };
lenis.on('scroll', () => { ScrollTrigger.update(); paint(); }); new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure);
let grab = null; bar.addEventListener('pointerdown', (e) => { e.preventDefault(); bar.setPointerCapture(e.pointerId); const r = thumb.getBoundingClientRect(); grab = e.clientY >= r.top && e.clientY <= r.bottom ? e.clientY - r.top : T / 2; bar.classList.add('drag'); move(e, false); });
const move = (e, now = true) => { const y = Math.min(1, Math.max(0, (e.clientY - grab) / (V - T))); lenis.scrollTo(y * (H - V), now ? { immediate: true } : { duration: 0.6 }); };
bar.addEventListener('pointermove', (e) => grab !== null && move(e)); ['pointerup', 'pointercancel'].forEach((k) => bar.addEventListener(k, () => { grab = null; bar.classList.remove('drag'); }));
bar.addEventListener('keydown', (e) => { const d = { ArrowDown: 90, ArrowUp: -90, PageDown: V * 0.9, PageUp: -V * 0.9, Home: -1e9, End: 1e9 }[e.key]; if (d) { e.preventDefault(); lenis.scrollTo(Math.min(H, Math.max(0, scrollY + d))); } });

/* 3D arrives as its own chunk; every stage shares one WebGL context */
let gl; const three = () => (gl ??= Promise.all([import('./three/core.js'), import('./three/scenes.js')]));
const mount = async (el, name, { front = null, args = [] } = {}) => { const [c, s] = await three(); const st = c.stage(el, async () => { await s.prepare(name); return s[name](...args); }, { front }); setTimeout(() => st && c.warm(), 2500); return st; };
if (new URLSearchParams(location.search).has('still')) three().then(([c]) => (window.__cdv = c.debug));

/* menu */
const head = $('#head'), menu = $('#menu'), burger = $('#burger'), veil = $('#veil'), more = $('#more'); let open = false;
const setMenu = (o) => { if (o === open) return; open = o; head.classList.toggle('open', o); menu.classList.toggle('on', o); veil.classList.toggle('on', o); more.classList.toggle('on', o); burger.setAttribute('aria-expanded', o); const r = $('.roll', burger); r.dataset.t = r.firstChild.textContent = o ? 'Close' : 'Menu'; $$('a', menu).concat($$('a', more)).forEach((a) => (a.tabIndex = o ? 0 : -1)); o ? lenis.stop() : lenis.start(); if (o && !reduced) gsap.fromTo($$('li a', menu), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.022, delay: 0.25, clearProps: 'transform,opacity' }); };
const previews = () => $$('.pv img[data-n]', menu).forEach((i) => load(i)); ['pointerenter', 'focus', 'touchstart'].forEach((k) => burger.addEventListener(k, previews, { once: true, passive: true }));
burger.onclick = () => setMenu(!open); veil.onclick = () => setMenu(false);
const pv = $$('.pv .ph', menu); $$('li a', menu).forEach((a) => { const f = () => { const t = pv.find((p) => p.dataset.slot === a.dataset.n), c = pv.find((p) => p.classList.contains('on')); if (t === c) return; pv.forEach((p) => p.classList.remove('was')); c?.classList.replace('on', 'was'); t.classList.add('on'); }; a.addEventListener('pointerenter', f); a.addEventListener('focus', f); });

/* bag and notices */
const to = $('#toast'); let tt, n = 0; const toast = (h) => { to.innerHTML = h; to.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => to.classList.remove('on'), 2600); };
const bag = (k) => { n += k; $('#bag [data-n]').textContent = n; }; $('#bag').onclick = () => toast(n ? `You have <b>${n}</b> ${n > 1 ? 'things' : 'thing'} in your bag.` : 'Your bag is empty. <b>For now.</b>');

/* photo viewer: the tile itself grows to full size and shrinks back */
const box = $('#box'); let from = null, big = null;
const show = (b) => { from = $('.ph', b); const num = +b.dataset.open, p = PHOTOS[num - 1], r = from.getBoundingClientRect(), [a, c] = p.ratio.split(':').map(Number), W = root.clientWidth - bar.offsetWidth, mw = W - 48, mh = innerHeight - 150, w = Math.min(mw, (mh * a) / c), h = (w * c) / a; big?.remove(); big = document.createElement('figure'); big.className = 'ph'; big.innerHTML = `<img class="ok" src="${file(num)}" alt="${p.alt}">`; big.style.background = `url("${$('img', from).currentSrc}") center/cover`; Object.assign(big.style, { width: w + 'px', height: h + 'px', left: (W - w) / 2 + 'px', top: 40 + (mh - h) / 2 + 'px' }); $('.bg', box).after(big); $('.cap p', box).textContent = p.alt; box.classList.add('on'); lenis.stop(); from.style.visibility = 'hidden'; const x = (W - w) / 2, y = 40 + (mh - h) / 2; big._r = () => { const q = from.getBoundingClientRect(); return { x: q.left - x, y: q.top - y, scaleX: q.width / w, scaleY: q.height / h }; }; gsap.fromTo(big, { x: r.left - x, y: r.top - y, scaleX: r.width / w, scaleY: r.height / h }, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: reduced ? 0 : 0.95, ease: 'power4.inOut' }); $('[data-close]', box).focus({ preventScroll: true }); };
const hide = () => { if (!from || !big) return; const f = from; gsap.to(big, { ...big._r(), duration: reduced ? 0 : 0.75, ease: 'power4.inOut', onComplete: () => { f.style.visibility = ''; box.classList.remove('on'); big?.remove(); big = null; lenis.start(); f.closest('button')?.focus({ preventScroll: true }); } }); from = null; };
box.addEventListener('click', hide); addEventListener('keydown', (e) => { if (e.key === 'Escape') { hide(); setMenu(false); } });

/* router: swaps <main> in place behind a torn-paper curtain */
const framed = (() => { try { return self !== top; } catch { return true; } })(), cut = $('#cut'); let kill = null, photos = null, slug = $('main').dataset.page, busy = false;
const parse = (href) => { const u = new URL(href, location.href), s = u.pathname.split('/').pop().replace('.html', '') || 'index'; return { u, s, b: u.searchParams.get('b') }; };
const mark = () => $$('#menu a,#more a,#head .logo').forEach((a) => parse(a.href).s === slug ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
const boot = (intro) => { photos?.stop(); photos = prime(root); kill = init($('#page'), { mount, toast, bag, intro }); mark(); measure(); ScrollTrigger.refresh(); };
const swap = (s, b) => { kill?.(); slug = s; const m = $('main'); m.dataset.page = s; m.innerHTML = b ? PAGES[s][1](b) : PAGES[s][1](); document.title = b && s === 'blend' ? b[0].toUpperCase() + b.slice(1) + ', Cordelva' : PAGES[s][0]; lenis.resize(); lenis.scrollTo(0, { immediate: true, force: true }); scrollTo(0, 0); };
async function go(s, b, push = true) {
  if (busy || !PAGES[s]) return; busy = true; setMenu(false); const url = s === 'index' ? './' : s + '.html' + (b ? '?b=' + b : '');
  if (push) try { framed ? history.pushState({ s, b }, '', '#' + s + (b ? '-' + b : '')) : history.pushState({ s, b }, '', url); } catch {}
  const [A, B] = $$('div', cut), t = $('b', cut); t.textContent = s === 'index' ? 'Cordelva' : (b ? b[0].toUpperCase() + b.slice(1) : PAGES[s][0].split(',')[0]); cut.classList.add('on'); lenis.stop();
  if (reduced) { swap(s, b); boot(0); cut.classList.remove('on'); lenis.start(); busy = false; return; }
  await gsap.timeline().to('#page', { scale: 0.95, transformOrigin: `50% ${scrollY + innerHeight / 2}px`, duration: 0.6, ease: 'power2.inOut' }, 0).fromTo(A, { yPercent: 110, y: 0 }, { yPercent: 0, duration: 0.6, ease: 'power4.inOut' }, 0).fromTo(B, { yPercent: 110, y: 0 }, { yPercent: 0, duration: 0.6, ease: 'power4.inOut' }, 0.09).fromTo(t, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.36);
  gsap.set('#page', { clearProps: 'transform,transformOrigin' }); swap(s, b); boot(0.32); await Promise.race([photos.first, new Promise((r) => setTimeout(r, 450))]);
  gsap.timeline({ onComplete: () => { cut.classList.remove('on'); busy = false; lenis.start(); } }).to(t, { opacity: 0, duration: 0.18 }, 0).to(B, { yPercent: -110, duration: 0.66, ease: 'power4.inOut' }, 0).to(A, { yPercent: -110, duration: 0.66, ease: 'power4.inOut' }, 0.08);
}
document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); show(o); return; }
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || a.target) return; const h = a.getAttribute('href');
  if (h[0] === '#') { e.preventDefault(); const t = h === '#top' ? 0 : $(h); lenis.scrollTo(t, { duration: h === '#top' ? 2 : 1.4 }); return; }
  const { u, s, b } = parse(a.href); if (u.origin !== location.origin && !PAGES[s]) return; e.preventDefault(); if (s === slug && !b) { setMenu(false); lenis.scrollTo(0); return; } go(s, b);
});
['pointerover', 'touchstart', 'focusin'].forEach((k) => document.addEventListener(k, (e) => { const a = e.target.closest?.('a[href]'); if (!a || a._hint || a.getAttribute('href')[0] === '#') return; a._hint = 1; const { s, b } = parse(a.href); if (PAGES[s] && s !== slug) hint(PAGES[s][1](b || undefined)); }, { passive: true }));
const fromHash = () => { const m = location.hash.slice(1), k = Object.keys(PAGES).sort((a, b) => b.length - a.length).find((p) => m === p || m.startsWith(p + '-')); return k ? { s: k, b: m.slice(k.length + 1) || null } : { s: 'index', b: null }; };
addEventListener('popstate', () => { const { s, b } = framed ? fromHash() : parse(location.href); if (PAGES[s]) go(s, b, false); });

/* welcome: hold the cover until fonts are in and the first 3D frame is drawn (4.5 s at most) */
(async () => {
  const cover = $('#boot'), pct = $('#pct'), t0 = performance.now(); lenis.stop(); const c = { v: 0 }, tw = gsap.to(c, { v: 92, duration: 3.4, ease: 'power2.out', onUpdate: () => (pct.textContent = Math.round(c.v)) });
  document.fonts.load('500 20px "Archivo Variable"').then(() => cover.classList.add('f')); pageTextures(); await document.fonts.ready;
  let first = { s: slug, b: new URLSearchParams(location.search).get('b') }; if (framed) first = fromHash(); if (first.s !== slug || first.b) swap(first.s, first.b);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), hero = $('main .stage'); const top3d = hero && hero.getBoundingClientRect().top < innerHeight; if (top3d) { three(); bake(['contact', 'film', 'board', ...(hero.dataset.stage === 'hero' ? ['plaster', 'stone', 'gobo', 'glaze', 'crema'] : [])]); after(new Promise((r) => { const o = new MutationObserver(() => hero.classList.contains('is-ready') && (o.disconnect(), r())); o.observe(hero, { attributes: true }); })); } photos = prime(root);
  kill = init($('#page'), { mount, toast, bag, intro: 0.55 }); gsap.globalTimeline.pause(); mark(); measure();
  if (hero && hero.getBoundingClientRect().top < innerHeight) await Promise.race([new Promise((r) => { const o = new MutationObserver(() => hero.classList.contains('is-ready') && (o.disconnect(), r())); o.observe(hero, { attributes: true }); }), wait(Math.max(0, 4500 - (performance.now() - t0)))]);
  await wait(Math.max(0, 750 - (performance.now() - t0))); gsap.globalTimeline.resume(); tw.kill(); pct.textContent = 100; ScrollTrigger.refresh();
  gsap.to(cover, { yPercent: -100, duration: reduced ? 0 : 0.95, ease: 'power4.inOut', onComplete: () => { cover.remove(); lenis.start(); } }); root.classList.add('live');
  if (!reduced) (window.requestIdleCallback || setTimeout)(() => three()); // warm the 3D code for the next pages
})();

/* photo cache for repeat visits: only on a real site, never inside a preview frame. ?nosw turns it off */
if (!framed && !import.meta.env.DEV && 'serviceWorker' in navigator && !new URLSearchParams(location.search).has('nosw')) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
