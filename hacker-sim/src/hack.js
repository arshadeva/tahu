// NusaOS: layar monitor, kontrak White/Black Hat, terminal hacking & minigame
import { S, rp, rpShort, addKarma, addNews, rand, randi, pick, save } from './state.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const COMPANIES = ['Bank Nusaraya', 'Belanjaku.id', 'Ojek Kilat', 'Nusantel', 'Studio Game Garuda', 'Kopi Senja Group', 'Dinas Parkir Neo Batavia',
  'KriptoNesia Exchange', 'Sekolah Pelita Digital', 'Rajawali Air', 'Pabrik Robot Sinar', 'PinjamCepat', 'Toko Buku Aksara', 'Kurir Kilat Express', 'Hotel Bintang Senja'];
const DATA_KINDS = [
  ['Database pelanggan', 'customer_db.sql'], ['Email internal', 'mail_archive.pst'], ['Source code aplikasi', 'src_main.zip'],
  ['Data kartu member', 'members.csv'], ['Kunci dompet kripto', 'wallet_keys.dat'], ['Dokumen rahasia', 'rahasia_direksi.pdf'],
];
const BASE = [0, 2500000, 7000000, 18000000];
const ip = () => `${randi(11, 223)}.${randi(0, 255)}.${randi(0, 255)}.${randi(2, 254)}`;

// ---------- Pembuatan misi ----------
function exploitsFor(diff) {
  const all = [{ kind: 'crack', cmd: 'crack 22', label: 'Bobol password SSH (port 22)' },
    { kind: 'inject', cmd: 'inject 80', label: 'Suntik kode ke web (port 80)' },
    { kind: 'bypass', cmd: 'bypass fw', label: 'Tembus firewall' }];
  const sh = all.sort(() => Math.random() - 0.5).slice(0, Math.min(3, diff));
  return sh;
}
function makeJob(side, maxDiff) {
  const diff = Math.max(1, Math.min(maxDiff, Math.random() < 0.5 ? maxDiff : randi(1, maxDiff)));
  const company = pick(COMPANIES);
  const target = ip();
  const [dname, file] = pick(DATA_KINDS);
  const j = { id: Math.random().toString(36).slice(2, 8), side, diff, company, ip: target, file, dataName: `${dname} ${company}` };
  const ex = exploitsFor(diff);
  const scan = { kind: 'scan', cmd: `scan ${target}`, label: 'Pindai port target' };
  const ls = { kind: 'ls', cmd: 'ls', label: 'Lihat isi server' };
  const exit = { kind: 'exit', cmd: 'exit', label: 'Putus koneksi' };
  if (side === 'white') {
    j.type = pick(['pentest', 'pentest', 'bounty', 'trace']);
    if (j.type === 'pentest') {
      j.title = `Uji penetrasi resmi ${company}`;
      j.desc = `${company} menyewamu untuk menguji keamanan server mereka. Temukan celahnya lalu kirim laporan.`;
      j.reward = Math.round(BASE[diff] * rand(0.9, 1.2));
      j.steps = [scan, ...ex, ls, { kind: 'report', cmd: 'report', label: 'Kirim laporan celah' }, exit];
    } else if (j.type === 'bounty') {
      j.title = `Bug bounty: ${company}`;
      j.desc = `Program bug bounty resmi. Cari 1 celah dan laporkan untuk hadiah.`;
      j.reward = Math.round(BASE[diff] * rand(0.6, 0.8));
      j.steps = [scan, ex[0], { kind: 'report', cmd: 'report', label: 'Kirim laporan bug' }, exit];
    } else {
      const atk = ip();
      j.title = `Lacak peretas yang menyerang ${company}`;
      j.desc = `NB-CSIRT minta bantuan melacak black hat yang membobol ${company}. Ikuti jejaknya sampai ke servernya.`;
      j.reward = Math.round(BASE[diff] * rand(1.1, 1.35));
      j.ip = atk;
      j.steps = [{ kind: 'trace', cmd: `trace ${target}`, label: 'Telusuri log serangan' }, { kind: 'scan', cmd: `scan ${atk}`, label: 'Pindai server peretas' }, ...ex,
        { kind: 'report', cmd: 'report', label: 'Kirim bukti ke CSIRT' }, exit];
    }
  } else {
    j.type = pick(['steal', 'steal', 'deface']);
    const proxy = { kind: 'proxy', cmd: 'proxy 3', label: 'Samarkan jejak lewat 3 proxy' };
    const wipe = { kind: 'wipe', cmd: 'wipe logs', label: 'Hapus log jejakmu' };
    if (j.type === 'steal') {
      j.title = `Curi ${dname.toLowerCase()} ${company}`;
      j.desc = `Pembeli anonim mengincar data ini. Curi, lalu jual di Pasar Gelap.`;
      j.reward = Math.round(BASE[diff] * rand(1.6, 2.1)); // nilai data
      j.steps = [proxy, scan, ...ex, ls, { kind: 'download', cmd: `download ${file}`, label: `Unduh ${file}` }, wipe, exit];
    } else {
      j.title = `Rusak (deface) situs ${company}`;
      j.desc = `Klien gelap membayar untuk mempermalukan ${company}. Ganti halaman depan situs mereka.`;
      j.reward = Math.round(BASE[diff] * rand(1.2, 1.5));
      j.steps = [proxy, scan, ...ex, { kind: 'deface', cmd: 'deface index.html', label: 'Ganti halaman depan' }, wipe, exit];
    }
  }
  return j;
}
export function ensureJobs(force) {
  if (!S.jobs || force || S.jobDay !== S.day) {
    const m = S.up.tools;
    S.jobs = [];
    for (let i = 0; i < 4; i++) S.jobs.push(makeJob('white', m));
    for (let i = 0; i < 4; i++) S.jobs.push(makeJob('black', m));
    S.jobDay = S.day;
    S.market = rand(0.8, 1.35);
  }
}

