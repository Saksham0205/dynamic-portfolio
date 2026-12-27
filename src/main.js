import '@fontsource/mukta/latin-500.css';
import '@fontsource/mukta/latin-600.css';
import '@fontsource/mukta/latin-700.css';
import '@fontsource/mukta/latin-800.css';
import '@fontsource/mukta/latin-ext-600.css';
import '@fontsource/mukta/latin-ext-800.css';
import '@fontsource/mukta/devanagari-500.css';
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import './style.css';
import * as THREE from 'three';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';
import { canvasTex, pending, setEnv } from './build.js';
import { Actor, loadPeople } from './people.js';
import { Sound } from './audio.js';
import { stations } from './data.js';
import { fare, lines, linesAt, route, tour } from './net.js';
import { STOPX, Station, TRACK, LANES, loadProps } from './station.js';
import { HALF, Train, doorXs } from './train.js';
import { MOODS, Plane, Sky, Traffic, buildLine, cityMood, cull, treeEnv } from './world.js';
import { $, renderBrief, renderMap, renderPage, renderRail, renderSheet, renderWallet } from './ui.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = Math.PI / 2, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snd = new Sound();

// ---------- state ----------
const G = { zone: 'intro', line: 'yellow', idx: 0, dest: 'omni', legs: [], entry: null, bal: 100, visited: new Set(['home']), busy: false, x: -6, z: 0, yaw: R, pitch: 0, reading: null, ride: null };
try { const s = JSON.parse(localStorage.getItem('saksham-metro')); if (s) { G.bal = s.bal; s.visited.forEach((v) => stations[v] && G.visited.add(v)); G.dest = nextStop(); } } catch { /* first visit */ }
const save = () => { try { localStorage.setItem('saksham-metro', JSON.stringify({ bal: G.bal, visited: [...G.visited] })); } catch { /* private mode */ } };
const here = () => lines[G.line].stops[G.idx];
function nextStop() { const i = tour.indexOf(lines[G.line].stops[G.idx]); for (let k = 1; k < tour.length; k++) { const s = tour[(i + k) % tour.length]; if (!G.visited.has(s)) return s; } return tour[(i + 1) % tour.length]; }

// ---------- renderer ----------
const canvas = $('view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch {
  $('enter').hidden = true; $('read0').className = 'go'; $('read0').onclick = () => renderPage(() => ($('page').hidden = true));
  throw new Error('WebGL is not available, so only the page version works here.');
}
// Three quality levels. The game starts in the middle and moves to whatever the graphics chip can hold.
const TIERS = [{ ratio: 0.8, ao: false, bloom: false, shadow: 1024 }, { ratio: 1, ao: false, bloom: true, shadow: 2048 }, { ratio: 1, ao: true, bloom: true, shadow: 2048 }, { ratio: 1.5, ao: true, bloom: true, shadow: 3072 }];
let tier = 2; const forced = new URLSearchParams(location.search).get('quality');
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, 0.08, 1400);
camera.rotation.order = 'YXZ'; scene.add(camera);
const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight();
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 26, bottom: -26, near: 1, far: 240 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.2;
scene.add(sun, sun.target, hemi); scene.fog = new THREE.Fog('#fff', 50, 600);
let sky, traffic, aeroplane, cardMesh, cast = [], host = null, skyOnly;

const composer = new EffectComposer(renderer), ao = new N8AOPass(scene, camera, 4, 4), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.5, 2.0), plain = new RenderPass(scene, camera);
Object.assign(ao.configuration, { aoRadius: 1.1, distanceFalloff: 1, intensity: 2.6, halfRes: true, aoSamples: 10, denoiseSamples: 4, denoiseRadius: 8, gammaCorrection: false }); ao.configuration.color = new THREE.Color('#0d0a08');
composer.addPass(ao); composer.addPass(plain); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(new SMAAPass());
function setTier(t) { tier = clamp(t, 0, TIERS.length - 1); const q = TIERS[tier]; ao.enabled = q.ao; plain.enabled = !q.ao; bloom.enabled = q.bloom; if (sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow * 0.75); sun.shadow.map?.dispose(); sun.shadow.map = null; } resize(); }

// The room itself lights everything in it: a probe is taken in the station, twice, so light bounces once.
const pmrem = new THREE.PMREMGenerator(renderer);
function probe(L, id) {
  const m = MOODS[lines[id].mood];
  if (!L.env) {
    skyOnly.position.set(0, 0, 0); const q = new THREE.Scene(), par = skyOnly.parent; q.add(skyOnly); const f = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 12, 0, 6.3, Math.PI / 2 + 0.02, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(m.haze).multiplyScalar(0.45), side: THREE.BackSide })); q.add(f); L.sky = pmrem.fromScene(q, 0, 1, 1000).texture; par.add(skyOnly);
    const at = new THREE.Vector3(L.sts[G.idx].x + 17, 2.3, 1.2), shot = () => pmrem.fromScene(scene, 0, 0.1, 1000, { position: at, size: 256 }).texture; skyOnly.position.copy(at); sun.target.position.set(at.x, 0, 0); sun.position.set(at.x + m.dir[0] * 110, m.dir[1] * 110, m.dir[2] * 110); renderer.shadowMap.needsUpdate = true;
    setEnv(L.sky, L.sky, 0.25, m.out); const a = shot(); setEnv(a, L.sky, m.env, m.out); L.env = shot(); a.dispose();
  }
  const open = lines[id].mood !== 'under', out = open ? L.sky : L.env; setEnv(L.env, out, m.env, m.out); cityMood(lines[id].mood, out, m.out); treeEnv(out, m.out * 1.2);
}

