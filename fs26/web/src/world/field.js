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
