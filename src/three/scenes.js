import * as THREE from 'three';
import * as M from './models.js';
import * as T from './textures.js';
import { pointer } from './core.js';
import { ORDER } from '../blends.js';

const lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const cam = (fov, p, l) => { const c = new THREE.PerspectiveCamera(fov, 1, 0.1, 60); c.position.set(...p); c.userData.look = new THREE.Vector3(...l); c.lookAt(c.userData.look); return c; };
function sun(scene, pos, at, { i = 5, angle = 0.5, map = null, color = '#ffdcae', near = 2, far = 16, soft = 5, pen = 0.5 } = {}) {
  const l = new THREE.SpotLight(color, i, 0, angle, pen, 0); l.position.set(...pos); l.target.position.set(...at); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.near = near; l.shadow.camera.far = far; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.012; l.shadow.radius = soft; if (map) l.map = map; scene.add(l, l.target); return l;
}
const ground = (o, k = 0.35) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: k, color: '#4a2a10' })); m.rotation.x = -Math.PI / 2; m.position.y = o; m.receiveShadow = true; return m; };
const ink = (hex) => new THREE.Color(hex);

/* HERO: a box, a sachet and a full cup on a stone ledge in low sun. Two passes, so the headline can sit between wall and object. */
export function hero() {
  const scene = new THREE.Scene(), camera = cam(24, [0, 1.12, 7.4], [0, 0.92, 0]);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshStandardMaterial({ color: '#b89a80', map: T.plaster().map, normalMap: T.plaster().normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.94 })); wall.position.set(0, 3, -1.15); wall.receiveShadow = true;
  const st = T.stone(), ledge = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 9.2), new THREE.MeshStandardMaterial({ color: '#9c8068', map: st.map, normalMap: st.normal, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: st.rough, roughness: 1 })); ledge.position.set(0, -0.35, 3.4); ledge.receiveShadow = true;
  const set = new THREE.Group(), box = M.box('cumbre'), pack = M.sachet('alba'), cup = M.cup(), sp = M.spoon();
  box.position.set(0.12, M.BH / 2, -0.12); box.rotation.y = -0.42;
  pack.position.set(-0.55, M.SH / 2 - 0.018, 0.36); pack.rotation.set(-0.2, 0.3, 0.05);
  const flat = M.sachet('vela'); flat.position.set(0.62, 0.07, 1.14); flat.rotation.set(-Math.PI / 2 + 0.03, 0, 0.92); flat.scale.setScalar(0.86);
  cup.position.set(0.93, 0, 0.42); cup.rotation.y = -0.55; sp.position.set(1.42, 0.115, 0.62); sp.rotation.set(0.12, 0.5, 0); sp.scale.setScalar(0.72);
  const gr = M.granules(260, M.scatter(-0.12, 1.02, 0.62, 0.26, 0, 0.022), 9), steam = M.steam(0.62, 1.05); steam.position.set(0.98, 0.97, 0.42);
  set.add(box, pack, flat, cup, gr); 
  const shadows = [[1.25, 0.8, 0.12, -0.12, -0.42, 0.7], [0.8, 0.3, -0.55, 0.36, 0.3, 0.7], [0.95, 0.95, 0.98, 0.42, 0, 0.55], [0.8, 1.05, 0.62, 1.14, 0.92, 0.5]].map(([w, d, x, z, r, o]) => { const c = M.contact(w, d, o); c.position.x = x; c.position.z = z; c.rotation.z = r; return c; });
  scene.add(wall, ledge, set, steam, ...shadows);
  const key = sun(scene, [-4.6, 4.4, 6.2], [0.3, 0.85, -0.4], { i: 17, angle: 0.3, map: T.gobo(), near: 4, far: 14, soft: 4 });
  scene.add(new THREE.HemisphereLight('#cfd6e6', '#6b4428', 0.35)); const rim = new THREE.DirectionalLight('#ffbf80', 1.1); rim.position.set(5, 3, -1); scene.add(rim);
  const solid = []; set.traverse((o) => o.isMesh && [].concat(o.material).forEach((m) => solid.includes(m) || solid.push(m)));
  const pass = (front) => () => { wall.visible = ledge.visible = !front; shadows.forEach((s) => (s.visible = !front)); steam.visible = front; solid.forEach((m) => { m.colorWrite = m.depthWrite = front; }); };
  return { scene, camera, envI: 0.42, idle: true, passes: [pass(false), pass(true)],
    fit(a) { const p = a < 0.9; camera.userData.z = p ? 13.4 : a < 1.3 ? 8.4 : 6.7; set.position.x = p ? -0.24 : a < 1.3 ? 0.35 : 0.5; shadows.forEach((s, i) => (s.position.x = [0.12, -0.55, 0.98, 0.62][i] + set.position.x)); steam.position.x = 0.98 + set.position.x; this.phone = p; },
    update(t, dt, s) {
      const p = s.p, x = pointer.x, y = pointer.y;
      camera.position.set(x * 0.16 - p * 0.5, 1.14 - y * 0.05 + p * 0.55, camera.userData.z - p * 1.5); camera.lookAt(x * 0.03 + p * 0.25, (this.phone ? 1.05 : 1.06) - p * 0.12, 0);
      key.target.position.x = 0.3 + x * 0.35 + p * 0.5; key.target.position.y = 0.85 - y * 0.18; key.position.x = -4.6 + x * 0.6;
      box.rotation.y = -0.42 + x * 0.1 - p * 0.45; pack.rotation.y = 0.3 + x * 0.16 + p * 0.2; steam.userData.steam.uniforms.t.value = t; steam.userData.steam.uniforms.bend.value = x * 0.16;
    } };
}