// ---------- clock-driven helpers ----------
const jobs = new Set();
const tween = (dur, fn) => new Promise((ok) => jobs.add({ t: 0, dur, fn, ok }));
const wait = (s) => tween(s, () => {});
const ease = (t) => t * t * (3 - 2 * t);
async function fade(mid) { $('fade').classList.add('on'); await wait(0.45); await mid(); await wait(0.15); $('fade').classList.remove('on'); }

// Accelerate, cruise, brake. Returns position and speed at time t.
function profile(D, a, vm) {
  let ta = vm / a; if (a * ta * ta > D) { ta = Math.sqrt(D / a); vm = a * ta; }
  const tc = (D - vm * ta) / vm, T = 2 * ta + tc;
  return { D, T, at: (t) => (t < ta ? { s: 0.5 * a * t * t, v: a * t, a } : t < ta + tc ? { s: 0.5 * a * ta * ta + vm * (t - ta), v: vm, a: 0 } : { s: D - 0.5 * a * (T - t) ** 2, v: Math.max(0, a * (T - t)), a: -a }) };
}

// ---------- trains running to a timetable ----------
class Service {
  constructor(line, dir) { this.train = new Train(line, dir); this.line = line; this.dir = dir; this.train.group.position.z = -dir * TRACK; this.state = 'away'; this.timer = rand(1, 9); this.hold = false; }
  home(i) { this.i = i; this.target = i * lines[this.line].sp + STOPX; this.train.mark(i); const s = lines[this.line].stops, end = stations[s[this.dir > 0 ? s.length - 1 : 0]]; this.end = end; this.train.front.set(end.name); }
  run(D, from, state, t = 0) { this.p = profile(D, 1.7, 25); this.t = t; this.from = from; this.state = state; }
  eta() { return this.state === 'away' ? this.timer / (this.hold ? 4 : 1) + 15 : this.state === 'arriving' ? this.p.T - this.t : this.state === 'dwell' ? 0 : 30; }
  update(dt) {
    const T = this.train;
    T.group.visible = this.state !== 'away'; T.v = T.a = 0;
    if (this.state === 'away') {
      this.timer -= dt * (this.hold ? 4 : 1);
      if (this.timer <= 0) { this.run(600, this.target - this.dir * 600, 'arriving'); this.t = this.p.T - 14.5; T.led.set(here_(this)); this.hear('arrive', 2.2); }
    } else if (this.state === 'dwell') {
      if (this.hold) this.timer = Math.max(this.timer, 4);
      this.timer -= dt; if (T.doorTarget && this.timer < 3.4) { T.doorTarget = 0; snd.play('doorClose', near(T)); }
      if (this.timer <= 0) { this.run(600, this.target, 'departing'); this.hear('depart'); }
    } else if (this.state === 'pass') {
      T.x += this.dir * 25 * dt; T.v = 25; if (Math.abs(T.x - camera.position.x) > 420 && (T.x - camera.position.x) * this.dir > 0) { this.state = 'away'; this.timer = 9; }
    } else if (this.p) {
      this.t += dt; const q = this.p.at(Math.min(this.t, this.p.T)); T.x = this.from + this.dir * q.s; T.v = q.v; T.a = q.a;
      if (this.state === 'arriving' && this.t >= this.p.T) this.open(9);
      if (this.state === 'departing' && q.s > 330) { this.state = 'away'; this.timer = rand(6, 15); }
      if (this.state === 'ride' && this.t >= this.p.T) { this.open(6); arrived(); }
    }
    T.update(dt);
    if (this.voice) { const dx = T.x - camera.position.x; this.voice.set(G.zone === 'train' && G.ride.S === this ? 0.2 : near(T) * (G.zone === 'train' ? 0.4 : 1), Math.abs(dx) > HALF ? clamp(Math.sin(G.yaw - yawTo(dx, 0)) * 0.8, -0.8, 0.8) : 0); }
  }
  hear(k, offset = 0) { this.voice?.stop(); this.voice = snd.shot(k, near(this.train), { offset }); }
  open(sec) { this.state = 'dwell'; this.timer = sec; this.train.doorTarget = 1; this.train.x = this.target; const v = near(this.train); setTimeout(() => snd.play('doorOpen', v), 200); }
}
const here_ = (s) => stations[lines[s.line].stops[s.i]].name;
const near = (T) => { const d = Math.max(0, Math.abs(T.x - camera.position.x) - HALF); return Math.min(1, 1.1 / (1 + d * d * 0.0012)); };

