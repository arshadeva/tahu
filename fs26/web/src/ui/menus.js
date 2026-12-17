// Menu utama, pertandingan cepat, pengaturan, editor tombol, jeda, hasil.
import { screen, closeScreen, esc, badge, confirmBox } from './ui.js';
import { settings, saveSettings } from '../core/storage.js';
import { audio } from '../core/audio.js';
import { getTeam, CLUBS, NATIONS } from '../data/teams.js';
import { openLegend } from '../modes/legend.js';
import { openCareer } from '../modes/career.js';
import { openMaster } from '../modes/master.js';
import { openNational } from '../modes/national.js';

export const DIFF = ['Pemula', 'Profesional', 'Legenda'];

export function showHome(game) {
  game.startShowcase();
  screen(game, `
    <div class="title">FS<span>26</span></div>
    <div class="tag">Futsal 3D • Lapangan Lantamal XI</div>
    <div class="menu">
      <button class="mbtn pri" data-act="quick">Pertandingan Cepat<small>Kick-off: klub atau negara</small></button>
      <button class="mbtn" data-act="legend">Become a Legend<small>Jadi bintang futsal dari nol</small></button>
      <button class="mbtn" data-act="career">Mode Karier<small>Pelatih klub, liga & transfer</small></button>
      <button class="mbtn" data-act="master">Master League<small>Mulai dari skuad lemah, naik divisi</small></button>
      <button class="mbtn" data-act="national">Negara<small>Piala Dunia Futsal</small></button>
      <button class="mbtn" data-act="freestyle">Freestyle<small>Juggling & trik</small></button>
      <button class="mbtn" data-act="settings">Pengaturan<small>Grafis, suara, atur tombol</small></button>
    </div>`, {
    quick: () => showQuick(game),
    legend: () => openLegend(game),
    career: () => openCareer(game),
    master: () => openMaster(game),
    national: () => openNational(game),
    freestyle: () => game.startFreestyle(),
    settings: () => showSettings(game, () => showHome(game)),
    back: null,
  }, 'home');
}

export function teamPicker(id, list, label) {
  const t = getTeam(id);
  return `<div class="panel"><h3>${label}</h3><div class="picker big-badge">
    <div class="arrow" data-act="prev" data-k="${list}">‹</div>
    <div class="pv">${badge(t, 58)}<div style="font-weight:900;font-size:17px;margin-top:4px">${esc(t.name)}</div><div class="muted">Rating ${t.rating}</div></div>
    <div class="arrow" data-act="next" data-k="${list}">›</div></div></div>`;
}

export function showQuick(game) {
  const st = { kind: 'club', h: 0, a: 1, side: 0, diff: settings.difficulty, half: settings.halfMinutes };
  const ids = () => (st.kind === 'club' ? CLUBS : NATIONS).map((c) => c[0]);
  const render = () => {
    const L = ids();
    screen(game, `
      <div class="top"><div class="back" data-act="back">‹</div><h1>Pertandingan Cepat</h1><div class="sp"></div>
        <div class="opt"><button data-act="kind" data-v="club" class="${st.kind === 'club' ? 'on' : ''}">Klub</button><button data-act="kind" data-v="nat" class="${st.kind === 'nat' ? 'on' : ''}">Negara</button></div></div>
      <div class="cols">
        <div data-side="h">${teamPicker(L[st.h], 'h', 'Kandang')}</div>
        <div data-side="a">${teamPicker(L[st.a], 'a', 'Tandang')}</div>
      </div>
      <div class="panel" style="margin-top:10px">
        <div class="set-row"><span>Kamu main sebagai</span><div class="opt">
          <button data-act="side" data-v="0" class="${st.side === 0 ? 'on' : ''}">Kandang</button>
          <button data-act="side" data-v="1" class="${st.side === 1 ? 'on' : ''}">Tandang</button>
          <button data-act="side" data-v="-1" class="${st.side === -1 ? 'on' : ''}">Tonton</button></div></div>
        <div class="set-row"><span>Kesulitan</span><div class="opt">${DIFF.map((d, i) => `<button data-act="diff" data-v="${i}" class="${st.diff === i ? 'on' : ''}">${d}</button>`).join('')}</div></div>
        <div class="set-row"><span>Durasi per babak</span><div class="opt">${[2, 3, 5, 10].map((m) => `<button data-act="half" data-v="${m}" class="${st.half === m ? 'on' : ''}">${m} mnt</button>`).join('')}</div></div>
      </div>
      <div class="row" style="margin-top:10px;justify-content:flex-end"><button class="btn pri" data-act="go">KICK OFF ▶</button></div>`, {
      back: () => showHome(game),
      kind: (el) => { st.kind = el.dataset.v; st.h = 0; st.a = 1; render(); },
      prev: (el) => { const k = el.dataset.k, n = ids().length; st[k] = (st[k] - 1 + n) % n; if (st.h === st.a) st[k] = (st[k] - 1 + n) % n; render(); },
      next: (el) => { const k = el.dataset.k, n = ids().length; st[k] = (st[k] + 1) % n; if (st.h === st.a) st[k] = (st[k] + 1) % n; render(); },
      side: (el) => { st.side = +el.dataset.v; render(); },
      diff: (el) => { st.diff = +el.dataset.v; settings.difficulty = st.diff; saveSettings(); render(); },
      half: (el) => { st.half = +el.dataset.v; settings.halfMinutes = st.half; saveSettings(); render(); },
      go: () => {
        const L = ids();
        game.startMatch({ home: getTeam(L[st.h]), away: getTeam(L[st.a]), human: st.side, difficulty: st.diff, halfMinutes: st.half, knockout: false }, () => showQuick(game));
      },
    }, 'full');
  };
  render();
}

