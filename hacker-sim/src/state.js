// Status pemain + simpan/muat (localStorage)
const KEY = 'neobatavia_save_v1';

export const HOODIES = [0x1b1f2a, 0x7a1020, 0x1d4d8f, 0x1f6b3a, 0x5b2a86, 0xd08a12, 0xdddddd];

export function newState(alias = 'Ghost', hoodie = HOODIES[0]) {
  return {
    alias,
    hoodie,
    money: 2000000,
    karma: 0, // -100 (black) .. +100 (white)
    rep: { white: 0, black: 0 },
    heat: 0, // 0..5 bintang
    day: 1,
    time: 19 * 60, // menit dalam sehari
    inventory: [], // data curian {name, value, from}
    up: { cpu: 1, vpn: 0, tools: 1, laptop: false },
    stats: { white: 0, black: 0, betray: 0, busted: 0, earned: 0, cars: 0, returned: 0 },
    market: 1,
    news: ['Selamat datang di Neo Batavia. Kota 24 jam yang tak pernah offline.'],
    jobs: null,
    jobDay: 0,
    tutorial: 0,
    pos: null,
  };
}

export let S = newState();
export function setState(s) { S = s; }

export function hasSave() {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}
export function save(playerPos) {
  try {
    if (playerPos) S.pos = [playerPos.x, playerPos.z];
    localStorage.setItem(KEY, JSON.stringify(S));
    return true;
  } catch { return false; }
}
export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    const base = newState();
    S = Object.assign(base, d, { up: Object.assign(base.up, d.up), rep: Object.assign(base.rep, d.rep), stats: Object.assign(base.stats, d.stats) });
    return true;
  } catch { return false; }
}

export function rp(n) {
  const neg = n < 0; n = Math.abs(Math.round(n));
  return (neg ? '-' : '') + 'Rp ' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
export function rpShort(n) {
  if (n >= 1e9) return 'Rp ' + (n / 1e9).toFixed(1).replace('.', ',') + ' M';
  if (n >= 1e6) return 'Rp ' + (n / 1e6).toFixed(1).replace('.', ',') + ' jt';
  if (n >= 1e3) return 'Rp ' + Math.round(n / 1e3) + ' rb';
  return 'Rp ' + n;
}
export function title() {
  const k = S.karma;
  if (k <= -60) return 'Raja Dark Web';
  if (k <= -20) return 'Black Hat';
  if (k < 20) return 'Grey Hat';
  if (k < 60) return 'White Hat';
  return 'Pahlawan Siber';
}
export function addKarma(d) { S.karma = Math.max(-100, Math.min(100, S.karma + d)); }
export function addNews(t) { S.news.unshift(t); if (S.news.length > 8) S.news.length = 8; }
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
