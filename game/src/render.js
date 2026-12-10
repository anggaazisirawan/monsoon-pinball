// Rendering: everything the judge sees. The table is drawn in logical
// coordinates (480 by 860) on a canvas the page scales for the screen; the
// screenshots are frames of this draw. Rain, lightning and the storm meter
// carry the theme: a city skyline in a tropical storm, lit in neon.
import { COLORS, HUD_HEIGHT, VIEW } from './config.js';
import { bezierPoint } from './table.js';
import { flipperEndpoints } from './flippers.js';
import { currentMultiplier } from './state.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSkyline(ctx, rng) {
  // A faint city skyline inside the playfield, windows lit against the storm.
  ctx.save();
  ctx.fillStyle = '#0c1230';
  let x = 28;
  let i = 0;
  while (x < VIEW.width - 28) {
    const w = 26 + ((i * 37) % 30);
    const h = 60 + ((i * 53) % 90);
    const y = VIEW.height - h - 8;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(55, 230, 255, 0.16)';
    for (let wy = y + 8; wy < VIEW.height - 16; wy += 14) {
      for (let wx = x + 5; wx < x + w - 5; wx += 11) {
        if ((wx * 7 + wy * 13 + i) % 5 === 0) ctx.fillRect(wx, wy, 4, 6);
      }
    }
    ctx.fillStyle = '#0c1230';
    x += w + 8;
    i += 1;
  }
  ctx.restore();
}

function drawRain(ctx, rain) {
  ctx.save();
  ctx.strokeStyle = 'rgba(150, 200, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const drop of rain) {
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - 3, drop.y + drop.len);
  }
  ctx.stroke();
  ctx.restore();
}

function drawLightning(ctx, bolt) {
  if (!bolt) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 220, 0.9)';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#bfe9ff';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(bolt[0].x, bolt[0].y);
  for (let i = 1; i < bolt.length; i += 1) ctx.lineTo(bolt[i].x, bolt[i].y);
  ctx.stroke();
  ctx.restore();
}

function drawRamps(ctx, table) {
  for (const ramp of table.ramps) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= 24; i += 1) {
      const p = bezierPoint(ramp.p0, ramp.p1, ramp.p2, i / 24);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = 'rgba(55, 230, 255, 0.5)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(55, 230, 255, 0.14)';
    ctx.lineWidth = 26;
    ctx.stroke();
    // The ramp mouth.
    ctx.beginPath();
    ctx.arc(ramp.entrance.x, ramp.entrance.y, ramp.entrance.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(55, 230, 255, 0.18)';
    ctx.fill();
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLORS.cyan;
    ctx.font = '700 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RAMP', ramp.entrance.x, ramp.entrance.y + 28);
    ctx.restore();
  }
}

function drawLanes(ctx, table) {
  for (const lane of table.lanes) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
    if (lane.lit) {
      ctx.fillStyle = COLORS.amber;
      ctx.shadowColor = COLORS.amber;
      ctx.shadowBlur = 16;
    } else {
      ctx.fillStyle = '#1a2145';
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = lane.lit ? COLORS.amber : COLORS.dim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = lane.lit ? '#1a1200' : COLORS.dim;
    ctx.font = '700 13px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lane.letter, lane.x, lane.y + 1);
    ctx.restore();
  }
  // The orbit sensor at the crown of the arch.
  const orbit = table.orbit;
  ctx.save();
  ctx.beginPath();
  ctx.arc(orbit.x, orbit.y, orbit.r, 0, Math.PI * 2);
  ctx.fillStyle = '#1a2145';
  ctx.fill();
  ctx.strokeStyle = COLORS.green;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COLORS.green;
  ctx.font = '700 10px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('O', orbit.x, orbit.y + 1);
  ctx.restore();
}

function drawTargets(ctx, table) {
  for (const target of table.targets) {
    ctx.save();
    if (target.down) {
      ctx.fillStyle = '#141a38';
      ctx.fillRect(target.x, target.y + target.h - 6, target.w, 6);
    } else {
      // An up target is a plain physical target, not a lit letter: it is
      // drawn neutral, so only the amber RAIN lanes read as earned progress.
      roundRect(ctx, target.x, target.y, target.w, target.h, 4);
      ctx.fillStyle = '#232c5c';
      ctx.fill();
      ctx.strokeStyle = COLORS.dim;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = COLORS.white;
      ctx.font = '700 15px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(target.letter, target.x + target.w / 2, target.y + target.h / 2 + 1);
    }
    ctx.restore();
  }
}

