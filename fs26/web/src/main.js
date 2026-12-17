import * as THREE from 'three';
import { Stadium, setupLights } from './world/stadium.js';
import { Controls } from './core/controls.js';
import { audio } from './core/audio.js';
import { settings, saveSettings } from './core/storage.js';
import { Match } from './game/match.js';
import { Freestyle } from './game/freestyle.js';
import { showHome, showPause, showResult } from './ui/menus.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('gl');
    this.ui = document.getElementById('ui');
    this.quality = this.detectQuality();
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.quality >= 2, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#cfe3f5');
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.3, 400);
    this.camera.position.set(0, 12, 22);
    setupLights(this.scene);
    this.stadium = new Stadium(this.scene, this.quality);
    this.controls = new Controls(this.ui);
    this.controls.show(false);
    this.renderScale = 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.fpsAvg = 60; this.fpsT = 0;
    this.match = null; this.fs = null;
    this.showcase = new Freestyle(this, null, null, true);
    this.last = performance.now(); this.dtS = 1 / 60;
    document.addEventListener('pointerdown', () => audio.init(), { once: false, passive: true });
    window.fs26Back = () => this.onBack();
    window.__fs26 = this;
    requestAnimationFrame((t) => this.loop(t));
    showHome(this);
    setTimeout(() => document.getElementById('boot').classList.add('hide'), 300);
  }
  detectQuality() {
    if (settings.quality !== 'auto') return +settings.quality;
    const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
    const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    if (mobile && (mem <= 3 || cores <= 4)) return 0;
    if (mobile) return 1;
    return 2;
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const targetH = [460, 640, 900][this.quality] * this.renderScale;
    const pr = Math.min(window.devicePixelRatio || 1, Math.max(0.6, targetH / Math.max(1, Math.min(w, h))));
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.controls && this.controls.applyLayout();
  }
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    let raw = (now - this.last) / 1000;
    this.last = now;
    if (raw > 0.25 || raw <= 0) raw = this.dtS;
    // frame pacing: dt dihaluskan supaya gerakan tidak tersendat walau jarak antar-frame
    // di HP tidak rata (jitter vsync/GC). Dibatasi 1/20 dtk agar tidak "loncat".
    this.dtS += (Math.min(raw, 0.05) - this.dtS) * 0.2;
    const dt = this.dtS;
    if (this.match) this.match.update(dt);
    else if (this.fs) this.fs.update(dt);
    else if (this.showcase) this.showcase.update(dt);
    this.renderer.render(this.scene, this.camera);
    // resolusi dinamis: jaga tetap lancar di HP spek rendah
    this.fpsAvg += (1 / Math.max(raw, 0.001) - this.fpsAvg) * 0.05;
    this.fpsT += dt;
    if (this.fpsT > 3) {
      this.fpsT = 0;
      if (this.fpsAvg < 38 && this.renderScale > 0.62) { this.renderScale -= 0.12; this.resize(); }
      else if (this.fpsAvg > 57 && this.renderScale < 1) { this.renderScale = Math.min(1, this.renderScale + 0.06); this.resize(); }
    }
  }
  // ---------- pertandingan ----------
  startMatch(cfg, onEnd) {
    this.stopShowcase();
    if (this.fs) { this.fs.dispose(); this.fs = null; }
    this.ui.querySelectorAll('.screen').forEach((e) => e.remove());
    this.controls.show(cfg.human >= 0);
    this.controls.setLabels({ pass: 'OPER', shoot: 'TEMBAK', sprint: 'LARI' });
    const m = new Match(this, Object.assign({}, cfg, {
      onEnd: (res) => {
        setTimeout(() => {
          if (m.hud) m.hud.el.style.display = 'none';
          this.controls.show(false);
          showResult(this, m, res, () => { this.endMatch(); onEnd && onEnd(res); });
        }, 600);
      },
    }));
    this.match = m;
  }
  endMatch() {
    if (this.match) { this.match.dispose(); this.match = null; }
    this.controls.show(false);
    this.startShowcase();
  }
  pauseMatch() {
    if (!this.match || this.match.ended) return;
    this.match.paused = true;
    this.controls.show(false);
    showPause(this, () => { this.match.paused = false; this.controls.show(this.match.humanTeam !== null); }, () => { this.endMatch(); this.quitToHome(); });
  }
  quitToHome() { showHome(this); }
  // ---------- freestyle ----------
  startFreestyle(onExit) {
    this.stopShowcase();
    this.ui.querySelectorAll('.screen').forEach((e) => e.remove());
    this.controls.show(true);
    this.fs = new Freestyle(this, null, () => { this.fs.dispose(); this.fs = null; this.controls.show(false); this.startShowcase(); onExit ? onExit() : showHome(this); });
  }
  stopShowcase() { if (this.showcase) { this.showcase.dispose(); this.showcase = null; } }
  startShowcase() { if (!this.showcase) this.showcase = new Freestyle(this, null, null, true); }
  setQuality(q) {
    settings.quality = q; saveSettings();
    location.reload();
  }
  onBack() {
    if (this.match && !this.match.ended) { if (this.match.paused) return 'ok'; this.pauseMatch(); return 'ok'; }
    if (this.fs) { this.fs.exit(); return 'ok'; }
    if (this.backHandler) { this.backHandler(); return 'ok'; }
    return 'exit';
  }
}

new Game();
