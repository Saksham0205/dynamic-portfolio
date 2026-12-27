import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, Led, canvasTex, extraInside, extrude, plane, rng, roundRect } from './build.js';
import { Crowd, avatars } from './people.js';
import { lines } from './net.js';
import { stations } from './data.js';

export const CARS = 4, PITCH = 20.7, HALF = (CARS * PITCH) / 2, DOORS = [-7.5, -2.5, 2.5, 7.5];
export const doorXs = [];
for (let k = 0; k < CARS; k++) for (const d of DOORS) doorXs.push((k - (CARS - 1) / 2) * PITCH + d);

const STEEL = '#d5d9db', STEEL2 = '#c3c8cb', INNER = '#eeeee9', DARK = '#15181b', SEAT = '#9fb4be', R = Math.PI / 2;
const PANELS = [[-10, -8.2], [-6.8, -3.2], [-1.8, 1.8], [3.2, 6.8], [8.2, 10]];
const geoCache = {};

// ---------- shared pressed-steel parts ----------
let P;
function parts() {
  if (P) return P;
  const ring = (x, y, w, h, r, t) => { const s = roundRect(x - t, y - t, w + 2 * t, h + 2 * t, r + t); s.holes.push(roundRect(x, y, w, h, r, new THREE.Path())); return s; };
  P = { wall: {}, trim: {}, glass: {} };
  for (const w of [1.8, 3.6]) {
    const win = [w / 2 - (w - 0.44) / 2, 0.98, w - 0.44, 1.02, 0.13], s = new THREE.Shape([[0, -0.14], [w, -0.14], [w, 2.56], [0, 2.56]].map((p) => new THREE.Vector2(...p)));
    s.holes.push(roundRect(...win, new THREE.Path()));
    P.wall[w] = extrude(s, 0.035, 0, 5); P.trim[w] = extrude(ring(win[0] + 0.035, win[1] + 0.035, win[2] - 0.07, win[3] - 0.07, 0.1, 0.05), 0.03, 0.005, 5); P.glass[w] = new THREE.ShapeGeometry(roundRect(...win), 6);
  }
  const leaf = roundRect(0, 0.01, 0.69, 2.06, 0.02); leaf.holes.push(roundRect(0.12, 0.92, 0.45, 0.94, 0.09, new THREE.Path()));
  P.leaf = extrude(leaf, 0.03, 0, 5); P.leafTrim = extrude(ring(0.15, 0.95, 0.39, 0.88, 0.07, 0.035), 0.044, 0, 5); P.leafGlass = new THREE.ShapeGeometry(roundRect(0.12, 0.92, 0.45, 0.94, 0.09), 6);
  // curved roof, drawn in (z, y) and swept along the car
  const sweep = (pts, len) => { const g = extrude(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), len, 0, 8); g.rotateY(-R); g.translate(len / 2, 0, 0); return g; };
  const arc = (w, h, y, n, e) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [-Math.cos(a) * w * 1, y + h * Math.sin(a) ** e]; });
  P.roof = sweep([...arc(1.478, 0.42, 2.54, 22, 0.55)], 20.02);
  P.ceil = sweep([...arc(1.39, 0.16, 2.36, 16, 0.5), ...arc(1.39, 0.2, 2.4, 16, 0.5).reverse()], 19.95);
  P.skirt = sweep([[-1.478, -0.1], [-1.4, -0.62], [1.4, -0.62], [1.478, -0.1]], 19.6);
  // one-piece contoured bench
  const seat = [[0, 0.43], [0.06, 0.455], [0.34, 0.43], [0.42, 0.46], [0.5, 0.9], [0.53, 0.9], [0.47, 0.42], [0.36, 0.385], [0.06, 0.41], [0, 0.4]];
  P.bench = (() => { const g = extrude(new THREE.Shape(seat.map((p) => new THREE.Vector2(...p))), 3.36, 0, 4); g.rotateY(-R); g.translate(1.68, 0, 0); return g; })();
  P.loop = new THREE.TorusGeometry(0.062, 0.011, 5, 14);
  return P;
}

