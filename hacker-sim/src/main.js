import * as THREE from 'three';
import { S, newState, setState, hasSave, load, save, rp, addKarma, addNews, title, HOODIES, rand } from './state.js';
import { buildWorld, collide, inRoom, locations, windowMats, neonMats, npcStatics, colliders, rooms, ROADS, LANE, SPECIAL, blockCenter } from './world.js';
import { createHuman, animateHuman, createCar, mat } from './models.js';
import { Pedestrians, Traffic } from './ai.js';
import { PC, ensureJobs } from './hack.js';
import { initInput, pollInput, input } from './input.js';
import { initAudio, sound, setSiren } from './audio.js';
import { toast, big, dialog, dialogState, closeDialog, updateHUD, setObjective, setPrompt, drawMinimap, Phone } from './ui.js';

const $ = (id) => document.getElementById(id);
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const lowSpec = isTouch || (navigator.hardwareConcurrency || 4) <= 4;

// ---------- renderer & scene ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowSpec, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowSpec ? 1 : 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const skyDay = new THREE.Color(0x8ec5ff), skyNight = new THREE.Color(0x16204a), sky = new THREE.Color();
scene.background = sky;
scene.fog = new THREE.Fog(sky, 60, lowSpec ? 170 : 230);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 400);
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x3a3328, 1);
const sun = new THREE.DirectionalLight(0xfff1d6, 1);
sun.position.set(80, 120, 40);
scene.add(hemi, sun);
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
});

buildWorld(scene, lowSpec);
const LOC = Object.fromEntries(locations.map((l) => [l.id, l]));

// ---------- pemain ----------
const P = { x: 0, z: 0, yaw: Math.PI, vx: 0, vz: 0, speed: 0, inCar: false, car: null, hidden: false, mode: 'walk' };
let playerMesh = null;
function makePlayer() {
  if (playerMesh) scene.remove(playerMesh);
  playerMesh = createHuman({ shirt: S.hoodie, pants: 0x1c2833, hood: true, skin: 0xc68642, hair: 0x111111, shoes: 0xeeeeee });
  scene.add(playerMesh);
}

// mobil milik sendiri di depan rumah + mobil parkir
const parked = [];
function addParked(mesh, owned) { parked.push({ mesh, owned, stolen: !owned }); }

let peds, traffic;
let camYaw = Math.PI, camPitch = 0.38, camDist = 6, lastDrag = 0;
let camMode = 'follow', camAnim = null; const camLook = new THREE.Vector3();
let lostTimer = 0, nearestPolice = Infinity, started = false, autosaveT = 0;

const game = {
  touch: isTouch, lowSpec, traffic: null,
  toast, big, dialog, sound,
  earn(v) { S.money += v; S.stats.earned += Math.max(0, v); sound('cash'); },
  addHeat(n) { S.heat = Math.min(5, S.heat + n); lostTimer = 0; },
  titleText: title,
  playerPos: () => ({ x: P.x, z: P.z }),
  playerInfo: () => P,
  saveGame() { save({ x: P.x, z: P.z }); },
  openPC(loc) { openPC(loc); },
  onPCClosed() {
    camMode = 'follow'; P.mode = 'walk';
    input.clear();
    if (S.heat > 0) toast('Polisi sedang mencarimu! ' + Math.ceil(S.heat) + '★', 'bad');
  },
};
const pc = new PC(game);
const phone = new Phone(game);

function uiBlocking() { return pc.isOpen || phone.isOpen || dialogState.open || camMode === 'toPC'; }

// ---------- lokasi & interaksi ----------
function nearestLocation() {
  let best = null, bd = Infinity;
  for (const l of locations) {
    const d = Math.hypot(l.x - P.x, l.z - P.z);
    if (d < l.r && d < bd) { bd = d; best = l; }
  }
  return best;
}
function policeNear(r) { return S.heat > 0 && nearestPolice < r; }

