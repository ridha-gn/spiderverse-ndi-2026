import { describe, expect, it } from "vitest";
import {
  FAR_WALL_FEATURES,
  FLAGS,
  FLAG_HEIGHT,
  FLAG_LENGTH,
  FLAG_OFF_WALL,
  FLAG_WALL_Z,
  FRANCE,
  HALL,
  HEAD_ROOM,
  TUNISIA,
  flagRect,
  overlaps,
  starOutline,
} from "./flag-plan";
import { RECEPTION, RECEPTION_SPAWN } from "./reception-plan";

describe("the flags of the reception hall", () => {
  it("are the flags of Tunisia and France, side by side on the wall the visitor faces", () => {
    expect(FLAGS.map((f) => f.id).sort()).toEqual(["france", "tunisie"]);
    expect(FLAG_WALL_Z).toBe(-RECEPTION.depth / 2);
    // The visitor arrives facing −z: the far wall is in front of them.
    expect(RECEPTION_SPAWN.yaw).toBe(0);
    // Same height, mirrored across the doors.
    const [a, b] = FLAGS;
    expect(a.y).toBe(b.y);
    expect(a.x).toBeCloseTo(-b.x);
    // Seen from where the visitor arrives, both are within 20° of straight ahead: on a phone held upright too.
    for (const flag of FLAGS) {
      const angle = Math.atan2(Math.abs(flag.x), RECEPTION_SPAWN.z - FLAG_WALL_Z);
      expect(angle).toBeLessThan((20 * Math.PI) / 180);
    }
  });

  it("hang above anyone's head, inside the wall, close to it", () => {
    for (const flag of FLAGS) {
      const rect = flagRect(flag);
      expect(rect.y0).toBeGreaterThanOrEqual(HEAD_ROOM);
      expect(rect.y1).toBeLessThan(HALL.height);
      expect(rect.x0).toBeGreaterThan(-HALL.halfWidth + 0.3);
      expect(rect.x1).toBeLessThan(HALL.halfWidth - 0.3);
    }
    expect(FLAG_OFF_WALL).toBeLessThan(0.3);
  });

  it("cover neither the doorway, nor the lettering, nor the board of the rooms, nor the plate of the dates", () => {
    for (const flag of FLAGS) {
      for (const [name, feature] of Object.entries(FAR_WALL_FEATURES)) {
        expect(overlaps(flagRect(flag), feature), `${flag.id} / ${name}`).toBe(false);
      }
    }
    expect(overlaps(flagRect(FLAGS[0]), flagRect(FLAGS[1]))).toBe(false);
  });

  it("are both 2:3", () => {
    expect(FLAG_HEIGHT / FLAG_LENGTH).toBeCloseTo(2 / 3);
    expect(TUNISIA.ratio).toBeCloseTo(2 / 3);
    expect(FRANCE.ratio).toBeCloseTo(2 / 3);
  });
});

describe("the flag of Tunisia (law 99-56 of 30 June 1999)", () => {
  it("has a white disc a third of the length across, where the diagonals cross", () => {
    expect(TUNISIA.disc.d).toBeCloseTo(1 / 3);
    expect(TUNISIA.disc.u).toBeCloseTo(0.5);
    expect(TUNISIA.disc.v).toBeCloseTo(TUNISIA.ratio / 2);
  });

  it("has a crescent of 1/4 and 1/5 of the length, opening towards the fly", () => {
    expect(TUNISIA.crescentOuter.d).toBeCloseTo(1 / 4);
    expect(TUNISIA.crescentInner.d).toBeCloseTo(1 / 5);
    expect(TUNISIA.crescentOuter.u).toBeCloseTo(TUNISIA.disc.u);
    // The inner circle is centred on the star, so it reaches past the outer one on the fly side only.
    expect(TUNISIA.crescentInner.u).toBeCloseTo(TUNISIA.star.u);
    expect(TUNISIA.crescentInner.u + TUNISIA.crescentInner.d / 2).toBeGreaterThan(TUNISIA.crescentOuter.u + TUNISIA.crescentOuter.d / 2);
    expect(TUNISIA.crescentInner.u - TUNISIA.crescentInner.d / 2).toBeGreaterThan(TUNISIA.crescentOuter.u - TUNISIA.crescentOuter.d / 2);
    // The crescent stays inside the white disc.
    expect(TUNISIA.crescentOuter.d).toBeLessThan(TUNISIA.disc.d);
  });

  it("has its star 1/30 of the length towards the fly, its points on a circle of 15 % of the length", () => {
    expect(TUNISIA.star.u - TUNISIA.disc.u).toBeCloseTo(1 / 30);
    expect(TUNISIA.star.v).toBeCloseTo(TUNISIA.disc.v);
    expect(TUNISIA.star.d).toBeCloseTo(0.15);
    const corners = starOutline(TUNISIA.star.u, TUNISIA.star.v, TUNISIA.star.d / 2);
    expect(corners).toHaveLength(10);
    const points = corners.filter((_, i) => i % 2 === 0);
    for (const [u, v] of points) expect(Math.hypot(u - TUNISIA.star.u, v - TUNISIA.star.v)).toBeCloseTo(TUNISIA.star.d / 2);
    // One point lies on the horizontal axis, aimed at the hoist.
    expect(points[0][1]).toBeCloseTo(TUNISIA.star.v);
    expect(points[0][0]).toBeLessThan(TUNISIA.star.u);
    // The star stays in the white of the crescent's opening: inside the inner circle.
    for (const [u, v] of corners) {
      expect(Math.hypot(u - TUNISIA.crescentInner.u, v - TUNISIA.crescentInner.v)).toBeLessThanOrEqual(TUNISIA.crescentInner.d / 2 + 1e-9);
    }
  });
});

describe("the flag of France", () => {
  it("is blue, white, red, from the hoist", () => {
    expect(FRANCE.bands).toEqual(["#000091", "#ffffff", "#e1000f"]);
  });
});
