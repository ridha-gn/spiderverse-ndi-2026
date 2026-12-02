import { describe, expect, it } from "vitest";
import { ARCHIVE, ARCHIVE_SPAWN, archiveConstrain, archiveExit, archiveGround } from "./archive-plan";
import { STEP_UP } from "./motion";
import { PLAYER_RADIUS } from "./plan";

describe("the archives' chamber", () => {
  it("has a platform the visitor can climb one step at a time", () => {
    let last = 0;
    for (let r = ARCHIVE.radius; r >= 0; r -= 0.05) {
      const ground = archiveGround(r, 0);
      expect(ground - last).toBeGreaterThanOrEqual(0);
      expect(ground - last).toBeLessThanOrEqual(STEP_UP);
      last = ground;
    }
    expect(last).toBe(ARCHIVE.steps[ARCHIVE.steps.length - 1].h);
    // The same from every side: the platform is round.
    expect(archiveGround(0, -2)).toBe(archiveGround(2, 0));
    expect(archiveGround(1.4, 1.4)).toBe(archiveGround(2, 0));
  });

  it("keeps the visitor inside the round wall", () => {
    const p = { x: 30, z: 40 };
    archiveConstrain(p);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(ARCHIVE.radius - PLAYER_RADIUS, 5);
    expect(p.x / p.z).toBeCloseTo(0.75, 5); // pushed straight back towards the centre
    const inside = { x: 2, z: -3 };
    archiveConstrain(inside);
    expect(inside).toEqual({ x: 2, z: -3 });
  });

  it("lets the visitor out by the doorway only, and not on arrival", () => {
    const reach = ARCHIVE.radius - PLAYER_RADIUS;
    expect(archiveExit(0, reach)).toBe(true);
    expect(archiveExit(0, -reach)).toBe(false);
    expect(archiveExit(reach, 0)).toBe(false);
    expect(archiveExit(2, reach - 0.3)).toBe(false);
    expect(archiveExit(ARCHIVE_SPAWN.x, ARCHIVE_SPAWN.z)).toBe(false);
  });

  it("puts the core above the heads, in the middle", () => {
    const top = ARCHIVE.steps[ARCHIVE.steps.length - 1];
    expect(ARCHIVE.core).toBeGreaterThan(top.h + 1.9);
    expect(ARCHIVE.pedestal).toBeLessThan(top.r - 2 * PLAYER_RADIUS);
  });
});
