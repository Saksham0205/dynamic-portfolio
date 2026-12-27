import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Builder, Led, canvasTex, extraInside, extrude, floorMat, plane, rng, roundRect } from './build.js';
import { Crowd, avatars } from './people.js';
import { lines, linesAt } from './net.js';
import { stations } from './data.js';

export const TRACK = 7.6, STOPX = 8, LANES = [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75];
const INK = '#1b1f24', R = Math.PI / 2;

function wrap(x, text, w) {
  const out = []; let l = '';
  for (const t of text.split(' ')) { const n = l ? l + ' ' + t : t; if (x.measureText(n).width > w && l) { out.push(l); l = t; } else l = n; }
  if (l) out.push(l);
  return out;
}
const imgCache = {};
const load = (src) => (imgCache[src] ||= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }));

// Draws one information board. W and H are canvas pixels.
export function paintBoard(x, W, H, st, b, line, mural, imgs) {
  const L = lines[line], P = W * 0.05, fg = mural ? L.ink : INK;
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = mural ? L.color : '#fbfbf8'; x.fillRect(0, 0, W, H);
  let y, tw = W - P * 2;
  if (mural) { // station name plate across the top, like the real signs
    x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, W, H * 0.27);
    x.fillStyle = INK; x.font = `700 ${H * 0.15}px Mukta`; x.fillText(st.name, P, H * 0.185);
    x.textAlign = 'right'; x.font = `600 ${H * 0.14}px Mukta`; x.fillText(st.hi, W - P, H * 0.185);
    x.textAlign = 'left'; y = H * 0.33;
  } else { x.fillStyle = L.color; x.fillRect(0, 0, W, H * 0.045); y = H * 0.1; }
  if (imgs?.length) {
    const h = H * 0.84, gap = 14, ws = imgs.map((i) => (i.width / i.height) * h), sum = ws.reduce((a, w) => a + w, 0);
    const k = Math.min(1, (W * 0.58 - gap * (imgs.length - 1)) / sum);
    let px = W - P * 0.6 - sum * k - gap * (imgs.length - 1);
    tw = px - P * 1.8;
    imgs.forEach((im, n) => { const w = ws[n] * k, hh = h * k; x.drawImage(im, px, H * 0.045 + (H * 0.955 - hh) / 2, w, hh); px += w + gap; });
  }
  x.fillStyle = fg;
  let fs = H * (mural ? 0.135 : 0.125), tl;
  for (;;) { x.font = `800 ${fs}px Mukta`; tl = wrap(x, b.title, tw); if (fs < 20 || (tl.length <= (imgs ? 3 : 2) && tl.every((t) => x.measureText(t).width <= tw))) break; fs *= 0.92; }
  for (const t of tl) { y += fs; x.fillText(t, P, y); y += fs * 0.04; }
  if (b.meta) { const s = H * 0.062; y += H * 0.025; x.font = `500 ${s}px Mukta`; for (const t of wrap(x, b.meta, tw)) { y += s * 1.35; x.fillText(t, P, y); } }
  if (b.stats) {
    const n = b.stats.length, cols = n === 4 ? 2 : n, cw = tw / cols, big = H * (n === 4 ? 0.2 : 0.3);
    y += H * 0.03;
    b.stats.forEach(([v, l], i) => {
      const cx = P + (i % cols) * cw, cy = y + Math.floor(i / cols) * (big + H * 0.11) + big * 0.86;
      x.font = `800 ${big}px Mukta`; x.fillText(v, cx, cy);
      x.font = `500 ${H * 0.056}px Mukta`; wrap(x, l, cw * 0.92).slice(0, 2).forEach((t, q) => x.fillText(t, cx, cy + H * 0.075 + q * H * 0.064));
    });
    y += Math.ceil(n / cols) * (big + H * 0.11) + H * 0.04;
  }
  if (b.steps) {
    const s = H * 0.046, n = b.steps.length, sw = tw / n, sy = H * 0.84;
    x.font = `600 ${s}px Mukta`; x.fillStyle = L.color; x.fillRect(P + sw * 0.5, sy - 4, tw - sw, 9); x.textAlign = 'center';
    b.steps.forEach((t, i) => {
      const cx = P + sw * (i + 0.5);
      x.beginPath(); x.arc(cx, sy, 13, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 6; x.strokeStyle = INK; x.stroke();
      x.fillStyle = INK; x.fillText(t, cx, sy + H * 0.1);
    });
    x.textAlign = 'left';
  }
  if (b.body) {
    const room = H * (b.steps ? 0.78 : 0.95) - y - H * 0.02 - (b.tags ? H * 0.2 : 0); let s = H * (mural ? 0.078 : b.stats || imgs || b.tags ? 0.072 : 0.098), ls;
    for (;;) { x.font = `500 ${s}px Mukta`; ls = wrap(x, b.body, tw); if (ls.length * s * 1.36 <= room || s < 14) break; s *= 0.94; }
    y += H * 0.02; x.fillStyle = fg;
    for (const t of ls) { y += s * 1.36; x.fillText(t, P, y); }
    y += H * 0.02;
  }
  if (b.tags && !(imgs && b.body)) {
    const s = H * (b.body || imgs || mural ? 0.056 : 0.074); x.font = `600 ${s}px Mukta`; let px = P; y += H * 0.05;
    for (const t of b.tags) {
      const w = x.measureText(t).width + s * 1.1;
      if (px + w > P + tw && px > P) { px = P; y += s * 1.95; }
      if (y + s * 1.6 > H) break;
      x.lineWidth = 3; x.strokeStyle = fg; x.strokeRect(px, y, w, s * 1.6); x.fillStyle = fg; x.fillText(t, px + s * 0.55, y + s * 1.14); px += w + s * 0.5;
    }
  }
}

