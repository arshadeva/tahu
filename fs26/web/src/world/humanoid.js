// Pemain 3D low-poly dengan skeleton (1 draw call per pemain).
// Semua bagian tubuh (rambut, baju, celana, kaos kaki, sepatu) di-skin kaku ke tulang,
// jadi tidak mungkin ada rambut melayang / baju lepas dari badan.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BONES = [
  'root', 'hips', 'spine', 'chest', 'neck', 'head',
  'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = {
  root: null, hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  upperArmL: 'chest', foreArmL: 'upperArmL', handL: 'foreArmL',
  upperArmR: 'chest', foreArmR: 'upperArmR', handR: 'foreArmR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL',
  thighR: 'hips', shinR: 'thighR', footR: 'shinR',
};
// Badan menghadap +Z. Kiri pemain = +X.
const OFFSET = {
  root: [0, 0, 0], hips: [0, 0.96, 0], spine: [0, 0.1, 0], chest: [0, 0.2, 0],
  neck: [0, 0.24, 0], head: [0, 0.08, 0],
  upperArmL: [0.2, 0.18, 0], foreArmL: [0, -0.28, 0], handL: [0, -0.25, 0],
  upperArmR: [-0.2, 0.18, 0], foreArmR: [0, -0.28, 0], handR: [0, -0.25, 0],
  thighL: [0.095, -0.03, 0], shinL: [0, -0.44, 0], footL: [0, -0.42, 0],
  thighR: [-0.095, -0.03, 0], shinR: [0, -0.44, 0], footR: [0, -0.42, 0],
};
const REST_WORLD = {};
for (const n of BONES) {
  const o = OFFSET[n];
  const p = PARENT[n] ? REST_WORLD[PARENT[n]] : [0, 0, 0];
  REST_WORLD[n] = [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
}

const _c = new THREE.Color();
function part(geo, bone, color, tx = 0, ty = 0, tz = 0, sx = 1, sy = 1, sz = 1) {
  geo = geo.index ? geo : geo;
  if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
  geo.translate(tx, ty, tz);
  const pos = geo.attributes.position;
  const n = pos.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const c = typeof color === 'function' ? color(pos.getX(i), pos.getY(i), pos.getZ(i)) : color;
    _c.set(c);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const w = REST_WORLD[bone];
  geo.translate(w[0], w[1], w[2]);
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = B[bone]; sw[i * 4] = 1; }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  if (!geo.index) geo = geo; // semua geometri bawaan three sudah ber-index
  return geo;
}

const SKIN_TONES = ['#f1c7a5', '#e0ac85', '#c68863', '#a86b47', '#8a5233', '#5e3820'];
const HAIR_COLORS = ['#1a1410', '#2b1d14', '#4a3020', '#7a5230', '#c9a060', '#0d0d0d'];
export { SKIN_TONES, HAIR_COLORS };

/**
 * opts: {shirt, shirt2, shorts, socks, boots, skin, hair, hairStyle(0-3), gloves, height}
 */
