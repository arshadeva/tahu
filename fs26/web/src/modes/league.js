// Mesin liga: jadwal round-robin, simulasi skor, klasemen.
import { getTeam, pickLineup } from '../data/teams.js';

export function roundRobin(ids, double = true) {
  const t = ids.slice();
  if (t.length % 2) t.push(null);
  const n = t.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const md = [];
    for (let i = 0; i < n / 2; i++) {
      const a = t[i], b = t[n - 1 - i];
      if (a && b) md.push(r % 2 ? [b, a] : [a, b]);
    }
    rounds.push(md);
    t.splice(1, 0, t.pop());
  }
  if (double) return rounds.concat(rounds.map((md) => md.map(([a, b]) => [b, a])));
  return rounds;
}

export function newLeague(ids, double = true) {
  return { teams: ids.slice(), fixtures: roundRobin(ids, double).map((md) => md.map(([h, a]) => ({ h, a, hg: null, ag: null }))), md: 0 };
}

function poisson(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }

export function teamStrength(id, override) {
  const t = override || getTeam(id);
  const lu = pickLineup(t.players);
  return lu.reduce((s, p) => s + (p ? p.ovr : 50), 0) / 5;
}

export function simulate(hId, aId, ho, ao) {
  const rh = teamStrength(hId, ho), ra = teamStrength(aId, ao);
  const lh = Math.max(0.3, 2.7 * Math.exp((rh - ra) / 11) + 0.25);
  const la = Math.max(0.3, 2.7 * Math.exp((ra - rh) / 11));
  const hg = Math.min(12, poisson(lh)), ag = Math.min(12, poisson(la));
  const scorers = [];
  const pick = (t) => { const pl = (t.players || []).filter((p) => p.pos !== 'GK'); const w = pl.map((p) => (p.pos === 'PIVO' ? 3 : p.pos === 'ALA' ? 2 : 1) * (p.st.sho / 60)); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < pl.length; i++) { r -= w[i]; if (r <= 0) return pl[i]; } return pl[0]; };
  const th = ho || getTeam(hId), ta = ao || getTeam(aId);
  for (let i = 0; i < hg; i++) { const p = pick(th); scorers.push({ team: 0, id: p && p.id, name: p ? p.name : '?' }); }
  for (let i = 0; i < ag; i++) { const p = pick(ta); scorers.push({ team: 1, id: p && p.id, name: p ? p.name : '?' }); }
  return { hg, ag, scorers };
}

export function table(lg) {
  const rows = {};
  for (const id of lg.teams) rows[id] = { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  for (const md of lg.fixtures) for (const f of md) {
    if (f.hg === null) continue;
    const h = rows[f.h], a = rows[f.a];
    if (!h || !a) continue;
    h.p++; a.p++; h.gf += f.hg; h.ga += f.ag; a.gf += f.ag; a.ga += f.hg;
    if (f.hg > f.ag) { h.w++; a.l++; h.pts += 3; } else if (f.hg < f.ag) { a.w++; h.l++; a.pts += 3; } else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  return Object.values(rows).sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf);
}

/** Cari pertandingan tim di pekan ini */
export function userFixture(lg, id) {
  const md = lg.fixtures[lg.md];
  return md ? md.find((f) => f.h === id || f.a === id) || null : null;
}

/** Simulasikan semua pertandingan pekan ini kecuali yang sudah dimainkan; lalu maju pekan. */
export function completeMatchday(lg, overrides = {}) {
  const md = lg.fixtures[lg.md];
  if (!md) return;
  for (const f of md) {
    if (f.hg !== null) continue;
    const r = simulate(f.h, f.a, overrides[f.h], overrides[f.a]);
    f.hg = r.hg; f.ag = r.ag; f.sc = r.scorers;
  }
  lg.md++;
}
export function finished(lg) { return lg.md >= lg.fixtures.length; }
