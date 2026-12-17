// AI tim futsal: formasi 1-2-1 (Fixo, 2 Ala, Pivo), pressing, marking, operan, tembakan, kiper.
import { F, inPenaltyArea } from '../world/field.js';
import { clamp } from '../world/humanoid.js';

const tmp = { x: 0, z: 0 };

export function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, wx = px - ax, wz = pz - az;
  const L = vx * vx + vz * vz;
  let t = L > 0 ? (wx * vx + wz * vz) / L : 0;
  t = clamp(t, 0, 1);
  const cx = ax + vx * t - px, cz = az + vz * t - pz;
  return Math.hypot(cx, cz);
}

export function intercept(p, ball, maxT = 3) {
  let bp = null;
  for (let t = 0.05; t <= maxT; t += 0.1) {
    bp = ball.predict(t, bp || undefined);
    const d = Math.hypot(bp.x - p.pos.x, bp.z - p.pos.z) - 0.45;
    if (d <= p.sprintSpeed * t * 0.85 + 0.15) { tmp.x = bp.x; tmp.z = bp.z; return t; }
  }
  tmp.x = bp.x; tmp.z = bp.z;
  return maxT + 1;
}

function clampField(x, z) {
  tmp.x = clamp(x, -F.HL + 0.6, F.HL - 0.6);
  tmp.z = clamp(z, -F.HW + 0.5, F.HW - 0.5);
  return tmp;
}

/** Posisi formasi di "kerangka tim" (tim selalu menyerang ke +x), dikonversi ke dunia. */
function slotPos(m, p, attacking) {
  const s = p.team.side;
  const bT = m.ball.pos.x * s, bZ = m.ball.pos.z;
  let x, z;
  const slot = p.slot;
  if (attacking) {
    if (slot === 1) { x = clamp(bT - 7.5, -14, 6); z = bZ * 0.25; }
    else if (slot === 2) { x = clamp(bT + 0.5, -10, 15); z = -6.3 + bZ * 0.2; }
    else if (slot === 3) { x = clamp(bT + 0.5, -10, 15); z = 6.3 + bZ * 0.2; }
    else { x = clamp(bT + 6.5, -2, 16.5); z = -bZ * 0.3; }
    // lari tanpa bola untuk mencari ruang
    if (p.runOn > 0) { x += 5; z *= 0.6; }
    z += Math.sin(m.time * 0.6 + slot * 2) * 1.3;
  } else {
    const line = clamp(bT - 2.5, -15.5, 4);
    if (slot === 1) { x = line - 3.5; z = bZ * 0.5; }
    else if (slot === 2) { x = line; z = -3.8 + bZ * 0.45; }
    else if (slot === 3) { x = line; z = 3.8 + bZ * 0.45; }
    else { x = line + 4.5; z = bZ * 0.5; }
  }
  return clampField(x * s, z);
}

