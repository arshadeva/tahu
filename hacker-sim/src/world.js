// Kota Neo Batavia: grid jalan, gedung, lokasi khusus, collision
import * as THREE from 'three';
import { mat, boxGeo, createHuman, SHIRTS } from './models.js';

export const CELL = 50, N = 6, HALF_BLOCK = 18, LANE = 3.5;
export const ROADS = []; for (let k = 0; k <= N; k++) ROADS.push((k - N / 2) * CELL); // -150..150
export const LIMIT = ROADS[N] + 10;
export const blockCenter = (i) => (i - (N - 1) / 2) * CELL; // -125..125

export const colliders = []; // {x0,x1,z0,z1}
export const rooms = []; // interior rects {x0,x1,z0,z1}
export const locations = []; // titik interaksi
export const windowMats = [];
export const neonMats = [];

function addCol(x0, x1, z0, z1) { colliders.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) }); }

// Dorong lingkaran keluar dari semua kotak. Return true kalau tabrakan.
export function collide(p, r) {
  let hit = false;
  for (const c of colliders) {
    if (p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r) continue;
    const nx = Math.max(c.x0, Math.min(p.x, c.x1));
    const nz = Math.max(c.z0, Math.min(p.z, c.z1));
    let dx = p.x - nx, dz = p.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      hit = true;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2), push = r - d;
        p.x += (dx / d) * push; p.z += (dz / d) * push;
      } else {
        // pusat di dalam kotak: keluarkan lewat sisi terdekat
        const opts = [[p.x - c.x0 + r, -1, 0], [c.x1 - p.x + r, 1, 0], [p.z - c.z0 + r, 0, -1], [c.z1 - p.z + r, 0, 1]];
        opts.sort((a, b) => a[0] - b[0]);
        p.x += opts[0][1] * opts[0][0]; p.z += opts[0][2] * opts[0][0];
      }
    }
  }
  p.x = Math.max(-LIMIT, Math.min(LIMIT, p.x));
  p.z = Math.max(-LIMIT, Math.min(LIMIT, p.z));
  return hit;
}
export function inRoom(p) {
  for (const r of rooms) if (p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1) return r;
  return null;
}

// ---------- tekstur ----------
function windowTexture(seed) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#1a1d24'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const lit = ((seed * 7 + x * 13 + y * 31) % 10) < 5;
    g.fillStyle = lit ? (seed % 2 ? '#ffe39a' : '#bfe6ff') : '#0b0e14';
    g.fillRect(x * 16 + 3, y * 16 + 3, 10, 11);
  }
  g.fillStyle = '#05060a'; g.fillRect(0, 0, 64, 1); // garis gelap utk atap (uv 0,0)
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function textTexture(text, fg, bg, w = 512, h = 128, font = 'bold 64px Arial') {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = fg; g.shadowBlur = 16; g.fillStyle = fg;
  g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function scaledBox(w, h, d, unit = 6) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  // urutan sisi: px, nx, py, ny, pz, nz (4 vertex per sisi)
  const dims = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    const [sw, sh] = dims[f];
    uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(sw / unit)) * (sw ? 1 : 0), uv.getY(i) * Math.max(1, Math.round(sh / unit)) * (sh ? 1 : 0.0));
  }
  return geo;
}

let buildingMats = [];
function building(scene, x, z, w, d, h, tint) {
  const m = new THREE.Mesh(scaledBox(w, h, d), buildingMats[tint % buildingMats.length]);
  m.position.set(x, h / 2, z);
  scene.add(m);
  // atap
  const roof = new THREE.Mesh(boxGeo(w * 0.4, 1.2, d * 0.3), mat(0x2a2d33));
  roof.position.set(x + w * 0.15, h + 0.6, z - d * 0.1); scene.add(roof);
  addCol(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
}

function sign(scene, text, x, y, z, w, h, fg, bg = '#05060a', ry = 0) {
  const t = textTexture(text, fg, bg);
  const m = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1 });
  neonMats.push(m);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  s.position.set(x, y, z); s.rotation.y = ry;
  scene.add(s);
  return s;
}