// ---------- lines are built the first time they are visited ----------
const built = {};
function loadLine(id) {
  for (const k in built) built[k].group.visible = k === id;
  if (built[id]) return built[id];
  const group = new THREE.Group(), city = buildLine(id); group.add(city);
  const sts = lines[id].stops.map((_, i) => new Station(id, i)); sts.forEach((s) => group.add(s.group));
  const services = { 1: new Service(id, 1), [-1]: new Service(id, -1) }; for (const d of [1, -1]) group.add(services[d].train.group);
  scene.add(group); return (built[id] = { group, sts, services, city });
}
let W; // the current line
const station = () => W.sts[G.idx];
function enterLine(id, idx) {
  W = loadLine(id); G.line = id; G.idx = idx;
  const mood = lines[id].mood, m = MOODS[mood], open = mood !== 'under'; sky.set(m); scene.fog.color.set(m.haze); scene.fog.near = m.near; scene.fog.far = m.far;
  sun.color.set(m.sun); sun.intensity = m.sunI; hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2]; renderer.toneMappingExposure = m.exposure;
  sun.shadow.camera.near = open && mood !== 'night' ? 1 : 110 * Math.hypot(...m.dir) * 0.955; sun.shadow.camera.updateProjectionMatrix(); // indoors the light starts below the ceiling
  sky.mesh.visible = open; traffic.group.visible = open; scene.background = open ? null : new THREE.Color(m.haze);
  const root = document.documentElement.style; root.setProperty('--line', lines[id].color); root.setProperty('--line-ink', lines[id].ink);
  settle(idx); for (const d of [1, -1]) { const s = W.services[d]; s.state = 'away'; s.hold = false; s.timer = d > 0 ? rand(1, 4) : rand(6, 12); s.train.doorTarget = 0; s.train.door = 0; s.voice?.stop(); s.voice = null; }
  probe(W, id);
}
function settle(idx) { // make idx the current stop
  G.idx = idx; W.sts.forEach((s, i) => (i === idx ? s.activate() : s.deactivate())); for (const d of [1, -1]) W.services[d].home(idx);
  for (const k in built) if (built[k] !== W) built[k].sts.forEach((s) => s.deactivate());
  people(station()); hud();
}

// Live, motion-captured people stand in for the still crowd at whichever station you are near.
const POSES = ['sit', 'sit', 'phone', 'phone', 'idle', 'look', 'phone', 'idle', 'talk', 'listen', 'look'], WALKERS = 4;
function people(st) {
  if (host === st || !cast.length) return; if (host) host.crowd.group.visible = true; host = st; st.crowd.group.visible = false;
  cast.forEach((a, i) => { st.group.add(a.group); const p = st.people[i]; if (p) { a.group.position.set(p.x, p.y, p.z); a.group.rotation.y = p.ry; } else a.way = null; });
}

// ---------- walking ----------
let path = null;
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function walk(points, { speed = 3.6, face } = {}) { return new Promise((ok) => { path = { pts: points.slice(), speed, face, ok, spin: 0 }; }); }
async function look(yaw, pitch = 0, dur = 0.5) { const y0 = G.yaw, p0 = G.pitch; await tween(dur, (t) => { G.yaw = turn(y0, yaw, ease(t)); G.pitch = p0 + (pitch - p0) * ease(t); }); }
let stepD = 0, bob = 0;
function advance(dx, dz) { G.x += dx; G.z += dz; const d = Math.hypot(dx, dz); stepD += d; bob += d; if (stepD > 0.82) { stepD = 0; snd.play('step'); } }
function obstacles() {
  const under = station().under;
  for (const [x, r] of [[13.2, 1.15], [14.8, 1.15], [33.2, 1.15], [34.8, 1.15], [16, 0.5], [36, 0.5], ...(under ? [6, 20, 28, 42].map((c) => [c, 0.7]) : [])]) { const dx = G.x - x, d = Math.hypot(dx, G.z); if (d < r && d > 0) { G.x = x + (dx / d) * r; G.z *= r / d; } }
}
function movement(dt) {
  if (path) {
    const [tx, tz] = path.pts[0], dx = tx - G.x, dz = tz - G.z, d = Math.hypot(dx, dz), s = path.speed * dt;
    if (d <= s) { advance(dx, dz); path.pts.shift(); if (!path.pts.length) { const p = path; path = null; if (p.face !== undefined) look(p.face).then(p.ok); else p.ok(); } }
    else { advance((dx / d) * s, (dz / d) * s); if (!drag && d > 0.3) { G.yaw = turn(G.yaw, yawTo(dx, dz), Math.min(1, dt * 5)); G.pitch += (0 - G.pitch) * Math.min(1, dt * 4); } }
    return;
  }
  if (G.busy || G.reading !== null || G.zone === 'intro' || modal()) return;
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y, s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x;
  G.yaw -= ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 1.9;
  const m = Math.hypot(f, s); if (m < 0.08) return; if (m > 1) { f /= m; s /= m; }
  hintDone('walk');
  const v = (keys.ShiftLeft || keys.ShiftRight ? 6 : 3.4) * dt, sn = Math.sin(G.yaw), cs = Math.cos(G.yaw);
  advance((-sn * f + cs * s) * v, (-cs * f - sn * s) * v);
  if (G.zone === 'hall') {
    if (G.x > -1.65 && Math.abs(G.z) < 3.4 && f > 0.5 && action()?.fn === tapIn) { G.x = -1.65; tapIn(); return; }
    G.x = clamp(G.x, -29, -1.65); G.z = clamp(G.z, -5, 5);
  } else if (G.zone === 'platform') {
    const S = boarding(); if (S && G.z * -S.dir > 5.35 && doorNear(S, 0.65) !== null) { board(); return; }
    if (G.x < 1.65 && Math.abs(G.z) < 3.4 && f > 0.5 && !G.legs.length) { G.x = 1.65; tapOut(); return; }
    G.x = clamp(G.x, 1.65, 48.4); G.z = clamp(G.z, -5.5, 5.5); obstacles();
  } else if (G.zone === 'train') {
    if (!G.ride.moving && G.z * G.ride.S.dir > 0.75 && G.ride.S.train.door > 0.9 && doorXs.some((d) => Math.abs(d - G.x) < 0.65)) { stepOff(); return; }
    G.x = clamp(G.x, -HALF + 1, HALF - 1); G.z = clamp(G.z, -0.72, 0.72);
  }
}
const doorNear = (S, max = 99) => { let b = null; for (const d of doorXs) { const x = STOPX + d; if (x > 2.4 && x < 47 && (b === null || Math.abs(x - G.x) < Math.abs(b - G.x))) b = x; } return b !== null && Math.abs(b - G.x) < max ? b : null; };
function eye() { // world position of the player
  if (G.zone === 'train') return [G.ride.S.train.x + G.x, -G.ride.S.dir * TRACK + G.z];
  return [station().x + G.x, G.z];
}

