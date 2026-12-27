import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, canvasTex, extrude, outside, rng, tex } from './build.js';
import { lines } from './net.js';
import { stations } from './data.js';
import { TRACK } from './station.js';

const GROUND = -10, HP = Math.PI / 2;

// Each line runs at its own time of day. The Magenta Line is underground.
export const MOODS = {
  day: { sky: 'sky_day', u: 0.5996, haze: '#c4c1b6', sun: '#ffe9c4', sunI: 4.2, hemi: ['#dcecf5', '#9c8a6c', 0.35], dir: [-0.6, 0.5, 0.62], env: 1.3, out: 1.0, near: 110, far: 560, lit: 0, exposure: 1.2, gain: 1.15 },
  dusk: { sky: 'sky_dusk', u: 0.6348, haze: '#b79a8c', sun: '#ff9350', sunI: 3.6, hemi: ['#8fa9d6', '#7a5a4c', 0.25], dir: [0.72, 0.24, 0.65], env: 1.35, out: 1.0, near: 80, far: 560, lit: 1.1, exposure: 1.2, gain: 0.95 },
  night: { top: '#050a18', horizon: '#26324c', haze: '#1c2538', sun: '#ffeeda', sunI: 1.0, hemi: ['#c9cfe0', '#6a5a4c', 0.5], dir: [0.3, 0.8, 0.4], env: 2.5, out: 1.5, near: 70, far: 560, lit: 1.7, exposure: 1.2 },
  under: { top: '#0c0d10', horizon: '#0c0d10', haze: '#0c0d10', sun: '#fff0d8', sunI: 1.1, hemi: ['#fff4e2', '#8d857a', 0.3], dir: [0.12, 1, 0.2], env: 1.8, out: 0.9, near: 40, far: 260, lit: 0, exposure: 1.2 },
};

export class Sky {
  constructor(scene) {
    this.u = { map: { value: null }, photo: { value: 0 }, rot: { value: 0 }, gain: { value: 1 }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() } };
    this.tex = {}; for (const k of ['sky_day', 'sky_dusk']) { const t = (this.tex[k] = tex(k, true)); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapT = THREE.ClampToEdgeWrapping; }
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 top,hor,sun,dir; uniform float photo,rot,gain; varying vec3 d;
        float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c; float s=max(dot(v,normalize(dir)),0.);
          if(photo>.5){ float lat=1.5707963-asin(clamp(v.y,-.02,1.)); vec2 q=vec2(fract(atan(v.z,v.x)/6.2831853+rot), 1.-lat/3.14159265*2048./1044.); c=texture2D(map,q).rgb*gain; c+=sun*(pow(s,1400.)*12.+pow(s,14.)*.12); c=mix(hor,c,smoothstep(-.005,.13,v.y)); }
          else { c=mix(hor,top,pow(smoothstep(0.,.62,y),.62)); c+=step(.9975,h(floor(v*190.)))*smoothstep(.1,.5,y)*.8+sun*pow(s,900.)*2.; }
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; scene.add(this.mesh);
  }
  set(m) {
    const u = this.u; u.photo.value = m.sky ? 1 : 0; u.map.value = m.sky ? this.tex[m.sky] : null; u.gain.value = m.gain || 1; u.hor.value.set(m.sky ? m.haze : m.horizon); u.top.value.set(m.top || '#000'); u.sun.value.set(m.sun); u.dir.value.set(...m.dir);
    if (m.sky) u.rot.value = m.u - Math.atan2(m.dir[2], m.dir[0]) / (2 * Math.PI);
  }
}