/* FORTY SECONDS: tear, pour, add water, drink. Driven by scroll. */
export function brew() {
  const scene = new THREE.Scene(), camera = cam(26, [0, 1.5, 6], [0, 0.6, 0]);
  const cup = M.cup({ level: 0 }), pack = M.sachet('cumbre'), torn = M.sachet('cumbre', true), g = new THREE.Group();
  g.add(pack, torn); torn.visible = false; scene.add(cup, g); cup.rotation.y = -0.5;
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(M.SW, 0.1, 20, 2), M.sachetMat('cumbre').clone()); strip.material.side = THREE.DoubleSide; { const u = strip.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 0.9 + u.getY(i) * 0.1); } strip.castShadow = true; scene.add(strip);
  const fl = ground(0, 0.5); scene.add(fl); const c = M.contact(1.3, 1.3, 0.6); scene.add(c);
  const N = 260, seeds = Array.from({ length: N }, (_, i) => { const r = (k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; return { d: r(1), a: r(2) * 6.283, r: Math.sqrt(r(3)), s: 0.5 + r(4) * 0.9, x: r(5) - 0.5, z: r(6) - 0.5, w: r(7) * 6 }; });
  const gr = M.granules(N, (o) => o.scale.setScalar(0), 4), o = new THREE.Object3D(); scene.add(gr);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.013, 1, 24, 12, true), new THREE.MeshPhysicalMaterial({ color: '#fff6e6', roughness: 0.03, transmission: 0, transparent: true, opacity: 0.38, clearcoat: 1, envMapIntensity: 2.4 })); scene.add(water);
  const steam = M.steam(0.8, 1.35); steam.position.y = 0.5; scene.add(steam);
  const key = sun(scene, [-4, 5, 4], [0, 0.4, 0], { i: 9, angle: 0.34, soft: 5, color: '#ffd2a0' }); const rim = new THREE.DirectionalLight('#ff9d52', 3.2); rim.position.set(4, 2.4, -3.5); scene.add(rim); const cool = new THREE.DirectionalLight('#8fb0ff', 0.7); cool.position.set(-4, 1, -3); scene.add(cool);
  return { scene, camera, envI: 0.5, idle: true, get busy() { return false; },
    fit(a) { this.k = a < 0.9 ? 1.85 : 1; this.lift = a < 0.9 ? 0.12 : 0; },
    update(t, dt, s) {
      const p = s.p, x = pointer.x, y = pointer.y, tear = sm(0.1, 0.24, p), tip = sm(0.24, 0.4, p), pour = cl((p - 0.34) / 0.24), out = sm(0.56, 0.68, p), w = sm(0.62, 0.68, p) * (1 - sm(0.84, 0.88, p)), fill = sm(0.66, 0.87, p), end = sm(0.86, 1, p);
      pack.visible = tear < 0.02; torn.visible = !pack.visible; torn.visible = torn.visible && out < 0.99; strip.visible = tear > 0.02 && tear < 0.98;
      const gx = lerp(lerp(0, -0.29, tip), -2.6, out), gy = lerp(lerp(1.14, 1.38, tip), 2.5, out) + sm(0, 0.1, p) * 0.04; g.position.set(gx, gy, lerp(0.55, 0, tip)); g.rotation.set(-0.06 + y * 0.05, x * 0.22 + (1 - tear) * 0.32 * Math.cos(p * 9), lerp(0.04, -2.35, tip)); g.scale.setScalar(1.02);
      strip.position.set(gx + tear * 0.85, gy + 0.44 + Math.sin(tear * 2.6) * 0.42, 0.62 + tear * 0.4); strip.rotation.set(tear * 2.4, tear * 1.2, 0.04 - tear * 1.7);
      const mouth = new THREE.Vector3(gx + 0.31, gy - 0.31, 0);
      for (let i = 0; i < N; i++) { const q = seeds[i], k = cl((pour - q.d * 0.72) / 0.28), rest = 0.1 + (1 - q.r) * 0.055 + q.s * 0.008, dis = 1 - sm(0.05 + q.d * 0.2, 0.32 + q.d * 0.2, fill);
        const e = k * k; o.position.set(lerp(mouth.x + q.x * 0.1, Math.cos(q.a) * q.r * 0.155, Math.pow(k, 0.7)), lerp(mouth.y + q.x * 0.04, rest, e), lerp(q.z * 0.1, Math.sin(q.a) * q.r * 0.155, Math.pow(k, 0.7))); o.position.y += fill * 0.15 * dis; o.rotation.set(q.w + k * 9, q.w * 2 + k * 6, q.w); o.scale.setScalar(k <= 0 ? 0 : 0.021 * q.s * dis); o.updateMatrix(); gr.setMatrixAt(i, o.matrix); }
      gr.instanceMatrix.needsUpdate = true;
      const yb = 0.09 + fill * 0.33, yt = 3.2; water.visible = w > 0.01; water.scale.set(w, yt - yb, w); water.position.set(0.02 + 0.003 * Math.sin(t * 30), (yt + yb) / 2, 0);
      cup.userData.setLevel(fill * 0.84); steam.userData.steam.uniforms.t.value = t; steam.userData.steam.uniforms.a.value = sm(0.3, 1, fill); steam.userData.steam.uniforms.bend.value = x * 0.25; steam.visible = fill > 0.2;
      cup.rotation.y = -0.5 + x * 0.12 + end * 0.5; const z = lerp(lerp(6.4, 5.3, tear), lerp(5.6, 3.7, end), sm(0.3, 0.8, p)) * this.k, hy = lerp(lerp(1.3, 1.65, tip), 1.75, end);
      camera.position.set(x * 0.3, hy - y * 0.12, z); camera.lookAt(0, lerp(lerp(0.98, 0.88, tip), 0.36, end) + this.lift, 0); key.position.x = -4 + x;
    } };
}