// ---------- the journey ----------
const boarding = () => { const l = G.legs[0]; if (!l || l.line !== G.line) return null; const S = W.services[Math.sign(l.to - l.from)]; return S.state === 'dwell' && S.train.door > 0.85 && S.train.doorTarget ? S : null; };
const needDir = () => { const l = G.legs[0]; return l && l.line === G.line ? Math.sign(l.to - l.from) : 0; };
function holdTrains() { const d = G.zone === 'platform' ? needDir() : 0; for (const k of [1, -1]) W.services[k].hold = k === d; }

function setDest(id) {
  G.dest = id;
  if (G.zone === 'platform') { G.legs = route(G.line, G.idx, id); holdTrains(); if (needDir()) callOut(); } else if (G.zone === 'hall' && id === here()) return openBrief(); else stopReading();
  hud(); toast(id === here() ? '' : `Next stop: ${stations[id].name}`, 3);
}
async function swipe(x) { // card comes up, touches the reader, goes away
  await tween(0.38, (t) => { const e = ease(t); cardMesh.position.set(0.62 - 0.14 * e, -0.95 + 0.43 * e, -0.75 - 0.2 * e); cardMesh.rotation.set(-1.0 * e, 0, 0.25 - 0.25 * e); cardMesh.visible = true; });
  snd.play(x ? 'tap' : 'deny'); if (navigator.vibrate) try { navigator.vibrate(x ? 30 : [40, 50, 40]); } catch { /* unsupported */ }
  await wait(0.22);
  tween(0.3, (t) => { cardMesh.position.y = -0.52 - 0.5 * ease(t); }).then(() => (cardMesh.visible = false));
}
async function through(dir) { // walk up to the nearest lane, tap, pass. dir +1 goes in.
  const S = station(), k = S.lane(G.z), z = LANES[k];
  if (dir * G.x < -2.6 || Math.abs(G.z - z) > 0.3) await walk([[-dir * 2.5, z], [-dir * 1.6, z]], { speed: 4.4 }); else await walk([[-dir * 1.6, z]]);
  await look(yawTo(dir, 0), -0.28, 0.35);
  return { S, k, z };
}
async function tapIn() {
  if (G.busy) return; G.busy = true; stopReading(); hint(''); snd.clear();
  const legs = route(G.line, G.idx, G.dest), cost = fare(legs), g = await through(1);
  if (G.bal < cost) { await swipe(false); g.S.deny(g.k); G.busy = false; toast(`Balance is ₹${G.bal} and this trip is ₹${cost}. Recharge to continue.`, 5); openWallet(); return; }
  await swipe(true); g.S.gate(g.k, true); snd.play('gate'); await wait(0.25);
  G.zone = 'platform'; G.legs = legs; G.entry = { line: G.line, idx: G.idx };
  await walk([[2.6, g.z]], { speed: 2.6 }); g.S.gate(g.k, false); snd.play('gate', 0.6);
  holdTrains(); G.busy = false; hintDone('tap');
  const d = needDir(); if (d) { callOut(); look(yawTo(0.55, -d), 0, 0.9); }
}
function callOut() {
  const S = W.services[needDir()], n = S.dir > 0 ? 1 : 2; if (S.state === 'dwell') return;
  snd.announce([`plat${n}_${lines[G.line].stops[S.dir > 0 ? lines[G.line].stops.length - 1 : 0]}`]);
}
async function tapOut() {
  if (G.busy) return; G.busy = true; hint('');
  const g = await through(-1), cost = fare(route(G.entry.line, G.entry.idx, here()));
  await swipe(true); G.bal = Math.max(0, G.bal - cost); g.S.gate(g.k, true); snd.play('gate'); await wait(0.25);
  G.zone = 'hall'; G.entry = null; holdTrains(); const first = !G.visited.has(here()); G.visited.add(here()); G.dest = nextStop(); save(); hud();
  await walk([[-2.8, g.z], [-5, 0]], { speed: 4, face: R }); g.S.gate(g.k, false); snd.play('gate', 0.6); G.busy = false;
  if (first) snd.play('stamp'); openBrief(true); if (cost) toast(`₹${cost} fare paid. ${G.visited.size} of ${tour.length} stations visited.`, 4);
}
async function board() {
  const S = boarding(); if (!S || G.busy) return; G.busy = true; hint('');
  const x = doorNear(S), side = -S.dir; S.hold = true;
  await walk([[x, side * 4.4], [x, side * 5.7]], { speed: 4 });
  const l = G.legs[0]; G.ride = { S, l, moving: true }; const wx = station().x + G.x; G.zone = 'train'; G.x = wx - S.train.x; G.z = G.z - side * TRACK;
  await walk([[G.x, 0.05 * side]], { speed: 2.2 }); walk([[G.x - S.dir * 0.5, 0.62 * side]], { speed: 0.9 }); look(yawTo(S.dir * 1.5, -side), -0.02, 1.3);
  await wait(0.9); S.train.doorTarget = 0; snd.play('doorClose'); await wait(2.9);
  const sp = lines[G.line].sp, D = Math.abs(l.to - l.from) * sp, vm = Math.max(26, D / 26);
  S.p = profile(D, Math.max(1.9, vm / 13), vm); S.t = 0; S.from = S.target; S.target = l.to * sp + STOPX; S.state = 'ride'; S.hold = true; G.ride.said = G.ride.passed = false; G.busy = false; S.voice?.stop(); S.voice = null; G.ride.motor = snd.shot('motor', 0.8); G.ride.id = lines[G.line].stops[l.to]; upNext(G.ride.id);
  W.sts[l.to].activate(); const o = W.services[-S.dir]; if (o.state === 'away') { o.hold = false; o.timer = 99; }
  const n = stations[lines[G.line].stops[l.to]]; S.train.led.set(`Next ${n.name}`);
  hintOnce('ride', 'Look around, or walk through the coaches'); snd.announce([`next_${G.ride.id}`]);
}
function riding() { // called every frame while moving
  const { S, l } = G.ride, left = S.p.T - S.t, o = W.services[-S.dir]; if (S.t > S.p.T * 0.5) people(W.sts[l.to]);
  if (!G.ride.passed && S.t > S.p.T * 0.42 && S.p.T > 20) { G.ride.passed = true; if (o.state === 'away' || Math.abs(o.train.x - S.train.x) > 300) { o.state = 'pass'; o.train.door = o.train.doorTarget = 0; o.train.x = S.train.x + S.dir * 400; } }
  if (!G.ride.said && left < 9) {
    G.ride.said = true; const id = lines[G.line].stops[l.to], n = stations[id], ch = G.legs[1], last = l.to === 0 || l.to === lines[G.line].stops.length - 1;
    S.train.led.set(n.name); snd.announce([`arr_${id}`, ...(ch ? [`change_${ch.line}`] : last ? ['last'] : [])]);
  }
}
async function skip() { if (G.busy || !G.ride?.moving) return; G.busy = true; snd.clear(); G.ride.motor?.stop(); await fade(async () => { const S = G.ride.S; S.t = Math.max(S.t, S.p.T - 4.2); G.ride.passed = true; }); G.busy = false; }
function arrived() {
  const { l, S } = G.ride; G.ride.moving = false; G.legs.shift(); const o = W.services[-S.dir]; settle(l.to); if (o.state !== 'pass') { o.state = 'away'; o.timer = rand(5, 10); o.train.group.visible = false; } S.hold = true; upNext(null);
  look(S.dir > 0 ? Math.PI : 0, 0, 1.3);
}
async function stepOff() {
  if (G.busy) return; G.busy = true; const { S } = G.ride, side = -S.dir; let x = null; // nearest open door that faces the platform
  for (const d of doorXs) { const wx = STOPX + d; if (wx > 2.4 && wx < 47 && (x === null || Math.abs(d - G.x) < Math.abs(x - G.x))) x = d; }
  await walk([[x, 0], [x, -side * 1.6]], { speed: 3.4 });
  G.zone = 'platform'; G.x = S.train.x + G.x - station().x; G.z = G.z + side * TRACK; G.ride = null;
  await walk([[G.x, side * 3]], { speed: 3 }); S.hold = false; S.timer = 5; G.busy = false;
  if (G.legs[0]) look(yawTo(1, -G.z * 0.06), 0, 0.8); else { if (G.x > 26) G.x = 26 + (G.x - 26) * 0.2; tapOut(); } // last stop: carry on out through the gates
}
async function change(to = G.legs[0]?.line) {
  if (G.busy || !to) return; G.busy = true; hint(''); const i = station().portals.indexOf(to), z = station().portals.length > 1 ? (i ? 2.6 : -2.6) : 0, id = here();
  await walk([[G.x, 2.4 * Math.sign(G.z || 1)], [44, 2.4 * Math.sign(G.z || 1)], [48.2, z]], { speed: 7 });
  await fade(async () => { enterLine(to, lines[to].stops.indexOf(id)); if (G.legs[0]?.line !== to) G.legs = G.dest === id ? [] : route(to, G.idx, G.dest); G.x = 46; G.z = 2.4; G.yaw = R; G.pitch = 0; holdTrains(); if (!W.warm) { W.warm = true; composer.render(); } });
  await walk([[38, 2.4]], { speed: 3.4 }); G.busy = false; if (needDir()) callOut(); else if (G.legs.length) change();
}

