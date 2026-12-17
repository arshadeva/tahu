// Ukuran lapangan futsal standar (meter). X = panjang, Z = lebar, Y = atas.
export const F = {
  L: 40, W: 20, HL: 20, HW: 10,
  goalW: 3, goalHW: 1.5, goalH: 2, goalD: 1.0,
  penR: 6, penMark: 6, pen2Mark: 10, centerR: 3,
  ballR: 0.105,
};

/** Apakah titik (x,z) di dalam daerah penalti yang gawangnya di x = gx (±20)? */
export function inPenaltyArea(x, z, gx) {
  const dx = gx > 0 ? gx - x : x - gx; // jarak ke garis gawang, positif = di dalam lapangan
  if (dx < -0.3 || dx > F.penR) return false;
  const az = Math.abs(z), c = 1.58;
  if (az <= c) return true;
  const d = az - c;
  return d * d + dx * dx <= F.penR * F.penR;
}

/** Paksa posisi (Vector3) tetap di dalam daerah penalti gawang gx (kiper hanya boleh di area kiper). */
export function clampToPenaltyArea(pos, gx, margin = 0.15) {
  const s = gx > 0 ? 1 : -1;
  let dx = (gx - pos.x) * s; // jarak masuk dari garis gawang
  const R = F.penR - margin, c = 1.58;
  if (dx < -0.25) dx = -0.25;
  const az = Math.abs(pos.z), sz = pos.z < 0 ? -1 : 1;
  let ez = Math.max(0, az - c);
  const dd = Math.max(0, dx);
  const d = Math.hypot(ez, dd);
  if (d > R) { const k = R / d; ez *= k; dx = dd * k; }
  pos.x = gx - dx * s;
  pos.z = sz * (Math.min(az, c) + ez);
}
