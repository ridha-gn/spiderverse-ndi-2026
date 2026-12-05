import { describe, expect, it } from "vitest";
import { CLEARANCE, clearLine, findPath, nearestStandable, pathAt, pathLength, standable } from "./guard-path";
import { COFFEE_SPOT, GUARD, MACHINE, POUR } from "./guard-plan";
import { SOC_COLLIDERS } from "./soc-layout";

const RACKS_FRONT = { x: 7.6, z: -8.25 }; // where the visitor stands to use the server rack
const FORENSICS_FRONT = { x: -7.2, z: -6 };
const DOORWAY = { x: 0, z: -1.2 };

/** Every stroke of a way is clear of furniture and walls. */
const clear = (way: { x: number; z: number }[]) => way.slice(1).every((p, i) => clearLine(way[i], p));

describe("the guard's ways around the furniture", () => {
  it("knows where he can stand: not in the furniture, not against a wall", () => {
    expect(standable({ x: 0, z: -9 })).toBe(false); // the SOC-01 desk
    expect(standable({ x: 9.5, z: -2 })).toBe(false); // the coffee counter
    expect(standable({ x: 0, z: -0.1 })).toBe(false); // the south wall
    expect(standable({ x: 0, z: -5 })).toBe(true);
    expect(standable(POUR)).toBe(true);
  });

  it("can reach his own spots: beside his chair, the coffee corner, in front of the machine", () => {
    for (const p of [GUARD.way[0], COFFEE_SPOT, POUR]) expect(standable(p)).toBe(true);
    // At the machine he stands at arm's length of it.
    expect(MACHINE.x - POUR.x).toBeLessThan(1.6);
  });

  it("goes round the SOC-01 desk instead of through it", () => {
    const way = findPath({ x: 0, z: -7.5 }, { x: 0, z: -11 });
    expect(way.length).toBeGreaterThan(2);
    expect(clear(way)).toBe(true);
    expect(way[0]).toEqual({ x: 0, z: -7.5 });
    expect(way.at(-1)).toEqual({ x: 0, z: -11 });
  });

  it("brings a cup from the machine to the visitor wherever they stand in the room", () => {
    for (const visitor of [RACKS_FRONT, FORENSICS_FRONT, DOORWAY, { x: 0, z: -11.5 }, { x: -6.5, z: -12.6 }]) {
      const way = findPath(POUR, visitor);
      expect(way.length).toBeGreaterThanOrEqual(2);
      expect(clear(way)).toBe(true);
      // A few straight strokes, not a staircase of squares.
      expect(way.length).toBeLessThan(7);
    }
  });

  it("stops at the free spot nearest to a goal inside the furniture", () => {
    const inDesk = { x: 0, z: -9 };
    const near = nearestStandable(inDesk);
    expect(standable(near)).toBe(true);
    expect(Math.hypot(near.x - inDesk.x, near.z - inDesk.z)).toBeLessThan(1.6);
    expect(findPath(POUR, inDesk).at(-1)).toEqual(near);
  });

  it("keeps his clearance from every piece of furniture along a way", () => {
    const way = findPath(COFFEE_SPOT, FORENSICS_FRONT);
    const length = pathLength(way);
    for (let s = 0; s <= length; s += 0.1) {
      const p = pathAt(way, s);
      for (const b of SOC_COLLIDERS) {
        const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1);
        const dz = Math.max(b.z0 - p.z, 0, p.z - b.z1);
        expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(CLEARANCE - 0.01);
      }
    }
  });

  it("gives the point and the direction along a way", () => {
    const way = [{ x: 0, z: 0 }, { x: 0, z: 2 }, { x: 3, z: 2 }];
    expect(pathLength(way)).toBeCloseTo(5);
    expect(pathAt(way, 1)).toMatchObject({ x: 0, z: 1, heading: 0 });
    expect(pathAt(way, 3).heading).toBeCloseTo(Math.PI / 2);
    expect(pathAt(way, 99)).toMatchObject({ x: 3, z: 2 });
    // A last step of no length keeps the direction before it.
    expect(pathAt([...way, { x: 3, z: 2 }], 99).heading).toBeCloseTo(Math.PI / 2);
  });
});