function at(m, x, y, z) { m.position.set(x, y, z); return m; }

// Monitor PC 3D. Return mesh layar (untuk animasi kamera)
function pcDesk(scene, x, z, rotY = 0, color = 0x6dff9c) {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(boxGeo(1.8, 0.08, 0.8), mat(0x5a3b22)), 0, 0.78, 0));
  for (const sx of [-0.8, 0.8]) g.add(at(new THREE.Mesh(boxGeo(0.08, 0.78, 0.7), mat(0x3a2716)), sx, 0.39, 0));
  g.add(at(new THREE.Mesh(boxGeo(0.9, 0.55, 0.06), mat(0x111111)), 0, 1.22, -0.2));
  const screenMat = new THREE.MeshLambertMaterial({ color: 0x001a0a, emissive: color, emissiveIntensity: 0.55 });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.47), screenMat);
  scr.position.set(0, 1.22, -0.165); g.add(scr);
  g.add(at(new THREE.Mesh(boxGeo(0.1, 0.35, 0.1), mat(0x111111)), 0, 0.95, -0.22));
  g.add(at(new THREE.Mesh(boxGeo(0.6, 0.03, 0.2), mat(0x222222)), 0, 0.83, 0.12));
  g.add(at(new THREE.Mesh(boxGeo(0.35, 0.6, 0.6), mat(0x1a1a1a)), 0.65, 1.12, -0.12));
  // kursi
  g.add(at(new THREE.Mesh(boxGeo(0.55, 0.08, 0.55), mat(0x222a44)), 0, 0.5, 0.75));
  g.add(at(new THREE.Mesh(boxGeo(0.55, 0.6, 0.08), mat(0x222a44)), 0, 0.85, 1.03));
  g.add(at(new THREE.Mesh(boxGeo(0.08, 0.5, 0.08), mat(0x111111)), 0, 0.25, 0.75));
  g.position.set(x, 0, z); g.rotation.y = rotY;
  scene.add(g);
  const cs = Math.abs(Math.cos(rotY)) > 0.5;
  addCol(x - (cs ? 0.9 : 0.4), x + (cs ? 0.9 : 0.4), z - (cs ? 0.4 : 0.9), z + (cs ? 0.4 : 0.9));
  return { group: g, screen: scr, screenMat };
}

function counter(scene, x, z, w) {
  const m = new THREE.Mesh(boxGeo(w, 1.1, 0.8), mat(0x4a4f5a));
  m.position.set(x, 0.55, z); scene.add(m);
  const top = new THREE.Mesh(boxGeo(w + 0.1, 0.08, 0.9), mat(0x8a8f9a));
  top.position.set(x, 1.12, z); scene.add(top);
  addCol(x - w / 2, x + w / 2, z - 0.4, z + 0.4);
}