/* FOUR BLENDS: one sachet per panel; the active one lifts and turns. */
export function row(ids = ORDER) {
  const scene = new THREE.Scene(), camera = cam(20, [0, 0, 8], [0, 0, 0]); camera.isOrthographicCamera; const items = ids.map((id) => { const s = M.sachet(id); scene.add(s); s.userData.k = 0; return s; });
  sun(scene, [-3, 4, 7], [0, 0, 0], { i: 4.4, angle: 0.5, soft: 5 }).castShadow = false; // nothing here for a shadow to fall on
  const rim = new THREE.DirectionalLight('#ffd9ae', 2.2); rim.position.set(4, 2, -2); scene.add(rim);
  return { scene, camera, envI: 0.75, items, centers: null, active: -1, view: null, fit(a, w, h) { if (this.view) camera.setViewOffset(...this.view, w, h); }, // the canvas covers only the part of the panels the sachets move in
    get busy() { return this.moving; },
    update(t, dt, s) {
      const vh = 2 * Math.tan((camera.fov * Math.PI) / 360) * 8, vw = vh * camera.aspect; this.moving = false; const f = 1 - Math.pow(0.88, dt * 60);
      items.forEach((o, i) => { const c = (this.centers || ids.map((_, j) => ({ x: (j + 0.5) / ids.length, y: 0.5, s: 1 })))[i], on = this.active === i ? 1 : 0; o.userData.k += (on - o.userData.k) * f; if (Math.abs(on - o.userData.k) > 0.003) this.moving = true; const k = o.userData.k, tx = (c.x - 0.5) * vw, ty = (0.5 - c.y) * vh;
        o.position.set(tx, ty + k * 0.05, k * 0.4); const sc = (c.s * vh * 0.5) / M.SH; o.scale.setScalar(sc * (1 + k * 0.1)); o.rotation.set(0.05 + pointer.y * 0.1, -0.34 + k * 0.28 + pointer.x * (0.16 + k * 0.4), -0.07 + k * 0.1); });
    } };
}