// ---------- moulded nose ----------
const NL = 1.55, NW = 1.474, NH = 1.56, NY = 1.24, SQ = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function nosePoint(u, th) { const ph = u * R, rho = Math.cos(ph) ** 0.42, x = NL * Math.sin(ph) ** 0.75, z = NW * rho * SQ(Math.cos(th), 0.3), y = NY + NH * rho * SQ(Math.sin(th), 0.36); return [x - Math.max(0, y - 0.75) * 0.34 * Math.sin(ph), Math.max(y, -0.55), z]; }
function noseGeo() {
  const g = new THREE.BufferGeometry(), U = 26, V = 72, p = [], uv = [], ix = [];
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const [x, y, z] = nosePoint(Math.min(0.99999, (i / U) ** 0.8), (j / V) * Math.PI * 2); p.push(x, y, z); uv.push((z + 1.5) / 3, (y + 0.6) / 3.6); }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}
const px = (z) => ((z + 1.5) / 3) * 1024, py = (y) => 1024 - ((y + 0.6) / 3.6) * 1024;
function noseTex(col, what) { // painted as seen from the front: 'c' colour, 'm' metal and gloss, 'e' lamps (front or tail)
  return canvasTex(1024, 1024, (x) => {
    const rr = (z0, y0, z1, y1, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(px(z0), py(y1), px(z1) - px(z0), py(y0) - py(y1), r); x.fill(); };
    const gm = (rough, metal) => `rgb(0,${rough},${metal})`, c = what === 'c', m = what === 'm', e = !c && !m;
    x.fillStyle = c ? '#d5d9db' : m ? gm(90, 225) : '#000'; x.fillRect(0, 0, 1024, 1024);
    const body = (z0, y0, z1, y1, r, f, g) => { if (c) rr(z0, y0, z1, y1, r, f); if (m) rr(z0, y0, z1, y1, r, g); };
    body(-1.5, -0.6, 1.5, -0.12, 0, '#1a1d20', gm(150, 0)); body(-1.5, 0.2, 1.5, 0.82, 0, col, gm(45, 0));
    body(-1.26, 0.95, 1.26, 2.6, 90, '#07090b', gm(12, 0)); body(-1.02, -0.02, 1.02, 0.7, 60, '#101316', gm(30, 0));
    if (c) { x.strokeStyle = '#1d2429'; x.lineWidth = 5; x.beginPath(); x.roundRect(px(-1.12), py(2.12), px(1.12) - px(-1.12), py(1.08) - py(2.12), 60); x.stroke(); x.lineWidth = 7; x.beginPath(); x.moveTo(px(-0.1), py(1.1)); x.lineTo(px(0.55), py(1.8)); x.stroke(); }
    for (const s of [-1, 1]) { if (c) { rr(s * 0.72 - 0.22, 0.3, s * 0.72 + 0.22, 0.52, 34, '#3a4046'); rr(s * 0.72 - 0.2, 0.12, s * 0.72 + 0.2, 0.2, 14, '#5d1512'); } if (what === 'front') { rr(s * 0.72 - 0.18, 0.32, s * 0.72 + 0.18, 0.5, 30, '#fff6e0'); } if (what === 'tail') rr(s * 0.72 - 0.2, 0.12, s * 0.72 + 0.2, 0.2, 14, '#ff2a1a'); }
  });
}

