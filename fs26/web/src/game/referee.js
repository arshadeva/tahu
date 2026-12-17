// Wasit futsal: dua wasit bergerak di luar garis samping mengikuti bola dan memberi isyarat.
import { Player } from './player.js';
import { F } from '../world/field.js';
import { SKIN_TONES, HAIR_COLORS, clamp } from '../world/humanoid.js';

const REF_KIT = { shirt: '#f2d21b', shirt2: '#111111', shorts: '#111111', socks: '#111111' };

export class Referee extends Player {
  /** sideZ: +1 = sisi dekat kamera, -1 = sisi jauh. idx 0 = wasit utama */
  constructor(scene, sideZ, idx) {
    const data = {
      name: idx === 0 ? 'Wasit' : 'Wasit 2', num: 0,
      st: { pac: 55 },
      skin: SKIN_TONES[idx === 0 ? 2 : 3], hair: HAIR_COLORS[0], hairStyle: idx === 0 ? 0 : 2, height: 1,
    };
    super(scene, { idx: -1, side: 0, players: [] }, data, 'REF', 0, REF_KIT);
    this.idx = idx;
    this.sideZ = sideZ;
    this.isRef = true;
    this.setPos(idx === 0 ? -2 : 2, sideZ * (F.HW + 0.75), sideZ > 0 ? Math.PI : 0);
  }
  /** extra 0 = tangan ke atas, ±1 = menunjuk ke kiri/kanan wasit */
  signal(extra) {
    if (this.action && this.action.type === 'signal') return;
    this.play('signal', { extra, dur: 1.5 });
  }
  update(dt, m) {
    const b = m.ball;
    // tiap wasit mengawasi setengah lapangan berbeda (diagonal), mengikuti bola di sepanjang garis samping
    const bias = (this.idx === 0 ? -1 : 1) * 2.5;
    let tx = clamp(b.pos.x + bias, -F.HL + 1, F.HL - 1);
    if (m.state === 'goal' || m.state === 'halftime' || m.state === 'intro') tx = this.idx === 0 ? -1.5 : 1.5;
    const tz = this.sideZ * (F.HW + 0.75);
    const d = Math.abs(tx - this.pos.x);
    const sp = d > 6 ? this.sprintSpeed * 0.85 : d > 2 ? this.jogSpeed * 0.8 : 2.2;
    this.moveTo(tx, tz, sp, 0.6);
    this.look(b.pos.x, b.pos.z);
    super.update(dt, b);
  }
}
