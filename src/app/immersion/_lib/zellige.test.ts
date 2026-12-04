import { describe, expect, it } from "vitest";
import { ZELLIGE, starPoints } from "./zellige";

describe("the zellige star", () => {
  it("has eight points, sixteen corners alternating far and near", () => {
    const points = starPoints(0, 0, 10, 6);
    expect(points).toHaveLength(16);
    points.forEach(([x, y], i) => expect(Math.hypot(x, y)).toBeCloseTo(i % 2 === 0 ? 10 : 6, 6));
  });

  it("points straight up first, and is symmetric", () => {
    const [[x, y]] = starPoints(5, 5, 10, 6);
    expect(x).toBeCloseTo(5, 6);
    expect(y).toBeCloseTo(-5, 6);
    const points = starPoints(0, 0, 10, 6);
    for (let i = 0; i < 8; i += 1) {
      expect(points[i][0]).toBeCloseTo(-points[(16 - i) % 16][0], 6);
      expect(points[i][1]).toBeCloseTo(points[(16 - i) % 16][1], 6);
    }
  });

  it("uses Sidi Bou Said blue, white and copper", () => {
    expect(ZELLIGE).toEqual({ blue: "#1d4ed8", white: "#f8fafc", copper: "#b87333" });
  });
});
