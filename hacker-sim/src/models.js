// Model 3D low-poly: manusia & mobil (dibuat dari kotak, tanpa aset luar)
import * as THREE from 'three';

const matCache = new Map();
export function mat(color, emissive = 0, ei = 1) {
  const k = color + ':' + emissive + ':' + ei;
  if (!matCache.has(k)) {
    matCache.set(k, new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: ei }));
  }
  return matCache.get(k);
}
const geoCache = new Map();
export function boxGeo(w, h, d) {
  const k = w + ',' + h + ',' + d;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(k);
}
function part(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat(color));
  m.position.set(x, y, z);
  return m;
}

let shadowTex = null;
function blobShadow(size) {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03;
  return m;
}

export const SKINS = [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0x6b4423];
export const SHIRTS = [0xc0392b, 0x2980b9, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xecf0f1, 0x34495e, 0xe67e22, 0x16a085, 0xd35400];
export const PANTS = [0x1c2833, 0x2c3e50, 0x5d4037, 0x1a237e, 0x333333, 0x6d6d6d];
export const HAIRS = [0x0d0d0d, 0x2b1b0e, 0x4a3221, 0x111111];

export function createHuman(o = {}) {
  const skin = o.skin ?? SKINS[1], shirt = o.shirt ?? 0x3355aa, pants = o.pants ?? 0x222222, hair = o.hair ?? 0x111111;
  const shoes = o.shoes ?? 0x151515;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const hips = new THREE.Group(); hips.position.y = 0.95; body.add(hips);
  hips.add(part(0.42, 0.16, 0.24, pants, 0, 0.02, 0));
  const torso = part(0.5, 0.6, 0.28, shirt, 0, 0.38, 0); hips.add(torso);
  hips.add(part(0.14, 0.08, 0.14, skin, 0, 0.72, 0)); // leher
  const head = new THREE.Group(); head.position.y = 0.92; hips.add(head);
  head.add(part(0.28, 0.3, 0.28, skin, 0, 0, 0));
  head.add(part(0.3, 0.1, 0.3, hair, 0, 0.15, -0.01));
  head.add(part(0.3, 0.2, 0.06, hair, 0, 0.05, -0.13));
  head.add(part(0.05, 0.04, 0.02, 0x111111, -0.07, 0.03, 0.145));
  head.add(part(0.05, 0.04, 0.02, 0x111111, 0.07, 0.03, 0.145));
  if (o.hood) {
    head.add(part(0.34, 0.36, 0.08, shirt, 0, 0.02, -0.16));
    head.add(part(0.06, 0.36, 0.3, shirt, -0.17, 0.02, -0.02));
    head.add(part(0.06, 0.36, 0.3, shirt, 0.17, 0.02, -0.02));
    head.add(part(0.34, 0.07, 0.32, shirt, 0, 0.19, -0.02));
  }
  if (o.cap) {
    head.add(part(0.31, 0.09, 0.31, o.cap, 0, 0.18, 0));
    head.add(part(0.3, 0.03, 0.14, o.cap, 0, 0.14, 0.2));
  }
  if (o.glasses) head.add(part(0.26, 0.05, 0.02, 0x0a0a0a, 0, 0.04, 0.15));
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.32, 0.62, 0); hips.add(sh);
    sh.add(part(0.14, 0.32, 0.15, shirt, 0, -0.15, 0));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(part(0.12, 0.28, 0.13, o.longSleeve === false ? skin : shirt, 0, -0.14, 0));
    el.add(part(0.11, 0.11, 0.12, skin, 0, -0.32, 0));
    arms.push({ sh, el });
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hp = new THREE.Group(); hp.position.set(s * 0.12, 0, 0); hips.add(hp);
    hp.add(part(0.18, 0.46, 0.2, pants, 0, -0.23, 0));
    const kn = new THREE.Group(); kn.position.y = -0.46; hp.add(kn);
    kn.add(part(0.16, 0.42, 0.18, pants, 0, -0.21, 0));
    kn.add(part(0.18, 0.09, 0.3, shoes, 0, -0.45, 0.05));
    legs.push({ hp, kn });
  }
  root.add(blobShadow(1.1));
  root.userData.h = { body, hips, head, arms, legs, phase: Math.random() * 6, torso };
  return root;
}