// ---------- reading boards ----------
async function stand(i) { // walk to where board i fills the space beside the open panel
  const b = station().boards[i], narrow = innerWidth < 721, free = narrow ? innerWidth : innerWidth - 540, fovY = (camera.fov * Math.PI) / 180, pxPerM = (d) => innerHeight / (2 * d * Math.tan(fovY / 2));
  let d = 2.6; while (d < (b.mural ? 19 : 9.8) && (b.w + 0.6) * pxPerM(d) > free) d += 0.2;
  const m = b.mesh.position, n = [Math.sin(b.ry), Math.cos(b.ry)]; G.reading = i; $('card').hidden = true; document.body.classList.add('reading');
  await walk([[clamp(m.x + n[0] * d, -29, -2), clamp(m.z + n[1] * d, -5.2, 5.2)]], { speed: calm ? 40 : 7 }); if (G.reading === i) look(yawTo(-n[0], -n[1]), 0.06, 0.35);
}
function openBrief(tell) { // everything about this station in one panel
  if (G.zone !== 'hall' || G.busy) return; hint(''); const id = here();
  renderBrief(id, { n: tour.indexOf(id) + 1, of: tour.length, next: G.dest, all: G.visited.size === tour.length }, { go: tapIn, close: stopReading, boards: () => read(1), map: openMap }); if (tell) snd.announce([`story_${id}`], { chime: false }); return stand(0);
}
function read(i) {
  if (i === 0) return openBrief(); if (G.zone !== 'hall' || G.busy) return; hint('');
  renderSheet(stations[here()], i, (k) => (k === null ? stopReading() : read(k))); return stand(i);
}
function stopReading() { if (G.reading === null) return; G.reading = null; path = null; document.body.classList.remove('reading'); $('sheet').hidden = true; $('card').hidden = false; canvas.focus({ preventScroll: true }); }
function upNext(id) { // what the next station is about, shown during the ride
  const el = $('next'); el.hidden = !id; if (!id) return; const b = stations[id].brief; el.querySelector('b').textContent = b.org; el.querySelector('span').textContent = [b.role, b.when].filter(Boolean).join(', '); el.querySelector('p').textContent = b.sum;
}

