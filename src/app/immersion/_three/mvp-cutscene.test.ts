import { describe, expect, it } from "vitest";
import { MVP_REDUCED_SECONDS, MVP_SECONDS, mvpFrame } from "./mvp-cutscene";

describe("the MVP cutscene's timeline", () => {
  it("lasts about 4.5 seconds, 0.6 with reduced motion", () => {
    expect(MVP_SECONDS).toBe(4.5);
    expect(MVP_REDUCED_SECONDS).toBe(0.6);
  });

  it("starts with the badge down and the card not yet gold", () => {
    expect(mvpFrame(0, false)).toEqual({ lift: 0, sweep: null, gold: 0, sparkle: 0, done: false });
  });

  it("raises the badge, then sweeps a band of light across it that leaves gold behind", () => {
    expect(mvpFrame(0.8, false).lift).toBe(1);
    expect(mvpFrame(0.9, false).sweep).toBeNull();
    const mid = mvpFrame(2, false);
    expect(mid.lift).toBe(1);
    expect(mid.sweep).toBeGreaterThan(0);
    expect(mid.sweep).toBeLessThan(1);
    expect(mid.gold).toBeCloseTo(mid.sweep ?? -1);
    expect(mid.sparkle).toBeGreaterThan(0);
    expect(mvpFrame(1.2, false).sparkle).toBe(0);
    expect(mvpFrame(3.0, false)).toMatchObject({ sweep: null, gold: 1 });
    expect(mvpFrame(3.3, false).sparkle).toBe(0);
  });

  it("lowers the badge and ends gold", () => {
    expect(mvpFrame(4.1, false).lift).toBeGreaterThan(0);
    expect(mvpFrame(4.1, false).lift).toBeLessThan(1);
    expect(mvpFrame(4.49, false).done).toBe(false);
    expect(mvpFrame(4.5, false)).toEqual({ lift: 0, sweep: null, gold: 1, sparkle: 0, done: true });
  });

  it("only fades the card to gold with reduced motion", () => {
    const half = mvpFrame(0.3, true);
    expect(half.gold).toBeCloseTo(0.5);
    expect(half).toMatchObject({ lift: 0, sweep: null, sparkle: 0, done: false });
    expect(mvpFrame(0.6, true)).toEqual({ lift: 0, sweep: null, gold: 1, sparkle: 0, done: true });
  });

  it("clamps a time past the end, or before the start", () => {
    for (const reduced of [false, true]) {
      expect(mvpFrame(60, reduced)).toEqual({ lift: 0, sweep: null, gold: 1, sparkle: 0, done: true });
      expect(mvpFrame(-1, reduced)).toEqual({ lift: 0, sweep: null, gold: 0, sparkle: 0, done: false });
    }
  });
});
