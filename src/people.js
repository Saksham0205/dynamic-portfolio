// Passengers. Models and motion capture come from Microsoft Rocketbox (MIT licence).
import * as THREE from 'three';
import { extraInside } from './build.js';

const CAST = ['Business_Female_01', 'Male_Adult_08', 'Female_Adult_05', 'Male_Adult_15', 'Business_Male_06', 'Female_Adult_09', 'Male_Adult_06', 'Female_Adult_15', 'Male_Adult_05', 'Female_Adult_03', 'Business_Male_01'];
const GUARD = 'Security_Male_01';
export const avatars = []; export let guard;
let clips, order;
const CM = 0.01;

async function loadAvatar(name) {
  const buf = await (await fetch(`people/${name}.bin`)).arrayBuffer(), hl = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), B = 4 + hl;
  const tl = new THREE.TextureLoader(), t = (s, srgb) => new Promise((ok) => tl.load(`people/${name}${s}.webp`, (x) => { if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; ok(x); }, undefined, () => ok(null)));
  const hair = meta.parts[1]; const [map, normalMap, omap] = await Promise.all([t('', true), t('_n'), hair ? t('_o', true) : null]);
  const body = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.72, normalScale: new THREE.Vector2(0.8, 0.8) });
  const alpha = hair && new THREE.MeshStandardMaterial({ map: omap, roughness: 0.6, alphaTest: 0.4, side: THREE.DoubleSide });
  extraInside.push(body); if (alpha) extraInside.push(alpha);
  const parts = meta.parts.filter(Boolean).map((p, i) => {
    const at = (T, [o, n], s, norm) => new THREE.BufferAttribute(new T(buf, B + o, n), s, norm), attrs = { position: at(Float32Array, p.pos, 3), normal: at(Int8Array, p.nor, 4, true), uv: at(Float32Array, p.uv, 2), skinIndex: at(Uint8Array, p.si, 4), skinWeight: at(Uint8Array, p.sw, 4, true) };
    return { mat: i ? alpha : body, attrs, lod: [p.l0, p.l1].map((l) => new THREE.BufferAttribute(new Uint16Array(buf, B + l[0], l[1]), 1)) };
  });
  return { name, female: /Female/.test(name), meta, parts, poses: {} };
}

export async function loadPeople() {
  const [c, ...a] = await Promise.all([fetch('people/clips.json').then((r) => r.json()), ...[...CAST, GUARD].map(loadAvatar)]);
  const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
  order = c.names; clips = {};
  for (const k in c.clips) {
    const q = c.clips[k], p = dec(q.p, Float32Array), n = q.fr; clips[k] = { fps: q.fps, n, q: dec(q.q, Int16Array), p };
    if (/walk/.test(k)) { const dz = p[(n - 1) * 3 + 2] - p[2]; clips[k].speed = (dz * CM) / ((n - 1) / q.fps); for (let i = 0; i < n; i++) p[i * 3 + 2] -= (dz * i) / (n - 1); }
  }
  guard = a.pop(); avatars.push(...a);
}
const clip = (av, n) => clips[`${av.female ? 'f' : 'm'}_${{ idle: 'idle_neutral_02', look: 'idle_look_around_01', phone: 'cell_phone_textmessage', sit: 'sit_chair_idle_neutral_01', talk: 'gestic_talk_neutral_01', listen: 'gestic_listen_neutral_01', walk: 'walk' }[n]}`];

function rig(av) {
  const bones = av.meta.bones.map((d) => { const b = new THREE.Bone(); b.name = d.n; b.position.fromArray(d.t); b.quaternion.fromArray(d.q); return b; }); let root;
  av.meta.bones.forEach((d, i) => { if (d.p >= 0) bones[d.p].add(bones[i]); else root ||= bones[i]; });
  if (root.name === 'Bip01') { root.quaternion.identity(); root.position.set(0, 0, 0); bones.find((b) => b.name === 'Bip01_Pelvis').position.set(0, 0, 0); } // the clips already include this bone
  return { bones, root, sk: new THREE.Skeleton(bones, av.meta.bones.map((d) => new THREE.Matrix4().fromArray(d.i))), map: av.meta.bones.map((d) => order.indexOf(d.n)) };
}
const A = new THREE.Quaternion(), C = new THREE.Quaternion();
function pose(R, c, time) {
  const f = (time * c.fps) % c.n, i = Math.floor(f), j = (i + 1) % c.n, k = f - i;
  R.map.forEach((m, b) => { if (m < 0) return; const o = m * c.n * 4; A.set(c.q[o + i * 4], c.q[o + i * 4 + 1], c.q[o + i * 4 + 2], c.q[o + i * 4 + 3]); C.set(c.q[o + j * 4], c.q[o + j * 4 + 1], c.q[o + j * 4 + 2], c.q[o + j * 4 + 3]); if (A.dot(C) < 0) C.set(-C.x, -C.y, -C.z, -C.w); R.bones[b].quaternion.set(A.x + (C.x - A.x) * k, A.y + (C.y - A.y) * k, A.z + (C.z - A.z) * k, A.w + (C.w - A.w) * k).normalize(); });
  R.root.position.set(c.p[i * 3] + (c.p[j * 3] - c.p[i * 3]) * k, c.p[i * 3 + 1] + (c.p[j * 3 + 1] - c.p[i * 3 + 1]) * k, c.p[i * 3 + 2] + (c.p[j * 3 + 2] - c.p[i * 3 + 2]) * k);
}