// Bangunan dengan ruangan terbuka menghadap +z (ke jalan)
function room(scene, cx, cz, o) {
  const w = o.w || 14, d = o.d || 10, h = o.h || 4.5;
  const front = cz + 15, back = front - d, t = 0.4, door = o.door || 3.2;
  const wm = mat(o.wall || 0x3b4150), fm = mat(o.floor || 0x2a2a30);
  const mk = (x, y, z, sx, sy, sz, m) => { const me = new THREE.Mesh(boxGeo(sx, sy, sz), m); me.position.set(x, y, z); scene.add(me); return me; };
  mk(cx, h / 2, back, w, h, t, wm); addCol(cx - w / 2, cx + w / 2, back - t / 2, back + t / 2);
  mk(cx - w / 2, h / 2, back + d / 2, t, h, d, wm); addCol(cx - w / 2 - t / 2, cx - w / 2 + t / 2, back, front);
  mk(cx + w / 2, h / 2, back + d / 2, t, h, d, wm); addCol(cx + w / 2 - t / 2, cx + w / 2 + t / 2, back, front);
  const seg = (w - door) / 2;
  const hide = [];
  hide.push(mk(cx - w / 2 + seg / 2, h / 2, front, seg, h, t, wm)); addCol(cx - w / 2, cx - door / 2, front - t / 2, front + t / 2);
  hide.push(mk(cx + w / 2 - seg / 2, h / 2, front, seg, h, t, wm)); addCol(cx + door / 2, cx + w / 2, front - t / 2, front + t / 2);
  hide.push(mk(cx, h - 0.4, front, door, 0.8, t, wm));
  hide.push(mk(cx, h + 0.15, back + d / 2, w + 0.4, 0.3, d + 0.4, mat(0x22252c)));
  mk(cx, 0.06, back + d / 2, w - 0.2, 0.1, d - 0.2, fm);
  const lamp = new THREE.Mesh(boxGeo(2.5, 0.08, 0.5), mat(0xffffff, 0xfff6d8, 1)); lamp.position.set(cx, h - 0.05, back + d / 2); scene.add(lamp);
  hide.push(lamp);
  if (o.sign) hide.push(sign(scene, o.sign, cx, h + 1.4, front + 0.3, Math.min(w, 11), 2.2, o.signColor || '#6dff9c'));
  rooms.push({ x0: cx - w / 2, x1: cx + w / 2, z0: back, z1: front, name: o.name, hide });
  // sisa blok di belakang
  const bd = back - (cz - 16);
  if (bd > 4) building(scene, cx, (cz - 16 + back - 0.6) / 2, 30, bd - 0.6, 14 + Math.random() * 20, Math.floor(Math.random() * 4));
  return { back, front };
}

function marker(scene, x, z, color) {
  const g = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.6, 20, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  cyl.position.y = 0.8; g.add(cyl);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.85, 24), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  const ico = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), new THREE.MeshBasicMaterial({ color }));
  ico.position.y = 2.2; g.add(ico);
  g.position.set(x, 0, z);
  scene.add(g);
  g.userData.ico = ico;
  return g;
}

export function addLocation(scene, o) {
  const m = marker(scene, o.x, o.z, o.color);
  const loc = Object.assign({ marker: m, r: 1.6 }, o);
  locations.push(loc);
  return loc;
}

export const npcStatics = [];
function staticNpc(scene, x, z, ry, opts) {
  const h = createHuman(opts);
  h.position.set(x, 0, z); h.rotation.y = ry;
  scene.add(h);
  npcStatics.push(h);
  return h;
}

// ---------- membangun kota ----------
export const SPECIAL = {
  home: [2, 3], warnet: [4, 2], shop: [1, 1], dealer: [0, 4], csirt: [3, 0], police: [5, 5], park: [3, 3],
};

