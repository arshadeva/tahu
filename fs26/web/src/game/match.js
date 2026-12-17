// Mesin pertandingan futsal: aturan, kontrol pemain, kamera, kiper, set-piece, adu penalti.
import * as THREE from 'three';
import { F, inPenaltyArea } from '../world/field.js';
import { Ball } from './ball.js';
import { Player, angleDiff } from './player.js';
import { pickLineup, awayKit } from '../data/teams.js';
import { audio } from '../core/audio.js';
import { settings } from '../core/storage.js';
import { updateTeamAI, distToSegment, intercept, interceptPt } from './ai.js';
import { Referee } from './referee.js';
import { Hud } from '../ui/hud.js';
import { clamp } from '../world/humanoid.js';

const HALF_SEC = 20 * 60;
const G = 9.81;
const _v = new THREE.Vector3();
const _c = new THREE.Vector3();

const RESTART_NAME = {
  kickoff: 'Kick Off', kickin: 'Tendangan ke Dalam', corner: 'Sepak Pojok', goalclear: 'Lemparan Kiper',
  freekick: 'Tendangan Bebas', penalty: 'PENALTI', pen2: 'Penalti Kedua (10m)',
};

export class Match {
  /**
   * cfg: { home, away, human: 0|1|-1, legend: playerData|null, halfMinutes, difficulty, knockout,
   *        lineups?: [arr, arr], onEnd(result), onQuit() }
   */
  constructor(game, cfg) {
    this.game = game; this.cfg = cfg; this.scene = game.scene;
    this.difficulty = cfg.difficulty ?? settings.difficulty;
    this.clockScale = HALF_SEC / ((cfg.halfMinutes || settings.halfMinutes) * 60);
    this.time = 0; this.clock = 0; this.half = 1;
    this.state = 'intro'; this.stateT = 0;
    this.showRadar = settings.radar;
    this.legendRequest = -1;
    this.events = [];
    this.ball = new Ball(this.scene);
    const kits = [Object.assign({ gk: '#1fb35a', gk2: '#147a3d' }, cfg.home.kit), Object.assign({ gk: '#f08a1c', gk2: '#b35e0a' }, awayKit(cfg.home, cfg.away))];
    this.kits = kits;
    this.teams = [0, 1].map((i) => {
      const data = i === 0 ? cfg.home : cfg.away;
      const lineup = (cfg.lineups && cfg.lineups[i]) || pickLineup(data.players, cfg.legend && cfg.legendTeam === i ? cfg.legend : null);
      const t = { idx: i, data, side: i === 0 ? 1 : -1, score: 0, fouls: 0, human: cfg.human === i, players: [], kit: kits[i], stats: { shots: 0, onTarget: 0, poss: 0, passes: 0, passOK: 0, fouls: 0, yellow: 0 } };
      const roles = ['GK', 'FIXO', 'ALA', 'ALA', 'PIVO'];
      lineup.forEach((pd, k) => {
        const p = new Player(this.scene, t, pd, roles[k], k, kits[i]);
        if (cfg.legend && pd.id === cfg.legend.id) { p.isLegend = true; this.legend = p; }
        t.players.push(p);
      });
      return t;
    });
    this.humanTeam = cfg.human >= 0 ? this.teams[cfg.human] : null;
    this.controlled = this.legend || (this.humanTeam ? this.humanTeam.players[4] : null);
    this.kickoffFirst = Math.random() < 0.5 ? 0 : 1;
    this.game.stadium.setTeamColors(kits[0].shirt, kits[1].shirt);
    // penanda pemain dikontrol
    const mk = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
    mk.rotation.x = Math.PI; mk.renderOrder = 10;
    this.marker = mk; this.scene.add(mk);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.renderOrder = 1;
    this.ring = ring; this.scene.add(ring);
    this.hud = new Hud(game.ui, cfg.home, cfg.away, kits);
    this.hud.q('.pause-btn').addEventListener('click', () => game.pauseMatch());
    this.cam = game.camera;
    this.camPos = new THREE.Vector3(0, 14, 26); this.camLook = new THREE.Vector3();
    this.camMode = cfg.legend ? 'dekat' : settings.camera;
    this.scorers = [];
    this.lastPass = null;
    this.switchCd = 0;
    this.possTeam = -1;
    // dua wasit futsal di sisi lapangan (luar garis samping)
    this.refs = [new Referee(this.scene, 1, 0), new Referee(this.scene, -1, 1)];
    // susun pemain untuk intro
    this.setRestart('kickoff', this.kickoffFirst, true);
    this.state = 'intro';
    this.hud.showBanner(`${cfg.home.name}  vs  ${cfg.away.name}`, 2.6, true);
    audio.crowdStart(); audio.crowdLevel(0.2);
    this.paused = false;
  }

  // ---------------- util ----------------
  goalX(team) { return team.side * F.HL; } // gawang yang diserang
  ownGoalX(team) { return -team.side * F.HL; }
  isHumanControlled(p) { return p === this.controlled && !!this.humanTeam && p.team === this.humanTeam; }
  allPlayers() { return this.teams[0].players.concat(this.teams[1].players); }

