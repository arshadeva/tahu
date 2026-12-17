// Helper UI sederhana berbasis DOM.
import { audio } from '../core/audio.js';
import { getTeam } from '../data/teams.js';

export const $ = (sel, root = document) => root.querySelector(sel);

let current = null;
/**
 * Tampilkan layar menu. handlers: { 'data-act value': fn(el, ev) }
 */
export function screen(game, html, handlers = {}, cls = '') {
  closeScreen();
  const el = document.createElement('div');
  el.className = 'screen ' + cls;
  el.innerHTML = html;
  game.ui.appendChild(el);
  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !el.contains(t)) return;
    audio.init(); audio.ui();
    const fn = handlers[t.dataset.act];
    if (fn) fn(t, e);
  });
  current = el;
  game.backHandler = handlers.back || null;
  return el;
}
export function closeScreen() { if (current) { current.remove(); current = null; } }

export function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

export function badge(t, size = 34) {
  const k = t.kit;
  return `<span class="badge" style="width:${size}px;height:${size}px;background:linear-gradient(135deg,${k.shirt} 0 55%,${k.shirt2 !== k.shirt ? k.shirt2 : k.shorts} 55% 100%)"><b>${esc(t.short)}</b></span>`;
}

export function teamName(id) { const t = getTeam(id); return t ? t.name : id; }

export function tableHtml(rows, highlight) {
  return `<table class="tbl"><tr><th>#</th><th class="l">Tim</th><th>M</th><th>M</th><th>S</th><th>K</th><th>SG</th><th>Poin</th></tr>${rows.map((r, i) => {
    const t = getTeam(r.id);
    return `<tr class="${r.id === highlight ? 'me' : ''}"><td>${i + 1}</td><td class="l">${badge(t, 20)} ${esc(t.name)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`;
  }).join('')}</table>`;
}

export function toast(game, msg, dur = 2200) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  game.ui.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, dur);
}

export function confirmBox(game, msg, onYes) {
  const d = document.createElement('div');
  d.className = 'modal';
  d.innerHTML = `<div class="panel"><p>${esc(msg)}</p><div class="row"><button class="btn" data-a="n">Batal</button><button class="btn pri" data-a="y">Ya</button></div></div>`;
  game.ui.appendChild(d);
  d.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]');
    if (!a) return;
    d.remove();
    if (a.dataset.a === 'y') onYes();
  });
}

export function statBar(label, v) {
  return `<div class="sbar"><span>${label}</span><i><b style="width:${v}%;background:${v >= 80 ? '#4ade80' : v >= 65 ? '#facc15' : '#f87171'}"></b></i><em>${v}</em></div>`;
}