// The big wall at the end of each hall: the whole station at a glance.
function paintMural(x, W, H, st, line) {
  const L = lines[line], b = st.brief, P = W * 0.045; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, W, H); x.fillStyle = L.color; x.fillRect(0, 0, W, H * 0.4);
  x.fillStyle = L.ink; let fs = H * 0.17; do { x.font = `800 ${fs}px Mukta`; fs *= 0.95; } while (x.measureText(b.org).width > W * 0.6); x.fillText(b.org, P, H * 0.2);
  x.font = `600 ${H * 0.075}px Mukta`; x.fillText(b.role, P, H * 0.325); x.textAlign = 'right'; x.font = `700 ${H * 0.07}px Mukta`; x.fillText(b.kind, W - P, H * 0.165); if (b.when) x.fillText(b.when, W - P, H * 0.325); x.textAlign = 'left';
  x.fillStyle = INK; x.font = `600 ${H * 0.066}px Mukta`; let y = H * 0.52; for (const t of wrap(x, b.sum, W - P * 2).slice(0, 2)) { x.fillText(t, P, y); y += H * 0.085; }
  const d = b.did.slice(0, 3), cw = (W - P * 2) / d.length; y += H * 0.07; x.fillStyle = L.color; x.fillRect(P, y - H * 0.075, W - P * 2, H * 0.014); x.fillStyle = INK;
  d.forEach(([h, t], i) => { const X = P + i * cw; let q = y + H * 0.045; x.font = `800 ${H * 0.064}px Mukta`; for (const l of wrap(x, h, cw * 0.9)) { x.fillText(l, X, q); q += H * 0.07; } x.font = `500 ${H * 0.047}px Mukta`; for (const l of wrap(x, t, cw * 0.9).slice(0, 4)) { x.fillText(l, X, q); q += H * 0.058; } });
}

// ---------- floors ----------
const tactTex = canvasTex(128, 128, (x) => {
  x.fillStyle = '#d9a514'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const X = 16 + i * 32, Y = 16 + j * 32, g = x.createRadialGradient(X - 3, Y - 4, 1, X, Y, 11); g.addColorStop(0, '#ffd75a'); g.addColorStop(0.7, '#e2ad18'); g.addColorStop(1, '#8f6a08'); x.fillStyle = g; x.beginPath(); x.arc(X, Y, 11, 0, 7); x.fill(); }
  x.strokeStyle = '#8f6d10'; x.lineWidth = 2; x.strokeRect(0, 0, 128, 128);
});
tactTex.wrapS = tactTex.wrapT = THREE.RepeatWrapping;
const tactMat = new THREE.MeshStandardMaterial({ map: tactTex, bumpMap: tactTex, bumpScale: 1.5, roughness: 0.55 }); extraInside.push(tactMat);
function slab(mat, x0, x1, z0, z1, y, scale) {
  const w = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(w, d); g.rotateX(-R);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / scale, (uv.getY(i) * d) / scale);
  const m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; return m;
}