function openPC(loc) {
  if (policeNear(25)) { toast('Polisi terlalu dekat! Kabur dulu.', 'bad'); return; }
  const l = LOC[loc];
  if (l && l.pc) {
    const desk = l.pc.group.position;
    P.x = desk.x; P.z = desk.z + 1.05; P.yaw = Math.PI; P.mode = 'type';
    const sp = new THREE.Vector3(); l.pc.screen.getWorldPosition(sp);
    camAnim = { t: 0, fromPos: camera.position.clone(), fromLook: camLook.clone(), toPos: sp.clone().add(new THREE.Vector3(0, 0.12, 1.0)), toLook: sp.clone(), loc };
    camMode = 'toPC';
    sound('door');
  } else {
    pc.open(loc);
  }
}

const UPGRADES = {
  cpu: { name: 'CPU', max: 4, price: [0, 0, 3000000, 8000000, 20000000], desc: 'Minigame lebih lambat & lebih mudah' },
  vpn: { name: 'VPN', max: 3, price: [0, 2000000, 6000000, 15000000], desc: 'Jejak terlacak naik lebih lambat' },
  tools: { name: 'Toolkit', max: 3, price: [0, 0, 5000000, 15000000], desc: 'Buka misi ★★ dan ★★★ (bayaran besar)' },
};
function shopDialog() {
  const opts = [];
  for (const [k, u] of Object.entries(UPGRADES)) {
    const lv = S.up[k];
    if (lv >= u.max) { opts.push({ label: `${u.name} lv ${lv} — MAKS`, disabled: true }); continue; }
    const pr = u.price[lv + 1];
    opts.push({ label: `${u.name} lv ${lv} → ${lv + 1} · ${rp(pr)} — ${u.desc}`, disabled: S.money < pr, fn: () => { S.money -= pr; S.up[k]++; if (k === 'tools') ensureJobs(true); sound('cash'); toast(`${u.name} naik ke lv ${S.up[k]}!`, 'gold'); shopDialog(); } });
  }
  if (!S.up.laptop) opts.push({ label: `Laptop hacker · ${rp(12000000)} — hack dari mana saja lewat HP`, disabled: S.money < 12000000, fn: () => { S.money -= 12000000; S.up.laptop = true; sound('cash'); toast('Laptop dibeli! Buka lewat HP → Laptop', 'gold'); shopDialog(); } });
  opts.push({ label: `Hoodie warna baru · ${rp(250000)}`, disabled: S.money < 250000, fn: () => { S.money -= 250000; S.hoodie = HOODIES[(HOODIES.indexOf(S.hoodie) + 1) % HOODIES.length]; makePlayer(); sound('cash'); shopDialog(); } });
  dialog('Toko Elektronik "Sinar Chip"', `Penjual: "Mau upgrade apa, bos?"\nUangmu: ${rp(S.money)}`, opts);
}
function dealerDialog() {
  const mk = Math.round(S.market * 100);
  if (!S.inventory.length) {
    dialog('Bandar Data', `"Gak ada barang? Ambil kerjaan di DarkNet dulu, curi data, bawa ke sini. Harga pasar hari ini ${mk}%."`, []);
    return;
  }
  const sell = (i) => {
    const d = S.inventory.splice(i, 1)[0];
    const v = Math.round(d.value * S.market);
    game.earn(v); addKarma(-3); S.rep.black++;
    addNews(`Data dari ${d.from} beredar di pasar gelap.`);
    toast(`Terjual: ${d.name} → ${rp(v)}`, 'gold');
  };
  const opts = S.inventory.map((d, i) => ({ label: `Jual ${d.name} — ${rp(d.value * S.market)}`, fn: () => { sell(i); dealerDialog(); } }));
  if (S.inventory.length > 1) opts.unshift({ label: `Jual SEMUA — ${rp(S.inventory.reduce((a, d) => a + d.value, 0) * S.market)}`, fn: () => { while (S.inventory.length) sell(0); dealerDialog(); } });
  const line = S.karma >= 40 ? '"Lho, kamu kan hacker baik-baik... yaudah, duit ya duit."' : '"Barang bagus. Harga pasar hari ini ' + mk + '%."';
  dialog('Bandar Data', line, opts);
}
function csirtDialog() {
  if (!S.inventory.length) {
    dialog('NB-CSIRT', `Petugas: "Terima kasih sudah menjaga Neo Batavia, ${S.alias}. Kontrak resmi tersedia di app KONTRAK di PC-mu."\nReputasi White Hat: ${S.rep.white}`, []);
    return;
  }
  const opts = S.inventory.map((d, i) => ({ label: `Serahkan ${d.name} (hadiah ${rp(d.value * 0.35)}, karma +12, ★ -1)`, fn: () => {
    S.inventory.splice(i, 1);
    game.earn(Math.round(d.value * 0.35)); addKarma(12); S.rep.white++; S.stats.returned++;
    S.heat = Math.max(0, S.heat - 1);
    addNews(`Data ${d.from} yang sempat dicuri berhasil diamankan NB-CSIRT.`);
    toast('Data dikembalikan ke pemiliknya. Karma naik!', 'info');
    csirtDialog();
  } }));
  dialog('NB-CSIRT', 'Petugas: "Kamu membawa data curian? Serahkan ke kami, korbannya akan berterima kasih. Kami tidak akan bertanya dari mana asalnya."', opts);
}
function policeDialog() {
  if (S.heat > 0) {
    const fine = Math.max(300000, Math.round(S.money * 0.1));
    dialog('Polisi Siber', `"Kamu sedang dicari! Mau menyerahkan diri?"\nDenda ${rp(fine)}, data curian disita, status buronan hilang.`, [
      { label: 'Menyerahkan diri', fn: () => { S.money = Math.max(0, S.money - fine); S.inventory = []; S.heat = 0; traffic.clearPolice(); addKarma(3); toast('Kamu menyerahkan diri. Status buronan hilang.', 'info'); } }]);
  } else {
    const lines = ['"Hati-hati dengan link mencurigakan, Mas/Mbak."', '"Akhir-akhir ini banyak peretasan. Kalau lihat hal aneh, lapor NB-CSIRT."', '"Jangan pakai password 123456 ya."'];
    dialog('Polisi Siber', lines[Math.floor(Math.random() * lines.length)] + (S.karma <= -40 ? `\n(Di papan buronan ada sketsa wajah mirip kamu: "${S.alias}"...)` : ''), []);
  }
}
function sleepDialog() {
  if (policeNear(40)) { toast('Polisi di dekat sini, tidak bisa tidur!', 'bad'); return; }
  dialog('Kasur', 'Tidur sampai jam 07:00? Hari berganti, kontrak baru muncul, permainan disimpan.' + (S.heat > 0 ? '\nPolisi akan berhenti mencarimu.' : ''), [
    { label: 'Tidur', fn: () => {
      if (S.time >= 7 * 60) S.day++;
      S.time = 7 * 60; S.heat = 0; traffic.clearPolice();
      ensureJobs(true);
      game.saveGame();
      big(`HARI ${S.day}`, 'Kontrak baru tersedia. Permainan disimpan.', 'good');
    } }]);
}
function interact(l) {
  initAudio();
  switch (l.id) {
    case 'home': openPC('home'); break;
    case 'bed': sleepDialog(); break;
    case 'warnet':
      if (S.money < 10000) { toast('Uangmu kurang untuk sewa warnet', 'bad'); break; }
      S.money -= 10000; openPC('warnet'); break;
    case 'shop': shopDialog(); break;
    case 'dealer': dealerDialog(); break;
    case 'csirt': csirtDialog(); break;
    case 'police': policeDialog(); break;
  }
}

