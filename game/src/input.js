// Keyboard and mouse for Kilat Cup: WASD or arrows move the active Kilat
// player, Space (hold to charge, release to shoot) kicks, Shift sprints,
// X switches to the Kilat player nearest the ball, and the mouse clicks a
// teammate to control them or clicks a direction to aim a kick.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, world) {
  const keys = new Set();
  let kickHeld = false;
  let kickPressed = false;
  let kickAim = null;
  let switchPressed = false;
  let confirmPressed = false;
  let pausePressed = false;
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;

  function toGameCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'KeyJ') {
      kickHeld = true;
      kickPressed = true;
      event.preventDefault();
    }
    if (event.code === 'KeyX') switchPressed = true;
    if (event.code === 'Enter' || event.code === 'Space') confirmPressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') pausePressed = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space' || event.code === 'KeyJ') kickHeld = false;
  });
  window.addEventListener('blur', () => {
    keys.clear();
    kickHeld = false;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toGameCoords(event.clientX, event.clientY);
    mouseDown = true;
    mouseX = p.x;
    mouseY = p.y;
    // Clicking a teammate takes control of them; clicking open grass aims the
    // next kick in that direction.
    const state = world.state;
    let best = null;
    let bestD = 42;
    for (const pl of state.players) {
      if (pl.team !== 0) continue;
      const d = Math.hypot(pl.x - p.x, pl.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = pl;
      }
    }
    if (best) {
      state.active = state.players.indexOf(best);
    } else {
      const ball = state.ball;
      kickAim = { x: p.x - ball.x, y: p.y - ball.y };
      if (Math.hypot(ball.x - state.players[state.active].x, ball.y - state.players[state.active].y) <= 40) {
        kickPressed = true;
      }
    }
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = toGameCoords(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
  });

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  /** Consumed once per frame by the game loop. */
  function takeActions() {
    const move = direction();
    const actions = {
      moveX: move.x,
      moveY: move.y,
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      kick: kickPressed,
      kickAim,
      switchPlayer: switchPressed,
      confirm: confirmPressed,
      pause: pausePressed,
      mouse: { down: mouseDown, x: mouseX, y: mouseY },
    };
    kickPressed = false;
    switchPressed = false;
    confirmPressed = false;
    pausePressed = false;
    return actions;
  }

  function isKickHeld() {
    return kickHeld;
  }

  return { takeActions, isKickHeld };
}
