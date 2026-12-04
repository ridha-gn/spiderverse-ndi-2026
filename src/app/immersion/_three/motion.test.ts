import { describe, expect, it } from "vitest";
import { GRAVITY, HEAD, JUMP, SLIDE, SPRINT, WALK, jump, newBody, newSlide, startSlide, stepBody, stepSlide, stopSlide } from "./motion";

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

describe("a long slide (after a snack in the security room)", () => {
  it("goes much further with a longer reach, and stays within the top speed", () => {
    const normal = newSlide();
    startSlide(normal, 0, -SPRINT);
    const long = newSlide();
    expect(startSlide(long, 0, -SPRINT, 3)).toBe(true);
    expect(long.speed).toBe(normal.speed);
    const a = run(normal);
    const b = run(long);
    expect(b.metres).toBeGreaterThan(a.metres * 2.5);
    expect(b.seconds).toBeGreaterThan(a.seconds * 2);
    expect(Math.max(...b.speeds)).toBeLessThanOrEqual(SLIDE.top);
    expect(b.outcome).toBe("ended");
  });

  it("is still stopped by a wall, and a reach of 1 is the usual slide", () => {
    const blocked = newSlide();
    startSlide(blocked, 0, -SPRINT, 3);
    expect(run(blocked, 0).outcome).toBe("blocked");
    const plain = newSlide();
    const usual = newSlide();
    startSlide(plain, 0, -SPRINT);
    startSlide(usual, 0, -SPRINT, 1);
    expect(run(usual)).toEqual(run(plain));
  });
});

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

/** Jumps from the ground and follows the feet until they are back; returns the height reached, the time and the landing. */
function leap(ground = 0, ceiling = Infinity) {
  const dt = 1 / 60;
  const body = newBody(ground);
  expect(jump(body)).toBe(true);
  let top = ground;
  let seconds = 0;
  let impact = 0;
  while (!body.grounded && seconds < 3) {
    impact = stepBody(body, ground, dt, ceiling);
    top = Math.max(top, body.y);
    seconds += dt;
  }
  return { body, top, seconds, impact };
}

describe("the jump", () => {
  it("lifts the feet about half a metre and brings them back in under half a second", () => {
    const { body, top, seconds, impact } = leap();
    expect(top).toBeGreaterThan(0.45);
    expect(top).toBeLessThan(0.65);
    expect(top).toBeCloseTo(JUMP.speed ** 2 / (2 * GRAVITY), 1);
    expect(seconds).toBeGreaterThan(0.4);
    expect(seconds).toBeLessThan(0.55);
    expect(body.y).toBe(0);
    expect(body.grounded).toBe(true);
    expect(impact).toBeGreaterThan(4);
    expect(impact).toBeLessThan(5.2);
  });

  it("only starts from the ground: no second jump in the air", () => {
    const body = newBody();
    expect(jump(body)).toBe(true);
    stepBody(body, 0, 1 / 60);
    const rising = body.vy;
    expect(jump(body)).toBe(false);
    expect(body.vy).toBe(rising);
    for (let i = 0; i < 10; i += 1) {
      stepBody(body, 0, 1 / 60);
      expect(jump(body)).toBe(false);
    }
  });

  it("is possible again as soon as the feet are back on the ground", () => {
    const { body } = leap();
    expect(jump(body)).toBe(true);
  });

  it("lands on the floor it started from, wherever that floor is", () => {
    const { body, top } = leap(1.32);
    expect(body.y).toBe(1.32);
    expect(top - 1.32).toBeGreaterThan(0.45);
  });

  it("never goes through a ceiling", () => {
    const ceiling = HEAD + 0.2; // 20 cm of air above the head
    const { body, top, seconds } = leap(0, ceiling);
    expect(top + HEAD).toBeLessThanOrEqual(ceiling + 1e-9);
    expect(top).toBeGreaterThan(0.15);
    expect(seconds).toBeLessThan(0.45); // a shorter jump than under the open dome
    expect(body.grounded).toBe(true);
  });

  it("is not stopped by the ceilings of the museum", () => {
    expect(leap(0, 3.4).top).toBeGreaterThan(0.45); // a doorway
    expect(leap(1.32, 7.5).top - 1.32).toBeGreaterThan(0.45); // on the podium
  });

  it("does not reach the top of the balustrade or of the podium", () => {
    expect(leap().top).toBeLessThan(0.98);
  });

  it("gives the same height whatever the frame rate", () => {
    for (const fps of [30, 60, 144]) {
      const body = newBody();
      jump(body);
      let top = 0;
      while (!body.grounded) {
        stepBody(body, 0, 1 / fps);
        top = Math.max(top, body.y);
      }
      expect(top).toBeGreaterThan(0.45);
      expect(top).toBeLessThan(0.65);
    }
  });

  it("ends a slide, with the usual pause before the next one", () => {
    const slide = newSlide();
    startSlide(slide, 0, -SPRINT);
    stopSlide(slide);
    expect(slide.on).toBe(false);
    expect(startSlide(slide, 0, -SPRINT)).toBe(false);
    for (let i = 0; i < 60; i += 1) stepSlide(slide, 1 / 60, 1);
    expect(startSlide(slide, 0, -SPRINT)).toBe(true);
  });
});
