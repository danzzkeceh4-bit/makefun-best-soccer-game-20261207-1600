// Everything Kilat Cup paints: the sunset pitch, both teams, the ball, the
// scoreboard and clock, the GOAL banner, and the full-time screen. It only
// reads state — it never changes it.

import { FIELD, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS, PALETTE, PITCH, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_THROW } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const pitchCx = PITCH.x + PITCH.width / 2;
const pitchCy = PITCH.y + PITCH.height / 2;
const mouthTop = pitchCy - GOAL_MOUTH / 2;
const mouthBottom = pitchCy + GOAL_MOUTH / 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.clientWidth / FIELD.width, canvas.clientHeight / FIELD.height);
    const w = Math.floor(FIELD.width * scale);
    const h = Math.floor(FIELD.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function drawPitch() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sunset stands behind the pitch.
    const sky = ctx.createLinearGradient(0, 0, 0, PITCH.y);
    sky.addColorStop(0, '#1c2a44');
    sky.addColorStop(1, '#7a4a2b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, PITCH.y);
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.arc(1120, 46, 24, 0, Math.PI * 2);
    ctx.fill();
    // Mown stripes.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 12, PITCH.y, PITCH.width / 12, PITCH.height);
    }
    // Nets behind each goal line.
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (const gx of [PITCH.x, PITCH.x + PITCH.width]) {
      const nx = gx === PITCH.x ? gx - GOAL_DEPTH : gx;
      ctx.strokeRect(nx, mouthTop, GOAL_DEPTH, GOAL_MOUTH);
      for (let y = mouthTop + 12; y < mouthBottom; y += 12) {
        ctx.beginPath();
        ctx.moveTo(nx, y);
        ctx.lineTo(nx + GOAL_DEPTH, y);
        ctx.stroke();
      }
    }
    // Lines: boundary, halfway, centre circle and spot, penalty boxes, arcs.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(pitchCx, PITCH.y);
    ctx.lineTo(pitchCx, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pitchCx, pitchCy, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(pitchCx, pitchCy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), pitchCy - 190, 150, 380);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), pitchCy - 110, 62, 220);
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, pitchCy, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, pitchCy, 62, side === 0 ? -Math.PI / 3 : Math.PI * (2 / 3), side === 0 ? Math.PI / 3 : Math.PI * (4 / 3));
      ctx.stroke();
      // Goal frame.
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x0, mouthTop);
      ctx.lineTo(x0, mouthBottom);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.line;
    }
  }

  function drawPlayer(p, active) {
    const team = TEAMS[p.team];
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.colour;
    ctx.strokeStyle = active ? '#ffffff' : team.dark;
    ctx.lineWidth = active ? 3 : 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.keeper ? 15 : 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#101820';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    if (active) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 28);
      ctx.lineTo(p.x - 6, p.y - 20);
      ctx.lineTo(p.x + 6, p.y - 20);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  function drawBall(ball) {
    ctx.fillStyle = PALETTE.ballShadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 9, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.strokeStyle = '#1c2733';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1c2733';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,39,51,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ball.x - 6, ball.y - 3);
    ctx.lineTo(ball.x - 2, ball.y - 6);
    ctx.moveTo(ball.x + 6, ball.y - 3);
    ctx.lineTo(ball.x + 2, ball.y - 6);
    ctx.moveTo(ball.x, ball.y + 6);
    ctx.lineTo(ball.x, ball.y + 2);
    ctx.stroke();
  }

  function clockText(state) {
    const minute = Math.min(90, Math.floor((state.clock / MATCH_SECONDS) * 90));
    const second = Math.floor(((state.clock / MATCH_SECONDS) * 90 - minute) * 60);
    return `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const bw = 720;
    const bx = (FIELD.width - bw) / 2;
    ctx.fillStyle = PALETTE.board;
    roundRect(ctx, bx, 12, bw, 56, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.boardEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, bx, 12, bw, 56, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].colour;
    ctx.fillText('KILAT FC', bx + 108, 40);
    ctx.fillStyle = TEAMS[1].colour;
    ctx.fillText('BAYU UTD', bx + bw - 176, 40);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${state.score[0]} - ${state.score[1]}`, bx + bw / 2, 40);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(state.phase === PHASE_FULLTIME ? 'FT' : clockText(state), bx + bw - 16, 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KILAT CUP · FINAL', 24, 40);
    ctx.textAlign = 'right';
    ctx.fillText(state.phase === PHASE_FULLTIME ? 'FULL-TIME' : '90’ = 90 DETIK', FIELD.width - 24, 40);
  }

  function drawBanner(text, sub, colour) {
    ctx.fillStyle = PALETTE.banner;
    ctx.fillRect(0, 260, FIELD.width, 150);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour || PALETTE.gold;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText(text, FIELD.width / 2, 315);
    if (sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(sub, FIELD.width / 2, 372);
    }
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(6,12,22,0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const winner = state.score[0] === state.score[1] ? null : state.score[0] > state.score[1] ? 0 : 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('FULL-TIME', FIELD.width / 2, 130);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(`Kilat FC ${state.score[0]} - ${state.score[1]} Bayu United`, FIELD.width / 2, 200);
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillStyle = winner === null ? PALETTE.text : TEAMS[winner].colour;
    ctx.fillText(
      winner === null ? 'Hasil seri — Kilat Cup berakhir imbang.' : `${TEAMS[winner].name} menjuarai Kilat Cup!`,
      FIELD.width / 2,
      248,
    );
    // Scorers.
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.text;
    const lines = state.scorers.length > 0
      ? state.scorers.map((s) => `⚽ ${s.name} (${TEAMS[s.team].short}) ${s.minute}’`)
      : ['Tidak ada gol dalam laga ini.'];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 300 + i * 30));
    // Statistics.
    const totalPoss = state.stats[0].possession + state.stats[1].possession || 1;
    const poss0 = Math.round((state.stats[0].possession / totalPoss) * 100);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('STATISTIK', FIELD.width / 2, 420);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(
      `Tembakan   ${state.stats[0].shots} - ${state.stats[1].shots}    Tepat sasaran   ${state.stats[0].onTarget} - ${state.stats[1].onTarget}    Penguasaan bola   ${poss0}% - ${100 - poss0}%`,
      FIELD.width / 2,
      456,
    );
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Tekan Enter atau klik untuk main lagi', FIELD.width / 2, 540);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,12,22,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('KILAT CUP', FIELD.width / 2, 220);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText('Final: Kilat FC vs Bayu United — 90 detik, 90 menit, siapa paling banyak gol menang.', FIELD.width / 2, 282);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / panah: gerak   ·   Spasi (tahan): tendang   ·   Shift: sprint   ·   X: ganti pemain   ·   Klik: pilih pemain / arah tendangan', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Tekan Spasi atau klik untuk kick-off', FIELD.width / 2, 400);
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText(best, FIELD.width / 2, 448);
    }
  }

  function drawCharge(charge) {
    if (charge <= 0) return;
    const w = 220;
    const x = (FIELD.width - w) / 2;
    const y = FIELD.height - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, x, y, w, 14, 7);
    ctx.fill();
    ctx.fillStyle = charge > 0.85 ? '#ff5a4e' : PALETTE.gold;
    roundRect(ctx, x + 2, y + 2, (w - 4) * charge, 10, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kekuatan tendangan', FIELD.width / 2, y - 8);
  }

  function draw(state, screen, charge, best) {
    fit();
    drawPitch();
    for (const p of state.players) drawPlayer(p, screen === SCREEN_PLAY && state.players.indexOf(p) === state.active);
    drawBall(state.ball);
    drawScoreboard(state);
    if (charge !== undefined) drawCharge(charge);
    if (state.phase === PHASE_GOAL && state.goalScorer) {
      drawBanner('GOOOL!', `${state.goalScorer.name} (${TEAMS[state.goalScorer.team].short}) — menit ${state.goalScorer.minute}`);
    } else if (state.phase === PHASE_THROW) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('Kick-in', FIELD.width / 2, 130);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawBanner('JEDA', 'Tekan P atau Spasi untuk lanjut', PALETTE.text);
    else if (screen === SCREEN_OVER || state.phase === PHASE_FULLTIME) drawFullTime(state);
  }

  return { draw, clockText };
}
