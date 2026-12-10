// The table: every wall, bumper, sling, target, lane, ramp and sensor, built
// once from the layout, and the collision pass that runs them each step.
// Geometry lives in table coordinates (the canvas is 480 by 860, the top 56
// pixels are the score strip). A ball event is pushed for anything that
// scores, lights or kicks, so the game state can answer it.
import { GAME, PHYS, VIEW } from './config.js';
import { collideCircle, collideCircleSegment } from './physics.js';

const ARCH_CENTRE = { x: 240, y: 206 };
const ARCH_RX = 220;
const ARCH_RY = 120;

/** Points along the top arch, from the left wall over the crown to the right. */
function archPoints() {
  const points = [];
  for (let i = 0; i <= 16; i += 1) {
    const a = Math.PI - (i * Math.PI) / 16;
    points.push({ x: ARCH_CENTRE.x + ARCH_RX * Math.cos(a), y: ARCH_CENTRE.y - ARCH_RY * Math.sin(a) });
  }
  return points;
}

function segmentsFromPoints(points) {
  const out = [];
  for (let i = 0; i + 1 < points.length; i += 1) {
    out.push({ x1: points[i].x, y1: points[i].y, x2: points[i + 1].x, y2: points[i + 1].y });
  }
  return out;
}

/** A quadratic bezier point at t. */
export function bezierPoint(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

/** Rough length of a quadratic bezier, sampled. */
function bezierLength(p0, p1, p2) {
  let len = 0;
  let prev = p0;
  for (let i = 1; i <= 24; i += 1) {
    const p = bezierPoint(p0, p1, p2, i / 24);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return len;
}

/** Build the table: walls, bumpers, slings, targets, lanes, ramps, sensors. */
export function buildTable() {
  const walls = [
    ...segmentsFromPoints(archPoints()),
    { x1: 20, y1: 206, x2: 20, y2: 696 },
    { x1: 20, y1: 696, x2: 55, y2: 746 },
    { x1: 460, y1: 206, x2: 460, y2: 800 },
    // Shooter lane: its left wall, and the one-way gate at its top. Both
    // lane walls run all the way to the lane floor, so a launch never clips
    // a slant or a wall corner on its way up, and a weak plunge is caught
    // in the pocket for another try instead of leaking into the outlane.
    { x1: 428, y1: 206, x2: 428, y2: 800 },
    { x1: 428, y1: 800, x2: 460, y2: 800 },
    // Outlane dividers and inlane floors. Each floor ends exactly at its
    // flipper pivot, so a ball rolling down it lands on the flipper bat
    // (where a flip can reach it) instead of wedging between the floor's
    // end and the pivot cap.
    { x1: 95, y1: 686, x2: 95, y2: 751 },
    { x1: 385, y1: 686, x2: 385, y2: 751 },
    { x1: 95, y1: 751, x2: 172, y2: 768 },
    { x1: 385, y1: 751, x2: 308, y2: 768 },
    // Orbit funnels: nearly flat, so a ball coming around the top arch and
    // down an outer wall bounces up into the nearest bumper instead of
    // hugging the wall all the way into an outlane. The right one is
    // one-way (it only blocks a falling ball): a launch rising through the
    // lane must pass through it, and a ball falling back onto it is sent
    // into the playfield instead of down the lane.
    { x1: 20, y1: 300, x2: 130, y2: 320 },
    { x1: 460, y1: 300, x2: 350, y2: 320, downOnly: true },
  ];
  const gate = { x1: 428, y1: 216, x2: 460, y2: 216 };
  const bumpers = [
    { x: 165, y: 281, r: 26, flash: 0, lit: false },
    { x: 315, y: 281, r: 26, flash: 0, lit: false },
    { x: 240, y: 361, r: 26, flash: 0, lit: false },
  ];
  const slings = [
    {
      side: 'left',
      face: { x1: 105, y1: 631, x2: 168, y2: 694 },
      kick: { x: 0.707, y: -0.707 },
      edges: [
        { x1: 168, y1: 694, x2: 105, y2: 701 },
        { x1: 105, y1: 701, x2: 105, y2: 631 },
      ],
      flash: 0,
    },
    {
      side: 'right',
      face: { x1: 375, y1: 631, x2: 312, y2: 694 },
      kick: { x: -0.707, y: -0.707 },
      edges: [
        { x1: 312, y1: 694, x2: 375, y2: 701 },
        { x1: 375, y1: 701, x2: 375, y2: 631 },
      ],
      flash: 0,
    },
  ];
  const targets = [
    { x: 52, y: 416, w: 26, h: 34, letter: 'R', down: false },
    { x: 52, y: 466, w: 26, h: 34, letter: 'A', down: false },
    { x: 52, y: 516, w: 26, h: 34, letter: 'I', down: false },
  ];
  // The RAIN rollovers sit just above the bumper cluster, in the path of
  // balls kicked up by the bumpers — the old row under the arch crown never
  // saw the ball (the arch dumps it down the sides, not through the middle).
  const lanes = [
    { x: 130, y: 248, r: 16, letter: 'R', lit: false, armed: true },
    { x: 200, y: 248, r: 16, letter: 'A', lit: false, armed: true },
    { x: 270, y: 248, r: 16, letter: 'I', lit: false, armed: true },
    { x: 340, y: 248, r: 16, letter: 'N', lit: false, armed: true },
  ];
  const orbit = { x: 240, y: 104, r: 12, armed: true };
  const spinner = { x: 240, y: 451, len: 50, angle: 0, spin: 0, cooldown: 0, prevX: null };
  const ramps = [
    {
      id: 'left',
      p0: { x: 100, y: 386 },
      p1: { x: 240, y: 116 },
      p2: { x: 380, y: 386 },
      entrance: { x: 100, y: 386, r: 20 },
      length: 0,
    },
    {
      id: 'right',
      p0: { x: 380, y: 386 },
      p1: { x: 240, y: 156 },
      p2: { x: 100, y: 386 },
      entrance: { x: 380, y: 386, r: 20 },
      length: 0,
    },
  ];
  for (const ramp of ramps) ramp.length = bezierLength(ramp.p0, ramp.p1, ramp.p2);
  return {
    walls,
    gate,
    bumpers,
    slings,
    targets,
    lanes,
    orbit,
    spinner,
    ramps,
    plunger: { x: 444, restY: 782, laneX1: 428, laneX2: 460 },
    drainY: 845,
    width: VIEW.width,
    height: VIEW.height,
  };
}

/** Fresh ball state: targets up, lanes dark, spinner still. */
export function resetTableForBall(table) {
  for (const t of table.targets) t.down = false;
  for (const lane of table.lanes) {
    lane.lit = false;
    lane.armed = true;
  }
  table.orbit.armed = true;
  table.spinner.angle = 0;
  table.spinner.spin = 0;
  table.spinner.cooldown = 0;
  table.spinner.prevX = null;
  for (const b of table.bumpers) {
    b.flash = 0;
    b.lit = false;
  }
  for (const s of table.slings) s.flash = 0;
}

function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Advance a ball riding a ramp along its arc; returns true while riding. */
function stepRampRider(table, ball, dt, events) {
  const ride = ball.riding;
  if (!ride) return false;
  ride.t += (ride.speed / ride.ramp.length) * dt;
  if (ride.t >= 1) {
    const end = bezierPoint(ride.ramp.p0, ride.ramp.p1, ride.ramp.p2, 1);
    const tangent = { x: 2 * (ride.ramp.p2.x - ride.ramp.p1.x), y: 2 * (ride.ramp.p2.y - ride.ramp.p1.y) };
    const len = Math.hypot(tangent.x, tangent.y) || 1;
    const exitSpeed = Math.max(380, ride.speed * 0.7);
    ball.x = end.x;
    ball.y = end.y;
    ball.vx = (tangent.x / len) * exitSpeed;
    ball.vy = (tangent.y / len) * exitSpeed;
    ball.riding = null;
    events.push({ type: 'ramp-exit', x: end.x, y: end.y, ramp: ride.ramp });
    return false;
  }
  const p = bezierPoint(ride.ramp.p0, ride.ramp.p1, ride.ramp.p2, ride.t);
  ball.x = p.x;
  ball.y = p.y;
  ball.vx = 0;
  ball.vy = 0;
  return true;
}

/**
 * One collision pass over the table. Mutates the ball and the table, and
 * pushes scoring events for the game state to answer.
 */
export function collideTable(table, ball, dt, events) {
  if (stepRampRider(table, ball, dt, events)) return;

  for (const w of table.walls) {
    if (w.downOnly && ball.vy <= 0) continue;
    collideCircleSegment(ball, w.x1, w.y1, w.x2, w.y2, PHYS.wallRest);
  }
  // The shooter-lane gate only stops a ball falling back down the lane.
  if (ball.vy > 0) collideCircleSegment(ball, table.gate.x1, table.gate.y1, table.gate.x2, table.gate.y2, 0.3);

  for (const bumper of table.bumpers) {
    const hit = collideCircle(ball, bumper.x, bumper.y, bumper.r, PHYS.bumperRest);
    if (hit) {
      ball.vx += hit.nx * 320;
      ball.vy += hit.ny * 320;
      const speed = ballSpeed(ball);
      if (speed > PHYS.maxSpeed) {
        ball.vx *= PHYS.maxSpeed / speed;
        ball.vy *= PHYS.maxSpeed / speed;
      }
      bumper.flash = 1;
      events.push({ type: 'bumper', bumper, x: bumper.x, y: bumper.y });
    }
  }

  for (const sling of table.slings) {
    const hit = collideCircleSegment(ball, sling.face.x1, sling.face.y1, sling.face.x2, sling.face.y2, 0.3);
    if (hit) {
      ball.vx += sling.kick.x * 300;
      ball.vy += sling.kick.y * 300;
      sling.flash = 1;
      events.push({ type: 'sling', sling, x: (sling.face.x1 + sling.face.x2) / 2, y: (sling.face.y1 + sling.face.y2) / 2 });
    }
    for (const edge of sling.edges) collideCircleSegment(ball, edge.x1, edge.y1, edge.x2, edge.y2, PHYS.wallRest);
  }

  for (const target of table.targets) {
    if (target.down) continue;
    const faceX = target.x + target.w;
    const hit = collideCircleSegment(ball, faceX, target.y, faceX, target.y + target.h, 0.4);
    if (hit && hit.impact > 160) {
      target.down = true;
      events.push({ type: 'target', target, x: faceX, y: target.y + target.h / 2 });
    }
    collideCircleSegment(ball, target.x, target.y, faceX, target.y, PHYS.wallRest);
    collideCircleSegment(ball, target.x, target.y + target.h, faceX, target.y + target.h, PHYS.wallRest);
  }

  for (const lane of table.lanes) {
    const d = Math.hypot(ball.x - lane.x, ball.y - lane.y);
    if (d < lane.r + ball.r * 0.5) {
      if (lane.armed) {
        lane.armed = false;
        if (!lane.lit) {
          lane.lit = true;
          events.push({ type: 'lane', lane, x: lane.x, y: lane.y });
        }
      }
    } else if (d > lane.r + ball.r + 10) {
      lane.armed = true;
    }
  }

  const orbit = table.orbit;
  const od = Math.hypot(ball.x - orbit.x, ball.y - orbit.y);
  if (od < orbit.r + ball.r * 0.5) {
    if (orbit.armed && ballSpeed(ball) > 380) {
      orbit.armed = false;
      events.push({ type: 'orbit', x: orbit.x, y: orbit.y });
    }
  } else if (od > orbit.r + ball.r + 10) {
    orbit.armed = true;
  }

  const spinner = table.spinner;
  if (spinner.cooldown <= 0 && ball.y > spinner.y - 4 && ball.y < spinner.y + spinner.len + 4) {
    if (spinner.prevX !== null && Math.sign(ball.x - spinner.x) !== Math.sign(spinner.prevX - spinner.x) && ballSpeed(ball) > 200) {
      spinner.spin += 9;
      spinner.cooldown = 0.15;
      events.push({ type: 'spinner', x: spinner.x, y: spinner.y + spinner.len / 2 });
    }
  }
  spinner.prevX = ball.x;

  for (const ramp of table.ramps) {
    const d = Math.hypot(ball.x - ramp.entrance.x, ball.y - ramp.entrance.y);
    if (d < ramp.entrance.r + ball.r) {
      const startTangent = { x: 2 * (ramp.p1.x - ramp.p0.x), y: 2 * (ramp.p1.y - ramp.p0.y) };
      const tl = Math.hypot(startTangent.x, startTangent.y) || 1;
      const along = (ball.vx * startTangent.x + ball.vy * startTangent.y) / tl;
      const speed = ballSpeed(ball);
      if (speed > GAME.rampMinSpeed && along > 0) {
        ball.riding = { ramp, t: 0, speed };
        events.push({ type: 'ramp-enter', ramp, x: ramp.entrance.x, y: ramp.entrance.y });
      }
    }
  }
}

/** Decay flashes and spin; called once per rendered frame. */
export function updateTable(table, dt) {
  for (const b of table.bumpers) b.flash = Math.max(0, b.flash - dt * 3);
  for (const s of table.slings) s.flash = Math.max(0, s.flash - dt * 3);
  const spinner = table.spinner;
  spinner.angle += spinner.spin * dt;
  spinner.spin *= Math.max(0, 1 - 2 * dt);
  spinner.cooldown = Math.max(0, spinner.cooldown - dt);
}
