// Mode klub generik (dipakai Mode Karier & Master League): liga, skuad, transfer, musim.
import { screen, esc, badge, tableHtml, toast, confirmBox } from '../ui/ui.js';
import { load, save, remove, settings } from '../core/storage.js';
import { getTeam, setSquad, marketPlayers, playerValue, calcOvr, pickLineup } from '../data/teams.js';
import { newLeague, table, userFixture, completeMatchday, finished, simulate } from './league.js';
import { showHome } from '../ui/menus.js';

export function money(v) { return v >= 1e6 ? (v / 1e6).toFixed(2) + ' jt' : v >= 1000 ? Math.round(v / 1000) + ' rb' : String(v); }

/**
 * cfg: { key, title, unit, start(game, done), leagueIds(state), onSeasonEnd(state) -> message, prize: {win, draw, loss} }
 */
export function openClubMode(game, cfg) {
  cfg.game = game;
  const st = load(cfg.key, null);
  if (!st) { cfg.start(game, (s) => { save(cfg.key, s); restore(s); hub(game, cfg, s); }); return; }
  restore(st);
  hub(game, cfg, st);
}

function restore(st) { if (st.squad) setSquad(st.club, st.squad); }

function persist(cfg, st) { st.squad = getTeam(st.club).players; save(cfg.key, st); }

export function hub(game, cfg, st) {
  const team = getTeam(st.club);
  const lg = st.league;
  const fx = userFixture(lg, st.club);
  const rows = table(lg);
  const pos = rows.findIndex((r) => r.id === st.club) + 1;
  const lu = pickLineup(team.players);
  const ovr = Math.round(lu.reduce((a, p) => a + p.ovr, 0) / 5);
  let next = '<div class="muted">Musim selesai.</div>';
  if (fx) {
    const home = fx.h === st.club;
    const opp = getTeam(home ? fx.a : fx.h);
    next = `<div class="row" style="justify-content:center;gap:16px" class="big-badge">${badge(getTeam(fx.h), 46)}<b style="font-size:20px">VS</b>${badge(getTeam(fx.a), 46)}</div>
      <div style="text-align:center;margin:6px 0"><b>${esc(opp.name)}</b> <span class="muted">(${home ? 'Kandang' : 'Tandang'} • Rating ${opp.rating})</span></div>
      <div class="row" style="justify-content:center"><button class="btn pri" data-act="play">Main ▶</button><button class="btn" data-act="sim">Simulasi</button></div>`;
  }
  screen(game, `
    <div class="top"><div class="back" data-act="back">‹</div>${badge(team, 40)}<div><h1>${esc(team.name)}</h1><div class="muted">${cfg.title} • Musim ${st.season} • Pekan ${Math.min(lg.md + 1, lg.fixtures.length)}/${lg.fixtures.length} • ${cfg.divName ? cfg.divName(st) + ' • ' : ''}Peringkat ${pos}</div></div>
      <div class="sp"></div><div class="panel" style="text-align:right"><div class="muted">${cfg.unit}</div><b style="font-size:18px">${money(st.budget)}</b></div></div>
    <div class="cols">
      <div class="panel"><h3>Pertandingan Berikutnya</h3>${next}
        <h3 style="margin-top:12px">Tim</h3><div class="muted">Kekuatan inti: <b>${ovr}</b> • Skuad ${team.players.length} pemain</div>
        <div class="row" style="margin-top:8px"><button class="btn" data-act="squad">Skuad</button><button class="btn" data-act="market">Bursa Transfer</button>${st.trophies && st.trophies.length ? `<span class="muted">🏆 ${st.trophies.length}</span>` : ''}</div>
        <div class="row" style="margin-top:12px"><button class="btn sm" data-act="reset">Hapus Save</button></div>
      </div>
      <div class="panel" style="overflow:auto">${tableHtml(rows, st.club)}</div>
    </div>`, {
    back: () => showHome(game),
    play: () => playNext(game, cfg, st, false),
    sim: () => playNext(game, cfg, st, true),
    squad: () => squadScreen(game, cfg, st),
    market: () => marketScreen(game, cfg, st),
    reset: () => confirmBox(game, `Hapus save ${cfg.title}?`, () => { remove(cfg.key); showHome(game); }),
  }, 'full');
}

