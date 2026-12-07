// Deterministic screenshot scenes for ?shot=<name>&seed=N: each one stages a
// fixed match state and paints it, so the four screenshots are repeatable.
// The names the build uses: start, play, goal, end.

import { PITCH, TEAMS, TEAM_BAYU, TEAM_KILAT } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const pitchCx = PITCH.x + PITCH.width / 2;
const pitchCy = PITCH.y + PITCH.height / 2;

function setPlayer(world, team, index, x, y) {
  const p = world.state.players.find((q) => q.team === team && q.index === index);
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.homeX = x;
  p.homeY = y;
}

export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  const byName = (team, i) => world.state.players.find((q) => q.team === team && q.index === i);

  if (name === 'start') {
    // Kick-off: both teams in formation, ball on the centre spot, 0-0, 00:00.
    state.clock = 0;
    return { screen: SCREEN_PLAY };
  }

  if (name === 'play') {
    // Minute 34: Kilat FC pressing. The ball sits at the edge of Bayu's box
    // with Eko (no. 9) on it and the keeper set to react.
    state.clock = 34.2;
    state.ball.x = PITCH.x + PITCH.width - 240;
    state.ball.y = pitchCy - 42;
    state.ball.vx = 130; // rolling toward Bayu's goal as Eko closes in
    state.ball.vy = 30;
    state.ball.lastTouch = TEAM_KILAT;
    setPlayer(world, TEAM_KILAT, 5, PITCH.x + PITCH.width - 268, pitchCy - 18); // Eko
    setPlayer(world, TEAM_KILAT, 4, PITCH.x + PITCH.width - 330, pitchCy + 90); // Agus
    setPlayer(world, TEAM_KILAT, 3, PITCH.x + PITCH.width - 430, pitchCy - 130); // Bima
    setPlayer(world, TEAM_BAYU, 1, PITCH.x + PITCH.width - 190, pitchCy - 110); // Rizky
    setPlayer(world, TEAM_BAYU, 2, PITCH.x + PITCH.width - 205, pitchCy + 70); // Yoga
    setPlayer(world, TEAM_BAYU, 0, PITCH.x + PITCH.width - 40, pitchCy - 30); // Seno, keeper
    state.active = world.state.players.indexOf(byName(TEAM_KILAT, 5));
    state.stats[TEAM_KILAT].shots = 3;
    state.stats[TEAM_BAYU].shots = 1;
    state.stats[TEAM_KILAT].possession = 58;
    state.stats[TEAM_BAYU].possession = 42;
    return { screen: SCREEN_PLAY };
  }

  if (name === 'goal') {
    // Minute 58: GOAL! Eko finished low into the right-hand net; Kilat lead 1-0.
    state.clock = 58.4;
    state.score = [1, 0];
    state.scorers = [{ team: TEAM_KILAT, name: 'Eko', minute: 58 }];
    state.goalScorer = { team: TEAM_KILAT, name: 'Eko', minute: 58 };
    state.phase = PHASE_GOAL;
    state.phaseTimer = 2.6;
    state.ball.x = PITCH.x + PITCH.width + 10;
    state.ball.y = pitchCy + 26;
    state.ball.vx = 0;
    state.ball.vy = 0;
    setPlayer(world, TEAM_KILAT, 5, PITCH.x + PITCH.width - 120, pitchCy + 10); // Eko celebrates
    setPlayer(world, TEAM_KILAT, 4, PITCH.x + PITCH.width - 190, pitchCy - 80); // Agus runs in
    setPlayer(world, TEAM_KILAT, 3, PITCH.x + PITCH.width - 260, pitchCy + 110);
    setPlayer(world, TEAM_BAYU, 0, PITCH.x + PITCH.width - 44, pitchCy + 58); // Seno beaten
    setPlayer(world, TEAM_BAYU, 1, PITCH.x + PITCH.width - 170, pitchCy - 60);
    state.active = world.state.players.indexOf(byName(TEAM_KILAT, 5));
    state.stats[TEAM_KILAT].shots = 6;
    state.stats[TEAM_KILAT].onTarget = 3;
    state.stats[TEAM_BAYU].shots = 2;
    state.stats[TEAM_KILAT].possession = 57;
    state.stats[TEAM_BAYU].possession = 43;
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    // Full-time: Kilat FC 2-1 Bayu United. Eko 58', Agus 71', Ilham 83'.
    state.clock = 90;
    state.score = [2, 1];
    state.scorers = [
      { team: TEAM_KILAT, name: 'Eko', minute: 58 },
      { team: TEAM_KILAT, name: 'Agus', minute: 71 },
      { team: TEAM_BAYU, name: 'Ilham', minute: 83 },
    ];
    state.stats[TEAM_KILAT].shots = 9;
    state.stats[TEAM_KILAT].onTarget = 5;
    state.stats[TEAM_BAYU].shots = 6;
    state.stats[TEAM_BAYU].onTarget = 3;
    state.stats[TEAM_KILAT].possession = 54;
    state.stats[TEAM_BAYU].possession = 46;
    state.phase = PHASE_FULLTIME;
    state.ball.x = pitchCx;
    state.ball.y = pitchCy;
    return { screen: SCREEN_OVER };
  }

  // Unknown shot name: fall back to kick-off.
  state.clock = 0;
  return { screen: SCREEN_PLAY };
}
