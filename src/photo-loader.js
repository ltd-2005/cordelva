// Photos arrive before the scroll does. Pages are written with empty <img data-n>; this picks the right width for the space each
// photo really covers, loads what is on screen first, then what is near, then the rest of the page, nearest first.
import { PHOTOS, WIDTHS, file } from './photos.js';
const net = navigator.connection || {}, saver = !!net.saveData;
const slow = saver || /2g|3g/.test(net.effectiveType || '') || (net.downlink > 0 && net.downlink < 3) || new URLSearchParams(location.search).has('slow');
const ratio = (n) => { const [a, b] = PHOTOS[n - 1].ratio.split(':').map(Number); return a / b; };
const box = (img) => img.closest('.ph') || img, shown = (img) => box(img).getClientRects().length > 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// A photo covers its frame, so a tall frame needs a wider file than its own width. 0 means the full file.
const pick = (img) => {
  const f = box(img), need = Math.max(f.offsetWidth, f.offsetHeight * ratio(+img.dataset.n)) * Math.min(slow ? 1 : 2, devicePixelRatio || 1) * 0.9;
  return need <= WIDTHS[1] ? WIDTHS[1] : need <= WIDTHS[0] ? WIDTHS[0] : 0;
};
const rank = (w) => w || 9999, jobs = new WeakMap();
export function load(img, high = false) {
  const w = pick(img), was = img._w;
  if (was !== undefined && rank(was) >= rank(w)) { if (high) img.fetchPriority = 'high'; return jobs.get(img); }
  img._w = w; const src = file(+img.dataset.n, w); let job;
  if (was === undefined) {
    const done = () => img.classList.add('ok');
    img.fetchPriority = high ? 'high' : 'low'; img.src = src; job = img.decode().then(done, done);
  } else { // a sharper copy: swap only once it is decoded
    const big = new Image(); big.src = src; job = big.decode().then(() => { img.src = src; }, () => {});
  }
  jobs.set(img, job); return job;
}

// The 3D code goes ahead of photos nobody sees yet.
let heavy = Promise.resolve();
export const after = (p) => { heavy = Promise.race([p, wait(8000)]); };

/* Load a page's photos. Returns what the page transition can wait for, and a stop. */
export function prime(root) {
  let live = true; const all = [...root.querySelectorAll('img[data-n]')].filter((i) => !i.closest('#menu'));
  const seen = (img) => { const r = box(img).getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const now = all.filter(seen), rest = all.filter((i) => !now.includes(i)), first = Promise.race([Promise.all(now.map((i) => load(i, true))), wait(2500)]);
  const near = new IntersectionObserver((list) => list.forEach((e) => {
    if (!e.isIntersecting) return; near.unobserve(e.target);
    const img = e.target.querySelector('img'), r = e.boundingClientRect;
    if (r.top < innerHeight && r.bottom > 0) load(img, true); else first.then(() => { if (live) load(img); });
  }), { rootMargin: '200% 60%' });
  rest.forEach((i) => near.observe(box(i)));
  Promise.all([first, heavy]).then(() => {
    if (!live || saver) return;
    const mid = innerHeight / 2, far = (i) => Math.abs(box(i).getBoundingClientRect().top - mid);
    const queue = rest.filter((i) => i._w === undefined && shown(i)).map((i) => [i, far(i)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    const next = () => { const i = live && queue.shift(); if (i) load(i).then(next); };
    for (let k = 0; k < (slow ? 1 : 4); k++) next();
  });
  let W = innerWidth; const fit = () => { if (!live || innerWidth === W) return; W = innerWidth; all.forEach((i) => { if (i._w !== undefined && shown(i)) load(i); }); };
  window.addEventListener('resize', fit);
  return { first, stop() { live = false; near.disconnect(); window.removeEventListener('resize', fit); } };
}

/* Fetch a page's opening photo while the pointer is still on its link. */
const hinted = new Set();
export function hint(html) {
  const m = !slow && html.match(/class="ph full[^>]*><img data-n="(\d+)"/); if (!m || hinted.has(m[1])) return;
  hinted.add(m[1]); new Image().src = file(+m[1]);
}