// ---------- Minigame ----------
function mgShell(host, title, sub) {
  const el = document.createElement('div');
  el.className = 'mg';
  el.innerHTML = `<h3>${title}</h3><div class="sub">${sub}</div><div class="mg-body"></div>`;
  host.appendChild(el);
  return el;
}
function flash(el, good) { el.classList.remove('bad', 'good'); void el.offsetWidth; el.classList.add(good ? 'good' : 'bad'); }

// 1. Crack password: kunci karakter saat cocok
function mgCrack(host, diff, cpu, ctx) {
  return new Promise((resolve) => {
    const CH = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
    const len = 3 + diff;
    const pass = Array.from({ length: len }, () => CH[randi(0, CH.length - 1)]);
    const el = mgShell(host, 'CRACK PASSWORD SSH', 'Huruf di kotak kuning berputar. Tekan <b>KUNCI</b> (atau Spasi) tepat saat hurufnya sama dengan huruf kuning di atasnya.');
    const body = el.querySelector('.mg-body');
    body.innerHTML = `<div class="slots">${pass.map((c) => `<div class="slot"><div class="tgt">${c}</div><div class="val">?</div></div>`).join('')}</div>
      <div style="text-align:center;margin-top:14px"><button class="bigbtn">KUNCI</button></div>`;
    const slots = [...body.querySelectorAll('.slot')];
    let idx = 0, tick = 0, cycle = [], fails = 0;
    const mkCycle = () => { const s = new Set([pass[idx]]); while (s.size < 9) s.add(CH[randi(0, CH.length - 1)]); cycle = [...s].sort(() => Math.random() - 0.5); tick = 0; };
    mkCycle();
    const interval = Math.max(110, 230 - diff * 25 + cpu * 22);
    slots[0].classList.add('cur');
    const timer = setInterval(() => {
      tick = (tick + 1) % cycle.length;
      slots[idx].querySelector('.val').textContent = cycle[tick];
      ctx.sound('tick');
    }, interval);
    const press = () => {
      if (idx >= len) return;
      if (cycle[tick] === pass[idx]) {
        slots[idx].classList.remove('cur'); slots[idx].classList.add('done');
        slots[idx].querySelector('.val').textContent = pass[idx];
        ctx.sound('ok');
        idx++;
        flash(el, true);
        if (idx >= len) return finish(true);
        slots[idx].classList.add('cur'); mkCycle();
      } else {
        fails++; ctx.sound('err'); flash(el, false); ctx.onMistake(6);
        if (fails >= 4 + S.up.cpu) finish(false);
      }
    };
    const key = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); press(); } };
    body.querySelector('.bigbtn').addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
    document.addEventListener('keydown', key);
    ctx.registerAbort(() => finish(false));
    let done = false;
    function finish(ok) { if (done) return; done = true; clearInterval(timer); document.removeEventListener('keydown', key); setTimeout(() => { el.remove(); resolve(ok); }, ok ? 450 : 250); }
  });
}

