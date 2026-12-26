import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fbm, rng } from '../noise.js';
import * as T from './textures.js'; import { bake } from '../bake/index.js';

const V2 = (x, y) => new THREE.Vector2(x, y), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cache = {}; const once = (k, f) => (cache[k] ??= f());
export const shade = (o) => { o.traverse((m) => { if (m.isMesh && !m.userData.noShadow) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

/* Sachet: two film panels sharing a crimped seal at each end. */
export const SW = 0.62, SH = 0.95;
function sachetGeo(torn, lite) {
  // the crimped ends keep their fine rows; the smooth middle needs far fewer
  const nx = lite ? 30 : 56, end = [...Array(9).keys()].map((k) => k / 132), mid = lite ? 38 : 84, rows = [...end, ...Array.from({ length: mid - 1 }, (_, k) => 8 / 132 + ((k + 1) / mid) * (116 / 132)), ...end.map((v) => 1 - v).reverse()], ny = rows.length - 1, pos = [], uv = [], idx = [], f = fbm(torn ? 77 : 55, 6, 3), seal = 0.066;
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = rows[j], a = u * 2 - 1, d = Math.min(v, 1 - v);
      const open = sm(seal, 0.34, d), across = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), 2.6)), 0.62);
      let z = 0.075 * Math.pow(open, 0.72) * across;
      const pull = sm(seal, seal + 0.02, d) * (1 - sm(0.1, 0.36, d)); // gathers running out of the seal
      z += pull * across * (0.011 * Math.sin(u * 47 + f(u, 0.2) * 11 + side) + 0.012 * (f(u * 2.1, v * 0.7) - 0.5));
      z += across * open * 0.03 * (f(u + 0.13 * side, v) - 0.5);
      z = Math.max(z, 0.0012) * side;
      if (d < seal) z += 0.0042 * Math.sin((d / seal) * Math.PI * 14) + 0.004 * Math.sin(u * 9);
      let y = (v - 0.5) * SH; if (j === 0 || j === ny) y += (i % 2 ? 0.0065 : -0.0065) * (j ? 1 : -1);
      if (torn && v > 0.86) y = Math.min(y, SH * (0.365 + 0.012 * Math.sin(u * 23) + 0.02 * (f(u, 0.5) - 0.5)) + (v - 0.86) * 0.02);
      const x = a * SW * 0.5 * (1 - 0.05 * open - 0.006 * Math.sin(v * 40) * pull);
      pos.push(x, y, z); uv.push(side > 0 ? u : 1 - u, v);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = base + j * (nx + 1) + i, q = p + nx + 1; side > 0 ? idx.push(p, p + 1, q, p + 1, q + 1, q) : idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const sachetMat = (id) => once('sm' + id, () => { const a = T.packArt(id, 'sachet'); return new THREE.MeshPhysicalMaterial({ map: a.map, roughnessMap: a.orm, metalnessMap: a.orm, roughness: 1, metalness: 1, normalMap: T.film(), normalScale: V2(0.5, 0.5), clearcoat: 0.35, clearcoatRoughness: 0.42, envMapIntensity: 1.15 }); });
export function sachet(id, torn = false, lite = false) { const m = new THREE.Mesh(once('sg' + torn + lite, () => sachetGeo(torn, lite)), sachetMat(id)); const g = new THREE.Group(); g.add(m); g.userData.film = m; return shade(g); }