// ---------- buttons ----------
function action() {
  if (G.busy) return null; const name = stations[G.dest].name;
  if (G.zone === 'hall') return { t: `Tap card, go to ${name}`, fn: tapIn, t2: 'What I did here', fn2: () => openBrief() };
  if (G.zone === 'platform') {
    const l = G.legs[0]; if (!l) return { t: 'Tap out and see what I did here', fn: tapOut, t2: 'Route map', fn2: openMap };
    if (l.line !== G.line) return { t: `Change to the ${lines[l.line].name}`, fn: () => change() };
    if (boarding()) return { t: `Board for ${name}`, fn: board };
    return { t: `Train in ${Math.max(1, Math.round(W.services[needDir()].eta()))} seconds`, t2: 'Route map', fn2: openMap };
  }
  if (G.zone === 'train') return G.ride.moving ? (G.ride.S.state === 'ride' && G.ride.S.p.T - G.ride.S.t > 6 ? { t: 'Skip the ride', fn: skip } : null) : { t: `Step off at ${stations[here()].name}`, fn: stepOff };
  return null;
}
let shown = '';
function buttons() {
  const a = G.reading === null ? action() : null, key = a ? a.t + (a.t2 || '') + !!a.fn : ''; if (key === shown) return; shown = key;
  $('actions').hidden = !a; if (!a) return; const x = $('act'), y = $('act2'); x.textContent = a.t; x.disabled = !a.fn; x.onclick = a.fn || null; y.hidden = !a.t2; y.textContent = a.t2 || ''; y.onclick = a.fn2 || null;
}
function hud() {
  const id = here(), s = stations[id], b = s.brief, n = tour.indexOf(id) + 1; $('here').querySelector('b').textContent = s.name; $('here').querySelector('span').textContent = `Stop ${n} of ${tour.length}. ${b.role}${b.when ? `, ${b.when}` : ''}`;
  $('bal').textContent = `₹${G.bal}`; $('prog').textContent = `${G.visited.size} of ${tour.length} visited`; $('card').classList.toggle('low', G.bal < 20);
  renderRail({ here: id, dest: G.dest, visited: G.visited }, (k) => { if (G.zone === 'train' || G.busy) return toast('You can pick another station once the train stops.', 3); snd.play('click'); setDest(k); });
}
let hintT; const seen = new Set();
function hint(t) { clearTimeout(hintT); $('hint').textContent = t; }
function toast(t, s) { hint(t); if (t) hintT = setTimeout(() => hint(''), s * 1000); }
function hintOnce(k, t) { if (!seen.has(k)) { seen.add(k); toast(t, 6); } }
function hintDone(k) { if (k === 'walk' && seen.has('w')) return; if (k === 'walk') { seen.add('w'); toast('', 0); } }
snd.caption = (t, id) => { $('caption').textContent = /^story/.test(id || '') ? '' : t; }; // the open panel already says it in writing

const modal = () => $('map').open || $('wallet').open || !$('page').hidden;
function openMap() {
  let sel = G.zone === 'train' ? G.dest : G.dest; const locked = G.zone === 'train' || G.busy;
  const draw = () => renderMap({ here: here(), sel, legs: locked ? [] : route(G.line, G.idx, sel), visited: G.visited, locked, balance: G.bal }, (id) => { sel = id; snd.play('click'); draw(); }, setDest); draw();
}
function recharge() { G.bal += 100; save(); hud(); snd.play('coin'); if ($('wallet').open) openWallet(); else toast(`Recharged. Balance ₹${G.bal}.`, 3); }
function openWallet() { renderWallet({ balance: G.bal, visited: G.visited }, recharge); }
$('bmap').onclick = openMap; $('card').onclick = openWallet;
$('bsound').onclick = () => { const on = snd.toggle(); $('bsound').textContent = on ? 'Sound on' : 'Sound off'; $('bsound').setAttribute('aria-pressed', on); };
const page = () => renderPage(() => { $('page').hidden = true; }); $('bread').onclick = $('read0').onclick = page;
for (const id of ['map', 'wallet']) $(id).addEventListener('click', (e) => { if (e.target === $(id)) $(id).close(); });