/* OFFER BOX: the lid lifts and the sachets rise. progress 0..1 */
export function gift(id = 'cumbre', { spin = true } = {}) {
  const scene = new THREE.Scene(), camera = cam(24, [0, 1.3, 6.2], [0, 0.2, 0]), b = M.box(id, { filled: true }); scene.add(b, ground(-M.BH / 2, 0.42)); const c = M.contact(1.5, 1, 0.6); c.position.y = -M.BH / 2 + 0.004; scene.add(c);
  const key = sun(scene, [-3.5, 5, 5], [0, 0.1, 0], { i: 4.8, angle: 0.36, soft: 5 }); const rim = new THREE.DirectionalLight('#ffc78d', 1.8); rim.position.set(4, 3, -3); scene.add(rim);
  return { scene, camera, envI: 0.62, box: b, fit(a) { this.k = a < 0.6 ? 1.7 : a < 0.8 ? 1.25 : 1; }, update(t, dt, s) { const p = s.p, l = sm(0.05, 0.7, p); b.rotation.y = -0.5 + pointer.x * 0.3 + (spin ? p * 0.75 : 0); b.userData.lid.position.y = b.userData.lidHome + l * 0.86; b.userData.lid.rotation.z = -sm(0.35, 1, p) * 0.26; b.userData.lid.position.x = sm(0.35, 1, p) * 0.22;
      b.userData.inside.children.forEach((o, i) => { const h = o.userData.home, k = sm(0.25 + (i % 4) * 0.06, 0.8 + (i % 4) * 0.05, p); o.position.y = h.y + k * (0.1 + ((i * 5) % 4) * 0.045); o.rotation.z = (i < 4 ? 1 : -1) * k * 0.05; });
      camera.position.set(pointer.x * 0.25, 1.45 - pointer.y * 0.2, 6.6 * this.k); camera.lookAt(0, 0.12 + l * (this.k > 1.5 ? 0.62 : 0.2), 0); key.target.position.x = pointer.x * 0.3; } };
}