// ---------- city ----------
// One sheet of 8 x 8 facade bays, painted with matching colour, height, gloss and night-light layers.
const CELL = 256, GRID = 8, bays = [];
let sheets;
function facade() {
  if (sheets) return sheets;
  const r = rng(42), S = CELL * GRID, mk = (f) => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = f; x.fillRect(0, 0, S, S); return x; };
  const C = mk('#f3f1ec'), H = mk('#808080'), M = mk('#00eb00'), E = mk('#000');
  for (let i = 0; i < 2600; i++) { const a = 0.02 + r() * 0.05; C.fillStyle = r() < 0.7 ? `rgba(70,55,40,${a})` : `rgba(255,255,255,${a * 2})`; C.fillRect(r() * S, r() * S, 2 + r() * 9, 20 + r() * 130); }
  for (let i = 0; i < GRID; i++) { bays[i] = []; for (let j = 0; j < GRID; j++) {
    const X = i * CELL, Y = j * CELL, k = r(), on = r() < 0.4, tone = ['#ffcf80', '#ffe2ac', '#ffb85c', '#cfe4ff'][Math.floor(r() * 4)], bay = (bays[i][j] = { t: k < 0.5 ? 'w' : k < 0.86 ? 'b' : 'x', ac: r() < 0.5, cloth: r() });
    C.fillStyle = '#c9c4ba'; C.fillRect(X, Y + CELL - 12, CELL, 12); H.fillStyle = '#b0b0b0'; H.fillRect(X, Y + CELL - 12, CELL, 12);
    const pane = (x, y, w, h, n) => {
      C.fillStyle = '#4a4540'; C.fillRect(x - 5, y - 5, w + 10, h + 10); H.fillStyle = '#484848'; H.fillRect(x - 5, y - 5, w + 10, h + 10);
      const g = C.createLinearGradient(x, y, x + w * 0.4, y + h); g.addColorStop(0, '#5d7582'); g.addColorStop(0.5, '#27343c'); g.addColorStop(1, '#3a4b54'); C.fillStyle = g; C.fillRect(x, y, w, h); M.fillStyle = '#0018b0'; M.fillRect(x, y, w, h);
      if (r() < 0.5) { C.fillStyle = ['#8c6f5a', '#a59a80', '#5d6f7d'][Math.floor(r() * 3)]; C.globalAlpha = 0.55; C.fillRect(x, y, w * (0.2 + r() * 0.3), h); C.globalAlpha = 1; }
      if (on) { const l = E.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, tone); l.addColorStop(1, '#5a4020'); E.fillStyle = l; E.fillRect(x, y, w, h); }
      for (let q = 0; q <= n; q++) { const a = x + (w * q) / n - 3; for (const [D, f] of [[C, '#efece4'], [H, '#909090'], [M, '#009000'], [E, '#000']]) { D.fillStyle = f; D.fillRect(a, y, 6, h); } }
      for (const a of [y - 3, y + h * 0.3, y + h - 3]) for (const [D, f] of [[C, '#efece4'], [H, '#909090'], [M, '#009000'], [E, '#000']]) { D.fillStyle = f; D.fillRect(x, a, w, 6); }
    };
    const shade = (x, y, w, h) => { const g = C.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(20,15,10,.55)'); g.addColorStop(1, 'rgba(20,15,10,0)'); C.fillStyle = g; C.fillRect(x, y, w, h); };
    if (bay.t === 'w') { pane(X + 66, Y + 70, 124, 112, 2); shade(X + 52, Y + 62, 152, 60); C.fillStyle = '#ddd7ca'; C.fillRect(X + 54, Y + 186, 148, 10); H.fillStyle = '#c0c0c0'; H.fillRect(X + 54, Y + 186, 148, 10); }
    if (bay.t === 'b') { C.fillStyle = '#a9a196'; C.fillRect(X + 22, Y + 36, 212, 208); H.fillStyle = '#505050'; H.fillRect(X + 22, Y + 36, 212, 208); pane(X + 40, Y + 66, 72, 178, 1); pane(X + 136, Y + 84, 80, 92, 2); shade(X + 22, Y + 36, 212, 150); }
  } }
  // normals from the height layer
  const N = 1024, n = document.createElement('canvas'); n.width = n.height = N; const nx = n.getContext('2d', { willReadFrequently: true }); nx.filter = 'blur(1px)'; nx.drawImage(H.canvas, 0, 0, N, N); const im = nx.getImageData(0, 0, N, N), d = im.data, h = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) h[i] = d[i * 4];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = y * N + x, dx = (h[y * N + ((x + 1) & 1023)] - h[y * N + ((x - 1) & 1023)]) / 40, dy = (h[((y + 1) & 1023) * N + x] - h[((y - 1) & 1023) * N + x]) / 40, l = Math.hypot(dx, dy, 1); d[o * 4] = 128 - (dx / l) * 127; d[o * 4 + 1] = 128 + (dy / l) * 127; d[o * 4 + 2] = 128 + 127 / l; }
  nx.putImageData(im, 0, 0);
  const T = (c, s) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return (sheets = { map: T(C.canvas, true), normalMap: T(n), roughnessMap: T(M.canvas), emissiveMap: T(E.canvas, true) });
}
let cityMat;
export function cityMood(mood, env, power) { if (!cityMat) return; cityMat.emissive.set(MOODS[mood].lit ? '#ffffff' : '#000000'); cityMat.emissiveIntensity = MOODS[mood].lit; cityMat.envMap = env; cityMat.envMapIntensity = power; }
const wall = ['#e8d9bd', '#d3a67c', '#ece7dd', '#b9785c', '#dcc7a3', '#b4bfbf', '#efe6d2', '#c09a7c', '#d9cfc0', '#a96a54'];

// Long lines are cut into chunks so only the nearby city is drawn.
const SPAN = 120;
class City {
  constructor() { this.b = {}; this.boxes = {}; }
  at(x) { return (this.b[Math.floor(x / SPAN)] ||= new Builder(outside)); }
  box(x, g) { (this.boxes[Math.floor(x / SPAN)] ||= []).push(g); }
  build(group) {
    const out = []; for (const k of new Set([...Object.keys(this.b), ...Object.keys(this.boxes)])) { const x = (+k + 0.5) * SPAN; if (this.b[k]) { const g = this.b[k].at().build({ cast: false }); g.userData = { x, r: 260 }; group.add(g); out.push(g); } if (this.boxes[k]) { const m = new THREE.Mesh(mergeGeometries(this.boxes[k]), cityMat); m.userData = { x, r: 430 }; group.add(m); out.push(m); } } return out;
  }
}