// ---------- mobil ----------
function toggleCar() {
  if (P.inCar) {
    const c = P.car, m = c.mesh;
    if (Math.abs(c.speed) > 4) { toast('Pelan-pelan dulu sebelum keluar', 'info'); return; }
    const lx = Math.cos(m.rotation.y), lz = -Math.sin(m.rotation.y);
    const p = { x: m.position.x + lx * 2.2, z: m.position.z + lz * 2.2 };
    collide(p, 0.4);
    P.x = p.x; P.z = p.z; P.yaw = m.rotation.y;
    P.inCar = false; P.car = null; playerMesh.visible = true;
    parked.push(c);
    sound('door');
    return;
  }
  // mobil parkir
  let best = null, bd = 3.8;
  for (const c of parked) { const d = Math.hypot(c.mesh.position.x - P.x, c.mesh.position.z - P.z); if (d < bd) { bd = d; best = c; } }
  if (best) { parked.splice(parked.indexOf(best), 1); enterCar(best); return; }
  const a = traffic.takeNearest(P.x, P.z, 4.2);
  if (a) {
    const c = { mesh: a.mesh, owned: false, stolen: true, speed: 0 };
    enterCar(c);
    S.stats.cars++; addKarma(-3);
    S.heat = S.heat < 1 ? 1 : Math.min(5, S.heat + 0.3); lostTimer = 0;
    toast('Mobil dicuri! Polisi mengejar (★)', 'bad');
    setTimeout(() => traffic.spawnCivil(), 4000);
  }
}
function enterCar(c) {
  c.speed = c.speed || 0;
  P.inCar = true; P.car = c; playerMesh.visible = false;
  camYaw = c.mesh.rotation.y + Math.PI;
  sound('engine');
}
function driveCar(dt) {
  const c = P.car, m = c.mesh;
  const thr = -input.move.y, steer = input.move.x;
  const max = 26;
  if (input.brake) c.speed *= Math.max(0, 1 - dt * 4);
  if (thr > 0.05) c.speed += thr * (c.speed < 0 ? 22 : 11) * dt;
  else if (thr < -0.05) c.speed += thr * (c.speed > 0 ? 22 : 7) * dt;
  else c.speed *= Math.max(0, 1 - dt * 0.9);
  c.speed = Math.max(-9, Math.min(max, c.speed));
  const turn = steer * Math.min(1, Math.abs(c.speed) / 5) * 2.2 * Math.sign(c.speed || 1);
  m.rotation.y -= turn * dt;
  const fx = Math.sin(m.rotation.y), fz = Math.cos(m.rotation.y);
  m.position.x += fx * c.speed * dt; m.position.z += fz * c.speed * dt;
  if (collide(m.position, 1.7)) c.speed *= 0.55;
  // tabrakan dengan mobil lain
  const others = [...traffic.cars.map((a) => a.mesh), ...traffic.police.map((a) => a.mesh), ...parked.map((p) => p.mesh)];
  for (const o of others) {
    const dx = m.position.x - o.position.x, dz = m.position.z - o.position.z, d = Math.hypot(dx, dz);
    if (d < 3.4 && d > 0.01) { m.position.x += (dx / d) * (3.4 - d); m.position.z += (dz / d) * (3.4 - d); c.speed *= 0.6; }
  }
  P.x = m.position.x; P.z = m.position.z; P.yaw = m.rotation.y; P.speed = Math.abs(c.speed);
  // roda depan sedikit berbelok
  if (performance.now() - lastDrag > 1200) {
    const target = m.rotation.y + Math.PI;
    let d = target - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    camYaw += d * Math.min(1, dt * 2.5);
  }
}