/* PRODUCT VIEWER: drag to turn. mode = sachet | box | cup | tin */
export function viewer(id = 'cumbre') {
  const scene = new THREE.Scene(), camera = cam(24, [0, 0.35, 5.4], [0, 0, 0]), rig = new THREE.Group(); scene.add(rig); const fl = ground(-0.72, 0.4); scene.add(fl);
  const key = sun(scene, [-3.5, 4.5, 5], [0, 0, 0], { i: 4.8, angle: 0.36, soft: 5, map: null }); const rim = new THREE.DirectionalLight('#ffc78d', 2); rim.position.set(4, 2, -3); scene.add(rim);
  const api = { scene, camera, envI: 0.65, idle: false, mode: '', id, ry: -0.35, rx: 0, vy: 0, drag: false, tr: 1, get busy() { return this.drag || Math.abs(this.vy) > 0.0004 || this.tr < 1; },
    swap(mode, nid = this.id) { this.id = nid; this.mode = mode; this.prev = rig.children[0]; const o = mode === 'box' ? M.box(nid) : mode === 'cup' ? M.cup() : mode === 'tin' ? M.tin(nid) : M.sachet(nid), w = new THREE.Group(); w.add(o); if (mode === 'cup') { o.position.y = -0.4; o.scale.setScalar(1.7); } if (mode === 'tin') { o.position.y = -0.72; o.scale.setScalar(1.18); } if (mode === 'sachet') o.scale.setScalar(1.36); if (mode === 'box') o.scale.setScalar(1.05); this.next = w; w.visible = false; rig.add(w); this.tr = 0; },
    update(t, dt) { if (this.tr < 1) { this.tr = Math.min(1, this.tr + dt / 0.75); const e = this.tr, half = sm(0, 0.5, e); if (this.prev) { this.prev.rotation.y = -half * 1.6; this.prev.scale.setScalar(1 - half * 0.25); } if (e >= 0.45 && this.next) { if (this.prev) { rig.remove(this.prev); this.prev = null; } this.next.visible = true; const u = 1 - Math.pow(1 - (e - 0.45) / 0.55, 3); this.next.rotation.y = (1 - u) * 1.7; this.next.scale.setScalar(0.8 + 0.2 * u); } }
      if (!this.drag) { this.ry += this.vy; this.vy *= Math.pow(0.94, dt * 60); } rig.rotation.set(this.rx + pointer.y * 0.07, this.ry + pointer.x * 0.16, 0); camera.position.y = this.mode === 'cup' ? 1.9 : 0.45; camera.lookAt(0, 0, 0); key.position.x = -3.5 + pointer.x * 1.4; } };
  api.swap('sachet', id); return api;
}

/* STANDING ORDER: one box per 24 cups, arranged on a shelf. */
export function shelf() {
  const scene = new THREE.Scene(), camera = cam(22, [0, 1, 9], [0, 0, 0]), ids = ['cumbre', 'alba', 'niebla', 'vela', 'cumbre', 'alba'], items = ids.map((id, i) => { const b = M.box(id); b.userData.k = i < 2 ? 1 : 0; scene.add(b); return b; }); scene.add(ground(-0.65, 0.42));
  sun(scene, [-4, 5, 6], [0, 0, 0], { i: 4.6, angle: 0.46, soft: 5 }); const rim = new THREE.DirectionalLight('#ffc78d', 1.6); rim.position.set(4, 3, -3); scene.add(rim);
  return { scene, camera, envI: 0.62, count: 2, get busy() { return this.moving; }, fit(a) { this.z = a < 1 ? 13 : 9.4; }, update(t, dt) { this.moving = false; const f = 1 - Math.pow(0.88, dt * 60); this.c = lerp(this.c ?? this.count, this.count, f); if (Math.abs(this.c - this.count) > 0.004) this.moving = true;
      items.forEach((b, i) => { const on = i < this.count ? 1 : 0; b.userData.k += (on - b.userData.k) * f; if (Math.abs(on - b.userData.k) > 0.003) this.moving = true; const k = b.userData.k, sp = Math.min(1.16, 5.4 / Math.max(1, this.c)); b.visible = k > 0.01; b.position.set((i - (this.c - 1) / 2) * sp, (1 - k) * 2.4, -Math.abs(i - (this.c - 1) / 2) * 0.18); b.rotation.y = -0.45 + pointer.x * 0.28 + (1 - k) * 1.6 + (i % 2) * 0.12; b.scale.setScalar(0.94); });
      camera.position.set(pointer.x * 0.3, 1.1 - pointer.y * 0.2, this.z * lerp(0.7, 1, cl((this.c - 1) / 3))); camera.lookAt(0, 0.05, 0); } };
}

