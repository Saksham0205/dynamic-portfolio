import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- materials ----------
// Photographed surfaces, tiled in metres. `inside` is lit by the station, `outside` by the sky.
const loader = new THREE.TextureLoader();
export const pending = [];
export function tex(file, srgb) {
  let t; pending.push(new Promise((ok) => { t = loader.load(`tex/${file}.webp`, ok, undefined, ok); }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const surface = (f) => ({ map: tex(f, true), normalMap: tex(`${f}_n`), roughnessMap: tex(`${f}_r`) });
const S = { floor: surface('floor'), plaster: surface('plaster'), concrete: surface('concrete'), asphalt: surface('asphalt'), grass: surface('grass') };
// metres covered by one repeat of each material's texture
const TILE = { wall: 3, conc: 4.5, road: 6, lawn: 7, floor: 2.4 };

function makeSet() {
  const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  return {
    matte: M({ roughness: 0.62 }),
    wall: M({ ...S.plaster, roughness: 0.95 }),
    conc: M({ ...S.concrete, roughness: 1 }),
    road: M({ ...S.asphalt, roughness: 1 }),
    lawn: M({ ...S.grass, roughness: 1 }),
    gloss: M({ roughness: 0.2, metalness: 0.05 }),
    metal: M({ roughness: 0.36, metalness: 0.85 }),
    chrome: M({ roughness: 0.16, metalness: 1 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3, 3, 3) }),
    glass: M({ roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false }),
  };
}
export const inside = makeSet(), outside = makeSet();
export const floorMat = new THREE.MeshStandardMaterial({ ...S.floor, roughness: 0.34, metalness: 0, color: '#fffaf2', normalScale: new THREE.Vector2(0.22, 0.22) });
export const extraInside = [floorMat]; // other materials that should reflect the station
export function setEnv(station, sky, power, skyPower) {
  for (const m of [...Object.values(inside), ...extraInside]) if ('envMap' in m && m.isMeshStandardMaterial) { m.envMap = station; m.envMapIntensity = power; }
  for (const m of Object.values(outside)) if (m.isMeshStandardMaterial) { m.envMap = sky; m.envMapIntensity = skyPower; }
}

// ---------- geometry ----------
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const cache = {};
export const geo = (k, f) => (cache[k] ||= f());

// A box whose edges are bevelled, so every edge catches a highlight the way manufactured parts do.
function bevelBox(w, h, d, b) {
  const X = w / 2, Y = h / 2, Z = d / 2, p = [], n = [];
  const tri = (a, c, e) => { const u = [0, 1, 2].map((i) => c[i] - a[i]), v = [0, 1, 2].map((i) => e[i] - a[i]); let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const mid = [0, 1, 2].map((i) => a[i] + c[i] + e[i]); if (m[0] * mid[0] + m[1] * mid[1] + m[2] * mid[2] < 0) { [c, e] = [e, c]; m = m.map((q) => -q); } const l = Math.hypot(...m) || 1; for (const q of [a, c, e]) { p.push(...q); n.push(m[0] / l, m[1] / l, m[2] / l); } };
  const quad = (a, c, e, f) => { tri(a, c, e); tri(a, e, f); };
  const S2 = [-1, 1], x = (sx, sy, sz) => [sx * X, sy * (Y - b), sz * (Z - b)], y = (sx, sy, sz) => [sx * (X - b), sy * Y, sz * (Z - b)], z = (sx, sy, sz) => [sx * (X - b), sy * (Y - b), sz * Z];
  for (const s of S2) { quad(x(s, -1, -1), x(s, 1, -1), x(s, 1, 1), x(s, -1, 1)); quad(y(-1, s, -1), y(1, s, -1), y(1, s, 1), y(-1, s, 1)); quad(z(-1, -1, s), z(1, -1, s), z(1, 1, s), z(-1, 1, s)); }
  for (const s of S2) for (const t of S2) { quad(x(s, t, -1), x(s, t, 1), y(s, t, 1), y(s, t, -1)); quad(x(s, -1, t), x(s, 1, t), z(s, 1, t), z(s, -1, t)); quad(y(-1, s, t), y(1, s, t), z(1, s, t), z(-1, s, t)); for (const u of S2) tri(x(s, t, u), y(s, t, u), z(s, t, u)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); return g;
}
export function roundRect(x, y, w, h, r, shape = new THREE.Shape()) {
  shape.moveTo(x + r, y); shape.lineTo(x + w - r, y); shape.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); shape.lineTo(x + w, y + h - r); shape.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); shape.lineTo(x + r, y + h); shape.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); shape.lineTo(x, y + r); shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return shape;
}
export const extrude = (shape, depth, bevel = 0, seg = 6) => new THREE.ExtrudeGeometry(shape, { depth, curveSegments: seg, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });

// Collects primitives and merges them into one vertex-coloured mesh per material.
export class Builder {
  constructor(set = inside) { this.parts = {}; this.base = new THREE.Matrix4(); this.set = set; }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.base.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s)); return this; }
  add(mat, g, x, y, z, color, rot, scale) {
    _q.setFromEuler(rot ? _e.set(...rot) : _e.set(0, 0, 0));
    _m.compose(_v.set(x, y, z), _q, scale ? _s.set(...scale) : _s.set(1, 1, 1)).premultiply(this.base);
    const n = g.index ? g.toNonIndexed() : g.clone();
    n.applyMatrix4(_m); n.clearGroups();
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    const N = n.attributes.position.count, col = new Float32Array(N * 3), P = n.attributes.position.array, Q = n.attributes.normal.array, U = n.attributes.uv.array, t = TILE[mat];
    _c.set(color);
    for (let i = 0; i < N; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    if (t) for (let i = 0; i < N; i += 3) { // lay textures on flat, in metres, whichever way the face points
      const a = Math.abs(Q[i * 3] + Q[i * 3 + 3] + Q[i * 3 + 6]), b = Math.abs(Q[i * 3 + 1] + Q[i * 3 + 4] + Q[i * 3 + 7]), c = Math.abs(Q[i * 3 + 2] + Q[i * 3 + 5] + Q[i * 3 + 8]);
      for (let j = i; j < i + 3; j++) { const X = P[j * 3], Y = P[j * 3 + 1], Z = P[j * 3 + 2]; if (b >= a && b >= c) { U[j * 2] = X / t; U[j * 2 + 1] = Z / t; } else if (a >= c) { U[j * 2] = Z / t; U[j * 2 + 1] = Y / t; } else { U[j * 2] = X / t; U[j * 2 + 1] = Y / t; } }
    }
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (this.parts[mat] ||= []).push(n);
    return this;
  }
  // Sharp box, for large or distant things.
  slab(mat, x, y, z, w, h, d, color, rot) { return this.add(mat, geo('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, color, rot, [w, h, d]); }
  box(mat, x, y, z, w, h, d, color, rot, b = Math.min(0.025, Math.min(w, h, d) * 0.22)) { return this.add(mat, geo(`b${w}|${h}|${d}|${b}`, () => bevelBox(w, h, d, b)), x, y, z, color, rot); }
  cyl(mat, x, y, z, rt, rb, h, color, seg = 16, rot) { return this.add(mat, geo(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), x, y, z, color, rot); }
  ball(mat, x, y, z, r, color, scale, seg = 16) { return this.add(mat, geo(`s${seg}`, () => new THREE.SphereGeometry(1, seg, Math.max(6, (seg * 0.7) | 0))), x, y, z, color, null, scale ? scale.map((s) => s * r) : [r, r, r]); }
  geometry(mat) { return mergeGeometries(this.parts[mat]); }
  build({ cast = true, receive = true } = {}) {
    const g = new THREE.Group();
    for (const k in this.parts) {
      const m = new THREE.Mesh(this.geometry(k), this.set[k]);
      m.castShadow = cast && k !== 'glass' && k !== 'glow'; m.receiveShadow = receive && k !== 'glow';
      if (k === 'glass') m.renderOrder = 2;
      g.add(m);
    }
    this.parts = {}; return g;
  }
}

export function rng(seed) { return () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; }; }

export function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); if (paint) paint(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.ctx = x;
  return t;
}
// Back-lit sign face.
export function plane(map, w, h, glow = 1) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(glow, glow, glow) })); }

// Dot-matrix LED sign that samples real text.
const off = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
export class Led {
  constructor(cols, rows = 20, color = '#ffa632') { Object.assign(this, { cols, rows, color, text: '', scroll: 0, px: 5 }); this.tex = canvasTex(cols * this.px, rows * this.px); this.set(' '); }
  set(text) { if (text === this.text) return; this.text = text; this.scroll = 0; this.draw(); }
  tick(dt) {
    if (this.width <= this.cols - 2) return;
    this.acc = (this.acc || 0) + dt; if (this.acc < 0.05) return;
    this.scroll += Math.max(1, Math.min(3, Math.round(this.acc * 34))); this.acc = 0;
    if (this.scroll > this.width + 24) this.scroll = 0;
    this.draw();
  }
  draw() {
    const { cols, rows, px } = this, x = this.tex.ctx;
    off.canvas.width = cols; off.canvas.height = rows; off.font = `600 ${rows * 0.86}px Mukta`; off.textBaseline = 'middle'; off.fillStyle = '#fff';
    this.width = off.measureText(this.text).width;
    const big = this.width > cols - 2, x0 = big ? 2 - this.scroll : (cols - this.width) / 2;
    off.fillText(this.text, x0, rows * 0.56); if (big) off.fillText(this.text, x0 + this.width + 24, rows * 0.56);
    const d = off.getImageData(0, 0, cols, rows).data;
    x.fillStyle = '#060504'; x.fillRect(0, 0, cols * px, rows * px);
    for (const lit of [false, true]) {
      x.fillStyle = lit ? this.color : '#140e07'; x.beginPath();
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if ((d[(j * cols + i) * 4 + 3] > 105) === lit) { x.moveTo(i * px + px, j * px + px / 2); x.arc(i * px + px / 2, j * px + px / 2, px * 0.46, 0, 6.3); }
      x.fill();
    }
    this.tex.needsUpdate = true;
  }
}
