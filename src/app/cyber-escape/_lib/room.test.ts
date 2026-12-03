import { describe, expect, it } from "vitest";
import { FRESH, LOCK_IDS, withSolved } from "./mission";
import { ROOM_OBJECTS, ROOM_SIZE, doorOpen, objectState, oblivion } from "./room";

const solvedUpTo = (n: number) => LOCK_IDS.slice(0, n).reduce((p, id) => withSolved(p, id), FRESH);

describe("the security room", () => {
  it("has one object per lock, in the order of the locks", () => {
    expect(ROOM_OBJECTS.map((o) => o.lock)).toEqual([...LOCK_IDS]);
  });

  it("keeps every object inside the picture, large enough to tap on a phone and apart from the others", () => {
    // At 360 px the picture is about 328 px wide (0.41 px per unit): 64 units ≈ 26 px, above the 24 px of WCAG 2.5.8.
    for (const { spot, lock } of ROOM_OBJECTS) {
      expect(spot.x, lock).toBeGreaterThanOrEqual(0);
      expect(spot.y, lock).toBeGreaterThanOrEqual(0);
      expect(spot.x + spot.w, lock).toBeLessThanOrEqual(ROOM_SIZE.w);
      expect(spot.y + spot.h, lock).toBeLessThanOrEqual(ROOM_SIZE.h);
      expect(Math.min(spot.w, spot.h), lock).toBeGreaterThanOrEqual(64);
    }
    for (const a of ROOM_OBJECTS)
      for (const b of ROOM_OBJECTS) {
        if (a === b) continue;
        const apart =
          a.spot.x + a.spot.w <= b.spot.x || b.spot.x + b.spot.w <= a.spot.x || a.spot.y + a.spot.h <= b.spot.y || b.spot.y + b.spot.h <= a.spot.y;
        expect(apart, `${a.lock} / ${b.lock}`).toBe(true);
      }
  });

  it("lights the next object, keeps the later ones shut and marks the opened ones", () => {
    const progress = solvedUpTo(2);
    expect(LOCK_IDS.map((id) => objectState(progress, id))).toEqual(["open", "open", "next", "shut", "shut", "shut"]);
  });

  it("lowers the Oblivion meter with every lock and opens the door at the end", () => {
    expect([0, 1, 3, 6].map((n) => oblivion(solvedUpTo(n)))).toEqual([100, 83, 50, 0]);
    expect(doorOpen(solvedUpTo(5))).toBe(false);
    expect(doorOpen(solvedUpTo(6))).toBe(true);
  });
});
