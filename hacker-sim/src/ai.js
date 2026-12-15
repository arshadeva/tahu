// Pejalan kaki, lalu lintas (lajur kiri, seperti di Indonesia) & polisi
import * as THREE from 'three';
import { createHuman, animateHuman, createCar, SKINS, SHIRTS, PANTS, HAIRS, CAR_COLORS } from './models.js';
import { N, ROADS, LANE, blockCenter, collide } from './world.js';
import { pick, rand } from './state.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---------- Pejalan kaki: memutari tepi blok di trotoar ----------
export class Pedestrians {
  constructor(scene, count) {
    this.list = [];
    const blocks = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) blocks.push([i, j]);
    for (let k = 0; k < count; k++) {
      const [i, j] = pick(blocks);
      const h = createHuman({
        skin: pick(SKINS), shirt: pick(SHIRTS), pants: pick(PANTS), hair: pick(HAIRS),
        longSleeve: Math.random() < 0.4, cap: Math.random() < 0.2 ? pick(SHIRTS) : null, glasses: Math.random() < 0.2,
      });
      scene.add(h);
      const p = { mesh: h, cx: blockCenter(i), cz: blockCenter(j), r: 16.6 + Math.random() * 0.6, t: Math.random() * 4, dir: Math.random() < 0.5 ? 1 : -1, speed: rand(1.2, 1.9), push: new THREE.Vector2(), flee: 0 };
      this.list.push(p);
    }
  }
  // posisi di perimeter persegi (t: 0..4)
  perim(p, t) {
    t = ((t % 4) + 4) % 4; const r = p.r; const s = Math.floor(t), f = t - s;
    const a = -r + 2 * r * f;
    if (s === 0) return [p.cx + a, p.cz - r];
    if (s === 1) return [p.cx + r, p.cz + a];
    if (s === 2) return [p.cx - a, p.cz + r];
    return [p.cx - r, p.cz - a];
  }
  update(dt, player, cars) {
    for (const p of this.list) {
      let spd = p.speed * (p.flee > 0 ? 2.6 : 1);
      p.flee = Math.max(0, p.flee - dt);
      p.t += (p.dir * spd * dt) / (2 * p.r);
      const [x, z] = this.perim(p, p.t);
      // dorongan menghindar
      const m = p.mesh;
      const dx = m.position.x - player.x, dz = m.position.z - player.z;
      const d2 = dx * dx + dz * dz;
      const avoidR = player.inCar ? 4 : 0.9;
      if (d2 < avoidR * avoidR && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        p.push.x += (dx / d) * (avoidR - d) * (player.inCar ? 6 : 3);
        p.push.y += (dz / d) * (avoidR - d) * (player.inCar ? 6 : 3);
        if (player.inCar && player.speed > 6) { p.flee = 2; p.dir *= -1; }
      }
      p.push.multiplyScalar(Math.max(0, 1 - dt * 3));
      const px = x + p.push.x, pz = z + p.push.y;
      const ox = m.position.x, oz = m.position.z;
      m.position.x = px; m.position.z = pz;
      const vx = px - ox, vz = pz - oz;
      if (vx * vx + vz * vz > 1e-6) {
        const target = Math.atan2(vx, vz);
        let diff = target - m.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        m.rotation.y += diff * Math.min(1, dt * 8);
      }
      animateHuman(m, dt, spd);
    }
  }
}

// ---------- Mobil di jalan (graf persimpangan) ----------
function nodePos(n) { return [ROADS[n[0]], ROADS[n[1]]]; }

