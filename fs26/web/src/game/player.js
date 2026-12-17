import * as THREE from 'three';
import { Humanoid, poseLocomotion, poseAction, POSE_LEN, clamp, lerp } from '../world/humanoid.js';
import { makeBlob } from '../world/stadium.js';
import { F, clampToPenaltyArea } from '../world/field.js';
import { B } from '../world/humanoid.js';

const _base = new Float32Array(POSE_LEN);
const _act = new Float32Array(POSE_LEN);
const _v = new THREE.Vector3();

export function angleDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

const ACTION_DUR = { shoot: 0.5, pass: 0.36, chip: 0.45, tackle: 0.5, dive: 1.25, catch: 0.5, signal: 1.4, throw: 0.7, celebrate: 2.6, fall: 1.3, sole: 0.42, trap: 0.3, juggle: 0.32, knee: 0.4, head: 0.4, atw: 0.6, stall: 0.5 };
const BUSY = new Set(['shoot', 'pass', 'chip', 'tackle', 'dive', 'fall', 'throw', 'celebrate', 'catch']);
const ARMS_ONLY = new Set(['signal']);
const _h1 = new THREE.Vector3(), _h2 = new THREE.Vector3();
const CONTACT = { shoot: 0.46, pass: 0.45, chip: 0.46, throw: 0.6, tackle: 0.35 };

