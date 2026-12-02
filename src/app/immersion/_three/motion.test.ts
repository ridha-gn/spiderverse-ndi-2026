import { describe, expect, it } from "vitest";
import { SLIDE, SPRINT, WALK, newSlide, startSlide, stepSlide } from "./motion";

/** Runs a free slide to its end; returns how long it lasted and how far it went. */
function run(slide: ReturnType<typeof newSlide>, progress = 1) {
  const dt = 1 / 60;
  let seconds = 0;
  let metres = 0;
  let outcome = "sliding";
  const speeds: number[] = [];
  while (outcome === "sliding" && seconds < 5) {
    metres += slide.speed * dt * progress;
    outcome = stepSlide(slide, dt, progress);
    speeds.push(slide.speed);
    seconds += dt;
  }
  return { seconds, metres, outcome, speeds };
}

describe("slide (only when running, and never for long)", () => {
  it("does not start from a walk or from standing still", () => {
    const slide = newSlide();
    expect(startSlide(slide, 0, 0)).toBe(false);
    expect(startSlide(slide, 0, -WALK)).toBe(false);
    expect(slide.on).toBe(false);
  });

  it("starts from a run, with a push that stays under the top speed", () => {
    const slide = newSlide();
    expect(startSlide(slide, 0, -SPRINT)).toBe(true);
    expect(slide.speed).toBeGreaterThan(SPRINT);
    expect(slide.speed).toBeLessThanOrEqual(SLIDE.top);
    expect([slide.x, slide.z]).toEqual([0, -1]);
  });

  it("follows the direction of the run: sideways and backwards too", () => {
    const sideways = newSlide();
    startSlide(sideways, SPRINT, 0);
    expect([sideways.x, sideways.z]).toEqual([1, 0]);
    const diagonal = newSlide();
    startSlide(diagonal, -4, 4);
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(1, 6);
    expect(diagonal.x).toBeLessThan(0);
    expect(diagonal.z).toBeGreaterThan(0);
  });

  it("loses speed all the way and ends by itself after a few metres", () => {
    const slide = newSlide();
    startSlide(slide, 0, -SPRINT);
    const { seconds, metres, outcome, speeds } = run(slide);
    expect(outcome).toBe("ended");
    expect(seconds).toBeLessThanOrEqual(SLIDE.maxSeconds + 0.02);
    expect(seconds).toBeGreaterThan(0.4);
    expect(metres).toBeGreaterThan(2);
    expect(metres).toBeLessThan(6);
    for (let i = 1; i < speeds.length; i += 1) expect(speeds[i]).toBeLessThan(speeds[i - 1]);
    expect(slide.on).toBe(false);
  });

  it("stops at once against a wall or a display case", () => {
    const slide = newSlide();
    startSlide(slide, 0, -SPRINT);
    const { seconds, outcome } = run(slide, 0);
    expect(outcome).toBe("blocked");
    expect(seconds).toBeLessThan(0.15);
  });

  it("cannot be chained without a pause", () => {
    const slide = newSlide();
    startSlide(slide, 0, -SPRINT);
    run(slide);
    expect(startSlide(slide, 0, -SPRINT)).toBe(false);
    for (let i = 0; i < 60; i += 1) stepSlide(slide, 1 / 60, 1);
    expect(startSlide(slide, 0, -SPRINT)).toBe(true);
  });
});
