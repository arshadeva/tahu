// HUD, notifikasi, dialog, peta mini & HP
import { S, rp, title } from './state.js';
import { N, ROADS, LIMIT, blockCenter, HALF_BLOCK, locations } from './world.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function toast(text, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = text;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 5000);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
}

let bigTimer;
export function big(t, sub, cls = '') {
  $('bigmsg-title').textContent = t; $('bigmsg-title').className = cls;
  $('bigmsg-sub').textContent = sub || '';
  $('bigmsg').classList.remove('hidden');
  clearTimeout(bigTimer);
  bigTimer = setTimeout(() => $('bigmsg').classList.add('hidden'), 2600);
}

export const dialogState = { open: false };
export function dialog(titleText, text, opts) {
  dialogState.open = true;
  $('dlg-title').textContent = titleText;
  $('dlg-text').textContent = text;
  const box = $('dlg-opts'); box.innerHTML = '';
  const all = [...opts];
  if (!all.some((o) => o.cls === 'close')) all.push({ label: 'Tutup', cls: 'close' });
  for (const o of all) {
    const b = document.createElement('button');
    b.textContent = o.label; if (o.cls) b.className = o.cls; b.disabled = !!o.disabled;
    b.addEventListener('click', () => { closeDialog(); if (o.fn) o.fn(); });
    box.appendChild(b);
  }
  $('dialog').classList.remove('hidden');
}
export function closeDialog() { dialogState.open = false; $('dialog').classList.add('hidden'); }

let lastTicker = '';
export function updateHUD(heatFlash) {
  $('hud-money').textContent = rp(S.money);
  $('hud-title').textContent = `${S.alias} · ${title()}`;
  $('karma-dot').style.left = `calc(${(S.karma + 100) / 2}% - 2px)`;
  const h = Math.floor(S.time / 60), m = Math.floor(S.time % 60);
  $('hud-time').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  $('hud-day').textContent = `Hari ${S.day}`;
  const stars = Math.ceil(S.heat - 0.001);
  $('hud-stars').innerHTML = Array.from({ length: 5 }, (_, i) => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
  $('hud-stars').classList.toggle('flash', !!heatFlash);
  const tk = S.news.slice(0, 4).join('   ◆   ');
  if (tk !== lastTicker) { lastTicker = tk; $('ticker-text').textContent = 'NB NEWS ◆ ' + tk; }
}

export function setObjective(t) { if ($('objective').textContent !== t) $('objective').textContent = t; }
export function setPrompt(t) {
  const p = $('prompt');
  if (!t) { p.classList.add('hidden'); return; }
  p.textContent = t; p.classList.remove('hidden');
}

// ---------- peta ----------
function drawMap(g, size, cx, cz, range, rot, player, police, full) {
  const sc = size / (range * 2);
  g.save();
  g.fillStyle = '#2a2e38'; g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2);
  if (!full) g.rotate(rot);
  g.scale(sc, sc);
  g.translate(-cx, -cz);
  g.fillStyle = '#121620';
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const bx = blockCenter(i), bz = blockCenter(j);
    g.fillRect(bx - HALF_BLOCK, bz - HALF_BLOCK, HALF_BLOCK * 2, HALF_BLOCK * 2);
  }
  for (const l of locations) {
    if (l.hideMap) continue;
    g.fillStyle = '#' + l.color.toString(16).padStart(6, '0');
    g.beginPath(); g.arc(l.x, l.z, (full ? 5 : 6) / sc * (full ? 0.9 : 0.5), 0, 7); g.fill();
    g.save(); g.translate(l.x, l.z); if (!full) g.rotate(-rot); g.scale(1 / sc, 1 / sc);
    g.fillStyle = '#000'; g.font = 'bold 9px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.icon, 0, 0.5);
    if (full) { g.fillStyle = '#fff'; g.font = '10px Arial'; g.fillText(l.name, 0, 13); }
    g.restore();
  }
  for (const p of police) {
    g.fillStyle = (performance.now() / 250) % 2 < 1 ? '#ff3b3b' : '#3b7bff';
    g.beginPath(); g.arc(p.mesh.position.x, p.mesh.position.z, 3 / sc, 0, 7); g.fill();
  }
  g.save(); g.translate(player.x, player.z); g.rotate(-player.yaw + Math.PI); g.scale(1 / sc, 1 / sc);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.restore();
}
export function drawMinimap(player, camYaw, police) {
  const c = $('minimap'), g = c.getContext('2d');
  drawMap(g, c.width, player.x, player.z, 55, camYaw, player, police, false);
}