export function updateTeamAI(m, team, dt) {
  const ball = m.ball;
  const owner = ball.owner || ball.held;
  const opp = m.teams[1 - team.idx];
  const looseBall = !owner;
  const attacking = owner ? owner.team === team : (ball.lastTouchTeam === team.idx && ball.speed > 4);
  const inRestart = m.state === 'restart';
  const gk = team.players[0];
  // ----- tentukan pengejar bola lepas -----
  let chaser = null, chaserT = 99, chX = 0, chZ = 0;
  if (looseBall) {
    for (const p of team.players) {
      if (p.isGK && !inPenaltyArea(ball.pos.x, ball.pos.z, -team.side * F.HL)) continue;
      if (p.stun > 0) continue;
      let t = intercept(p, ball);
      if (p.expectPass > 0) t -= 0.6; // penerima operan diutamakan
      if (t < chaserT) { chaserT = t; chaser = p; chX = tmp.x; chZ = tmp.z; }
    }
  }
  // ----- penekan & penjaga saat bertahan -----
  let presser = null, cover = null;
  if (owner && owner.team !== team) {
    let d1 = 1e9, d2 = 1e9;
    for (const p of team.players) {
      if (p.isGK) continue;
      const d = Math.hypot(p.pos.x - owner.pos.x, p.pos.z - owner.pos.z);
      if (d < d1) { d2 = d1; cover = presser; d1 = d; presser = p; } else if (d < d2) { d2 = d; cover = p; }
    }
  }
  const diff = m.difficulty;
  for (const p of team.players) {
    if (p === m.controlled || p.busy) continue;
    if (inRestart && m.rs && m.rs.taker === p) continue;
    p.runT -= dt; p.runOn -= dt;
    if (p.runT < 0) { p.runT = 3 + Math.random() * 4; if (attacking && (p.slot >= 2)) p.runOn = 1.5; }
    if (p.isGK) { gkAI(m, p, dt); continue; }
    if (owner === p) { carrierAI(m, p, dt); continue; }
    // pengejar bola lepas
    if (!inRestart && p === chaser) {
      p.moveTo(chX, chZ, p.sprintSpeed, 0.05);
      continue;
    }
    if (!inRestart && presser === p) {
      // berdiri di antara bola & gawang sendiri lalu rebut
      const gx = -team.side * F.HL;
      const ox = owner.pos.x, oz = owner.pos.z;
      const dgx = gx - ox, dgz = -oz, dl = Math.hypot(dgx, dgz) || 1;
      const tx = ox + (dgx / dl) * 0.9, tz = oz + (dgz / dl) * 0.9;
      const d = Math.hypot(p.pos.x - ox, p.pos.z - oz);
      p.moveTo(tx, tz, d > 3 ? p.sprintSpeed : p.jogSpeed * 0.9, 0.1);
      p.look(ox, oz);
      // percobaan merebut
      const tackleRate = [0.9, 1.5, 2.2][diff] * (0.6 + p.st.def / 150);
      if (d < 1.25 && p.tackleCd <= 0 && Math.random() < tackleRate * dt) {
        m.tryTackle(p);
        p.tackleCd = 1.2 + Math.random() * 1.2 - diff * 0.25;
      }
      continue;
    }
    let sp = slotPos(m, p, attacking);
    let tx = sp.x, tz = sp.z;
    if (!attacking && owner && owner.team !== team && p === cover) {
      // cover: di belakang penekan, menutup jalur ke gawang
      const gx = -team.side * F.HL;
      tx = owner.pos.x + (gx - owner.pos.x) * 0.3; tz = owner.pos.z * 0.6;
    } else if (!attacking) {
      // marking lawan terdekat ke slot (posisi di sisi gawang)
      let best = null, bd = 1e9;
      for (const o of opp.players) {
        if (o.isGK || o === owner) continue;
        const d = Math.hypot(o.pos.x - tx, o.pos.z - tz);
        if (d < bd) { bd = d; best = o; }
      }
      if (best && bd < 7) {
        const gx = -team.side * F.HL;
        const dgx = gx - best.pos.x, dgz = -best.pos.z, dl = Math.hypot(dgx, dgz) || 1;
        tx = (tx + best.pos.x + (dgx / dl) * 1.6) * 0.5; tz = (tz + best.pos.z + (dgz / dl) * 1.6) * 0.5;
      }
    }
    // penerima operan: jemput bola
    if (p.expectPass > 0 && looseBall) {
      intercept(p, ball, 2.5); tx = tmp.x; tz = tmp.z;
      p.moveTo(tx, tz, p.sprintSpeed, 0.05);
      continue;
    }
    // kick off: semua pemain di setengah lapangan sendiri, lawan di luar lingkaran tengah
    if (inRestart && m.rs && m.rs.type === 'kickoff' && m.rs.phase !== 'go') {
      const s = team.side;
      if (tx * s > -0.8) tx = -0.8 * s;
      if (m.rs.team !== team.idx && Math.hypot(tx, tz) < 3.6) tx = -s * Math.sqrt(Math.max(0, 3.6 * 3.6 - tz * tz));
    } else
    // jaga jarak 5m saat bola mati (aturan futsal)
    if (inRestart && m.rs && m.rs.team !== team.idx && m.rs.phase !== 'go') {
      const sx = m.rs.spot.x, sz = m.rs.spot.z;
      const dx = tx - sx, dz = tz - sz, d = Math.hypot(dx, dz);
      const need = m.rs.type === 'goalclear' ? 0 : 5.2;
      if (d < need) { const k = need / (d || 1); tx = sx + dx * k; tz = sz + dz * k; if (d < 0.01) { tx = sx - team.side * need; } }
      if (m.rs.type === 'goalclear' && inPenaltyArea(tx, tz, m.rs.spot.x > 0 ? F.HL : -F.HL)) tx -= Math.sign(m.rs.spot.x) * 3;
    }
    const cl = clampField(tx, tz);
    const far = Math.hypot(p.pos.x - cl.x, p.pos.z - cl.z);
    p.moveTo(cl.x, cl.z, far > 6 ? p.sprintSpeed * 0.92 : far > 2 ? p.jogSpeed : p.jogSpeed * 0.6, 0.5);
    p.look(ball.pos.x, ball.pos.z);
  }
}