// 2. Bypass firewall: lingkaran berputar, tekan saat celah di atas
function mgBypass(host, diff, cpu, ctx) {
  return new Promise((resolve) => {
    const el = mgShell(host, 'TEMBUS FIREWALL', 'Paket data (titik kuning) menunggu di atas. Tekan <b>TEMBUS</b> (Spasi) saat celah lingkaran tepat di bawah paket.');
    const body = el.querySelector('.mg-body');
    body.innerHTML = `<canvas width="240" height="240" style="width:min(240px,42vh);height:min(240px,42vh)"></canvas><div style="text-align:center"><button class="bigbtn">TEMBUS</button></div>`;
    const cv = body.querySelector('canvas'), g = cv.getContext('2d');
    const n = Math.min(4, 1 + diff);
    const rings = Array.from({ length: n }, (_, i) => ({ r: 100 - i * 20, a: Math.random() * 6.28, sp: (1.2 + diff * 0.35 + i * 0.25 - cpu * 0.12) * (i % 2 ? -1 : 1), gap: 0.62 + cpu * 0.07 - diff * 0.05 }));
    let cur = 0, fails = 0, done = false, last = performance.now(), raf;
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      g.clearRect(0, 0, 240, 240);
      rings.forEach((r, i) => {
        if (i < cur) return;
        r.a += r.sp * dt;
        g.lineWidth = 9; g.strokeStyle = i === cur ? '#ff4d4d' : '#5a1f1f';
        g.beginPath(); g.arc(120, 120, r.r, r.a + r.gap / 2, r.a - r.gap / 2 + Math.PI * 2); g.stroke();
      });
      const rr = cur < n ? rings[cur].r + 14 : 10;
      g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(120, 120 - rr, 7, 0, 7); g.fill();
      g.fillStyle = '#6dff9c'; g.beginPath(); g.arc(120, 120, 12, 0, 7); g.fill();
      if (!done) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const press = () => {
      if (done) return;
      const r = rings[cur];
      let diffA = Math.atan2(Math.sin(-Math.PI / 2 - r.a), Math.cos(-Math.PI / 2 - r.a));
      if (Math.abs(diffA) < r.gap / 2) {
        cur++; ctx.sound('ok'); flash(el, true);
        if (cur >= n) finish(true);
      } else {
        fails++; ctx.sound('err'); flash(el, false); ctx.onMistake(7);
        r.sp *= 1.1;
        if (fails >= 4 + S.up.cpu) finish(false);
      }
    };
    const key = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); press(); } };
    body.querySelector('.bigbtn').addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
    document.addEventListener('keydown', key);
    ctx.registerAbort(() => finish(false));
    function finish(ok) { if (done) return; done = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', key); setTimeout(() => { el.remove(); resolve(ok); }, 400); }
  });
}

// 3. Inject: ketuk kode hex sesuai urutan sebelum waktu habis
function mgInject(host, diff, cpu, ctx) {
  return new Promise((resolve) => {
    const HEX = ['1C', '55', '7A', 'BD', 'E9', 'FF', '0D', 'A3', '4F', 'C8', '92', '6E'];
    const len = 3 + diff;
    const seq = Array.from({ length: len }, () => pick(HEX));
    const el = mgShell(host, 'SUNTIK KODE (INJECTION)', 'Ketuk kode hex di grid sesuai <b>urutan</b> di atas sebelum waktu habis.');
    const body = el.querySelector('.mg-body');
    body.innerHTML = `<div class="seq">${seq.map((s) => `<span>${s}</span>`).join('')}</div><div class="timebar" style="margin:8px auto"><div></div></div><div class="grid"></div>`;
    const grid = body.querySelector('.grid'), bar = body.querySelector('.timebar div'), spans = [...body.querySelectorAll('.seq span')];
    let idx = 0, done = false;
    const total = (9 + cpu * 2.5 - diff) * 1000, start = performance.now();
    const fill = () => {
      const cells = [...seq.slice(idx)];
      while (cells.length < 16) cells.push(pick(HEX));
      cells.sort(() => Math.random() - 0.5);
      grid.innerHTML = cells.map((c) => `<button>${c}</button>`).join('');
    };
    fill();
    grid.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button'); if (!b || done) return;
      e.preventDefault();
      if (b.textContent === seq[idx]) {
        spans[idx].classList.add('got'); idx++; ctx.sound('ok');
        b.style.visibility = 'hidden';
        if (idx >= len) finish(true);
        else if (diff >= 3) fill();
      } else { ctx.sound('err'); flash(el, false); ctx.onMistake(5); }
    });
    const timer = setInterval(() => {
      const t = 1 - (performance.now() - start) / total;
      bar.style.width = Math.max(0, t * 100) + '%';
      if (t <= 0) finish(false);
    }, 50);
    ctx.registerAbort(() => finish(false));
    function finish(ok) { if (done) return; done = true; clearInterval(timer); setTimeout(() => { el.remove(); resolve(ok); }, 400); }
  });
}