export function buildWorld(scene, lowSpec) {
  buildingMats = [0x8a93a6, 0x9c8a7a, 0x6f7f8f, 0xa0a8b0, 0x7a6f8f].map((tint, i) => {
    const t = windowTexture(i + 1);
    const m = new THREE.MeshLambertMaterial({ color: tint, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.6 });
    windowMats.push(m);
    return m;
  });

  // tanah & jalan
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(LIMIT * 2 + 200, LIMIT * 2 + 200), mat(0x1f2126));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const blockMat = mat(0x4b4f57);
  const dashGeo = boxGeo(0.25, 0.02, 2.2);
  const dashCount = (N + 1) * 2 * Math.ceil((ROADS[N] - ROADS[0]) / 6);
  const dashes = new THREE.InstancedMesh(dashGeo, mat(0xd8d8d8), dashCount);
  let di = 0; const tmp = new THREE.Object3D();
  for (const r of ROADS) for (let s = ROADS[0]; s < ROADS[N]; s += 6) {
    const near = ROADS.some((q) => Math.abs(q - s) < 8);
    if (near) continue;
    tmp.position.set(r, 0.02, s); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); dashes.setMatrixAt(di++, tmp.matrix);
    tmp.position.set(s, 0.02, r); tmp.rotation.set(0, Math.PI / 2, 0); tmp.updateMatrix(); dashes.setMatrixAt(di++, tmp.matrix);
  }
  dashes.count = di; scene.add(dashes);

  // lampu jalan (instanced)
  const poles = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const cx = blockCenter(i), cz = blockCenter(j);
    for (const [px, pz] of [[cx - 17, cz - 17], [cx + 17, cz + 17], [cx - 17, cz + 17], [cx + 17, cz - 17]]) poles.push([px, pz]);
  }
  const poleMesh = new THREE.InstancedMesh(boxGeo(0.15, 6, 0.15), mat(0x333333), poles.length);
  const bulbMesh = new THREE.InstancedMesh(boxGeo(0.5, 0.2, 0.5), new THREE.MeshLambertMaterial({ color: 0xffeeaa, emissive: 0xffdd88, emissiveIntensity: 1 }), poles.length);
  neonMats.push(bulbMesh.material);
  poles.forEach(([x, z], i) => {
    tmp.rotation.set(0, 0, 0);
    tmp.position.set(x, 3, z); tmp.updateMatrix(); poleMesh.setMatrixAt(i, tmp.matrix);
    tmp.position.set(x, 6, z); tmp.updateMatrix(); bulbMesh.setMatrixAt(i, tmp.matrix);
  });
  scene.add(poleMesh, bulbMesh);

  const specialAt = {};
  for (const [k, v] of Object.entries(SPECIAL)) specialAt[v.join(',')] = k;
  const trees = [];

  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const cx = blockCenter(i), cz = blockCenter(j);
    const b = new THREE.Mesh(boxGeo(HALF_BLOCK * 2, 0.2, HALF_BLOCK * 2), blockMat);
    b.position.set(cx, 0.1, cz); scene.add(b);
    const sp = specialAt[i + ',' + j];
    if (sp === 'park') {
      const grass = new THREE.Mesh(boxGeo(30, 0.25, 30), mat(0x2f5d34)); grass.position.set(cx, 0.12, cz); scene.add(grass);
      for (let t = 0; t < 14; t++) trees.push([cx + (Math.random() - 0.5) * 26, cz + (Math.random() - 0.5) * 26]);
      const f = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 0.8, 16), mat(0x777777)); f.position.set(cx, 0.4, cz); scene.add(f);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.1, 16), new THREE.MeshLambertMaterial({ color: 0x2266aa, emissive: 0x113355 })); w.position.set(cx, 0.82, cz); scene.add(w);
      addCol(cx - 2.6, cx + 2.6, cz - 2.6, cz + 2.6);
      continue;
    }
    if (sp) { buildSpecial(scene, sp, cx, cz); continue; }
    const r = Math.random();
    const tall = 1 - (Math.abs(cx) + Math.abs(cz)) / 300; // pusat kota lebih tinggi
    if (r < 0.35) {
      building(scene, cx, cz, 30, 30, 20 + Math.random() * 50 * tall + 10, (i + j) % 5);
    } else {
      for (const [ox, oz] of [[-7.75, -7.75], [7.75, -7.75], [-7.75, 7.75], [7.75, 7.75]]) {
        if (Math.random() < 0.15) { trees.push([cx + ox, cz + oz]); continue; }
        building(scene, cx + ox, cz + oz, 13.5, 13.5, 8 + Math.random() * 30 * tall + 4, (i * 3 + j + (ox > 0 ? 1 : 0) + (oz > 0 ? 2 : 0)) % 5);
      }
    }
  }
  // pohon (instanced)
  const trunk = new THREE.InstancedMesh(boxGeo(0.4, 2.4, 0.4), mat(0x5d4037), trees.length);
  const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.6, 0), mat(0x2e7d32), trees.length);
  trees.forEach(([x, z], i) => {
    tmp.rotation.set(0, Math.random() * 3, 0);
    tmp.position.set(x, 1.2, z); tmp.updateMatrix(); trunk.setMatrixAt(i, tmp.matrix);
    tmp.position.set(x, 3.2, z); tmp.updateMatrix(); leaf.setMatrixAt(i, tmp.matrix);
    addCol(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
  });
  scene.add(trunk, leaf);

  // billboard neon
  const ads = [['KOPI SENJA', '#ffb347'], ['OJEK KILAT', '#6dff9c'], ['BELANJAKU 12.12', '#ff5ec7'], ['BANK NUSARAYA', '#7cc4ff'], ['NUSANTEL 6G', '#ffd23f']];
  ads.forEach(([t, c], k) => {
    const i = (k * 2 + 1) % N, j = (k * 3) % N;
    if (specialAt[i + ',' + j]) return;
    sign(scene, t, blockCenter(i), 14 + k * 3, blockCenter(j) + 15.3, 12, 3, c);
  });
}

