import { describe, expect, it } from "vitest";
import { advance, type Ball } from "../../../(app)/mur/_lib/physics";
import { BALL_R, FIELD, PADDLE_Y } from "../../../(app)/mur/_lib/wall";
import { EXHIBITS, openRooms } from "@/content/museum";
import { afterHit, claimAt, duoLayout, duoTargets, mightReach, predict, shouldDeclareLost } from "./duo-balls";
import { DUO, duoWall, mergeBalls, type Trajectory } from "./duo-rules";

const ROOMS = openRooms().map((r) => r.slug);
const SPECS = EXHIBITS.filter((e) => ROOMS.includes(e.room)).map(({ id, room, kind, year }) => ({ id, room, kind, year }));
const WALL = duoWall(SPECS, ROOMS, false);
const LAYOUT = duoLayout(WALL);
const full = new Map(WALL.bricks.map((b) => [b.id, b.max]));
const traj = (over: Partial<Trajectory> = {}): Trajectory => ({ ball: "L0-0", seq: 0, by: 0, t: 0, x: 400, y: 520, vx: 150, vy: -400, contact: 0, ...over });
const paddle = (x: number, w = 120) => ({ x: x - w / 2, y: PADDLE_Y, w, h: 14 });

describe("the duo wall's layout", () => {
  it("puts every room's cases on the field, one column per room", () => {
    expect(LAYOUT.size).toBe(WALL.bricks.length);
    const columns = new Set(WALL.bricks.map((b) => b.room));
    expect(columns.size).toBe(ROOMS.length);
    for (const r of LAYOUT.values()) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(FIELD.w);
    }
  });
});

describe("predict", () => {
  it("predict matches solo physics", () => {
    const targets = duoTargets(WALL, LAYOUT, full);
    const p = predict(traj(), 2000, targets);
    // The same flight with the solo function, frame by frame.
    const ball: Ball = { x: 400, y: 520, vx: 150, vy: -400, r: BALL_R };
    const world = { w: FIELD.w, h: FIELD.h, top: 0, paddle: { x: 0, y: 1e9, w: 0, h: 0 }, targets: duoTargets(WALL, LAYOUT, full) };
    // Without a paddle the ball may fall out: both stop there.
    for (let i = 0; i < 480; i += 1) if (advance(ball, 1 / 240, world, () => {}).lost) break;
    expect(p.ball.x).toBeCloseTo(ball.x, 0);
    expect(p.ball.y).toBeCloseTo(ball.y, 0);
    expect(p.hits.length).toBeGreaterThan(0);
  });
  it("is the same on two PCs that start from the same trajectory", () => {
    const targets = duoTargets(WALL, LAYOUT, full);
    expect(predict(traj(), 1500, targets).ball).toEqual(predict(traj(), 1500, targets).ball);
  });
  it("finds where the ball reaches the paddle line", () => {
    const p = predict(traj({ y: 300, vx: 0, vy: 400 }), 2000, []);
    expect(p.crossing?.y).toBeCloseTo(PADDLE_Y - BALL_R, 5);
    expect(p.crossing?.t).toBeCloseTo(((PADDLE_Y - BALL_R - 300) / 400) * 1000, -1);
    expect(p.ball.y).toBeGreaterThan(FIELD.h);
  });
  it("stops at the line for the owner's own view", () => {
    const p = predict(traj({ y: 300, vx: 0, vy: 400 }), 5000, [], true);
    expect(p.ball.y).toBeLessThanOrEqual(PADDLE_Y);
  });
});

describe("claims", () => {
  const down = { t: 900, x: 300, y: PADDLE_Y - BALL_R, vx: 80, vy: 400 };
  it("my paddle under the ball claims it", () => {
    const c = claimAt(down, paddle(320), 1, traj({ seq: 4 }));
    expect(c).toMatchObject({ seq: 5, by: 1, t: 900, contact: 900 });
    expect(c?.vy).toBeLessThan(0);
  });
  it("misses when the paddle is elsewhere", () => {
    expect(claimAt(down, paddle(600), 1, traj())).toBeNull();
  });
  it("simultaneous claims resolve to the lower seat on both sides", () => {
    const a = claimAt(down, paddle(300), 0, traj({ seq: 2 }))!;
    const b = claimAt(down, paddle(310), 1, traj({ seq: 2 }))!;
    expect(mergeBalls([a], [b]).get("L0-0")?.by).toBe(0);
    expect(mergeBalls([b], [a]).get("L0-0")?.by).toBe(0);
  });
  it("a brick hit seen by the owner starts a new trajectory", () => {
    expect(afterHit(traj({ seq: 3, contact: 50 }), { t: 700, x: 1, y: 2, vx: 3, vy: 4 }, 0)).toEqual({
      ball: "L0-0",
      seq: 4,
      by: 0,
      t: 700,
      x: 1,
      y: 2,
      vx: 3,
      vy: 4,
      contact: 50,
    });
  });
});

describe("holding a ball for the partner", () => {
  it("hold while partner might reach, fall when out of reach", () => {
    const seen = { seat: 1, x: 300, w: 120, at: 1000 };
    expect(mightReach(seen, 340, 1000)).toBe(true);
    expect(mightReach(seen, 700, 1000)).toBe(false);
    // Time lets the paddle drift, but never more than one and a half widths.
    expect(mightReach(seen, 520, 1100)).toBe(true);
    expect(mightReach(seen, 700, 60_000)).toBe(false);
  });
  it("lost waits for a partner post newer than the crossing, capped at 1200 ms", () => {
    expect(shouldDeclareLost(5000, 4990, 5300)).toBe(false);
    expect(shouldDeclareLost(5000, 5010, 5300)).toBe(true);
    expect(shouldDeclareLost(5000, 4990, 5000 + DUO.holdMax)).toBe(true);
  });
});