// ---------- HP ----------
export class Phone {
  constructor(game) {
    this.g = game; this.isOpen = false; this.tab = 'map';
    $('phone-close').addEventListener('click', () => this.close());
  }
  open() { this.isOpen = true; $('phone').classList.remove('hidden'); this.render(); }
  close() { this.isOpen = false; $('phone').classList.add('hidden'); }
  render() {
    const tabs = [['map', '🗺 Peta'], ['stat', '👤 Status'], ['data', '💾 Data'], ['help', '❓ Bantuan'], ['save', '💽 Simpan']];
    if (S.up.laptop) tabs.splice(1, 0, ['laptop', '💻 Laptop']);
    $('phone-tabs').innerHTML = tabs.map(([id, n]) => `<button data-t="${id}" class="${this.tab === id ? 'active' : ''}">${n}</button>`).join('');
    $('phone-tabs').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.tab = b.dataset.t; this.render(); }));
    const c = $('phone-content');
    c.classList.toggle('map', this.tab === 'map');
    if (this.tab === 'map') {
      c.innerHTML = '<canvas id="bigmap" width="440" height="440" style="height:100%"></canvas>';
      const g = $('bigmap').getContext('2d');
      drawMap(g, 440, 0, 0, LIMIT, 0, this.g.playerInfo(), this.g.traffic.police, true);
    } else if (this.tab === 'stat') {
      const row = (a, b) => `<div class="stat-row"><span>${a}</span><b>${b}</b></div>`;
      c.innerHTML = row('Nama', esc(S.alias)) + row('Gelar', title()) + row('Karma', S.karma) + row('Uang', rp(S.money))
        + row('Reputasi White Hat', S.rep.white) + row('Reputasi Black Hat', S.rep.black) + row('Status buronan', Math.ceil(S.heat) + '★')
        + row('Misi White Hat', S.stats.white) + row('Misi Black Hat', S.stats.black) + row('Pengkhianatan', S.stats.betray)
        + row('Data dikembalikan', S.stats.returned) + row('Ditangkap', S.stats.busted) + row('Mobil dicuri', S.stats.cars) + row('Total penghasilan', rp(S.stats.earned))
        + row('Perangkat', `CPU ${S.up.cpu} · VPN ${S.up.vpn} · Toolkit ${S.up.tools}${S.up.laptop ? ' · Laptop' : ''}`);
    } else if (this.tab === 'data') {
      c.innerHTML = S.inventory.length ? S.inventory.map((d) => `<div class="p-item"><span>${esc(d.name)}</span><b>${rp(d.value * S.market)}</b></div>`).join('')
        + '<p>Jual ke <b style="color:#ff2b6a">Pasar Gelap (G)</b> atau serahkan ke <b style="color:#7cc4ff">Kantor Siber (K)</b> untuk menebus karma.</p>'
        : '<p>Tidak ada data curian.</p>';
    } else if (this.tab === 'laptop') {
      c.innerHTML = `<p>Laptop memungkinkan kamu hack dari mana saja.</p><button class="btn gold" id="open-laptop">Buka Laptop</button>`;
      $('open-laptop').addEventListener('click', () => { this.close(); this.g.openPC('laptop'); });
    } else if (this.tab === 'help') {
      c.innerHTML = `<p><b>Tujuan:</b> jadi hacker paling terkenal di Neo Batavia — baik atau jahat, terserah kamu.</p>
        <p>🟢 <b>R</b> Rumah: PC + kasur (tidur = ganti hari & simpan)<br>🟡 <b>W</b> Warnet: PC anonim (jejak polisi ½)<br>🔵 <b>T</b> Toko: upgrade CPU, VPN, Toolkit, Laptop<br>
        🔴 <b>G</b> Pasar Gelap: jual data curian<br>🔷 <b>K</b> Kantor Siber: serahkan data curian (tebus karma)<br>🚓 <b>P</b> Polisi: menyerahkan diri</p>
        <p><b>Hacking:</b> di layar monitor, ikuti LANGKAH di panel kanan. Ketik perintahnya atau ketuk tombol kuning. Selesaikan minigame. Jangan biarkan JEJAK sampai 100%.</p>
        <p><b>Buronan ★:</b> polisi mengejarmu. Kabur pakai mobil (F) atau sembunyi di dalam gedung sampai bintangnya hilang.</p>
        <p><b>Kontrol PC:</b> WASD, Shift lari, E aksi, F mobil (Spasi rem), Tab HP, seret mouse = kamera.</p>`;
    } else if (this.tab === 'save') {
      c.innerHTML = `<p>Simpan permainan ke perangkat ini.</p><button class="btn gold" id="do-save">Simpan sekarang</button>
        <p style="margin-top:16px">Kualitas grafis: <b>${this.g.lowSpec ? 'Ringan' : 'Tinggi'}</b> (otomatis)</p>
        <button class="btn red" id="do-menu">Keluar ke menu</button>`;
      $('do-save').addEventListener('click', () => { this.g.saveGame(); toast('Permainan disimpan', 'info'); });
      $('do-menu').addEventListener('click', () => { this.g.saveGame(); location.reload(); });
    }
  }
}