export function buildHumanoidGeometry(o) {
  const skin = o.skin || SKIN_TONES[1];
  const shirt = o.shirt || '#d22';
  const shirt2 = o.shirt2 || shirt;
  const shorts = o.shorts || '#fff';
  const socks = o.socks || shirt;
  const boots = o.boots || '#111';
  const hair = o.hair || HAIR_COLORS[0];
  const gloves = o.gloves || skin;
  const parts = [];
  const cap = (r, l, seg = 7) => new THREE.CapsuleGeometry(r, l, 2, seg);
  const cyl = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
  const sph = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);

  // Celana (pinggul)
  parts.push(part(cyl(0.168, 0.185, 0.26), 'hips', shorts, 0, -0.05, 0, 1, 1, 0.7));
  // Perut & dada (jersey) — garis tengah warna kedua bila ada
  const jersey = (x, y, z) => (Math.abs(x) < 0.045 && z > 0 && shirt2 !== shirt ? shirt2 : shirt);
  parts.push(part(cyl(0.158, 0.163, 0.26), 'spine', jersey, 0, 0.1, 0, 1, 1, 0.64));
  parts.push(part(cyl(0.21, 0.165, 0.3), 'chest', jersey, 0, 0.12, 0, 1, 1, 0.6));
  // Bahu membulat
  parts.push(part(sph(0.078, 8, 6), 'chest', shirt, 0.175, 0.2, 0));
  parts.push(part(sph(0.078, 8, 6), 'chest', shirt, -0.175, 0.2, 0));
  // Leher + kepala
  parts.push(part(cyl(0.05, 0.056, 0.14, 8), 'neck', skin, 0, 0.04, 0));
  parts.push(part(sph(0.105, 12, 10), 'head', skin, 0, 0.11, 0.005, 0.92, 1.08, 1));
  // Telinga, hidung, mata
  parts.push(part(sph(0.025, 5, 4), 'head', skin, 0.095, 0.11, 0, 0.6, 1, 1));
  parts.push(part(sph(0.025, 5, 4), 'head', skin, -0.095, 0.11, 0, 0.6, 1, 1));
  parts.push(part(new THREE.BoxGeometry(0.026, 0.04, 0.03), 'head', skin, 0, 0.095, 0.105));
  parts.push(part(sph(0.013, 5, 4), 'head', '#1b1b1b', 0.034, 0.125, 0.094));
  parts.push(part(sph(0.013, 5, 4), 'head', '#1b1b1b', -0.034, 0.125, 0.094));
  // Rambut (menempel di tulang kepala — tidak pernah melayang)
  const hs = o.hairStyle ?? 0;
  if (hs !== 3) {
    const thetaLen = hs === 1 ? 1.05 : hs === 2 ? 1.45 : 1.25;
    const g = new THREE.SphereGeometry(0.113, 12, 7, 0, Math.PI * 2, 0, thetaLen);
    // geser sedikit ke belakang supaya dahi terlihat
    parts.push(part(g, 'head', hair, 0, 0.12, -0.012, 0.95, 1.1, 1.04));
    if (hs === 2) parts.push(part(new THREE.BoxGeometry(0.05, 0.05, 0.2), 'head', hair, 0, 0.235, -0.01));
  } else {
    parts.push(part(new THREE.SphereGeometry(0.108, 12, 6, 0, Math.PI * 2, 0, 1.0), 'head', hair, 0, 0.113, -0.008, 0.95, 1.1, 1.03));
  }
  for (const s of ['L', 'R']) {
    const sx = s === 'L' ? 1 : -1;
    // Lengan atas + lengan baju (bagian terpisah = batas warna tajam)
    parts.push(part(cap(0.046, 0.2), 'upperArm' + s, skin, 0, -0.13, 0));
    parts.push(part(cyl(0.064, 0.058, 0.14, 9), 'upperArm' + s, shirt, 0, -0.05, 0));
    parts.push(part(cap(0.041, 0.18), 'foreArm' + s, skin, 0, -0.12, 0));
    if (gloves !== skin) parts.push(part(cyl(0.05, 0.047, 0.06, 8), 'foreArm' + s, gloves, 0, -0.22, 0));
    parts.push(part(sph(0.047, 7, 6), 'hand' + s, gloves, 0, -0.045, 0.005, 0.75, 1.15, 0.6));
    // Paha: kulit + celana sampai tengah paha
    parts.push(part(cap(0.077, 0.3), 'thigh' + s, skin, 0.004 * sx, -0.21, 0));
    parts.push(part(cyl(0.098, 0.09, 0.22, 10), 'thigh' + s, shorts, 0.006 * sx, -0.07, 0));
    // Lutut kulit + kaos kaki tinggi
    parts.push(part(cap(0.056, 0.1), 'shin' + s, skin, 0, -0.07, -0.004));
    parts.push(part(cyl(0.064, 0.05, 0.33, 9), 'shin' + s, socks, 0, -0.24, -0.006));
    // Sepatu + sol
    parts.push(part(new THREE.BoxGeometry(0.096, 0.06, 0.25), 'foot' + s, boots, 0, -0.025, 0.055));
    parts.push(part(new THREE.BoxGeometry(0.1, 0.018, 0.262), 'foot' + s, '#ececec', 0, -0.064, 0.056));
  }
  // Normalisasi atribut: buang uv supaya merge seragam
  for (const g of parts) g.deleteAttribute('uv');
  const merged = mergeGeometries(parts, false);
  merged.computeBoundingSphere();
  merged.boundingSphere.radius = 2.2;
  return merged;
}

const _mat = { mat: null };
export function humanoidMaterial() {
  if (!_mat.mat) _mat.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  return _mat.mat;
}