// ---------- tertangkap ----------
function busted() {
  sound('busted');
  const fine = Math.max(500000, Math.round(S.money * 0.15));
  S.money = Math.max(0, S.money - fine);
  const lost = S.inventory.length;
  S.inventory = []; S.heat = 0; S.stats.busted++;
  S.time += 6 * 60; if (S.time >= 1440) { S.time -= 1440; S.day++; }
  traffic.clearPolice();
  if (P.inCar) { scene.remove(P.car.mesh); P.inCar = false; P.car = null; playerMesh.visible = true; }
  const pl = LOC.police;
  P.x = pl.x; P.z = pl.z + 9; P.yaw = 0; camYaw = Math.PI;
  camera.position.set(P.x, 4, P.z - 6);
  addNews(`Polisi menangkap hacker "${S.alias}". Dibebaskan dengan denda.`);
  big('TERTANGKAP', `Denda ${rp(fine)}${lost ? ` · ${lost} data curian disita` : ''}`);
  game.saveGame();
}

// ---------- update ----------
const tmpV = new THREE.Vector3();
function updatePlayer(dt) {
  if (P.inCar) { driveCar(dt); return; }
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const mx = input.move.x, my = -input.move.y;
  const target = input.run ? 8 : 4.2;
  const tvx = (rx * mx + fx * my) * target, tvz = (rz * mx + fz * my) * target;
  P.vx += (tvx - P.vx) * Math.min(1, dt * 10); P.vz += (tvz - P.vz) * Math.min(1, dt * 10);
  P.x += P.vx * dt; P.z += P.vz * dt;
  const p = { x: P.x, z: P.z }; collide(p, 0.4); P.x = p.x; P.z = p.z;
  P.speed = Math.hypot(P.vx, P.vz);
  if (P.speed > 0.3) {
    const ty = Math.atan2(P.vx, P.vz);
    let d = ty - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    P.yaw += d * Math.min(1, dt * 12);
  }
  // didorong mobil lalu lintas
  for (const a of traffic.cars) {
    const dx = P.x - a.mesh.position.x, dz = P.z - a.mesh.position.z, d = Math.hypot(dx, dz);
    if (d < 2.2 && d > 0.01) { P.x += (dx / d) * (2.2 - d); P.z += (dz / d) * (2.2 - d); }
  }
}