// ---------- PC ----------
export class PC {
  constructor(game) {
    this.g = game;
    this.isOpen = false;
    this.session = null;
    this.app = 'term';
    this.termLines = [];
    $('pc-exit').addEventListener('click', () => this.tryClose());
  }
  open(loc) {
    this.loc = loc; // 'home' | 'warnet' | 'laptop'
    ensureJobs();
    this.isOpen = true;
    $('pc').classList.remove('hidden');
    $('pc-loc').textContent = { home: 'PC Rumah', warnet: 'Warnet Kilat (anonim)', laptop: 'Laptop (mobile)' }[loc];
    this.termLines = [];
    this.print(`NusaOS 3.1 — login sebagai ${S.alias}`, 'dim');
    this.print('Ketik "help" untuk bantuan. Ambil misi dari app KONTRAK (White Hat) atau DARKNET (Black Hat).', 'dim');
    this.openApp(S.tutorial < 2 ? 'kontrak' : 'term');
    if (S.tutorial < 2) { S.tutorial = 2; this.g.toast('Pilih misi: KONTRAK = jalur baik, DARKNET = jalur jahat', 'gold'); }
  }
  tryClose() {
    if (this.busy) return;
    if (this.session) {
      this.g.dialog('Batalkan hack?', 'Misi yang sedang jalan akan gagal.', [
        { label: 'Ya, cabut koneksi', fn: () => { this.fail('Koneksi diputus paksa.'); this.close(); } },
        { label: 'Lanjutkan hack', cls: 'close' }]);
      return;
    }
    this.close();
  }
  close() {
    this.isOpen = false;
    $('pc').classList.add('hidden');
    this.g.onPCClosed();
  }
  side() {
    const apps = [['term', '⌨', 'Terminal'], ['kontrak', '🛡', 'Kontrak'], ['darknet', '☠', 'DarkNet', 'dark'], ['data', '💾', 'Data'], ['berita', '📰', 'Berita']];
    $('pc-side').innerHTML = apps.map(([id, ic, n, cls]) => `<button class="app-btn ${cls || ''} ${this.app === id ? 'active' : ''}" data-app="${id}" ${this.session && id !== 'term' ? 'disabled' : ''}><span class="ic">${ic}</span>${n}</button>`).join('');
    $('pc-side').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.openApp(b.dataset.app)));
  }
  openApp(id) {
    this.app = id;
    this.side();
    const main = $('pc-main');
    main.className = 'os-main' + (id === 'darknet' ? ' dark' : '');
    if (id === 'term') return this.renderTerm();
    if (id === 'kontrak' || id === 'darknet') {
      const side = id === 'kontrak' ? 'white' : 'black';
      const jobs = S.jobs.filter((j) => j.side === side);
      const head = side === 'white'
        ? `<h2>🛡 Kontrak Resmi — White Hat</h2><p class="muted">Pekerjaan legal: uji keamanan & bug bounty. Aman dari polisi, karma naik.</p>`
        : `<h2>☠ DarkNet Market — Black Hat</h2><p class="muted">Bayaran besar, tapi ilegal: karma turun & polisi memburumu. Pasar hari ini: <b>${Math.round(S.market * 100)}%</b></p>`;
      let html = head + jobs.map((j) => `<div class="job ${side}"><div class="info"><b>${esc(j.title)}</b><br>${esc(j.desc)}<br>
        Tingkat: ${'★'.repeat(j.diff)}${'☆'.repeat(3 - j.diff)} · <span class="pay">${j.type === 'steal' ? 'Nilai data ±' : 'Bayaran '}${rpShort(j.reward)}</span></div>
        <button class="btn ${side === 'black' ? 'red' : ''}" data-job="${j.id}">Ambil</button></div>`).join('');
      if (!jobs.length) html += `<p class="muted">Tidak ada pekerjaan lagi hari ini. Tidur untuk ganti hari.</p>`;
      if (S.up.tools < 3) html += `<p class="muted">Beli Toolkit di Toko Elektronik untuk membuka misi bintang ${S.up.tools + 1}.</p>`;
      if (side === 'black' && S.inventory.length) {
        html += `<h2 style="margin-top:12px">Jual data cepat (60% harga, tanpa ketemu bandar)</h2>` + S.inventory.map((d, i) =>
          `<div class="job black"><div class="info"><b>${esc(d.name)}</b></div><span class="pay">${rpShort(d.value * 0.6 * S.market)}</span><button class="btn red" data-sell="${i}">Jual</button></div>`).join('');
      }
      main.innerHTML = html;
      main.querySelectorAll('[data-job]').forEach((b) => b.addEventListener('click', () => this.start(b.dataset.job)));
      main.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => {
        const d = S.inventory.splice(+b.dataset.sell, 1)[0];
        const v = Math.round(d.value * 0.6 * S.market);
        this.g.earn(v); this.g.toast(`Terjual ${d.name}: ${rp(v)}`, 'gold'); this.g.sound('cash');
        this.openApp('darknet');
      }));
      return;
    }
    if (id === 'data') {
      main.innerHTML = `<h2>💾 Data Curian</h2>` + (S.inventory.length ? S.inventory.map((d) => `<div class="job black"><div class="info"><b>${esc(d.name)}</b><br>Nilai pasar: ${rp(d.value * S.market)}</div></div>`).join('')
        : '<p class="muted">Kosong. (Data curian bisa dijual di Pasar Gelap atau diserahkan ke Kantor Siber.)</p>')
        + `<h2 style="margin-top:14px">Perangkat</h2><p>CPU lv ${S.up.cpu} · VPN lv ${S.up.vpn} · Toolkit lv ${S.up.tools}${S.up.laptop ? ' · Laptop ✔' : ''}</p>`;
      return;
    }
    if (id === 'berita') {
      main.innerHTML = `<h2>📰 Neo Batavia News</h2>` + S.news.map((n) => `<div class="job"><div class="info">${esc(n)}</div></div>`).join('');
    }
  }

  // ---------- Terminal ----------
  print(text, cls = '') { this.termLines.push([text, cls]); if (this.termLines.length > 200) this.termLines.shift(); this.flushTerm(); }
  flushTerm() {
    const out = document.querySelector('.term-out');
    if (!out) return;
    out.innerHTML = this.termLines.map(([t, c]) => `<div class="${c}">${esc(t)}</div>`).join('');
    out.scrollTop = out.scrollHeight;
  }
  renderTerm() {
    const main = $('pc-main');
    main.innerHTML = `<div class="term-wrap"><div class="term"><div class="term-out"></div>
      <div class="term-in"><span>${esc(S.alias.toLowerCase())}@nusa:~$</span><input id="term-input" autocomplete="off" autocapitalize="off" spellcheck="false" /></div></div>
      <div class="guide ${this.session && this.session.job.side === 'black' ? 'black' : ''}" id="guide"></div></div>`;
    this.flushTerm();
    const inp = $('term-input');
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { const v = inp.value; inp.value = ''; this.run(v); }
    });
    if (!this.g.touch) setTimeout(() => inp.focus(), 50);
    this.renderGuide();
  }
  renderGuide() {
    const gd = $('guide'); if (!gd) return;
    const s = this.session;
    if (!s) {
      gd.innerHTML = `<h3>Tidak ada misi aktif</h3><div class="hint">Buka app <b>KONTRAK</b> (White Hat) atau <b>DARKNET</b> (Black Hat) di kiri untuk mengambil pekerjaan.</div>
        <div class="chips"><button class="chip" data-c="help">help</button></div>`;
    } else {
      const j = s.job, st = j.steps[s.step];
      const alt = s.altCmd ? `<button class="chip alt" data-c="${s.altCmd}">${s.altCmd}</button><div class="muted" style="color:#ff8a8a">↑ ${s.altLabel}</div>` : '';
      gd.innerHTML = `<h3>${j.side === 'white' ? '🛡' : '☠'} ${esc(j.title)}</h3>
        <div class="muted">Target: ${j.ip}</div>
        <div>JEJAK TERLACAK</div><div class="trace"><div style="width:${s.trace}%"></div><span>${Math.floor(s.trace)}%</span></div>
        <ol class="steps">${j.steps.map((x, i) => `<li class="${i < s.step ? 'done' : i === s.step ? 'cur' : ''}">${i + 1}. ${esc(x.label)}</li>`).join('')}</ol>
        ${st ? `<div class="hint">LANGKAH ${s.step + 1}/${j.steps.length}: ketik perintah di bawah, atau ketuk tombolnya.</div>
        <div class="chips"><button class="chip" data-c="${st.cmd}">${st.cmd}</button></div>` : ''}${alt}`;
    }
    gd.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => this.run(b.dataset.c)));
    this.traceEl = gd.querySelector('.trace div');
    this.traceTxt = gd.querySelector('.trace span');
  }
  start(jobId) {
    const job = S.jobs.find((j) => j.id === jobId);
    if (!job) return;
    S.jobs.splice(S.jobs.indexOf(job), 1);
    this.session = { job, step: 0, trace: 0, proxy: false, wiped: false, betrayed: false, rateMul: 1 };
    this.termLines = [];
    this.print(`[MISI] ${job.title}`, 'warn');
    this.print(job.desc, 'dim');
    this.print('Ikuti LANGKAH di panel kanan. Jangan sampai JEJAK mencapai 100%!', 'warn');
    this.g.sound('ok');
    this.openApp('term');
  }
  update(dt) {
    const s = this.session;
    if (!s || this.ended) return;
    const j = s.job;
    let rate = (0.55 + j.diff * 0.35) * (1 - S.up.vpn * 0.17) * (s.proxy ? 0.6 : 1) * (j.side === 'white' ? 0.65 : 1) * s.rateMul;
    if (this.loc === 'warnet') rate *= 1.1;
    s.trace += rate * dt;
    if (this.traceEl) { this.traceEl.style.width = Math.min(100, s.trace) + '%'; this.traceTxt.textContent = Math.floor(s.trace) + '%'; }
    if (s.trace >= 100) this.traced();
  }
  mistake(n) { if (this.session) this.session.trace += n; }
  async run(raw) {
    const cmd = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!cmd || this.busy) return;
    this.print(`${S.alias.toLowerCase()}@nusa:~$ ${cmd}`, 'cmd');
    this.g.sound('key');
    const s = this.session;
    if (cmd === 'help') {
      this.print('Perintah: help, clear, whoami, status' + (s ? ', dan perintah di panel LANGKAH' : ''), 'dim');
      if (!s) this.print('Belum ada misi. Buka KONTRAK atau DARKNET.', 'warn');
      return;
    }
    if (cmd === 'clear') { this.termLines = []; this.flushTerm(); return; }
    if (cmd === 'whoami') { this.print(`${S.alias} — ${this.g.titleText()} — karma ${S.karma}`); return; }
    if (cmd === 'status') { this.print(`Uang ${rp(S.money)} | Rep White ${S.rep.white} | Rep Black ${S.rep.black} | Buronan ${Math.ceil(S.heat)}★`); return; }
    if (!s) { this.print('Perintah tidak dikenal / belum ada misi aktif.', 'err'); return; }
    if (s.altCmd && cmd === s.altCmd) return this.exec(s.altStep, true);
    const st = s.job.steps[s.step];
    if (st && cmd === st.cmd) return this.exec(st, false);
    this.print('Perintah salah atau belum waktunya. Lihat LANGKAH di kanan. (+3% jejak)', 'err');
    this.mistake(3); this.g.sound('err');
  }
  async lines(arr, ms = 260) { for (const [t, c] of arr) { if (this.ended) return; this.print(t, c); this.g.sound('tick'); await sleep(ms); } }
  async progress(label, secs, rateMul = 1) {
    const s = this.session; s.rateMul = rateMul;
    const steps = 20;
    this.print(label + ' [' + ' '.repeat(steps) + '] 0%');
    for (let i = 1; i <= steps; i++) {
      await sleep((secs * 1000) / steps);
      if (this.ended) return false;
      this.termLines[this.termLines.length - 1][0] = label + ' [' + '#'.repeat(i) + ' '.repeat(steps - i) + '] ' + Math.round((i / steps) * 100) + '%';
      this.flushTerm();
    }
    s.rateMul = 1;
    return true;
  }
  async exec(st, isAlt) {
    const s = this.session, j = s.job;
    this.busy = true;
    const host = $('pc-main');
    const ctx = { sound: (k) => this.g.sound(k), onMistake: (n) => this.mistake(n), registerAbort: (f) => { this.abortMg = f; } };
    let ok = true;
    const cpu = S.up.cpu + (this.loc === 'warnet' ? -0.5 : 0);
    try {
      switch (st.kind) {
        case 'proxy':
          await this.lines([['Merutekan koneksi...', 'dim'], [`hop 1 → ${ip()} (Reykjavik)`], [`hop 2 → ${ip()} (Lagos)`], [`hop 3 → ${ip()} (Montevideo)`], ['Proxy aktif. Laju jejak berkurang.', 'ok']], 320);
          s.proxy = true; break;
        case 'trace':
          await this.lines([['Membaca log serangan...', 'dim'], ['Jejak ditemukan melalui 2 proxy...', 'dim']]);
          ok = await mgInject(host, j.diff, cpu, ctx);
          if (ok) this.print(`Asal serangan: ${j.ip}`, 'ok');
          break;
        case 'scan': {
          const ports = [['22/tcp', 'ssh'], ['80/tcp', 'http'], ['443/tcp', 'firewall'], ['3306/tcp', 'database']];
          await this.lines([[`Memindai ${st.cmd.split(' ')[1]} ...`, 'dim'], ...ports.map(([p, n]) => [`  ${p.padEnd(9)} TERBUKA   ${n}`]), ['Pindai selesai. Celah ditemukan.', 'ok']], 380);
          break;
        }
        case 'crack': this.print('Menjalankan cracker...', 'dim'); ok = await mgCrack(host, j.diff, cpu, ctx); if (ok) this.print('Password ditemukan! Akses SSH didapat.', 'ok'); break;
        case 'inject': this.print('Menyiapkan payload...', 'dim'); ok = await mgInject(host, j.diff, cpu, ctx); if (ok) this.print('Kode tersuntik. Shell web aktif.', 'ok'); break;
        case 'bypass': this.print('Mencari celah firewall...', 'dim'); ok = await mgBypass(host, j.diff, cpu, ctx); if (ok) this.print('Firewall ditembus!', 'ok'); break;
        case 'ls':
          await this.lines([['total 5', 'dim'], ['drwx  backup/'], ['-rw-  config.yml'], [`-rw-  ${j.file}   ← DATA BERHARGA`, 'warn'], ['-rw-  access.log']], 200);
          if (j.side === 'white' && j.type === 'pentest') {
            s.altCmd = `download ${j.file}`; s.altLabel = 'Jalur Black Hat: curi data klien diam-diam (khianati klien, karma turun drastis)';
            s.altStep = { kind: 'betray', cmd: s.altCmd };
          }
          break;
        case 'download':
          ok = await this.progress(`Mengunduh ${j.file}`, 3 + j.diff * 1.6, 1.6);
          if (ok) this.print(`${j.file} tersimpan.`, 'ok');
          break;
        case 'deface':
          ok = await this.progress('Mengunggah halaman baru', 2 + j.diff, 1.4);
          if (ok) this.print(`Situs ${j.company} sekarang menampilkan logo "${S.alias}".`, 'ok');
          break;
        case 'wipe':
          ok = await this.progress('Menghapus log', 2.5, 0.5);
          if (ok) { s.wiped = true; this.print('Log bersih. Polisi akan lebih sulit melacakmu.', 'ok'); }
          break;
        case 'report':
          await this.lines([['Menyusun laporan kerentanan...', 'dim'], ['- Deskripsi celah ✔'], ['- Bukti (proof of concept) ✔'], ['- Saran perbaikan ✔'], ['Laporan terkirim ke klien.', 'ok']], 350);
          break;
        case 'betray':
          ok = await this.progress(`Mengunduh ${j.file} diam-diam`, 3 + j.diff * 1.5, 1.8);
          if (ok) {
            s.betrayed = true;
            this.print('Data klien dicuri. Kamu baru saja jadi Black Hat...', 'err');
            j.steps = [...j.steps.slice(0, s.step), { kind: 'exit', cmd: 'exit', label: 'Putus koneksi & kabur' }];
            s.step = j.steps.length - 1;
            s.altCmd = null;
            this.busy = false; this.renderGuide();
            return;
          }
          break;
        case 'exit':
          this.busy = false;
          return this.complete();
      }
    } finally { this.busy = false; this.abortMg = null; }
    if (this.ended) { this.ended = false; return; }
    if (!ok) {
      this.print('GAGAL! Ulangi perintahnya. (+10% jejak)', 'err');
      this.mistake(10); this.g.sound('err');
    } else {
      if (!isAlt) { s.step++; if (st.kind !== 'ls') s.altCmd = null; }
      this.g.sound('ok');
    }
    if (this.app === 'term') this.renderGuide();
  }
  traced() {
    const s = this.session; if (!s) return;
    this.ended = true;
    if (this.abortMg) this.abortMg();
    this.print('!!! KONEKSI TERLACAK — SISTEM KEAMANAN MENGUNCI AKSESMU !!!', 'err');
    this.g.sound('alarm');
    const j = s.job;
    if (j.side === 'black' || s.betrayed) {
      const heat = this.loc === 'warnet' ? 1.5 : 2.5;
      this.g.addHeat(heat);
      this.g.toast(`Kamu terlacak! Polisi siber mulai memburumu (${Math.ceil(S.heat)}★)`, 'bad');
      addNews(`Polisi memburu hacker yang mencoba membobol ${j.company}.`);
    } else {
      S.rep.white = Math.max(0, S.rep.white - 1);
      this.g.toast('Kontrak gagal: sistem deteksi klien menangkap aksimu.', 'bad');
    }
    this.session = null;
    setTimeout(() => { this.ended = false; if (this.isOpen) this.openApp('term'); }, 600);
  }
  fail(msg) {
    const s = this.session; if (!s) return;
    if (this.abortMg) this.abortMg();
    if ((s.job.side === 'black' || s.betrayed) && s.trace > 50) this.g.addHeat(1);
    this.g.toast(msg, 'bad');
    this.session = null;
  }
  complete() {
    const s = this.session, j = s.job;
    this.session = null;
    const warnet = this.loc === 'warnet';
    if (s.betrayed) {
      const v = Math.round(j.reward * 1.6);
      S.inventory.push({ name: j.dataName, value: v, from: j.company });
      addKarma(-25); S.rep.white = Math.max(0, S.rep.white - 3); S.rep.black += 2; S.stats.betray++;
      this.g.addHeat((s.wiped ? 1 : 2) * (warnet ? 0.5 : 1));
      this.g.toast(`Kamu mengkhianati ${j.company}! Data didapat (±${rpShort(v)}). Jual di Pasar Gelap.`, 'bad');
      addNews(`Data ${j.company} bocor setelah uji keamanan. Konsultan keamanan dicurigai.`);
      this.g.big('PENGKHIANAT', 'Karma turun drastis. Polisi mulai curiga.', '');
    } else if (j.side === 'white') {
      this.g.earn(j.reward);
      addKarma(5 + j.diff * 3); S.rep.white += j.diff; S.stats.white++;
      this.g.toast(`Misi sukses! +${rp(j.reward)}`, 'gold');
      addNews(j.type === 'trace' ? `NB-CSIRT berhasil melacak peretas yang menyerang ${j.company}.` : `${j.company} menambal celah keamanan berkat laporan hacker etis.`);
      this.g.big('MISI SUKSES', `+${rp(j.reward)} · Karma naik`, 'good');
    } else {
      const heat = (s.wiped ? 0.6 : 1.6) * (warnet ? 0.5 : 1) * (0.7 + j.diff * 0.3);
      if (j.type === 'steal') {
        S.inventory.push({ name: j.dataName, value: j.reward, from: j.company });
        this.g.toast(`Data dicuri! Jual di Pasar Gelap (G di peta) atau lewat DarkNet.`, 'gold');
        addNews(`${j.company} melaporkan kebocoran data. Pelaku masih misterius.`);
        this.g.big('DATA DICURI', `${j.dataName} masuk tas`, 'gold');
      } else {
        this.g.earn(j.reward);
        this.g.toast(`Situs ${j.company} rusak. Bayaran +${rp(j.reward)}`, 'gold');
        addNews(`Situs ${j.company} diretas! Halaman depan berisi pesan dari "${S.alias}".`);
        this.g.big('DEFACE SUKSES', `+${rp(j.reward)}`, 'gold');
      }
      addKarma(-(5 + j.diff * 4)); S.rep.black += j.diff; S.stats.black++;
      this.g.addHeat(heat);
      if (S.heat > 0) this.g.toast(`Status buronan: ${Math.ceil(S.heat)}★ — hati-hati keluar rumah!`, 'bad');
    }
    this.g.sound('win');
    save(this.g.playerPos());
    this.openApp(j.side === 'white' && !s.betrayed ? 'kontrak' : 'darknet');
  }
}
