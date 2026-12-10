// Monsoon — boot, the fixed-step loop, and the ball's life: plunger, live
// play, drain or save, next ball, game over. The table reports scoring
// events; this file answers them with the game state and the sounds.
import { GAME, PHYS, SCORE, STORM, VIEW } from './config.js';
import { createRng } from './rng.js';
import { buildTable, collideTable, resetTableForBall, updateTable } from './table.js';
import { collideFlipper, createFlipper, updateFlipper } from './flippers.js';
import {
  addScore,
  addStorm,
  createState,
  currentMultiplier,
  endBall,
  loadHiScore,
  onBumper,
  onLane,
  onOrbit,
  onRamp,
  onSling,
  onSpinner,
  onTarget,
  startBall,
  startGame,
  updateState,
} from './state.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';

const STEP = PHYS.step;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || (Date.now() % 2147483647));
const shotName = params.get('shot');

const audio = createAudio();
const table = buildTable();
const state = createState();
loadHiScore(state);

const game = {
  table,
  state,
  ball: null,
  flippers: { left: createFlipper('left'), right: createFlipper('right') },
  rng: createRng(seed),
  rain: [],
  lightning: { bolt: null, timer: 0 },
  input: { left: false, right: false, launch: false },
  charging: false,
  charge: 0,
  launchTime: -10,
  launchCharge: 0,
  ballState: 'idle',
  frozen: false,
  time: 0,
};

function makeRain() {
  const rain = [];
  for (let i = 0; i < 70; i += 1) {
    rain.push({
      x: game.rng() * VIEW.width,
      y: game.rng() * VIEW.height,
      len: 8 + game.rng() * 14,
      speed: 300 + game.rng() * 300,
    });
  }
  return rain;
}
game.rain = makeRain();

function makeLightningBolt() {
  const bolt = [{ x: 40 + game.rng() * 400, y: 56 }];
  let x = bolt[0].x;
  let y = 56;
  while (y < 500) {
    x += (game.rng() - 0.5) * 70;
    y += 70 + game.rng() * 60;
    bolt.push({ x, y });
  }
  return bolt;
}

function placeBallAtPlunger() {
  game.ball = { x: table.plunger.x, y: table.plunger.restY, vx: 0, vy: 0, r: PHYS.ballRadius, riding: null, trail: [] };
  game.ballState = 'plunger';
  game.charge = 0;
  game.charging = false;
}

function launchBall() {
  const power = game.charge;
  const speed = GAME.plungerMinSpeed + (GAME.plungerMaxSpeed - GAME.plungerMinSpeed) * power;
  game.ball.vy = -speed;
  game.ball.vx = 0;
  game.ballState = 'live';
  game.charging = false;
  game.charge = 0;
  game.launchTime = game.time;
  game.launchCharge = power;
  audio.launch();
}

function saveBall() {
  state.banners.push({ text: 'BALL SAVED', life: 2 });
  placeBallAtPlunger();
}

function drainBall() {
  audio.drain();
  if (state.ballSaveTimer > 0 || state.monsoon) {
    saveBall();
    return;
  }
  const result = endBall(state, table);
  if (result === 'gameover') {
    game.ballState = 'idle';
    game.ball = null;
    return;
  }
  resetTableForBall(table);
  startBall(state);
  placeBallAtPlunger();
}

/** Answer one table event with score, storm and sound. */
function answerEvent(event) {
  switch (event.type) {
    case 'bumper':
      onBumper(state, event.bumper, state.monsoon);
      audio.bumper();
      break;
    case 'sling':
      onSling(state, event.x, event.y);
      audio.sling();
      break;
    case 'target': {
      onTarget(state, event.target, table.targets.filter((t) => t.down).length, table.targets.length);
      audio.target();
      if (table.targets.every((t) => t.down)) {
        for (const t of table.targets) t.down = false;
      }
      break;
    }
    case 'lane': {
      onLane(state, event.lane, table.lanes.filter((l) => l.lit).length, table.lanes.length);
      audio.lane();
      if (table.lanes.every((l) => l.lit)) {
        for (const lane of table.lanes) lane.lit = false;
      }
      break;
    }
    case 'orbit': {
      // The skill shot: a near-full-power plunge that reaches the crown of
      // the arch fast. Any later orbit crossing is just the orbit bonus.
      const isSkillShot = state.skillShotArmed && game.launchCharge >= 0.9 && game.time - game.launchTime < 1.2;
      onOrbit(state, event.x, event.y);
      audio.lane();
      if (isSkillShot) {
        addScore(state, SCORE.skillShot, event.x, event.y);
        // A perfect plunge also feeds the storm: the skill shot is the
        // most deliberate shot in the game, so it earns storm as well.
        addStorm(state, STORM.skillShot);
        state.banners.push({ text: 'SKILL SHOT +25,000', life: 2.5 });
        audio.skillShot();
      }
      state.skillShotArmed = false;
      break;
    }
    case 'spinner':
      onSpinner(state, event.x, event.y);
      audio.spinner();
      break;
    case 'ramp-enter':
      onRamp(state, event.ramp);
      audio.ramp();
      break;
    default:
      break;
  }
}

