// Simpan/muat data ke localStorage (WebView Android mendukung DOM storage).
export function load(key, def) {
  try { const s = localStorage.getItem('fs26_' + key); return s ? JSON.parse(s) : def; } catch { return def; }
}
export function save(key, val) {
  try { localStorage.setItem('fs26_' + key, JSON.stringify(val)); } catch { /* penuh */ }
}
export function remove(key) { try { localStorage.removeItem('fs26_' + key); } catch { /* */ } }

export const DEFAULT_LAYOUT = {
  joy: { x: 0.13, y: 0.7, s: 1 },
  pass: { x: 0.77, y: 0.8, s: 1 },
  shoot: { x: 0.91, y: 0.66, s: 1.1 },
  sprint: { x: 0.9, y: 0.38, s: 0.9 },
};

const DEFAULTS = {
  quality: 'auto', // auto | 0 | 1 | 2
  volume: 0.8,
  camera: 'broadcast', // broadcast | dekat
  difficulty: 1, // 0 Pemula, 1 Profesional, 2 Legenda
  halfMinutes: 3,
  radar: true,
  layout: DEFAULT_LAYOUT,
  fps: 60,
};

export const settings = Object.assign({}, DEFAULTS, load('settings', {}));
settings.layout = Object.assign({}, DEFAULT_LAYOUT, settings.layout || {});
export function saveSettings() { save('settings', settings); }