function buildings(x0, x1, mood, gaps, city) {
  const s0 = facade(); cityMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, map: s0.map, normalMap: s0.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughnessMap: s0.roughnessMap, metalnessMap: s0.roughnessMap, roughness: 1, metalness: 1, emissiveMap: s0.emissiveMap });
  const r = rng(x1 * 3 + mood.length), unit = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), c = new THREE.Color(), lit = MOODS[mood].lit; unit.clearGroups();
  const put = (x, z, w, h, d, color, front) => {
    const g = unit.clone(), uv = g.attributes.uv, n = g.attributes.normal, ou = Math.floor(r() * GRID), ov = Math.floor(r() * GRID), col = new Float32Array(uv.count * 3); c.set(color);
    const nb = Math.max(1, Math.round(w / 3.4)), nf = Math.max(1, Math.round(h / 3.2));
    for (let i = 0; i < uv.count; i++) {
      const ny = Math.abs(n.getY(i)) > 0.5, wide = Math.abs(n.getX(i)) > 0.5 ? Math.max(1, Math.round(d / 3.4)) : nb;
      uv.setXY(i, ny ? 0.004 : (ou + uv.getX(i) * wide) / GRID, ny ? 0.985 : (ov + uv.getY(i) * nf) / GRID);
      const k = ny ? 0.6 : 1; col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.scale(w, h, d); g.translate(x, GROUND + h / 2, z); city.box(x, g);
    if (!front) return;
    // real balconies, sunshades and AC units on the side that faces the railway
    const b = city.at(x), s = Math.sign(z), face = z - (s * d) / 2, cw = w / nb, ch = h / nf;
    for (let i = 0; i < nb; i++) for (let j = 0; j < nf; j++) {
      const bay = bays[(ou + i) % GRID][GRID - 1 - ((ov + j) % GRID)], X = x + (s > 0 ? 1 : -1) * (w / 2 - (i + 0.5) * cw), Y = GROUND + j * ch, o = (q) => face - s * q;
      if (j === 0) { if (i % 2 === 0) { b.slab('gloss', X, Y + ch * 0.9, o(0.35), cw * 0.94, 0.7, 0.16, ['#c2332b', '#1d5fa8', '#e2a51e', '#2c8a5b', '#f2f0ea', '#6a2c7a'][Math.floor(r() * 6)]).slab('metal', X, Y + ch * 0.38, o(0.04), cw * 0.84, ch * 0.72, 0.06, '#7d8589'); if (lit) b.slab('glow', X, Y + ch * 0.74, o(0.4), cw * 0.86, 0.05, 0.1, '#ffd79a'); } continue; }
      if (bay.t === 'w') { b.slab('wall', X, Y + ch * 0.78, o(0.3), cw * 0.62, 0.09, 0.6, color); if (bay.ac) b.box('matte', X + cw * 0.08, Y + ch * 0.12, o(0.22), 0.86, 0.56, 0.4, '#e4e4df', null, 0.03).cyl('matte', X + cw * 0.08 - 0.12, Y + ch * 0.12, o(0.43), 0.2, 0.2, 0.02, '#50575b', 14, [HP, 0, 0]); }
      if (bay.t === 'b') {
        b.slab('wall', X, Y + 0.05, o(0.55), cw * 0.9, 0.14, 1.1, color).slab('wall', X, Y + ch, o(0.4), cw * 0.94, 0.1, 0.8, color);
        if (bay.cloth < 0.5) b.slab('wall', X, Y + 0.5, o(1.06), cw * 0.9, 0.84, 0.08, color); else { b.slab('metal', X, Y + 1, o(1.06), cw * 0.9, 0.05, 0.05, '#51585c'); for (let q = 0; q < 12; q++) b.slab('metal', X - cw * 0.43 + (q * cw * 0.86) / 11, Y + 0.55, o(1.06), 0.025, 0.9, 0.025, '#51585c'); }
        for (const q of [-1, 1]) b.slab('wall', X + q * cw * 0.44, Y + 0.5, o(0.55), 0.06, 0.84, 1.05, color);
        if (bay.cloth < 0.35) for (let q = 0; q < 3; q++) b.slab('matte', X - cw * 0.25 + q * 0.62, Y + 0.95, o(1.13), 0.5, 0.75, 0.03, ['#c64b4b', '#3f78a8', '#e0b040', '#7a9a5a', '#f0ece2'][Math.floor(r() * 5)], [0.05, 0, 0]);
      }
    }
    b.slab('wall', x, GROUND + h + 0.45, face - s * 0.02, w + 0.1, 0.9, 0.16, color); for (const q of [-1, 1]) b.slab('wall', x + (q * w) / 2, GROUND + h + 0.45, z, 0.16, 0.9, d, color); b.slab('wall', x, GROUND + h + 0.95, face - s * 0.02, w + 0.3, 0.1, 0.34, '#efe9dc');
  };
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) {
    let x = x0;
    while (x < x1) {
      const w = 9 + r() * 10, d = 10 + r() * 6, z = s * (33 + row * 24 + r() * 5), far = row > 1;
      const h = far ? 12 + r() * 20 : row ? 8 + r() * 6 : 6.4 + r() * 6, cx = x + w / 2; x += w + (r() < 0.3 ? 8 + r() * 14 : 0.6);
      if (gaps.some((g) => Math.abs(cx - g.x) < g.w && s === g.s && row < 3)) continue;
      const tone = wall[Math.floor(r() * wall.length)]; put(cx, z, w, h, d, tone, row === 0); if (far) continue;
      const top = GROUND + h, b = city.at(cx); // rooftop life: stair room, water tanks, dish
      b.slab('wall', cx + w * 0.22, top + 1.2, z, 3.2, 2.4, 3.4, tone).slab('wall', cx + w * 0.22, top + 2.45, z, 3.7, 0.14, 3.9, '#e6dfd0').slab('matte', cx + w * 0.22, top + 1.0, z - s * 1.72, 0.9, 1.9, 0.05, '#4a5a52');
      for (let i = 0; i < 1 + r() * 2; i++) { const tx = cx - w * 0.28 + i * 1.9, tz = z + (r() - 0.5) * 5, tc = r() < 0.75 ? '#1b1c1f' : '#e9e7e0'; for (const q of [-0.5, 0.5]) b.slab('wall', tx + q, top + 0.35, tz, 0.2, 0.7, 1.4, '#9a6a54'); b.cyl('matte', tx, top + 1.35, tz, 0.72, 0.76, 1.3, tc, 18).cyl('matte', tx, top + 2.12, tz, 0.26, 0.72, 0.28, tc, 18).cyl('matte', tx, top + 2.3, tz, 0.24, 0.24, 0.12, tc, 14); for (let q = 0; q < 4; q++) b.cyl('matte', tx, top + 0.85 + q * 0.32, tz, 0.79, 0.79, 0.06, tc, 18); }
      if (r() < 0.4) b.add('matte', new THREE.SphereGeometry(0.5, 16, 8, 0, 6.3, 0, 0.9), cx, top + 1.3, z - s * d * 0.4, '#d5d8d9', [s * -0.9, 0, 0]).cyl('metal', cx, top + 0.6, z - s * d * 0.4, 0.03, 0.03, 1.2, '#70787d', 8);
      if (r() < 0.18) { const C = ['#c2332b', '#1d5fa8', '#e2a51e', '#2c8a5b'][Math.floor(r() * 4)]; b.box('gloss', cx, top + 2.8, z - s * d * 0.45, 5.6, 2.8, 0.16, C, null, 0.04); for (const q of [-2, 2]) b.cyl('metal', cx + q, top + 1, z - s * d * 0.42, 0.06, 0.06, 2, '#70787d', 8); }
    }
  }
}