// Built facing +x with the platform on the +z side. The train in the other direction is the same shell turned round.
function shell(line) {
  const col = lines[line].color, b = new Builder(), next = (() => { let i = line.length; return () => (i = (i + 4) % avatars.length); })(), leaves = { left: new Builder(), right: new Builder(), shut: new Builder() }, r = rng(line.length * 31 + 7), g = parts(), people = [];
  for (let k = 0; k < CARS; k++) {
    const cx = (k - (CARS - 1) / 2) * PITCH, set = (x = 0, z = 0, ry = 0) => b.at(cx + x, 0, z, ry); set();
    b.box('matte', 0, -0.06, 0, 20, 0.12, 2.86, '#6d7880').slab('matte', 0, 0.003, 0, 20, 0.004, 0.86, '#7d8990');
    b.add('matte', g.skirt, 0, 0, 0, DARK).add('metal', g.roof, 0, 0, 0, STEEL).add('matte', g.ceil, 0, 0, 0, INNER);
    for (const x of [-6, 6]) { b.box('matte', x, 3.02, 0, 4.2, 0.2, 1.9, '#b9bfc2', null, 0.06); for (const q of [-1.1, 0, 1.1]) b.cyl('matte', x + q, 3.13, 0, 0.4, 0.4, 0.03, '#3b4145', 20); }
    for (const x of [-7, 7]) { b.box('matte', x, -0.78, 0, 3, 0.3, 2, '#1c2024', null, 0.05); for (const w of [-1.05, 1.05]) for (const z of [-0.76, 0.76]) b.cyl('metal', x + w, -0.72, z, 0.42, 0.42, 0.11, '#8b8f92', 28, [R, 0, 0]).cyl('matte', x + w, -0.72, z * 1.12, 0.14, 0.14, 0.12, '#2a2e32', 14, [R, 0, 0]); }
    for (const z of [-0.62, 0.62]) b.box('glow', 0, 2.5, z, 19, 0.03, 0.13, '#fff9ec').box('matte', 0, 2.512, z, 19.1, 0.03, 0.22, '#d8dad6');
    b.box('metal', 0, 2.53, 0, 19.2, 0.025, 0.5, '#c9cdcf'); for (let x = -9; x < 9.5; x += 0.5) b.slab('matte', x, 2.515, 0, 0.3, 0.004, 0.36, '#565c60');
    for (const s of [-1, 1]) {
      const face = (a, w, z) => (s > 0 ? set(a, z) : set(a + w, z, Math.PI)); // local x along the wall, +z outward
      for (const [a, e] of PANELS) {
        const w = +(e - a).toFixed(1), m = (a + e) / 2;
        face(a, w, s * 1.44); b.add('metal', g.wall[w], 0, 0, 0, STEEL).add('matte', g.trim[w], 0, 0, 0.02, '#0c0e10').add('glass', g.glass[w], 0, 0, 0.018, '#24343b');
        b.box('gloss', w / 2, 0.64, 0.045, w - 0.01, 0.3, 0.012, col, null, 0.004).box('gloss', w / 2, 2.2, 0.045, w - 0.01, 0.08, 0.012, col, null, 0.004).box('metal', w / 2, 0.16, 0.044, w - 0.01, 0.02, 0.014, STEEL2).box('metal', w / 2, 0.26, 0.044, w - 0.01, 0.02, 0.014, STEEL2);
        face(a, w, s * 1.392); b.add('matte', g.wall[w], 0, 0, 0, INNER).add('matte', g.trim[w], 0, 0, -0.012, '#c9ccca'); set();
        b.box('matte', m, 2.3, s * 1.36, w - 0.1, 0.26, 0.03, '#dfe3e2', [s * 0.18, 0, 0]);
        if (w < 3) { b.box('metal', m, 0.5, s * 1.3, 1.1, 0.06, 0.12, STEEL2); continue; }
        b.at(cx + m, 0, s * 0.86, s > 0 ? 0 : Math.PI); b.add('metal', g.bench, 0, 0, 0, SEAT).box('matte', 0, 0.2, 0.4, 3.1, 0.38, 0.2, '#8d969b', null, 0.03);
        for (let i = 1; i < 7; i++) b.slab('matte', -1.68 + i * 0.48, 0.445, 0.2, 0.012, 0.03, 0.38, '#6c7a82');
        set();
        for (const p of [a + 0.06, e - 0.06]) { b.cyl('chrome', p, 1.24, s * 0.9, 0.019, 0.019, 2.46, '#e3e6e8', 14); b.box('glass', p, 1.05, s * 1.15, 0.014, 0.95, 0.46, '#d7eef2', null, 0.003).box('chrome', p, 1.53, s * 1.15, 0.024, 0.02, 0.46, '#e3e6e8'); }
        b.cyl('chrome', m, 1.98, s * 0.9, 0.018, 0.018, w - 0.1, '#e3e6e8', 12, [0, 0, R]);
        for (const o of [-1.35, -0.8, -0.27, 0.27, 0.8, 1.35]) b.box('matte', m + o, 1.88, s * 0.9, 0.03, 0.2, 0.008, '#2b2f33').add('matte', g.loop, m + o, 1.725, s * 0.9, '#e8b21a', [0, 0.3 * (r() - 0.5), 0]);
        for (let i = 0; i < 7; i++) if (r() < 0.3) people.push({ a: next(), pose: 'sit', t: r() < 0.5 ? 1 : 5, x: cx + a + 0.36 + i * 0.48, y: 0.0, z: s * 1.13, ry: s > 0 ? Math.PI : 0, car: k, s: 0.98 });
      }
      for (const d of DOORS) {
        set(); b.box('metal', d, 2.33, s * 1.458, 1.44, 0.46, 0.04, STEEL).box('gloss', d, 2.2, s * 1.485, 1.42, 0.08, 0.012, col, null, 0.004).box('gloss', d, 2.28, s * 1.385, 1.46, 0.4, 0.05, '#1f2529', null, 0.02).box('chrome', d, 0.0, s * 1.42, 1.4, 0.02, 0.16, '#d8dcde').slab('matte', d, 0.012, s * 1.25, 1.4, 0.004, 0.16, '#e3ac10');
        for (const q of [-0.72, 0.72]) b.box('matte', d + q, 1.04, s * 1.43, 0.035, 2.1, 0.1, '#23282c');
        for (const h of [-1, 1]) {
          const t = leaves[s > 0 ? (h < 0 ? 'left' : 'right') : 'shut'], x0 = d + (h < 0 ? -0.695 : 0.005);
          if (s > 0) t.at(cx + x0, 0, 1.425); else t.at(cx + x0 + 0.69, 0, -1.425, Math.PI);
          t.add('metal', g.leaf, 0, 0, 0, STEEL2).add('matte', g.leafTrim, 0, 0, -0.006, '#0c0e10').add('glass', g.leafGlass, 0, 0, 0.018, '#24343b').box('gloss', 0.345, 0.64, 0.04, 0.67, 0.3, 0.01, col, null, 0.003);
          t.at(cx); t.box('matte', d + h * 0.012, 1.04, s * 1.44, 0.02, 2.05, 0.045, '#0c0e10');
        }
      }
    }
    set(); for (const d of DOORS) for (const q of [0]) b.cyl('chrome', d + q, 1.24, 0, 0.02, 0.02, 2.48, '#e3e6e8', 14);
    for (const x of [-10, 10]) { // gangways and cab bulkheads
      const q = Math.sign(x), end = (k === 0 && x < 0) || (k === CARS - 1 && x > 0);
      if (end) b.box('matte', x - q * 0.04, 1.2, 0, 0.08, 2.6, 2.78, INNER).box('metal', x - q * 0.1, 1.03, 0, 0.04, 2.06, 0.8, STEEL2).box('gloss', x - q * 0.125, 1.5, 0, 0.02, 0.7, 0.42, '#14191d');
      else { for (const s of [-1, 1]) b.box('matte', x, 1.2, s * 1.04, 0.08, 2.6, 0.72, INNER); b.box('matte', x, 2.27, 0, 0.08, 0.5, 1.4, INNER); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.box('matte', x + q * (0.06 + i * 0.09), 1.1, s * 0.72, 0.05, 2.3, 0.09, '#2a2e32', null, 0.02).box('matte', x + q * (0.06 + i * 0.09), 2.2, 0, 0.05, 0.09, 1.5, '#2a2e32', null, 0.02).box('matte', x + q * (0.06 + i * 0.09), 1.1, s * 1.25, 0.05, 2.7, 0.2, '#23272a', null, 0.02); b.box('metal', x + q * 0.18, 0, 0, 0.42, 0.03, 1.36, STEEL2); }
    }
    for (let i = 0; i < 5; i++) { const x = [-5, -4.2, 0.4, 5, 9][i] + (r() - 0.5), z = (r() < 0.5 ? 1 : -1) * 0.52; if (DOORS.some((d) => Math.abs(d - x) < 1.2) || r() < 0.25) continue; people.push({ a: next(), pose: r() < 0.5 ? 'phone' : 'idle', t: 2, x: cx + x, y: 0.01, z, ry: z > 0 ? (r() - 0.5) : Math.PI + r() - 0.5, car: k }); }
  }
  return { body: b, ...leaves, people };
}