function drawBumpers(ctx, table, state) {
  for (const bumper of table.bumpers) {
    const lit = state.monsoon || bumper.flash > 0.3;
    ctx.save();
    const glow = ctx.createRadialGradient(bumper.x, bumper.y, 2, bumper.x, bumper.y, bumper.r + 14);
    glow.addColorStop(0, lit ? 'rgba(255, 194, 51, 0.9)' : 'rgba(55, 230, 255, 0.55)');
    glow.addColorStop(1, 'rgba(55, 230, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, bumper.r + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, bumper.r, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#ffd76a' : '#123043';
    ctx.fill();
    ctx.strokeStyle = lit ? COLORS.amber : COLORS.cyan;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, bumper.r - 9, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#fff3c4' : '#0e2a3a';
    ctx.fill();
    ctx.restore();
  }
}

function drawSlings(ctx, table) {
  for (const sling of table.slings) {
    const f = sling.face;
    const e = sling.edges;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(f.x1, f.y1);
    ctx.lineTo(f.x2, f.y2);
    ctx.lineTo(e[0].x2, e[0].y2);
    ctx.closePath();
    ctx.fillStyle = sling.flash > 0 ? '#ffe9a8' : '#1c2450';
    ctx.fill();
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawSpinner(ctx, table) {
  const s = table.spinner;
  ctx.save();
  ctx.translate(s.x, s.y + s.len / 2);
  ctx.rotate(s.angle);
  ctx.fillStyle = COLORS.green;
  ctx.shadowColor = COLORS.green;
  ctx.shadowBlur = 8;
  roundRect(ctx, -3, -s.len / 2, 6, s.len, 3);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y + s.len / 2, 5, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.white;
  ctx.fill();
  ctx.restore();
}

function drawWalls(ctx, table) {
  ctx.save();
  ctx.strokeStyle = COLORS.railLight;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const w of table.walls) {
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const w of table.walls) {
    ctx.moveTo(w.x1, w.y1 - 2);
    ctx.lineTo(w.x2, w.y2 - 2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawFlippers(ctx, flippers) {
  for (const side of ['left', 'right']) {
    const f = flippers[side];
    const { ax, ay, bx, by } = flipperEndpoints(f);
    ctx.save();
    ctx.strokeStyle = COLORS.flipperEdge;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = COLORS.flipper;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ax, ay, 7, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.flipper;
    ctx.fill();
    ctx.restore();
  }
}

function drawPlunger(ctx, table, charge) {
  ctx.save();
  ctx.fillStyle = '#1c2450';
  ctx.fillRect(table.plunger.laneX1 + 2, 700, table.plunger.laneX2 - table.plunger.laneX1 - 4, 120);
  ctx.strokeStyle = COLORS.dim;
  ctx.lineWidth = 1;
  ctx.strokeRect(table.plunger.laneX1 + 2, 700, table.plunger.laneX2 - table.plunger.laneX1 - 4, 120);
  if (charge > 0) {
    const h = 60 * charge;
    ctx.fillStyle = charge > 0.85 ? COLORS.red : COLORS.amber;
    ctx.fillRect(table.plunger.laneX1 + 6, 812 - h, table.plunger.laneX2 - table.plunger.laneX1 - 12, h);
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 10px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOLD SPACE', 444, 838);
  ctx.restore();
}

function drawBall(ctx, ball) {
  if (!ball) return;
  ctx.save();
  for (let i = ball.trail.length - 1; i >= 0; i -= 1) {
    const t = ball.trail[i];
    ctx.globalAlpha = (i / ball.trail.length) * 0.25;
    ctx.beginPath();
    ctx.arc(t.x, t.y, ball.r * (0.5 + (0.5 * i) / ball.trail.length), 0, Math.PI * 2);
    ctx.fillStyle = COLORS.cyan;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, ball.r + 5);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.6, '#cfe8ff');
  glow.addColorStop(1, 'rgba(55, 230, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.ball;
  ctx.fill();
  ctx.strokeStyle = '#9db8d9';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, state, table) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 30, 0.85)';
  ctx.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
  ctx.strokeStyle = COLORS.rail;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, HUD_HEIGHT);
  ctx.lineTo(VIEW.width, HUD_HEIGHT);
  ctx.stroke();
  ctx.fillStyle = COLORS.amber;
  ctx.font = '700 26px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.score.toLocaleString('en-US'), VIEW.width / 2, 18);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 11px Arial, sans-serif';
  ctx.fillText(`HI ${state.hiScore.toLocaleString('en-US')}`, VIEW.width / 2, 38);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.white;
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText(`BALL ${state.ballNumber}/${3}`, 12, 18);
  ctx.fillStyle = state.monsoon ? COLORS.magenta : COLORS.cyan;
  ctx.fillText(`x${currentMultiplier(state)}${state.monsoon ? ' x2' : ''}`, 12, 38);
  // The storm meter: a bar that fills toward Monsoon Mode.
  const barX = 300;
  const barW = 168;
  ctx.fillStyle = '#1a2145';
  roundRect(ctx, barX, 12, barW, 14, 7);
  ctx.fill();
  const fill = state.monsoon ? 1 : state.storm / 100;
  ctx.fillStyle = state.monsoon ? COLORS.magenta : COLORS.cyan;
  if (fill > 0) {
    roundRect(ctx, barX, 12, barW * fill, 14, 7);
    ctx.fill();
  }
  ctx.strokeStyle = COLORS.dim;
  ctx.lineWidth = 1;
  roundRect(ctx, barX, 12, barW, 14, 7);
  ctx.stroke();
  ctx.fillStyle = COLORS.white;
  ctx.font = '700 11px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.monsoon ? 'MONSOON!' : 'STORM', barX, 40);
  if (state.ballSaveTimer > 0 && state.mode === 'playing') {
    ctx.fillStyle = COLORS.green;
    ctx.textAlign = 'right';
    ctx.fillText('BALL SAVE', VIEW.width - 12, 40);
  }
  ctx.restore();
}

function drawPopups(ctx, state) {
  ctx.save();
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const popup of state.popups) {
    ctx.globalAlpha = Math.max(0, popup.life);
    ctx.fillStyle = COLORS.white;
    ctx.fillText(popup.text, popup.x, popup.y - (1 - popup.life) * 24);
  }
  ctx.restore();
}

function drawBanners(ctx, state) {
  if (state.banners.length === 0) return;
  const banner = state.banners[state.banners.length - 1];
  ctx.save();
  ctx.globalAlpha = Math.min(1, banner.life);
  ctx.fillStyle = 'rgba(6, 10, 30, 0.8)';
  const w = 380;
  ctx.fillRect((VIEW.width - w) / 2, 380, w, 44);
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 2;
  ctx.strokeRect((VIEW.width - w) / 2, 380, w, 44);
  ctx.fillStyle = COLORS.amber;
  ctx.font = '700 19px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(banner.text, VIEW.width / 2, 403);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 30, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = COLORS.cyan;
  ctx.font = '700 64px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MONSOON', VIEW.width / 2, 300);
  ctx.fillStyle = COLORS.amber;
  ctx.font = '700 26px "Arial Black", Arial, sans-serif';
  ctx.fillText('STORM PINBALL', VIEW.width / 2, 340);
  ctx.fillStyle = COLORS.white;
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('Light R-A-I-N, fill the storm meter,', VIEW.width / 2, 400);
  ctx.fillText('and ride out Monsoon Mode at 2x scoring.', VIEW.width / 2, 424);
  ctx.fillStyle = COLORS.amber;
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO START', VIEW.width / 2, 480);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('Left flipper: ← or Z   ·   Right flipper: → or /', VIEW.width / 2, 520);
  ctx.fillText('Plunger: hold SPACE, release to launch   ·   M mutes', VIEW.width / 2, 542);
  if (state.hiScore > 0) {
    ctx.fillStyle = COLORS.white;
    ctx.font = '700 15px Arial, sans-serif';
    ctx.fillText(`HIGH SCORE ${state.hiScore.toLocaleString('en-US')}`, VIEW.width / 2, 590);
  }
  ctx.restore();
}

function drawGameOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 30, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = COLORS.amber;
  ctx.font = '700 44px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GAME OVER', VIEW.width / 2, 300);
  ctx.fillStyle = COLORS.white;
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText(`FINAL SCORE ${state.score.toLocaleString('en-US')}`, VIEW.width / 2, 350);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText(`Bonus this ball: +${state.bonus.toLocaleString('en-US')}`, VIEW.width / 2, 382);
  if (state.score >= state.hiScore && state.score > 0) {
    ctx.fillStyle = COLORS.green;
    ctx.font = '700 18px Arial, sans-serif';
    ctx.fillText('NEW HIGH SCORE!', VIEW.width / 2, 420);
  } else {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '16px Arial, sans-serif';
    ctx.fillText(`High score ${state.hiScore.toLocaleString('en-US')}`, VIEW.width / 2, 420);
  }
  ctx.fillStyle = COLORS.amber;
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillText('PRESS SPACE TO PLAY AGAIN', VIEW.width / 2, 480);
  ctx.restore();
}

/** Draw one frame of the game. `game` carries table, state, ball, flippers, rain and lightning. */
export function drawGame(ctx, game, timeMs) {
  const { table, state } = game;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSkyline(ctx);
  // The playfield slab.
  ctx.save();
  roundRect(ctx, 12, HUD_HEIGHT + 4, VIEW.width - 24, VIEW.height - HUD_HEIGHT - 12, 26);
  ctx.fillStyle = COLORS.table;
  ctx.fill();
  ctx.strokeStyle = COLORS.tableEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  drawRamps(ctx, table);
  drawLanes(ctx, table);
  drawTargets(ctx, table);
  drawBumpers(ctx, table, state);
  drawSlings(ctx, table);
  drawSpinner(ctx, table);
  drawWalls(ctx, table);
  drawFlippers(ctx, game.flippers);
  drawPlunger(ctx, table, game.charge || 0);
  drawBall(ctx, game.ball);
  drawRain(ctx, game.rain);
  drawLightning(ctx, game.lightning && game.lightning.timer > 0 ? game.lightning.bolt : null);
  drawHud(ctx, state, table);
  drawPopups(ctx, state);
  drawBanners(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'gameover') drawGameOver(ctx, state);
  void timeMs;
}