function buildSpecial(scene, sp, cx, cz) {
  const front = cz + 15;
  if (sp === 'home') {
    const r = room(scene, cx, cz, { sign: 'APARTEMEN ' , signColor: '#6dff9c', wall: 0x50596b, floor: 0x5b4636, name: 'home' });
    const pc = pcDesk(scene, cx - 3, r.back + 0.8, 0);
    // kasur
    const bed = new THREE.Mesh(boxGeo(2.2, 0.5, 3.6), mat(0x37474f)); bed.position.set(cx + 4.5, 0.35, r.back + 2.2); scene.add(bed);
    const sheet = new THREE.Mesh(boxGeo(2.1, 0.15, 2.6), mat(0x8e2f3a)); sheet.position.set(cx + 4.5, 0.67, r.back + 2.6); scene.add(sheet);
    const pillow = new THREE.Mesh(boxGeo(1.6, 0.2, 0.6), mat(0xeeeeee)); pillow.position.set(cx + 4.5, 0.7, r.back + 0.8); scene.add(pillow);
    addCol(cx + 3.4, cx + 5.6, r.back, r.back + 4);
    sign(scene, '> hack the planet_', cx - 3, 2.8, r.back + 0.25, 3, 0.8, '#6dff9c');
    addLocation(scene, { id: 'home', name: 'PC Rumah', x: cx - 3, z: r.back + 2.1, color: 0x6dff9c, icon: 'R', pc: pc, face: Math.PI, prompt: 'Pakai PC rumah' });
    addLocation(scene, { id: 'bed', name: 'Kasur', x: cx + 2.6, z: r.back + 2.4, color: 0x9b7dff, icon: '', prompt: 'Tidur (lewati waktu & simpan)', hideMap: true });
  } else if (sp === 'warnet') {
    const r = room(scene, cx, cz, { sign: 'WARNET KILAT 24JAM', signColor: '#ffd23f', wall: 0x2d3e57, floor: 0x333740, name: 'warnet', w: 16 });
    let mid;
    for (const ox of [-5, 0, 5]) { const p = pcDesk(scene, cx + ox, r.back + 0.8, 0, ox === 0 ? 0x6dff9c : 0x4dc3ff); if (ox === 0) mid = p; }
    staticNpc(scene, cx - 5, r.back + 1.6, Math.PI, { shirt: 0xc0392b, hair: 0x111111, cap: 0x222222 }).userData.typing = true;
    staticNpc(scene, cx + 5, r.back + 1.6, Math.PI, { shirt: 0x27ae60, hair: 0x2b1b0e }).userData.typing = true;
    counter(scene, cx + 5.5, front - 2.2, 3);
    staticNpc(scene, cx + 5.5, front - 3.3, 0, { shirt: 0xf1c40f, glasses: true });
    addLocation(scene, { id: 'warnet', name: 'Warnet Kilat', x: cx, z: r.back + 2.1, color: 0xffd23f, icon: 'W', pc: mid, face: Math.PI, prompt: 'Sewa PC warnet (Rp 10.000)' });
  } else if (sp === 'shop') {
    const r = room(scene, cx, cz, { sign: 'TOKO ELEKTRONIK', signColor: '#4dc3ff', wall: 0x404a5e, floor: 0x9a9a9a, name: 'shop' });
    counter(scene, cx, r.back + 3.2, 6);
    staticNpc(scene, cx, r.back + 2.2, 0, { shirt: 0x1976d2, glasses: true, longSleeve: false });
    for (const ox of [-5.5, 5.5]) { const s = new THREE.Mesh(boxGeo(1.2, 2.6, 6), mat(0x6d4c41)); s.position.set(cx + ox, 1.3, r.back + 4); scene.add(s); addCol(cx + ox - 0.6, cx + ox + 0.6, r.back + 1, r.back + 7);
      for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(boxGeo(0.9, 0.4, 0.7), mat(0x111111, 0x2244ff, 0.4)); b.position.set(cx + ox, 0.6 + k * 0.55, r.back + 2 + k * 1.2); scene.add(b); } }
    addLocation(scene, { id: 'shop', name: 'Toko Elektronik', x: cx, z: r.back + 4.6, color: 0x4dc3ff, icon: 'T', face: Math.PI, prompt: 'Belanja perangkat' });
  } else if (sp === 'csirt') {
    const r = room(scene, cx, cz, { sign: 'KANTOR SIBER NB-CSIRT', signColor: '#7cc4ff', wall: 0xdfe6ee, floor: 0x8aa0b8, name: 'csirt' });
    counter(scene, cx, r.back + 3.2, 7);
    staticNpc(scene, cx, r.back + 2.2, 0, { shirt: 0xecf0f1, pants: 0x1a237e, glasses: true });
    sign(scene, 'LINDUNGI DATA WARGA', cx, 3, r.back + 0.25, 6, 1, '#1d4d8f', '#dfe6ee');
    addLocation(scene, { id: 'csirt', name: 'Kantor Siber', x: cx, z: r.back + 4.6, color: 0x7cc4ff, icon: 'K', face: Math.PI, prompt: 'Bicara dengan petugas NB-CSIRT' });
  } else if (sp === 'police') {
    const r = room(scene, cx, cz, { sign: 'POLISI SIBER', signColor: '#4d8dff', wall: 0x1c2b4a, floor: 0x444a55, name: 'police' });
    counter(scene, cx, r.back + 3.2, 7);
    staticNpc(scene, cx, r.back + 2.2, 0, { shirt: 0x2b3a67, pants: 0x1c2833, cap: 0x1c2833, longSleeve: false });
    addLocation(scene, { id: 'police', name: 'Kantor Polisi', x: cx, z: r.back + 4.6, color: 0x4d8dff, icon: 'P', face: Math.PI, prompt: 'Bicara dengan polisi' });
  } else if (sp === 'dealer') {
    // gang gelap: dua gedung dengan gang di tengah
    building(scene, cx - 9.5, cz, 11, 30, 26, 2);
    building(scene, cx + 9.5, cz, 11, 30, 22, 4);
    building(scene, cx, cz - 13, 8, 4, 18, 1);
    const dump = new THREE.Mesh(boxGeo(2, 1.4, 1.2), mat(0x1f5f3a)); dump.position.set(cx + 2.5, 0.7, cz - 2); scene.add(dump); addCol(cx + 1.5, cx + 3.5, cz - 2.6, cz - 1.4);
    const boxes = new THREE.Mesh(boxGeo(1, 1, 1), mat(0x7a5a35)); boxes.position.set(cx - 2.6, 0.5, cz + 2); scene.add(boxes); addCol(cx - 3.1, cx - 2.1, cz + 1.5, cz + 2.5);
    sign(scene, 'P4S4R G3L4P', cx - 3.98, 5, cz + 6, 6, 1.4, '#ff2b6a', '#05060a', Math.PI / 2);
    sign(scene, '>> DATA <<', cx + 3.98, 4, cz + 4, 4, 1.2, '#b44dff', '#05060a', -Math.PI / 2);
    const d = staticNpc(scene, cx, cz - 4, 0, { shirt: 0x111111, pants: 0x111111, hood: true, glasses: true });
    d.userData.dealer = true;
    addLocation(scene, { id: 'dealer', name: 'Pasar Gelap', x: cx, z: cz - 2.2, color: 0xff2b6a, icon: 'G', face: Math.PI, prompt: 'Bicara dengan Bandar Data' });
  }
}
