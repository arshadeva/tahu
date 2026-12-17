// Mode Negara: Piala Dunia Futsal 16 tim — fase grup lalu gugur (perempat, semi, final, adu penalti).
import { screen, esc, badge, tableHtml, toast, confirmBox } from '../ui/ui.js';
import { load, save, remove, settings } from '../core/storage.js';
import { getTeam, NATIONS } from '../data/teams.js';
import { roundRobin, simulate, table } from './league.js';
import { showHome } from '../ui/menus.js';
import { chooseTeam } from './clubmode.js';

const KEY = 'national';
const GN = ['A', 'B', 'C', 'D'];
const STAGES = { qf: 'Perempat Final', sf: 'Semi Final', final: 'Final' };

export function openNational(game) {
  const st = load(KEY, null);
  if (!st) {
    chooseTeam(game, 'Pilih Negara', NATIONS.map((n) => n[0]), (id) => {
      const others = NATIONS.map((n) => n[0]).filter((x) => x !== id).sort(() => Math.random() - 0.5).slice(0, 15);
      const all = [id, ...others];
      // pot berdasar rating agar grup seimbang
      const sorted = all.slice(1).sort((a, b) => getTeam(b).rating - getTeam(a).rating);
      const groups = [[id], [], [], []];
      let gi = 1;
      for (const t of sorted) { while (groups[gi % 4].length >= 4) gi++; groups[gi % 4].push(t); gi++; }
      const s = { team: id, stage: 'group', round: 0, groups: groups.map((g) => ({ teams: g, fixtures: roundRobin(g, false).map((md) => md.map(([h, a]) => ({ h, a, hg: null, ag: null }))) })), ko: [], champion: null };
      save(KEY, s);
      hub(game, s);
    }, () => showHome(game));
    return;
  }
  hub(game, st);
}

function groupTable(g) { return table({ teams: g.teams, fixtures: g.fixtures }); }

function nextMatch(st) {
  if (st.stage === 'group') {
    const g = st.groups.find((x) => x.teams.includes(st.team));
    return g.fixtures[st.round].find((f) => f.h === st.team || f.a === st.team);
  }
  if (st.stage === 'done' || st.stage === 'out') return null;
  return st.ko.find((m) => m.stage === st.stage && (m.h === st.team || m.a === st.team) && m.w === undefined) || null;
}

function hub(game, st) {
  const me = getTeam(st.team);
  const fx = nextMatch(st);
  let body;
  if (st.stage === 'group') {
    body = `<div class="cols" style="flex-wrap:wrap">${st.groups.map((g, i) => `<div class="panel" style="min-width:300px"><h3>Grup ${GN[i]}</h3>${tableHtml(groupTable(g), st.team)}</div>`).join('')}</div>`;
  } else {
    const st2 = ['qf', 'sf', 'final'];
    body = `<div class="cols">${st2.map((s) => `<div class="panel"><h3>${STAGES[s]}</h3>${st.ko.filter((m) => m.stage === s).map((m) => `<div class="item">${badge(getTeam(m.h), 22)} <span class="g">${esc(getTeam(m.h).short)} ${m.hg ?? ''} - ${m.ag ?? ''} ${esc(getTeam(m.a).short)}${m.pens ? ` <span class="muted">(p ${m.pens[0]}-${m.pens[1]})</span>` : ''}</span>${badge(getTeam(m.a), 22)}</div>`).join('') || '<div class="muted">-</div>'}</div>`).join('')}</div>`;
  }
  let next = '';
  if (st.stage === 'done') next = `<div class="scoreline">🏆 ${esc(getTeam(st.champion).name)} JUARA DUNIA!</div>`;
  else if (st.stage === 'out') next = `<div><b>Tersingkir.</b> Juara: ${st.champion ? esc(getTeam(st.champion).name) : '-'}</div>`;
  else if (fx) {
    const opp = getTeam(fx.h === st.team ? fx.a : fx.h);
    next = `<div class="row">${badge(getTeam(fx.h), 34)} <b>vs</b> ${badge(getTeam(fx.a), 34)} <span><b>${esc(opp.name)}</b> <span class="muted">${st.stage === 'group' ? 'Grup • Laga ' + (st.round + 1) + '/3' : STAGES[st.stage]}</span></span>
      <button class="btn pri" data-act="play">Main ▶</button><button class="btn" data-act="sim">Simulasi</button></div>`;
  }
  screen(game, `<div class="top"><div class="back" data-act="back">‹</div>${badge(me, 40)}<div><h1>Piala Dunia Futsal</h1><div class="muted">${esc(me.name)}</div></div><div class="sp"></div><button class="btn sm" data-act="reset">${st.stage === 'done' || st.stage === 'out' ? 'Turnamen Baru' : 'Hapus Save'}</button></div>
    <div class="panel" style="margin-bottom:8px">${next}</div>${body}`, {
    back: () => showHome(game),
    play: () => play(game, st, false),
    sim: () => play(game, st, true),
    reset: () => confirmBox(game, 'Mulai ulang turnamen?', () => { remove(KEY); openNational(game); }),
  }, 'full');
}