// ---------- input ----------
const keys = {}; let drag = null; const stick = { x: 0, y: 0 };
addEventListener('keydown', (e) => {
  if (G.zone === 'intro' || modal()) { if (e.key === 'Escape') $('page').hidden = true; return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (G.reading !== null) { const n = stations[here()].boards.length; if (e.key === 'Escape') stopReading(); if (e.key === 'ArrowRight' && G.reading < n - 1) read(G.reading + 1); if (e.key === 'ArrowLeft' && G.reading > 0) read(G.reading - 1); return; }
  keys[e.code] = true; if (/^Arrow/.test(e.code)) e.preventDefault();
  if (e.repeat) return; if (e.code === 'KeyE') action()?.fn?.(); if (e.code === 'KeyM') openMap(); if (e.code === 'KeyR') openBrief();
});
addEventListener('keyup', (e) => (keys[e.code] = false)); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickAt(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(ndc, camera); ray.far = 45; if (G.zone !== 'hall' && G.zone !== 'platform') return null; return ray.intersectObjects(station().click, false)[0]?.object.userData || null; }
canvas.addEventListener('pointerdown', (e) => { if (G.zone === 'intro') return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); canvas.focus({ preventScroll: true }); });
let hoverT = 0;
canvas.addEventListener('pointermove', (e) => {
  if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy); if (drag.far > 5) { const k = e.pointerType === 'touch' ? 0.0052 : 0.0034; G.yaw += dx * k; G.pitch = clamp(G.pitch + dy * k, -1.1, 1.1); } return; }
  if (W && performance.now() - hoverT > 80) { hoverT = performance.now(); canvas.classList.toggle('hot', !!pickAt(e)); }
});
const drop = (e) => { if (!drag || e.pointerId !== drag.id) return; const tap = drag.far < 6 && e.type === 'pointerup'; drag = null; canvas.classList.remove('drag'); if (tap) click(e); };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
function click(e) {
  if (G.busy || G.zone === 'intro') return; const h = pickAt(e);
  if (h?.kind === 'board') return G.zone === 'hall' ? read(h.i) : toast('Tap out at the gates to read this board.', 3);
  if (h?.kind === 'gate') return G.zone === 'hall' ? tapIn() : G.legs.length ? toast('Your train leaves from this side. Open the route map to change plans.', 4) : tapOut();
  if (h?.kind === 'avm' && G.zone === 'hall') return recharge();
  if (h?.kind === 'portal' && G.zone === 'platform') return change(h.to);
  const S = G.zone === 'platform' && boarding(); if (S && ray.intersectObject(S.train.group, true).length) return board();
  if (G.zone === 'train' && !G.ride.moving) return;
  const p = new THREE.Vector3(); if ((G.zone === 'hall' || G.zone === 'platform') && ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) { // walk to the clicked floor
    const x = p.x - station().x, [a, b] = G.zone === 'hall' ? [-28.5, -1.8] : [1.8, 48]; if (Math.abs(p.z) < 5.6 && Math.hypot(x - G.x, p.z - G.z) < 40) walk([[clamp(x, a, b), clamp(p.z, -5, 5)]], { speed: 4.5 });
  }
}
{
  const el = $('stick'), k = el.firstElementChild; let id = null;
  const set = (e) => { const r = el.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const m = Math.max(1, Math.hypot(x, y)); stick.x = x / m; stick.y = y / m; k.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; };
  el.onpointerdown = (e) => { id = e.pointerId; el.setPointerCapture(id); set(e); }; el.onpointermove = (e) => id === e.pointerId && set(e); el.onpointerup = el.onpointercancel = () => { id = null; stick.x = stick.y = 0; k.style.transform = ''; };
}

