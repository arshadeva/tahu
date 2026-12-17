// Stadion: lapangan biru + pagar kawat + rumput (dari aset Lapangan Futsal Lantamal XI),
// tribun dengan penonton (InstancedMesh, dianimasikan di shader -> ringan).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { F } from './field.js';

const APRON_X = 2.5, APRON_Z = 2.5;
const base = import.meta.env.BASE_URL || './';

function courtTexture(q) {
  const ppm = q >= 2 ? 48 : q === 1 ? 36 : 26;
  const TW = F.L + APRON_X * 2, TH = F.W + APRON_Z * 2;
  const cv = document.createElement('canvas');
  cv.width = Math.round(TW * ppm); cv.height = Math.round(TH * ppm);
  const g = cv.getContext('2d');
  const X = (x) => (x + TW / 2) * ppm, Z = (z) => (z + TH / 2) * ppm;
  // apron (biru gelap) + lapangan biru
  g.fillStyle = '#16307a'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#1f4fc4'; g.fillRect(X(-F.HL), Z(-F.HW), F.L * ppm, F.W * ppm);
  // variasi lantai halus
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`;
    g.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2 + Math.random() * 6, 1 + Math.random() * 3);
  }
  // sedikit kilau memanjang
  const grd = g.createLinearGradient(0, 0, 0, cv.height);
  grd.addColorStop(0, 'rgba(255,255,255,0.03)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.08)'); grd.addColorStop(1, 'rgba(255,255,255,0.02)');
  g.fillStyle = grd; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2, 0.08 * ppm); g.lineCap = 'butt';
  const line = (x1, z1, x2, z2) => { g.beginPath(); g.moveTo(X(x1), Z(z1)); g.lineTo(X(x2), Z(z2)); g.stroke(); };
  g.strokeRect(X(-F.HL), Z(-F.HW), F.L * ppm, F.W * ppm);
  line(0, -F.HW, 0, F.HW);
  g.beginPath(); g.arc(X(0), Z(0), F.centerR * ppm, 0, Math.PI * 2); g.stroke();
  const dot = (x, z, r = 0.1) => { g.beginPath(); g.fillStyle = '#fff'; g.arc(X(x), Z(z), r * ppm, 0, Math.PI * 2); g.fill(); };
  dot(0, 0, 0.12);
  for (const s of [-1, 1]) {
    const gx = s * F.HL;
    // daerah penalti: 2 seperempat lingkaran r=6 dari tiang + garis 3.16m
    g.beginPath();
    const c = 1.58;
    if (s > 0) {
      g.arc(X(gx), Z(-c), F.penR * ppm, Math.PI * 1.5, Math.PI, true);
      g.lineTo(X(gx - F.penR), Z(c));
      g.arc(X(gx), Z(c), F.penR * ppm, Math.PI, Math.PI * 0.5, true);
    } else {
      g.arc(X(gx), Z(-c), F.penR * ppm, Math.PI * 1.5, Math.PI * 2, false);
      g.lineTo(X(gx + F.penR), Z(c));
      g.arc(X(gx), Z(c), F.penR * ppm, 0, Math.PI * 0.5, false);
    }
    g.stroke();
    dot(gx - s * F.penMark, 0); dot(gx - s * F.pen2Mark, 0);
    // tanda 5m di samping titik penalti kedua
    line(gx - s * F.pen2Mark, -5, gx - s * F.pen2Mark, -4.6);
    line(gx - s * F.pen2Mark, 5, gx - s * F.pen2Mark, 4.6);
    // busur sudut
    for (const t of [-1, 1]) {
      g.beginPath();
      g.arc(X(gx), Z(t * F.HW), 0.25 * ppm, 0, Math.PI * 2); g.stroke();
      // tanda jarak 5m dari sudut
      line(gx - s * 5, t * F.HW, gx - s * 5, t * (F.HW + 0.4));
    }
    // zona pergantian pemain (sisi bawah)
    line(s * 5, F.HW, s * 5, F.HW + 0.8);
    line(s * 10, F.HW, s * 10, F.HW + 0.8);
  }
  // tulisan apron
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.font = `bold ${Math.round(1.1 * ppm)}px sans-serif`; g.textAlign = 'center';
  g.fillText('LANTAMAL XI', X(-10), Z(-F.HW - 0.9));
  g.fillText('FS26 FUTSAL', X(10), Z(-F.HW - 0.9));
  // area di luar kotak lapangan (lantai sama) + bayangan tepi
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = q >= 1 ? 4 : 1;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return { tex: t, w: TW, h: TH };
}

function netTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3;
  for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1);
  return t;
}

function adTexture(texts) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64;
  const g = cv.getContext('2d');
  const cols = ['#0b1f4d', '#c81d25', '#111', '#f2b705', '#0d7a3a', '#ffffff'];
  const seg = 1024 / texts.length;
  texts.forEach((tx, i) => {
    const bg = cols[i % cols.length];
    g.fillStyle = bg; g.fillRect(i * seg, 0, seg, 64);
    g.fillStyle = bg === '#ffffff' || bg === '#f2b705' ? '#111' : '#fff';
    let fs = 38; g.font = `bold ${fs}px sans-serif`;
    while (g.measureText(tx).width > seg - 16 && fs > 14) { fs -= 2; g.font = `bold ${fs}px sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(tx, i * seg + seg / 2, 34);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}

