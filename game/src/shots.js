// The screenshot scenes behind ?shot=cover|play|monsoon|end. A pose is a
// frame the real game can reach: cover and monsoon set the state out
// directly, play runs the real rules forward from a fresh game with a simple
// autopilot (flip when the ball drops toward a flipper, launch, repeat), and
// end is the game-over screen. The same seed always gives the same frame.
import { createRng } from './rng.js';
import { bezierPoint, resetTableForBall } from './table.js';
import { startBall, startGame } from './state.js';

const PLAY_SECONDS = 20;
const STEP = 1 / 120;

/** The autopilot's flipper call for the ball's position and velocity. */
export function autopilot(game) {
  const ball = game.ball;
  const input = { left: false, right: false, launch: false };
  if (game.ballState === 'plunger') {
    input.launch = game.charge < 0.85;
    return input;
  }
  if (!ball || game.ballState !== 'live') return input;
  if (ball.y > 600 && ball.vy > 0) {
    if (ball.x < 250) input.left = true;
    if (ball.x > 230) input.right = true;
  }
  return input;
}

function poseCover(game) {
  const { table, state } = game;
  startGame(state);
  state.score = 125400;
  state.ballNumber = 2;
  state.ballsLeft = 2;
  state.multiplierIndex = 2;
  state.storm = 80;
  state.mode = 'playing';
  for (const letter of ['R', 'A', 'I']) {
    const lane = table.lanes.find((l) => l.letter === letter);
    if (lane) lane.lit = true;
  }
  for (const bumper of table.bumpers) bumper.flash = 0.8;
  table.targets[0].down = true;
  game.ballState = 'live';
  const rampPoint = bezierPoint(table.ramps[0].p0, table.ramps[0].p1, table.ramps[0].p2, 0.45);
  game.ball = {
    x: rampPoint.x,
    y: rampPoint.y,
    vx: 0,
    vy: 0,
    r: 9,
    riding: { ramp: table.ramps[0], t: 0.45, speed: 700 },
    trail: [],
  };
  game.lightning = { bolt: null, timer: 0 };
}

function poseMonsoon(game) {
  const { table, state } = game;
  startGame(state);
  state.score = 342800;
  state.ballNumber = 3;
  state.ballsLeft = 1;
  state.multiplierIndex = 2;
  state.storm = 100;
  state.monsoon = true;
  state.monsoonTimer = 18;
  state.ballSaveTimer = 18;
  state.mode = 'playing';
  for (const lane of table.lanes) lane.lit = true;
  for (const bumper of table.bumpers) {
    bumper.flash = 1;
    bumper.lit = true;
  }
  game.ballState = 'live';
  game.ball = { x: 240, y: 300, vx: 260, vy: 180, r: 9, riding: null, trail: [] };
  game.lightning = {
    bolt: [
      { x: 120, y: 56 },
      { x: 150, y: 160 },
      { x: 120, y: 260 },
      { x: 165, y: 380 },
      { x: 140, y: 500 },
    ],
    timer: 0.12,
  };
}

function poseEnd(game) {
  const { state } = game;
  startGame(state);
  state.score = 187650;
  state.bonus = 12300;
  state.hiScore = 187650;
  state.ballsLeft = 0;
  state.mode = 'gameover';
  game.ballState = 'idle';
  game.ball = null;
}

function posePlay(game, step) {
  const { state } = game;
  startGame(state);
  state.mode = 'playing';
  game.ballState = 'plunger';
  game.ball = { x: 444, y: 782, vx: 0, vy: 0, r: 9, riding: null, trail: [] };
  startBall(state);
  const steps = Math.floor(PLAY_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) {
    step(STEP, autopilot(game));
    if (state.mode === 'gameover') break;
    if (game.ballState === 'idle') break;
  }
  game.lightning = { bolt: null, timer: 0 };
}

/**
 * Set the game to the named scene (cover, play, monsoon or end; any other
 * name is the title screen) and return the screen to show. `step` advances
 * the game one fixed step with an input, as the main loop does.
 */
export function stageShot(name, game, step) {
  game.rng = createRng(1);
  resetTableForBall(game.table);
  game.plungerCharge = 0;
  game.charging = false;
  if (name === 'play') posePlay(game, step);
  else if (name === 'monsoon') poseMonsoon(game);
  else if (name === 'end') poseEnd(game);
  else if (name === 'cover') poseCover(game);
  else {
    game.state.mode = 'title';
    game.ballState = 'idle';
    game.ball = null;
  }
  return game.state.mode;
}