// ---------- landmarks, drawn recognisably from simple solids ----------
const SAND = '#cf9468', RED = '#a8452f', WHITE = '#f1ece0';
const dome = (b, x, y, z, r, color, k = 1.15) => b.ball('wall', x, y, z, r, color, [1, k, 1], 40).cyl('metal', x, y + r * k + r * 0.16, z, 0.04 * r, 0.1 * r, r * 0.5, '#c9a24a', 8);
const marks = {
  indiaGate(b) {
    for (const s of [-1, 1]) b.box('conc', s * 7, 9, 0, 6, 18, 7, SAND).box('conc', s * 7, 1, 0, 6.8, 2, 7.8, '#b87f56').box('conc', s * 7, 17.4, 0, 6.5, 0.6, 7.6, '#b87f56');
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI, rr = 4.6; b.box('conc', Math.cos(a) * rr, 17 + Math.sin(a) * rr, 0, 2, 2, 7, '#dba47a', [0, 0, a]); }
    for (const s of [-1, 1]) b.box('conc', s * 4.4, 21, 0, 2.4, 6, 7, SAND);
    b.box('conc', 0, 25.2, 0, 20, 4, 7, SAND).box('conc', 0, 27.6, 0, 21.4, 0.8, 8, '#b87f56').box('conc', 0, 29.4, 0, 17, 2.8, 6, SAND).box('conc', 0, 31.4, 0, 13, 1.2, 5, '#b87f56').box('conc', 0, 32.8, 0, 8, 1.6, 4, SAND);
  },
  qutub(b) {
    let y = 0, r = 4.6; const H = [15, 9, 7, 5, 5];
    H.forEach((h, k) => { const r2 = r * 0.78, c = k > 2 ? '#e2c9a8' : k % 2 ? '#b9603c' : '#c26d45'; b.cyl('conc', 0, y + h / 2, 0, r2, r, h, c, 40); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, m = (r + r2) / 2; b.cyl('conc', Math.cos(a) * m, y + h / 2, Math.sin(a) * m, r2 * 0.12, r * 0.13, h, c, 6); } y += h; b.cyl('conc', 0, y, 0, r2 * 1.35, r2 * 1.05, 0.7, '#8f4329', 24); r = r2 * 0.94; });
    b.ball('conc', 0, y + 0.3, 0, r, '#e2c9a8');
    for (const s of [-1, 1]) b.box('conc', 15 + s * 4, 4, 2, 2, 8, 2.5, RED); b.box('conc', 15, 8.6, 2, 11, 1.6, 2.6, RED);
  },
  lotus(b) {
    b.cyl('conc', 0, 0.6, 0, 19, 21, 1.2, '#d9d4c8', 36);
    for (const [n, rad, h, w, tilt] of [[9, 9.5, 8, 5, 0.75], [9, 7, 15, 5, 0.32], [9, 4.2, 20, 4.4, 0.1]]) for (let i = 0; i < n; i++) {
      const a = ((i + (h === 15 ? 0.5 : 0)) / n) * 6.283, g = new THREE.SphereGeometry(1, 22, 22); g.scale(w * 0.5, h * 0.5, 1.1); g.translate(0, h * 0.5, 0); g.rotateX(tilt); g.rotateY(a); g.translate(Math.sin(a) * rad * 0.75, 0.8, Math.cos(a) * rad * 0.75); b.add('wall', g, 0, 0, 0, h === 20 ? '#fffdf6' : WHITE);
    }
  },
  redFort(b) {
    b.box('conc', 0, 5, 0, 74, 10, 4, RED); for (let x = -36; x <= 36; x += 2) b.box('conc', x, 10.7, 0, 1.1, 1.5, 3.4, '#b54f37');
    for (const s of [-1, 1]) { b.cyl('conc', s * 10, 9, 2, 3.4, 4.2, 18, '#a03f2a', 10).cyl('conc', s * 10, 18.2, 2, 4, 3.4, 0.8, '#c8745a', 10); for (let i = 0; i < 8; i++) { const a = i * 0.785; b.cyl('conc', s * 10 + Math.cos(a) * 2.4, 20, 2 + Math.sin(a) * 2.4, 0.22, 0.22, 3, '#c8745a', 6); } dome(b, s * 10, 21.8, 2, 2.6, WHITE, 0.9); }
    b.box('conc', 0, 8, 1.5, 17, 16, 5, '#ab4931').box('conc', 0, 4.5, 4.2, 6, 9, 0.4, '#3a1712'); for (let i = 0; i < 7; i++) dome(b, -6 + i * 2, 17.4, 2, 0.95, WHITE, 1);
    b.cyl('metal', 0, 22, 2, 0.1, 0.12, 12, '#ddd', 8).box('gloss', 2.1, 27.3, 2, 4, 0.85, 0.06, '#ff8a1f').box('gloss', 2.1, 26.45, 2, 4, 0.85, 0.06, '#ffffff').box('gloss', 2.1, 25.6, 2, 4, 0.85, 0.06, '#178a3c');
  },
  tomb(b) {
    b.box('conc', 0, 2.4, 0, 46, 4.8, 34, '#b25a3d'); for (let x = -20; x <= 20; x += 4) b.box('conc', x, 2.2, 17.1, 2.2, 3.4, 0.3, '#5c281b');
    b.box('conc', 0, 10, 0, 24, 11, 20, '#b9573a').box('conc', 0, 11.6, 8.6, 9, 14, 5, '#c46a4a').box('conc', 0, 10, 11.2, 5, 9, 0.3, '#57261a');
    for (const s of [-1, 1]) { b.box('conc', s * 8.4, 9.4, 10.2, 3.2, 6, 0.3, '#6a3022'); for (const t of [-1, 1]) { for (const q of [-1, 1]) for (const p of [-1, 1]) b.box('conc', s * 9 + q, 16.6, t * 7 + p, 0.3, 2.4, 0.3, '#d9a184'); dome(b, s * 9, 18, t * 7, 1.7, WHITE, 0.9); } }
    b.cyl('conc', 0, 18, 0, 5.4, 5.6, 5, '#e9dfcb', 24); dome(b, 0, 23.2, 0, 6.6, WHITE, 1.12);
  },
  towers(b) {
    const T = (x, z, w, h, c) => { b.box('gloss', x, h / 2, z, w, h, w * 0.8, c); for (let y = 2; y < h; y += 3) b.slab('metal', x, y, z, w + 0.15, 0.35, w * 0.8 + 0.15, '#dfe6e8'); };
    T(-14, 0, 12, 46, '#3d6f86'); T(2, -6, 13, 62, '#2c5468'); T(19, 1, 12, 38, '#4a8296');
    b.cyl('gloss', 34, 24, -4, 6, 6, 48, '#35627a', 28); for (let y = 2; y < 48; y += 3) b.cyl('conc', 34, y, -4, 6.1, 6.1, 0.35, '#dfe6e8', 28);
  },
  airport(b) {
    b.cyl('conc', -20, 17, 0, 2, 3, 34, '#e6e8ea', 20).cyl('gloss', -20, 36, 0, 5.4, 3.6, 4.6, '#203642', 20).cyl('conc', -20, 38.8, 0, 5.8, 5.6, 0.9, '#f4f4f2', 20).cyl('metal', -20, 44, 0, 0.08, 0.15, 10, '#ccc', 6).ball('glow', -20, 49, 0, 0.35, '#ff3020');
    b.box('gloss', 22, 5, 0, 56, 10, 16, '#33566a'); for (let x = -5; x <= 50; x += 5) b.box('metal', x, 6, 8.3, 0.4, 12, 0.5, '#e6e8ea', [0, 0, 0.12]); b.box('conc', 22, 11.4, 1, 62, 0.8, 22, '#eceeee', [0.05, 0, 0]);
    b.box('glow', 22, 4, 8.1, 54, 5, 0.05, '#e9c98b');
  },
};


