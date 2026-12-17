// Mode Karier: pilih klub Liga Futsal Nusantara, kelola skuad & transfer, kejar gelar.
import { openClubMode, chooseTeam } from './clubmode.js';
import { allClubIds, getTeam } from '../data/teams.js';
import { newLeague } from './league.js';
import { showHome } from '../ui/menus.js';

const CFG = {
  key: 'career', title: 'Mode Karier', unit: 'Dana Klub',
  prize: { win: 90000, draw: 35000, loss: 10000 },
  leagueIds: () => allClubIds(),
  marketRange: () => [64, 88],
  divName: () => 'Liga Futsal Nusantara',
  start(game, done) {
    chooseTeam(game, 'Pilih Klub', allClubIds(), (id) => {
      const t = getTeam(id);
      done({ club: id, season: 1, league: newLeague(allClubIds()), budget: 400000 + (85 - t.rating) * 40000, trophies: [] });
    }, () => showHome(game));
  },
  onSeasonEnd: (st, pos) => (pos <= 3 ? 'Musim yang hebat! Dewan klub puas.' : pos >= 10 ? 'Musim berat. Perkuat skuad di bursa transfer.' : 'Musim cukup baik.'),
};

export function openCareer(game) { openClubMode(game, CFG); }