function colorGeo(geo, color) {
  const c = new THREE.Color(color), n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}

export function buildGoal(side) {
  // side: +1 gawang di x=+20, -1 di x=-20
  const grp = new THREE.Group();
  const r = 0.04;
  const parts = [];
  const post = (h, x, y, z, rx = 0, rz = 0, stripes = true) => {
    // tiang bergaris merah-putih khas futsal
    const segs = stripes ? 8 : 1;
    for (let i = 0; i < segs; i++) {
      const g = new THREE.CylinderGeometry(r, r, h / segs, 8);
      g.translate(0, -h / 2 + (i + 0.5) * h / segs, 0);
      if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      parts.push(colorGeo(g, i % 2 === 0 ? '#ffffff' : '#d81e1e'));
    }
  };
  post(F.goalH, 0, F.goalH / 2, -F.goalHW - r);
  post(F.goalH, 0, F.goalH / 2, F.goalHW + r);
  post(F.goalW + 4 * r, 0, F.goalH + r, 0, Math.PI / 2);
  // rangka belakang
  const d = F.goalD;
  const back = (len, x, y, z, rx, rz) => {
    const g = new THREE.CylinderGeometry(0.02, 0.02, len, 5); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z);
    parts.push(colorGeo(g, '#cfcfcf'));
  };
  back(d, d / 2, 0.02, -F.goalHW - r, 0, Math.PI / 2);
  back(d, d / 2, 0.02, F.goalHW + r, 0, Math.PI / 2);
  back(F.goalW, d, 0.02, 0, Math.PI / 2, 0);
  back(Math.hypot(d, F.goalH), d / 2, F.goalH / 2, -F.goalHW - r, 0, Math.atan2(d, F.goalH));
  back(Math.hypot(d, F.goalH), d / 2, F.goalH / 2, F.goalHW + r, 0, Math.atan2(d, F.goalH));
  const frame = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  grp.add(frame);
  // jaring
  const nt = netTexture();
  const netMat = new THREE.MeshBasicMaterial({ map: nt, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, depthWrite: false, opacity: 0.85 });
  const ng = [];
  const W = F.goalHW + r, H = F.goalH;
  const poly = (pts, uvs, idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const M = 6; // kotak jaring per meter
  const sl = Math.hypot(d, H);
  // jaring belakang miring: dari mistar ke dasar belakang
  ng.push(poly([[0, H, -W], [0, H, W], [d, 0, W], [d, 0, -W]], [[0, 0], [2 * W * M, 0], [2 * W * M, sl * M], [0, sl * M]], [0, 1, 2, 0, 2, 3]));
  // samping (segitiga)
  for (const z of [-W, W]) ng.push(poly([[0, 0, z], [d, 0, z], [0, H, z]], [[0, 0], [d * M, 0], [0, H * M]], [0, 1, 2]));
  // dasar
  ng.push(poly([[0, 0.01, -W], [d, 0.01, -W], [d, 0.01, W], [0, 0.01, W]], [[0, 0], [d * M, 0], [d * M, 2 * W * M], [0, 2 * W * M]], [0, 1, 2, 0, 2, 3]));
  const net = new THREE.Mesh(mergeGeometries(ng), netMat);
  net.renderOrder = 2;
  grp.add(net);
  grp.position.x = side * F.HL;
  if (side < 0) grp.rotation.y = Math.PI;
  return grp;
}