export const POSE_LEN = BONES.length * 3 + 4; // + [hipsY, rootRotX, rootRotZ, hipsX]
export const EX = BONES.length * 3;

export class Humanoid {
  constructor(opts) {
    const geo = buildHumanoidGeometry(opts);
    this.bones = BONES.map((n) => {
      const b = new THREE.Bone();
      b.name = n;
      b.position.fromArray(OFFSET[n]);
      return b;
    });
    BONES.forEach((n, i) => { if (PARENT[n]) this.bones[B[PARENT[n]]].add(this.bones[i]); });
    const mat = opts.material || humanoidMaterial();
    this.mesh = new THREE.SkinnedMesh(geo, mat);
    this.mesh.add(this.bones[0]);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.frustumCulled = true;
    this.cur = new Float32Array(POSE_LEN);
    this.tgt = new Float32Array(POSE_LEN);
    this.height = opts.height || 1;
    this.mesh.scale.setScalar(this.height);
  }
  // Haluskan pose ke target lalu terapkan ke tulang
  apply(dt, rate = 22) {
    const k = 1 - Math.exp(-rate * dt);
    const c = this.cur, t = this.tgt;
    for (let i = 0; i < POSE_LEN; i++) c[i] += (t[i] - c[i]) * k;
    const bs = this.bones;
    for (let i = 1; i < bs.length; i++) {
      bs[i].rotation.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
    }
    bs[1].position.y = 0.96 + c[EX];
    bs[1].position.x = c[EX + 3];
    bs[0].rotation.set(c[EX + 1], 0, c[EX + 2]);
  }
  snap() { this.cur.set(this.tgt); }
}

// ---------- Pose prosedural ----------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export { clamp, lerp, smooth };

function set(p, bone, x, y, z) { const i = B[bone] * 3; p[i] = x; p[i + 1] = y; p[i + 2] = z; }
function add(p, bone, x, y, z) { const i = B[bone] * 3; p[i] += x; p[i + 1] += y; p[i + 2] += z; }