// Overhead wayfinding sign: arrow straight ahead, English over Hindi.
function sign(x, w, h, line, main, sub) {
  x.fillStyle = INK; x.fillRect(0, 0, w, h); x.fillStyle = lines[line].color; x.fillRect(0, h - 14, w, 14);
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = `700 ${h * 0.4}px Mukta`; x.fillText(main, h, h * 0.32);
  x.font = `500 ${h * 0.3}px Mukta`; x.fillText(sub, h, h * 0.7);
  x.translate(h * 0.5, h * 0.46); x.lineWidth = h * 0.09; x.strokeStyle = '#fff';
  x.beginPath(); x.moveTo(0, h * 0.27); x.lineTo(0, -h * 0.25); x.moveTo(-h * 0.2, -h * 0.03); x.lineTo(0, -h * 0.25); x.lineTo(h * 0.2, -h * 0.03); x.stroke();
}

// Scanned props (Poly Haven, CC0), merged so each is one or two draws per station.
const props = {};
export async function loadProps() {
  const l = new GLTFLoader();
  await Promise.all(['potted_plant_02', 'korean_fire_extinguisher_01', 'security_camera_02'].map((n) => l.loadAsync(`props/${n}.glb`).then((g) => { g.scene.updateMatrixWorld(true); props[n] = []; g.scene.traverse((m) => { if (m.isMesh) { const q = m.geometry.clone().applyMatrix4(m.matrixWorld); if (m.material.transparent) { m.material.transparent = false; m.material.alphaTest = 0.4; } extraInside.push(m.material); props[n].push([q, m.material]); } }); }).catch(() => {})));
}
function prop(g, n, list) { // list: [x, y, z, ry, scale]
  const o = new THREE.Object3D();
  for (const [q, mat] of props[n] || []) { const m = new THREE.InstancedMesh(q, mat, list.length); list.forEach(([x, y, z, ry = 0, s = 1], i) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; g.add(m); }
}

const G = {};
const once = (k, f) => (G[k] ||= f());
// three-seat perforated steel bench, profile swept along x
const seatGeo = () => once('seat', () => { const s = new THREE.Shape([[-0.24, 0.45], [-0.2, 0.47], [0.1, 0.44], [0.2, 0.47], [0.32, 0.86], [0.35, 0.86], [0.24, 0.44], [0.12, 0.405], [-0.24, 0.43]].map((p) => new THREE.Vector2(...p))), g = extrude(s, 0.6, 0.01); g.rotateY(-R); g.translate(0.3, 0, 0); return g; });
const gateGeo = () => once('gate', () => { const g = extrude(roundRect(-0.92, 0.06, 1.84, 0.94, 0.16), 0.2, 0.02, 8); g.translate(0, 0, -0.1); return g; });

// Local layout along x: hall -30..0, card gates at 0, platform 0..49, interchange passage at 49.
export class Station {
  constructor(line, idx) {
    const L = lines[line];
    Object.assign(this, { line, idx, id: L.stops[idx], st: stations[L.stops[idx]], x: idx * L.sp, under: L.mood === 'under', click: [], boards: [], active: false });
    const g = (this.group = new THREE.Group()); g.position.x = this.x;
    const b = new Builder(), r = rng(idx * 91 + line.length * 13 + 3), col = L.color, u = this.under;

    b.slab('conc', 8, -0.66, 0, 84, 1.28, 11.9, '#b9b5ac');
    for (const z of [-5.93, 5.93]) b.box('conc', 8, -0.05, z, 84, 0.12, 0.22, '#f4f3ee');
    g.add(slab(floorMat, -34, 50, -5.84, 5.84, 0.011, 2.4));
    for (const z of [-5.15, 5.15]) g.add(slab(tactMat, 1, 49, z - 0.2, z + 0.2, 0.017, 0.4));
    g.add(slab(tactMat, 1.5, 49, -0.2, 0.2, 0.017, 0.4));
    for (const z of [-5.5, 5.5]) b.slab('matte', 25, 0.013, z, 48, 0.006, 0.08, '#f3f3ee');

    // hall side walls: steel frame, glass, lit fascia
    for (const s of [-1, 1]) {
      b.box('metal', -16, 0.3, s * 5.9, 32, 0.6, 0.14, '#b4babd').box('matte', -16, 0.07, s * 5.8, 32, 0.14, 0.1, '#2a2f34').box('metal', -16, 4.0, s * 5.9, 32, 0.2, 0.24, '#b4babd').box('gloss', -16, 3.64, s * 5.9, 32, 0.48, 0.12, col).box('glow', -16, 3.36, s * 5.82, 31.6, 0.03, 0.05, '#fff3dc');
      for (let x = -32; x <= 0; x += 2) b.box('metal', x, 2, s * 5.9, 0.09, 3.9, 0.16, '#b4babd');
      b.slab('glass', -16, 2, s * 5.9, 32, 2.8, 0.02, '#9fc3c9'); b.box('metal', -16, 1.05, s * 5.79, 32, 0.045, 0.045, '#d5dadd');
      b.box('glass', 0, 0.75, s * 4.75, 0.02, 1.3, 2.1, '#cfe6ea').box('chrome', 0, 1.43, s * 4.75, 0.05, 0.05, 2.2, '#dfe3e5'); for (const q of [-1.05, 0, 1.05]) b.cyl('chrome', 0, 0.72, s * 4.75 + q, 0.03, 0.03, 1.44, '#dfe3e5', 14);
    }
    b.slab('wall', -31.4, 2.1, 0, 1.2, 4.8, 12, '#f4f1ea'); b.box('gloss', -30.76, 0.12, 0, 0.1, 0.24, 11.6, '#3a4046');
    for (const z of [-5.46, 5.46]) b.box('metal', -30.74, 2.1, z, 0.08, 4.4, 0.5, '#c3c9cc');
    this.gates(b);

    // ticket machine
    b.box('gloss', -2, 1.0, 5.4, 1.0, 1.96, 0.56, col, null, 0.06).box('metal', -2, 0.06, 5.4, 1.06, 0.12, 0.62, '#6f777c').box('matte', -2, 1.42, 5.11, 0.84, 0.64, 0.04, '#0c0f12', null, 0.015).box('metal', -2, 0.78, 5.1, 0.5, 0.14, 0.06, '#3b4248').box('matte', -2.28, 1.0, 5.1, 0.1, 0.05, 0.03, '#0a0a0a').box('glow', -1.74, 1.0, 5.11, 0.12, 0.07, 0.02, '#2c8a4a').box('gloss', -2, 1.9, 5.1, 0.9, 0.12, 0.04, '#ffffff');
    const avm = plane(canvasTex(512, 380, (x) => { x.fillStyle = '#0d2c52'; x.fillRect(0, 0, 512, 380); x.fillStyle = '#fff'; x.font = '700 76px Mukta'; x.textAlign = 'center'; x.fillText('Recharge', 256, 112); x.font = '600 56px Mukta'; x.fillText('रिचार्ज', 256, 196); x.fillStyle = '#ffc20e'; x.beginPath(); x.roundRect(96, 248, 320, 96, 12); x.fill(); x.fillStyle = INK; x.font = '800 68px Mukta'; x.fillText('+ ₹100', 256, 320); }), 0.76, 0.56, 0.85);
    avm.position.set(-2, 1.42, 5.085); avm.rotation.y = Math.PI; g.add(avm); this.hit('avm', -2, 1, 5.2, 1.1, 2, 0.9);

    // overhead signs above the gates
    const S = (x, z, ry, ...a) => { const p = plane(canvasTex(1024, 164, (c, W, H) => sign(c, W, H, line, ...a)), 4, 0.64, 0.9); p.position.set(x, 3.05, z); p.rotation.y = ry; g.add(p); };
    b.box('metal', 0, 3.05, 0, 0.14, 0.74, 8.3, '#30373d', null, 0.03); for (const z of [-3, 3]) b.cyl('chrome', 0, 3.9, z, 0.025, 0.025, 1.2, '#c9ced1', 10);
    S(-0.08, -2.05, -R, 'Trains', 'मेट्रो'); S(-0.08, 2.05, -R, 'Tap your card', 'कार्ड टैप करें'); S(0.08, 2.05, R, 'Station hall', 'स्टेशन हॉल'); S(0.08, -2.05, R, 'Tap your card', 'कार्ड टैप करें');

    // platform LED signs, one pair per direction
    this.leds = {};
    for (const d of [1, -1]) {
      const led = (this.leds[d] = new Led(150, 20)), z = -d * 3.4;
      for (const x of [14, 34]) {
        b.box('matte', x, 3.1, z, 0.2, 0.54, 2.94, '#15181b', null, 0.04); for (const q of [-1, 1]) b.cyl('chrome', x, 3.8, z + q, 0.018, 0.018, 1, '#c9ced1', 10);
        for (const e of [1, -1]) { const p = plane(led.tex, 2.7, 0.36, 1.3); p.position.set(x + e * 0.104, 3.1, z); p.rotation.y = e * R; g.add(p); }
      }
    }

    // platform furniture
    const people = [], who = (() => { let i = idx * 3; return () => (i = (i + 4) % avatars.length); })(), put = (pose, x, z, ry, t = r() * 4) => people.push({ a: who(), pose, t, x, z, ry, y: 0.012 });
    for (const x of [14, 34]) {
      for (const s of [-1, 1]) { for (const q of [-0.62, 0, 0.62]) b.at(x + q, 0, s * 0.34, s > 0 ? Math.PI : 0).add('metal', seatGeo(), 0, 0, 0, '#c2c8cb'); b.at(); }
      b.box('metal', x, 0.38, 0, 1.9, 0.06, 0.1, '#868e93'); for (const q of [-0.8, 0.8]) b.cyl('chrome', x + q, 0.2, 0, 0.035, 0.035, 0.38, '#c9ced1', 12).box('metal', x + q, 0.03, 0, 0.08, 0.03, 0.8, '#868e93').box('metal', x + q, 0.38, 0, 0.06, 0.05, 0.75, '#868e93');
      for (const q of [0, 0.5]) b.cyl('metal', x + 1.9 + q, 0.42, 0, 0.19, 0.19, 0.74, '#aab1b5', 28).cyl('matte', x + 1.9 + q, 0.81, 0, 0.195, 0.195, 0.06, q ? '#1f6fb5' : '#2c8a4a', 28).cyl('matte', x + 1.9 + q, 0.845, 0, 0.12, 0.12, 0.01, '#0b0c0d', 20).cyl('matte', x + 1.9 + q, 0.03, 0, 0.2, 0.2, 0.06, '#33383c', 28);
      const s = r() < 0.5 ? 1 : -1; put('sit', x - 0.62 + 0.62 * Math.floor(r() * 3), s * 0.42, s > 0 ? 0 : Math.PI);
    }
    put('phone', 10.5, 4.3, 0.2); put('phone', 24, -4.4, Math.PI + 0.3); put('idle', 19.2, 4.5, -0.3); put('look', 30, -4.2, Math.PI - 0.4); put('phone', 38.5, 4.2, 0.3); put('idle', 43, -4.3, Math.PI);
    const tx = 26.5 + r() * 2; put('talk', tx, 3.5, R); put('listen', tx + 1.05, 3.5, -R);
    people.push({ a: -1, pose: 'look', t: 1, x: -2.5, z: -4.5, ry: -R - 0.3, y: 0.012 });
    this.people = people; this.crowd = new Crowd(people, 1); g.add(this.crowd.group);
    prop(g, 'potted_plant_02', [[-29.6, 0.01, -4.9, 0, 1.25], [-29.6, 0.01, 4.9, 2, 1.25], [-3.4, 0.01, 5.1, 1, 1], [47.9, 0.01, 4.8, 2, 1.2], [47.9, 0.01, -4.8, 0, 1.2]]);
    prop(g, 'korean_fire_extinguisher_01', [[-0.55, 0.01, -5.5, 0], [9, 0.01, 0, R], [39.4, 0.01, 0, -R]]);
    prop(g, 'security_camera_02', [[-29.9, 3.9, 3.9, 2.3, 1.3], [1.1, 3.35, -4.3, R, 1.3], [1.1, 3.35, 4.3, R, 1.3]]);

    // outer walls with station name boards
    const nameTex = canvasTex(1024, 168, (x, W, H) => {
      x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, W, H); x.fillStyle = col; x.fillRect(0, H - 34, W, 34); x.fillStyle = INK; x.textBaseline = 'middle';
      x.font = '700 84px Mukta'; x.fillText(this.st.name, 34, 72, 540); x.textAlign = 'right'; x.font = '600 78px Mukta'; x.fillText(this.st.hi, W - 34, 72, 400);
    });
    for (const s of [-1, 1]) for (const x of [-20, 0, 20, 40]) { const y = u ? 1.9 : 1.95; b.box('metal', x, y, s * 9.9, 5.6, 1.06, 0.1, '#30373d', null, 0.03); const p = plane(nameTex, 5.4, 0.886, 0.84); p.position.set(x, y, s * 9.845); p.rotation.y = s > 0 ? Math.PI : 0; g.add(p); if (!u) for (const q of [-2, 2]) b.box('metal', x + q, 1.4, s * 9.98, 0.08, 1.9, 0.08, '#70787d'); }
    b.slab('wall', 50, 2.1, 0, 0.4, 4.8, 12, '#f4f1ea');
    const end = plane(nameTex, 7, 1.15, 0.84); end.position.set(49.75, 3.45, 0); end.rotation.y = -R; g.add(end);

    if (u) this.vault(b, col); else this.roof(b, col);

    // interchange passage at the far end of the platform
    const other = (this.portals = linesAt(this.id).filter((l) => l !== line));
    other.forEach((l, i) => {
      const z = other.length > 1 ? (i ? 2.6 : -2.6) : 0, O = lines[l];
      b.box('gloss', 49.6, 1.4, z, 0.5, 2.8, 3.1, O.color, null, 0.05).box('glow', 49.33, 2.74, z, 0.03, 0.05, 2.9, '#fff3dc');
      const p = plane(canvasTex(512, 456, (x, W, H) => { x.fillStyle = O.color; x.fillRect(0, 0, W, H); x.fillStyle = O.ink; x.textAlign = 'center'; x.font = '800 74px Mukta'; x.fillText(O.name, W / 2, 150, 480); x.font = '600 62px Mukta'; x.fillText(O.hi, W / 2, 242, 480); x.font = '600 50px Mukta'; x.fillText('Change here', W / 2, 360); }), 2.8, 2.49);
      p.position.set(49.32, 1.4, z); p.rotation.y = -R; g.add(p); this.hit('portal', 49.2, 1.3, z, 1, 2.8, 3, { to: l, z });
    });

    // boards: mural on the end wall, the rest along both sides
    const rest = this.st.boards.slice(1), per = Math.ceil(rest.length / 2);
    this.slot(b, 0, -30.62, 2.2, 0, 10.4, 4.0, R);
    rest.forEach((_, i) => {
      const left = i % 2 === 0, count = left ? per : rest.length - per, step = Math.min(7.4, 25 / Math.max(count, 1)), w = Math.min(5.6, step - 0.7), x = -7.2 - Math.floor(i / 2) * step;
      this.slot(b, i + 1, x, 1.98, left ? -5.7 : 5.7, w, w * 0.56, left ? 0 : Math.PI);
    });
    b.at(); g.add(b.build());
  }

  gates(b) {
    const g = this.group; this.flaps = []; this.lamps = [];
    for (let i = 0; i <= LANES.length; i++) {
      const z = -3.3 + i * 1.1;
      b.add('metal', gateGeo(), 0, 0, z, '#cfd4d7').box('gloss', 0, 1.025, z, 1.5, 0.03, 0.2, '#14181c', null, 0.012).box('matte', 0, 0.04, z, 1.6, 0.08, 0.16, '#24292d').box('matte', 0, 0.5, z, 0.14, 0.86, 0.27, '#1b2024', null, 0.02);
      for (const e of [-1, 1]) b.box('glow', e * 0.5, 1.044, z, 0.26, 0.006, 0.17, '#1c6fd6', null, 0.002).box('glow', e * 0.5, 1.05, z, 0.15, 0.004, 0.018, '#ffffff', null, 0.001).box('glow', e * 0.5, 1.05, z, 0.018, 0.004, 0.11, '#ffffff', null, 0.001).box('matte', e * 0.5, 0.45, z, 0.5, 0.5, 0.262, '#b3b9bc', null, 0.02);
    }
    const flapMat = once('flap', () => { const m = new THREE.MeshStandardMaterial({ color: '#e2391f', roughness: 0.15, transparent: true, opacity: 0.82 }); extraInside.push(m); return m; }), flapGeo = once('flapg', () => { const q = extrude(roundRect(-0.21, -0.31, 0.42, 0.62, 0.09), 0.02, 0.006); q.rotateY(R); q.translate(-0.01, 0, 0); return q; }), lampGeo = once('lamp', () => new THREE.BoxGeometry(0.02, 0.12, 0.14));
    LANES.forEach((z) => {
      const pair = [-1, 1].map((s) => { const m = new THREE.Mesh(flapGeo, flapMat); m.position.set(0, 0.66, z + s * 0.21); m.userData.s = s; m.castShadow = true; g.add(m); return m; });
      this.flaps.push({ z, pair, t: 0, target: 0 });
      const lm = new THREE.MeshBasicMaterial({ color: '#16c45a' });
      for (const e of [-1, 1]) { const m = new THREE.Mesh(lampGeo, lm); m.position.set(e * 0.945, 0.78, z + 0.55); g.add(m); }
      this.lamps.push(lm);
    });
    this.hit('gate', 0, 0.8, 0, 2, 1.6, 7);
  }

  // Underground: tiled trackside walls, coffered ceiling with light slots, steel-clad columns.
  vault(b, col) {
    for (const s of [-1, 1]) {
      b.slab('wall', 8, 1.6, s * 10.05, 88, 5.8, 0.2, '#f6f4ee').box('gloss', 8, 3.32, s * 9.92, 88, 0.5, 0.1, col).box('glow', 8, 3.6, s * 9.88, 88, 0.04, 0.06, '#fff0d6').box('gloss', 8, 0.2, s * 9.92, 88, 1.6, 0.08, '#454b53');
      for (let x = -34; x < 52; x += 2) b.box('metal', x, 2, s * 9.93, 0.025, 2.1, 0.06, '#a9adae');
      for (let i = 0; i < 4; i++) b.slab('matte', 8, -0.2 - i * 0.22, s * 9.86, 88, 0.05, 0.05, '#17191b');
      b.slab('wall', 8, 4.1, s * 7.6, 88, 0.16, 5, '#f0eee8'); b.slab('wall', 8, 4.42, s * 5.15, 88, 0.6, 0.12, '#f0eee8');
    }
    b.slab('wall', 8, 4.76, 0, 88, 0.16, 10.4, '#f5f3ee');
    for (let x = -32; x < 50; x += 4) b.box('wall', x, 4.56, 0, 0.5, 0.3, 10.2, '#eceae4');
    for (const z of [-3.2, 0, 3.2]) for (let x = -30; x < 50; x += 4) b.box('metal', x, 4.64, z, 2.9, 0.08, 0.44, '#d3d6d6').box('glow', x, 4.59, z, 2.7, 0.03, 0.3, '#fffaf2');
    for (const s of [-1, 1]) b.box('glow', 8, 4.2, s * 5.04, 82, 0.05, 0.05, '#ffe9c6');
    for (const x of [6, 20, 28, 42]) { b.cyl('metal', x, 2.35, 0, 0.36, 0.36, 4.7, '#c8cdd0', 40).cyl('gloss', x, 2.9, 0, 0.375, 0.375, 0.34, col, 40).cyl('matte', x, 0.09, 0, 0.4, 0.4, 0.18, '#2b3035', 40).cyl('metal', x, 4.5, 0, 0.62, 0.38, 0.22, '#c8cdd0', 40); for (const y of [1.2, 2.2, 3.6]) b.cyl('matte', x, y, 0, 0.362, 0.362, 0.008, '#5b6165', 40); }
  }

  // Elevated: steel ribs under a curved deck with skylights.
  roof(b, col) {
    for (const s of [-1, 1]) b.slab('conc', 8, 0.1, s * 10.05, 88, 1.8, 0.22, '#d8d3c8').box('gloss', 8, 1.03, s * 10.03, 88, 0.1, 0.36, col);
    const N = 22, at = (i) => { const z = -11.4 + (i / N) * 22.8; return [z, 4.7 + 3.1 * Math.cos((Math.PI * z) / 24)]; };
    for (let i = 0; i < N; i++) {
      const [z0, y0] = at(i), [z1, y1] = at(i + 1), z = (z0 + z1) / 2, y = (y0 + y1) / 2, w = Math.hypot(z1 - z0, y1 - y0) + 0.02, a = -Math.atan2(y1 - y0, z1 - z0), sky = [4, 10, 11, 17].includes(i);
      b.slab(sky ? 'glass' : 'matte', 8, y, z, 88, sky ? 0.03 : 0.08, w, sky ? '#dff1f4' : '#f6f5f0', [a, 0, 0]);
      for (let x = -34; x <= 50; x += 7) b.slab('matte', x, y - 0.24, z, 0.05, 0.34, w, '#f3f3ef', [a, 0, 0]).slab('matte', x, y - 0.42, z, 0.24, 0.035, w, '#f3f3ef', [a, 0, 0]).slab('matte', x, y - 0.07, z, 0.24, 0.035, w, '#f3f3ef', [a, 0, 0]);
      if (i % 3 === 1) b.box('matte', 8, y - 0.14, z, 88, 0.1, 0.09, '#dcdedb', [a, 0, 0]);
    }
    for (let x = -34; x <= 50; x += 7) for (const s of [-1, 1]) {
      b.box('matte', x, 2.3, s * 10.5, 0.05, 5.2, 0.3, '#f3f3ef').box('matte', x, 2.3, s * 10.36, 0.26, 5.2, 0.035, '#f3f3ef').box('matte', x, 2.3, s * 10.64, 0.26, 5.2, 0.035, '#f3f3ef').box('metal', x, 0.04, s * 10.5, 0.5, 0.05, 0.5, '#868e93');
      for (const q of [-1, 1]) b.cyl('metal', x + q * 0.18, 0.09, s * 10.34, 0.025, 0.025, 0.06, '#5b6165', 8);
      b.cyl('matte', x, 4.5, s * 9.4, 0.06, 0.06, 2.6, '#f3f3ef', 12, [s * 0.95, 0, 0]);
    }
    for (const s of [-1, 1]) b.box('gloss', 8, 4.82, s * 11.42, 88, 0.5, 0.12, col).box('metal', 8, 4.52, s * 11.4, 88, 0.14, 0.2, '#9aa1a5');
    for (const z of [-4.2, 4.2]) { b.box('metal', 8, 4.6, z, 82, 0.1, 0.22, '#cfd3d4').box('glow', 8, 4.54, z, 81.6, 0.03, 0.14, '#fff9ee'); for (let x = -32; x < 50; x += 7) b.cyl('chrome', x, 5.6, z, 0.01, 0.01, 2, '#999', 6); }
    for (const x of [0, 14, 28, 42]) b.cyl('matte', x + 3, 4.35, 0, 0.14, 0.2, 0.3, '#eceeec', 20).cyl('matte', x + 3, 4.19, 0, 0.17, 0.17, 0.02, '#3a4046', 20).cyl('chrome', x + 3, 5.9, 0, 0.012, 0.012, 2.8, '#c9ced1', 6);
  }

  hit(kind, x, y, z, w, h, d, data = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.visible = false;
    m.position.set(x, y, z); m.userData = { kind, ...data }; this.group.add(m); this.click.push(m);
  }
  slot(b, i, x, y, z, w, h, ry) {
    const mural = i === 0, nx = Math.sin(ry), nz = Math.cos(ry);
    b.at(x, y, z, ry).box('metal', 0, 0, -0.06, w + 0.18, h + 0.18, 0.11, '#3a4148', null, 0.03).box('metal', 0, h / 2 + 0.22, 0.08, w * 0.9, 0.05, 0.1, '#c3c9cc').box('glow', 0, h / 2 + 0.19, 0.09, w * 0.88, 0.02, 0.06, '#fff3dc').at();
    const m = plane(null, w, h, 0.5); m.position.set(x, y, z); m.rotation.y = ry; m.userData = { kind: 'board', i };
    this.group.add(m); this.click.push(m);
    this.boards[i] = { mesh: m, w, h, mural, ry };
  }
  // Board textures are only kept for the stations you are at or heading to.
  activate() {
    if (this.active) return; this.active = true;
    this.boards.forEach((s, i) => {
      const W = s.mural ? 1664 : 1120, H = Math.round((W * s.h) / s.w), b = this.st.boards[i], t = canvasTex(W, H, (x) => (s.mural ? paintMural(x, W, H, this.st, this.line) : paintBoard(x, W, H, this.st, b, this.line, false, null)));
      s.mesh.material.map = t; s.mesh.material.color.setScalar(0.84); s.mesh.material.needsUpdate = true;
      if (b.imgs && !s.mural) Promise.all(b.imgs.map(load)).then((im) => { if (s.mesh.material.map !== t) return; paintBoard(t.ctx, W, H, this.st, b, this.line, s.mural, im.filter(Boolean)); t.needsUpdate = true; });
    });
  }
  deactivate() {
    if (!this.active) return; this.active = false;
    for (const s of this.boards) { const m = s.mesh.material; m.map?.dispose(); m.map = null; m.needsUpdate = true; }
  }
  lane(z) { let k = 0; LANES.forEach((l, i) => { if (Math.abs(l - z) < Math.abs(LANES[k] - z)) k = i; }); return k; }
  gate(k, open) { this.flaps[k].target = open ? 1 : 0; this.lamps[k].color.set(open ? '#8dffb4' : '#16c45a'); }
  deny(k) { this.lamps[k].color.set('#ff2418'); setTimeout(() => this.lamps[k].color.set('#16c45a'), 1200); }
  update(dt) {
    for (const f of this.flaps) { f.t += (f.target - f.t) * Math.min(1, dt * 11); for (const m of f.pair) m.position.z = f.z + m.userData.s * (0.21 + f.t * 0.43); }
    this.leds[1].tick(dt); this.leds[-1].tick(dt);
  }
}
