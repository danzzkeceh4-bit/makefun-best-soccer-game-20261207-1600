// Kilat Cup rules and state, with no drawing and no browser in it: the pitch,
// two teams of six, the ball, kicks, AI pressing and goalkeeping, goals,
// kick-ins, the match clock and the statistics. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld
// returns, except the small scorer list (at most a few goals a match).

import {
  BALL, CELEBRATION_SECONDS, FORMATION, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS, PITCH, PLAYER,
  TEAM_BAYU, TEAM_KILAT, TEAMS,
} from './config.js';
import { range } from './random.js';

export const EVENT_GOAL = 1;
export const EVENT_KICK = 2;
export const EVENT_SAVE = 4;
export const EVENT_FULLTIME = 8;

export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_THROW = 'throw';
export const PHASE_FULLTIME = 'fulltime';

const pitchCx = PITCH.x + PITCH.width / 2;
const pitchCy = PITCH.y + PITCH.height / 2;
const mouthTop = pitchCy - GOAL_MOUTH / 2;
const mouthBottom = pitchCy + GOAL_MOUTH / 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let i = 0; i < 6; i += 1) {
      players.push({
        team, index: i,
        name: TEAMS[team].players[i].name,
        number: TEAMS[team].players[i].number,
        keeper: !!TEAMS[team].players[i].keeper,
        x: 0, y: 0, vx: 0, vy: 0,
        homeX: 0, homeY: 0,
        kickTimer: 0, sprint: false,
      });
    }
  }

  const ball = { x: pitchCx, y: pitchCy, vx: 0, vy: 0, lastTouch: TEAM_KILAT, spin: 0 };

  const state = {
    players, ball,
    score: [0, 0],
    clock: 0, // real seconds played, 0..MATCH_SECONDS; shown as minutes
    phase: PHASE_PLAY,
    phaseTimer: 0,
    active: 4, // index into players[] of the human-controlled Kilat player
    goalScorer: null, // { team, name, minute } of the latest goal
    goalFlash: 0,
    scorers: [], // { team, name, minute }
    stats: [
      { shots: 0, onTarget: 0, possession: 0 },
      { shots: 0, onTarget: 0, possession: 0 },
    ],
    shotOpen: null, // { team } while a shot is travelling at goal
    message: '',
  };

  function formationSpot(team, index, attackShift) {
    const f = FORMATION[index];
    const x = team === TEAM_KILAT ? f.x : 1 - f.x;
    const px = PITCH.x + x * PITCH.width + (attackShift || 0);
    const py = PITCH.y + f.y * PITCH.height;
    return { x: px, y: py };
  }

  function placeKickoff(kickTeam) {
    for (const p of players) {
      const spot = formationSpot(p.team, p.index, 0);
      p.homeX = spot.x;
      p.homeY = spot.y;
      p.x = spot.x;
      p.y = spot.y;
      p.vx = 0;
      p.vy = 0;
    }
    // The kicking team's striker starts beside the ball; the other striker waits.
    const striker = players.find((p) => p.team === kickTeam && p.index === 5);
    striker.x = pitchCx - 26 * TEAMS[kickTeam].attack;
    striker.y = pitchCy;
    ball.x = pitchCx;
    ball.y = pitchCy;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = kickTeam;
    state.active = players.indexOf(players.find((p) => p.team === TEAM_KILAT && p.index === 5));
    state.phase = PHASE_PLAY;
    state.phaseTimer = 0;
    state.shotOpen = null;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = 0;
    state.scorers = [];
    state.stats = [
      { shots: 0, onTarget: 0, possession: 0 },
      { shots: 0, onTarget: 0, possession: 0 },
    ];
    state.goalScorer = null;
    state.goalFlash = 0;
    state.message = '';
    placeKickoff(TEAM_KILAT);
  }

  function minute() {
    return Math.min(90, Math.floor((state.clock / MATCH_SECONDS) * 90) + 1);
  }

  function goalLineX(team) {
    // The goal the given team attacks: Kilat attacks right, Bayu attacks left.
    return team === TEAM_KILAT ? PITCH.x + PITCH.width : PITCH.x;
  }

  function ownGoalX(team) {
    return team === TEAM_KILAT ? PITCH.x : PITCH.x + PITCH.width;
  }

  function nearestPlayer(team, x, y, skipKeeper) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      if (skipKeeper && p.keeper) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function autoSelect() {
    // The human controls the Kilat outfielder nearest the ball.
    const best = nearestPlayer(TEAM_KILAT, ball.x, ball.y, true);
    if (best) state.active = players.indexOf(best);
  }

  function kickBall(player, dirX, dirY, power) {
    const len = Math.hypot(dirX, dirY) || 1;
    const speed = BALL.kickMin + (BALL.kickMax - BALL.kickMin) * clamp(power, 0, 1);
    ball.vx = (dirX / len) * speed;
    ball.vy = (dirY / len) * speed;
    ball.lastTouch = player.team;
    player.kickTimer = PLAYER.kickCooldown;
    // A hard kick aimed at the enemy goal counts as a shot.
    const targetX = goalLineX(player.team);
    const towardGoal = (targetX - ball.x) * dirX > 0;
    if (speed > 380 && towardGoal) {
      state.stats[player.team].shots += 1;
      state.shotOpen = { team: player.team };
    }
    return EVENT_KICK;
  }

  function doGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    const scorer = nearestPlayer(scoringTeam, ball.x, ball.y, false);
    const entry = { team: scoringTeam, name: scorer ? scorer.name : TEAMS[scoringTeam].name, minute: minute() };
    state.scorers.push(entry);
    state.goalScorer = entry;
    if (state.shotOpen && state.shotOpen.team === scoringTeam) {
      state.stats[scoringTeam].onTarget += 1;
    }
    state.shotOpen = null;
    state.phase = PHASE_GOAL;
    state.phaseTimer = CELEBRATION_SECONDS;
    state.goalFlash = 1;
    return EVENT_GOAL;
  }

  function checkGoal() {
    if (ball.y < mouthTop || ball.y > mouthBottom) return 0;
    if (ball.x - BALL.radius <= PITCH.x) return doGoal(TEAM_BAYU);
    if (ball.x + BALL.radius >= PITCH.x + PITCH.width) return doGoal(TEAM_KILAT);
    return 0;
  }

  function bouncePost(px, py) {
    const dx = ball.x - px;
    const dy = ball.y - py;
    const d = Math.hypot(dx, dy);
    const min = BALL.radius + 5;
    if (d > 0 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = px + nx * min;
      ball.y = py + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.82;
        ball.vy *= 0.82;
      }
    }
  }

  function moveBall(dt) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.pow(BALL.friction, dt);
    ball.vx *= drag;
    ball.vy *= drag;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }
    ball.spin += speed * dt * 0.02;

    // Posts: the ball bounces off them.
    bouncePost(PITCH.x, mouthTop);
    bouncePost(PITCH.x, mouthBottom);
    bouncePost(PITCH.x + PITCH.width, mouthTop);
    bouncePost(PITCH.x + PITCH.width, mouthBottom);

    // Top and bottom touchlines: the ball stays in play off the boards in this
    // arcade version only when it is clearly not a goal-line exit; goal-line
    // exits outside the mouth become a kick-in (handled in step()).
    if (ball.y - BALL.radius < PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    }
    if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
  }

  function collidePlayers(dt) {
    for (const p of players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      const min = PLAYER.radius + BALL.radius - 2;
      if (d >= min || d === 0) continue;
      const nx = (ball.x - p.x) / d;
      const ny = (ball.y - p.y) / d;
      ball.x = p.x + nx * min;
      ball.y = p.y + ny * min;
      const pSpeed = Math.hypot(p.vx, p.vy);
      // A moving player dribbles the ball along; a still player just blocks it.
      const push = 60 + pSpeed * 0.85;
      ball.vx += nx * push * dt * 8;
      ball.vy += ny * push * dt * 8;
      ball.lastTouch = p.team;
      // The keeper smothering a fast shot is a save.
      if (p.keeper && state.shotOpen && state.shotOpen.team !== p.team) {
        state.stats[p.team].onTarget += 1;
        state.shotOpen = null;
        return EVENT_SAVE;
      }
    }
    return 0;
  }

  function steerPlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return;
    }
    const wantX = (dx / d) * speed;
    const wantY = (dy / d) * speed;
    p.vx += clamp(wantX - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.vy += clamp(wantY - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x + 6, PITCH.x + PITCH.width - 6);
    p.y = clamp(p.y, PITCH.y + 6, PITCH.y + PITCH.height - 6);
  }

  function keeperThink(p, dt) {
    const gx = ownGoalX(p.team);
    const lineX = p.team === TEAM_KILAT ? gx + 26 : gx - 26;
    // Stay on the line, tracking the ball's height; charge out when it is close.
    const ballComing = (ball.x - gx) * TEAMS[p.team].attack < 0;
    const ballDist = dist(p.x, p.y, ball.x, ball.y);
    const targetX = ballComing && ballDist < 260 ? ball.x : lineX;
    const targetY = clamp(ball.y, mouthTop + 14, mouthBottom - 14);
    const speed = ballComing && ballDist < 260 ? PLAYER.sprintSpeed : PLAYER.speed * 0.9;
    steerPlayer(p, targetX, targetY, speed, dt);
  }

  function aiThink(p, dt) {
    if (p.keeper) {
      keeperThink(p, dt);
      return;
    }
    const ballClose = dist(p.x, p.y, ball.x, ball.y);
    const chase = nearestPlayer(p.team, ball.x, ball.y, true) === p;
    const hasBall = ball.lastTouch === p.team;
    if (chase && ballClose < 420) {
      // Press the ball carrier, aiming slightly past the ball to win it.
      const tx = ball.x + ball.vx * 0.12;
      const ty = ball.y + ball.vy * 0.12;
      steerPlayer(p, tx, ty, PLAYER.sprintSpeed, dt);
      return;
    }
    if (hasBall) {
      // Support: drift into space ahead of the ball, toward the enemy goal.
      const ahead = goalLineX(p.team);
      const tx = clamp(p.homeX + (ahead - pitchCx) * 0.28, PITCH.x + 30, PITCH.x + PITCH.width - 30);
      steerPlayer(p, tx, p.homeY + (ball.y - pitchCy) * 0.18, PLAYER.speed * 0.8, dt);
      return;
    }
    // Marking / shape: hold a home spot shifted toward the ball.
    const tx = p.homeX + (ball.x - pitchCx) * 0.22;
    const ty = p.homeY + (ball.y - pitchCy) * 0.22;
    steerPlayer(p, tx, ty, PLAYER.speed * 0.85, dt);
  }

  function aiKick(p) {
    if (p.kickTimer > 0) return 0;
    if (dist(p.x, p.y, ball.x, ball.y) > BALL.trapRadius + 6) return 0;
    const targetX = goalLineX(p.team);
    const goalDist = Math.abs(targetX - ball.x);
    // Close to the enemy goal: shoot at the far corner. Otherwise pass upfield
    // to the teammate furthest up the pitch, or clear it when under pressure.
    let dirX;
    let dirY;
    let power = 0.55;
    if (goalDist < 340) {
      const cornerY = ball.y < pitchCy ? mouthBottom - 18 : mouthTop + 18;
      dirX = targetX - ball.x;
      dirY = cornerY - ball.y;
      power = 0.95;
    } else {
      const mate = players
        .filter((q) => q.team === p.team && q !== p && !q.keeper)
        .sort((a, b) => Math.abs(goalLineX(p.team) - b.x) - Math.abs(goalLineX(p.team) - a.x))[0];
      const nearFoe = nearestPlayer(p.team === TEAM_KILAT ? TEAM_BAYU : TEAM_KILAT, p.x, p.y, true);
      if (nearFoe && dist(nearFoe.x, nearFoe.y, p.x, p.y) < 46) {
        dirX = (goalLineX(p.team) - ball.x) * 0.6;
        dirY = range(random, -250, 250);
        power = 0.8;
      } else if (mate) {
        dirX = mate.x - ball.x;
        dirY = mate.y - ball.y;
        power = 0.42;
      } else {
        dirX = targetX - ball.x;
        dirY = 0;
        power = 0.6;
      }
    }
    return kickBall(p, dirX, dirY, power);
  }

  /**
   * One fixed step. `input` is { moveX, moveY, sprint, kick, kickAim, switchPlayer }
   * for the human-controlled Kilat player; `charge` is 0..1 while Space is held.
   */
  function step(dt, input, charge) {
    let events = 0;
    if (state.phase === PHASE_FULLTIME) return 0;
    if (state.goalFlash > 0) state.goalFlash = Math.max(0, state.goalFlash - dt * 1.4);

    if (state.phase === PHASE_GOAL) {
      state.phaseTimer -= dt;
      moveBall(dt * 0.2);
      if (state.phaseTimer <= 0) {
        // The conceding team kicks off.
        placeKickoff(state.score[0] + state.score[1] > 0
          ? (state.goalScorer.team === TEAM_KILAT ? TEAM_BAYU : TEAM_KILAT)
          : TEAM_KILAT);
        autoSelect();
      }
      return 0;
    }

    if (state.phase === PHASE_THROW) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = PHASE_PLAY;
        autoSelect();
      }
      return 0;
    }

    state.clock += dt;
    state.stats[ball.lastTouch].possession += dt;
    if (state.clock >= MATCH_SECONDS) {
      state.clock = MATCH_SECONDS;
      state.phase = PHASE_FULLTIME;
      return EVENT_FULLTIME;
    }

    // Human player.
    const active = players[state.active];
    if (active) {
      const speed = input.sprint ? PLAYER.sprintSpeed : PLAYER.speed;
      const mx = input.moveX || 0;
      const my = input.moveY || 0;
      const len = Math.hypot(mx, my) || 1;
      if (mx !== 0 || my !== 0) {
        active.vx += clamp((mx / len) * speed - active.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
        active.vy += clamp((my / len) * speed - active.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
      } else {
        active.vx *= 0.82;
        active.vy *= 0.82;
      }
      active.x = clamp(active.x + active.vx * dt, PITCH.x + 6, PITCH.x + PITCH.width - 6);
      active.y = clamp(active.y + active.vy * dt, PITCH.y + 6, PITCH.y + PITCH.height - 6);
      if (input.switchPlayer) autoSelect();
      if (input.kick && active.kickTimer <= 0 && dist(active.x, active.y, ball.x, ball.y) <= BALL.trapRadius + 8) {
        const aim = input.kickAim || { x: goalLineX(TEAM_KILAT) - ball.x, y: 0 };
        events |= kickBall(active, aim.x, aim.y, 0.25 + charge * 0.75);
      }
    }

    // Everyone else thinks for themselves.
    for (const p of players) {
      if (p.kickTimer > 0) p.kickTimer -= dt;
      if (p === active) continue;
      if (p.team === TEAM_KILAT) {
        if (p.keeper) keeperThink(p, dt);
        else aiThink(p, dt);
        events |= aiKick(p);
      } else {
        aiThink(p, dt);
        events |= aiKick(p);
      }
    }

    // Kilat teammates also shoot when a loose ball sits in front of goal.
    moveBall(dt);
    events |= collidePlayers(dt);

    // A shot that drifts harmlessly out of play closes without counting on target.
    if (state.shotOpen && Math.hypot(ball.vx, ball.vy) < 60) state.shotOpen = null;

    events |= checkGoal();
    if (state.phase !== PHASE_PLAY) return events;

    // Goal-line exit outside the mouth, or a ball that left the pitch: kick-in
    // from the nearest point, to the team that did not touch it last.
    const outLeft = ball.x - BALL.radius < PITCH.x - GOAL_DEPTH;
    const outRight = ball.x + BALL.radius > PITCH.x + PITCH.width + GOAL_DEPTH;
    const outTop = ball.y - BALL.radius < PITCH.y - 4;
    const outBottom = ball.y + BALL.radius > PITCH.y + PITCH.height + 4;
    if (outLeft || outRight || outTop || outBottom) {
      const team = ball.lastTouch === TEAM_KILAT ? TEAM_BAYU : TEAM_KILAT;
      ball.x = clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.width - 30);
      ball.y = clamp(ball.y, PITCH.y + 30, PITCH.y + PITCH.height - 30);
      ball.vx = 0;
      ball.vy = 0;
      ball.lastTouch = team;
      state.phase = PHASE_THROW;
      state.phaseTimer = 0.7;
      state.message = 'Kick-in';
    }
    return events;
  }

  reset();
  return { state, reset, step, placeKickoff, minute, autoSelect };
}