export class Stadium {
  constructor(scene, quality = 1) {
    this.scene = scene;
    this.q = quality;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.uniforms = { uTime: { value: 0 }, uExcite: { value: 0 } };
    this.build();
  }
  build() {
    const g = this.group, q = this.q;
    const loader = new THREE.TextureLoader();
    // Langit gradasi
    const skyGeo = new THREE.SphereGeometry(180, 16, 10);
    const sc = new Float32Array(skyGeo.attributes.position.count * 3);
    const top = new THREE.Color('#5d8fd6'), hor = new THREE.Color('#cfe3f5');
    for (let i = 0; i < skyGeo.attributes.position.count; i++) {
      const y = skyGeo.attributes.position.getY(i) / 180;
      const c = hor.clone().lerp(top, Math.max(0, Math.min(1, y * 1.6)));
      sc[i * 3] = c.r; sc[i * 3 + 1] = c.g; sc[i * 3 + 2] = c.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(sc, 3));
    const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
    sky.renderOrder = -1;
    g.add(sky);

    // Rumput di sekitar (tekstur dari .skp)
    const grassTex = loader.load(base + 'tex/grass.jpg');
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(40, 26); grassTex.colorSpace = THREE.SRGBColorSpace;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(160, 104), new THREE.MeshLambertMaterial({ map: grassTex }));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -0.02;
    g.add(grass);

