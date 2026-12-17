// Kontrol layar sentuh: 1 joystick + 3 tombol hitam-putih.
// Posisi & ukuran semuanya bisa diatur sendiri (mode edit), disimpan di pengaturan.
import { settings, saveSettings, DEFAULT_LAYOUT } from './storage.js';

const BTN_BASE = 84, JOY_BASE = 150;

class Btn {
  constructor() { this.down = false; this.pressed = false; this.released = false; this.downAt = 0; this.heldFor = 0; this.tapped = false; }
}

export class Controls {
  constructor(parent) {
    this.root = document.createElement('div');
    this.root.className = 'controls';
    parent.appendChild(this.root);
    this.joy = { x: 0, y: 0, mag: 0, active: false };
    this.btn = { pass: new Btn(), shoot: new Btn(), sprint: new Btn() };
    this.keys = new Set();
    this.editing = false;
    this.selected = null;
    this.els = {};
    this.build();
    this.applyLayout();
    window.addEventListener('resize', () => this.applyLayout());
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
  }
  build() {
    const joy = document.createElement('div'); joy.className = 'ctl joy';
    joy.innerHTML = '<div class="joy-ring"></div><div class="joy-knob"></div>';
    this.root.appendChild(joy); this.els.joy = joy;
    this.knob = joy.querySelector('.joy-knob');
    for (const k of ['pass', 'shoot', 'sprint']) {
      const b = document.createElement('div'); b.className = 'ctl btn btn-' + k;
      b.innerHTML = '<span></span>';
      this.root.appendChild(b); this.els[k] = b;
    }
    this.setLabels({ pass: 'OPER', shoot: 'TEMBAK', sprint: 'LARI' });
    // Joystick
    let jid = null, cx = 0, cy = 0, rad = 1;
    const jmove = (e) => {
      const dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      const m = Math.min(1, d / rad);
      const nx = d > 0 ? dx / d : 0, ny = d > 0 ? dy / d : 0;
      this.joy.x = nx * m; this.joy.y = ny * m; this.joy.mag = m < 0.12 ? 0 : m;
      this.knob.style.transform = `translate(${nx * m * rad}px, ${ny * m * rad}px)`;
    };
    joy.addEventListener('pointerdown', (e) => {
      if (this.editing) return this.startDrag(e, 'joy');
      e.preventDefault();
      jid = e.pointerId; joy.setPointerCapture(jid);
      const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; rad = r.width * 0.36;
      this.joy.active = true; jmove(e);
    });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === jid && !this.editing) jmove(e); });
    const jup = (e) => {
      if (e.pointerId !== jid) return;
      jid = null; this.joy.active = false; this.joy.x = this.joy.y = this.joy.mag = 0;
      this.knob.style.transform = 'translate(0px,0px)';
    };
    joy.addEventListener('pointerup', jup); joy.addEventListener('pointercancel', jup);
    // Tombol
    for (const k of ['pass', 'shoot', 'sprint']) {
      const el = this.els[k], b = this.btn[k];
      let pid = null;
      el.addEventListener('pointerdown', (e) => {
        if (this.editing) return this.startDrag(e, k);
        e.preventDefault(); pid = e.pointerId; el.setPointerCapture(pid);
        this.press(k, true);
      });
      const up = (e) => { if (e.pointerId !== pid) return; pid = null; this.press(k, false); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  press(k, down) {
    const b = this.btn[k];
    if (down && !b.down) { b.down = true; b.pressed = true; b.downAt = performance.now(); this.els[k].classList.add('on'); }
    else if (!down && b.down) {
      b.down = false; b.released = true; b.heldFor = (performance.now() - b.downAt) / 1000;
      b.tapped = b.heldFor < 0.22;
      this.els[k].classList.remove('on');
    }
  }
  held(k) { const b = this.btn[k]; return b.down ? (performance.now() - b.downAt) / 1000 : 0; }
  onKey(e, down) {
    const k = e.key.toLowerCase();
    const map = { j: 'pass', k: 'shoot', l: 'sprint', shift: 'sprint', ' ': 'shoot', z: 'pass', x: 'shoot', c: 'sprint' };
    if (map[k]) { if (!e.repeat) this.press(map[k], down); e.preventDefault?.(); return; }
    if (down) this.keys.add(k); else this.keys.delete(k);
  }
  /** Vektor gerak (x: kanan, y: bawah layar) */
  get move() {
    let x = this.joy.x, y = this.joy.y, m = this.joy.mag;
    const K = this.keys;
    const kx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
    const ky = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0);
    if (kx || ky) { const d = Math.hypot(kx, ky); x = kx / d; y = ky / d; m = 1; }
    if (m === 0) return { x: 0, y: 0, mag: 0 };
    return { x, y, mag: m };
  }
  endFrame() {
    for (const k in this.btn) { const b = this.btn[k]; b.pressed = false; b.released = false; b.tapped = false; }
  }
  clear() {
    for (const k in this.btn) { const b = this.btn[k]; b.down = false; b.pressed = b.released = b.tapped = false; this.els[k].classList.remove('on'); }
    this.joy.x = this.joy.y = this.joy.mag = 0; this.joy.active = false; this.knob.style.transform = '';
  }
  setLabels(l) {
    for (const k in l) if (this.els[k]) {
      const sp = this.els[k].querySelector('span');
      if (sp.textContent !== l[k]) sp.textContent = l[k];
    }
  }
  show(v) { this.root.style.display = v ? '' : 'none'; if (!v) this.clear(); }
  applyLayout() {
    const L = settings.layout, W = window.innerWidth, H = window.innerHeight;
    const sc = Math.min(W, H) / 400; // skala relatif layar
    for (const k of ['joy', 'pass', 'shoot', 'sprint']) {
      const c = L[k] || DEFAULT_LAYOUT[k];
      const size = (k === 'joy' ? JOY_BASE : BTN_BASE) * c.s * Math.max(0.75, Math.min(1.4, sc));
      const el = this.els[k];
      el.style.width = el.style.height = size + 'px';
      el.style.left = (c.x * W - size / 2) + 'px';
      el.style.top = (c.y * H - size / 2) + 'px';
      el.style.fontSize = Math.round(size * (k === 'joy' ? 0.1 : 0.145)) + 'px';
    }
  }
  // ---- Mode edit posisi & ukuran ----
  setEditing(on, onSelect) {
    this.editing = on;
    this.onSelect = onSelect;
    this.root.classList.toggle('editing', on);
    this.clear();
    if (!on) { this.select(null); saveSettings(); }
  }
  select(k) {
    this.selected = k;
    for (const n in this.els) this.els[n].classList.toggle('sel', n === k);
    this.onSelect && this.onSelect(k);
  }
  startDrag(e, k) {
    e.preventDefault();
    this.select(k);
    const el = this.els[k];
    el.setPointerCapture(e.pointerId);
    const W = window.innerWidth, H = window.innerHeight;
    const c = settings.layout[k];
    const ox = e.clientX - c.x * W, oy = e.clientY - c.y * H;
    const mv = (ev) => {
      c.x = Math.max(0.04, Math.min(0.96, (ev.clientX - ox) / W));
      c.y = Math.max(0.08, Math.min(0.95, (ev.clientY - oy) / H));
      this.applyLayout();
    };
    const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); saveSettings(); };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  setSize(k, s) { settings.layout[k].s = s; this.applyLayout(); saveSettings(); }
  resetLayout() { settings.layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT)); this.applyLayout(); saveSettings(); }
}