function updateCamera(dt) {
  if (camMode === 'toPC' || camMode === 'pc') {
    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt / 0.8);
      const e = camAnim.t * camAnim.t * (3 - 2 * camAnim.t);
      camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, e);
      camLook.lerpVectors(camAnim.fromLook, camAnim.toLook, e);
      camera.lookAt(camLook);
      if (camAnim.t >= 1 && camMode === 'toPC') { camMode = 'pc'; pc.open(camAnim.loc); }
    }
    return;
  }
  if (input.camDX || input.camDY) {
    camYaw -= input.camDX * 0.006; camPitch = Math.max(0.05, Math.min(1.2, camPitch + input.camDY * 0.004));
    input.camDX = input.camDY = 0; lastDrag = performance.now();
  }
  const dist = P.inCar ? 10 : camDist;
  const tgt = tmpV.set(P.x, P.inCar ? 1.6 : 1.55, P.z);
  let cx = tgt.x + Math.sin(camYaw) * Math.cos(camPitch) * dist;
  let cz = tgt.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
  let cy = tgt.y + Math.sin(camPitch) * dist;
  const room = inRoom(P);
  for (const r of rooms) { const v = r !== room; if (r.hide[0].visible !== v) r.hide.forEach((m) => { m.visible = v; }); }
  if (room && !P.inCar) {
    // cutaway: dinding depan & atap disembunyikan, kamera dijaga di antara dinding samping
    cx = Math.max(room.x0 + 0.6, Math.min(room.x1 - 0.6, cx));
    cz = Math.max(room.z0 + 0.8, cz);
  } else {
    // jangan tembus gedung
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = tgt.x + (cx - tgt.x) * t, z = tgt.z + (cz - tgt.z) * t;
      let blocked = false;
      for (const c of colliders) {
        if ((c.x1 - c.x0) * (c.z1 - c.z0) < 6) continue;
        if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) { blocked = true; break; }
      }
      if (blocked) { const k = Math.max(0.15, (i - 1.5) / steps); cx = tgt.x + (cx - tgt.x) * k; cz = tgt.z + (cz - tgt.z) * k; cy = tgt.y + (cy - tgt.y) * Math.max(k, 0.5); break; }
    }
  }
  camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 12);
  camera.position.y += (cy - camera.position.y) * Math.min(1, dt * 12);
  camera.position.z += (cz - camera.position.z) * Math.min(1, dt * 12);
  camLook.set(tgt.x, tgt.y, tgt.z);
  camera.lookAt(camLook);
}

function updateLighting() {
  const h = S.time / 60;
  const s = Math.max(0, Math.min(1, Math.sin(((h - 6) / 12) * Math.PI) * 1.6));
  sky.copy(skyNight).lerp(skyDay, s);
  scene.fog.color.copy(sky);
  hemi.intensity = 1.05 + 0.45 * s;
  sun.intensity = 0.45 + 0.9 * s;
  sun.color.setHex(s > 0.3 ? 0xfff1d6 : 0x9fb4ff);
  const w = 0.2 + 0.9 * (1 - s);
  for (const m of windowMats) m.emissiveIntensity = w;
  for (const m of neonMats) m.emissiveIntensity = 0.7 + 0.5 * (1 - s);
}

