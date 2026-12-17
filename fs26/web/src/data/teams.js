// Data tim (negara + klub fiktif) dan generator pemain (nama fiktif).
import { SKIN_TONES, HAIR_COLORS } from '../world/humanoid.js';

export function rng(seed) {
  let s = typeof seed === 'string' ? [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) : seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const NAMES = {
  id: { f: ['Andi', 'Rizky', 'Bayu', 'Dimas', 'Fajar', 'Galih', 'Hendra', 'Ilham', 'Joko', 'Krisna', 'Rafi', 'Arif', 'Bagas', 'Yoga', 'Teguh', 'Wahyu', 'Rendy', 'Agung', 'Eko', 'Fikri'], l: ['Saputra', 'Pratama', 'Wijaya', 'Kusuma', 'Santoso', 'Nugroho', 'Hidayat', 'Siregar', 'Lubis', 'Simanjuntak', 'Setiawan', 'Gunawan', 'Ramadhan', 'Firmansyah', 'Hakim', 'Purnomo', 'Tanjung', 'Manurung', 'Rahman', 'Utomo'] },
  br: { f: ['Thiago', 'Lucas', 'Rafael', 'Bruno', 'Diego', 'Felipe', 'Gabriel', 'Mateus', 'Caio', 'Leandro', 'Vinicius', 'Rodrigo'], l: ['Silva', 'Souza', 'Costa', 'Pereira', 'Almeida', 'Ribeiro', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Barros', 'Teixeira'] },
  es: { f: ['Sergio', 'Pablo', 'Adrián', 'Javier', 'Raúl', 'Iván', 'Álvaro', 'Hugo', 'Mario', 'Rubén', 'Nicolás', 'Tomás'], l: ['García', 'López', 'Martín', 'Sánchez', 'Romero', 'Navarro', 'Torres', 'Domínguez', 'Gil', 'Ortega', 'Castro', 'Medina'] },
  pt: { f: ['João', 'Tiago', 'Rui', 'André', 'Nuno', 'Pedro', 'Miguel', 'Diogo', 'Bruno', 'Hugo'], l: ['Ferreira', 'Santos', 'Oliveira', 'Pinto', 'Lopes', 'Fonseca', 'Cardoso', 'Moreira', 'Neves', 'Tavares'] },
  it: { f: ['Marco', 'Luca', 'Andrea', 'Matteo', 'Davide', 'Simone', 'Fabio', 'Stefano'], l: ['Rossi', 'Bianchi', 'Ferrari', 'Romano', 'Gallo', 'Conti', 'Marino', 'Greco'] },
  ir: { f: ['Ali', 'Reza', 'Hossein', 'Mehdi', 'Amir', 'Saeed', 'Hamid', 'Farhad'], l: ['Ahmadi', 'Karimi', 'Rahimi', 'Hosseini', 'Moradi', 'Jafari', 'Sadeghi', 'Rostami'] },
  jp: { f: ['Haruto', 'Ren', 'Sota', 'Yuto', 'Kaito', 'Riku', 'Daiki', 'Shota'], l: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Nakamura', 'Kobayashi'] },
  th: { f: ['Somchai', 'Anan', 'Kittisak', 'Nattapong', 'Wichai', 'Prasert', 'Chaiya', 'Sakda'], l: ['Srisuk', 'Wongsa', 'Chaiyo', 'Thongdee', 'Boonmee', 'Kaewkla', 'Saetang', 'Panya'] },
  vn: { f: ['Minh', 'Tuan', 'Hung', 'Duc', 'Khanh', 'Long', 'Nam', 'Quang'], l: ['Nguyen', 'Tran', 'Le', 'Pham', 'Hoang', 'Vu', 'Dang', 'Bui'] },
  my: { f: ['Hafiz', 'Amirul', 'Syafiq', 'Faiz', 'Azri', 'Iqbal', 'Haziq', 'Zul'], l: ['Ismail', 'Rahim', 'Hassan', 'Yusof', 'Aziz', 'Osman', 'Hamzah', 'Salleh'] },
  ar: { f: ['Matías', 'Facundo', 'Lautaro', 'Gonzalo', 'Franco', 'Santiago', 'Nahuel', 'Emiliano'], l: ['Fernández', 'González', 'Rodríguez', 'Pérez', 'Gómez', 'Díaz', 'Acosta', 'Benítez'] },
  ru: { f: ['Ivan', 'Dmitri', 'Sergei', 'Artem', 'Nikita', 'Pavel', 'Oleg', 'Maxim'], l: ['Ivanov', 'Petrov', 'Smirnov', 'Kuznetsov', 'Popov', 'Volkov', 'Sokolov', 'Lebedev'] },
  ma: { f: ['Youssef', 'Hamza', 'Anas', 'Soufiane', 'Bilal', 'Mehdi', 'Ilyas', 'Ayoub'], l: ['El Idrissi', 'Bennani', 'Amrani', 'Alaoui', 'Tazi', 'Berrada', 'Chraibi', 'Ouali'] },
  fr: { f: ['Lucas', 'Hugo', 'Théo', 'Nathan', 'Maxime', 'Julien', 'Antoine', 'Kylian'], l: ['Martin', 'Bernard', 'Dubois', 'Moreau', 'Laurent', 'Simon', 'Michel', 'Lefebvre'] },
  en: { f: ['James', 'Oliver', 'Jack', 'Harry', 'Ryan', 'Liam', 'Noah', 'Ethan', 'Mason', 'Kyle'], l: ['Smith', 'Jones', 'Taylor', 'Brown', 'Walker', 'Wright', 'Hughes', 'Clarke', 'Hall', 'Young'] },
  ar2: { f: ['Omar', 'Khalid', 'Faisal', 'Ahmed', 'Nasser', 'Salem', 'Fahad', 'Majed'], l: ['Al-Harbi', 'Al-Otaibi', 'Al-Qahtani', 'Al-Shammari', 'Al-Dosari', 'Al-Mutairi', 'Al-Enezi', 'Al-Ghamdi'] },
  ua: { f: ['Andriy', 'Oleksandr', 'Bohdan', 'Taras', 'Yurii', 'Mykola', 'Denys', 'Vitaliy'], l: ['Shevchenko', 'Bondarenko', 'Kovalenko', 'Tkachenko', 'Kravchenko', 'Melnyk', 'Boyko', 'Lysenko'] },
  kz: { f: ['Nursultan', 'Arman', 'Daniyar', 'Yerlan', 'Askar', 'Timur', 'Bauyrzhan', 'Aidos'], l: ['Akhmetov', 'Nurlanov', 'Seitkali', 'Zhaksybekov', 'Omarov', 'Beisenov', 'Tulegenov', 'Karimov'] },
};

// [id, nama, kode, kaos, kaos2, celana, kaos kaki, rating, nama-gaya, kulit(0-5)]
export const NATIONS = [
  ['bra', 'Brasil', 'BRA', '#f7d417', '#1f9e47', '#1d3fa0', '#ffffff', 90, 'br', [1, 2, 3, 4]],
  ['esp', 'Spanyol', 'ESP', '#c8102e', '#c8102e', '#11214b', '#11214b', 88, 'es', [0, 1]],
  ['por', 'Portugal', 'POR', '#9e1b32', '#0b6b3a', '#0b6b3a', '#9e1b32', 87, 'pt', [0, 1, 2]],
  ['arg', 'Argentina', 'ARG', '#75aadb', '#ffffff', '#111111', '#111111', 86, 'ar', [0, 1]],
  ['irn', 'Iran', 'IRN', '#ffffff', '#ffffff', '#ffffff', '#ffffff', 84, 'ir', [1, 2]],
  ['rus', 'Rusia', 'RUS', '#ffffff', '#ffffff', '#1c3f94', '#d52b1e', 83, 'ru', [0]],
  ['kaz', 'Kazakhstan', 'KAZ', '#00afca', '#fec50c', '#00afca', '#00afca', 81, 'kz', [1, 2]],
  ['ita', 'Italia', 'ITA', '#1f4ea8', '#1f4ea8', '#ffffff', '#1f4ea8', 81, 'it', [0, 1]],
  ['jpn', 'Jepang', 'JPN', '#13246b', '#13246b', '#ffffff', '#13246b', 80, 'jp', [0, 1]],
  ['mar', 'Maroko', 'MAR', '#c1272d', '#006233', '#006233', '#c1272d', 80, 'ma', [2, 3]],
  ['ukr', 'Ukraina', 'UKR', '#ffd500', '#005bbb', '#005bbb', '#ffd500', 79, 'ua', [0]],
  ['fra', 'Prancis', 'FRA', '#1c2a5c', '#1c2a5c', '#ffffff', '#e1000f', 78, 'fr', [0, 2, 4]],
  ['tha', 'Thailand', 'THA', '#1f3c9e', '#1f3c9e', '#1f3c9e', '#1f3c9e', 77, 'th', [1, 2]],
  ['idn', 'Indonesia', 'IDN', '#d0021b', '#d0021b', '#ffffff', '#d0021b', 76, 'id', [1, 2, 3]],
  ['vie', 'Vietnam', 'VIE', '#da251d', '#ffdd00', '#da251d', '#da251d', 74, 'vn', [1, 2]],
  ['par', 'Paraguay', 'PAR', '#d52b1e', '#ffffff', '#0038a8', '#0038a8', 76, 'es', [1, 2]],
  ['col', 'Kolombia', 'COL', '#fcd116', '#fcd116', '#003893', '#ce1126', 75, 'es', [1, 2, 3]],
  ['egy', 'Mesir', 'EGY', '#c8102e', '#c8102e', '#ffffff', '#111111', 73, 'ar2', [2, 3]],
  ['uzb', 'Uzbekistan', 'UZB', '#ffffff', '#1eb53a', '#0099b5', '#ffffff', 74, 'kz', [1, 2]],
  ['kuw', 'Kuwait', 'KUW', '#007a3d', '#007a3d', '#ffffff', '#007a3d', 70, 'ar2', [2, 3]],
  ['ksa', 'Arab Saudi', 'KSA', '#006c35', '#006c35', '#ffffff', '#006c35', 71, 'ar2', [2, 3]],
  ['mas', 'Malaysia', 'MAS', '#f5d400', '#010066', '#010066', '#f5d400', 70, 'my', [1, 2, 3]],
  ['aus', 'Australia', 'AUS', '#fdb913', '#00843d', '#00843d', '#fdb913', 69, 'en', [0, 1]],
  ['usa', 'Amerika Serikat', 'USA', '#ffffff', '#b22234', '#3c3b6e', '#ffffff', 68, 'en', [0, 2, 4]],
  ['ned', 'Belanda', 'NED', '#ff6c00', '#ff6c00', '#ffffff', '#ff6c00', 75, 'en', [0, 1, 4]],
  ['cro', 'Kroasia', 'CRO', '#ffffff', '#d6001c', '#1c3f94', '#1c3f94', 77, 'ru', [0]],
  ['srb', 'Serbia', 'SRB', '#c6363c', '#c6363c', '#0c4076', '#ffffff', 76, 'ru', [0]],
  ['cze', 'Ceko', 'CZE', '#d7141a', '#d7141a', '#ffffff', '#11457e', 75, 'ru', [0]],
  ['ven', 'Venezuela', 'VEN', '#7a1e2c', '#7a1e2c', '#ffffff', '#7a1e2c', 72, 'es', [1, 2, 3]],
  ['afg', 'Afganistan', 'AFG', '#d32011', '#007a36', '#111111', '#d32011', 72, 'ir', [1, 2]],
  ['pan', 'Panama', 'PAN', '#da121a', '#ffffff', '#072357', '#da121a', 68, 'es', [2, 3, 4]],
  ['kgz', 'Kirgistan', 'KGZ', '#e8112d', '#ffef00', '#e8112d', '#e8112d', 69, 'kz', [1, 2]],
];

// Klub fiktif Liga Futsal Nusantara
export const CLUBS = [
  ['lan', 'Lantamal XI', 'LAN', '#0b2e7a', '#f2c200', '#ffffff', '#0b2e7a', 78],
  ['nus', 'Nusa Raya FC', 'NUS', '#111111', '#e5e5e5', '#111111', '#111111', 80],
  ['gar', 'Garuda Muda', 'GAR', '#c81d25', '#c81d25', '#ffffff', '#c81d25', 77],
  ['sam', 'Samudra Biru', 'SAM', '#1b8fd1', '#ffffff', '#1b8fd1', '#ffffff', 75],
  ['ela', 'Elang Perkasa', 'ELA', '#ffffff', '#6b2d8f', '#6b2d8f', '#ffffff', 74],
  ['bar', 'Bara Merah', 'BAR', '#e04f1a', '#111111', '#111111', '#e04f1a', 73],
  ['kil', 'Kilat Utara', 'KIL', '#f2d22e', '#111111', '#111111', '#f2d22e', 72],
  ['raj', 'Rajawali Timur', 'RAJ', '#0f7a3c', '#ffffff', '#ffffff', '#0f7a3c', 71],
  ['bad', 'Badai Selatan', 'BAD', '#4b4f9e', '#9ecbff', '#4b4f9e', '#4b4f9e', 70],
  ['ban', 'Banteng Jaya', 'BAN', '#8b0000', '#f2c200', '#8b0000', '#f2c200', 69],
  ['mut', 'Mutiara Laut', 'MUT', '#14b8a6', '#ffffff', '#ffffff', '#14b8a6', 67],
  ['cak', 'Cakra Buana', 'CAK', '#ff8c00', '#1f2a44', '#1f2a44', '#ff8c00', 66],
];
// Klub divisi 2 (Master League mulai dari sini)
export const CLUBS_D2 = [
  ['pel', 'Pelita Kota', 'PEL', '#5d3fd3', '#ffffff', '#ffffff', '#5d3fd3', 62],
  ['tun', 'Tunas Bangsa', 'TUN', '#2e8b57', '#ffd700', '#2e8b57', '#2e8b57', 61],
  ['sin', 'Sinar Fajar', 'SIN', '#ffb703', '#023047', '#023047', '#ffb703', 60],
  ['kar', 'Karang Hitam', 'KAR', '#222222', '#c0c0c0', '#c0c0c0', '#222222', 59],
  ['ang', 'Angin Barat', 'ANG', '#a8dadc', '#1d3557', '#1d3557', '#a8dadc', 58],
  ['sur', 'Surya Muda', 'SUR', '#ff5d8f', '#ffffff', '#ffffff', '#ff5d8f', 57],
  ['bum', 'Bumi Persada', 'BUM', '#8d6e63', '#ffffff', '#5d4037', '#8d6e63', 56],
];

export const POSITIONS = ['GK', 'FIXO', 'ALA', 'ALA', 'PIVO'];

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function makePlayer(r, style, pos, base, num, skins) {
  const pool = NAMES[style] || NAMES.en;
  const name = pool.f[(r() * pool.f.length) | 0] + ' ' + pool.l[(r() * pool.l.length) | 0];
  const ovr = clamp(Math.round(base + (r() - 0.5) * 10), 40, 96);
  const v = () => (r() - 0.5) * 14;
  const st = { pac: ovr + v(), sho: ovr + v(), pas: ovr + v(), dri: ovr + v(), def: ovr + v(), phy: ovr + v(), gk: 35 + r() * 15 };
  if (pos === 'GK') { st.gk = ovr + 3; st.sho -= 25; st.dri -= 18; st.pac -= 10; }
  if (pos === 'FIXO') { st.def += 8; st.sho -= 4; }
  if (pos === 'PIVO') { st.sho += 7; st.phy += 4; st.def -= 8; }
  if (pos === 'ALA') { st.pac += 5; st.dri += 5; st.def -= 3; }
  for (const k in st) st[k] = clamp(Math.round(st[k]), 25, 99);
  const sk = skins ? skins[(r() * skins.length) | 0] : (r() * 6) | 0;
  return {
    id: 'p' + Math.floor(r() * 1e9).toString(36),
    name, pos, num, ovr, st,
    age: 18 + ((r() * 16) | 0),
    skin: SKIN_TONES[sk], hair: HAIR_COLORS[(r() * HAIR_COLORS.length) | 0], hairStyle: (r() * 4) | 0,
    height: 0.95 + r() * 0.09,
  };
}

export function calcOvr(p) {
  const s = p.st;
  if (p.pos === 'GK') return Math.round(s.gk * 0.8 + s.pas * 0.1 + s.phy * 0.1);
  if (p.pos === 'FIXO') return Math.round(s.def * 0.35 + s.pas * 0.2 + s.phy * 0.15 + s.pac * 0.1 + s.dri * 0.1 + s.sho * 0.1);
  if (p.pos === 'PIVO') return Math.round(s.sho * 0.35 + s.dri * 0.2 + s.phy * 0.15 + s.pac * 0.1 + s.pas * 0.15 + s.def * 0.05);
  return Math.round(s.pac * 0.2 + s.dri * 0.25 + s.pas * 0.2 + s.sho * 0.2 + s.def * 0.1 + s.phy * 0.05);
}

export function makeSquad(seed, style, rating, skins, size = 10) {
  const r = rng(seed);
  const poss = ['GK', 'FIXO', 'ALA', 'ALA', 'PIVO', 'GK', 'FIXO', 'ALA', 'ALA', 'PIVO', 'ALA', 'PIVO'].slice(0, size);
  const nums = [1, 4, 7, 10, 9, 12, 5, 8, 11, 14, 6, 13];
  return poss.map((p, i) => {
    const pl = makePlayer(r, style, p, rating - (i >= 5 ? 4 : 0), nums[i], skins);
    pl.ovr = calcOvr(pl);
    return pl;
  });
}

const _cache = {};
export function getTeam(id) {
  if (_cache[id]) return _cache[id];
  let t = NATIONS.find((n) => n[0] === id);
  let team;
  if (t) {
    team = { id, name: t[1], short: t[2], kit: { shirt: t[3], shirt2: t[4], shorts: t[5], socks: t[6] }, rating: t[7], style: t[8], skins: t[9], national: true };
  } else {
    t = CLUBS.find((c) => c[0] === id) || CLUBS_D2.find((c) => c[0] === id);
    if (!t) return null;
    team = { id, name: t[1], short: t[2], kit: { shirt: t[3], shirt2: t[4], shorts: t[5], socks: t[6] }, rating: t[7], style: 'id', skins: [0, 1, 2, 3, 4], national: false };
  }
  team.players = makeSquad(id, team.style, team.rating, team.skins);
  _cache[id] = team;
  return team;
}

export function allClubIds() { return CLUBS.map((c) => c[0]); }
export function allNationIds() { return NATIONS.map((c) => c[0]); }

/** Pilih 5 pemain inti: 1 GK + Fixo + 2 Ala + Pivo (atau terbaik). */
export function pickLineup(players, forced) {
  const used = new Set();
  const take = (pos) => {
    const c = players.filter((p) => p.pos === pos && !used.has(p.id)).sort((a, b) => b.ovr - a.ovr)[0]
      || players.filter((p) => !used.has(p.id) && (pos === 'GK' ? true : p.pos !== 'GK')).sort((a, b) => b.ovr - a.ovr)[0];
    if (c) used.add(c.id);
    return c;
  };
  if (forced) {
    // pemain wajib (Become a Legend) masuk ke posisinya
    used.add(forced.id);
  }
  const lineup = [];
  for (const pos of POSITIONS) {
    if (forced && forced.pos === pos && !lineup.includes(forced)) { lineup.push(forced); continue; }
    lineup.push(take(pos));
  }
  return lineup;
}

/** Warna tandang bila bentrok. */
export function colorDistance(a, b) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const dr = ((pa >> 16) & 255) - ((pb >> 16) & 255), dg = ((pa >> 8) & 255) - ((pb >> 8) & 255), db = (pa & 255) - (pb & 255);
  return Math.sqrt(dr * dr + dg * dg + db * db);
}
export function awayKit(home, away) {
  if (colorDistance(home.kit.shirt, away.kit.shirt) > 130) return away.kit;
  // kit cadangan: putih atau hitam
  const alt = colorDistance(home.kit.shirt, '#ffffff') > 200 ? '#f4f4f4' : '#1a1a1a';
  return { shirt: alt, shirt2: away.kit.shirt, shorts: alt, socks: alt };
}

/** Ganti skuad tim (dipakai mode karier/ML/legend setelah transfer). */
export function setSquad(id, players) { const t = getTeam(id); if (t) t.players = players; return t; }

/** Pemain bebas untuk bursa transfer. */
export function marketPlayers(seed, n, minR, maxR) {
  const r = rng(seed);
  const styles = Object.keys(NAMES);
  const out = [];
  const poss = ['GK', 'FIXO', 'ALA', 'ALA', 'PIVO'];
  for (let i = 0; i < n; i++) {
    const pos = poss[(r() * poss.length) | 0];
    const p = makePlayer(r, styles[(r() * styles.length) | 0], pos, minR + r() * (maxR - minR), 2 + ((r() * 97) | 0));
    p.ovr = calcOvr(p);
    p.value = playerValue(p);
    out.push(p);
  }
  return out;
}
export function playerValue(p) { return Math.round(Math.pow(Math.max(40, p.ovr) - 38, 2.1) * 9 * (p.age < 24 ? 1.3 : p.age > 31 ? 0.7 : 1)); }

/** Daftarkan tim buatan (Master League / custom) supaya getTeam() bisa menemukannya. */
export function registerTeam(team) { _cache[team.id] = team; return team; }