function carrierAI(m, p, dt) {
  const team = p.team, s = team.side;
  const gx = s * F.HL;
  const opp = m.teams[1 - team.idx];
  p.decisionT -= dt;
  p.hold = (p.hold || 0) + dt;
  // tekanan lawan
  let pressure = 99, presser = null;
  for (const o of opp.players) {
    const d = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z);
    if (d < pressure) { pressure = d; presser = o; }
  }
  const dGoal = Math.hypot(gx - p.pos.x, p.pos.z);
  if (p.decisionT <= 0) {
    p.decisionT = 0.22 + Math.random() * 0.25 + (2 - m.difficulty) * 0.06;
    // ---- tembak? ----
    if (dGoal < 13.5 && Math.abs(p.pos.z) < 8.5 && (p.pos.x * s) > 4) {
      let block = 0;
      for (const o of opp.players) {
        if (o.isGK) continue;
        if (distToSegment(o.pos.x, o.pos.z, p.pos.x, p.pos.z, gx, 0) < 0.8 && (o.pos.x - p.pos.x) * s > 0) block++;
      }
      const angle = Math.abs(p.pos.z) / Math.max(1, Math.abs(gx - p.pos.x));
      let q = (13.5 - dGoal) / 13.5 + (block === 0 ? 0.35 : -0.25 * block) - angle * 0.25 + p.st.sho / 400;
      if (dGoal < 7) q += 0.3;
      if (q > 0.55 + Math.random() * 0.35) {
        const gkp = opp.players[0];
        // incar sisi jauh dari kiper
        const side = gkp.pos.z > 0 ? -1 : 1;
        const aim = side * (0.6 + Math.random() * 0.65);
        const power = 0.55 + Math.random() * 0.4;
        m.doShoot(p, aim, power);
        p.hold = 0;
        return;
      }
    }
    // ---- operan? ----
    let best = null, bestS = -99, bestLob = false;
    for (const mt of team.players) {
      if (mt === p) continue;
      const dx = mt.pos.x - p.pos.x, dz = mt.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d < 2.5 || d > 24) continue;
      let lane = 99, space = 99;
      for (const o of opp.players) {
        const l = distToSegment(o.pos.x, o.pos.z, p.pos.x, p.pos.z, mt.pos.x, mt.pos.z);
        if (l < lane) lane = l;
        const sd = Math.hypot(o.pos.x - mt.pos.x, o.pos.z - mt.pos.z);
        if (sd < space) space = sd;
      }
      const prog = dx * s;
      let sc = prog * 0.3 + Math.min(space, 5) * 0.55 + Math.min(lane, 3) * 0.6 - d * 0.04;
      if (mt.isGK) sc -= pressure < 1.5 && prog < -6 ? 0 : 4;
      if (mt.isLegend) sc += m.legendRequest > m.time ? 3.5 : 0.9;
      let lob = false;
      if (lane < 0.9) { if (d > 7 && Math.random() < 0.35) { lob = true; sc -= 0.8; } else continue; }
      if (sc > bestS) { bestS = sc; best = mt; bestLob = lob; }
    }
    const fwdSpace = spaceAhead(m, p);
    const dribbleS = Math.min(pressure, 3) * 0.8 + fwdSpace * 0.35 + (dGoal < 11 ? 0.8 : 0) - p.hold * 0.5 + p.st.dri / 120;
    const wantPass = best && (bestS + Math.random() * 0.8 > dribbleS + 0.6 || pressure < 1.1 && bestS > 0 || p.hold > 3.2 || (m.legendRequest > m.time && best.isLegend));
    if (wantPass) {
      m.doPass(p, best, bestLob ? 'lob' : 'ground');
      p.hold = 0;
      return;
    }
    // ---- skill saat ditekan ----
    if (pressure < 1.4 && presser && (p.skillCd || 0) < m.time && Math.random() < p.st.dri / 260) {
      m.doSkill(p, presser);
      p.skillCd = m.time + 2.5;
    }
    // arah giring: ke gawang menghindari lawan di depan
    let dx = gx - p.pos.x, dz = -p.pos.z * 0.6;
    const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    let ax = 0, az = 0;
    for (const o of opp.players) {
      const ox = o.pos.x - p.pos.x, oz = o.pos.z - p.pos.z, od = Math.hypot(ox, oz);
      if (od < 4 && od > 0.01 && (ox * dx + oz * dz) > -0.5) {
        const w = (4 - od) / 4;
        ax -= (ox / od) * w * 1.6; az -= (oz / od) * w * 1.6;
      }
    }
    p.dribDir = { x: dx + ax, z: dz + az };
  }
  const dd = p.dribDir || { x: s, z: 0 };
  // jangan keluar lapangan
  let ddx = dd.x, ddz = dd.z;
  if (p.pos.z > F.HW - 1.5 && ddz > 0) ddz = -0.3;
  if (p.pos.z < -F.HW + 1.5 && ddz < 0) ddz = 0.3;
  if (Math.abs(p.pos.x) > F.HL - 1.5 && Math.sign(ddx) === Math.sign(p.pos.x)) ddx *= -0.2;
  const sp = pressure > 4 && spaceAhead(m, p) > 4 ? p.sprintSpeed * 0.92 : p.jogSpeed * 0.95;
  p.moveDir(ddx, ddz, sp);
}