export class Traffic {
  constructor(scene, count) {
    this.scene = scene;
    this.cars = [];
    this.police = [];
    for (let k = 0; k < count; k++) this.spawnCivil();
  }
  makeAgent(mesh, policeCar) {
    const a = { mesh, node: [Math.floor(Math.random() * (N + 1)), Math.floor(Math.random() * (N + 1))], dir: pick(DIRS), s: Math.random() * CELLLEN, speed: policeCar ? 15 : rand(7, 11), police: policeCar, free: false, vel: 0, siren: Math.random() * 6 };
    this.fixDir(a);
    this.placeOnRoad(a);
    mesh.rotation.y = Math.atan2(a.dir[0], a.dir[1]);
    return a;
  }
  spawnCivil() {
    const m = createCar(pick(CAR_COLORS));
    this.scene.add(m);
    const a = this.makeAgent(m, false);
    this.cars.push(a);
    return a;
  }
  fixDir(a) {
    const nx = a.node[0] + a.dir[0], nz = a.node[1] + a.dir[1];
    if (nx < 0 || nx > N || nz < 0 || nz > N) a.dir = [-a.dir[0], -a.dir[1]];
  }
  placeOnRoad(a) {
    const [x, z] = nodePos(a.node);
    const lx = a.dir[1], lz = -a.dir[0]; // kiri arah gerak
    a.mesh.position.x = x + a.dir[0] * a.s + lx * LANE;
    a.mesh.position.z = z + a.dir[1] * a.s + lz * LANE;
  }
  chooseDir(a, target) {
    const opts = DIRS.filter(([dx, dz]) => {
      const nx = a.node[0] + dx, nz = a.node[1] + dz;
      if (nx < 0 || nx > N || nz < 0 || nz > N) return false;
      if (dx === -a.dir[0] && dz === -a.dir[1]) return false;
      return true;
    });
    if (!opts.length) return [-a.dir[0], -a.dir[1]];
    if (target) {
      let best = opts[0], bd = Infinity;
      for (const o of opts) {
        const [x, z] = nodePos([a.node[0] + o[0], a.node[1] + o[1]]);
        const d = Math.hypot(x - target.x, z - target.z);
        if (d < bd) { bd = d; best = o; }
      }
      return best;
    }
    // lurus lebih sering
    const straight = opts.find((o) => o[0] === a.dir[0] && o[1] === a.dir[1]);
    if (straight && Math.random() < 0.55) return straight;
    return pick(opts);
  }
  stepRoad(a, dt, speed, target) {
    a.s += speed * dt;
    if (a.s >= CELLLEN) {
      a.s -= CELLLEN;
      a.node = [a.node[0] + a.dir[0], a.node[1] + a.dir[1]];
      a.dir = this.chooseDir(a, target);
    }
    this.placeOnRoad(a);
    const ty = Math.atan2(a.dir[0], a.dir[1]);
    let diff = ty - a.mesh.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    a.mesh.rotation.y += diff * Math.min(1, dt * 6);
  }
  // kembali ke jalan dari posisi bebas
  snapToRoad(a) {
    const p = a.mesh.position;
    let bi = 0, bj = 0, bd = Infinity;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const d = Math.hypot(ROADS[i] - p.x, ROADS[j] - p.z);
      if (d < bd) { bd = d; bi = i; bj = j; }
    }
    a.node = [bi, bj]; a.s = 0; a.dir = pick(DIRS); this.fixDir(a);
    a.free = false;
  }
  update(dt, player, heat) {
    const pp = player;
    for (const a of this.cars) {
      // berhenti kalau ada pemain/mobil pemain di depan
      const m = a.mesh;
      const fx = Math.sin(m.rotation.y), fz = Math.cos(m.rotation.y);
      const dx = pp.x - m.position.x, dz = pp.z - m.position.z;
      const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      let spd = a.speed;
      if (ahead > 0 && ahead < 7 && side < 2.2) spd = 0;
      // antri di belakang mobil lain
      if (!(a.ignore > 0)) {
        const obs = this.obstacles ? this.cars.map((b) => b.mesh).concat(this.obstacles()) : this.cars.map((b) => b.mesh);
        for (const bm of obs) {
          if (bm === m) continue;
          const ex = bm.position.x - m.position.x, ez = bm.position.z - m.position.z;
          const ah = ex * fx + ez * fz, sd = Math.abs(ex * fz - ez * fx);
          if (ah > 0 && ah < 6 && sd < 1.6) { spd = 0; break; }
        }
      }
      // anti macet: kalau berhenti terlalu lama, jalan terus sebentar
      if (spd === 0) a.stuck = (a.stuck || 0) + dt; else a.stuck = 0;
      if (a.stuck > 4) { a.ignore = 1.5; a.stuck = 0; }
      if (a.ignore > 0) { a.ignore -= dt; spd = a.speed; }
      a.vel += (spd - a.vel) * Math.min(1, dt * 3);
      this.stepRoad(a, dt, a.vel, null);
    }
    // polisi
    const want = heat > 0 ? Math.min(4, Math.ceil(heat)) : 0;
    while (this.police.length < want) this.spawnPolice(player);
    while (this.police.length > want) { const a = this.police.pop(); this.scene.remove(a.mesh); }
    let nearest = Infinity;
    for (const a of this.police) {
      const m = a.mesh;
      const d = Math.hypot(pp.x - m.position.x, pp.z - m.position.z);
      nearest = Math.min(nearest, d);
      a.siren += dt * 8;
      if (m.userData.lights) { const on = Math.sin(a.siren) > 0; m.userData.lights[0].material.emissiveIntensity = on ? 2 : 0.1; m.userData.lights[1].material.emissiveIntensity = on ? 0.1 : 2; }
      if (d < 30 && !player.hidden) {
        a.free = true;
        const ty = Math.atan2(pp.x - m.position.x, pp.z - m.position.z);
        let diff = ty - m.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        m.rotation.y += diff * Math.min(1, dt * 3);
        const v = d < 4 ? 2 : 12.5;
        m.position.x += Math.sin(m.rotation.y) * v * dt;
        m.position.z += Math.cos(m.rotation.y) * v * dt;
        collide(m.position, 1.6);
      } else {
        if (a.free) this.snapToRoad(a);
        this.stepRoad(a, dt, a.speed, pp);
      }
    }
    return nearest;
  }
  spawnPolice(player) {
    const m = createCar(0xffffff, true);
    this.scene.add(m);
    const a = this.makeAgent(m, true);
    // muncul di persimpangan agak jauh dari pemain
    let tries = 0;
    do {
      a.node = [Math.floor(Math.random() * (N + 1)), Math.floor(Math.random() * (N + 1))];
      const [x, z] = nodePos(a.node);
      const d = Math.hypot(x - player.x, z - player.z);
      if (d > 50 && d < 120) break;
    } while (++tries < 30);
    a.s = 0; a.dir = pick(DIRS); this.fixDir(a); this.placeOnRoad(a);
    this.police.push(a);
  }
  clearPolice() { for (const a of this.police) this.scene.remove(a.mesh); this.police = []; }
  // ambil mobil sipil terdekat (untuk dibajak)
  takeNearest(x, z, maxD) {
    let best = null, bd = maxD;
    for (const a of this.cars) {
      const d = Math.hypot(a.mesh.position.x - x, a.mesh.position.z - z);
      if (d < bd) { bd = d; best = a; }
    }
    if (best) this.cars.splice(this.cars.indexOf(best), 1);
    return best;
  }
}
const CELLLEN = ROADS[1] - ROADS[0];