/**
 * One fixed step of the game. `input` is {left, right, launch} for this step;
 * the live loop passes the held keys, a screenshot pose passes the autopilot.
 */
function stepGame(dt, input) {
  game.time += dt;
  updateState(state, dt);
  updateTable(table, dt);
  // A skill shot is only on for the first two seconds after a launch.
  if (state.skillShotArmed && game.time - game.launchTime > 2) state.skillShotArmed = false;

  for (const drop of game.rain) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.18 * dt;
    if (drop.y > VIEW.height) {
      drop.y = -20;
      drop.x = game.rng() * VIEW.width;
    }
  }
  if (game.lightning.timer > 0) {
    game.lightning.timer -= dt;
  } else if (game.rng() < dt * (state.monsoon ? 0.5 : 0.05)) {
    game.lightning.bolt = makeLightningBolt();
    game.lightning.timer = 0.12;
    if (state.monsoon) audio.thunder();
  }

  const leftWas = game.input.left;
  const rightWas = game.input.right;
  game.input.left = input.left;
  game.input.right = input.right;
  updateFlipper(game.flippers.left, dt, input.left);
  updateFlipper(game.flippers.right, dt, input.right);
  if (input.left && !leftWas) audio.flipper();
  if (input.right && !rightWas) audio.flipper();

  if (game.ballState === 'plunger' && game.ball) {
    if (input.launch) {
      game.charging = true;
      game.charge = Math.min(1, game.charge + dt / GAME.plungerChargeSeconds);
    } else if (game.charging) {
      launchBall();
    }
  }

  if (game.ballState !== 'live' || !game.ball) return;
  const ball = game.ball;
  if (!ball.riding) {
    ball.vy += PHYS.gravity * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > PHYS.maxSpeed) {
      ball.vx *= PHYS.maxSpeed / speed;
      ball.vy *= PHYS.maxSpeed / speed;
    }
  }
  const events = [];
  collideTable(table, ball, dt, events);
  collideFlipper(ball, game.flippers.left);
  collideFlipper(ball, game.flippers.right);
  // A snapping flipper can throw the ball faster than the cap: clamp it here,
  // after every collision, so it never steps far enough in one substep to
  // tunnel through a wall.
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > PHYS.maxSpeed) {
    ball.vx *= PHYS.maxSpeed / sp;
    ball.vy *= PHYS.maxSpeed / sp;
  }
  for (const event of events) answerEvent(event);

  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.shift();

  if (ball.y > table.drainY) drainBall();
  // A weak plunge falls back and settles on the lane floor: hand the ball
  // back to the plunger for another try instead of stranding it.
  else if (ball.y > 760 && ball.x > 430 && ball.x < 458 && Math.hypot(ball.vx, ball.vy) < 60) {
    placeBallAtPlunger();
  }
}

function startPlaying() {
  if (state.mode === 'playing') return;
  audio.ensure();
  startGame(state);
  resetTableForBall(table);
  startBall(state);
  placeBallAtPlunger();
}

createInput(canvas, {
  onLeft(down) {
    game.input.left = down;
  },
  onRight(down) {
    game.input.right = down;
  },
  onLaunchStart() {
    audio.ensure();
    if (state.mode !== 'playing') {
      startPlaying();
      return;
    }
    game.input.launch = true;
  },
  onLaunchEnd() {
    game.input.launch = false;
  },
  onStart() {
    if (state.mode !== 'playing') startPlaying();
  },
  onMute() {
    audio.setMuted(!audio.muted);
  },
});

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

if (shotName) {
  stageShot(shotName, game, (dt, input) => stepGame(dt, input));
  game.frozen = true;
  if (state.monsoon) audio.startRain();
}

let last = performance.now();
let acc = 0;
let statusTimer = 0;
function frame(now) {
  const frameDt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  if (!game.frozen) {
    acc += frameDt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      stepGame(STEP, game.input);
      acc -= STEP;
      guard += 1;
    }
    if (guard >= 8) acc = 0;
  }
  drawGame(ctx, game, now);
  statusTimer += frameDt;
  if (statusTimer > 0.5) {
    statusTimer = 0;
    statusLine.textContent =
      state.mode === 'playing'
        ? `Monsoon pinball. Score ${state.score}. Ball ${state.ballNumber} of 3. Multiplier ${currentMultiplier(state)}.`
        : state.mode === 'gameover'
          ? `Game over. Final score ${state.score}.`
          : 'Monsoon pinball. Press Space or click to start.';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A hook for the cloud-browser play-test: inspect the game, re-pose a shot,
// or drive the flippers from the console.
window.__monsoon = {
  game,
  state,
  stageShot(name) {
    stageShot(name, game, (dt, input) => stepGame(dt, input));
    game.frozen = true;
  },
  unfreeze() {
    game.frozen = false;
  },
};