function spaceAhead(m, p) {
  const s = p.team.side;
  let sp = 8;
  for (const o of m.teams[1 - p.team.idx].players) {
    const ox = (o.pos.x - p.pos.x) * s;
    if (ox > 0 && Math.abs(o.pos.z - p.pos.z) < 3) sp = Math.min(sp, ox);
  }
  return sp;
}

/** Kiper: posisi di garis bola-gawang, sapu bola di area, distribusi. */
export function gkAI(m, p, dt) {
  const team = p.team, ball = m.ball;
  const gx = -team.side * F.HL;
  if (ball.held === p) {
    // jalan sedikit ke depan sambil memegang bola, lalu lempar ke teman yang bebas
    p.heldT = (p.heldT || 0) + dt;
    if (!p.busy) p.moveTo(gx - Math.sign(gx) * 3.2, clamp(p.pos.z, -2.2, 2.2), 2.0, 0.35);
    p.look(0, p.pos.z * 0.5);
    if (p.heldT > 1.7 + Math.random() * 0.8 && !p.busy) {
      let best = null, bs = -99;
      for (const mt of team.players) {
        if (mt === p) continue;
        let space = 99;
        for (const o of m.teams[1 - team.idx].players) space = Math.min(space, Math.hypot(o.pos.x - mt.pos.x, o.pos.z - mt.pos.z));
        const d = Math.hypot(mt.pos.x - p.pos.x, mt.pos.z - p.pos.z);
        const sc = space - Math.abs(d - 9) * 0.15;
        if (sc > bs) { bs = sc; best = mt; }
      }
      p.heldT = 0;
      m.doPass(p, best, 'throw');
    }
    return;
  }
  p.heldT = 0;
  if (ball.owner === p) {
    // kiper menggiring (jarang): langsung oper
    if (!p.busy && p.kickCd <= 0) {
      let best = null, bs = -99;
      for (const mt of team.players) {
        if (mt === p) continue;
        let space = 99;
        for (const o of m.teams[1 - team.idx].players) space = Math.min(space, Math.hypot(o.pos.x - mt.pos.x, o.pos.z - mt.pos.z));
        if (space > bs) { bs = space; best = mt; }
      }
      m.doPass(p, best, 'ground');
    }
    return;
  }
  if (p.saveData) return; // sedang bereaksi terhadap tembakan
  // sapu bola lepas di area sendiri
  if (!ball.owner && !ball.held && m.state === 'play' && inPenaltyArea(ball.pos.x, ball.pos.z, gx)) {
    const t = intercept(p, ball, 2);
    let mine = true;
    for (const o of m.teams[1 - team.idx].players) { if (intercept(o, ball, 2) < t - 0.15) { mine = false; break; } }
    if (mine || ball.speed < 1.5) { p.moveTo(tmp.x, tmp.z, p.sprintSpeed, 0.05); return; }
  }
  // maju menutup sudut bila penyerang masuk area
  const owner = ball.owner;
  let depth = 0.55;
  const bdx = ball.pos.x - gx, bdz = ball.pos.z, bd = Math.hypot(bdx, bdz) || 1;
  if (owner && owner.team !== team && bd < 8) depth = clamp(bd - 2.2, 0.5, 2.6);
  else depth = clamp(bd * 0.1, 0.5, 1.6);
  const tx = gx + (bdx / bd) * depth, tz = (bdz / bd) * depth * 1.1;
  p.moveTo(tx, clamp(tz, -1.4, 1.4), p.sprintSpeed * 0.8, 0.08);
  p.look(ball.pos.x, ball.pos.z);
}
export { tmp as interceptPt };
