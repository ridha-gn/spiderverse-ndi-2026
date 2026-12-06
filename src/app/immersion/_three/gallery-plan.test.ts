import { describe, expect, it } from "vitest";
import {
  GALLERY,
  GALLERY_ROOMS,
  PARAPET_EDGE,
  RISE,
  STAIRS_PARAPET_EDGE,
  STAIRS_ANGLE,
  angleGap,
  balconySpawn,
  parapetConstrain,
  rotundaCeiling,
  roomSize,
  rotundaGround,
  stairStep,
  upstairs,
  hallwayClamp,
  hallwayEnd,
} from "./gallery-plan";
import { HEAD, STEP_UP } from "./motion";
import { ARRIVAL, COLUMN_RING, DOOR_H, DOOR_W, H, PLAYER_RADIUS, R, doorAngle } from "./plan";

const at = (angle: number, radius: number) => ({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius });
const ROOM_DOORS = Array.from({ length: 5 }, (_, i) => doorAngle(i, 5));
/** Halfway across the balcony, and halfway across its stairs (narrower: they keep clear of the columns). */
const MID = (GALLERY.inner + R) / 2;
const STAIRS_MID = (GALLERY.stairsInner + R) / 2;

/** Walks in small steps along a path, the feet following the floor, and returns every height on the way. */
function walk(path: { x: number; z: number }[], feet = 0): number[] {
  const heights = [feet];
  for (let i = 1; i < path.length; i += 1) {
    const ground = rotundaGround(path[i].x, path[i].z, feet);
    expect(Math.abs(ground - feet)).toBeLessThanOrEqual(STEP_UP + 1e-9);
    feet = ground;
    heights.push(feet);
  }
  return heights;
}

const line = (from: { x: number; z: number }, to: { x: number; z: number }, n = 200) =>
  Array.from({ length: n + 1 }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / n, z: from.z + ((to.z - from.z) * i) / n }));
const arc = (from: number, to: number, radius: number, n = 400) => Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n, radius));