export function showSettings(game, onBack) {
  const render = () => {
    const q = settings.quality;
    screen(game, `
      <div class="top"><div class="back" data-act="back">‹</div><h1>Pengaturan</h1></div>
      <div class="panel">
        <div class="set-row"><span>Kualitas grafis</span><div class="opt">${[['auto', 'Otomatis'], ['0', 'Ringan (HP kentang)'], ['1', 'Sedang'], ['2', 'HD']].map(([v, l]) => `<button data-act="q" data-v="${v}" class="${String(q) === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <div class="set-row"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-vol></div>
        <div class="set-row"><span>Kamera</span><div class="opt"><button data-act="cam" data-v="broadcast" class="${settings.camera === 'broadcast' ? 'on' : ''}">Siaran TV</button><button data-act="cam" data-v="dekat" class="${settings.camera === 'dekat' ? 'on' : ''}">Dekat</button></div></div>
        <div class="set-row"><span>Kesulitan default</span><div class="opt">${DIFF.map((d, i) => `<button data-act="diff" data-v="${i}" class="${settings.difficulty === i ? 'on' : ''}">${d}</button>`).join('')}</div></div>
        <div class="set-row"><span>Durasi per babak</span><div class="opt">${[2, 3, 5, 10].map((m) => `<button data-act="half" data-v="${m}" class="${settings.halfMinutes === m ? 'on' : ''}">${m} mnt</button>`).join('')}</div></div>
        <div class="set-row"><span>Radar mini</span><div class="opt"><button data-act="radar" class="${settings.radar ? 'on' : ''}">${settings.radar ? 'Nyala' : 'Mati'}</button></div></div>
        <div class="set-row"><span>Tombol (posisi & ukuran)</span><button class="btn" data-act="layout">Atur Tombol</button></div>
      </div>
      <p class="muted">Kontrol: Joystick = gerak • OPER (tahan = umpan lambung) • TEMBAK (tahan = tenaga, arah joystick = sudut) • LARI (tahan = sprint, ketuk = skill pisada). Bertahan: GANTI pemain & REBUT bola.</p>`, {
      back: onBack,
      q: (el) => { if (String(settings.quality) !== el.dataset.v) game.setQuality(el.dataset.v === 'auto' ? 'auto' : +el.dataset.v); },
      cam: (el) => { settings.camera = el.dataset.v; saveSettings(); render(); },
      diff: (el) => { settings.difficulty = +el.dataset.v; saveSettings(); render(); },
      half: (el) => { settings.halfMinutes = +el.dataset.v; saveSettings(); render(); },
      radar: () => { settings.radar = !settings.radar; saveSettings(); render(); },
      layout: () => showLayoutEditor(game, render),
    }, 'full');
    const vol = document.querySelector('[data-vol]');
    vol.addEventListener('input', () => { settings.volume = +vol.value; audio.setVolume(settings.volume); saveSettings(); });
  };
  render();
}

export function showLayoutEditor(game, onDone) {
  closeScreen();
  const C = game.controls;
  C.show(true);
  const panel = document.createElement('div');
  panel.className = 'editor-panel';
  panel.innerHTML = `<b>Geser tombol ke posisi yang kamu mau</b>
    <span class="muted sel-name">Pilih tombol</span>
    <input type="range" min="0.6" max="1.8" step="0.05" value="1" disabled>
    <button class="btn sm" data-a="reset">Reset</button><button class="btn sm pri" data-a="done">Selesai</button>`;
  game.ui.appendChild(panel);
  const range = panel.querySelector('input'), nm = panel.querySelector('.sel-name');
  const NAMES = { joy: 'Joystick', pass: 'Tombol OPER', shoot: 'Tombol TEMBAK', sprint: 'Tombol LARI' };
  C.setEditing(true, (k) => {
    if (!k) { range.disabled = true; nm.textContent = 'Pilih tombol'; return; }
    range.disabled = false; range.value = settings.layout[k].s; nm.textContent = NAMES[k] + ' — ukuran:';
  });
  range.addEventListener('input', () => { if (C.selected) C.setSize(C.selected, +range.value); });
  const done = () => { C.setEditing(false); C.show(false); panel.remove(); game.backHandler = null; onDone(); };
  panel.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'reset') { C.resetLayout(); C.select(null); }
    if (a.dataset.a === 'done') done();
  });
  game.backHandler = done;
}

export function showPause(game, onResume, onQuit) {
  const m = game.match;
  const render = () => {
    screen(game, `
      <div style="margin:auto;text-align:center" class="panel">
        <h1>Jeda</h1>
        <div class="scoreline" style="font-size:30px">${esc(m.cfg.home.short)} ${m.teams[0].score} - ${m.teams[1].score} ${esc(m.cfg.away.short)}</div>
        <div class="list" style="margin-top:10px;min-width:260px">
          <button class="mbtn pri" data-act="resume">Lanjutkan</button>
          <button class="mbtn" data-act="cam">Kamera: ${m.camMode === 'dekat' ? 'Dekat' : 'Siaran TV'}</button>
          <button class="mbtn" data-act="radar">Radar: ${m.showRadar ? 'Nyala' : 'Mati'}</button>
          <button class="mbtn" data-act="layout">Atur Tombol</button>
          <button class="mbtn" data-act="quit">Keluar Pertandingan</button>
        </div>
      </div>`, {
      resume: () => { closeScreen(); game.backHandler = null; onResume(); },
      back: () => { closeScreen(); game.backHandler = null; onResume(); },
      cam: () => { m.camMode = m.camMode === 'dekat' ? 'broadcast' : 'dekat'; render(); },
      radar: () => { m.showRadar = !m.showRadar; render(); },
      layout: () => showLayoutEditor(game, render),
      quit: () => confirmBox(game, 'Keluar? Hasil pertandingan ini tidak disimpan.', () => { closeScreen(); game.backHandler = null; onQuit(); }),
    }, 'full');
  };
  render();
}

export function showResult(game, m, res, onContinue) {
  const H = m.cfg.home, A = m.cfg.away;
  const s = res.stats;
  const sc = (i) => res.scorers.filter((x) => x.team === i).map((x) => `${esc(x.name)} ${x.min}'`).join('<br>') || '-';
  const row = (l, a, b) => `<tr><td><b>${a}</b></td><td class="muted">${l}</td><td><b>${b}</b></td></tr>`;
  let legend = '';
  if (res.legendRating !== undefined) legend = `<div class="panel" style="margin-top:8px;text-align:center">Rating kamu: <b style="font-size:24px">${res.legendRating.toFixed(1)}</b> &nbsp; <span class="muted">${res.legendNote || ''}</span></div>`;
  screen(game, `
    <h1 style="text-align:center">Pertandingan Selesai</h1>
    <div class="row" style="justify-content:center;gap:20px;margin-top:6px">
      <div style="text-align:center" class="big-badge">${badge(H, 54)}<div><b>${esc(H.name)}</b></div></div>
      <div class="scoreline">${res.hg} - ${res.ag}${res.pens ? `<div class="muted" style="font-size:14px">Penalti ${res.pens[0]} - ${res.pens[1]}</div>` : ''}</div>
      <div style="text-align:center" class="big-badge">${badge(A, 54)}<div><b>${esc(A.name)}</b></div></div>
    </div>
    <div class="cols" style="margin-top:8px">
      <div class="panel" style="text-align:right;font-size:13px">${sc(0)}</div>
      <div class="panel"><table class="tbl">
        ${row('Penguasaan bola %', s[0].poss, s[1].poss)}${row('Tembakan', s[0].shots, s[1].shots)}${row('Tepat sasaran', s[0].onTarget, s[1].onTarget)}
        ${row('Operan', s[0].passes, s[1].passes)}${row('Pelanggaran', s[0].fouls, s[1].fouls)}</table></div>
      <div class="panel" style="font-size:13px">${sc(1)}</div>
    </div>
    ${legend}
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn pri" data-act="ok">Lanjut ▶</button></div>`, {
    ok: onContinue, back: onContinue,
  }, 'full');
}