  // ---------------- restart / bola mati ----------------
  setRestart(type, teamIdx, silent = false, spot = null) {
    const team = this.teams[teamIdx], ball = this.ball;
    this.state = 'restart'; this.stateT = 0;
    let sx = 0, sz = 0;
    if (spot) { sx = spot.x; sz = spot.z; }
    if (type === 'kickoff') { sx = 0; sz = 0; }
    if (type === 'penalty') { sx = this.goalX(team) - team.side * F.penMark; sz = 0; }
    if (type === 'pen2') { sx = this.goalX(team) - team.side * F.pen2Mark; sz = 0; }
    if (type === 'goalclear') { sx = this.ownGoalX(team) + team.side * 1.2; sz = clamp(sz, -2, 2); }
    this.rs = { type, team: teamIdx, spot: new THREE.Vector3(sx, 0, sz), taker: null, phase: 'setup', t: 0, aiDelay: 0.8 + Math.random() * 0.8 };
    ball.reset(sx, sz);
    ball.lastTouchTeam = -1;
    for (const p of this.allPlayers()) { p.action = null; p.holding = false; p.saveData = null; p.expectPass = 0; p.stun = 0; p.lockMove = 0; }
    // pengambil
    let taker;
    if (type === 'goalclear') taker = team.players[0];
    else if (type === 'penalty' || type === 'pen2') {
      taker = (this.legend && this.legend.team === team && this.legend.role !== 'GK') ? this.legend : team.players.slice(1).sort((a, b) => b.st.sho - a.st.sho)[0];
    } else if (type === 'kickoff') taker = (this.legend && this.legend.team === team && this.legend.role === 'PIVO') ? this.legend : team.players[4];
    else {
      let bd = 1e9;
      for (const p of team.players) { if (p.isGK) continue; const d = Math.hypot(p.pos.x - sx, p.pos.z - sz); if (d < bd) { bd = d; taker = p; } }
    }
    this.rs.taker = taker;
    if (type === 'kickoff' || type === 'penalty' || type === 'pen2') this.placeFormation(type, teamIdx, taker);
    if (!silent) {
      this.hud.showBanner(RESTART_NAME[type], 1.6);
      this.refSignal(type, team);
    }
    if (this.humanTeam && this.humanTeam.idx === teamIdx && !this.legend) this.controlled = taker;
  }
  /** Wasit memberi isyarat: tangan ke atas untuk pelanggaran, menunjuk arah untuk bola keluar. */
  refSignal(type, team) {
    if (!this.refs) return;
    for (const r of this.refs) {
      if (type === 'kickoff') { if (r.idx === 0) r.signal(0); continue; }
      if (type === 'freekick' || type === 'penalty' || type === 'pen2' || type === 'foul') { r.signal(0); continue; }
      // arah serangan tim yang mendapat bola, dilihat dari arah hadap wasit (menghadap lapangan)
      const worldX = team ? team.side : 0;
      const facingZ = -r.sideZ; // wasit menghadap ke tengah lapangan
      // kiri lokal wasit = (cos h, -sin h); untuk h menghadap -z/+z
      const leftX = facingZ < 0 ? -1 : 1;
      r.signal(worldX * leftX > 0 ? 1 : -1);
    }
  }
  placeFormation(type, teamIdx, taker) {
    const sp = this.rs.spot;
    for (const t of this.teams) {
      const s = t.side;
      const own = (x, z) => [x * -s, z];
      const att = t.idx === teamIdx;
      const pos = type === 'kickoff'
        ? (att ? [own(F.HL - 0.6, 0), own(9, 0), own(3.5, -6), own(3.5, 6), own(0.4, 0)] : [own(F.HL - 0.6, 0), own(9, 0), own(4, -5.5), own(4, 5.5), own(3.4, 0)])
        : null;
      t.players.forEach((p, k) => {
        if (type === 'kickoff') {
          let [x, z] = pos[k];
          if (p === taker) { x = -s * 0.45; z = 0; }
          else if (att && k === 4 && taker !== p) { x = -s * 3.5; z = 1.5; }
          p.setPos(x, z, s > 0 ? Math.PI / 2 : -Math.PI / 2);
        } else {
          // penalti: kiper bertahan di garis, lainnya di belakang bola
          const gx = sp.x > 0 ? F.HL : -F.HL, dir = Math.sign(gx);
          if (p === taker) p.setPos(sp.x - dir * 1.2, sp.z, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
          else if (p.isGK && !att) p.setPos(gx - dir * 0.3, 0, dir > 0 ? -Math.PI / 2 : Math.PI / 2);
          else if (p.isGK) p.setPos(-gx + dir * 1.0, 0, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
          else p.setPos(sp.x - dir * (6 + k), -6 + (k + (att ? 0 : 4)) * 1.6, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        }
      });
    }
  }
  updateRestart(dt) {
    const rs = this.rs; rs.t += dt;
    const ball = this.ball, taker = rs.taker, team = this.teams[rs.team];
    // arah tujuan default: ke tengah lapangan / gawang lawan
    const gx = this.goalX(team);
    if (rs.phase === 'setup') {
      let bx, bz;
      if (rs.type === 'goalclear') { bx = rs.spot.x; bz = rs.spot.z; }
      else {
        const dx = (rs.type === 'kickin' || rs.type === 'corner') ? -Math.sign(rs.spot.x || 1) * 0.3 : gx - rs.spot.x;
        const dz = rs.type === 'kickin' ? -Math.sign(rs.spot.z) : rs.type === 'corner' ? -Math.sign(rs.spot.z) : -rs.spot.z;
        const d = Math.hypot(dx, dz) || 1;
        bx = rs.spot.x - (dx / d) * 0.55; bz = rs.spot.z - (dz / d) * 0.55;
      }
      const arrived = taker.moveTo(bx, bz, taker.sprintSpeed, 0.2);
      if (arrived || rs.t > 2.6) {
        taker.setPos(bx, bz);
        taker.heading = Math.atan2(rs.spot.x - bx || (gx - bx), rs.spot.z - bz || -bz);
        if (rs.type === 'goalclear') { ball.held = taker; taker.holding = true; taker.heading = Math.atan2(-Math.sign(rs.spot.x), 0); }
        else { ball.owner = taker; }
        ball.lastTouch = taker; ball.lastTouchTeam = team.idx;
        rs.phase = 'ready'; rs.t = 0;
        taker.lockMove = 999;
        if (this.humanTeam === team && (!this.legend || this.legend === taker)) this.controlled = taker;
      }
      if (this.humanTeam === team && !this.legend) this.controlled = taker;
      return;
    }
    if (rs.phase === 'ready') {
      if (ball.owner === taker) {
        // bola diam di depan kaki
        const fx = Math.sin(taker.heading), fz = Math.cos(taker.heading);
        ball.pos.set(taker.pos.x + fx * 0.5, F.ballR, taker.pos.z + fz * 0.5); ball.vel.set(0, 0, 0);
      } else if (ball.held === taker) taker.holdBall(ball);
      const human = this.isHumanControlled(taker);
      const limit = rs.type === 'kickoff' || rs.type === 'penalty' || rs.type === 'pen2' ? 0 : 4;
      if (human) {
        if (limit) {
          const left = Math.ceil(limit - rs.t);
          this.hud.setSub(left > 0 ? `${RESTART_NAME[rs.type]} • ${left}` : '');
          if (rs.t > limit) { this.fourSecondViolation(); return; }
        } else this.hud.setSub(RESTART_NAME[rs.type]);
      } else if (rs.t > rs.aiDelay && !taker.busy) {
        this.aiTakeRestart();
      }
    }
  }
  fourSecondViolation() {
    const rs = this.rs, other = 1 - rs.team;
    this.hud.showBanner('Pelanggaran 4 Detik!', 1.6);
    audio.whistle(1);
    const t = rs.type === 'corner' ? 'goalclear' : rs.type === 'goalclear' ? 'freekick' : 'kickin';
    const spot = rs.spot.clone();
    if (rs.type === 'goalclear') spot.x = rs.spot.x + Math.sign(-rs.spot.x) * 6;
    this.setRestart(t, other, false, spot);
  }
  aiTakeRestart() {
    const rs = this.rs, taker = rs.taker, team = taker.team;
    if (rs.type === 'penalty' || rs.type === 'pen2') {
      this.doShoot(taker, (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.7), 0.6 + Math.random() * 0.35);
      return;
    }
    if (rs.type === 'freekick') {
      const d = Math.hypot(this.goalX(team) - rs.spot.x, rs.spot.z);
      if (d < 12 && Math.random() < 0.6) { this.doShoot(taker, (Math.random() - 0.5) * 2.4, 0.7 + Math.random() * 0.3); return; }
    }
    // oper ke teman terbaik
    let best = null, bs = -99;
    for (const mt of team.players) {
      if (mt === taker) continue;
      if (rs.type !== 'goalclear' && mt.isGK) continue;
      let space = 99;
      for (const o of this.teams[1 - team.idx].players) space = Math.min(space, Math.hypot(o.pos.x - mt.pos.x, o.pos.z - mt.pos.z));
      const d = Math.hypot(mt.pos.x - taker.pos.x, mt.pos.z - taker.pos.z);
      const sc = Math.min(space, 6) - Math.abs(d - 8) * 0.12 + (mt.isLegend ? 0.8 : 0) + Math.random();
      if (sc > bs) { bs = sc; best = mt; }
    }
    this.doPass(taker, best, rs.type === 'goalclear' ? 'throw' : 'ground');
  }
  onBallReleased(by) {
    if (this.state === 'restart') {
      this.lastRestartType = this.rs.type; this.releaseT = this.time;
      this.state = 'play'; this.rs.phase = 'go';
      this.hud.setSub('');
    }
    by.lockMove = 0;
    if (by.holding && this.hud) this.hud.setSub('');
    by.holding = false;
  }

  // ---------------- aksi bola ----------------
  footFor(p, tx, tz) {
    // kaki penendang: kanan default; kiri jika target di kiri
    const lx = Math.cos(p.heading), lz = -Math.sin(p.heading);
    const dx = tx - p.pos.x, dz = tz - p.pos.z;
    return (dx * lx + dz * lz) > 0.5 ? 'L' : 'R';
  }
  canKick(p) {
    const b = this.ball;
    if (b.owner === p || b.held === p) return true;
    if (b.owner || b.held) return false;
    return Math.hypot(b.pos.x - p.footX(), b.pos.z - p.footZ()) < 1.0 && b.pos.y < 0.9;
  }
  doPass(p, target, kind = 'ground', point = null) {
    if (!p || p.busy || p.kickCd > 0) return;
    const ball = this.ball;
    let aimX, aimZ;
    if (target) { aimX = target.pos.x; aimZ = target.pos.z; } else { aimX = point.x; aimZ = point.z; }
    const anim = kind === 'throw' ? 'throw' : kind === 'lob' ? 'chip' : 'pass';
    p.action = null;
    const heading = Math.atan2(aimX - p.pos.x, aimZ - p.pos.z);
    p.play(anim, {
      side: this.footFor(p, aimX, aimZ),
      onContact: () => {
        if (!this.canKick(p)) return;
        let tx = aimX, tz = aimZ;
        if (target) {
          const d0 = Math.hypot(target.pos.x - ball.pos.x, target.pos.z - ball.pos.z);
          const T = d0 / 13;
          const lead = kind === 'through' ? 1.5 : 0.8;
          tx = target.pos.x + target.vel.x * T * lead; tz = target.pos.z + target.vel.z * T * lead;
          if (kind === 'through' || (kind === 'lob' && target.vel.lengthSq() > 4)) {
            tx += Math.sign(target.team.side) * 1.5;
          }
          target.expectPass = 2.2;
        }
        tx = clamp(tx, -F.HL - 0.5, F.HL + 0.5); tz = clamp(tz, -F.HW + 0.3, F.HW - 0.3);
        let dx = tx - ball.pos.x, dz = tz - ball.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        // akurasi berdasarkan atribut passing + kesulitan
        const skill = (p.isGK && kind === 'throw') ? 85 : p.st.pas;
        const aiPenalty = p.team.human ? 0 : (2 - this.difficulty) * 0.02;
        const err = (1 - skill / 110) * 0.09 + aiPenalty;
        const ang = Math.atan2(dz, dx) + (Math.random() - 0.5) * 2 * err;
        dx = Math.cos(ang); dz = Math.sin(ang);
        if (kind === 'lob') {
          const T = 0.55 + d * 0.042;
          const vh = d / T * 0.92;
          ball.pos.y = Math.max(ball.pos.y, F.ballR);
          ball.kick(dx * vh, 0.5 * G * T, dz * vh, p);
          audio.kick(0.5);
        } else {
          const v0 = clamp(Math.sqrt(4.5 * 4.5 + 2 * 2.6 * d), 5, kind === 'throw' ? 15 : 21);
          ball.kick(dx * v0, kind === 'throw' ? 0.4 : 0, dz * v0, p);
          if (kind === 'throw') ball.pos.y = 0.45;
          audio.kick(0.35);
        }
        p.kickCd = 0.35;
        p.stats.passes++; p.team.stats.passes++;
        this.lastPass = { from: p, to: target, t: this.time };
        this.onBallReleased(p);
        if (target && this.humanTeam === p.team && !this.legend && target !== p) { this.controlled = target; this.switchCd = 0.6; }
      },
    });
    p.action.lockHeading = heading;
  }
  doShoot(p, aimZ, power) {
    if (!p || p.busy || p.kickCd > 0) return;
    const ball = this.ball, team = p.team;
    const gx = this.goalX(team);
    const heading = Math.atan2(gx - p.pos.x, aimZ - p.pos.z);
    p.action = null;
    p.play('shoot', {
      side: this.footFor(p, gx, aimZ), extra: power,
      onContact: () => {
        if (!this.canKick(p)) return;
        const sho = p.st.sho;
        const aiPenalty = team.human ? 0 : (2 - this.difficulty) * 0.12;
        const d = Math.hypot(gx - ball.pos.x, aimZ - ball.pos.z);
        const errZ = (Math.random() - 0.5) * 2 * ((1 - sho / 105) * 1.6 + power * power * 0.5 + d * 0.02 + aiPenalty);
        const zt = clamp(aimZ, -1.4, 1.4) + errZ;
        let yt = 0.2 + power * power * 1.25 + (Math.random() - 0.3) * (0.4 + (1 - sho / 100) * 0.9) * (0.3 + power);
        yt = Math.max(0.1, yt);
        const speed = 12 + power * 15 + sho * 0.03;
        const tx = gx + Math.sign(gx) * 0.6;
        const dx = tx - ball.pos.x, dz = zt - ball.pos.z, dh = Math.hypot(dx, dz) || 1;
        const T = dh / speed;
        const vy = (yt - ball.pos.y) / T + 0.5 * G * T;
        const curve = (Math.random() - 0.5) * 3 * (1 - power * 0.5);
        ball.kick((dx / dh) * speed, vy, (dz / dh) * speed, p, curve);
        audio.kick(0.6 + power * 0.4);
        p.kickCd = 0.4;
        p.stats.shots++; team.stats.shots++;
        const onT = Math.abs(zt) < F.goalHW && yt < F.goalH;
        if (onT) team.stats.onTarget++;
        this.onBallReleased(p);
        ball.shot = { team: team.idx, t: this.time };
        this.onShot(p);
      },
    });
    p.action.lockHeading = heading;
  }
  doSkill(p, presser) {
    if (p.busy) return;
    // pisada (sole drag): tarik bola dan putar menjauh dari lawan
    const side = Math.random() < 0.5 ? 'L' : 'R';
    p.play('sole', { side });
    let ax = p.pos.x - (presser ? presser.pos.x : p.pos.x - Math.sin(p.heading));
    let az = p.pos.z - (presser ? presser.pos.z : p.pos.z - Math.cos(p.heading));
    const ang = Math.atan2(ax, az) + (Math.random() - 0.5) * 1.2;
    p.vel.set(Math.sin(ang) * 3.5, 0, Math.cos(ang) * 3.5);
    p.skillShield = this.time + 0.6; // susah direbut sebentar
  }
  tryTackle(p) {
    if (p.busy || p.tackleCd > 0) return;
    p.tackleCd = 0.7;
    const ball = this.ball;
    p.play('tackle', {
      side: 'R',
      onContact: () => {
        const owner = ball.owner;
        const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
        if (owner && owner.team !== p.team) {
          const dx = ball.pos.x - p.pos.x, dz = ball.pos.z - p.pos.z, d = Math.hypot(dx, dz);
          const front = d > 0 ? (dx * fx + dz * fz) / d : 1;
          const od = Math.hypot(owner.pos.x - p.pos.x, owner.pos.z - p.pos.z);
          if (d < 1.35 && front > 0.1) {
            // dari belakang? (arah hadap pemilik vs arah datang penekel)
            const ofx = Math.sin(owner.heading), ofz = Math.cos(owner.heading);
            const behind = (ofx * -(owner.pos.x - p.pos.x) + ofz * -(owner.pos.z - p.pos.z)) / (od || 1) < -0.5;
            const diffMul = p.team.human ? 1 : [0.75, 1, 1.2][this.difficulty];
            let chance = (0.5 + (p.st.def - owner.st.dri) / 140) * diffMul - (behind ? 0.25 : 0);
            if (owner.skillShield > this.time) chance -= 0.35;
            if (Math.random() < chance) {
              ball.owner = null;
              const a = Math.atan2(fx, fz) + (Math.random() - 0.5) * 1.4;
              const sp = 3 + Math.random() * 3;
              ball.kick(Math.sin(a) * sp, 0.6, Math.cos(a) * sp, p);
              owner.stun = 0.35; owner.kickCd = 0.4;
              p.stats.tackles++;
              audio.kick(0.25);
            } else if (od < 0.95 && (behind || Math.random() < 0.22 + (2 - this.difficulty) * 0.03)) {
              this.foul(p, owner);
            }
          }
        } else if (!owner && !ball.held) {
          const d = Math.hypot(ball.pos.x - p.footX(), ball.pos.z - p.footZ());
          if (d < 1.1 && ball.pos.y < 0.6) { ball.kick(fx * 5, 0.3, fz * 5, p); audio.kick(0.3); }
        }
      },
    });
  }
  foul(offender, victim) {
    if (this.state !== 'play') return;
    const team = offender.team, other = this.teams[1 - team.idx];
    team.fouls++; team.stats.fouls++;
    audio.whistle(1);
    victim.play('fall', { lock: 1.2 }); victim.stun = 1.2;
    this.refSignal('foul');
    const ball = this.ball;
    const spot = new THREE.Vector3(clamp(victim.pos.x, -F.HL + 0.5, F.HL - 0.5), 0, clamp(victim.pos.z, -F.HW + 0.5, F.HW - 0.5));
    const card = Math.random() < 0.12;
    if (card) { team.stats.yellow++; this.events.push({ type: 'yellow', team: team.idx, name: offender.name, min: this.minute() }); }
    const defGoal = this.ownGoalX(team);
    let type = 'freekick';
    if (inPenaltyArea(spot.x, spot.z, defGoal)) type = 'penalty';
    else if (team.fouls >= 6) type = 'pen2';
    ball.owner = null;
    this.state = 'foulpause'; this.stateT = 0;
    this.pendingRestart = { type, team: other.idx, spot };
    this.hud.showBanner(card ? `Pelanggaran! Kartu Kuning ${offender.name}` : `Pelanggaran (${team.fouls})`, 1.8);
  }
  minute() { return Math.min(40, Math.floor(this.clock / 60) + (this.half - 1) * 20 + 1); }

  // ---------------- kiper: menyelamatkan tembakan ----------------
  onShot(shooter) {
    const def = this.teams[1 - shooter.team.idx];
    const gk = def.players[0];
    const ball = this.ball, v = ball.vel;
    if (Math.abs(v.x) < 0.5) return;
    const planeX = gk.pos.x;
    const t = (planeX - ball.pos.x) / v.x;
    if (t <= 0) return;
    const zc = ball.pos.z + v.z * t + ball.spin.z * t * t * 0.4;
    const yc = Math.max(F.ballR, ball.pos.y + v.y * t - 0.5 * G * t * t);
    const gxl = Math.sign(planeX) * F.HL;
    const tl = (gxl - ball.pos.x) / v.x;
    const zl = ball.pos.z + v.z * tl, yl = ball.pos.y + v.y * tl - 0.5 * G * tl * tl;
    const onTarget = Math.abs(zl) < F.goalHW + 0.1 && yl < F.goalH + 0.1;
    if (!onTarget) return;
    const need = Math.abs(zc - gk.pos.z);
    const gkSkill = gk.st.gk;
    const reach = 1.0 + gkSkill * 0.016;
    const speed = ball.speed;
    let p;
    if (need < 0.6 && yc < 1.9) p = 0.62 + gkSkill * 0.0035; // bola mengarah ke badan kiper
    else {
      p = 0.42 + gkSkill * 0.004;
      p *= 1 - Math.pow(Math.min(1, need / reach), 2) * 0.6;
      p *= 1 - clamp((speed - 17) / 30, 0, 0.45);
      if (t < 0.3) p *= 0.4 + (t / 0.3) * 0.6;
      if (yc > 1.6 && need > 1) p *= 0.7;
    }
    if (need > reach) p = 0;
    const isPen = this.state === 'shootout' || ((this.lastRestartType === 'penalty' || this.lastRestartType === 'pen2') && this.time - (this.releaseT || -9) < 0.05);
    const humanGK = def.human && !this.legend && isPen;
    const diffMul = def.human ? 1 : [0.8, 1, 1.15][this.difficulty];
    p *= diffMul;
    // arah lompat (dalam koordinat lokal kiper: +1 = kiri kiper)
    const lx = Math.cos(gk.heading), lz = -Math.sin(gk.heading);
    let dirLocal = Math.sign((zc - gk.pos.z) * lz) || 1;
    let reactT = 0.2 - gkSkill * 0.0012 + (def.human ? 0 : (2 - this.difficulty) * 0.03);
    if (isPen) {
      // penalti: kiper menebak
      reactT = 0.02;
      let guess;
      if (humanGK) {
        const mv = this.game.controls.move;
        guess = mv.mag > 0.3 ? Math.sign(mv.y) : 0;
      } else guess = Math.random() < 0.15 ? 0 : (Math.random() < 0.5 ? -1 : 1);
      const shotSide = Math.abs(zc) < 0.45 ? 0 : Math.sign(zc);
      if (guess === 0) { p = shotSide === 0 ? 0.85 : 0; dirLocal = 0; }
      else {
        dirLocal = Math.sign(guess * lz) || 1;
        p = guess === shotSide ? (Math.abs(zc) > 1.15 ? 0.35 : 0.75) * (0.7 + gkSkill / 300) : 0;
        if (shotSide === 0) p = 0.15;
      }
    }
    void lx;
    const worldSide = isPen ? (dirLocal === 0 ? 0 : Math.sign(dirLocal * lz)) : Math.sign(zc - gk.pos.z);
    gk.saveData = { at: this.time + clamp(Math.min(reactT, t - 0.22), 0.02, 0.4), crossAt: this.time + t, need, dir: dirLocal, worldSide, isPen, ok: Math.random() < p, done: false, zc, yc };
  }
  updateGKSaves() {
    const ball = this.ball;
    for (const t of this.teams) {
      const gk = t.players[0];
      const sd = gk.saveData;
      if (!sd) continue;
      if (ball.owner || ball.held || this.state !== 'play' && this.state !== 'shootout' && this.state !== 'restart') { gk.saveData = null; continue; }
      if (!sd.started && this.time >= sd.at) {
        sd.started = true;
        const tt = Math.max(0.12, sd.crossAt - this.time);
        // kiper menghadap lurus ke lapangan saat bereaksi
        const hOut = Math.atan2(-Math.sign(gk.pos.x) || 1, 0);
        const leftZ = -Math.sin(hOut);
        if (sd.dir === 0 || sd.need < 0.45) {
          // bola ke badan: geser kecil ke arah bola lalu tangkap
          gk.play('catch', { dur: Math.max(0.55, tt + 0.35) });
          gk.action.diveVz = sd.dir === 0 && sd.isPen ? 0 : clamp((sd.zc - gk.pos.z) / tt, -3.5, 3.5);
          gk.action.moveT = tt;
          gk.action.lockHeading = hOut;
        } else {
          const side = sd.worldSide || 1;
          // jangkauan tangan saat badan melayang penuh ~1.7 m dari kaki.
          // Durasi lompat diatur supaya puncak lompatan pas saat bola tiba.
          const REACH = 1.7;
          const need = sd.isPen ? (sd.ok ? Math.abs(sd.zc - gk.pos.z) : 2.4) : sd.need + (sd.ok ? 0 : 0.6);
          const f = clamp(need / REACH, 0.5, 1);
          const shift = Math.max(0, need - REACH);
          const moveT = clamp(tt, 0.18, 0.5);
          gk.play('dive', { extra: Math.sign(side * leftZ) || 1, dur: clamp(tt / 0.32, 0.85, 1.6) });
          gk.action.diveF = f;
          gk.action.diveH = clamp((sd.yc - 0.65) / 0.95, 0, 1);
          gk.action.diveVz = clamp((side * shift) / moveT, -7.5, 7.5);
          gk.action.moveT = moveT;
          gk.action.lockHeading = hOut;
          gk.heading = hOut;
        }
      }
      // bola melewati bidang kiper
      const dx = ball.pos.x - gk.pos.x;
      if (Math.abs(dx) < 0.45 || this.time > sd.crossAt + 0.05) {
        if (sd.ok && !sd.done && this.time < sd.crossAt + 0.25) {
          sd.done = true;
          gk.stats.saves++;
          const out = -Math.sign(gk.pos.x);
          if (ball.speed < 18 && sd.yc < 1.7 && Math.random() < 0.55) {
            ball.held = gk; ball.owner = null; gk.holding = true; ball.vel.set(0, 0, 0);
            ball.lastTouch = gk; ball.lastTouchTeam = t.idx;
            this.hud.showBanner('Tangkapan!', 1);
          } else {
            const sp = Math.max(4, ball.speed * 0.35);
            ball.vel.set(out * sp * (0.4 + Math.random() * 0.5), 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * sp * 1.4 + Math.sign(sd.zc || 1) * 2);
            ball.spin.set(0, 0, 0);
            ball.lastTouch = gk; ball.lastTouchTeam = t.idx;
            this.hud.showBanner('Penyelamatan!', 1);
          }
          audio.kick(0.4);
          this.game.stadium.excite(0.5);
        }
        if (this.time > sd.crossAt + 0.3) gk.saveData = null;
      }
    }
  }

  // ---------------- input manusia ----------------
  handleHuman(dt) {
    const team = this.humanTeam;
    if (!team) return;
    const C = this.game.controls;
    const ball = this.ball;
    this.switchCd -= dt;
    // ganti otomatis
    if (!this.legend && this.state === 'play') {
      const owner = ball.owner || ball.held;
      if (owner && owner.team === team && owner !== this.controlled && (!owner.isGK || ball.held === owner)) {
        if (this.possTeam !== team.idx || this.switchCd <= 0) this.controlled = owner;
      } else if (!owner || owner.team !== team) {
        if (this.switchCd <= 0) {
          let best = null, bd = 1e9;
          for (const p of team.players) { if (p.isGK) continue; const d = Math.hypot(p.pos.x - ball.pos.x, p.pos.z - ball.pos.z); if (d < bd) { bd = d; best = p; } }
          const cd = this.controlled ? Math.hypot(this.controlled.pos.x - ball.pos.x, this.controlled.pos.z - ball.pos.z) : 99;
          const mv = C.move;
          if (best && best !== this.controlled && (cd - bd > 6 || (cd - bd > 3 && mv.mag < 0.2) || this.controlled.isGK)) { this.controlled = best; this.switchCd = 1.2; }
        }
      }
    }
    const p = this.controlled;
    if (!p) return;
    const hasBall = ball.owner === p || ball.held === p;
    const mv = C.move;
    const B = C.btn;
    // label tombol sesuai situasi
    if (hasBall) C.setLabels({ pass: p.holding ? 'LEMPAR' : 'OPER', shoot: 'TEMBAK', sprint: 'LARI' });
    else C.setLabels({ pass: this.legend ? 'MINTA' : 'GANTI', shoot: 'REBUT', sprint: 'PRESING' });
    // bar tenaga
    if (hasBall && B.shoot.down) this.hud.setPower(clamp(C.held('shoot') / 0.9, 0.12, 1));
    else if (hasBall && B.pass.down && C.held('pass') > 0.25) this.hud.setPower(clamp(C.held('pass') / 0.9, 0.12, 1) * 0.7);
    else this.hud.setPower(0);
    // saat bola mati & pemain ini pengambil
    if (this.state === 'restart') {
      if (this.rs.phase !== 'ready' || this.rs.taker !== p) { if (this.rs.phase === 'setup' && this.rs.taker !== p && mv.mag > 0.1) { p.moveDir(mv.x, mv.y, p.jogSpeed); } return; }
      if (mv.mag > 0.25) p.heading += angleDiff(p.heading, Math.atan2(mv.x, mv.y)) * Math.min(1, dt * 8);
      if (B.pass.released) this.humanPass(p, mv, B.pass.heldFor);
      else if (B.shoot.released) this.humanShoot(p, mv, B.shoot.heldFor);
      return;
    }
    if (this.state === 'shootout') return;
    if (this.state !== 'play' || p.busy) { if (this.state === 'play' && p.stun <= 0 && !p.action) p.stop(); return; }
    // gerak
    const owner = ball.owner || ball.held;
    if (!hasBall && B.sprint.down && !(owner && owner.team === team)) {
      // PRESING otomatis: kejar bola lepas / tutup pemain lawan dari sisi gawang sendiri
      this.autoPress(p, owner);
    } else if (mv.mag > 0.08) {
      const sprint = B.sprint.down && !p.holding;
      let sp = sprint ? p.sprintSpeed : p.jogSpeed * (0.4 + 0.6 * mv.mag);
      if (p.holding) sp = p.jogSpeed * 0.5 * (0.4 + 0.6 * mv.mag); // kiper jalan sambil memegang bola
      else if (hasBall) sp *= sprint ? 0.93 : 0.95;
      p.moveDir(mv.x, mv.y, sp);
    } else p.stop();
    if (hasBall && p.holding) {
      // kiper memegang bola: maksimal 4 detik, lalu dilempar otomatis
      p.heldT = (p.heldT || 0) + dt;
      this.hud.setSub(`Lempar bola • ${Math.max(0, Math.ceil(4 - p.heldT))}`);
      if (p.heldT > 4) { p.heldT = 0; this.hud.setSub(''); this.humanPass(p, { x: 0, y: 0, mag: 0 }, 0); return; }
    }
    if (hasBall) {
      if (B.pass.released) { if (p.holding) this.hud.setSub(''); this.humanPass(p, mv, B.pass.heldFor); }
      else if (B.shoot.released) this.humanShoot(p, mv, B.shoot.heldFor);
      else if (B.sprint.tapped && !p.holding) this.doSkill(p, this.nearestOpp(p));
    } else {
      if (B.pass.pressed) {
        if (this.legend) {
          this.legendRequest = this.time + 2.5;
          this.hud.showBanner('Minta bola!', 0.8);
        } else {
          // ganti ke pemain terdekat bola
          let best = null, bd = 1e9;
          for (const q of team.players) { if (q.isGK || q === p) continue; const d = Math.hypot(q.pos.x - ball.pos.x, q.pos.z - ball.pos.z); if (d < bd) { bd = d; best = q; } }
          if (best) { this.controlled = best; this.switchCd = 1.5; }
        }
      }
      if (B.shoot.pressed) {
        // bola lepas dekat kaki -> tembak langsung, selain itu rebut
        const d = Math.hypot(ball.pos.x - p.footX(), ball.pos.z - p.footZ());
        if (!ball.owner && !ball.held && d < 1.1 && ball.pos.y < 0.8) this.humanShoot(p, mv, 0.5);
        else this.tryTackle(p);
      }
    }
  }
  autoPress(p, owner) {
    const ball = this.ball;
    if (!owner) {
      intercept(p, ball, 2.5);
      p.moveTo(interceptPt.x, interceptPt.z, p.sprintSpeed, 0.05);
      return;
    }
    // berdiri di antara pembawa bola dan gawang sendiri, rapat ~0.8 m
    const gx = this.ownGoalX(p.team);
    let dx = gx - owner.pos.x, dz = -owner.pos.z;
    const dl = Math.hypot(dx, dz) || 1;
    const close = owner.holding ? 2.5 : 0.8;
    let tx = owner.pos.x + (dx / dl) * close + owner.vel.x * 0.25;
    let tz = owner.pos.z + (dz / dl) * close + owner.vel.z * 0.25;
    // kiper lawan yang memegang bola di areanya tidak boleh direbut: tunggu di luar area
    if (owner.holding && owner.isGK) {
      const og = this.ownGoalX(owner.team), s = Math.sign(og);
      if (Math.abs(tx - og) < F.penR + 0.6) tx = og - s * (F.penR + 0.6);
    }
    p.moveTo(tx, tz, p.sprintSpeed, 0.1);
    p.look(ball.pos.x, ball.pos.z);
    // rebut otomatis bila sudah rapat
    const d = Math.hypot(owner.pos.x - p.pos.x, owner.pos.z - p.pos.z);
    if (!owner.holding && d < 1.05 && p.tackleCd <= 0 && !p.busy) {
      if (Math.random() < 0.5) this.tryTackle(p); else p.tackleCd = 0.35;
    }
  }
  nearestOpp(p) {
    let best = null, bd = 1e9;
    for (const o of this.teams[1 - p.team.idx].players) { const d = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  humanPass(p, mv, held) {
    const lob = held > 0.4;
    let dx, dz;
    if (mv.mag > 0.3) { dx = mv.x; dz = mv.y; } else { dx = Math.sin(p.heading); dz = Math.cos(p.heading); }
    const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    let best = null, bs = -1e9;
    for (const mt of p.team.players) {
      if (mt === p) continue;
      const tx = mt.pos.x - p.pos.x, tz = mt.pos.z - p.pos.z, d = Math.hypot(tx, tz);
      if (d < 1.5) continue;
      const cs = (tx * dx + tz * dz) / d;
      if (cs < 0.45) continue;
      let lane = 99;
      for (const o of this.teams[1 - p.team.idx].players) lane = Math.min(lane, distToSegment(o.pos.x, o.pos.z, p.pos.x, p.pos.z, mt.pos.x, mt.pos.z));
      const sc = cs * 4 - d * 0.06 + Math.min(lane, 2) * 0.5 - (mt.isGK ? 2 : 0);
      if (sc > bs) { bs = sc; best = mt; }
    }
    if (!best && mv.mag <= 0.3) {
      // tanpa arah: oper ke teman terdekat yang paling bebas
      for (const mt of p.team.players) {
        if (mt === p || (mt.isGK && !p.holding)) continue;
        const d = Math.hypot(mt.pos.x - p.pos.x, mt.pos.z - p.pos.z);
        let space = 99;
        for (const o of this.teams[1 - p.team.idx].players) space = Math.min(space, Math.hypot(o.pos.x - mt.pos.x, o.pos.z - mt.pos.z));
        const sc = Math.min(space, 5) - d * 0.12;
        if (sc > bs) { bs = sc; best = mt; }
      }
    }
    if (best) this.doPass(p, best, p.holding ? 'throw' : lob ? 'lob' : 'ground');
    else this.doPass(p, null, p.holding ? 'throw' : lob ? 'lob' : 'ground', { x: p.pos.x + dx * (lob ? 14 : 10), z: p.pos.z + dz * (lob ? 14 : 10) });
  }
  humanShoot(p, mv, held) {
    if (p.holding) { this.humanPass(p, mv, 0); return; }
    const power = clamp(held / 0.9, 0.15, 1);
    let aim;
    if (mv.mag > 0.3) aim = clamp(mv.y * 1.6, -1.35, 1.35);
    else aim = (p.pos.z > 0 ? -1 : 1) * 0.9; // tiang jauh
    this.doShoot(p, aim, power);
  }

  // ---------------- loop utama ----------------
  update(dt) {
    if (this.paused) return;
    dt = Math.min(dt, 1 / 20);
    this.time += dt; this.stateT += dt;
    const ball = this.ball;
    // keadaan
    if (this.state === 'intro') {
      if (this.stateT > 2.8) { this.state = 'restart'; this.stateT = 0; audio.whistle(1); }
    } else if (this.state === 'restart') this.updateRestart(dt);
    else if (this.state === 'play') {
      this.clock += dt * this.clockScale;
      const owner = ball.owner || ball.held;
      if (owner) { this.possTeam = owner.team.idx; owner.team.stats.poss += dt; }
      if (this.clock >= HALF_SEC) this.endHalf();
    } else if (this.state === 'foulpause') {
      if (this.stateT > 1.4) { const pr = this.pendingRestart; this.setRestart(pr.type, pr.team, false, pr.spot); }
    } else if (this.state === 'goal') {
      if (this.stateT > 4.2) { this.game.stadium.excite(0.2); this.setRestart('kickoff', 1 - this.lastGoalTeam); }
    } else if (this.state === 'halftime') {
      if (this.stateT > 3) this.startSecondHalf();
    } else if (this.state === 'fulltime') {
      if (this.stateT > 3.2 && !this.ended) {
        const draw = this.teams[0].score === this.teams[1].score;
        if (this.cfg.knockout && draw && !this.so) this.startShootout();
        else this.finish();
      }
    } else if (this.state === 'shootout') this.updateShootout(dt);
    // input & AI
    if (this.state !== 'intro' && this.state !== 'fulltime') {
      this.handleHuman(dt);
      if (this.state !== 'shootout') for (const t of this.teams) updateTeamAI(this, t, dt);
      else this.shootoutAI();
    }
    if (this.state === 'goal' || this.state === 'halftime' || this.state === 'fulltime' || this.state === 'foulpause') this.idleCrowd(dt);
    // fisika pemain
    const all = this.allPlayers();
    for (const t of this.teams) for (const p of t.players) p.areaGX = p.isGK && this.state !== 'shootout' ? this.ownGoalX(t) : null;
    for (const p of all) p.update(dt, ball);
    for (const r of this.refs) r.update(dt, this);
    this.separate(all);
    // bola
    if (ball.owner) ball.owner.dribbleBall(ball, dt);
    else if (ball.held) ball.held.holdBall(ball);
    ball.step(dt);
    for (const e of ball.events) { if (e === 'post') { audio.post(); this.game.stadium.excite(0.4); } else if (e === 'net') audio.net(); }
    if (this.state === 'play' || this.state === 'restart' || this.state === 'shootout') this.updatePossession();
    this.updateGKSaves();
    if (this.state === 'play') this.checkRules();
    // kamera & HUD
    this.updateCamera(dt);
    this.updateMarker();
    this.hud.update(this, dt);
    const c = this.controlled;
    this.hud.setName(c ? `${c.num}  ${c.name}` : '');
    this.game.stadium.update(dt);
    this.game.controls.endFrame();
  }
  idleCrowd() { /* penonton sudah dianimasikan di shader */ }
  separate(all) {
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j];
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz;
        if (d2 < 0.5 && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = (0.707 - d) * 0.5;
          const nx = dx / d, nz = dz / d;
          a.pos.x -= nx * push; a.pos.z -= nz * push; b.pos.x += nx * push; b.pos.z += nz * push;
        }
      }
    }
  }
  updatePossession() {
    const ball = this.ball;
    if (ball.owner || ball.held) return;
    if (this.state === 'restart' && this.rs.phase !== 'go') return;
    let best = null, bd = 1e9;
    for (const t of this.teams) for (const p of t.players) {
      if (p.kickCd > 0 || p.stun > 0 || (p.action && (p.action.type === 'dive' || p.action.type === 'fall'))) continue;
      // kiper yang kalah duel tembakan tidak boleh "otomatis" menangkap bola
      if (p.isGK && ball.shot && this.time - ball.shot.t < 1.2 && ball.shot.team !== t.idx && !(p.saveData && p.saveData.ok)) continue;
      const inArea = p.isGK && inPenaltyArea(p.pos.x, p.pos.z, this.ownGoalX(t));
      const reachH = inArea ? 2.3 : 0.85;
      if (ball.pos.y > reachH) continue;
      const d = Math.hypot(ball.pos.x - p.footX(), ball.pos.z - p.footZ());
      const reach = inArea ? 0.95 : 0.62;
      if (d < reach && d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    const rel = Math.hypot(ball.vel.x - best.vel.x, ball.vel.z - best.vel.z) + Math.abs(ball.vel.y) * 0.5;
    const inArea = best.isGK && inPenaltyArea(best.pos.x, best.pos.z, this.ownGoalX(best.team));
    const limit = 9 + best.st.dri * 0.07 + (inArea ? 8 : 0);
    if (rel > limit && Math.random() < 0.6) {
      // kontrol gagal: bola memantul
      ball.vel.multiplyScalar(-0.25);
      ball.vel.x += (Math.random() - 0.5) * 3; ball.vel.z += (Math.random() - 0.5) * 3;
      ball.lastTouch = best; ball.lastTouchTeam = best.team.idx;
      best.kickCd = 0.3;
      audio.kick(0.2);
      return;
    }
    // aturan: kiper tidak boleh menangkap back-pass teman (pakai kaki saja)
    const backPass = this.lastPass && this.lastPass.from.team === best.team && this.time - this.lastPass.t < 4 && ball.lastTouchTeam === best.team.idx;
    if (inArea && !backPass) {
      ball.held = best; best.holding = true; best.heldT = 0;
      if (rel > 4) best.play('catch', {});
    } else {
      ball.owner = best;
      if (rel > 3 && !best.busy) best.play('trap', { side: Math.random() < 0.5 ? 'L' : 'R' });
    }
    ball.vel.set(0, 0, 0); ball.spin.set(0, 0, 0);
    if (this.lastPass && this.lastPass.from.team === best.team && best !== this.lastPass.from) { best.team.stats.passOK++; this.lastPass.from.stats.passOK++; this.lastPass.receivedBy = best; }
    best.stats.touches++;
    best.expectPass = 0;
    ball.lastTouch = best; ball.lastTouchTeam = best.team.idx;
    best.hold = 0;
  }
  checkRules() {
    const b = this.ball, r = F.ballR;
    // gol
    if (Math.abs(b.pos.x) > F.HL + r && Math.abs(b.pos.z) < F.goalHW && b.pos.y < F.goalH) {
      const scoring = this.teams.find((t) => Math.sign(this.goalX(t)) === Math.sign(b.pos.x));
      this.onGoal(scoring);
      return;
    }
    // keluar samping -> tendangan ke dalam
    if (Math.abs(b.pos.z) > F.HW + r) {
      audio.whistle(1);
      const team = b.lastTouchTeam === 0 ? 1 : 0;
      const spot = new THREE.Vector3(clamp(b.pos.x, -F.HL + 0.6, F.HL - 0.6), 0, Math.sign(b.pos.z) * F.HW);
      this.setRestart('kickin', team, false, spot);
      return;
    }
    // keluar garis gawang
    if (Math.abs(b.pos.x) > F.HL + r) {
      audio.whistle(1);
      const side = Math.sign(b.pos.x);
      const defending = this.teams.find((t) => Math.sign(this.ownGoalX(t)) === side);
      const attacking = this.teams[1 - defending.idx];
      if (b.lastTouchTeam === defending.idx) {
        this.setRestart('corner', attacking.idx, false, new THREE.Vector3(side * (F.HL - 0.2), 0, Math.sign(b.pos.z || 1) * (F.HW - 0.2)));
      } else this.setRestart('goalclear', defending.idx, false, new THREE.Vector3(side * F.HL, 0, b.pos.z * 0.3));
    }
  }
  onGoal(team) {
    const b = this.ball;
    team.score++;
    this.lastGoalTeam = team.idx;
    let scorer = b.lastTouch;
    const og = scorer && scorer.team !== team;
    let assist = null;
    if (!og && scorer) {
      scorer.stats.goals++;
      const lp = this.lastPass;
      if (lp && lp.from.team === team && lp.from !== scorer && lp.receivedBy === scorer && this.time - lp.t < 8) { assist = lp.from; lp.from.stats.assists++; }
    }
    this.scorers.push({ team: team.idx, name: scorer ? scorer.name + (og ? ' (bd)' : '') : '?', min: this.minute(), id: scorer && !og ? scorer.data.id : null, assist: assist ? assist.name : null });
    this.state = 'goal'; this.stateT = 0;
    audio.whistle(1); audio.cheer();
    this.game.stadium.excite(1);
    this.hud.showBanner('GOOOL!', 2.5, true);
    this.hud.setSub(scorer ? `${scorer.name}${og ? ' (bunuh diri)' : ''}${assist ? '  •  assist ' + assist.name : ''}` : '');
    setTimeout(() => this.hud && this.hud.setSub(''), 3500);
    // selebrasi
    if (scorer && !og) {
      const cx = this.goalX(team) * 0.75, cz = Math.sign(scorer.pos.z || 1) * (F.HW - 1);
      this.celebrator = scorer;
      scorer.celebRun = true;
      scorer.moveTo(cx, cz, scorer.sprintSpeed);
      setTimeout(() => { if (this.state === 'goal') { scorer.celebRun = false; scorer.play('celebrate', {}); } }, 1400);
    }
    for (const p of this.allPlayers()) { p.saveData = null; if (p !== scorer) p.stop(); }
  }
  endHalf() {
    audio.whistle(this.half === 1 ? 2 : 3, true);
    this.ball.owner = null; this.ball.held = null;
    for (const p of this.allPlayers()) { p.stop(); p.action = null; p.holding = false; }
    if (this.half === 1) { this.state = 'halftime'; this.hud.showBanner('Babak Pertama Selesai', 2.8, true); }
    else { this.state = 'fulltime'; this.hud.showBanner('Pertandingan Selesai', 3, true); }
    this.stateT = 0;
  }
  startSecondHalf() {
    this.half = 2; this.clock = 0;
    for (const t of this.teams) { t.side = -t.side; t.fouls = 0; }
    this.setRestart('kickoff', 1 - this.kickoffFirst);
    audio.whistle(1);
  }

  // ---------------- adu penalti ----------------
  startShootout() {
    this.state = 'shootout'; this.stateT = 0;
    this.so = { kicks: [[], []], turn: this.kickoffFirst, phase: 'setup', t: 0, idx: [0, 0] };
    this.hud.showBanner('ADU PENALTI', 2.5, true);
    this.nextPenalty();
  }
  nextPenalty() {
    const so = this.so;
    const att = this.teams[so.turn], def = this.teams[1 - so.turn];
    const order = att.players.slice(1).sort((a, b) => b.st.sho - a.st.sho).concat([att.players[0]]);
    if (this.legend && this.legend.team === att) { order.splice(order.indexOf(this.legend), 1); order.unshift(this.legend); }
    const shooter = order[so.idx[so.turn] % order.length];
    so.idx[so.turn]++;
    so.shooter = shooter; so.phase = 'aim'; so.t = 0; so.result = null;
    const gx = F.HL;
    this.ball.reset(gx - F.penMark, 0);
    for (const t of this.teams) t.players.forEach((p, k) => {
      if (p === shooter) p.setPos(gx - F.penMark - 1.1, -0.2, Math.PI / 2);
      else if (p === def.players[0]) p.setPos(gx - 0.3, 0, -Math.PI / 2);
      else p.setPos(-2 + k * 0.9, (t.idx ? 1.5 : -1.5), Math.PI / 2);
    });
    // tim penembak sementara menyerang +x
    att.side = 1; def.side = -1;
    this.ball.owner = shooter;
    this.ball.lastTouchTeam = att.idx;
    if (this.humanTeam === att && (!this.legend || this.legend === shooter)) this.controlled = shooter;
    else if (this.humanTeam === def && !this.legend) this.controlled = def.players[0];
    const human = this.isHumanControlled(shooter);
    this.hud.setSub(`${att.data.short}: ${shooter.name}` + (human ? ' — arahkan & tahan TEMBAK' : (this.humanTeam === def && !this.legend ? ' — tahan arah joystick untuk lompat' : '')));
  }
  updateShootout(dt) {
    const so = this.so, ball = this.ball, shooter = so.shooter;
    so.t += dt;
    if (so.phase === 'aim') {
      if (ball.owner === shooter) {
        ball.pos.set(F.HL - F.penMark, F.ballR, 0); ball.vel.set(0, 0, 0);
      }
      const human = this.isHumanControlled(shooter);
      const C = this.game.controls;
      if (human) {
        if (C.btn.shoot.down) this.hud.setPower(clamp(C.held('shoot') / 0.9, 0.12, 1));
        if (C.btn.shoot.released) { const mv = C.move; this.doShoot(shooter, mv.mag > 0.3 ? clamp(mv.y * 1.6, -1.35, 1.35) : 0, clamp(C.btn.shoot.heldFor / 0.9, 0.2, 1)); so.phase = 'flight'; so.t = 0; this.hud.setPower(0); }
      } else if (so.t > 1.6 && !shooter.busy) {
        this.doShoot(shooter, (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.8), 0.55 + Math.random() * 0.35);
        so.phase = 'flight'; so.t = 0;
      }
    } else if (so.phase === 'flight') {
      const scored = ball.pos.x > F.HL + F.ballR && Math.abs(ball.pos.z) < F.goalHW && ball.pos.y < F.goalH;
      const dead = so.t > 2.5 || ball.held || (ball.speed < 0.5 && so.t > 0.8) || (ball.pos.x < F.HL - 8 && so.t > 0.5) || Math.abs(ball.pos.z) > F.HW;
      if (scored || dead) {
        so.kicks[so.turn].push(scored ? 1 : 0);
        so.phase = 'result'; so.t = 0;
        if (scored) { audio.cheer(); this.game.stadium.excite(0.9); this.hud.showBanner('GOL!', 1.4, true); }
        else this.hud.showBanner('GAGAL!', 1.4, true);
        this.hud.setSub(`Penalti  ${so.kicks[0].reduce((a, b) => a + b, 0)} - ${so.kicks[1].reduce((a, b) => a + b, 0)}`);
      }
    } else if (so.phase === 'result' && so.t > 2) {
      const a = so.kicks[0], b = so.kicks[1];
      const sa = a.reduce((x, y) => x + y, 0), sb = b.reduce((x, y) => x + y, 0);
      const na = a.length, nb = b.length;
      let done = false;
      if (na <= 5 && nb <= 5) {
        if (sa > sb + (5 - nb) || sb > sa + (5 - na)) done = true;
        else if (na === 5 && nb === 5 && sa !== sb) done = true;
      } else if (na === nb && sa !== sb) done = true;
      if (done) { this.so.winner = sa > sb ? 0 : 1; this.finish(); return; }
      so.turn = 1 - so.turn;
      this.nextPenalty();
    }
  }
  shootoutAI() {
    // pemain lain diam; kiper bersiap
    for (const t of this.teams) for (const p of t.players) { if (p !== this.so.shooter && !p.busy) { p.stop(); p.look(this.ball.pos.x, this.ball.pos.z); } }
  }

  // ---------------- kamera ----------------
  updateCamera(dt) {
    const cam = this.cam, b = this.ball;
    let tx, ty, tz, lx, ly, lz, fov = 40;
    const aspect = cam.aspect;
    const penaltyView = this.state === 'shootout' || (this.state === 'restart' && this.rs && (this.rs.type === 'penalty' || this.rs.type === 'pen2') && this.rs.phase === 'ready');
    if (penaltyView) {
      const gx = this.state === 'shootout' ? F.HL : Math.sign(this.rs.spot.x) * F.HL;
      const s = Math.sign(gx);
      tx = gx - s * 11.5; ty = 2.6; tz = 0.8; lx = gx; ly = 0.9; lz = 0; fov = 36;
    } else if (this.state === 'goal' && this.celebrator && this.stateT > 0.8) {
      const c = this.celebrator.pos;
      tx = c.x * 0.8; ty = 5; tz = c.z + (c.z > 0 ? 8 : 9); lx = c.x; ly = 1.1; lz = c.z; fov = 38;
    } else if (this.camMode === 'dekat' && this.controlled) {
      const c = this.controlled.pos;
      const fx = (c.x * 0.6 + b.pos.x * 0.4);
      tx = clamp(fx * 0.92, -17, 17); ty = 7.2; tz = clamp(b.pos.z * 0.35 + c.z * 0.2, -4, 6) + 11.5;
      lx = clamp(fx, -18, 18); ly = 0.6; lz = (c.z + b.pos.z) * 0.5 * 0.7;
      fov = 42;
    } else {
      // kamera siaran dari tribun samping
      const bx = clamp(b.pos.x, -17, 17);
      tx = bx * 0.84; ty = 10.5; tz = 19 + b.pos.z * 0.15;
      lx = bx * 0.93; ly = 0.2; lz = b.pos.z * 0.55;
      fov = aspect < 1.7 ? 46 : 38;
    }
    if (this.state === 'intro') { tx = -6 + this.stateT * 4; ty = 7; tz = 16; lx = 0; ly = 0.8; lz = 0; fov = 45; }
    const k = 1 - Math.exp(-(penaltyView ? 6 : 3.2) * dt);
    this.camPos.x += (tx - this.camPos.x) * k; this.camPos.y += (ty - this.camPos.y) * k; this.camPos.z += (tz - this.camPos.z) * k;
    this.camLook.x += (lx - this.camLook.x) * k * 1.3; this.camLook.y += (ly - this.camLook.y) * k; this.camLook.z += (lz - this.camLook.z) * k;
    cam.position.copy(this.camPos);
    cam.lookAt(this.camLook);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * k; cam.updateProjectionMatrix(); }
  }
  updateMarker() {
    const c = this.controlled;
    const show = !!c && !!this.humanTeam && this.state !== 'intro';
    this.marker.visible = this.ring.visible = show;
    if (!show) return;
    this.marker.position.set(c.pos.x, 2.15 + Math.sin(this.time * 6) * 0.05, c.pos.z);
    this.marker.rotation.y += 0.05;
    this.ring.position.set(c.pos.x, 0.02, c.pos.z);
  }

  // ---------------- selesai ----------------
  finish() {
    if (this.ended) return;
    this.ended = true;
    this.state = 'ended';
    audio.crowdLevel(0.1);
    const t0 = this.teams[0], t1 = this.teams[1];
    const poss = t0.stats.poss + t1.stats.poss || 1;
    const result = {
      home: this.cfg.home.id, away: this.cfg.away.id, hg: t0.score, ag: t1.score,
      pens: this.so ? [this.so.kicks[0].reduce((a, b) => a + b, 0), this.so.kicks[1].reduce((a, b) => a + b, 0)] : null,
      winner: t0.score > t1.score ? 0 : t1.score > t0.score ? 1 : this.so ? this.so.winner : -1,
      scorers: this.scorers,
      stats: [t0, t1].map((t) => ({ ...t.stats, poss: Math.round((t.stats.poss / poss) * 100) })),
      players: {},
    };
    for (const t of this.teams) for (const p of t.players) result.players[p.data.id] = { ...p.stats, team: t.idx, name: p.name };
    if (this.legend) {
      const ls = this.legend.stats, li = this.legend.team.idx;
      const won = result.winner === li, lost = result.winner === 1 - li;
      let r = 6 + ls.goals * 1.1 + ls.assists * 0.7 + ls.passOK * 0.05 + ls.tackles * 0.25 + ls.shots * 0.06 + ls.saves * 0.35 + (won ? 0.5 : lost ? -0.4 : 0);
      r = Math.max(3, Math.min(10, r));
      result.legendStats = { ...ls };
      result.legendRating = r;
      result.legendNote = `${ls.goals} gol • ${ls.assists} assist • ${ls.passOK}/${ls.passes} operan • ${ls.tackles} rebutan`;
    }
    this.result = result;
    this.cfg.onEnd && this.cfg.onEnd(result);
  }
  dispose() {
    for (const p of this.allPlayers()) p.dispose(this.scene);
    for (const r of this.refs) r.dispose(this.scene);
    this.scene.remove(this.ball.mesh); this.scene.remove(this.ball.shadow);
    this.scene.remove(this.marker); this.scene.remove(this.ring);
    this.hud.dispose(); this.hud = null;
    audio.crowdStop();
  }
}
