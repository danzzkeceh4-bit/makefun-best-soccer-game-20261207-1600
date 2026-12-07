// Boot and the one loop: input is read once per frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and full-time. Holding Space charges a kick — the charge bar
// fills while held and the kick fires on release.
//
// ?seed=N fixes the AI's decisions. ?shot=start|play|goal|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, PHASE_PLAY } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** The last full-time result, kept between visits (this browser only). */
const LAST_KEY = 'kilat-cup.last-result';
function readLast() {
  try {
    return window.localStorage.getItem(LAST_KEY) ?? '';
  } catch {
    return '';
  }
}
function saveLast(value) {
  try {
    window.localStorage.setItem(LAST_KEY, value);
  } catch {
    // Storage can be off (private windows): the result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 0, '');
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let charge = 0;
  let chargeHeld = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    charge = 0;
    chargeHeld = false;
    screen = SCREEN_PLAY;
    announce('Kick-off! Kilat FC vs Bayu United.');
  }

  // One fixed step, fed the actions read once this frame.
  function stepOnce(actions) {
    const wasHeld = chargeHeld;
    chargeHeld = input.isKickHeld();
    if (chargeHeld && world.state.phase === PHASE_PLAY) {
      charge = Math.min(1, charge + STEP / 0.9);
    }
    const released = wasHeld && !chargeHeld;
    const kickNow = actions.kick || released;
    const events = world.step(STEP, {
      moveX: actions.moveX,
      moveY: actions.moveY,
      sprint: actions.sprint,
      kick: kickNow,
      kickAim: actions.kickAim,
      switchPlayer: actions.switchPlayer,
    }, charge);
    if (kickNow) charge = 0;
    if (events & EVENT_GOAL) {
      const g = world.state.goalScorer;
      announce(`Gol! ${g.name} mencetak gol untuk ${g.team === 0 ? 'Kilat FC' : 'Bayu United'} di menit ${g.minute}.`);
    }
    if (events & EVENT_FULLTIME) {
      screen = SCREEN_OVER;
      const s = world.state.score;
      saveLast(`Hasil terakhir: Kilat FC ${s[0]} - ${s[1]} Bayu United`);
      announce(`Full-time. Kilat FC ${s[0]} - ${s[1]} Bayu United.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions.pause && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions.pause && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut.');
    }
    if (screen === SCREEN_PLAY) {
      let guard = 0;
      while (accumulator >= STEP && screen === SCREEN_PLAY && guard < 20) {
        stepOnce(actions);
        accumulator -= STEP;
        guard += 1;
      }
      if (guard >= 20) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, screen === SCREEN_PLAY ? charge : 0, screen === SCREEN_TITLE ? readLast() : '');
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  canvas.addEventListener('click', () => {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
  });

  announce('Kilat Cup. Tekan Spasi atau klik untuk kick-off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
