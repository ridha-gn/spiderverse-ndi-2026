// The ball's physics, shared by « Le Mur de l'Oubli » and the hidden « Casse-site » mode.
// Plain functions on plain numbers: no drawing, no DOM, so the tests can check every bounce.
// Units are whatever the caller uses (game units for the wall, screen pixels for the page mode).

export type Rect = { x: number; y: number; w: number; h: number };
export type Ball = { x: number; y: number; vx: number; vy: number; r: number };
/** Something the ball can break: a rectangle, and whether it is still standing. */
export type Target = Rect & { alive: boolean };

/** How far from vertical the ball leaves the paddle at its very edge. */
export const MAX_BOUNCE = (60 * Math.PI) / 180;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const speedOf = (ball: Ball) => Math.hypot(ball.vx, ball.vy);

/** Where a ball touches a rectangle: the direction to push it out (unit vector) and by how much, or null. */
export function contact(ball: Ball, rect: Rect): { nx: number; ny: number; depth: number } | null {
  const cx = clamp(ball.x, rect.x, rect.x + rect.w);
  const cy = clamp(ball.y, rect.y, rect.y + rect.h);
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 > ball.r * ball.r) return null;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    return { nx: dx / d, ny: dy / d, depth: ball.r - d };
  }
  // The centre went inside: leave by the nearest side.
  const sides = [
    { nx: -1, ny: 0, depth: ball.x - rect.x + ball.r },
    { nx: 1, ny: 0, depth: rect.x + rect.w - ball.x + ball.r },
    { nx: 0, ny: -1, depth: ball.y - rect.y + ball.r },
    { nx: 0, ny: 1, depth: rect.y + rect.h - ball.y + ball.r },
  ];
  return sides.reduce((best, side) => (side.depth < best.depth ? side : best));
}

/** Bounces the ball off a surface (mirror along the push direction) and moves it out. */
export function reflect(ball: Ball, hit: { nx: number; ny: number; depth: number }): void {
  const dot = ball.vx * hit.nx + ball.vy * hit.ny;
  if (dot < 0) {
    ball.vx -= 2 * dot * hit.nx;
    ball.vy -= 2 * dot * hit.ny;
  }
  ball.x += hit.nx * hit.depth;
  ball.y += hit.ny * hit.depth;
}

/**
 * Off the paddle, the angle depends on where the ball lands, as in every brick-breaker: the centre
 * sends it straight up, the edges send it off to the side. This is how the player aims.
 */
export function paddleBounce(ball: Ball, paddle: Rect): void {
  const offset = clamp((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -1, 1);
  const angle = offset * MAX_BOUNCE;
  const speed = speedOf(ball);
  ball.vx = speed * Math.sin(angle);
  ball.vy = -speed * Math.cos(angle);
  ball.y = paddle.y - ball.r;
}

/** Never let the ball fly almost flat: it would bounce between the side walls for ever. */
export function keepSteep(ball: Ball): void {
  const speed = speedOf(ball);
  const min = speed * 0.25;
  if (Math.abs(ball.vy) >= min) return;
  const vy = (ball.vy < 0 ? -1 : 1) * min;
  const vx = Math.sign(ball.vx || 1) * Math.sqrt(Math.max(speed * speed - vy * vy, 0));
  ball.vx = vx;
  ball.vy = vy;
}

export type World = {
  /** The playing field, from (0, top) to (w, h). Below h, the ball is lost. */
  w: number;
  h: number;
  top: number;
  paddle: Rect;
  targets: readonly Target[];
};

export type Moved = { lost: boolean; paddle: boolean; wall: boolean; hits: number[] };

/**
 * Moves one ball for dt seconds, in small steps so that a fast ball never passes through a brick.
 * Calls onHit(index) for each target touched; the caller decides whether it breaks (alive = false).
 */
export function advance(ball: Ball, dt: number, world: World, onHit: (index: number) => void): Moved {
  const moved: Moved = { lost: false, paddle: false, wall: false, hits: [] };
  const steps = Math.max(1, Math.ceil((speedOf(ball) * dt) / (ball.r * 0.5)));
  const h = dt / steps;
  for (let s = 0; s < steps; s += 1) {
    ball.x += ball.vx * h;
    ball.y += ball.vy * h;

    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
      moved.wall = true;
    } else if (ball.x + ball.r > world.w) {
      ball.x = world.w - ball.r;
      ball.vx = -Math.abs(ball.vx);
      moved.wall = true;
    }
    if (ball.y - ball.r < world.top) {
      ball.y = world.top + ball.r;
      ball.vy = Math.abs(ball.vy);
      moved.wall = true;
    }

    if (ball.vy > 0 && contact(ball, world.paddle)) {
      paddleBounce(ball, world.paddle);
      moved.paddle = true;
      continue;
    }

    // One target per small step: enough, since a step is shorter than half the ball.
    for (let i = 0; i < world.targets.length; i += 1) {
      const target = world.targets[i];
      if (!target.alive) continue;
      const hit = contact(ball, target);
      if (!hit) continue;
      reflect(ball, hit);
      keepSteep(ball);
      moved.hits.push(i);
      onHit(i);
      break;
    }

    if (ball.y - ball.r > world.h) {
      moved.lost = true;
      break;
    }
  }
  return moved;
}

/** True when two rectangles overlap (a falling bonus and the paddle). */
export const touches = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
