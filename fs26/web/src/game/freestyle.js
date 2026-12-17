// Mode Freestyle / Juggling: jaga bola tetap di udara, rangkai trik untuk kombo.
// Juga dipakai sebagai animasi latar menu (demo = otomatis).
import * as THREE from 'three';
import { Player } from './player.js';
import { Ball } from './ball.js';
import { F } from '../world/field.js';
import { audio } from '../core/audio.js';
import { load, save } from '../core/storage.js';
import { clamp } from '../world/humanoid.js';

const G = 9.81;
const DEMO_PLAYER = { id: 'fs', name: 'Freestyler', num: 10, pos: 'ALA', st: { pac: 80, sho: 80, pas: 80, dri: 90, def: 50, phy: 70, gk: 40 }, skin: '#c68863', hair: '#1a1410', hairStyle: 2, height: 1 };

export class Freestyle {
  constructor(game, data, onExit, demo = false) {
    this.game = game; this.demo = demo; this.onExit = onExit;
    const scene = game.scene;
    const team = { idx: 0, side: 1, human: !demo, stats: {} };
    const kit = { shirt: '#111111', shirt2: '#ffffff', shorts: '#111111', socks: '#ffffff' };
    this.p = new Player(scene, team, data || load('legendLook', null) || DEMO_PLAYER, 'ALA', 4, kit);
    this.p.setPos(demo ? -6 : 0, demo ? 3 : 0, demo ? 0.4 : 0);
    this.ball = new Ball(scene);
    this.ball.reset(this.p.pos.x + 0.3, this.p.pos.z + 0.4);
    this.state = 'ground';
    this.combo = 0; this.score = 0; this.mult = 1; this.best = load('fsBest', 0);
    this.t = 0; this.camA = 0;
    this.foot = 'R';
    this.lastTouch = 0;
    this.autoT = 0.8;
    if (demo) {
      // pemain kedua sedang pemanasan di latar
      this.p2 = new Player(scene, team, { ...DEMO_PLAYER, skin: '#e0ac85', hair: '#4a3020', hairStyle: 0, num: 7 }, 'ALA', 2, { shirt: '#ffffff', shirt2: '#111', shorts: '#ffffff', socks: '#111' });
      this.p2.setPos(-2, -2, -1);
    }
    if (!demo) this.buildHud();
  }
  buildHud() {
    const el = document.createElement('div');
    el.className = 'fs-hud';
    el.innerHTML = `<div class="info">KOMBO <b class="cb">0</b> &nbsp; SKOR <b class="scv">0</b> &nbsp; <span class="muted">x<span class="ml">1</span> · Terbaik <span class="bs">${this.best}</span></span></div>
      <button class="btn sm exit">Keluar</button>
      <div class="meter"><div class="zf"></div><div class="zk"></div><div class="zh"></div><i></i></div>
      <div class="pop"></div>
      <div class="help">JUGGLE: tepuk saat bola di zona hijau (kaki) / biru (kepala) • TRIK + arah: ↑ kepala ↓ lutut ←→ around-the-world • TAHAN: stall</div>`;
    this.game.ui.appendChild(el);
    this.hud = el;
    el.querySelector('.exit').addEventListener('click', () => this.exit());
    this.game.controls.setLabels({ pass: 'JUGGLE', shoot: 'TRIK', sprint: 'TAHAN' });
  }
  popup(text, col = '#fff') {
    if (!this.hud) return;
    const p = this.hud.querySelector('.pop');
    p.textContent = text; p.style.color = col;
    p.classList.add('show');
    clearTimeout(this._pt); this._pt = setTimeout(() => p.classList.remove('show'), 650);
  }
  exit() { if (this.score > this.best) save('fsBest', this.score); this.onExit && this.onExit(); }
  footPos(side) {
    const p = this.p, fx = Math.sin(p.heading), fz = Math.cos(p.heading);
    const lx = Math.cos(p.heading), lz = -Math.sin(p.heading);
    const s = side === 'L' ? 1 : -1;
    return { x: p.pos.x + fx * 0.28 + lx * 0.1 * s, z: p.pos.z + fz * 0.28 + lz * 0.1 * s };
  }
  touch(kind, dir = 0) {
    const b = this.ball, p = this.p, y = b.pos.y;
    const desc = b.vel.y < 1.5;
    let ok = false, vy = 0, pts = 0, name = '', anim = 'juggle', perfect = false;
    if (this.state === 'ground') {
      if (kind === 'juggle' || kind === 'trick') {
        // flick-up dengan sol sepatu
        p.play('sole', { side: this.foot });
        setTimeout(() => {
          if (this.disposed) return;
          b.pos.set(this.footPos(this.foot).x, 0.15, this.footPos(this.foot).z);
          b.vel.set(0, 4.3, 0); this.state = 'air'; audio.kick(0.15);
        }, 140);
        return;
      }
    }
    if (this.state === 'stall') return;
    if (kind === 'juggle') {
      if (y > 1.4 && y < 2.05 && desc) { ok = true; anim = 'head'; vy = 3.4; pts = 25; name = 'Sundul'; perfect = y > 1.6 && y < 1.85; }
      else if (y > 0.12 && y < 0.95 && desc) { ok = true; anim = 'juggle'; vy = 4.0 + Math.random() * 0.3; pts = 10; perfect = y > 0.28 && y < 0.58; }
    } else if (kind === 'trick') {
      if (dir === 'up' && y > 0.12 && y < 0.95 && desc) { ok = true; vy = 6.6; pts = 20; name = 'Naik ke kepala'; }
      else if (dir === 'down' && y > 0.45 && y < 1.05 && desc) { ok = true; anim = 'knee'; vy = 3.7; pts = 20; name = 'Lutut'; perfect = y > 0.6 && y < 0.85; }
      else if ((dir === 'left' || dir === 'right' || dir === 'none') && y > 0.3 && y < 1.0 && desc) {
        ok = true; anim = 'atw'; vy = 5.4; pts = dir === 'none' ? 45 : 60; name = dir === 'none' ? 'Around The World' : (dir === 'left' ? 'ATW Kiri' : 'ATW Kanan');
        if (dir === 'left') this.foot = 'L'; if (dir === 'right') this.foot = 'R';
        perfect = y > 0.45 && y < 0.75;
      } else if (dir === 'up' && y > 1.4 && y < 2.05 && desc) { ok = true; anim = 'head'; vy = 4.2; pts = 35; name = 'Sundul Tinggi'; }
    }
    if (!ok) { this.popup('Meleset', '#f87171'); p.play('juggle', { side: this.foot, dur: 0.25 }); return; }
    // posisikan bola di titik sentuh supaya kontak terlihat nyata
    const fp = this.footPos(this.foot);
    if (anim !== 'head') { b.pos.x += (fp.x - b.pos.x) * 0.7; b.pos.z += (fp.z - b.pos.z) * 0.7; }
    p.play(anim, { side: this.foot, dur: anim === 'atw' ? 0.55 : anim === 'head' ? 0.35 : 0.3 });
    // arah bola mengikuti niat pemain (joystick), bukan kecepatan asisten -> tidak melantur
    const uv = this.userVel || { x: 0, z: 0 };
    b.vel.set(uv.x * 0.9 + (Math.random() - 0.5) * 0.2, vy, uv.z * 0.9 + (Math.random() - 0.5) * 0.2);
    if (anim === 'juggle') this.foot = this.foot === 'R' ? 'L' : 'R';
    this.combo++;
    if (perfect) { this.mult = Math.min(5, this.mult + 0.25); pts += 5; }
    this.score += Math.round(pts * this.mult);
    audio.kick(anim === 'head' ? 0.1 : 0.15);
    if (name || perfect) this.popup((name || '') + (perfect ? (name ? ' • ' : '') + 'SEMPURNA!' : ''), perfect ? '#4ade80' : '#fff');
    if (this.combo % 25 === 0) { this.popup(`${this.combo} KOMBO!`, '#facc15'); this.game.stadium.excite(0.6); }
  }
  update(dt) {
    dt = Math.min(dt, 1 / 20);
    this.t += dt;
    const p = this.p, b = this.ball, C = this.game.controls;
    // ---- input ----
    if (!this.demo) {
      const mv = C.move;
      let dir = 'none';
      if (mv.mag > 0.4) { if (Math.abs(mv.y) > Math.abs(mv.x)) dir = mv.y < 0 ? 'up' : 'down'; else dir = mv.x < 0 ? 'left' : 'right'; }
      if (C.btn.pass.pressed) this.touch('juggle');
      if (C.btn.shoot.pressed) this.touch('trick', dir);
      if (C.btn.sprint.pressed && this.state === 'air' && b.pos.y < 0.8 && b.pos.y > 0.15 && b.vel.y < 1) { this.state = 'stall'; this.popup('Stall'); }
      if (this.state === 'stall' && !C.btn.sprint.down) { this.state = 'air'; b.vel.set(0, 4.2, 0); p.action = null; audio.kick(0.1); }
      // jalan pelan dengan joystick saat bola di udara/di tanah
      if (mv.mag > 0.15) {
        const sp = this.state === 'ground' ? 2.2 : 1.1;
        p.moveDir(mv.x, mv.y, sp * mv.mag);
        this.userVel = { x: mv.x * sp, z: mv.y * sp };
      } else { p.stop(); this.userVel = null; }
      C.endFrame();
    } else {
      p.stop();
      // demo: tetap di sekitar titik awal
      const hx = -6 - p.pos.x, hz = 3 - p.pos.z;
      this.userVel = { x: hx * 0.4, z: hz * 0.4 };
      this.demoAI(dt);
    }
    // ---- asisten: pemain mendekati titik jatuh bola ----
    if (this.state === 'air') {
      const tLand = Math.max(0.05, (b.vel.y + Math.sqrt(Math.max(0, b.vel.y * b.vel.y + 2 * G * (b.pos.y - 0.45)))) / G);
      const lx = b.pos.x + b.vel.x * tLand, lz = b.pos.z + b.vel.z * tLand;
      const fp = this.footPos(this.foot);
      const dx = lx - fp.x, dz = lz - fp.z, d = Math.hypot(dx, dz);
      if (d > 0.05) { const sp = Math.min(3, d * 5); p.desired.x += (dx / d) * sp * 0.6; p.desired.z += (dz / d) * sp * 0.6; }
      p.faceTarget = null;
    }
    p.update(dt, b);
    if (this.p2) { this.p2.moveTo(-2 + Math.sin(this.t * 0.4) * 3, -2 + Math.cos(this.t * 0.3) * 2, 2.2); this.p2.update(dt, b); }
    // ---- bola ----
    if (this.state === 'stall') {
      const fp = this.footPos(this.foot);
      b.pos.set(fp.x, 0.42, fp.z); b.vel.set(0, 0, 0);
      if (!p.action || p.action.type !== 'stall') p.play('stall', { side: this.foot, dur: 99 });
      this.score += dt * 8 * this.mult;
      b.updateMesh(dt, true);
    } else if (this.state === 'ground') {
      const fp = this.footPos('R');
      b.pos.x += (fp.x + Math.sin(p.heading) * 0.15 - b.pos.x) * Math.min(1, dt * 8);
      b.pos.z += (fp.z + Math.cos(p.heading) * 0.15 - b.pos.z) * Math.min(1, dt * 8);
      b.pos.y = F.ballR; b.vel.set(0, 0, 0);
      b.updateMesh(dt, true);
    } else {
      b.vel.y -= G * dt;
      b.pos.addScaledVector(b.vel, dt);
      if (b.pos.y <= F.ballR) {
        b.pos.y = F.ballR;
        if (Math.abs(b.vel.y) > 1.5) { b.vel.y = -b.vel.y * 0.45; b.vel.x *= 0.7; b.vel.z *= 0.7; audio.kick(0.05); }
        else { b.vel.set(0, 0, 0); this.state = 'ground'; }
        if (this.combo > 0) {
          if (!this.demo) this.popup(`Jatuh! Kombo ${this.combo}`, '#f87171');
          if (this.score > this.best && !this.demo) { this.best = Math.round(this.score); save('fsBest', this.best); }
          this.combo = 0; this.mult = 1;
        }
      }
      b.updateMesh(dt, false);
    }
    // batas area
    if (Math.hypot(p.pos.x, p.pos.z) > 15) { p.pos.multiplyScalar(0.995); }
    // ---- kamera ----
    const cam = this.game.camera;
    if (this.demo) {
      // pemain tampil di sisi kanan layar (menu di kiri)
      this.camA += dt * 0.12;
      const a = Math.sin(this.camA) * 0.35;
      cam.position.set(p.pos.x - 1.6 + Math.sin(a) * 6, 1.55, p.pos.z + Math.cos(a) * 6);
      cam.lookAt(p.pos.x - 2.3, 1.05, p.pos.z);
    } else {
      this.camA += dt * 0.08;
      const r = 4.6;
      const tx = p.pos.x + Math.sin(this.camA * 0.5) * r, tz = p.pos.z + Math.cos(this.camA * 0.5) * r;
      cam.position.x += (tx - cam.position.x) * Math.min(1, dt * 2);
      cam.position.z += (tz - cam.position.z) * Math.min(1, dt * 2);
      cam.position.y += (1.9 - cam.position.y) * Math.min(1, dt * 2);
      cam.lookAt(p.pos.x, 0.95, p.pos.z);
    }
    if (Math.abs(cam.fov - 45) > 0.1) { cam.fov = 45; cam.updateProjectionMatrix(); }
    this.game.stadium.update(dt);
    // ---- HUD ----
    if (this.hud) {
      const q = (s) => this.hud.querySelector(s);
      q('.cb').textContent = this.combo; q('.scv').textContent = Math.round(this.score);
      q('.ml').textContent = this.mult.toFixed(2).replace(/\.?0+$/, '');
      const h = clamp(b.pos.y / 2.2, 0, 1);
      q('.meter i').style.bottom = (h * 100) + '%';
    }
  }
  demoAI(dt) {
    // otomatis juggling untuk latar menu
    const b = this.ball;
    this.autoT -= dt;
    if (this.state === 'ground' && this.autoT < 0) { this.touch('juggle'); this.autoT = 1.5; }
    if (this.state === 'air' && b.vel.y < 0) {
      if (b.pos.y < 0.5 && b.pos.y > 0.3) {
        const r = Math.random();
        if (this.combo % 9 === 5) this.touch('trick', 'none');
        else if (this.combo % 13 === 8) this.touch('trick', 'up');
        else if (this.combo % 7 === 3 && b.pos.y > 0.45) this.touch('trick', 'down');
        else this.touch('juggle');
        void r;
      } else if (b.pos.y > 1.6 && b.pos.y < 1.8) this.touch('juggle');
    }
    if (this.combo > 60) this.combo = 0;
  }
  dispose() {
    this.disposed = true;
    const s = this.game.scene;
    this.p.dispose(s); if (this.p2) this.p2.dispose(s);
    s.remove(this.ball.mesh); s.remove(this.ball.shadow);
    if (this.hud) this.hud.remove();
  }
}