// ---------- frame ----------
let shiftX = 0, shiftY = 0, ledT = 0, slow = 0, frames = 0, spent = 0, tick = 0, settled = 0;
function resize() { const w = innerWidth, h = innerHeight, q = Math.min(devicePixelRatio, TIERS[tier].ratio); renderer.setPixelRatio(q); renderer.setSize(w, h, false); composer.setPixelRatio(q); composer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 78 : 64; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
let last = 0, intro = 0;
function frame(now) {
  const raw = (now - last) / 1000; last = now; step(clamp(raw, 0, 0.1));
  if (!document.hidden && raw < 0.5 && !forced && G.zone !== 'intro') { frames++; spent += raw; if (frames >= 90) { const fps = frames / spent; if (fps < 33 && tier > 0) { setTier(tier - 1); settled = 9; } else if (fps > 57 && tier < 3 && settled < 3 && ++settled === 3) { setTier(tier + 1); settled = 4; } frames = spent = 0; } }
  renderer.shadowMap.needsUpdate = tick++ % 2 === 0; composer.render(raw);
}
function step(dt) {
  for (const j of [...jobs]) { j.t += dt; const t = Math.min(1, j.t / j.dur); j.fn(t); if (t >= 1) { jobs.delete(j); j.ok(); } }
  movement(dt);
  for (const d of [1, -1]) W.services[d].update(dt);
  if (G.ride?.moving && G.ride.S.state === 'ride') riding();
  station().update(dt);
  const mood = lines[G.line].mood, inTrain = G.zone === 'train';

  if (G.zone === 'intro') { // slow crane shot outside the station
    intro += dt; const a = calm ? 0 : Math.sin(intro * 0.07), tall = innerWidth < innerHeight; camera.position.set(33 + a * 3, 1.75, tall ? 1.2 : 2.2); camera.lookAt(12, 1.1, tall ? -4 : -5.2);
  } else {
    const [x, z] = eye(), v = inTrain ? G.ride.S.train.v : 0, sw = calm ? 0 : v / 26;
    camera.position.set(x, 1.62 + (calm ? 0 : Math.abs(Math.sin(bob * 3.8)) * 0.03) + Math.sin(last * 0.021) * 0.004 * sw, z + Math.sin(last * 0.0021) * 0.012 * sw);
    camera.rotation.set(G.pitch, G.yaw, Math.sin(last * 0.0017) * 0.004 * sw);
  }
  const open = G.reading !== null, narrow = innerWidth < 721; shiftX += ((open && !narrow ? 270 : 0) - shiftX) * Math.min(1, dt * 6); shiftY += ((open && narrow ? innerHeight * 0.36 : 0) - shiftY) * Math.min(1, dt * 6);
  if (shiftX > 0.5 || shiftY > 0.5) camera.setViewOffset(innerWidth, innerHeight, shiftX, shiftY, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();

  const cx = camera.position.x; sky.mesh.position.copy(camera.position);
  if (mood !== 'under') traffic.update(dt, cx, mood === 'night' || mood === 'dusk'); aeroplane.update(dt, cx, mood === 'night' || mood === 'day'); cull(W.city, cx);
  const tx = Math.round(cx / 2) * 2, dir = MOODS[mood].dir; sun.target.position.set(tx, 0, 0); sun.position.set(tx + dir[0] * 110, dir[1] * 110, dir[2] * 110);
  W.sts.forEach((s) => (s.group.visible = Math.abs(s.x - cx) < (inTrain ? 640 : 300)));
  if (host && Math.abs(host.x - cx) < 120) cast.forEach((a, i) => { if (i >= POSES.length) strut(a, i - POSES.length, dt); a.update(dt); }); for (const d of [1, -1]) { const t = W.services[d].train; t.crowd.detail(tier > 1 && inTrain && G.ride.S.train === t ? 0 : 1); }

  ledT -= dt; if (ledT < 0) { ledT = 0.5; for (const d of [1, -1]) { const s = W.services[d], e = s.eta(), term = s.end === station().st; station().leds[d].set(term ? `${d > 0 ? 1 : 2}  Terminates here` : `${d > 0 ? 1 : 2}  ${s.end.name}  ${s.state === 'dwell' ? 'Boarding' : s.state === 'arriving' ? 'Arriving' : `${Math.max(1, Math.round(e / 15))} min`}`); } }
  if (snd.ready) { const S = inTrain ? G.ride.S : null, o = S && W.services[-S.dir], d = o ? Math.max(0, Math.abs(o.train.x - cx) - HALF) : 999; snd.ambience({ inside: inTrain, speed: S ? S.train.v : 0, under: mood === 'under', pass: o?.state === 'pass' && d < 30 ? 0.7 * (1 - d / 30) : 0, pan: o ? clamp((o.train.x - cx) / 60, -0.7, 0.7) : 0 }); }
  buttons();
}
function strut(a, n, dt) { // passengers strolling up and down
  const hall = n < 1; if (!a.way) { a.way = { x: hall ? rand(-22, -8) : rand(18, 44), z: hall ? -3.6 : (n % 2 ? 1 : -1) * rand(2.3, 3), d: Math.random() < 0.5 ? 1 : -1 }; a.head = a.way.d * R; }
  const w = a.way, dx = host.x + w.x - camera.position.x, dz = w.z - camera.position.z, block = Math.hypot(dx, dz) < 1.6 && G.zone !== 'train' && dx * w.d < 0; a.play(block ? 'idle' : 'walk'); if (!block) w.x += w.d * a.stride * dt;
  const [lo, hi] = hall ? [-26, -5] : [17.5, 45]; if (w.x > hi) w.d = -1; if (w.x < lo) w.d = 1; a.head = turn(a.head, w.d * R, Math.min(1, dt * 4)); a.group.position.set(w.x, 0.012, w.z); a.group.rotation.y = a.head; a.group.visible = !(hall && G.reading !== null);
}

// ---------- start ----------
async function boot() {
  const need = ['500', '600', '700', '800'].map((w) => document.fonts.load(`${w} 40px Mukta`, 'Saksham ₹')), hi = ['500', '600', '700'].map((w) => document.fonts.load(`${w} 40px Mukta`, 'सक्षम'));
  await Promise.race([Promise.all([...need, ...hi]), new Promise((r) => setTimeout(r, 5000))]);
  await Promise.all([loadPeople(), loadProps()]);
  sky = new Sky(scene); skyOnly = sky.mesh; traffic = new Traffic(); aeroplane = new Plane(); scene.add(traffic.group, aeroplane.group);
  cast = [...POSES, ...Array(WALKERS).fill('walk')].map((p, i) => new Actor(i === 10 ? -1 : i > 10 ? [0, 1, 4, 5][i - 11] : [2, 3, 5, 1, 10, 7, 8, 9, 6, 2][i], p, i * 1.7));
  await Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 20000))]);
  const t = canvasTex(512, 322, (x) => { x.fillStyle = '#10386f'; x.beginPath(); x.roundRect(0, 0, 512, 322, 26); x.fill(); ['#ffc20e', '#1b75d0', '#b0146b', '#e8661b'].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 128, 180, 128, 32); }); x.fillStyle = '#fff'; x.font = '700 52px Mukta'; x.fillText('Metro Card', 36, 74); x.font = '500 34px Mukta'; x.fillText('Saksham Chauhan', 36, 122); });
  cardMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.19), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); cardMesh.renderOrder = 9; cardMesh.visible = false; camera.add(cardMesh);
  setTier(forced ? +forced : innerWidth < 721 ? 1 : 2); enterLine('yellow', 0); W.services[1].timer = 0.1; W.services[-1].timer = 7; last = performance.now(); renderer.setAnimationLoop(frame);
  const b = $('enter'); b.disabled = false; b.textContent = 'Enter the station'; b.onclick = begin;
}
async function begin() {
  $('enter').disabled = true; snd.start();
  $('start').classList.add('gone'); await fade(async () => { G.zone = 'hall'; G.x = -4; G.z = 0; G.yaw = R; G.pitch = 0; document.body.classList.add('play'); $('hud').hidden = false; hud(); });
  canvas.focus(); openBrief(true);
}
window.__metro = { G, step, snd, setTier, composer, get tier() { return tier; }, get path() { return path; }, jobs, get W() { return W; }, camera, scene, renderer };
boot();