/* Rigid lift-off box: a tray full of sachets and a printed lid. */
export const BW = 1, BH = 1.3, BD = 0.47;
const boxMats = (id) => once('bm' + id, () => {
  const mk = (k) => { const a = T.packArt(id, k); return new THREE.MeshPhysicalMaterial({ map: a.map, roughnessMap: a.orm, metalnessMap: a.orm, roughness: 1, metalness: 1, normalMap: T.board(), normalScale: V2(0.28, 0.28), envMapIntensity: 0.95 }); };
  const f = mk('front'), s = mk('side'), t = mk('top'); return [s, s, t, t, f, f];
});
const inner = () => once('inner', () => new THREE.MeshStandardMaterial({ color: '#e8d9bd', roughness: 0.88, normalMap: T.board(), normalScale: V2(0.3, 0.3) }));
export function box(id, { filled = false } = {}) {
  const g = new THREE.Group(), lidH = filled ? BH * 0.62 : BH, lid = new THREE.Group();
  if (!filled) lid.add(new THREE.Mesh(once('bg', () => new RoundedBoxGeometry(BW, BH, BD, 2, 0.012)), boxMats(id)));
  else {
    const t = 0.016, P = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.006), m); q.position.set(x, y, z); return q; };
    // lid: four printed walls and a roof, each cropped from the full artwork
    const M = boxMats(id), crop = (m, a, b) => { const k = m.clone(); ['map', 'roughnessMap', 'metalnessMap'].forEach((n) => { k[n] = m[n].clone(); k[n].repeat.set(1, b - a); k[n].offset.set(0, a); k[n].needsUpdate = true; }); return k; };
    const F = crop(M[4], 1 - 0.62, 1), S = crop(M[0], 1 - 0.62, 1), y = 0, W = inner();
    lid.add(P(BW, lidH, t, 0, y, BD / 2, F), P(BW, lidH, t, 0, y, -BD / 2, F), P(t, lidH, BD, -BW / 2 + t / 2, y, 0, S), P(t, lidH, BD, BW / 2 - t / 2, y, 0, S), P(BW, t, BD + t, 0, lidH / 2 - t / 2, 0, M[2]));
    const tray = new THREE.Group(), th = BH * 0.62, w = BW - 0.045, d = BD - 0.045, Fb = crop(M[4], 0, 0.62), Sb = crop(M[0], 0, 0.62);
    tray.add(P(w, th, t, 0, 0, d / 2, Fb), P(w, th, t, 0, 0, -d / 2, Fb), P(t, th, d, -w / 2, 0, 0, Sb), P(t, th, d, w / 2, 0, 0, Sb), P(w, t, d, 0, -th / 2, 0, W), P(w - 0.04, th * 0.96, 0.008, 0, 0, d / 2 - 0.02, W), P(w - 0.04, th * 0.96, 0.008, 0, 0, -d / 2 + 0.02, W));
    tray.position.y = -BH / 2 + th / 2; lid.position.y = BH / 2 - lidH / 2; g.add(tray);
    const inside = new THREE.Group(); const ids = ['alba', 'cumbre', 'niebla', 'vela'];
    for (let c = 0; c < 2; c++) for (let r = 0; r < 4; r++) { const s = sachet(ids[(r + c * 2) % 4], false, true); s.scale.setScalar(0.72); s.position.set((c - 0.5) * 0.455, -0.17 + (r % 2) * 0.012, (r - 1.5) * 0.094); s.rotation.y = (r % 2 ? 0.03 : -0.03); s.userData.home = s.position.clone(); inside.add(s); }
    g.add(inside); g.userData.inside = inside;
  }
  g.add(lid); g.userData.lid = lid; g.userData.lidHome = lid.position.y; return shade(g);
}