/** Lari/jalan natural: badan tegak, ayunan tangan berlawanan kaki. */
export function poseLocomotion(p, phase, speed, t, turn = 0, gk = false) {
  p.fill(0);
  const s = clamp(speed / 7.5, 0, 1);
  const run = smooth(1.6, 3.6, speed);
  const moving = smooth(0.05, 0.6, speed);
  const amp = lerp(0.28, 0.78, s) * moving;
  for (let k = 0; k < 2; k++) {
    const side = k === 0 ? 'L' : 'R';
    const ph = phase + (k === 0 ? 0 : Math.PI);
    const sn = Math.sin(ph), cs = Math.cos(ph);
    // Paha (negatif = maju)
    const thigh = -amp * sn - 0.06 * run * moving;
    // Lutut: menekuk saat kaki ayun ke depan, hampir lurus saat menapak
    const swing = Math.pow(Math.max(0, Math.cos(ph - 0.45)), 1.4);
    const knee = (lerp(0.12, 0.28, run) + lerp(0.45, 1.75, s * run + 0.2 * (1 - run) * s) * swing) * moving + 0.06;
    // Pergelangan: jinjit saat dorongan, rata saat mendarat
    const foot = (0.32 * run * Math.max(0, -sn) * s + 0.25 * swing * run - 0.08 * Math.max(0, sn)) * moving;
    set(p, 'thigh' + side, thigh, 0, (k === 0 ? -1 : 1) * 0.02);
    set(p, 'shin' + side, knee, 0, 0);
    set(p, 'foot' + side, foot - 0.04, 0, 0);
    // Lengan: berlawanan dengan kaki di sisi yang sama
    const armAmp = lerp(0.18, 0.85, s) * moving;
    const sideSign = k === 0 ? 1 : -1;
    set(p, 'upperArm' + side, armAmp * sn + 0.05, -0.08 * sideSign * run, sideSign * lerp(0.1, 0.16, run));
    const elbow = -(lerp(0.18, 1.45, run * (0.4 + 0.6 * s) + 0.15 * moving) + 0.22 * s * run * Math.max(0, -sn));
    set(p, 'foreArm' + side, elbow, 0, 0);
    set(p, 'hand' + side, 0, 0, 0);
  }
  // Pantulan vertikal (terendah saat kaki menapak), sedikit turun saat lari
  const bounce = lerp(0.01, 0.045, s) * moving;
  p[EX] = -bounce * Math.cos(2 * phase) - 0.025 * run - 0.012 * moving;
  // Rotasi pinggul & dada berlawanan (natural), badan TETAP TEGAK
  set(p, 'hips', 0.0, -0.13 * s * moving * Math.sin(phase), 0.025 * moving * Math.cos(phase) - turn * 0.1);
  set(p, 'spine', 0.025 + 0.03 * s, 0.07 * s * Math.sin(phase), 0);
  set(p, 'chest', 0.01, 0.12 * s * Math.sin(phase), turn * 0.04);
  set(p, 'neck', -0.03 - 0.03 * s, -0.08 * s * Math.sin(phase), 0);
  set(p, 'head', -0.01, -0.06 * s * Math.sin(phase), 0);
  // Idle: napas + menggeser berat badan
  if (moving < 1) {
    const idle = 1 - moving;
    const br = Math.sin(t * 2.1);
    add(p, 'chest', 0.015 * br * idle, 0, 0);
    add(p, 'hips', 0, 0, 0.02 * Math.sin(t * 0.6) * idle);
    add(p, 'thighL', -0.06 * idle, 0.05 * idle, 0.02 * idle);
    add(p, 'thighR', -0.02 * idle, -0.05 * idle, -0.02 * idle);
    add(p, 'shinL', 0.1 * idle, 0, 0);
    add(p, 'shinR', 0.05 * idle, 0, 0);
    add(p, 'footL', -0.04 * idle, 0, 0);
    add(p, 'upperArmL', 0.02 * br * idle, 0, 0.02 * idle);
    add(p, 'upperArmR', -0.02 * br * idle, 0, -0.02 * idle);
    add(p, 'foreArmL', -0.15 * idle, 0, 0);
    add(p, 'foreArmR', -0.15 * idle, 0, 0);
    if (gk) {
      // Kuda-kuda kiper
      add(p, 'thighL', -0.45 * idle, 0.12 * idle, 0.12 * idle);
      add(p, 'thighR', -0.45 * idle, -0.12 * idle, -0.12 * idle);
      add(p, 'shinL', 0.8 * idle, 0, 0);
      add(p, 'shinR', 0.85 * idle, 0, 0);
      add(p, 'footL', -0.35 * idle, 0, 0);
      add(p, 'footR', -0.4 * idle, 0, 0);
      add(p, 'spine', 0.22 * idle, 0, 0);
      add(p, 'neck', -0.2 * idle, 0, 0);
      add(p, 'upperArmL', -0.55 * idle, 0, 0.45 * idle);
      add(p, 'upperArmR', -0.55 * idle, 0, -0.45 * idle);
      add(p, 'foreArmL', -0.5 * idle, 0, 0);
      add(p, 'foreArmR', -0.5 * idle, 0, 0);
      p[EX] -= 0.16 * idle;
    }
  }
}

