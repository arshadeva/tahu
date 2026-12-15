// Input keyboard/mouse + kontrol sentuh (joystick & tombol)
const keys = new Set();
const pressed = new Set(); // tekan sekali
export const input = {
  move: { x: 0, y: 0 }, run: false, camDX: 0, camDY: 0, touch: false,
  isDown: (c) => keys.has(c),
  take(name) { if (pressed.has(name)) { pressed.delete(name); return true; } return false; },
  clear() { pressed.clear(); keys.clear(); joy.x = joy.y = 0; },
};
const joy = { x: 0, y: 0, id: null };
let runToggle = false;

export function initInput(canvas, isTouch) {
  input.touch = isTouch;
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Enter') pressed.add('act');
    if (e.code === 'KeyF') pressed.add('car');
    if (e.code === 'Tab' || e.code === 'KeyP') { e.preventDefault(); pressed.add('phone'); }
    if (e.code === 'Escape') pressed.add('esc');
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // putar kamera: seret mouse / geser jari di separuh kanan layar
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.4) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    input.camDX += e.clientX - drag.x; input.camDY += e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = (e) => { if (drag && drag.id === e.pointerId) drag = null; };
  window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);

  if (!isTouch) return;
  const jz = document.getElementById('joy'), knob = document.getElementById('joy-knob');
  const R = () => jz.clientWidth / 2;
  const setJoy = (e) => {
    const r = jz.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy), max = R();
    if (m > max) { dx *= max / m; dy *= max / m; }
    joy.x = dx / max; joy.y = dy / max;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  jz.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; try { jz.setPointerCapture(e.pointerId); } catch {} setJoy(e); });
  jz.addEventListener('pointermove', (e) => { if (joy.id === e.pointerId) setJoy(e); });
  const jend = (e) => { if (joy.id === e.pointerId) { joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; } };
  jz.addEventListener('pointerup', jend); jz.addEventListener('pointercancel', jend);
  const btn = (id, name) => document.getElementById(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pressed.add(name); });
  btn('b-act', 'act'); btn('b-car', 'car'); btn('b-phone', 'phone');
  const rb = document.getElementById('b-run');
  rb.addEventListener('pointerdown', (e) => { e.preventDefault(); runToggle = !runToggle; rb.classList.toggle('on', runToggle); });
}

export function pollInput() {
  let x = 0, y = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  x += joy.x; y += joy.y;
  const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  input.move.x = x; input.move.y = y;
  input.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || runToggle || Math.hypot(joy.x, joy.y) > 0.95;
  input.brake = keys.has('Space');
}
