// HUD pertandingan (DOM ringan)
import { F } from '../world/field.js';

export class Hud {
  constructor(parent, home, away, kits) {
    const el = document.createElement('div');
    el.className = 'hud';
    el.innerHTML = `
      <div class="sb">
        <span class="kit" style="background:${kits[0].shirt}"></span><span class="tn">${home.short}</span>
        <b class="sc">0 - 0</b>
        <span class="tn">${away.short}</span><span class="kit" style="background:${kits[1].shirt}"></span>
        <span class="clk">00:00</span><span class="hf">B1</span>
      </div>
      <div class="fl">Pelanggaran <b class="f0">0</b> | <b class="f1">0</b></div>
      <button class="pause-btn">❚❚</button>
      <div class="banner"></div>
      <div class="sub"></div>
      <div class="power"><i></i></div>
      <div class="pname"></div>
      <canvas class="radar" width="150" height="76"></canvas>`;
    parent.appendChild(el);
    this.el = el;
    this.q = (s) => el.querySelector(s);
    this.sc = this.q('.sc'); this.clk = this.q('.clk'); this.hf = this.q('.hf');
    this.f0 = this.q('.f0'); this.f1 = this.q('.f1');
    this.banner = this.q('.banner'); this.sub = this.q('.sub');
    this.power = this.q('.power'); this.powerI = this.q('.power i');
    this.pname = this.q('.pname');
    this.radar = this.q('.radar'); this.rctx = this.radar.getContext('2d');
    this.kits = kits;
    this.bannerT = 0; this.radarT = 0;
    this._last = {};
  }
  set(k, el, v) { if (this._last[k] !== v) { this._last[k] = v; el.textContent = v; } }
  update(m, dt) {
    this.set('sc', this.sc, `${m.teams[0].score} - ${m.teams[1].score}`);
    const c = Math.min(m.clock, 1200), mm = Math.floor(c / 60), ss = Math.floor(c % 60);
    this.set('clk', this.clk, `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`);
    this.set('hf', this.hf, m.state === 'shootout' ? 'ADU PENALTI' : m.half === 1 ? 'B1' : 'B2');
    this.set('f0', this.f0, String(m.teams[0].fouls));
    this.set('f1', this.f1, String(m.teams[1].fouls));
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.banner.classList.remove('show'); }
    this.radarT -= dt;
    if (this.radarT <= 0 && m.showRadar) { this.radarT = 0.1; this.drawRadar(m); }
    this.radar.style.display = m.showRadar ? '' : 'none';
  }
  showBanner(text, dur = 2, big = false) {
    this.banner.textContent = text;
    this.banner.classList.toggle('big', big);
    this.banner.classList.remove('show'); void this.banner.offsetWidth; this.banner.classList.add('show');
    this.bannerT = dur;
  }
  setSub(t) { if (this._last.sub !== t) { this._last.sub = t; this.sub.textContent = t; this.sub.style.display = t ? '' : 'none'; } }
  setPower(v) {
    if (v <= 0) { if (this._last.pw !== 0) { this.power.style.display = 'none'; this._last.pw = 0; } return; }
    this.power.style.display = '';
    this._last.pw = v;
    this.powerI.style.width = Math.round(v * 100) + '%';
    this.powerI.style.background = v > 0.9 ? '#ff4040' : v > 0.6 ? '#ffd23f' : '#fff';
  }
  setName(t) { this.set('pn', this.pname, t); }
  drawRadar(m) {
    const g = this.rctx, W = 150, H = 76;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,25,70,0.55)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1;
    g.strokeRect(3.5, 3.5, W - 7, H - 7);
    g.beginPath(); g.moveTo(W / 2, 3); g.lineTo(W / 2, H - 3); g.stroke();
    const X = (x) => 4 + ((x + F.HL) / F.L) * (W - 8), Z = (z) => 4 + ((z + F.HW) / F.W) * (H - 8);
    for (const t of m.teams) {
      for (const p of t.players) {
        g.fillStyle = p === m.controlled ? '#ffffff' : this.kits[t.idx].shirt;
        g.beginPath(); g.arc(X(p.pos.x), Z(p.pos.z), p === m.controlled ? 3.6 : 2.8, 0, Math.PI * 2); g.fill();
        if (p === m.controlled) { g.strokeStyle = '#000'; g.stroke(); }
      }
    }
    g.fillStyle = '#ffeb3b';
    g.beginPath(); g.arc(X(m.ball.pos.x), Z(m.ball.pos.z), 2.2, 0, Math.PI * 2); g.fill();
  }
  dispose() { this.el.remove(); }
}