function recordResult(cfg, st, fx, hg, ag) {
  fx.hg = hg; fx.ag = ag;
  const home = fx.h === st.club;
  const my = home ? hg : ag, op = home ? ag : hg;
  const p = cfg.prize || { win: 60000, draw: 25000, loss: 8000 };
  const earn = my > op ? p.win : my === op ? p.draw : p.loss;
  st.budget += earn;
  // perkembangan pemain muda setelah main
  for (const pl of getTeam(st.club).players) {
    if (pl.age <= 24 && Math.random() < 0.18) { const k = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'][(Math.random() * 6) | 0]; pl.st[k] = Math.min(99, pl.st[k] + 1); if (pl.pos === 'GK') pl.st.gk = Math.min(99, pl.st.gk + 1); pl.ovr = calcOvr(pl); }
  }
  completeMatchday(st.league);
  return earn;
}

function playNext(game, cfg, st, sim) {
  const fx = userFixture(st.league, st.club);
  if (!fx) return;
  if (sim) {
    completeMatchdayUser(cfg, st, fx);
    return;
  }
  const humanIdx = fx.h === st.club ? 0 : 1;
  game.startMatch({ home: getTeam(fx.h), away: getTeam(fx.a), human: humanIdx, difficulty: settings.difficulty, halfMinutes: settings.halfMinutes }, (res) => {
    const earn = recordResult(cfg, st, fx, res.hg, res.ag);
    afterMatch(game, cfg, st, earn);
  });
}

function completeMatchdayUser(cfg, st, fx) {
  const r = simulate(fx.h, fx.a);
  const earn = recordResult(cfg, st, fx, r.hg, r.ag);
  toast(cfg.game, `Hasil simulasi: ${getTeam(fx.h).short} ${r.hg} - ${r.ag} ${getTeam(fx.a).short}  (+${money(earn)})`, 2600);
  afterMatch(cfg.game, cfg, st, earn);
}

function afterMatch(game, cfg, st, earn) {
  void earn;
  if (finished(st.league)) {
    const rows = table(st.league);
    const pos = rows.findIndex((r) => r.id === st.club) + 1;
    const msg = cfg.onSeasonEnd ? cfg.onSeasonEnd(st, pos, rows) : '';
    if (pos === 1) { st.trophies = st.trophies || []; st.trophies.push(`Juara Musim ${st.season}`); }
    st.season++;
    for (const pl of getTeam(st.club).players) pl.age++;
    st.league = newLeague(cfg.leagueIds(st));
    persist(cfg, st);
    screen(game, `<div class="panel" style="margin:auto;text-align:center;max-width:460px">
      <h1>Musim Selesai</h1><div class="scoreline">${pos === 1 ? '🏆 JUARA!' : 'Peringkat ' + pos}</div>
      <p>${esc(msg || '')}</p><button class="btn pri" data-act="ok">Musim Baru ▶</button></div>`, { ok: () => hub(game, cfg, st), back: () => hub(game, cfg, st) }, 'full');
    return;
  }
  persist(cfg, st);
  hub(game, cfg, st);
}

function playerRow(p, extra = '') {
  return `<div class="item"><span class="ovr">${p.ovr}</span><div class="g"><span class="tag2">${p.pos}</span><b>${esc(p.name)}</b> <span class="muted">#${p.num} • ${p.age} th • KEC ${p.st.pac} TEM ${p.st.sho} OPR ${p.st.pas} GIR ${p.st.dri} BTH ${p.st.def}${p.pos === 'GK' ? ' KPR ' + p.st.gk : ''}</span></div>${extra}</div>`;
}

function squadScreen(game, cfg, st) {
  const team = getTeam(st.club);
  const lu = new Set(pickLineup(team.players).map((p) => p.id));
  screen(game, `<div class="top"><div class="back" data-act="back">‹</div><h1>Skuad ${esc(team.name)}</h1><div class="sp"></div><span class="muted">Inti dipilih otomatis (terbaik per posisi)</span></div>
    <div class="list">${team.players.map((p, i) => playerRow(p, `${lu.has(p.id) ? '<span class="tag2">INTI</span>' : ''}<button class="btn sm" data-act="sell" data-i="${i}">Jual ${money(Math.round(playerValue(p) * 0.8))}</button>`)).join('')}</div>`, {
    back: () => hub(game, cfg, st),
    sell: (el) => {
      if (team.players.length <= 7) { toast(game, 'Skuad minimal 7 pemain'); return; }
      const p = team.players[+el.dataset.i];
      if (p.pos === 'GK' && team.players.filter((x) => x.pos === 'GK').length <= 1) { toast(game, 'Butuh minimal 1 kiper'); return; }
      confirmBox(game, `Jual ${p.name} seharga ${money(Math.round(playerValue(p) * 0.8))}?`, () => {
        st.budget += Math.round(playerValue(p) * 0.8);
        team.players.splice(+el.dataset.i, 1);
        persist(cfg, st); squadScreen(game, cfg, st);
      });
    },
  }, 'full');
}

function marketScreen(game, cfg, st) {
  const team = getTeam(st.club);
  if (!st.market || st.marketSeason !== st.season + ':' + st.league.md) {
    const lo = cfg.marketRange ? cfg.marketRange(st)[0] : 60, hi = cfg.marketRange ? cfg.marketRange(st)[1] : 86;
    st.market = marketPlayers(st.season * 1000 + st.league.md + st.budget % 97, 14, lo, hi);
    st.marketSeason = st.season + ':' + st.league.md;
  }
  screen(game, `<div class="top"><div class="back" data-act="back">‹</div><h1>Bursa Transfer</h1><div class="sp"></div><div class="panel"><span class="muted">${cfg.unit}</span> <b>${money(st.budget)}</b></div></div>
    <div class="list">${st.market.map((p, i) => playerRow(p, `<button class="btn sm ${st.budget >= p.value ? 'pri' : ''}" data-act="buy" data-i="${i}" ${st.budget >= p.value ? '' : 'disabled'}>Beli ${money(p.value)}</button>`)).join('')}</div>`, {
    back: () => { persist(cfg, st); hub(game, cfg, st); },
    buy: (el) => {
      const p = st.market[+el.dataset.i];
      if (team.players.length >= 14) { toast(game, 'Skuad penuh (maks 14). Jual pemain dulu.'); return; }
      if (st.budget < p.value) return;
      st.budget -= p.value;
      team.players.push(p);
      st.market.splice(+el.dataset.i, 1);
      toast(game, `${p.name} bergabung!`);
      persist(cfg, st); marketScreen(game, cfg, st);
    },
  }, 'full');
}

/** Layar pilih klub generik */
export function chooseTeam(game, title, ids, onPick, onBack) {
  screen(game, `<div class="top"><div class="back" data-act="back">‹</div><h1>${esc(title)}</h1></div>
    <div class="menu" style="grid-template-columns:repeat(auto-fill,minmax(190px,1fr))">${ids.map((id) => { const t = getTeam(id); return `<button class="mbtn" data-act="pick" data-id="${id}" style="display:flex;align-items:center;gap:10px">${badge(t, 34)}<span>${esc(t.name)}<small>Rating ${t.rating}</small></span></button>`; }).join('')}</div>`, {
    back: onBack, pick: (el) => onPick(el.dataset.id),
  }, 'full');
}
