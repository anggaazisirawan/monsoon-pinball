// Monsoon — tuning, layout and palette. One place holds every number the
// table, the physics and the scoring agree on, so a tweak lands everywhere.
export const VIEW = { width: 480, height: 860 };
export const HUD_HEIGHT = 56;

export const PHYS = {
  gravity: 1300,
  ballRadius: 9,
  wallRest: 0.35,
  bumperRest: 0.9,
  maxSpeed: 1800,
  step: 1 / 120,
};

export const FLIPPER = {
  length: 58,
  restDeg: 30,
  activeDeg: -28,
  upSpeed: 24,
  downSpeed: 12,
};

export const SCORE = {
  bumper: 100,
  bumperLit: 500,
  sling: 100,
  target: 1000,
  lane: 500,
  orbit: 750,
  spinner: 100,
  ramp: 1500,
  skillShot: 25000,
  laneSet: 5000,
  targetSet: 5000,
};

export const STORM = {
  lane: 20,
  target: 20,
  ramp: 15,
  bumper: 6,
  sling: 1,
  orbit: 10,
  spinner: 4,
  skillShot: 10,
  full: 100,
  monsoonSeconds: 30,
  ballSaveSeconds: 6,
};

export const GAME = {
  ballsPerGame: 3,
  plungerMinSpeed: 900,
  plungerMaxSpeed: 1750,
  plungerChargeSeconds: 1.2,
  rampMinSpeed: 520,
};

export const KEYS = {
  leftFlipper: ['ArrowLeft', 'KeyZ', 'KeyA'],
  rightFlipper: ['ArrowRight', 'Slash', 'Semicolon'],
  launch: ['Space', 'ArrowDown'],
  start: ['Space', 'Enter'],
  mute: ['KeyM'],
};

export const COLORS = {
  skyTop: '#0a0f2e',
  skyBottom: '#123043',
  table: '#101736',
  tableEdge: '#1c2450',
  rail: '#2a3468',
  railLight: '#3d4a8f',
  cyan: '#37e6ff',
  magenta: '#ff4fd8',
  amber: '#ffc233',
  green: '#4dff88',
  red: '#ff4d5e',
  white: '#f4f7ff',
  dim: '#8b93b8',
  flipper: '#ffc233',
  flipperEdge: '#8a6d1f',
  ball: '#ffffff',
};