/* TINS for hotels: tin, cup, sachets on a counter. */
export function counter() {
  const scene = new THREE.Scene(), camera = cam(24, [0, 1.5, 7], [0, 0.5, 0]), a = M.tin('niebla'), b = M.tin('cumbre'), c = M.cup(), s = M.sachet('vela'), sp = M.spoon(); a.position.set(-0.75, 0, -0.2); b.position.set(0.25, 0, -0.45); b.scale.setScalar(0.82); c.position.set(0.95, 0, 0.45); c.rotation.y = -0.6; s.position.set(-0.1, 0.07, 0.75); s.rotation.set(-Math.PI / 2 + 0.03, 0, -0.5); sp.position.set(1.5, 0.09, 0.75); sp.rotation.set(0.1, 0.5, 0); sp.scale.setScalar(0.7);
  const st = M.steam(0.6, 1); st.position.set(0.95, 0.42, 0.45); scene.add(a, b, c, s, st, ground(0, 0.45)); const sh = [[1.1, 1.1, -0.75, -0.2], [0.95, 0.95, 0.25, -0.45], [0.95, 0.95, 0.95, 0.45], [1, 1.1, -0.1, 0.75]].map(([w, d, x, z]) => { const m = M.contact(w, d, 0.5); m.position.x = x; m.position.z = z; scene.add(m); return m; });
  sun(scene, [-4, 5, 5], [0, 0.4, 0], { i: 5.6, angle: 0.4, soft: 5 }); const rim = new THREE.DirectionalLight('#ffc78d', 1.8); rim.position.set(4, 3, -3); scene.add(rim);
  return { scene, camera, envI: 0.55, idle: true, fit(q) { this.k = q < 0.9 ? 1.3 : 1; }, update(t) { a.rotation.y = pointer.x * 0.35; b.rotation.y = 0.4 + pointer.x * 0.25; c.rotation.y = -0.6 + pointer.x * 0.15; st.userData.steam.uniforms.t.value = t; st.userData.steam.uniforms.bend.value = pointer.x * 0.2; camera.position.set(pointer.x * 0.35, 1.6 - pointer.y * 0.2, 7 * this.k); camera.lookAt(this.k > 1 ? 0.1 : -0.42, this.k > 1 ? 0.75 : 0.88, 0); } };
}

const S4 = ['film', 'geo', ...ORDER.map((i) => 'sachet:' + i)], C = ['glaze', 'crema'];
export const NEEDS = { hero: ['plaster', 'stone', 'gobo', 'film', 'board', 'geo', 'box:cumbre', 'sachet:alba', 'sachet:vela', ...C], brew: ['film', 'geo', 'torn', 'sachet:cumbre', ...C], row: S4, gift: ['board', ...S4, 'box:cumbre'], viewer: ['film', 'geo'], shelf: ['board', ...ORDER.map((i) => 'box:' + i)], counter: ['film', 'board', 'geo', 'sachet:vela', ...C] };
export const prepare = (name) => M.prime(NEEDS[name] || []);
