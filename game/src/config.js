// Kilat Cup — every tuning number, colour and name in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. A match lasts 90 real
// seconds, shown as 90 in-game minutes on the clock.

export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** The pitch rectangle, inside the scoreboard strip at the top. */
export const PITCH = { x: 48, y: 92, width: 1184, height: 596 };
export const GOAL_MOUTH = 150; // goal mouth height, centred on the pitch middle
export const GOAL_DEPTH = 26; // how far the net sticks out past the goal line

/** A full match in real seconds; the clock shows it as 90 in-game minutes. */
export const MATCH_SECONDS = 90;

/** How long the GOAL banner stays up before the conceding team kicks off. */
export const CELEBRATION_SECONDS = 2.6;

export const BALL = {
  radius: 8,
  friction: 0.9, // velocity kept per second (ball slows: v *= friction^dt)
  maxSpeed: 980,
  kickMin: 260,
  kickMax: 820,
  chargeTime: 0.9, // seconds holding Space to reach full power
  trapRadius: 30, // a player this close can trap / kick the ball
};

export const PLAYER = {
  radius: 13,
  keeperRadius: 15,
  speed: 178,
  sprintSpeed: 258,
  accel: 1500,
  kickCooldown: 0.35,
};

export const TEAM_KILAT = 0;
export const TEAM_BAYU = 1;

export const TEAMS = [
  {
    name: 'Kilat FC',
    short: 'KIL',
    colour: '#f5a623',
    dark: '#b97a0e',
    trim: '#fff7e0',
    attack: 1, // attacks the right-hand goal
    players: [
      { name: 'Raka', number: 1, keeper: true },
      { name: 'Dimas', number: 4 },
      { name: 'Fajar', number: 5 },
      { name: 'Bima', number: 8 },
      { name: 'Agus', number: 10 },
      { name: 'Eko', number: 9 },
    ],
  },
  {
    name: 'Bayu United',
    short: 'BYU',
    colour: '#14b8a6',
    dark: '#0b7c70',
    trim: '#e6fffa',
    attack: -1, // attacks the left-hand goal
    players: [
      { name: 'Seno', number: 1, keeper: true },
      { name: 'Rizky', number: 3 },
      { name: 'Yoga', number: 6 },
      { name: 'Dedi', number: 7 },
      { name: 'Hendra', number: 11 },
      { name: 'Ilham', number: 10 },
    ],
  },
];

/**
 * Kickoff formation, as fractions of the pitch (x across, y down). Index 0 is the
 * keeper, the rest are outfielders; Bayu mirrors the shape to attack the other way.
 */
export const FORMATION = [
  { x: 0.045, y: 0.5 },
  { x: 0.22, y: 0.24 },
  { x: 0.22, y: 0.76 },
  { x: 0.42, y: 0.3 },
  { x: 0.42, y: 0.7 },
  { x: 0.6, y: 0.5 },
];

export const PALETTE = {
  backdrop: '#0c1420',
  grassA: '#2e8b46',
  grassB: '#2a7f40',
  line: 'rgba(255,255,255,0.85)',
  net: 'rgba(255,255,255,0.55)',
  board: '#101c2e',
  boardEdge: '#233850',
  text: '#f4f7fa',
  muted: '#9fb2c3',
  gold: '#f5c542',
  ball: '#ffffff',
  ballShadow: 'rgba(0,0,0,0.35)',
  banner: 'rgba(8,18,32,0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