function objectiveText() {
  if (S.heat > 0) return P.hidden ? `★ Sembunyi... polisi kehilangan jejakmu (${Math.max(0, Math.ceil(10 - lostTimer))})` : '★ BURONAN! Kabur pakai mobil (F) atau sembunyi di dalam gedung';
  if (S.tutorial < 2) return 'Masuk ke apartemenmu (penanda hijau R di peta) lalu pakai PC';
  if (S.inventory.length) return `Punya ${S.inventory.length} data curian: jual di Pasar Gelap (G) atau serahkan ke Kantor Siber (K)`;
  if (S.money > 6000000 && S.up.tools < 2) return 'Uang cukup! Beli Toolkit di Toko Elektronik (T) untuk misi bayaran besar';
  return 'Ambil misi di PC Rumah (R) atau Warnet (W)';
}

let last = performance.now(), mapT = 0, hudT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!started) { renderer.render(scene, camera); camYaw += dt * 0.05; attractCam(); return; }
  pollInput();
  const blocking = uiBlocking();

  // waktu: 1 detik nyata = 1 menit game
  S.time += dt;
  if (S.time >= 1440) { S.time -= 1440; S.day++; addNews(`Hari ${S.day} dimulai di Neo Batavia.`); }

  if (input.take('esc')) { if (phone.isOpen) phone.close(); else if (dialogState.open) closeDialog(); else if (pc.isOpen) pc.tryClose(); }
  if (input.take('phone') && !pc.isOpen && !dialogState.open) { if (phone.isOpen) phone.close(); else { phone.open(); initAudio(); } }

  if (!blocking) {
    updatePlayer(dt);
    P.hidden = !P.inCar && !!inRoom(P);
    const loc = !P.inCar ? nearestLocation() : null;
    const keyName = isTouch ? 'AKSI' : 'E';
    let prompt = loc ? `[${keyName}] ${loc.prompt}` : '';
    if (!loc && !P.inCar) {
      const nearCar = parked.some((c) => Math.hypot(c.mesh.position.x - P.x, c.mesh.position.z - P.z) < 3.8)
        || traffic.cars.some((a) => Math.hypot(a.mesh.position.x - P.x, a.mesh.position.z - P.z) < 4.2);
      if (nearCar) prompt = `[${isTouch ? 'MOBIL' : 'F'}] Masuk / curi mobil`;
    }
    setPrompt(prompt);
    if (input.take('act') && loc) interact(loc);
    if (input.take('car')) toggleCar();
  } else {
    setPrompt('');
    input.take('act'); input.take('car');
  }

  if (pc.isOpen) pc.update(dt);

  peds.update(dt, P, traffic.cars);
  if (!blocking) {
    nearestPolice = traffic.update(dt, P, S.heat);
    if (S.heat > 0) {
      const catchR = P.inCar ? 4.3 : 3.2;
      if (nearestPolice < catchR && (!P.inCar || P.speed < 6)) busted();
      else {
        if (nearestPolice > 45 || (P.hidden && nearestPolice > 5)) lostTimer += dt; else lostTimer = Math.max(0, lostTimer - dt * 2);
        if (lostTimer > (P.hidden ? 10 : 14)) { S.heat = 0; lostTimer = 0; traffic.clearPolice(); toast('Polisi kehilangan jejakmu. Aman!', 'info'); sound('ok'); }
      }
    } else lostTimer = 0;
  }
  setSiren(S.heat > 0 && !pc.isOpen, Math.max(0.2, 1 - nearestPolice / 80));

  // animasi
  playerMesh.position.set(P.x, 0, P.z); playerMesh.rotation.y = P.yaw;
  playerMesh.visible = !P.inCar && camMode === 'follow';
  animateHuman(playerMesh, dt, P.mode === 'type' ? 0 : P.speed, P.mode === 'type' ? 'type' : 'walk');
  for (const n of npcStatics) animateHuman(n, dt, 0, n.userData.typing ? 'type' : n.userData.dealer ? 'wave' : 'idle');
  for (const l of locations) { l.marker.userData.ico.rotation.y += dt * 2; l.marker.userData.ico.position.y = 2.2 + Math.sin(now / 400) * 0.15; l.marker.visible = !P.inCar && camMode === 'follow'; if (l.pc) l.pc.screenMat.emissiveIntensity = 0.45 + Math.random() * 0.15; }

  updateLighting();
  updateCamera(dt);
  renderer.render(scene, camera);

  hudT += dt; mapT += dt; autosaveT += dt;
  if (hudT > 0.15) {
    hudT = 0; updateHUD(lostTimer > 0);
    setObjective(objectiveText());
    $('speedo').classList.toggle('hidden', !P.inCar);
    if (P.inCar) $('speedo').textContent = Math.round(P.speed * 3.6) + ' km/j';
  }
  if (mapT > 0.1) { mapT = 0; drawMinimap(P, camYaw, traffic.police); }
  if (autosaveT > 60) { autosaveT = 0; game.saveGame(); }
}

