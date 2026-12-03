import { describe, expect, it } from "vitest";
import { advance, contact, keepSteep, paddleBounce, speedOf, type Ball, type Target } from "./physics";

const ball = (over: Partial<Ball> = {}): Ball => ({ x: 100, y: 100, vx: 0, vy: 0, r: 8, ...over });
const paddle = { x: 0, y: 1000, w: 10, h: 10 };
const open = { w: 400, h: 400, top: 0, paddle, targets: [] as Target[] };

describe("ball physics", () => {
  it("finds where a ball touches a rectangle, and nothing when it does not", () => {
    expect(contact(ball({ x: 50, y: 50 }), { x: 100, y: 100, w: 20, h: 20 })).toBeNull();
    const hit = contact(ball({ x: 110, y: 95 }), { x: 100, y: 100, w: 20, h: 20 });
    expect(hit).toEqual({ nx: 0, ny: -1, depth: 3 });
  });

  it("bounces off the side walls and the ceiling, keeping its speed", () => {
    const b = ball({ x: 10, y: 10, vx: -200, vy: -200 });
    const moved = advance(b, 0.1, open, () => {});
    expect(moved.wall).toBe(true);
    expect(b.vx).toBeGreaterThan(0);
    expect(b.vy).toBeGreaterThan(0);
    expect(speedOf(b)).toBeCloseTo(Math.hypot(200, 200));
  });

  it("is lost below the field", () => {
    const b = ball({ x: 200, y: 390, vy: 300 });
    expect(advance(b, 0.2, open, () => {}).lost).toBe(true);
  });

  it("leaves the paddle straight up from its centre and sideways from its edges", () => {
    const pad = { x: 100, y: 300, w: 100, h: 10 };
    const centre = ball({ x: 150, y: 295, vy: 300 });
    paddleBounce(centre, pad);
    expect(centre.vx).toBeCloseTo(0);
    expect(centre.vy).toBeCloseTo(-300);
    const edge = ball({ x: 200, y: 295, vy: 300 });
    paddleBounce(edge, pad);
    expect(edge.vx).toBeGreaterThan(250);
    expect(edge.vy).toBeLessThan(0);
    expect(speedOf(edge)).toBeCloseTo(300);
  });

  it("never passes through a brick, even very fast", () => {
    const brick: Target = { x: 0, y: 100, w: 400, h: 10, alive: true };
    const b = ball({ x: 200, y: 300, vy: -5000 });
    const hits: number[] = [];
    advance(b, 0.1, { ...open, targets: [brick] }, (i) => hits.push(i));
    expect(hits).toEqual([0]);
    expect(b.vy).toBeGreaterThan(0);
    expect(b.y).toBeGreaterThan(110);
  });

  it("ignores a brick already broken", () => {
    const brick: Target = { x: 0, y: 100, w: 400, h: 10, alive: false };
    const b = ball({ x: 200, y: 130, vy: -400 });
    const hits: number[] = [];
    advance(b, 0.1, { ...open, targets: [brick] }, (i) => hits.push(i));
    expect(hits).toEqual([]);
  });

  it("does not let the ball fly almost flat", () => {
    const b = ball({ vx: 300, vy: 1 });
    keepSteep(b);
    expect(Math.abs(b.vy)).toBeGreaterThanOrEqual(speedOf(b) * 0.25 - 1e-9);
    expect(speedOf(b)).toBeCloseTo(Math.hypot(300, 1));
  });
});
