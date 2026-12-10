// The game state: score, balls, multipliers, the storm meter and Monsoon
// Mode, and the bonus. Scoring answers the table's events; the table never
// touches the score itself, so the rules live in one place.
import { GAME, SCORE, STORM } from './config.js';

const MULTIPLIER_STEPS = [1, 2, 3, 5];

/** A fresh game, on the title screen. */
export function createState() {
  return {
    mode: 'title',
    score: 0,
    hiScore: 0,
    ballsLeft: GAME.ballsPerGame,
    ballNumber: 1,
    multiplierIndex: 0,
    storm: 0,
    monsoon: false,
    monsoonTimer: 0,
    ballSaveTimer: 0,
    skillShotArmed: false,
    bonus: 0,
    popups: [],
    banners: [],
  };
}

export function loadHiScore(state) {
  try {
    state.hiScore = Number(localStorage.getItem('monsoon-hiscore') || 0) || 0;
  } catch {
    state.hiScore = 0;
  }
}

export function saveHiScore(state) {
  if (state.score <= state.hiScore) return;
  state.hiScore = state.score;
  try {
    localStorage.setItem('monsoon-hiscore', String(state.hiScore));
  } catch {
    // Private mode or no storage: the score still shows this session.
  }
}

export function currentMultiplier(state) {
  return MULTIPLIER_STEPS[state.multiplierIndex];
}

/** Add points, with the multiplier and Monsoon Mode's doubling applied. */
export function addScore(state, points, x, y) {
  const value = points * currentMultiplier(state) * (state.monsoon ? 2 : 1);
  state.score += value;
  state.popups.push({ x, y, text: `+${value.toLocaleString('en-US')}`, life: 1 });
  return value;
}

function addBanner(state, text) {
  state.banners.push({ text, life: 2.5 });
}

/** Feed the storm meter; a full meter starts Monsoon Mode. */
export function addStorm(state, amount) {
  if (state.monsoon) return;
  state.storm = Math.min(STORM.full, state.storm + amount);
  if (state.storm >= STORM.full) {
    state.monsoon = true;
    state.monsoonTimer = STORM.monsoonSeconds;
    state.ballSaveTimer = Math.max(state.ballSaveTimer, STORM.monsoonSeconds);
    addBanner(state, 'MONSOON MODE — 2x SCORING, BALL SAVE');
  }
}

/** A rollover lane lit. `lanesLit`/`laneTotal` come from the table. */
export function onLane(state, lane, lanesLit, laneTotal) {
  addScore(state, SCORE.lane, lane.x, lane.y);
  addStorm(state, STORM.lane);
  if (lanesLit >= laneTotal) {
    state.multiplierIndex = Math.min(MULTIPLIER_STEPS.length - 1, state.multiplierIndex + 1);
    addScore(state, SCORE.laneSet, 240, 260);
    addBanner(state, `RAIN COMPLETE — MULTIPLIER x${currentMultiplier(state)}`);
  }
}

/** A drop target knocked down. `targetsDown`/`targetTotal` come from the table. */
export function onTarget(state, target, targetsDown, targetTotal) {
  addScore(state, SCORE.target, target.x + target.w, target.y + target.h / 2);
  addStorm(state, STORM.target);
  if (targetsDown >= targetTotal) {
    addScore(state, SCORE.targetSet, 120, 480);
    addBanner(state, 'TARGETS DOWN +5,000 — RESET');
  }
}

export function onRamp(state, ramp) {
  addScore(state, SCORE.ramp, ramp.entrance.x, ramp.entrance.y);
  addStorm(state, STORM.ramp);
}

export function onOrbit(state, x, y) {
  addScore(state, SCORE.orbit, x, y);
  addStorm(state, STORM.orbit);
}

export function onSpinner(state, x, y) {
  addScore(state, SCORE.spinner, x, y);
  addStorm(state, STORM.spinner);
}

export function onBumper(state, bumper, lit) {
  addScore(state, lit ? SCORE.bumperLit : SCORE.bumper, bumper.x, bumper.y);
  addStorm(state, STORM.bumper);
}

export function onSling(state, x, y) {
  addScore(state, SCORE.sling, x, y);
  addStorm(state, STORM.sling);
}

/** Set up a ball: the skill shot is armed, the save is on. */
export function startBall(state) {
  state.skillShotArmed = true;
  state.ballSaveTimer = STORM.ballSaveSeconds;
}

/** Start a whole game: score, storm and multiplier back to zero. */
export function startGame(state) {
  state.mode = 'playing';
  state.score = 0;
  state.ballsLeft = GAME.ballsPerGame;
  state.ballNumber = 1;
  state.multiplierIndex = 0;
  state.storm = 0;
  state.monsoon = false;
  state.monsoonTimer = 0;
  state.popups = [];
  state.banners = [];
  state.bonus = 0;
}

/**
 * End a ball: count the bonus, spend a ball. Returns 'next' or 'gameover'.
 * `table` supplies the targets-down and lanes-lit counts for the bonus.
 */
export function endBall(state, table) {
  const targetsDown = table.targets.filter((t) => t.down).length;
  const lanesLit = table.lanes.filter((l) => l.lit).length;
  state.bonus = state.storm * 100 + targetsDown * 250 + lanesLit * 250;
  state.score += state.bonus;
  state.ballsLeft -= 1;
  // The mode ends with the ball: the meter drains so the next ball must
  // build the storm again instead of re-triggering on its first hit.
  if (state.monsoon) state.storm = 0;
  state.monsoon = false;
  state.monsoonTimer = 0;
  if (state.ballsLeft <= 0) {
    state.mode = 'gameover';
    saveHiScore(state);
    return 'gameover';
  }
  state.ballNumber += 1;
  return 'next';
}

/** Tick the timers: Monsoon Mode, the ball save, popups and banners. */
export function updateState(state, dt) {
  if (state.monsoon) {
    state.monsoonTimer -= dt;
    if (state.monsoonTimer <= 0) {
      state.monsoon = false;
      state.monsoonTimer = 0;
      // The meter drains when the mode ends: the next Monsoon has to be
      // earned again, or it would re-trigger on the very next hit.
      state.storm = 0;
      addBanner(state, 'THE STORM PASSES');
    }
  }
  if (state.ballSaveTimer > 0) state.ballSaveTimer -= dt;
  for (const popup of state.popups) popup.life -= dt;
  state.popups = state.popups.filter((p) => p.life > 0);
  for (const banner of state.banners) banner.life -= dt;
  state.banners = state.banners.filter((b) => b.life > 0);
}