export class Player {
  constructor(scene, team, data, role, slot, kit) {
    this.team = team; this.data = data; this.role = role; this.slot = slot;
    this.isGK = role === 'GK';
    this.st = data.st;
    this.name = data.name; this.num = data.num;
    const k = this.isGK ? { shirt: kit.gk || '#2b2b2b', shirt2: kit.gk2 || '#2b2b2b', shorts: '#222', socks: kit.gk || '#2b2b2b', gloves: '#f5f5f5' } : kit;
    this.h = new Humanoid({
      shirt: k.shirt, shirt2: k.shirt2, shorts: k.shorts, socks: k.socks, gloves: k.gloves,
      boots: ['#111', '#f4f4f4', '#e63946', '#1d4ed8', '#f59e0b'][(data.num * 7) % 5],
      skin: data.skin, hair: data.hair, hairStyle: data.hairStyle, height: data.height || 1,
    });
    scene.add(this.h.mesh);
    this.blob = makeBlob(1.1);
    scene.add(this.blob);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = 0;
    this.desired = new THREE.Vector3(); // arah * kecepatan yang diinginkan
    this.faceTarget = null;
    this.phase = Math.random() * 6;
    this.animSp = 0; this.turnS = 0; this.velHeading = false; this.arrived = true;
    this.t = Math.random() * 10;
    this.action = null;
    this.kickCd = 0; this.tackleCd = 0; this.stun = 0;
    this.decisionT = Math.random() * 0.3;
    this.sprinting = false;
    this.expectPass = 0;
    this.runT = Math.random() * 4; this.runOn = 0;
    this.holding = false;
    this.lockMove = 0;
    this.touchPhase = 0;
    this.stats = { goals: 0, assists: 0, shots: 0, passes: 0, passOK: 0, tackles: 0, saves: 0, touches: 0 };
    // kecepatan dari atribut pace
    const pac = this.st.pac;
    this.jogSpeed = 3.9 + pac * 0.012;
    this.sprintSpeed = 5.6 + pac * 0.022;
  }
  get facing() { return _v.set(Math.sin(this.heading), 0, Math.cos(this.heading)); }
  dirX() { return Math.sin(this.heading); }
  dirZ() { return Math.cos(this.heading); }
  setPos(x, z, heading) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.desired.set(0, 0, 0);
    if (heading !== undefined) this.heading = heading;
    this.action = null; this.stun = 0; this.holding = false;
    this.animSp = 0; this.turnS = 0; this.velHeading = false; this.arrived = true;
    this.h.mesh.position.copy(this.pos);
  }
  /** Gerak ke titik. speed: kecepatan target (m/s) */
  moveTo(x, z, speed, stopDist = 0.25) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
    // histeresis: kalau sudah sampai, jangan langsung jalan lagi untuk geseran kecil
    // (menghilangkan kedut diam-jalan-diam)
    const resume = Math.max(stopDist * 2.5, stopDist + 0.45);
    if (d < stopDist || (this.arrived && d < resume)) { this.arrived = true; this.desired.set(0, 0, 0); return true; }
    this.arrived = false;
    // perlambat saat mendekat (arrive)
    const s = Math.min(speed, d * 1.8 + 0.6);
    this.desired.set((dx / d) * s, 0, (dz / d) * s);
    return false;
  }
  moveDir(x, z, speed) { this.arrived = false; const d = Math.hypot(x, z) || 1; this.desired.set((x / d) * speed, 0, (z / d) * speed); }
  stop() { this.desired.set(0, 0, 0); }
  look(x, z) { this.faceTarget = this.faceTarget || new THREE.Vector3(); this.faceTarget.set(x, 0, z); }
  get busy() { return this.stun > 0 || (this.action && BUSY.has(this.action.type)); }

  play(type, opts = {}) {
    this.action = { type, t: 0, dur: opts.dur || ACTION_DUR[type] || 0.5, side: opts.side || 'R', extra: opts.extra || 0, onContact: opts.onContact, contactT: CONTACT[type] ?? -1, fired: false, onEnd: opts.onEnd };
    if (opts.lock) this.lockMove = opts.lock;
  }

  update(dt, ball) {
    this.t += dt;
    this.kickCd -= dt; this.tackleCd -= dt; this.stun -= dt; this.lockMove -= dt; this.expectPass -= dt;
    const a = this.action;
    // ----- fisika gerak: percepatan terbatas = belok natural -----
    let des = this.desired;
    let maxAcc = 10, maxDec = 14;
    if (this.stun > 0 || this.lockMove > 0) des = _v.set(0, 0, 0);
    if (a && (a.type === 'shoot' || a.type === 'pass' || a.type === 'chip')) { des = _v.copy(this.desired).multiplyScalar(0.35); }
    if (a && (a.type === 'dive' || a.type === 'fall' || a.type === 'catch' || a.type === 'throw' || a.type === 'celebrate' && !this.celebRun)) des = a.type === 'dive' || a.diveVz !== undefined ? this.diveVel(a) : _v.set(0, 0, 0);
    const dvx = des.x - this.vel.x, dvz = des.z - this.vel.z;
    const dl = Math.hypot(dvx, dvz);
    if (dl > 0.0001) {
      // mengerem lebih cepat dari berakselerasi
      const speedNow = Math.hypot(this.vel.x, this.vel.z);
      const desSp = Math.hypot(des.x, des.z);
      const acc = (desSp < speedNow ? maxDec : maxAcc) * (a && a.diveVz !== undefined ? 4 : 1);
      const k = Math.min(1, (acc * dt) / dl);
      this.vel.x += dvx * k; this.vel.z += dvz * k;
    }
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    // batas area bermain (sampai apron)
    this.pos.x = clamp(this.pos.x, -F.HL - 2, F.HL + 2);
    this.pos.z = clamp(this.pos.z, -F.HW - 2, F.HW + 2);
    // kiper hanya boleh bergerak di area kipernya sendiri
    if (this.areaGX != null) {
      const px = this.pos.x, pz = this.pos.z;
      clampToPenaltyArea(this.pos, this.areaGX);
      const cx = this.pos.x - px, cz = this.pos.z - pz;
      if ((cx || cz) && dt > 0) { this.vel.x += cx / dt; this.vel.z += cz / dt; }
    }
    const speed = Math.hypot(this.vel.x, this.vel.z);
    // ----- arah hadap -----
    // histeresis: ikut arah lari di atas 1.1 m/s, lepas di bawah 0.45 m/s (tidak bolak-balik)
    if (this.velHeading) { if (speed < 0.45) this.velHeading = false; } else if (speed > 1.1) this.velHeading = true;
    let tgtH = this.heading;
    if (a && a.lockHeading !== undefined) tgtH = a.lockHeading;
    else if (this.velHeading && !(a && a.type === 'dive')) tgtH = Math.atan2(this.vel.x, this.vel.z);
    else if (this.faceTarget) tgtH = Math.atan2(this.faceTarget.x - this.pos.x, this.faceTarget.z - this.pos.z);
    const turnRate = a && a.type === 'dive' ? 0 : speed > 5 ? 6.5 : speed > 2 ? 8.5 : 10;
    const dh = angleDiff(this.heading, tgtH);
    // belok halus: mendekat eksponensial (ease-out), dibatasi kecepatan putar maksimum
    const want = Math.abs(dh) < 0.004 ? dh : dh * (1 - Math.exp(-11 * dt));
    const turn = clamp(want, -turnRate * dt, turnRate * dt);
    this.heading += turn;
    if (this.heading > Math.PI) this.heading -= Math.PI * 2; else if (this.heading < -Math.PI) this.heading += Math.PI * 2;
    const turnRaw = dt > 0 ? clamp(turn / dt / 8, -1, 1) * clamp(speed / 6, 0, 1) : 0;
    const ks = 1 - Math.exp(-8 * dt);
    this.turnS += (turnRaw - this.turnS) * ks;
    const turnAmt = this.turnS;
    this.faceTarget = null;
    // kecepatan animasi dihaluskan: transisi jalan<->lari mulus, tidak patah-patah
    this.animSp += (speed - this.animSp) * (1 - Math.exp(-7 * dt));
    if (Math.abs(this.animSp - speed) > 2.5) this.animSp = speed - Math.sign(speed - this.animSp) * 2.5;
    const animSpeed = this.animSp;
    // ----- fase langkah: panjang langkah sesuai kecepatan (kaki tidak "meluncur") -----
    const freq = animSpeed < 0.08 ? 0 : (0.72 + 0.125 * animSpeed) * clamp(animSpeed / 0.5, 0, 1);
    this.phase += Math.PI * 2 * freq * dt;
    if (this.phase > 1e4) this.phase -= Math.PI * 2 * 1000;
    // ----- animasi -----
    poseLocomotion(_base, this.phase, animSpeed, this.t, turnAmt, this.isGK && !this.holding);
    let rate = 20;
    if (a) {
      a.t += dt;
      const u = a.t / a.dur;
      if (a.onContact && !a.fired && u >= a.contactT) { a.fired = true; a.onContact(this); }
      if (u >= 1) {
        this.action = null;
        a.onEnd && a.onEnd(this);
      } else {
        _act.fill(0);
        poseAction(_act, a.type, u, a.side, a.extra, a);
        const fadeIn = Math.min(1, a.t / 0.06), fadeOut = Math.min(1, (a.dur - a.t) / 0.1);
        const w = Math.min(fadeIn, fadeOut);
        if (ARMS_ONLY.has(a.type)) { const i0 = a.extra > 0 ? 18 : 27; for (let i = i0; i < i0 + 9; i++) _base[i] = lerp(_base[i], _act[i], w); }
        else for (let i = 0; i < POSE_LEN; i++) _base[i] = lerp(_base[i], _act[i], w);
        rate = a.type === 'shoot' || a.type === 'dive' ? 40 : 28;
      }
    }
    if (this.holding && !this.action) {
      _act.fill(0); poseAction(_act, 'hold', 0);
      for (const bn of [6, 7, 8, 9, 10, 11]) for (let j = 0; j < 3; j++) _base[bn * 3 + j] = _act[bn * 3 + j];
    }
    this.h.tgt.set(_base);
    this.h.apply(dt, rate);
    const m = this.h.mesh;
    m.position.copy(this.pos);
    m.rotation.y = this.heading;
    this.blob.position.set(this.pos.x, 0.012, this.pos.z);
    this.speed = speed;
  }
  diveVel(a) {
    // lompatan kiper: geser lateral di awal aksi
    if (a.diveVz !== undefined) {
      // geser menyamping (sepanjang garis gawang) menuju arah bola sampai bola lewat
      return _v.set(0, 0, a.t < a.moveT ? a.diveVz : 0);
    }
    const u = a.t / a.dur;
    const sp = u < 0.35 ? a.diveSpeed || 5 : 0;
    const side = a.extra; // +1 = kiri pemain
    const lx = Math.cos(this.heading) * side, lz = -Math.sin(this.heading) * side; // vektor kiri lokal (+X lokal)
    return _v.set(lx * sp, 0, lz * sp);
  }
  /** Posisi bola saat digiring: di depan kaki, dengan sentuhan berirama mengikuti langkah. */
  dribbleBall(ball, dt) {
    const sp = this.speed || 0;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    // sentuhan tiap langkah: bola menjauh lalu didekati lagi
    const stepPh = (this.phase / Math.PI) % 1; // 0..1 tiap langkah
    const touch = sp > 1 ? (1 - stepPh) : 0;
    const dist = 0.42 + Math.min(sp, 8) * 0.085 + touch * Math.min(sp, 7) * 0.05;
    const lat = sp > 1 ? 0.06 * Math.sin(this.phase) : 0.08;
    const tx = this.pos.x + fx * dist - fz * lat;
    const tz = this.pos.z + fz * dist + fx * lat;
    const k = 1 - Math.exp(-(sp > 1 ? 14 : 9) * dt);
    ball.pos.x += (tx - ball.pos.x) * k;
    ball.pos.z += (tz - ball.pos.z) * k;
    ball.pos.y = F.ballR;
    ball.vel.set(this.vel.x, 0, this.vel.z);
  }
  holdBall(ball) {
    const a = this.action;
    if (a && (a.type === 'dive' || a.type === 'catch')) {
      // bola menempel di sarung tangan (titik tengah kedua tangan)
      const bs = this.h.bones;
      this.h.mesh.updateMatrixWorld(true);
      bs[B.handL].getWorldPosition(_h1); bs[B.handR].getWorldPosition(_h2);
      const fx = Math.sin(this.heading) * 0.1, fz = Math.cos(this.heading) * 0.1;
      ball.pos.set((_h1.x + _h2.x) / 2 + fx, Math.max(F.ballR, (_h1.y + _h2.y) / 2), (_h1.z + _h2.z) / 2 + fz);
      ball.vel.set(0, 0, 0);
      return;
    }
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    ball.pos.set(this.pos.x + fx * 0.28, 1.12 * (this.data.height || 1), this.pos.z + fz * 0.28);
    ball.vel.set(0, 0, 0);
  }
  /** Titik kaki untuk cek jangkauan bola */
  footX() { return this.pos.x + Math.sin(this.heading) * 0.3; }
  footZ() { return this.pos.z + Math.cos(this.heading) * 0.3; }
  dispose(scene) { scene.remove(this.h.mesh); scene.remove(this.blob); this.h.mesh.geometry.dispose(); }
}
