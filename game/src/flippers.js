// The flippers: two rotating bats. Each is a segment from a fixed pivot to a
// tip, swinging between a rest angle and an active angle. The bat's own
// surface velocity is what launches the ball: the collision reflects the
// ball's velocity relative to the moving surface, so a snapping flipper
// throws the ball and a falling one lets it roll off.
import { FLIPPER } from './config.js';
import { closestOnSegment } from './physics.js';

const DEG = Math.PI / 180;

/** A flipper on the 'left' or 'right' side of the table. */
export function createFlipper(side) {
  const pivot = side === 'left' ? { x: 172, y: 768 } : { x: 308, y: 768 };
  const rest = side === 'left' ? FLIPPER.restDeg : 180 - FLIPPER.restDeg;
  const active = side === 'left' ? FLIPPER.activeDeg : 180 - FLIPPER.activeDeg;
  return { side, pivot, rest: rest * DEG, active: active * DEG, angle: rest * DEG, omega: 0 };
}

/** The flipper's two endpoints at its current angle. */
export function flipperEndpoints(f) {
  const tip = {
    x: f.pivot.x + FLIPPER.length * Math.cos(f.angle),
    y: f.pivot.y + FLIPPER.length * Math.sin(f.angle),
  };
  return { ax: f.pivot.x, ay: f.pivot.y, bx: tip.x, by: tip.y };
}

/**
 * Swing the flipper toward its active angle while pressed, back to rest when
 * released. Returns the angular velocity actually applied this step.
 */
export function updateFlipper(f, dt, pressed) {
  const target = pressed ? f.active : f.rest;
  const speed = pressed ? FLIPPER.upSpeed : FLIPPER.downSpeed;
  const before = f.angle;
  if (f.angle < target) f.angle = Math.min(target, f.angle + speed * dt);
  else if (f.angle > target) f.angle = Math.max(target, f.angle - speed * dt);
  f.omega = (f.angle - before) / dt;
  return f.omega;
}

/**
 * Collide a ball with the flipper's moving surface. Mutates the ball.
 * Returns the impact speed when they touched, else 0.
 */
export function collideFlipper(ball, f) {
  const { ax, ay, bx, by } = flipperEndpoints(f);
  const c = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  let d = Math.sqrt(nx * nx + ny * ny);
  if (d >= ball.r) return 0;
  if (d < 0.0001) {
    nx = -(by - ay);
    ny = bx - ax;
    d = Math.sqrt(nx * nx + ny * ny) || 1;
    nx /= d;
    ny /= d;
    d = 0;
  } else {
    nx /= d;
    ny /= d;
  }
  const depth = ball.r - d;
  ball.x += nx * depth;
  ball.y += ny * depth;
  // Surface velocity at the contact point: omega crossed with (contact - pivot).
  const rx = c.x - f.pivot.x;
  const ry = c.y - f.pivot.y;
  const svx = -f.omega * ry;
  const svy = f.omega * rx;
  const rvx = ball.vx - svx;
  const rvy = ball.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const rest = 0.3;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return -vn;
}