    // Lapangan
    const ct = courtTexture(q);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(ct.w, ct.h), new THREE.MeshLambertMaterial({ map: ct.tex }));
    court.rotation.x = -Math.PI / 2;
    g.add(court);
    // pinggiran beton
    const curb = new THREE.Mesh(new THREE.BoxGeometry(ct.w + 1, 0.06, ct.h + 1), new THREE.MeshLambertMaterial({ color: '#9a9a96' }));
    curb.position.y = -0.04; g.add(curb);

    // Gawang
    this.goals = [buildGoal(1), buildGoal(-1)];
    this.goals.forEach((o) => g.add(o));

    // Pagar kawat (tekstur dari .skp) mengelilingi lapangan
    const fenceTex = loader.load(base + 'tex/fence.png');
    fenceTex.wrapS = fenceTex.wrapT = THREE.RepeatWrapping; fenceTex.colorSpace = THREE.SRGBColorSpace;
    const fx = F.HL + APRON_X + 1.2, fz = F.HW + APRON_Z + 1.2, fh = 4.2;
    const fenceMat = new THREE.MeshLambertMaterial({ map: fenceTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: false });
    const fenceGeos = [];
    const fence = (len, x, z, ry) => {
      const pg = new THREE.PlaneGeometry(len, fh);
      const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 1.1, uv.getY(i) * fh / 1.1);
      pg.rotateY(ry); pg.translate(x, fh / 2, z);
      fenceGeos.push(pg);
    };
    fence(fx * 2, 0, -fz, 0); fence(fx * 2, 0, fz, 0);
    fence(fz * 2, -fx, 0, Math.PI / 2); fence(fz * 2, fx, 0, Math.PI / 2);
    const fenceMesh = new THREE.Mesh(mergeGeometries(fenceGeos), fenceMat);
    fenceMesh.renderOrder = 3;
    g.add(fenceMesh);
    // Tiang pagar + rangka atas
    const posts = [];
    const addPost = (x, z) => { const c = new THREE.CylinderGeometry(0.05, 0.05, fh, 6); c.translate(x, fh / 2, z); posts.push(colorGeo(c, '#8d9399')); };
    for (let x = -fx; x <= fx + 0.01; x += (fx * 2) / 12) { addPost(x, -fz); addPost(x, fz); }
    for (let z = -fz + (fz * 2) / 6; z < fz - 0.01; z += (fz * 2) / 6) { addPost(-fx, z); addPost(fx, z); }
    const rail = (len, x, z, ry) => { const c = new THREE.CylinderGeometry(0.04, 0.04, len, 5); c.rotateZ(Math.PI / 2); c.rotateY(ry); c.translate(x, fh, z); posts.push(colorGeo(c, '#8d9399')); };
    rail(fx * 2, 0, -fz, 0); rail(fx * 2, 0, fz, 0); rail(fz * 2, -fx, 0, Math.PI / 2); rail(fz * 2, fx, 0, Math.PI / 2);
    // Papan iklan rendah di pinggir lapangan
    g.add(new THREE.Mesh(mergeGeometries(posts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const adTex = adTexture(['FS26', 'LANTAMAL XI', 'FUTSAL', 'SPORT', 'GOL!', 'NUSANTARA']);
    adTex.repeat.set(2, 1);
    const adMat = new THREE.MeshBasicMaterial({ map: adTex });
    const adGeos = [];
    const ad = (len, x, z, ry) => { const p = new THREE.PlaneGeometry(len, 0.8); p.rotateY(ry); p.translate(x, 0.4, z); adGeos.push(p); };
    const az = F.HW + APRON_Z - 0.2, ax = F.HL + APRON_X - 0.2;
    ad(F.L, 0, -az, 0);
    ad(12, -ax, -6, Math.PI / 2); ad(12, ax, -6, -Math.PI / 2); ad(12, -ax, 6, Math.PI / 2); ad(12, ax, 6, -Math.PI / 2);
    g.add(new THREE.Mesh(mergeGeometries(adGeos), adMat));
    // Bangku cadangan (sisi dekat kamera)
    const bench = new THREE.Mesh(new THREE.BoxGeometry(6, 1.1, 0.9), new THREE.MeshLambertMaterial({ color: '#2a3c66' }));
    bench.position.set(-8, 0.55, F.HW + APRON_Z - 0.6); g.add(bench);
    const bench2 = bench.clone(); bench2.position.x = 8; g.add(bench2);

    // Tribun + penonton
    this.buildStands(fx, fz);

    // Tiang lampu sorot
    const lg = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const c = new THREE.CylinderGeometry(0.15, 0.22, 16, 6); c.translate(sx * (fx + 9), 8, sz * (fz + 9)); lg.push(colorGeo(c, '#6b7076'));
      const h = new THREE.BoxGeometry(2.6, 1.4, 0.4); h.translate(sx * (fx + 9), 16.4, sz * (fz + 9)); lg.push(colorGeo(h, '#e8eef5'));
    }
    g.add(new THREE.Mesh(mergeGeometries(lg), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#222' })));

    // Pohon sederhana di kejauhan (cone)
    const tg = [];
    for (let i = 0; i < (q >= 1 ? 40 : 18); i++) {
      const a = (i / (q >= 1 ? 40 : 18)) * Math.PI * 2;
      const rx = Math.cos(a) * (62 + Math.random() * 10), rz = Math.sin(a) * (44 + Math.random() * 8);
      const h = 6 + Math.random() * 5;
      const c = new THREE.ConeGeometry(2 + Math.random(), h, 6); c.translate(rx, h / 2 + 1.2, rz); tg.push(colorGeo(c, Math.random() < 0.5 ? '#2f5d2a' : '#3b6e33'));
      const tr = new THREE.CylinderGeometry(0.25, 0.3, 1.4, 5); tr.translate(rx, 0.7, rz); tg.push(colorGeo(tr, '#5a3b22'));
    }
    g.add(new THREE.Mesh(mergeGeometries(tg), new THREE.MeshLambertMaterial({ vertexColors: true })));
  }

  buildStands(fx, fz) {
    const q = this.q;
    const rows = q >= 2 ? 8 : q === 1 ? 7 : 5;
    const stepH = 0.45, stepD = 0.8;
    const sg = [];
    const seats = [];
    // Tribun di sisi jauh (z negatif) & kedua ujung; sisi dekat kamera dibiarkan terbuka (kamera siaran)
    const sides = [
      { dir: [0, -1], len: fx * 2 + 4, cx: 0, cz: -fz - 1.2 },
      { dir: [-1, 0], len: fz * 2, cx: -fx - 1.2, cz: 0 },
      { dir: [1, 0], len: fz * 2, cx: fx + 1.2, cz: 0 },
      { dir: [0, 1], len: fx * 2 + 4, cx: 0, cz: fz + 1.2, low: true },
    ];
    for (const s of sides) {
      const nrows = s.low ? 3 : rows;
      for (let r = 0; r < nrows; r++) {
        const depthOff = r * stepD + stepD / 2;
        const h = (r + 1) * stepH;
        const bx = new THREE.BoxGeometry(s.dir[0] !== 0 ? stepD : s.len, h, s.dir[0] !== 0 ? s.len : stepD);
        const ox = s.cx + s.dir[0] * depthOff, oz = s.cz + s.dir[1] * depthOff;
        bx.translate(ox, h / 2, oz);
        sg.push(colorGeo(bx, r % 2 ? '#8c8f94' : '#a3a6ab'));
        // kursi penonton di baris ini
        const spacing = q >= 2 ? 0.62 : q === 1 ? 0.75 : 0.95;
        const n = Math.floor(s.len / spacing);
        for (let i = 0; i < n; i++) {
          if (Math.random() < (q === 0 ? 0.25 : 0.12)) continue;
          const t = -s.len / 2 + (i + 0.5) * spacing + (Math.random() - 0.5) * 0.15;
          const x = s.dir[0] !== 0 ? ox : t, z = s.dir[0] !== 0 ? t : oz;
          seats.push([x, h, z, Math.atan2(-s.dir[0], -s.dir[1])]);
        }
      }
    }
    const stands = new THREE.Mesh(mergeGeometries(sg), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.group.add(stands);
    // Geometri penonton: badan + kepala (1 instanced draw call)
    const body = new THREE.BoxGeometry(0.42, 0.62, 0.28); body.translate(0, 0.31, 0);
    const head = new THREE.SphereGeometry(0.12, 6, 4); head.translate(0, 0.76, 0);
    const legs = new THREE.BoxGeometry(0.36, 0.3, 0.42); legs.translate(0, 0.0, 0.14);
    [body, head, legs].forEach((x) => x.deleteAttribute('uv'));
    // tandai kepala dengan atribut supaya warna kulit
    const mark = (geo, v) => { const a = new Float32Array(geo.attributes.position.count).fill(v); geo.setAttribute('aPart', new THREE.BufferAttribute(a, 1)); };
    mark(body, 0); mark(head, 1); mark(legs, 2);
    const fan = mergeGeometries([body, head, legs]);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const uni = this.uniforms;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uni.uTime; sh.uniforms.uExcite = uni.uExcite;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uExcite; attribute float aPart; varying float vPart;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vPart = aPart;
          float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3 + instanceMatrix[3].y * 3.1;
          float jump = max(0.0, sin(uTime * (2.5 + uExcite * 5.0) + ph));
          float cheer = step(0.55, fract(ph * 0.37));
          if (aPart < 1.5) transformed.y += jump * (0.025 + uExcite * 0.32 * (0.4 + cheer));
          transformed.x += sin(uTime * 1.3 + ph) * 0.02;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vPart;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vPart > 0.5 && vPart < 1.5) diffuseColor.rgb = vec3(0.78, 0.56, 0.42) * (0.75 + 0.35 * fract(vColor.r * 13.0));
          else if (vPart > 1.5) diffuseColor.rgb = vec3(0.12, 0.13, 0.17);`);
    };
    const im = new THREE.InstancedMesh(fan, mat, seats.length);
    const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const palette = ['#d62828', '#ffffff', '#1d3557', '#f4d35e', '#2a9d8f', '#e76f51', '#111111', '#3a86ff', '#ff006e', '#8ac926'];
    const col = new THREE.Color();
    seats.forEach((s, i) => {
      ps.set(s[0], s[1], s[2]); qt.setFromAxisAngle(up, s[3] + (Math.random() - 0.5) * 0.4);
      const k = 0.92 + Math.random() * 0.16; sc.set(k, k, k);
      m4.compose(ps, qt, sc); im.setMatrixAt(i, m4);
      col.set(palette[(Math.random() * palette.length) | 0]); im.setColorAt(i, col);
    });
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    this.group.add(im);
    this.crowd = im;
  }

  setTeamColors(c1, c2) {
    if (!this.crowd) return;
    const col = new THREE.Color();
    const n = this.crowd.count;
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      col.set(r < 0.42 ? c1 : r < 0.75 ? c2 : ['#ffffff', '#222', '#3a86ff', '#e9c46a'][(Math.random() * 4) | 0]);
      this.crowd.setColorAt(i, col);
    }
    this.crowd.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.uniforms.uTime.value += dt;
    this.uniforms.uExcite.value = Math.max(0, this.uniforms.uExcite.value - dt * 0.18);
  }
  excite(v) { this.uniforms.uExcite.value = Math.max(this.uniforms.uExcite.value, v); }
}

export function setupLights(scene) {
  const hemi = new THREE.HemisphereLight(0xeaf2ff, 0x3a4a3a, 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.75);
  sun.position.set(-12, 30, 18);
  scene.add(sun);
  scene.fog = new THREE.Fog(0xcfe3f5, 90, 175);
  return { hemi, sun };
}

// Bayangan bulat (blob) murah di bawah pemain & bola
let _blobTex = null;
export function blobTexture() {
  if (_blobTex) return _blobTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _blobTex = new THREE.CanvasTexture(cv);
  return _blobTex;
}
export function makeBlob(size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1;
  return m;
}