describe("La Galerie haute", () => {
  it("is reached by the stairs, step by step, from the floor up to the balcony, on both sides", () => {
    for (const side of [-1, 1]) {
      const path = [
        ...line(ARRIVAL, at(STAIRS_ANGLE, STAIRS_MID), 60),
        ...arc(STAIRS_ANGLE, STAIRS_ANGLE + side * (GALLERY.span + 0.15), STAIRS_MID),
      ];
      const heights = walk(path);
      expect(heights[0]).toBe(0);
      expect(heights.at(-1)).toBe(GALLERY.floor);
      // And back down again.
      expect(walk([...path].reverse(), GALLERY.floor).at(-1)).toBe(0);
    }
  });

  it("goes all the way round on the balcony, from one flight to the other", () => {
    const heights = walk(arc(STAIRS_ANGLE - GALLERY.span - 0.1, STAIRS_ANGLE - Math.PI * 2 + GALLERY.span + 0.1, MID, 900), GALLERY.floor);
    expect(heights.every((h) => h === GALLERY.floor)).toBe(true);
  });

  it("lets visitors walk under the balcony to every room's door, standing up", () => {
    for (const angle of ROOM_DOORS) {
      const heights = walk(line(at(angle, 7), at(angle, R - 0.6)));
      expect(heights.at(-1)).toBe(0);
      const { x, z } = at(angle, MID);
      expect(rotundaCeiling(x, z, 0) - HEAD).toBeGreaterThan(1.5);
    }
  });

  it("keeps the visitor on the balcony: the parapet holds, from the second step up", () => {
    const p = at(-1, MID);
    p.x *= 0.7;
    p.z *= 0.7;
    parapetConstrain(p, GALLERY.floor);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(PARAPET_EDGE);
    expect(rotundaGround(p.x, p.z, GALLERY.floor)).toBe(GALLERY.floor);
    // Halfway up the stairs too.
    const onStairs = at(STAIRS_ANGLE + GALLERY.span / 2, GALLERY.stairsInner + 0.1);
    parapetConstrain(onStairs, 2);
    expect(Math.hypot(onStairs.x, onStairs.z)).toBeCloseTo(STAIRS_PARAPET_EDGE);
    // The bottom step stays open, so it can be stepped onto from the floor; the podium is not concerned.
    const foot = at(STAIRS_ANGLE, GALLERY.stairsInner + 0.1);
    parapetConstrain(foot, RISE);
    expect(Math.hypot(foot.x, foot.z)).toBeCloseTo(GALLERY.stairsInner + 0.1);
    const podium = { x: 0, z: 2 };
    parapetConstrain(podium, 1.32);
    expect(podium).toEqual({ x: 0, z: 2 });
  });

  it("treats a rise taller than a step as a wall: the stairs cannot be climbed from the side", () => {
    const side = at(STAIRS_ANGLE + GALLERY.span / 2, GALLERY.stairsInner + 0.3);
    expect(rotundaGround(side.x, side.z, 0) - 0).toBeGreaterThan(STEP_UP);
    expect(stairStep(ARRIVAL.x, ARRIVAL.z)).toBe(0);
  });

  it("keeps its stairs clear of the doorways of the rooms below", () => {
    const clearance = Math.asin((DOOR_W / 2 + 0.3) / GALLERY.stairsInner);
    for (const angle of ROOM_DOORS) expect(Math.abs(angleGap(angle, STAIRS_ANGLE))).toBeGreaterThan(GALLERY.span + clearance);
  });

  it("puts the games' doors on the balcony, away from the stairs and from each other", () => {
    for (const room of GALLERY_ROOMS) {
      expect(Math.abs(angleGap(room.angle, STAIRS_ANGLE))).toBeGreaterThan(GALLERY.span + 0.3);
      for (const other of GALLERY_ROOMS) if (other !== room) expect(Math.abs(angleGap(room.angle, other.angle))).toBeGreaterThan(0.5);
      expect(room.href.startsWith("/")).toBe(true);
    }
    expect(GALLERY_ROOMS.map((r) => r.href).sort()).toEqual(["/mur", "/salles/cyber-escape", "/table"]);
  });

  it("fits between the rooms' doors and the dome", () => {
    expect(GALLERY.floor - GALLERY.slab).toBeGreaterThan(DOOR_H + 0.32); // above the brass frames
    expect(GALLERY.floor + GALLERY.doorH + 1.5).toBeLessThan(H); // the doors and their signs, under the cornice
    expect(COLUMN_RING + 0.46).toBeLessThan(GALLERY.stairsInner); // the columns stand in front of the stairs
    expect(RISE).toBeLessThanOrEqual(STEP_UP);
  });

  it("is 3.2 m deep, and its columns rise through its edge as if they held it up", () => {
    expect(R - GALLERY.inner).toBeCloseTo(3.2);
    expect(GALLERY.inner).toBeLessThan(COLUMN_RING);
    expect(GALLERY.inner).toBeGreaterThan(COLUMN_RING - 0.62);
    // The stairs keep their width: they stay clear of the columns and of the visitor's arrival.
    expect(R - GALLERY.stairsInner).toBeCloseTo(2.2);
    expect(stairStep(ARRIVAL.x, ARRIVAL.z)).toBe(0);
    expect(rotundaCeiling(ARRIVAL.x, ARRIVAL.z, 0)).toBe(Infinity);
    // Under its new edge, the floor is still walked on standing up.
    const under = at(-1, GALLERY.inner + 0.2);
    expect(rotundaCeiling(under.x, under.z, 0)).toBe(GALLERY.floor - GALLERY.slab);
    expect(rotundaGround(under.x, under.z, 0)).toBe(0);
  });

  it("leads to each game through a real hallway: 3.4 m wide, 7 m long, the room at its far end", () => {
    expect(GALLERY.hallW).toBeCloseTo(3.4);
    expect(GALLERY.hall).toBeCloseTo(7);
    for (const room of GALLERY_ROOMS) {
      const dx = Math.cos(room.angle);
      const dz = Math.sin(room.angle);
      const point = (forward: number, lateral: number) => ({ x: dx * forward - dz * lateral, z: dz * forward + dx * lateral });
      // In the doorway, as wide as the door; in the hallway, as wide as the hallway.
      const doorway = point(R + 0.1, 0.9);
      expect(hallwayClamp(doorway)).toBe(true);
      expect(Math.abs(-doorway.x * dz + doorway.z * dx)).toBeLessThanOrEqual(GALLERY.doorW / 2);
      const hall = point(R + 3, 1.2);
      expect(hallwayClamp(hall)).toBe(true);
      expect(-hall.x * dz + hall.z * dx).toBeCloseTo(1.2);
      const tooWide = point(R + 3, 1.8);
      hallwayClamp(tooWide);
      expect(-tooWide.x * dz + tooWide.z * dx).toBeLessThanOrEqual(GALLERY.hallW / 2 - PLAYER_RADIUS + 1e-9);
      // The room is entered at the far end only, not as soon as the door is crossed.
      expect(hallwayEnd(point(R + 1, 0))).toBeNull();
      expect(hallwayEnd(point(R + GALLERY.hall - 1, 0))).toBe(room);
      // Beside the doorways, the balcony's wall holds.
      expect(hallwayClamp(point(R - 1, 2.5))).toBe(false);
    }
  });

  it("brings visitors back from a game onto the balcony, facing the rotunda", () => {
    for (const room of GALLERY_ROOMS) {
      const spot = balconySpawn(room);
      const distance = Math.hypot(spot.x, spot.z);
      expect(distance).toBeGreaterThanOrEqual(PARAPET_EDGE);
      expect(distance).toBeLessThanOrEqual(R - PLAYER_RADIUS - 0.05);
      expect(upstairs(spot.y)).toBe(true);
      expect(rotundaGround(spot.x, spot.z, spot.y)).toBe(GALLERY.floor);
      // Facing the centre: the view direction (-sin yaw, -cos yaw) points away from where they stand, towards (0, 0).
      expect(-Math.sin(spot.yaw) * spot.x - Math.cos(spot.yaw) * spot.z).toBeLessThan(0);
    }
  });

  it("the security room is 20 by 14, the casino 20 by 24, and the brick room keeps its size", () => {
    expect(roomSize("galerie-archives")).toEqual({ w: 20, d: 14 });
    expect(roomSize("galerie-table")).toEqual({ w: 20, d: 24 });
    for (const room of GALLERY_ROOMS.filter((r) => r.slug === "galerie-mur")) expect(roomSize(room.slug)).toEqual({ w: 16, d: 20 });
  });
});
