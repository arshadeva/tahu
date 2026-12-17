// Suara disintesis lewat WebAudio (tanpa file audio -> APK kecil).
import { settings } from './storage.js';

class Audio {
  constructor() { this.ctx = null; this.crowdGain = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = settings.volume; this.master.connect(this.ctx.destination);
      // buffer noise
      const len = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      let b = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5 + w * 0.15; }
    } catch { this.ctx = null; }
  }
  setVolume(v) { if (this.master) this.master.gain.value = v; }
  now() { return this.ctx.currentTime; }
  kick(power = 0.5) {
    if (!this.ctx) return;
    const t = this.now(), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(140 + power * 60, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.5 + power * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.16);
    this.noiseBurst(0.04, 2500, 0.25 + power * 0.3);
  }
  noiseBurst(dur, freq, vol, q = 1) {
    if (!this.ctx) return;
    const t = this.now(), s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  post() {
    if (!this.ctx) return;
    const t = this.now();
    for (const fr of [620, 1240, 1870]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.value = fr; g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.62);
    }
  }
  net() { this.noiseBurst(0.25, 900, 0.35, 0.6); }
  whistle(n = 1, long = false) {
    if (!this.ctx) return;
    let t = this.now();
    for (let i = 0; i < n; i++) {
      const dur = long && i === n - 1 ? 0.9 : 0.28;
      const o = this.ctx.createOscillator(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = 2900; lfo.frequency.value = 38; lg.gain.value = 140;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.02); g.gain.setValueAtTime(0.16, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g).connect(this.master); o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
      t += dur + 0.12;
    }
  }
  crowdStart() {
    if (!this.ctx || this.crowdSrc) return;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.5;
    g.gain.value = 0.06;
    s.connect(f).connect(g).connect(this.master); s.start();
    this.crowdSrc = s; this.crowdGain = g; this.crowdFilter = f;
  }
  crowdStop() { if (this.crowdSrc) { try { this.crowdSrc.stop(); } catch { /* */ } this.crowdSrc = null; } }
  crowdLevel(v) {
    if (!this.crowdGain) return;
    const t = this.now();
    this.crowdGain.gain.setTargetAtTime(0.05 + v * 0.35, t, 0.4);
    this.crowdFilter.frequency.setTargetAtTime(600 + v * 700, t, 0.4);
  }
  cheer() { this.crowdLevel(1); setTimeout(() => this.crowdLevel(0.15), 3500); }
  ui() {
    if (!this.ctx) return;
    const t = this.now(), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(1320, t + 0.06);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.11);
  }
}
export const audio = new Audio();
