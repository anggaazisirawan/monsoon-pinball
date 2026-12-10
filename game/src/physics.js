// Circle physics: the only shapes the table needs are segments and circles.
// Each collide function resolves the penetration first (push the ball out
// along the contact normal), then reflects the part of the velocity that was
// moving into the surface, so a fast ball never tunnels or sticks.
export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

/** The closest point on segment AB to point P, with its parameter t in [0, 1]. */
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = clamp(t, 0, 1);
  return { x: ax + dx * t, y: ay + dy * t, t };
}

/**
 * Collide a ball with a static segment. Mutates the ball. Returns the contact
 * normal and depth when they touched, else null. `rest` is the restitution.
 */
export function collideCircleSegment(ball, x1, y1, x2, y2, rest) {
  const c = closestOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  const d2 = nx * nx + ny * ny;
  const r = ball.r;
  if (d2 >= r * r) return null;
  let d = Math.sqrt(d2);
  if (d < 0.0001) {
    // Dead centre on the segment: push along the segment's normal.
    nx = -(y2 - y1);
    ny = x2 - x1;
    d = Math.sqrt(nx * nx + ny * ny) || 1;
    nx /= d;
    ny /= d;
    d = 0;
  } else {
    nx /= d;
    ny /= d;
  }
  const depth = r - d;
  ball.x += nx * depth;
  ball.y += ny * depth;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return { nx, ny, depth, impact: -vn };
}

/**
 * Collide a ball with a static circle (a bumper body, a post). Mutates the
 * ball. Returns the contact normal and depth when they touched, else null.
 */
export function collideCircle(ball, cx, cy, cr, rest) {
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  let d = Math.sqrt(nx * nx + ny * ny);
  const min = ball.r + cr;
  if (d >= min) return null;
  if (d < 0.0001) {
    nx = 0;
    ny = -1;
    d = 0;
  } else {
    nx /= d;
    ny /= d;
  }
  const depth = min - d;
  ball.x += nx * depth;
  ball.y += ny * depth;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return { nx, ny, depth, impact: -vn };
}
