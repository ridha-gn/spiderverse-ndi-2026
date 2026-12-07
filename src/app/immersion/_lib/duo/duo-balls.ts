// « Le Mur à deux »: where every ball is, on every PC, from its last published trajectory. The balls fly with
// the very physics of the solo wall (mur/_lib/physics.ts). Each PC judges only its own paddle: a ball that
// reaches the paddle line is claimed by the paddle under it, and the PC of the player who last touched it
// (its owner) declares it lost if nobody claims it. No drawing and no network here.

import { advance, paddleBounce, type Ball, type Rect, type Target } from "../../../(app)/mur/_lib/physics";
import { BALL_R, FIELD, PADDLE_Y, createMur } from "../../../(app)/mur/_lib/wall";
import { DUO, type DuoWall, type Seat, type Trajectory } from "./duo-rules";

/** Seconds per step of a prediction: the same on every PC, so they bounce alike. */
const STEP = 1 / 240;
/** A prediction never runs further than this (ms): a ball always changes owner or falls well before. */
const HORIZON = 20_000;
/** How fast a partner's paddle is assumed to move at most (field units a second) when guessing its reach. */
const PARTNER_SPEED = 2000;

/** A ball's state at a moment of its path. */
export type BallAt = { t: number; x: number; y: number; vx: number; vy: number };

export type Prediction = {
  /** Where the ball is now (it may be below the field: fallen). */
  ball: Ball;
  /** The bricks it hit since its trajectory began: the target's index, and the ball just after the bounce. */
  hits: (BallAt & { index: number })[];
  /** When it reached the paddle line going down, and where (null: not yet). */
  crossing: BallAt | null;
};

/**
 * Flies a ball from its trajectory to match time `now` (ms) against the walls and `targets`. The paddle line
 * is left open: whether a paddle was there is for `claimAt` to say. Stops at the line crossing when
 * `stopAtLine` (the owner's own view), or when the ball leaves the field.
 */
export function predict(trajectory: Trajectory, now: number, targets: readonly Target[], stopAtLine = false): Prediction {
  const ball: Ball = { x: trajectory.x, y: trajectory.y, vx: trajectory.vx, vy: trajectory.vy, r: BALL_R };
  const out: Prediction = { ball, hits: [], crossing: null };
  // No paddle in this world: it sits far below the field.
  const world = { w: FIELD.w, h: FIELD.h, top: 0, paddle: { x: 0, y: 1e9, w: 0, h: 0 }, targets };
  const end = Math.min(now, trajectory.t + HORIZON);
  let t = trajectory.t;
  while (t < end) {
    const dt = Math.min(STEP, (end - t) / 1000);
    const wasAbove = ball.y + ball.r < PADDLE_Y;
    let hit = -1;
    const moved = advance(ball, dt, world, (i) => {
      if (hit < 0) hit = i;
    });
    t += dt * 1000;
    if (hit >= 0) out.hits.push({ index: hit, t, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy });
    if (!out.crossing && wasAbove && ball.vy > 0 && ball.y + ball.r >= PADDLE_Y) {
      out.crossing = { t, x: ball.x, y: PADDLE_Y - ball.r, vx: ball.vx, vy: ball.vy };
      if (stopAtLine) break;
    }
    if (moved.lost) break;
  }
  return out;
}

/** True when a paddle at `paddle` covers the ball where it reached the line. */
export function paddleCovers(paddle: Rect, x: number): boolean {
  return Math.abs(x - (paddle.x + paddle.w / 2)) <= paddle.w / 2 + BALL_R;
}

/**
 * My paddle under a ball that reached the line: it bounces off it, as on the solo wall (the angle depends on
 * where it lands), and I become its owner. Null when my paddle is not there.
 */
export function claimAt(crossing: BallAt, paddle: Rect, me: Seat, previous: Trajectory): Trajectory | null {
  if (!paddleCovers(paddle, crossing.x)) return null;
  const ball: Ball = { x: crossing.x, y: crossing.y, vx: crossing.vx, vy: crossing.vy, r: BALL_R };
  paddleBounce(ball, { ...paddle, y: PADDLE_Y });
  return { ball: previous.ball, seq: previous.seq + 1, by: me, t: crossing.t, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy, contact: crossing.t };
}

/** A brick hit seen by the ball's owner: the next trajectory starts just after the bounce. */
export function afterHit(previous: Trajectory, hit: BallAt, me: Seat): Trajectory {
  return { ball: previous.ball, seq: previous.seq + 1, by: me, t: hit.t, x: hit.x, y: hit.y, vx: hit.vx, vy: hit.vy, contact: previous.contact };
}

/** The partner's paddle as last heard: where, how wide, and at what match time they posted it. */
export type PaddleSeen = { seat: Seat; x: number; w: number; at: number };

/**
 * Could the partner's paddle be under `x` now, given where it was when they last posted? Its width, plus how far
 * it could have moved since, capped at one and a half widths.
 */
export function mightReach(partner: PaddleSeen, x: number, now: number): boolean {
  const drift = Math.min((PARTNER_SPEED * Math.max(0, now - partner.at)) / 1000, 1.5 * partner.w);
  return Math.abs(x - partner.x) <= partner.w / 2 + BALL_R + drift;
}

/**
 * The owner may call a ball lost once the partner has posted after it reached the line (they would have
 * claimed it by then), or after `DUO.holdMax` at most.
 */
export function shouldDeclareLost(crossedAt: number, partnerPostedAt: number, now: number): boolean {
  return partnerPostedAt > crossedAt || now - crossedAt >= DUO.holdMax;
}

/** The duo wall's bricks on the field: every room's column side by side, as on the /mur page. */
export function duoLayout(wall: DuoWall): Map<string, Rect> {
  const mur = createMur(wall.bricks, wall.rooms, { slow: false });
  return new Map(mur.bricks.map((b) => [b.id, { x: b.x, y: b.y, w: b.w, h: b.h }]));
}

/** The bricks a ball can hit now: alive while they have hits left (`alive` extra: fog back on the wall). */
export function duoTargets(wall: DuoWall, layout: ReadonlyMap<string, Rect>, left: ReadonlyMap<string, number>, alive?: ReadonlySet<string>): Target[] {
  return wall.bricks.map((b) => {
    const r = layout.get(b.id) ?? { x: 0, y: 0, w: 0, h: 0 };
    return { ...r, alive: (left.get(b.id) ?? 0) > 0 || (alive?.has(b.id) ?? false) };
  });
}
