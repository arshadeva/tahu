// Efek suara sintetis (WebAudio), tanpa file audio
let ctx = null, master = null, siren = null;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
  } catch { ctx = null; }
}
function tone(freq, dur, type = 'square', vol = 0.3, slide = 0, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
export function sound(k) {
  switch (k) {
    case 'key': tone(1200 + Math.random() * 400, 0.03, 'square', 0.08); break;
    case 'tick': tone(900, 0.02, 'square', 0.04); break;
    case 'ok': tone(880, 0.07, 'square', 0.15); tone(1320, 0.09, 'square', 0.15, 0, 0.07); break;
    case 'err': tone(180, 0.2, 'sawtooth', 0.2); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.15, 'square', 0.18, 0, i * 0.1)); break;
    case 'cash': tone(1568, 0.08, 'triangle', 0.25); tone(2093, 0.2, 'triangle', 0.25, 0, 0.08); break;
    case 'alarm': for (let i = 0; i < 4; i++) tone(700, 0.18, 'sawtooth', 0.2, 300, i * 0.22); break;
    case 'door': tone(300, 0.12, 'triangle', 0.2, -100); break;
    case 'busted': [400, 300, 200].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.25, 0, i * 0.25)); break;
    case 'engine': tone(90, 0.3, 'sawtooth', 0.12, 40); break;
  }
}
export function setSiren(on, intensity = 1) {
  if (!ctx) return;
  if (on && !siren) {
    const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 750; lfo.frequency.value = 1.6; lg.gain.value = 220;
    lfo.connect(lg); lg.connect(o.frequency); g.gain.value = 0; o.connect(g); g.connect(master);
    o.start(); lfo.start(); siren = { o, lfo, g };
  }
  if (siren) siren.g.gain.setTargetAtTime(on ? 0.05 * intensity : 0, ctx.currentTime, 0.2);
}