// A fixed pose turned into ordinary geometry, so crowds can be instanced cheaply.
function frozen(av, name, time) {
  const key = name + time; if (av.poses[key]) return av.poses[key];
  const R = (av.rig ||= rig(av)); pose(R, clip(av, name), time); R.root.updateMatrixWorld(true);
  const bind = new THREE.Matrix4().fromArray(av.meta.bind), M = R.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, R.sk.boneInverses[i]).multiply(bind).elements);
  return (av.poses[key] = av.parts.map((p) => {
    const { position: P, normal: N, uv, skinIndex: I, skinWeight: W } = p.attrs, n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const x = P.array[v * 3], y = P.array[v * 3 + 1], z = P.array[v * 3 + 2], a = N.array[v * 4], b = N.array[v * 4 + 1], c = N.array[v * 4 + 2];
      for (let k = 0; k < 4; k++) { const w = W.array[v * 4 + k] / 255; if (!w) continue; const e = M[I.array[v * 4 + k]]; for (let r = 0; r < 3; r++) { pos[v * 3 + r] += w * CM * (e[r] * x + e[4 + r] * y + e[8 + r] * z + e[12 + r]); nor[v * 3 + r] += (w * (e[r] * a + e[4 + r] * b + e[8 + r] * c)) / 127; } }
    }
    const at = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), uv };
    return { mat: p.mat, lod: p.lod.map((ix) => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(ix); g.computeBoundingSphere(); return g; }) };
  }));
}

// people: [{ a: avatar index, pose, t, x, y, z, ry, s }]. ry is the heading in x-z: 0 faces +z.
export class Crowd {
  constructor(people, lod = 0) {
    this.group = new THREE.Group(); this.items = []; const by = new Map(), o = new THREE.Object3D();
    for (const p of people) { const k = `${p.a}|${p.pose}|${p.t}`; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
    for (const list of by.values()) {
      const av = list[0].a < 0 ? guard : avatars[list[0].a];
      for (const part of frozen(av, list[0].pose, list[0].t)) {
        const m = new THREE.InstancedMesh(part.lod[lod], part.mat, list.length); m.castShadow = true; m.receiveShadow = true;
        list.forEach((p, i) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.y = p.ry; o.scale.setScalar(p.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere();
        this.group.add(m); this.items.push([m, part]);
      }
    }
    this.lod = lod;
  }
  clone() { const c = Object.create(Crowd.prototype); c.group = this.group.clone(); c.lod = this.lod; c.items = this.items.map(([, p], i) => [c.group.children[i], p]); return c; }
  detail(lod) { if (lod === this.lod) return; this.lod = lod; for (const [m, p] of this.items) m.geometry = p.lod[lod]; }
}

// A live, motion-captured person.
export class Actor {
  constructor(a, clipName, seed = 0) {
    this.av = a < 0 ? guard : avatars[a]; this.R = rig(this.av); this.group = new THREE.Group(); const inner = new THREE.Group(); inner.scale.setScalar(CM); inner.add(this.R.root); this.group.add(inner);
    const bind = new THREE.Matrix4().fromArray(this.av.meta.bind);
    for (const p of this.av.parts) { const g = new THREE.BufferGeometry(); for (const k in p.attrs) g.setAttribute(k, p.attrs[k]); g.setIndex(p.lod[0]); const m = new THREE.SkinnedMesh(g, p.mat); m.bindMode = 'attached'; m.bind(this.R.sk, bind); m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 90, 0), 130); inner.add(m); }
    this.t = seed; this.play(clipName);
  }
  play(n) { if (n === this.name) return; this.name = n; this.c = clip(this.av, n); }
  get stride() { return this.c.speed || 0; }
  update(dt) { this.t += dt; pose(this.R, this.c, this.t); }
}
