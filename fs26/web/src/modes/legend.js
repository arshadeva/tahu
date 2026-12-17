// Become a Legend: buat pemainmu sendiri, mulai dari klub kecil, naikkan atribut, dapat tawaran klub besar & timnas.
import { screen, esc, badge, tableHtml, toast, confirmBox, statBar } from '../ui/ui.js';
import { load, save, remove, settings } from '../core/storage.js';
import { getTeam, CLUBS, NATIONS, calcOvr, pickLineup } from '../data/teams.js';
import { newLeague, table, userFixture, completeMatchday, finished, simulate } from './league.js';
import { SKIN_TONES, HAIR_COLORS } from '../world/humanoid.js';
import { showHome } from '../ui/menus.js';

const KEY = 'legend';
const ATTR = [['pac', 'Kecepatan'], ['sho', 'Tembakan'], ['pas', 'Operan'], ['dri', 'Menggiring'], ['def', 'Bertahan'], ['phy', 'Fisik']];

export function openLegend(game) {
  const st = load(KEY, null);
  if (!st) return createScreen(game);
  hub(game, st);
}

function createScreen(game) {
  const d = { name: 'Oscar Mandala', pos: 'PIVO', num: 10, skin: 2, hair: 0, hairStyle: 0, nat: 'idn' };
  const render = () => {
    screen(game, `<div class="top"><div class="back" data-act="back">‹</div><h1>Become a Legend — Buat Pemain</h1></div>
      <div class="panel">
        <div class="set-row"><span>Nama</span><input type="text" maxlength="20" value="${esc(d.name)}" data-name></div>
        <div class="set-row"><span>Posisi</span><div class="opt">${[['PIVO', 'Pivo (penyerang)'], ['ALA', 'Ala (sayap)'], ['FIXO', 'Fixo (bertahan)'], ['GK', 'Kiper']].map(([v, l]) => `<button data-act="pos" data-v="${v}" class="${d.pos === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <div class="set-row"><span>Nomor punggung</span><div class="opt">${[7, 9, 10, 11, 14, 17, 21].map((n) => `<button data-act="num" data-v="${n}" class="${d.num === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
        <div class="set-row"><span>Warna kulit</span><div class="opt">${SKIN_TONES.map((c, i) => `<button data-act="skin" data-v="${i}" class="${d.skin === i ? 'on' : ''}" style="background:${c};width:34px;height:28px"></button>`).join('')}</div></div>
        <div class="set-row"><span>Rambut</span><div class="opt">${['Pendek', 'Cepak', 'Mohawk', 'Botak'].map((l, i) => `<button data-act="hs" data-v="${i}" class="${d.hairStyle === i ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <div class="set-row"><span>Warna rambut</span><div class="opt">${HAIR_COLORS.map((c, i) => `<button data-act="hc" data-v="${i}" class="${d.hair === i ? 'on' : ''}" style="background:${c};width:34px;height:28px"></button>`).join('')}</div></div>
        <div class="set-row"><span>Kewarganegaraan</span><div class="picker" style="min-width:240px"><div class="arrow" data-act="np">‹</div><div class="pv"><b>${esc(getTeam(d.nat).name)}</b></div><div class="arrow" data-act="nn">›</div></div></div>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn pri" data-act="go">Mulai Karier ▶</button></div>`, {
      back: () => showHome(game),
      pos: (el) => { keepName(); d.pos = el.dataset.v; render(); },
      num: (el) => { keepName(); d.num = +el.dataset.v; render(); },
      skin: (el) => { keepName(); d.skin = +el.dataset.v; render(); },
      hs: (el) => { keepName(); d.hairStyle = +el.dataset.v; render(); },
      hc: (el) => { keepName(); d.hair = +el.dataset.v; render(); },
      np: () => { keepName(); const i = NATIONS.findIndex((n) => n[0] === d.nat); d.nat = NATIONS[(i - 1 + NATIONS.length) % NATIONS.length][0]; render(); },
      nn: () => { keepName(); const i = NATIONS.findIndex((n) => n[0] === d.nat); d.nat = NATIONS[(i + 1) % NATIONS.length][0]; render(); },
      go: () => {
        keepName();
        const base = 56;
        const st = { pac: base, sho: base, pas: base, dri: base, def: base - 6, phy: base, gk: 40 };
        if (d.pos === 'PIVO') { st.sho += 6; st.def -= 6; }
        if (d.pos === 'ALA') { st.pac += 5; st.dri += 5; }
        if (d.pos === 'FIXO') { st.def += 10; st.sho -= 4; }
        if (d.pos === 'GK') { st.gk = 60; st.sho = 35; }
        const player = { id: 'legend', name: d.name || 'Pemain', pos: d.pos, num: d.num, st, age: 18, skin: SKIN_TONES[d.skin], hair: HAIR_COLORS[d.hair], hairStyle: d.hairStyle, height: 1, nat: d.nat };
        player.ovr = calcOvr(player);
        const weak = CLUBS.slice().sort((a, b) => a[7] - b[7]).slice(0, 3);
        const club = weak[(Math.random() * weak.length) | 0][0];
        const s = { player, club, season: 1, league: newLeague(CLUBS.map((c) => c[0])), xp: 0, points: 0, career: { apps: 0, goals: 0, assists: 0, ratingSum: 0 }, offers: [], trophies: [], caps: 0, natGoals: 0, log: [] };
        save(KEY, s);
        save('legendLook', player);
        toast(game, `Kamu dikontrak ${getTeam(club).name}!`);
        hub(game, s);
      },
    }, 'full');
  };
  const keepName = () => { const i = document.querySelector('[data-name]'); if (i) d.name = i.value.trim().slice(0, 20); };
  render();
}

function legendTeam(st, id) {
  // tim dengan pemain legend menggantikan pemain terlemah di posisinya
  const t = getTeam(id);
  const players = t.players.slice();
  const same = players.filter((p) => p.pos === st.player.pos).sort((a, b) => a.ovr - b.ovr);
  if (same.length) players.splice(players.indexOf(same[0]), 1);
  players.push(st.player);
  return Object.assign({}, t, { players });
}

function hub(game, st) {
  const p = st.player;
  const club = getTeam(st.club);
  const lg = st.league;
  const fx = userFixture(lg, st.club);
  const rows = table(lg);
  const c = st.career;
  const avg = c.apps ? (c.ratingSum / c.apps).toFixed(2) : '-';
  let next = '<div class="muted">Musim selesai.</div>';
  if (fx) {
    const opp = getTeam(fx.h === st.club ? fx.a : fx.h);
    next = `<div class="row" style="justify-content:center;gap:16px">${badge(getTeam(fx.h), 42)}<b>VS</b>${badge(getTeam(fx.a), 42)}</div>
      <div style="text-align:center;margin:4px 0"><b>${esc(opp.name)}</b> <span class="muted">(${fx.h === st.club ? 'Kandang' : 'Tandang'})</span></div>
      <div class="row" style="justify-content:center"><button class="btn pri" data-act="play">Main ▶</button><button class="btn" data-act="sim">Simulasi</button></div>`;
  }
  const natCall = p.ovr >= 74 && lg.md > 0 && lg.md % 5 === 0 && st.lastNat !== st.season + ':' + lg.md;
  screen(game, `
    <div class="top"><div class="back" data-act="back">‹</div>${badge(club, 40)}<div><h1>${esc(p.name)} <span class="muted">#${p.num} ${p.pos}</span></h1>
      <div class="muted">${esc(club.name)} • Musim ${st.season} • Pekan ${Math.min(lg.md + 1, lg.fixtures.length)}/${lg.fixtures.length} • Umur ${p.age}</div></div>
      <div class="sp"></div><div class="panel" style="text-align:center"><div class="muted">OVR</div><b style="font-size:30px">${p.ovr}</b></div></div>
    <div class="cols">
      <div class="panel"><h3>Pertandingan</h3>${next}
        ${natCall ? `<div class="panel" style="margin-top:8px;border-color:#fff"><b>📣 Panggilan Timnas ${esc(getTeam(p.nat).name)}!</b><div class="row" style="margin-top:6px"><button class="btn pri sm" data-act="nat">Main Laga Timnas</button></div></div>` : ''}
        ${st.offers.length ? `<div class="panel" style="margin-top:8px"><b>Tawaran Transfer</b>${st.offers.map((o, i) => `<div class="row" style="margin-top:5px">${badge(getTeam(o), 24)} ${esc(getTeam(o).name)} <button class="btn sm pri" data-act="accept" data-i="${i}">Terima</button></div>`).join('')}<button class="btn sm" data-act="decline" style="margin-top:6px">Tolak semua</button></div>` : ''}
        <h3 style="margin-top:10px">Statistik Karier</h3>
        <div class="muted">Main ${c.apps} • Gol ${c.goals} • Assist ${c.assists} • Rata-rata rating ${avg} • Caps timnas ${st.caps}${st.trophies.length ? ' • 🏆 ' + st.trophies.length : ''}</div>
        <div class="row" style="margin-top:8px"><button class="btn sm" data-act="reset">Hapus Save</button></div>
      </div>
      <div class="panel"><h3>Atribut <span class="muted">(Poin: ${st.points})</span></h3>
        ${(p.pos === 'GK' ? [['gk', 'Kiper'], ...ATTR] : ATTR).map(([k, l]) => `<div class="row" style="flex-wrap:nowrap"><div style="flex:1">${statBar(l, p.st[k])}</div><button class="btn sm" data-act="up" data-k="${k}" ${st.points > 0 && p.st[k] < 99 ? '' : 'disabled'}>+</button></div>`).join('')}
      </div>
    </div>
    <div class="panel" style="margin-top:10px"><h3>Klasemen Liga Futsal Nusantara</h3>${tableHtml(rows, st.club)}</div>`, {
    back: () => showHome(game),
    play: () => play(game, st, false),
    sim: () => play(game, st, true),
    nat: () => playNational(game, st),
    up: (el) => { const k = el.dataset.k; if (st.points > 0 && p.st[k] < 99) { p.st[k]++; st.points--; p.ovr = calcOvr(p); save(KEY, st); save('legendLook', p); hub(game, st); } },
    accept: (el) => { const id = st.offers[+el.dataset.i]; st.log.push(`Pindah ke ${getTeam(id).name}`); st.club = id; st.offers = []; save(KEY, st); toast(game, `Selamat datang di ${getTeam(id).name}!`); hub(game, st); },
    decline: () => { st.offers = []; save(KEY, st); hub(game, st); },
    reset: () => confirmBox(game, 'Hapus karier Become a Legend?', () => { remove(KEY); showHome(game); }),
  }, 'full');
}

function gainXP(st, rating, goals, assists) {
  const p = st.player;
  const xp = Math.round(rating * 10 + goals * 30 + assists * 18);
  st.xp += xp;
  while (st.xp >= 60) { st.xp -= 60; st.points += 1; }
  st.career.apps++; st.career.goals += goals; st.career.assists += assists; st.career.ratingSum += rating;
  // tawaran dari klub lebih besar
  const club = getTeam(st.club);
  if (p.ovr >= club.rating - 2 && Math.random() < 0.3 && st.offers.length < 2) {
    const better = CLUBS.filter((c) => c[7] > club.rating && c[0] !== st.club && !st.offers.includes(c[0]));
    if (better.length) st.offers.push(better[(Math.random() * better.length) | 0][0]);
  }
}

function play(game, st, sim) {
  const fx = userFixture(st.league, st.club);
  if (!fx) return;
  const home = fx.h === st.club;
  const myTeam = legendTeam(st, st.club);
  const finish = (hg, ag, rating, goals, assists) => {
    fx.hg = hg; fx.ag = ag;
    gainXP(st, rating, goals, assists);
    completeMatchday(st.league, { [st.club]: myTeam });
    if (finished(st.league)) {
      const rows = table(st.league);
      const pos = rows.findIndex((r) => r.id === st.club) + 1;
      if (pos === 1) st.trophies.push(`Juara Liga Musim ${st.season}`);
      st.season++; st.player.age++;
      st.league = newLeague(CLUBS.map((c) => c[0]));
      toast(game, pos === 1 ? '🏆 JUARA LIGA!' : `Musim selesai — peringkat ${pos}`, 3000);
    }
    save(KEY, st);
    hub(game, st);
  };
  if (sim) {
    const r = simulate(fx.h, fx.a, home ? myTeam : null, home ? null : myTeam);
    const mine = r.scorers.filter((s) => s.id === 'legend').length;
    const rating = Math.max(4.5, Math.min(9.5, 6 + mine * 1 + (Math.random() - 0.5) * 1.4));
    toast(game, `Simulasi: ${getTeam(fx.h).short} ${r.hg}-${r.ag} ${getTeam(fx.a).short} • rating ${rating.toFixed(1)}`, 2600);
    finish(r.hg, r.ag, rating, mine, Math.random() < 0.3 ? 1 : 0);
    return;
  }
  const opp = getTeam(home ? fx.a : fx.h);
  game.startMatch({
    home: home ? myTeam : opp, away: home ? opp : myTeam, human: home ? 0 : 1, legend: st.player, legendTeam: home ? 0 : 1,
    difficulty: settings.difficulty, halfMinutes: settings.halfMinutes,
  }, (res) => {
    const ls = res.legendStats || { goals: 0, assists: 0 };
    finish(res.hg, res.ag, res.legendRating || 6, ls.goals, ls.assists);
  });
}

function playNational(game, st) {
  st.lastNat = st.season + ':' + st.league.md;
  const nat = legendTeam(st, st.player.nat);
  const others = NATIONS.filter((n) => n[0] !== st.player.nat);
  const opp = getTeam(others[(Math.random() * others.length) | 0][0]);
  game.startMatch({ home: nat, away: opp, human: 0, legend: st.player, legendTeam: 0, difficulty: settings.difficulty, halfMinutes: settings.halfMinutes }, (res) => {
    const ls = res.legendStats || { goals: 0, assists: 0 };
    st.caps++; st.natGoals += ls.goals;
    gainXP(st, res.legendRating || 6, ls.goals, ls.assists);
    save(KEY, st);
    hub(game, st);
  });
}

export { pickLineup };