/* Hand-thrown cup and saucer in speckled glaze. */
export const CUP_R = 0.36, CUP_H = 0.44;
const ceramic = () => once('cer', () => new THREE.MeshPhysicalMaterial({ map: T.glaze(), roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.16, envMapIntensity: 0.95 }));
export function cup({ level = 0.82, saucer = true, handle = true } = {}) {
  const g = new THREE.Group(), R = CUP_R, H = CUP_H;
  const out = []; for (let i = 0; i <= 22; i++) { const t = i / 22; out.push(V2(R * (0.56 + 0.44 * Math.pow(Math.sin(t * Math.PI * 0.5), 0.72)) + 0.0011 * Math.sin(t * 40), 0.03 + t * (H - 0.03))); }
  const lip = [], rim = 0.013; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; lip.push(V2(R - rim + Math.cos(a) * rim, H + Math.sin(a) * rim)); }
  const inn = []; for (let i = 22; i >= 0; i--) { const t = i / 22; inn.push(V2(Math.max(0.0001, (R - rim * 2) * Math.pow(Math.sin(t * Math.PI * 0.5), 0.5) * (0.45 + 0.55 * Math.pow(t, 0.25))), 0.055 + t * (H - 0.055))); }
  const body = new THREE.Mesh(new THREE.LatheGeometry([V2(0.0001, 0.018), V2(R * 0.44, 0.018), V2(R * 0.46, 0), V2(R * 0.53, 0), V2(R * 0.545, 0.018), ...out, ...lip, ...inn], 72), ceramic()); g.add(body);
  if (handle) {
    const p = new THREE.CatmullRomCurve3([[R * 0.86, H * 0.86], [R * 1.22, H * 0.92], [R * 1.44, H * 0.7], [R * 1.33, H * 0.4], [R * 0.84, H * 0.28]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const h = new THREE.Mesh(new THREE.TubeGeometry(p, 36, 0.03, 14), ceramic()); h.scale.z = 1.35; g.add(h);
  }
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshPhysicalMaterial({ map: T.crema(), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1 }));
  coffee.rotation.x = -Math.PI / 2; g.add(coffee); g.userData.coffee = coffee;
  g.userData.setLevel = (l) => { coffee.visible = l > 0.02; const t = Math.max(0.05, l), r = (R - rim * 2) * Math.pow(Math.sin(t * Math.PI * 0.5), 0.5) * (0.45 + 0.55 * Math.pow(t, 0.25)); coffee.position.y = 0.055 + t * (H - 0.055); coffee.scale.setScalar(r + 0.002); };
  g.userData.setLevel(level);
  if (saucer) {
    const s = new THREE.Mesh(new THREE.LatheGeometry([[0.0001, 0.012], [0.2, 0.012], [0.21, 0], [0.25, 0], [0.26, 0.012], [0.42, 0.035], [0.6, 0.072], [0.612, 0.08], [0.6, 0.087], [0.42, 0.052], [0.25, 0.034], [0.232, 0.028], [0.0001, 0.026]].map(([x, y]) => V2(x, y)), 72), ceramic());
    g.add(s); [...g.children].forEach((c) => c !== s && (c.position.y += 0.027)); const L = g.userData.setLevel; g.userData.setLevel = (l) => { L(l); coffee.position.y += 0.027; }; g.userData.setLevel(level);
  }
  return shade(g);
}

export const steel = () => once('steel', () => new THREE.MeshStandardMaterial({ color: '#cbb79a', metalness: 1, roughness: 0.24, envMapIntensity: 1.3 }));
export function spoon() {
  const g = new THREE.Group(), b = new THREE.SphereGeometry(0.1, 30, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5); b.scale(0.72, 0.36, 1.1);
  const m = steel().clone(); m.side = THREE.DoubleSide; const bowl = new THREE.Mesh(b, m);
  const c = new THREE.CatmullRomCurve3([[0, 0, 0.105], [0, 0.02, 0.16], [0, 0.045, 0.3], [0, 0.03, 0.6], [0, 0.045, 0.82]].map((p) => new THREE.Vector3(...p))), h = new THREE.Mesh(new THREE.TubeGeometry(c, 28, 0.016, 8), m);
  h.scale.x = 1.5; g.add(bowl, h); return shade(g);
}