function simKO(m) {
  const r = simulate(m.h, m.a);
  m.hg = r.hg; m.ag = r.ag;
  if (r.hg === r.ag) { const a = 3 + ((Math.random() * 3) | 0), b = a + (Math.random() < 0.5 ? -1 : 1); m.pens = [a, Math.max(0, b)]; }
  m.w = m.hg > m.ag || (m.pens && m.pens[0] > m.pens[1]) ? m.h : m.a;
}

function advance(game, st) {
  if (st.stage === 'group') {
    // simulasikan laga lain di ronde ini
    for (const g of st.groups) for (const f of g.fixtures[st.round]) if (f.hg === null) { const r = simulate(f.h, f.a); f.hg = r.hg; f.ag = r.ag; }
    st.round++;
    if (st.round >= 3) {
      const q = st.groups.map((g) => groupTable(g).map((r) => r.id));
      const pairs = [[q[0][0], q[1][1]], [q[1][0], q[0][1]], [q[2][0], q[3][1]], [q[3][0], q[2][1]]];
      st.ko = pairs.map(([h, a]) => ({ stage: 'qf', h, a }));
      const qualified = pairs.flat().includes(st.team);
      st.stage = 'qf';
      if (!qualified) { toast(game, 'Gagal lolos dari grup.'); finishOthers(st); st.stage = 'out'; }
      else toast(game, 'Lolos ke Perempat Final!');
    }
  } else {
    const cur = st.ko.filter((m) => m.stage === st.stage);
    for (const m of cur) if (m.w === undefined) simKO(m);
    const winners = cur.map((m) => m.w);
    const lost = !winners.includes(st.team);
    if (st.stage === 'final') { st.champion = winners[0]; st.stage = winners[0] === st.team ? 'done' : 'out'; }
    else {
      const ns = st.stage === 'qf' ? 'sf' : 'final';
      for (let i = 0; i < winners.length; i += 2) st.ko.push({ stage: ns, h: winners[i], a: winners[i + 1] });
      st.stage = ns;
      if (lost) { finishOthers(st); st.stage = 'out'; }
    }
  }
}

function finishOthers(st) {
  // simulasikan sisa turnamen untuk menentukan juara
  let stage = st.stage;
  while (stage) {
    const cur = st.ko.filter((m) => m.stage === stage);
    for (const m of cur) if (m.w === undefined) simKO(m);
    const w = cur.map((m) => m.w);
    if (stage === 'final') { st.champion = w[0]; break; }
    const ns = stage === 'qf' ? 'sf' : 'final';
    if (!st.ko.some((m) => m.stage === ns)) for (let i = 0; i < w.length; i += 2) st.ko.push({ stage: ns, h: w[i], a: w[i + 1] });
    stage = ns;
  }
}

function play(game, st, sim) {
  const fx = nextMatch(st);
  if (!fx) return;
  const ko = st.stage !== 'group';
  const done = (hg, ag, pens) => {
    fx.hg = hg; fx.ag = ag;
    if (ko) {
      if (pens) fx.pens = pens;
      fx.w = hg > ag || (pens && pens[0] > pens[1]) ? fx.h : fx.a;
    }
    advance(game, st);
    save(KEY, st);
    hub(game, st);
  };
  if (sim) {
    const r = simulate(fx.h, fx.a);
    let pens = null;
    if (ko && r.hg === r.ag) { pens = Math.random() < 0.5 ? [4, 3] : [3, 4]; }
    toast(game, `Simulasi: ${getTeam(fx.h).short} ${r.hg}-${r.ag} ${getTeam(fx.a).short}${pens ? ` (p ${pens[0]}-${pens[1]})` : ''}`, 2600);
    done(r.hg, r.ag, pens);
    return;
  }
  game.startMatch({ home: getTeam(fx.h), away: getTeam(fx.a), human: fx.h === st.team ? 0 : 1, knockout: ko, difficulty: settings.difficulty, halfMinutes: settings.halfMinutes }, (res) => done(res.hg, res.ag, res.pens));
}