// Photographed-looking trees: each is three crossed cards cut from a scanned model.
let treeMat;
function trees(list, group) {
  treeMat ||= new THREE.MeshStandardMaterial({ map: tex('trees', true), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
  const by = {}, r = rng(9), out = []; for (const t of list) (by[`${Math.floor(t[0] / (SPAN * 2))}|${t[4]}`] ||= []).push(t);
  const card = (v) => mergeGeometries([0, 1.05, 2.1].map((a) => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); const u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, (v + 0.002 + u.getX(i) * 0.996) / 3); g.rotateY(a); const n = g.attributes.normal; for (let i = 0; i < 4; i++) n.setXYZ(i, 0, 0.8, 0.6); return g; }));
  const geos = [0, 1, 2].map(card), o = new THREE.Object3D(), c = new THREE.Color();
  for (const k in by) { const l = by[k], m = new THREE.InstancedMesh(geos[l[0][4]], treeMat, l.length); l.forEach(([x, y, z, h], i) => { o.position.set(x, y, z); o.rotation.y = r() * 6.3; o.scale.set(h * (0.9 + r() * 0.3), h, h * (0.9 + r() * 0.3)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(0.2 + r() * 0.06, 0.25, 0.72 + r() * 0.2)); }); m.computeBoundingSphere(); m.userData.x = l[0][0]; group.add(m); out.push(m); }
  return out;
}
export const treeEnv = (env, power) => { if (treeMat) { treeMat.envMap = env; treeMat.envMapIntensity = power; } };

