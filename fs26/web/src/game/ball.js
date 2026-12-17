import * as THREE from 'three';
import { F } from '../world/field.js';
import { makeBlob } from '../world/stadium.js';

function ballGeometry() {
  const geo = new THREE.IcosahedronGeometry(F.ballR, 3);
  const ico = new THREE.IcosahedronGeometry(1, 0);
  // 12 titik pentagon
  const pts = [];
  const pa = ico.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pa, i).normalize();
    if (!pts.some((p) => p.distanceTo(v) < 0.01)) pts.push(v);
  }
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const accent = new THREE.Color('#f2b705');
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let best = -1;
    for (const p of pts) best = Math.max(best, v.dot(p));
    let c;
    if (best > 0.93) c = [0.06, 0.06, 0.1];
    else if (best > 0.86) c = [accent.r, accent.g, accent.b];
    else c = [0.97, 0.97, 0.97];
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const G = 9.81;
const _v = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _q = new THREE.Quaternion();

export class Ball {
  constructor(scene) {
    this.mesh = new THREE.Mesh(ballGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    scene.add(this.mesh);
    this.shadow = makeBlob(0.4);
    scene.add(this.shadow);
    this.pos = new THREE.Vector3(0, F.ballR, 0);
    this.vel = new THREE.Vector3();
    this.spin = new THREE.Vector3(); // efek melengkung (percepatan samping)
    this.owner = null; // pemain yang menggiring
    this.held = null; // kiper yang memegang
    this.lastTouch = null;
    this.lastTouchTeam = -1;
    this.events = []; // 'post', 'net', 'bounce'
    this.inNet = false;
  }
  reset(x = 0, z = 0) {
    this.pos.set(x, F.ballR, z); this.vel.set(0, 0, 0); this.spin.set(0, 0, 0);
    this.owner = null; this.held = null; this.inNet = false;
  }
  get speed() { return this.vel.length(); }
  kick(vx, vy, vz, by, spin = 0) {
    this.owner = null; this.held = null;
    this.vel.set(vx, vy, vz);
    // spin: lengkungan horizontal tegak lurus arah
    _v.set(-vz, 0, vx).normalize().multiplyScalar(spin);
    this.spin.copy(_v);
    if (by) { this.lastTouch = by; this.lastTouchTeam = by.team.idx; }
  }
  step(dt) {
    this.events.length = 0;
    if (this.owner || this.held) { this.updateMesh(dt, true); return; }
    const p = this.pos, v = this.vel;
    const prevX = p.x;
    // gravitasi + hambatan udara + lengkungan
    if (p.y > F.ballR + 0.005 || v.y > 0) v.y -= G * dt;
    const drag = p.y > F.ballR + 0.02 ? 0.12 : 0.0;
    v.multiplyScalar(1 - drag * dt);
    if (this.spin.lengthSq() > 0.0001) {
      v.addScaledVector(this.spin, dt);
      this.spin.multiplyScalar(1 - 1.6 * dt);
    }
    p.addScaledVector(v, dt);
    // tanah
    if (p.y < F.ballR) {
      p.y = F.ballR;
      if (v.y < -1.2) {
        v.y = -v.y * 0.48; // bola futsal: pantulan rendah
        v.x *= 0.88; v.z *= 0.88;
        this.events.push('bounce');
      } else v.y = 0;
    }
    // menggelinding: gesekan
    if (p.y <= F.ballR + 0.01 && v.y === 0) {
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0) {
        const dec = (1.4 + 0.08 * sp) * dt;
        const ns = Math.max(0, sp - dec);
        v.x *= ns / sp; v.z *= ns / sp;
      }
    }
    this.collideGoals(prevX);
    this.updateMesh(dt, false);
  }
  collideGoals(prevX) {
    const p = this.pos, v = this.vel, r = F.ballR;
    for (const gs of [1, -1]) {
      const gx = gs * F.HL;
      // tiang (silinder vertikal r=0.04) di z=±(1.5+0.04)
      for (const pz of [-F.goalHW - 0.04, F.goalHW + 0.04]) {
        if (p.y < F.goalH + 0.04) {
          const dx = p.x - gx, dz = p.z - pz, d = Math.hypot(dx, dz), m = r + 0.04;
          if (d < m && d > 0.0001) {
            const nx = dx / d, nz = dz / d;
            const vn = v.x * nx + v.z * nz;
            if (vn < 0) { v.x -= 1.7 * vn * nx; v.z -= 1.7 * vn * nz; this.events.push('post'); }
            p.x = gx + nx * m; p.z = pz + nz * m;
          }
        }
      }
      // mistar (silinder horizontal sepanjang z di y=2.04)
      if (Math.abs(p.z) < F.goalHW + 0.08) {
        const dx = p.x - gx, dy = p.y - (F.goalH + 0.04), d = Math.hypot(dx, dy), m = r + 0.04;
        if (d < m && d > 0.0001) {
          const nx = dx / d, ny = dy / d;
          const vn = v.x * nx + v.y * ny;
          if (vn < 0) { v.x -= 1.7 * vn * nx; v.y -= 1.7 * vn * ny; this.events.push('post'); }
          p.x = gx + nx * m; p.y = F.goalH + 0.04 + ny * m;
        }
      }
      // di dalam gawang: jaring
      const inside = gs > 0 ? p.x > gx : p.x < gx;
      const wasOut = gs > 0 ? prevX <= gx + r : prevX >= gx - r;
      if (inside && Math.abs(p.z) < F.goalHW && p.y < F.goalH) {
        const depth = Math.abs(p.x - gx);
        // dinding belakang miring: kedalaman maksimal bergantung tinggi
        const maxD = F.goalD * (1 - p.y / F.goalH) * 0.95 + 0.05;
        if (depth > maxD - r) {
          p.x = gx + gs * (maxD - r);
          if (v.x * gs > 0) { v.x *= -0.15; v.z *= 0.4; v.y *= 0.4; this.events.push('net'); }
        }
        if (Math.abs(p.z) > F.goalHW - r) {
          p.z = Math.sign(p.z) * (F.goalHW - r);
          v.z *= -0.2; if (Math.abs(v.x) > 2) this.events.push('net');
        }
        if (p.y > F.goalH - r && wasOut === false) { p.y = F.goalH - r; v.y = Math.min(0, v.y) * 0.3; }
        this.inNet = true;
      } else if (inside && Math.abs(p.z) < F.goalHW + 0.1 && p.y < F.goalH + 0.1) {
        // jaring samping/atas dari luar: pantulkan
        if (Math.abs(p.x - gx) < F.goalD) {
          if (Math.abs(p.z) > F.goalHW) { v.z = -v.z * 0.2; v.x *= 0.5; }
          if (p.y > F.goalH) { v.y = Math.abs(v.y) * 0.2; }
        }
      }
    }
  }
  updateMesh(dt, kinematic) {
    const m = this.mesh;
    // rotasi menggelinding mengikuti perpindahan
    _v.subVectors(this.pos, m.position);
    _v.y = 0;
    const d = _v.length();
    if (d > 1e-5 && d < 3) {
      _axis.set(_v.z, 0, -_v.x).normalize();
      _q.setFromAxisAngle(_axis, d / F.ballR);
      m.quaternion.premultiply(_q);
    }
    m.position.copy(this.pos);
    this.shadow.position.set(this.pos.x, 0.013, this.pos.z);
    const h = Math.max(0, this.pos.y - F.ballR);
    const s = 1 + h * 0.25;
    this.shadow.scale.set(s, s, s);
    this.shadow.material.opacity = Math.max(0.15, 1 - h * 0.25);
  }
  /** Posisi bola bila menggelinding t detik ke depan (perkiraan, abaikan pantulan). */
  predict(t, out) {
    out = out || new THREE.Vector3();
    if (this.owner || this.held) return out.copy(this.pos);
    const v = this.vel;
    const sp = Math.hypot(v.x, v.z);
    const air = this.pos.y > F.ballR + 0.05 || v.y > 0.5;
    if (air) {
      out.set(this.pos.x + v.x * t, Math.max(F.ballR, this.pos.y + v.y * t - 0.5 * G * t * t), this.pos.z + v.z * t);
      return out;
    }
    const dec = 1.4 + 0.08 * sp;
    const tStop = sp / dec;
    const tt = Math.min(t, tStop);
    const dist = sp * tt - 0.5 * dec * tt * tt;
    if (sp > 0.001) out.set(this.pos.x + (v.x / sp) * dist, F.ballR, this.pos.z + (v.z / sp) * dist);
    else out.copy(this.pos);
    return out;
  }
}