// mode: 'walk' | 'idle' | 'type' | 'wave'
export function animateHuman(h, dt, speed, mode = 'walk') {
  const d = h.userData.h;
  const k = Math.min(1, speed / 4);
  if (mode === 'type') {
    d.phase += dt * 12;
    for (let i = 0; i < 2; i++) {
      d.arms[i].sh.rotation.x = -1.0 + Math.sin(d.phase + i * 2) * 0.05;
      d.arms[i].el.rotation.x = -0.5;
      d.legs[i].hp.rotation.x = 0; d.legs[i].kn.rotation.x = 0;
    }
    d.head.rotation.x = 0.1; d.body.position.y = 0;
    return;
  }
  if (speed > 0.1) {
    d.phase += dt * (3 + speed * 1.6);
    const s = Math.sin(d.phase);
    const amp = 0.35 + 0.4 * k;
    d.legs[0].hp.rotation.x = s * amp; d.legs[1].hp.rotation.x = -s * amp;
    d.legs[0].kn.rotation.x = Math.max(0, -Math.sin(d.phase - 0.6)) * amp * 1.4;
    d.legs[1].kn.rotation.x = Math.max(0, Math.sin(d.phase - 0.6)) * amp * 1.4;
    d.arms[0].sh.rotation.x = -s * amp * 0.9; d.arms[1].sh.rotation.x = s * amp * 0.9;
    d.arms[0].el.rotation.x = -0.3 - k * 0.6; d.arms[1].el.rotation.x = -0.3 - k * 0.6;
    d.body.position.y = Math.abs(Math.cos(d.phase)) * 0.05 * (0.5 + k);
    d.hips.rotation.x = 0.05 + k * 0.12;
    d.head.rotation.x = -k * 0.08;
  } else {
    d.phase += dt * 2;
    const b = Math.sin(d.phase) * 0.015;
    for (let i = 0; i < 2; i++) {
      d.legs[i].hp.rotation.x *= 0.8; d.legs[i].kn.rotation.x *= 0.8;
      d.arms[i].sh.rotation.x *= 0.8; d.arms[i].el.rotation.x = -0.12;
    }
    if (mode === 'wave') { d.arms[1].sh.rotation.z = 2.6 + Math.sin(d.phase * 4) * 0.3; }
    d.hips.rotation.x *= 0.8;
    d.body.position.y = b; d.head.rotation.x = 0;
  }
}

export const CAR_COLORS = [0xd32f2f, 0x1976d2, 0xfbc02d, 0x388e3c, 0xeeeeee, 0x212121, 0x7b1fa2, 0xf57c00, 0x607d8b, 0x00838f];

export function createCar(color = 0xd32f2f, police = false) {
  const g = new THREE.Group();
  const bodyCol = police ? 0xf2f2f2 : color;
  g.add(part(1.9, 0.6, 4.1, bodyCol, 0, 0.6, 0));
  if (police) { g.add(part(1.92, 0.2, 2.0, 0x0d2b8a, 0, 0.62, 0)); }
  g.add(part(1.7, 0.55, 2.1, police ? 0xf2f2f2 : color, 0, 1.15, -0.25));
  g.add(part(1.72, 0.42, 1.9, 0x1a2633, 0, 1.17, -0.25)); // kaca
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wm = mat(0x111111);
  for (const [x, z] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) {
    const w = new THREE.Mesh(wheelGeo, wm); w.position.set(x, 0.38, z); g.add(w);
  }
  const hl = new THREE.Mesh(boxGeo(0.35, 0.15, 0.05), mat(0xffffee, 0xffffcc, 1));
  for (const x of [-0.65, 0.65]) { const m = hl.clone(); m.position.set(x, 0.7, 2.06); g.add(m); }
  const tl = new THREE.Mesh(boxGeo(0.35, 0.15, 0.05), mat(0x660000, 0xff0000, 0.8));
  for (const x of [-0.65, 0.65]) { const m = tl.clone(); m.position.set(x, 0.7, -2.06); g.add(m); }
  if (police) {
    const red = new THREE.Mesh(boxGeo(0.6, 0.16, 0.3), new THREE.MeshLambertMaterial({ color: 0x550000, emissive: 0xff0000, emissiveIntensity: 1 }));
    const blue = new THREE.Mesh(boxGeo(0.6, 0.16, 0.3), new THREE.MeshLambertMaterial({ color: 0x000055, emissive: 0x0044ff, emissiveIntensity: 1 }));
    red.position.set(-0.35, 1.5, -0.2); blue.position.set(0.35, 1.5, -0.2);
    g.add(red, blue);
    g.userData.lights = [red, blue];
  }
  g.add(blobShadow(4.6));
  g.children[g.children.length - 1].scale.set(0.6, 1.1, 1);
  return g;
}