// ---------- traffic ----------
function vehicle(kind) {
  const b = new Builder(outside), side = (pts, w, bev, mat, col) => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? (p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p)) : s.moveTo(...p))); const g = extrude(s, w - bev * 2, bev, 8); g.translate(0, 0, -(w - bev * 2) / 2); b.add(mat, g, 0, 0, 0, col); };
  const wheels = (xs, z, r) => xs.forEach((x) => [-z, z].forEach((q) => b.cyl('gloss', x, r, q, r, r, 0.22, '#141517', 24, [HP, 0, 0]).cyl('gloss', x, r, q + Math.sign(q) * 0.1, r * 0.6, r * 0.6, 0.06, '#b9bec1', 18, [HP, 0, 0])));
  if (kind === 'auto') {
    side([[-1.25, 0.35], [-1.25, 1.0], [-1.1, 1.15], [0.55, 1.1], [0.95, 0.95], [1.28, 0.7, 1.25, 0.38], [1.1, 0.3], [-1.2, 0.3]], 1.28, 0.06, 'gloss', '#1f8a43');
    side([[-1.22, 1.1], [-1.28, 1.75], [-1.1, 1.98, -0.8, 2.0], [0.35, 1.98], [0.62, 1.95, 0.72, 1.78], [0.6, 1.72], [-0.1, 1.74], [-0.3, 1.12]], 1.3, 0.05, 'gloss', '#f0b90b');
    b.box('gloss', 0.82, 1.42, 0, 0.03, 0.72, 1.1, '#28363e', [0, 0, 0.3]).box('gloss', -0.55, 1.1, 0, 0.5, 0.2, 1.1, '#2a2522', null, 0.06).ball('gloss', 1.12, 0.82, 0, 0.12, '#fff6d8'); wheels([-0.78], 0.56, 0.26); b.cyl('gloss', 1.0, 0.26, 0, 0.26, 0.26, 0.14, '#141517', 22, [HP, 0, 0]);
  }
  if (kind === 'car') {
    side([[-1.95, 0.35], [-1.98, 0.8], [-1.95, 1.0, -1.7, 1.02], [1.0, 0.98], [1.75, 0.9, 1.92, 0.68], [1.95, 0.35], [1.6, 0.25], [-1.6, 0.25]], 1.7, 0.1, 'gloss', '#ffffff');
    side([[-1.75, 0.98], [-1.35, 1.42, -0.95, 1.48], [0.0, 1.5], [0.4, 1.48, 1.05, 0.96]], 1.42, 0.08, 'gloss', '#18212a'); side([[-1.0, 1.48], [-0.5, 1.53, 0.1, 1.5], [0.1, 1.48], [-1, 1.45]], 1.3, 0.03, 'gloss', '#ffffff');
    for (const z of [-0.86, 0.86]) b.box('gloss', -0.2, 0.62, z, 3.0, 0.02, 0.02, '#8a8f93'); wheels([-1.22, 1.24], 0.78, 0.32);
  }
  if (kind === 'bus') {
    side([[-5.5, 0.45], [-5.5, 2.9], [-5.45, 3.15, -5.2, 3.2], [5.1, 3.2], [5.45, 3.15, 5.5, 2.8], [5.55, 1.2], [5.5, 0.45]], 2.5, 0.08, 'gloss', '#c8202c');
    for (const z of [-1.245, 1.245]) { b.box('gloss', -0.2, 2.1, z, 9.6, 1.0, 0.03, '#151d23', null, 0.01); for (let x = -4; x < 5; x += 1.6) b.box('gloss', x, 2.1, z, 0.07, 1.0, 0.05, '#c8202c'); b.box('gloss', 0, 1.0, z, 10.6, 0.16, 0.03, '#f2efe6'); }
    b.box('gloss', 5.5, 2.1, 0, 0.08, 1.3, 2.2, '#151d23', null, 0.02).box('gloss', -5.5, 2.3, 0, 0.06, 0.9, 2, '#151d23').box('gloss', -1, 3.3, 0, 3, 0.24, 1.6, '#e9e6de', null, 0.06); wheels([-3.4, 3.7], 1.12, 0.5);
  }
  const e = { auto: 1.24, car: 1.93, bus: 5.54 }[kind], w = { auto: 0.45, car: 0.62, bus: 0.95 }[kind]; for (const q of [-w, w]) b.box('gloss', e, 0.75, q, 0.06, 0.16, 0.3, '#fff6d0').box('gloss', -e, 0.8, q, 0.06, 0.16, 0.26, '#b81a10');
  return b.geometry('gloss');
}
export class Traffic {
  constructor() {
    this.group = new THREE.Group(); const r = rng(77), paint = ['#f4f4f2', '#f4f4f2', '#b9bfc4', '#1b1e22', '#8f1d22', '#234a7a']; this.o = new THREE.Object3D();
    this.sets = [['auto', 20, 9], ['car', 34, 13], ['bus', 6, 8]].map(([k, n, v]) => {
      const mesh = new THREE.InstancedMesh(vehicle(k), outside.gloss, n); mesh.frustumCulled = false; const items = [];
      for (let i = 0; i < n; i++) { const d = r() < 0.5 ? 1 : -1; items.push({ x: (r() - 0.5) * 700, z: d * (k === 'bus' ? 12.2 : 4.6 + Math.floor(r() * 2) * 3.6), d, v: v * (0.8 + r() * 0.5) }); mesh.setColorAt(i, new THREE.Color(k === 'car' ? paint[Math.floor(r() * 6)] : '#fff')); }
      this.group.add(mesh); return { mesh, items };
    });
    // headlight pools, shown after dark
    const g = new THREE.PlaneGeometry(9, 3.4); g.rotateX(-HP); g.translate(7, 0.12, 0); this.beam = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(128, 64, (x) => { const q = x.createRadialGradient(34, 32, 2, 50, 32, 60); q.addColorStop(0, 'rgba(255,236,190,.75)'); q.addColorStop(0.55, 'rgba(255,225,170,.2)'); q.addColorStop(1, 'rgba(255,225,170,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 64); }) }), 60); this.beam.frustumCulled = false; this.group.add(this.beam);
  }
  update(dt, cx, dark) { // left-hand traffic, wrapped around the camera
    let q = 0; this.beam.visible = dark;
    for (const { mesh, items } of this.sets) {
      items.forEach((i, n) => { i.x += i.d * i.v * dt; if (i.x - cx > 350) i.x -= 700; if (i.x - cx < -350) i.x += 700; this.o.position.set(i.x, GROUND + 0.08, -i.z); this.o.rotation.y = i.d > 0 ? 0 : Math.PI; this.o.updateMatrix(); mesh.setMatrixAt(n, this.o.matrix); if (dark) this.beam.setMatrixAt(q++, this.o.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (dark) this.beam.instanceMatrix.needsUpdate = true;
  }
}

// ---------- everything along one line except its stations ----------
export function buildLine(id) {
  const L = lines[id], mood = L.mood, g = new THREE.Group(), b = new Builder(outside), r = rng(id.length * 7 + 1), x0 = -520, x1 = (L.stops.length - 1) * L.sp + 520, len = x1 - x0, mid = (x0 + x1) / 2, city = new City();
  // track bed and rails
  b.slab('conc', mid, -1.5, 0, len, 0.44, 21, mood === 'under' ? '#77746e' : '#bdb8ae');
  for (const s of [-1, 1]) { b.slab('conc', mid, -1.24, s * TRACK, len, 0.1, 2.6, '#9a958b'); for (const q of [-0.75, 0.75]) b.slab('metal', mid, -1.08, s * TRACK + q, len, 0.05, 0.075, '#d8d6d0').slab('matte', mid, -1.15, s * TRACK + q, len, 0.12, 0.03, '#5a4436').slab('matte', mid, -1.2, s * TRACK + q, len, 0.03, 0.16, '#5a4436'); }
  const clip = new Builder(outside); clip.slab('conc', 0, 0, 0, 0.3, 0.12, 2.3, '#a7a298'); for (const z of [-0.87, -0.63, 0.63, 0.87]) clip.slab('conc', 0, 0.075, z, 0.12, 0.04, 0.08, '#3b3733');
  const N = Math.floor(len / 1.4), sg = clip.geometry('conc'), o = new THREE.Object3D(), bits = [];
  for (let k = 0; k * 90 < N; k++) { const c = Math.min(90, N - k * 90), m = new THREE.InstancedMesh(sg, outside.conc, c * 2); for (let i = 0; i < c; i++) [-1, 1].forEach((s, n) => { o.position.set(x0 + (k * 90 + i) * 1.4, -1.2, s * TRACK); o.updateMatrix(); m.setMatrixAt(i * 2 + n, o.matrix); }); m.computeBoundingSphere(); m.receiveShadow = true; m.userData = { x: x0 + (k * 90 + 45) * 1.4, r: 170 }; g.add(m); bits.push(m); }
  const inStation = (x) => L.stops.some((_, i) => x > i * L.sp - 37 && x < i * L.sp + 53);

  if (mood === 'under') {
    const segs = []; let s = x0; L.stops.forEach((_, i) => { segs.push([s, i * L.sp - 36]); s = i * L.sp + 52; }); segs.push([s, x1]);
    for (const [a, e] of segs) {
      const w = e - a, m = (a + e) / 2; for (const q of [-1, 1]) { b.slab('conc', m, 1.4, q * 10, w, 6, 0.3, '#8f8a81').slab('conc', m, -0.5, q * 9.6, w, 0.9, 0.7, '#7c776e'); for (let i = 0; i < 5; i++) b.slab('matte', m, 2.3 + i * 0.16, q * 9.76, w, 0.07, 0.08, ['#1c1e21', '#22252a', '#5a2a20', '#1c1e21', '#2c3338'][i]); b.slab('metal', m, 0.95, q * 9.3, w, 0.04, 0.04, '#b8a24a'); }
      b.slab('conc', m, 4.4, 0, w, 0.3, 20, '#7d7870'); for (const f of [a, e]) b.slab('conc', f, 1.5, 0, 0.5, 6, 11.4, '#a5a096');
    }
    for (let x = x0; x < x1; x += 9) if (!inStation(x)) { const c = city.at(x); c.box('conc', x, 1.4, 0, 1, 6, 0.9, '#a09b91', null, 0.08); for (const q of [-1, 1]) c.box('glow', x + 4, 2.0, q * 9.7, 1.4, 0.1, 0.08, '#ffe3a8').box('matte', x + 4, 2.08, q * 9.72, 1.6, 0.06, 0.16, '#2b2f33').slab('conc', x, 1.4, q * 9.75, 0.35, 6, 0.4, '#837e76').slab('conc', x, 4.1, q * 5, 0.35, 0.5, 10, '#837e76'); }
  } else {
    for (const s of [-1, 1]) b.slab('conc', mid, -0.95, s * 10.4, len, 1.5, 0.22, '#cfcabf').slab('conc', mid, -0.17, s * 10.4, len, 0.1, 0.4, '#dedacf').slab('conc', mid, -2.3, s * 4.2, len, 1.2, 4.4, '#b5b0a6').slab('conc', mid, -2.0, s * 8, len, 0.5, 5, '#b5b0a6');
    for (let x = x0; x < x1; x += 26) { const c = city.at(x); c.cyl('conc', x, -6.4, 0, 1.15, 1.25, 7.4, '#c2bdb2', 36).add('conc', new THREE.CylinderGeometry(6.2, 1.5, 1.4, 4, 1), x, -3.4, 0, '#b9b4a9', [0, 0, 0], [0.26, 1, 1.05]).slab('matte', x, GROUND + 0.5, 0, 2.7, 1, 2.7, '#e0b020'); }
    for (let x = x0; x < x1; x += 42) if (!inStation(x)) { const c = city.at(x); c.slab('metal', x, 2.4, 0, 0.05, 7.4, 0.3, '#a9b1b5').slab('metal', x, 2.4, -0.14, 0.26, 7.4, 0.04, '#a9b1b5').slab('metal', x, 2.4, 0.14, 0.26, 7.4, 0.04, '#a9b1b5').slab('metal', x, 5.4, 0, 0.1, 0.14, 2 * TRACK + 2, '#a9b1b5'); for (const s of [-1, 1]) c.cyl('metal', x, 4.7, s * TRACK, 0.03, 0.03, 1.3, '#a9b1b5', 8).cyl('gloss', x, 5.1, s * TRACK, 0.09, 0.09, 0.3, '#7a3222', 14); }
    for (const s of [-1, 1]) b.slab('matte', mid, 4.05, s * TRACK, len, 0.02, 0.02, '#26231f').slab('matte', mid, 5.1, s * TRACK, len, 0.02, 0.02, '#26231f');
    // streets, city and landmarks
    const gaps = L.stops.map((st, i) => ({ k: stations[st].landmark, x: i * L.sp + (i % 2 ? 30 : 22), z: i % 2 ? 76 : -76, s: i % 2 ? 1 : -1, w: 48 })).filter((q) => q.k), tl = [];
    b.slab('lawn', mid, GROUND - 0.1, 0, len + 900, 0.2, 700, mood === 'night' ? '#8a8578' : '#d8c6a0').slab('road', mid, GROUND + 0.02, 0, len, 0.1, 30, '#ffffff');
    for (let x = x0; x < x1; x += 9) for (const z of [-6.4, 6.4, -10, 10]) city.at(x).slab('matte', x, GROUND + 0.09, z, 3.6, 0.02, 0.16, '#e4e0d4');
    for (const s of [-1, 1]) {
      b.slab('conc', mid, GROUND + 0.12, s * 16.8, len, 0.25, 3.6, '#d6cdbb'); for (let x = x0; x < x1; x += 4) city.at(x).slab('matte', x, GROUND + 0.16, s * 14.98, 2, 0.24, 0.1, '#e6b21c').slab('matte', x + 2, GROUND + 0.16, s * 14.98, 2, 0.24, 0.1, '#1f2123');
      for (let x = x0; x < x1; x += 30) { const c = city.at(x); c.cyl('metal', x, GROUND + 4, s * 15.4, 0.06, 0.11, 8, '#8d9499', 14).cyl('metal', x, GROUND + 8.1, s * 14.5, 0.04, 0.05, 2, '#8d9499', 10, [s * -1.45, 0, 0]).box('matte', x, GROUND + 8.18, s * 13.5, 0.34, 0.1, 0.8, '#3b4146', null, 0.03).slab(mood === 'day' ? 'matte' : 'glow', x, GROUND + 8.12, s * 13.5, 0.26, 0.04, 0.66, '#ffd59a'); }
    }
    for (let x = x0; x < x1; x += 6 + r() * 7) for (const s of [-1, 1]) if (r() > 0.25) tl.push([x, GROUND, s * (17.6 + r() * 2.6), 6.5 + r() * 4, Math.floor(r() * 2.5)]);
    for (const q of gaps) {
      for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = 27 + r() * 17, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d * 0.62; if (Math.abs(z) > 26 && !(Math.abs(x - q.x) < 22 && Math.abs(z) < Math.abs(q.z))) tl.push([x, GROUND, z, 6 + r() * 5, Math.floor(r() * 3)]); }
      b.cyl('lawn', q.x, GROUND + 0.05, q.z, 42, 42, 0.2, '#e3f0c0', 60).slab('conc', q.x, GROUND + 0.18, q.z - q.s * 20, 8, 0.06, 40, '#e3cfae'); const m = new Builder(outside); marks[q.k](m); const mg = m.build({ cast: false, receive: false }); mg.position.set(q.x, GROUND, q.z); mg.rotation.y = q.s > 0 ? Math.PI : 0; mg.scale.setScalar(1.1); g.add(mg);
    }
    buildings(x0 - 60, x1 + 60, mood, gaps, city); bits.push(...trees(tl, g));
  }
  g.add(b.build({ cast: false })); bits.push(...city.build(g)); g.userData.bits = bits; return g;
}
export function cull(g, cx) { for (const m of g.userData.bits) m.visible = Math.abs(m.userData.x - cx) < (m.userData.r || 480); }

// An airliner that crosses the sky now and then.
export class Plane {
  constructor() {
    const b = new Builder(outside); b.add('matte', new THREE.CapsuleGeometry(1.9, 30, 12, 28), 0, 0, 0, '#f3f3f0', [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) b.box('matte', -2, -0.6, s * 9, 4, 0.3, 17, '#d7dadd', [0, s * -0.45, 0]).cyl('matte', 1, -1.8, s * 6, 1, 0.8, 3.4, '#b9bec2', 12, [0, 0, Math.PI / 2]).box('matte', -15.5, 1, s * 3, 2.4, 0.2, 6, '#d7dadd', [0, s * -0.4, 0]);
    b.box('matte', -15.5, 4, 0, 3.6, 6, 0.3, '#d2232a', [0, 0, 0.4]); this.group = b.build({ cast: false, receive: false }); this.t = 12; this.group.visible = false;
  }
  update(dt, cx, on) { this.t += dt; const p = (this.t % 70) / 26; this.group.visible = on && p < 1; if (this.group.visible) { this.group.position.set(cx - 560 + p * 1120, 95 + p * 70, 210); this.group.rotation.z = 0.09; } }
}