/** Aksi berwaktu. u = 0..1. side: 'L'|'R' kaki yang menendang. Menimpa pose dasar. */
export function poseAction(p, type, u, side = 'R', extra = 0, opt = null) {
  const o = side === 'L' ? 'R' : 'L';
  const sg = side === 'L' ? 1 : -1; // arah lateral kaki penendang
  switch (type) {
    case 'shoot':
    case 'pass':
    case 'chip': {
      const shoot = type === 'shoot';
      const pw = shoot ? 0.7 + 0.3 * extra : 0.45;
      // windup 0-0.4, strike 0.4-0.55, follow 0.55-1
      let th, kn, ft;
      if (u < 0.4) { const a = smooth(0, 0.4, u); th = lerp(0, 0.55 * pw + 0.1, a); kn = lerp(0.2, 1.5 * pw + 0.2, a); ft = lerp(0, 0.5, a); }
      else if (u < 0.55) { const a = smooth(0.4, 0.55, u); th = lerp(0.55 * pw + 0.1, -0.9 * pw, a); kn = lerp(1.5 * pw + 0.2, 0.08, a); ft = lerp(0.5, shoot ? 0.6 : 0.1, a); }
      else { const a = smooth(0.55, 1, u); th = lerp(-0.9 * pw, -0.15, a); kn = lerp(0.08, 0.25, a); ft = lerp(shoot ? 0.6 : 0.1, 0, a); }
      const inside = type === 'pass' ? 0.55 : 0; // passing pakai kaki bagian dalam
      set(p, 'thigh' + side, th, -sg * inside * 0.9, sg * 0.05);
      set(p, 'shin' + side, kn, 0, 0);
      set(p, 'foot' + side, ft, -sg * inside * 0.5, 0);
      set(p, 'thigh' + o, -0.25, 0, -sg * 0.04);
      set(p, 'shin' + o, 0.35, 0, 0);
      set(p, 'foot' + o, -0.1, 0, 0);
      const arm = smooth(0.2, 0.5, u) * (1 - smooth(0.75, 1, u));
      set(p, 'upperArm' + o, -0.4 * arm, 0, -sg * (0.25 + 0.6 * arm * pw));
      set(p, 'upperArm' + side, 0.3 * arm, 0, sg * (0.15 + 0.35 * arm));
      set(p, 'foreArm' + o, -0.5, 0, 0);
      set(p, 'foreArm' + side, -0.4, 0, 0);
      set(p, 'spine', shoot ? 0.08 + 0.1 * arm : 0.06, sg * 0.12 * arm, -sg * 0.05 * arm);
      set(p, 'chest', 0.02, -sg * 0.15 * arm, 0);
      set(p, 'neck', 0.15, 0, 0);
      set(p, 'hips', 0, -sg * 0.18 * arm, 0);
      p[EX] = -0.05 - 0.03 * arm;
      break;
    }
    case 'tackle': {
      const a = smooth(0, 0.3, u) * (1 - smooth(0.65, 1, u));
      set(p, 'thigh' + side, -1.0 * a, sg * 0.35 * a, sg * 0.35 * a);
      set(p, 'shin' + side, 0.15, 0, 0);
      set(p, 'foot' + side, -0.3 * a, sg * 0.8 * a, 0);
      set(p, 'thigh' + o, -0.6 * a, 0, 0);
      set(p, 'shin' + o, 1.2 * a, 0, 0);
      set(p, 'foot' + o, -0.5 * a, 0, 0);
      set(p, 'spine', 0.15 * a, 0, -sg * 0.1 * a);
      set(p, 'upperArmL', -0.3 * a, 0, 0.6 * a);
      set(p, 'upperArmR', -0.3 * a, 0, -0.6 * a);
      set(p, 'foreArmL', -0.6, 0, 0); set(p, 'foreArmR', -0.6, 0, 0);
      p[EX] = -0.25 * a;
      break;
    }
    case 'dive': {
      // extra: -1/+1 arah lompat (lokal: +1 = ke kiri pemain/+X). opt.diveH = tinggi bola (0..1), opt.diveF = skala lompatan
      // Badan benar-benar melayang: (sudut roll, geser lateral pinggul, tinggi pinggul) per keyframe
      const dir = extra < 0 ? -1 : 1;
      const hn = opt && opt.diveH != null ? opt.diveH : 0.35, f = opt && opt.diveF != null ? opt.diveF : 1;
      const Hf = 0.32 + 0.95 * hn;
      const K = [
        [0, 0, 0, 0.96],
        [0.1, 0.22 * f, 0.2 * f, 0.78],
        [0.3, 1.38 * f, 0.95 * f, lerp(0.96, Hf, f)],
        [0.5, 1.5 * f, 1.05 * f, lerp(0.96, 0.32, f)],
        [0.74, 1.5 * f, 1.05 * f, lerp(0.96, 0.32, f)],
        [0.87, 0.8 * f, 0.55 * f, lerp(0.96, 0.62, f)],
        [1, 0, 0, 0.96],
      ];
      let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
      const A = K[i], Bk = K[i + 1], w = smooth(A[0], Bk[0], u);
      const th = lerp(A[1], Bk[1], w), L = lerp(A[2], Bk[2], w), H = lerp(A[3], Bk[3], w);
      // posisi pinggul dalam ruang root (root diputar -dir*th di sumbu Z)
      const hx = L * Math.cos(th) - H * Math.sin(th), hy = L * Math.sin(th) + H * Math.cos(th);
      p[EX + 2] = -dir * th;
      p[EX] = hy - 0.96;
      p[EX + 3] = dir * hx;
      const k = clamp(th / 1.4, 0, 1); // seberapa "terbang"
      const fly = smooth(0.12, 0.3, u) * (1 - smooth(0.8, 0.95, u));
      // tangan lurus ke arah bola (di atas kepala), lengan jauh sedikit lebih rendah
      set(p, 'upperArmL', -0.3 * fly, 0, (dir > 0 ? 2.9 : 2.5) * fly + 0.1 * (1 - fly));
      set(p, 'upperArmR', -0.3 * fly, 0, -(dir > 0 ? 2.5 : 2.9) * fly - 0.1 * (1 - fly));
      set(p, 'foreArmL', -0.15 * fly, 0, 0); set(p, 'foreArmR', -0.15 * fly, 0, 0);
      set(p, 'thighL', -0.25 * k, 0, -0.2 * k * dir);
      set(p, 'thighR', -0.05 * k, 0, -0.2 * k * dir);
      set(p, 'shinL', 0.55 * k, 0, 0); set(p, 'shinR', 0.25 * k, 0, 0);
      set(p, 'footL', 0.3 * k, 0, 0); set(p, 'footR', 0.3 * k, 0, 0);
      set(p, 'spine', 0.02, 0, 0.08 * dir * k);
      set(p, 'neck', -0.1 * k, 0, 0.1 * dir * k);
      // pinggul lebih rendah dari panjang kaki -> tekuk lutut supaya kaki tidak menembus lantai
      const def = Math.max(0, 0.95 - hy);
      if (def > 0) {
        const bend = 2 * Math.acos(clamp(1 - def / 0.86, -1, 1));
        add(p, 'thighL', -bend * 0.5, 0, 0); add(p, 'thighR', -bend * 0.5, 0, 0);
        add(p, 'shinL', bend, 0, 0); add(p, 'shinR', bend, 0, 0);
        add(p, 'footL', -bend * 0.5, 0, 0); add(p, 'footR', -bend * 0.5, 0, 0);
      }
      break;
    }
    case 'signal': { // isyarat wasit: tangan lurus ke atas (extra 0) / menunjuk ke samping (extra ±1)
      const a = smooth(0, 0.15, u) * (1 - smooth(0.85, 1, u));
      if (extra === 0) { set(p, 'upperArmR', -2.95 * a, 0, -0.08 * a); set(p, 'foreArmR', -0.05 * a, 0, 0); }
      else if (extra > 0) { set(p, 'upperArmL', -0.15 * a, 0, 1.45 * a); set(p, 'foreArmL', -0.05 * a, 0, 0); }
      else { set(p, 'upperArmR', -0.15 * a, 0, -1.45 * a); set(p, 'foreArmR', -0.05 * a, 0, 0); }
      break;
    }
    case 'catch': {
      const a = smooth(0, 0.3, u) * (1 - smooth(0.8, 1, u));
      set(p, 'upperArmL', -1.2 * a, 0, 0.2 * a); set(p, 'upperArmR', -1.2 * a, 0, -0.2 * a);
      set(p, 'foreArmL', -1.2 * a, 0, 0); set(p, 'foreArmR', -1.2 * a, 0, 0);
      set(p, 'spine', 0.25 * a, 0, 0);
      set(p, 'thighL', -0.4 * a, 0, 0); set(p, 'thighR', -0.4 * a, 0, 0);
      set(p, 'shinL', 0.8 * a, 0, 0); set(p, 'shinR', 0.8 * a, 0, 0);
      set(p, 'footL', -0.4 * a, 0, 0); set(p, 'footR', -0.4 * a, 0, 0);
      p[EX] = -0.15 * a;
      break;
    }
    case 'hold': { // kiper memegang bola di dada
      set(p, 'upperArmL', -0.9, 0, 0.1); set(p, 'upperArmR', -0.9, 0, -0.1);
      set(p, 'foreArmL', -1.5, -0.3, 0); set(p, 'foreArmR', -1.5, 0.3, 0);
      set(p, 'thighL', -0.05, 0, 0); set(p, 'thighR', -0.05, 0, 0);
      set(p, 'shinL', 0.1, 0, 0); set(p, 'shinR', 0.1, 0, 0);
      break;
    }
    case 'throw': { // kiper melempar/menggelindingkan bola (underarm)
      const back = smooth(0, 0.45, u) * (1 - smooth(0.45, 0.65, u));
      const fwd = smooth(0.45, 0.65, u) * (1 - smooth(0.85, 1, u));
      set(p, 'upperArmR', 1.1 * back - 1.3 * fwd, 0, -0.15);
      set(p, 'foreArmR', -0.2, 0, 0);
      set(p, 'upperArmL', -0.4, 0, 0.3);
      set(p, 'thighL', -0.6 * (back + fwd), 0, 0);
      set(p, 'shinL', 0.6 * (back + fwd), 0, 0);
      set(p, 'thighR', 0.2, 0, 0);
      set(p, 'shinR', 0.6 * (back + fwd), 0, 0);
      set(p, 'spine', 0.35 * (back + fwd), 0.2 * back, 0);
      p[EX] = -0.2 * (back + fwd);
      break;
    }
    case 'celebrate': {
      const j = Math.abs(Math.sin(u * Math.PI * 4));
      set(p, 'upperArmL', -0.4, 0, 2.5); set(p, 'upperArmR', -0.4, 0, -2.5);
      set(p, 'foreArmL', -0.3, 0, 0); set(p, 'foreArmR', -0.3, 0, 0);
      set(p, 'thighL', -0.3 * j, 0, 0); set(p, 'thighR', -0.1 * j, 0, 0);
      set(p, 'shinL', 0.6 * j, 0, 0); set(p, 'shinR', 0.3 * j, 0, 0);
      set(p, 'neck', -0.3, 0, 0);
      p[EX] = 0.18 * j;
      break;
    }
    case 'fall': {
      const a = smooth(0, 0.25, u) * (1 - smooth(0.75, 1, u));
      p[EX + 1] = 1.25 * a;
      p[EX] = -0.62 * a;
      set(p, 'upperArmL', -1.6 * a, 0, 0.4 * a); set(p, 'upperArmR', -1.6 * a, 0, -0.4 * a);
      set(p, 'thighL', 0.2 * a, 0, 0); set(p, 'shinL', 0.4 * a, 0, 0);
      set(p, 'thighR', 0.1 * a, 0, 0); set(p, 'shinR', 0.6 * a, 0, 0);
      break;
    }
    case 'juggle': { // kaki menyentuh bola ringan
      const a = Math.sin(clamp(u, 0, 1) * Math.PI);
      set(p, 'thigh' + side, -0.75 * a, 0, 0);
      set(p, 'shin' + side, 0.75 * a + 0.05, 0, 0);
      set(p, 'foot' + side, -0.15 * a, 0, 0);
      set(p, 'thigh' + o, -0.08, 0, 0); set(p, 'shin' + o, 0.22, 0, 0);
      set(p, 'upperArmL', -0.1, 0, 0.45 * a + 0.15); set(p, 'upperArmR', -0.1, 0, -0.45 * a - 0.15);
      set(p, 'foreArmL', -0.5, 0, 0); set(p, 'foreArmR', -0.5, 0, 0);
      set(p, 'spine', 0.05, 0, 0); set(p, 'neck', 0.3, 0, 0); set(p, 'head', 0.15, 0, 0);
      p[EX] = -0.04;
      break;
    }
    case 'knee': {
      const a = Math.sin(clamp(u, 0, 1) * Math.PI);
      set(p, 'thigh' + side, -1.55 * a, 0, 0);
      set(p, 'shin' + side, 1.6 * a + 0.05, 0, 0);
      set(p, 'foot' + side, 0.2 * a, 0, 0);
      set(p, 'thigh' + o, -0.05, 0, 0); set(p, 'shin' + o, 0.18, 0, 0);
      set(p, 'upperArmL', 0, 0, 0.5 * a + 0.2); set(p, 'upperArmR', 0, 0, -0.5 * a - 0.2);
      set(p, 'foreArmL', -0.5, 0, 0); set(p, 'foreArmR', -0.5, 0, 0);
      set(p, 'neck', 0.35, 0, 0); set(p, 'head', 0.2, 0, 0);
      p[EX] = 0.02 * a;
      break;
    }
    case 'head': {
      const a = Math.sin(clamp(u, 0, 1) * Math.PI);
      set(p, 'neck', -0.35 + 0.25 * a, 0, 0);
      set(p, 'head', -0.3 + 0.2 * a, 0, 0);
      set(p, 'spine', -0.08, 0, 0);
      set(p, 'thighL', -0.2 * a, 0, 0.05); set(p, 'thighR', -0.2 * a, 0, -0.05);
      set(p, 'shinL', 0.45 * a, 0, 0); set(p, 'shinR', 0.45 * a, 0, 0);
      set(p, 'footL', -0.25 * a, 0, 0); set(p, 'footR', -0.25 * a, 0, 0);
      set(p, 'upperArmL', 0, 0, 0.7); set(p, 'upperArmR', 0, 0, -0.7);
      set(p, 'foreArmL', -0.7, 0, 0); set(p, 'foreArmR', -0.7, 0, 0);
      p[EX] = -0.08 * (1 - a) + 0.12 * a;
      break;
    }
    case 'atw': { // around the world: kaki memutari bola
      const a = clamp(u, 0, 1);
      const ang = a * Math.PI * 2;
      const lift = Math.sin(a * Math.PI);
      set(p, 'thigh' + side, -0.55 * lift - 0.2 * Math.sin(ang) * lift, sg * 0.9 * Math.cos(ang) * lift, sg * 0.45 * (1 - Math.cos(ang)) * lift);
      set(p, 'shin' + side, 0.7 * lift + 0.1, 0, 0);
      set(p, 'foot' + side, -0.2 * lift, 0, 0);
      set(p, 'thigh' + o, -0.1, 0, 0); set(p, 'shin' + o, 0.3, 0, 0);
      set(p, 'upperArmL', -0.2, 0, 0.7); set(p, 'upperArmR', -0.2, 0, -0.7);
      set(p, 'foreArmL', -0.4, 0, 0); set(p, 'foreArmR', -0.4, 0, 0);
      set(p, 'neck', 0.35, 0, 0); set(p, 'spine', 0.05, 0, -sg * 0.1 * lift);
      p[EX] = 0.05 * lift;
      break;
    }
    case 'stall': { // bola diam di punggung kaki
      set(p, 'thigh' + side, -0.55, 0, 0);
      set(p, 'shin' + side, 0.55, 0, 0);
      set(p, 'foot' + side, -0.25, 0, 0);
      set(p, 'thigh' + o, -0.06, 0, 0); set(p, 'shin' + o, 0.25, 0, 0);
      set(p, 'upperArmL', -0.1, 0, 0.75); set(p, 'upperArmR', -0.1, 0, -0.75);
      set(p, 'foreArmL', -0.3, 0, 0); set(p, 'foreArmR', -0.3, 0, 0);
      set(p, 'neck', 0.35, 0, 0); set(p, 'head', 0.15, 0, 0);
      p[EX] = -0.03;
      break;
    }
    case 'sole': { // pisada / sole drag (skill futsal)
      const a = Math.sin(clamp(u, 0, 1) * Math.PI);
      set(p, 'thigh' + side, -0.45 * a, 0, 0);
      set(p, 'shin' + side, 0.35 * a, 0, 0);
      set(p, 'foot' + side, -0.55 * a, 0, 0);
      set(p, 'thigh' + o, -0.15, 0, 0); set(p, 'shin' + o, 0.35, 0, 0);
      set(p, 'upperArmL', -0.1, 0, 0.45); set(p, 'upperArmR', -0.1, 0, -0.45);
      set(p, 'foreArmL', -0.6, 0, 0); set(p, 'foreArmR', -0.6, 0, 0);
      set(p, 'neck', 0.15, 0, 0);
      p[EX] = -0.05;
      break;
    }
    case 'trap': {
      const a = Math.sin(clamp(u, 0, 1) * Math.PI);
      set(p, 'thigh' + side, -0.35 * a, -sg * 0.5 * a, 0);
      set(p, 'shin' + side, 0.35 * a, 0, 0);
      set(p, 'foot' + side, -0.1 * a, -sg * 0.3 * a, 0);
      set(p, 'thigh' + o, -0.1, 0, 0); set(p, 'shin' + o, 0.25, 0, 0);
      set(p, 'upperArmL', 0, 0, 0.3); set(p, 'upperArmR', 0, 0, -0.3);
      set(p, 'foreArmL', -0.5, 0, 0); set(p, 'foreArmR', -0.5, 0, 0);
      set(p, 'neck', 0.2, 0, 0);
      p[EX] = -0.04;
      break;
    }
  }
}

// Bone yang dikendalikan aksi (sisanya dari locomotion)
export const ACTION_FULL = new Set(['dive', 'fall', 'celebrate', 'catch', 'hold', 'throw', 'juggle', 'knee', 'head', 'atw', 'stall', 'shoot', 'pass', 'chip', 'tackle', 'sole', 'trap']);
