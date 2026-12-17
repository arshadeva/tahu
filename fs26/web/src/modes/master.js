// Master League: mulai dengan skuad lemah di Divisi 2, kumpulkan Poin ML, rekrut bintang, promosi ke Divisi 1.
import { openClubMode } from './clubmode.js';
import { CLUBS, CLUBS_D2, getTeam, registerTeam, makeSquad, setSquad } from '../data/teams.js';
import { newLeague } from './league.js';
import { screen, esc } from '../ui/ui.js';
import { showHome } from '../ui/menus.js';
import { load } from '../core/storage.js';

function ensureTeam(st) {
  if (!getTeam('mlu')) {
    registerTeam({ id: 'mlu', name: st ? st.name : 'FS United', short: 'FSU', kit: { shirt: '#ffffff', shirt2: '#111111', shorts: '#111111', socks: '#ffffff' }, rating: 55, style: 'id', skins: [0, 1, 2, 3, 4], national: false, players: makeSquad('ml-default', 'id', 53, [1, 2, 3, 4], 10) });
  } else if (st && st.name) getTeam('mlu').name = st.name;
}

const ids = (st) => (st.div === 1 ? ['mlu', ...CLUBS.slice(0, 9).map((c) => c[0])] : ['mlu', ...CLUBS_D2.map((c) => c[0])]);

const CFG = {
  key: 'ml', title: 'Master League', unit: 'Poin ML',
  prize: { win: 45000, draw: 18000, loss: 6000 },
  leagueIds: (st) => ids(st),
  marketRange: (st) => (st.div === 1 ? [66, 90] : [55, 80]),
  divName: (st) => (st.div === 1 ? 'Divisi 1' : 'Divisi 2'),
  start(game, done) {
    screen(game, `<div class="top"><div class="back" data-act="back">‹</div><h1>Master League</h1></div>
      <div class="panel" style="max-width:520px">
        <p>Kamu mengambil alih klub baru dengan pemain-pemain biasa di <b>Divisi 2</b>. Menang untuk dapat <b>Poin ML</b>, rekrut pemain bintang di bursa transfer, finis 2 besar untuk <b>promosi</b> ke Divisi 1, lalu jadi juara!</p>
        <div class="set-row"><span>Nama klub</span><input type="text" maxlength="18" value="FS United" data-name></div>
        <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn pri" data-act="go">Mulai ▶</button></div>
      </div>`, {
      back: () => showHome(game),
      go: () => {
        const name = (document.querySelector('[data-name]').value || 'FS United').trim().slice(0, 18) || 'FS United';
        const st = { club: 'mlu', name, div: 2, season: 1, budget: 120000, trophies: [] };
        ensureTeam(st);
        st.league = newLeague(ids(st));
        done(st);
      },
    }, 'full');
  },
  onSeasonEnd(st, pos) {
    if (st.div === 2 && pos <= 2) { st.div = 1; st.budget += 250000; return 'PROMOSI ke Divisi 1! Bonus 250 rb Poin ML.'; }
    if (st.div === 1 && pos >= 9) { st.div = 2; return 'Degradasi ke Divisi 2. Bangkit lagi!'; }
    if (st.div === 1 && pos === 1) { st.budget += 400000; return 'Juara Divisi 1! Bonus 400 rb Poin ML.'; }
    return st.div === 2 ? 'Gagal promosi. Perkuat tim dan coba lagi.' : 'Bertahan di Divisi 1.';
  },
};

export function openMaster(game) {
  const st = load('ml', null);
  ensureTeam(st);
  if (st && st.squad) setSquad('mlu', st.squad);
  void esc;
  openClubMode(game, CFG);
}