/* Freeze-dried granules: chipped, porous little crystals. */
const chip = (seed) => { let g = new THREE.IcosahedronGeometry(1, 1); const r = rng(seed), p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); if (!seen.has(k)) seen.set(k, 0.62 + r() * 0.62); const s = seen.get(k); p.setXYZ(i, p.getX(i) * s * 1.25, p.getY(i) * s * 0.8, p.getZ(i) * s); } g.computeVertexNormals(); return g; };
export function granules(n, place, seed = 3) {
  const r = rng(seed), m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.7, clearcoat: 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.6, flatShading: true });
  const mesh = new THREE.InstancedMesh(once('chip', () => chip(5)), m, n), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { place(o, i, r); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); c.setHSL(0.055 + r() * 0.025, 0.66 + r() * 0.14, 0.016 + r() * 0.028); mesh.setColorAt(i, c); }
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}
export const scatter = (cx, cz, sx, sz, y = 0, size = 0.02) => (o, i, r) => { const a = r() * 6.283, d = Math.pow(r(), 0.8); o.position.set(cx + Math.cos(a) * d * sx, y + size * 0.55, cz + Math.sin(a) * d * sz); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.setScalar(size * (0.45 + r() * r() * 1.1)); };

export function tin(id) {
  const g = new THREE.Group(), a = T.packArt(id, 'front'), rep = (t) => { const k = t.clone(); k.wrapS = THREE.RepeatWrapping; k.repeat.set(2, 1); k.needsUpdate = true; return k; };
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 72, 1, true), new THREE.MeshPhysicalMaterial({ map: rep(a.map), roughnessMap: rep(a.orm), metalnessMap: rep(a.orm), roughness: 1, metalness: 1, normalMap: T.board(), normalScale: V2(0.2, 0.2) })); wrap.position.y = 0.54; wrap.rotation.y = Math.PI * 0.75;
  const lid = new THREE.Mesh(new THREE.LatheGeometry([[0.0001, 1.17], [0.38, 1.17], [0.405, 1.165], [0.43, 1.15], [0.436, 1.13], [0.436, 1.05], [0.43, 1.04], [0.42, 1.04]].map((p) => V2(...p)), 72), steel()), foot = new THREE.Mesh(new THREE.LatheGeometry([[0.0001, 0], [0.42, 0], [0.43, 0.008], [0.43, 0.035], [0.42, 0.042]].map((p) => V2(...p)), 72), steel());
  g.add(wrap, lid, foot); return shade(g);
}
export function contact(w, d, o = 0.55) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: T.contact(), alphaMap: null, transparent: true, opacity: o, depthWrite: false, color: '#0a0503' })); m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.userData.noShadow = true; m.renderOrder = 1; return m; }

export function steam(w = 0.7, h = 1.1) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 1 }, bend: { value: 0 } },
    vertexShader: 'varying vec2 v;uniform float bend;void main(){v=uv;vec3 p=position;p.x+=bend*uv.y*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `varying vec2 v;uniform float t,a;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float f(vec2 p){return n(p)*.55+n(p*2.1)*.28+n(p*4.3)*.17;}void main(){vec2 p=v;float w=(f(vec2(p.y*1.8-t*.22,3.))-.5)*.62*p.y;p.x+=w;float s=f(vec2(p.x*5.+f(p*3.-vec2(0,t*.3))*1.6,p.y*1.7-t*.42));float m=smoothstep(.5,.06,abs(p.x-.5)*(1.25-p.y*.35))*smoothstep(0.,.16,p.y)*smoothstep(1.,.25,p.y);float k=smoothstep(.42,.86,s)*m*.62*a;gl_FragColor=vec4(vec3(1.,.95,.87)*k,k);}`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 12), m); q.position.y = h / 2; q.userData.noShadow = true; q.renderOrder = 5; q.userData.steam = m; return q;
}

// Bake one texture set per task, so building a scene never holds up a scroll for long.
const PRIME = { film: T.film, board: T.board, glaze: T.glaze, crema: T.crema, plaster: T.plaster, stone: T.stone, gobo: T.gobo, geo: () => sachet('cumbre'), torn: () => sachet('cumbre', true) };
export async function prime(list) { await bake(['contact', ...list]); for (const k of list) { const [a, id] = k.split(':'); if (id) (a === 'sachet' ? sachetMat : boxMats)(id); else PRIME[a](); await new Promise((r) => setTimeout(r, 0)); } }