// Strip map above every other door, with the current stop picked out.
function paintStrip(x, line, cur) {
  const L = lines[line], n = L.stops.length; x.fillStyle = '#f7f7f2'; x.fillRect(0, 0, 1024, 128); x.fillStyle = L.color; x.fillRect(90, 78, 844, 12);
  L.stops.forEach((s, i) => {
    const q = 90 + (844 * i) / (n - 1); x.beginPath(); x.arc(q, 84, i === cur ? 19 : 13, 0, 7); x.fillStyle = i === cur ? '#d3141c' : '#fff'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#1b1f24'; x.stroke();
    x.fillStyle = '#1b1f24'; x.textAlign = i === 0 ? 'left' : i === n - 1 ? 'right' : 'center'; x.font = `600 ${n > 4 ? 26 : 30}px Mukta`; x.fillText(stations[s].name, i === 0 ? 16 : i === n - 1 ? 1008 : q, 46);
  });
}

export class Train {
  constructor(line, dir) {
    const G = (geoCache[line] ||= (() => {
      const s = shell(line), col = lines[line].color, map = noseTex(col, 'c'), mr = noseTex(col, 'm'); mr.colorSpace = THREE.NoColorSpace;
      const nose = (w) => { const m = new THREE.MeshStandardMaterial({ map, roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1, emissiveMap: noseTex(col, w), emissive: '#ffffff', emissiveIntensity: w === 'front' ? 5 : 3 }); extraInside.push(m); return m; };
      return { body: s.body.build(), left: s.left.build(), right: s.right.build(), shut: s.shut.build(), nose: noseGeo(), front: nose('front'), tail: nose('tail'), crowd: new Crowd(s.people, 1) };
    })());
    this.line = line; this.dir = dir; this.group = new THREE.Group(); this.left = G.left.clone(); this.right = G.right.clone(); this.crowd = G.crowd.clone();
    this.group.add(G.body.clone(), this.left, this.right, G.shut.clone(), this.crowd.group);
    this.group.rotation.y = dir > 0 ? 0 : Math.PI;
    for (const e of [1, -1]) { const m = new THREE.Mesh(G.nose, e > 0 ? G.front : G.tail); m.position.x = e * (HALF - 0.36); m.rotation.y = e > 0 ? 0 : Math.PI; m.castShadow = true; this.group.add(m); }
    this.led = new Led(112, 18); this.front = new Led(84, 18); this.strip = canvasTex(1024, 128, (x) => paintStrip(x, line, -1));
    const mk = (t, g) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(g, g, g) }), o = new THREE.Object3D();
    const a = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.05, 0.17), mk(this.led.tex, 1.2), CARS * 4), c = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.36, 0.17), mk(this.strip, 0.84), CARS * 4); let i = 0, j = 0;
    doorXs.forEach((x, n) => { for (const s of [-1, 1]) { o.position.set(x, 2.28, s * 1.356); o.rotation.y = s > 0 ? Math.PI : 0; o.updateMatrix(); if ((n + (s > 0 ? 1 : 0)) % 2) a.setMatrixAt(i++, o.matrix); else c.setMatrixAt(j++, o.matrix); } });
    a.frustumCulled = c.frustumCulled = false; this.group.add(a, c);
    for (const e of [1, -1]) { const p = plane(this.front.tex, 1.5, 0.32, 1.3); p.rotation.order = 'YXZ'; p.position.set(e * (HALF - 0.36 + 1.05), 2.32, 0); p.rotation.y = e * R; p.rotation.x = -0.5; this.group.add(p); }
    Object.assign(this, { x: 0, v: 0, a: 0, door: 0, doorTarget: 0 }); this.group.visible = false;
  }
  mark(i) { paintStrip(this.strip.ctx, this.line, i); this.strip.needsUpdate = true; }
  update(dt) {
    this.door += Math.sign(this.doorTarget - this.door) * Math.min(Math.abs(this.doorTarget - this.door), dt / 1.4);
    const e = this.door * this.door * (3 - 2 * this.door) * 0.67; this.left.position.x = -e; this.right.position.x = e; this.group.position.x = this.x; this.led.tick(dt);
  }
}