function attractCam() {
  const r = 90;
  camera.position.set(Math.sin(camYaw) * r, 45, Math.cos(camYaw) * r);
  camera.lookAt(0, 5, 0);
  updateLighting();
}

// ---------- start ----------
function start() {
  initAudio();
  game.traffic = traffic;
  makePlayer();
  const home = LOC.home;
  if (S.pos) { P.x = S.pos[0]; P.z = S.pos[1]; const p = { x: P.x, z: P.z }; collide(p, 0.4); P.x = p.x; P.z = p.z; }
  else { P.x = home.x; P.z = home.z + 3; }
  P.yaw = Math.PI; camYaw = 0;
  camera.position.set(P.x, 4, P.z + 6);
  ensureJobs();
  $('menu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  if (isTouch) $('touch').classList.remove('hidden');
  started = true;
  if (S.tutorial === 0) {
    S.tutorial = 1;
    dialog(`Selamat datang, ${S.alias}`, 'Kamu hacker baru di Neo Batavia.\n\n🛡 Jalur WHITE HAT: ambil kontrak resmi, lindungi perusahaan, karma naik.\n☠ Jalur BLACK HAT: curi data, jual di Pasar Gelap, tapi polisi memburumu.\n\nMulai dari PC di apartemenmu (penanda hijau). Saat hacking, ikuti petunjuk di layar monitor.', [{ label: 'Ayo mulai!', cls: 'close' }]);
  }
}

// mobil sendiri di depan rumah
(function spawnOwnCar() {
  const home = LOC.home;
  const m = createCar(0x00bcd4);
  m.position.set(home.x + 6, 0, ROADS[SPECIAL.home[1] + 1] - LANE - 2.3);
  m.rotation.y = Math.PI / 2;
  scene.add(m);
  addParked(m, true);
})();
peds = new Pedestrians(scene, lowSpec ? 16 : 28);
traffic = new Traffic(scene, lowSpec ? 10 : 16);
traffic.obstacles = () => parked.map((c) => c.mesh);
game.traffic = traffic;

// ---------- menu ----------
let hoodie = HOODIES[0];
$('m-hoodies').innerHTML = HOODIES.map((c, i) => `<button data-i="${i}" style="background:#${c.toString(16).padStart(6, '0')}" class="${i === 0 ? 'sel' : ''}"></button>`).join('');
$('m-hoodies').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
  hoodie = HOODIES[+b.dataset.i];
  $('m-hoodies').querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
}));
$('m-continue').disabled = !hasSave();
$('m-new').addEventListener('click', () => {
  setState(newState(($('m-alias').value || 'Ghost').trim().slice(0, 14), hoodie));
  start();
});
$('m-continue').addEventListener('click', () => { if (load()) start(); });
initInput(canvas, isTouch);
requestAnimationFrame(loop);
window.__game = { S: () => S, P, pc, interact: (id) => interact(LOC[id]), LOC, traffic };
