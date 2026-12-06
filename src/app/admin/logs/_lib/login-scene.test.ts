import { describe, expect, it } from "vitest";
import { WEB_DROPS, sceneMode, webAngle, webPoint } from "./login-scene";

describe("webAngle", () => {
  it("puts 0 h at the top and turns clockwise", () => {
    expect(webAngle(0)).toBeCloseTo(Math.PI / 2);
    expect(webAngle(6)).toBeCloseTo(0);
    expect(webAngle(12)).toBeCloseTo(-Math.PI / 2);
    expect(webAngle(18)).toBeCloseTo(-Math.PI);
  });
});

describe("webPoint", () => {
  it("places 0 h straight up and 6 h on the right", () => {
    const top = webPoint(0, 1, 1);
    expect(top.x).toBeCloseTo(0);
    expect(top.y).toBeCloseTo(1);
    expect(top.z).toBeCloseTo(0);
    const right = webPoint(6, 1, 1);
    expect(right.x).toBeCloseTo(1);
    expect(right.y).toBeCloseTo(0);
  });

  it("bellies away from the camera at the hub", () => {
    expect(webPoint(3, 0, 2).z).toBeCloseTo(-0.55);
  });
});

describe("sceneMode", () => {
  it("falls back to the flat web without WebGL", () => {
    expect(sceneMode({ webgl: false, saveData: false, reducedMotion: false })).toBe("flat");
    expect(sceneMode({ webgl: false, saveData: true, reducedMotion: true })).toBe("flat");
  });

  it("falls back to the flat web when the visitor saves data", () => {
    expect(sceneMode({ webgl: true, saveData: true, reducedMotion: false })).toBe("flat");
  });

  it("shows a still frame for reduced motion", () => {
    expect(sceneMode({ webgl: true, saveData: false, reducedMotion: true })).toBe("still");
  });

  it("animates otherwise", () => {
    expect(sceneMode({ webgl: true, saveData: false, reducedMotion: false })).toBe("live");
  });
});

describe("WEB_DROPS", () => {
  it("keeps the entry page's four drops first, then two more", () => {
    expect(WEB_DROPS).toHaveLength(6);
    expect(WEB_DROPS.slice(0, 4)).toEqual([
      { hours: 2.2, f: 0.84, size: 1, level: "error" },
      { hours: 2.0, f: 0.6, size: 0.38, level: "warning" },
      { hours: 16.4, f: 0.84, size: 0.46, level: "error" },
      { hours: 9.5, f: 0.36, size: 0.31, level: "info" },
    ]);
  });

  it("stays on the web and on the clock", () => {
    for (const d of WEB_DROPS) {
      expect(d.f).toBeGreaterThan(0);
      expect(d.f).toBeLessThan(1);
      expect(d.hours).toBeGreaterThanOrEqual(0);
      expect(d.hours).toBeLessThan(24);
    }
  });
});
