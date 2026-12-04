import { describe, expect, it } from "vitest";
import { ARRIVAL, COLUMN_RING, DOOR_W, H, PLAYER_RADIUS, PODIUM, R, STAIR_FOOT, doorAngle } from "./plan";
import { GALLERY, STAIRS_ANGLE, angleGap } from "./gallery-plan";
import { BANNER, columnSpots, rotundaDecor } from "./decor-plan";

const ROOMS = 5;
const decor = rotundaDecor(ROOMS);
const circles = decor.flatMap((piece) => piece.colliders);
const columns = columnSpots(ROOMS);

/** Shortest distance from a point to a segment. */
function toSegment(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

describe("the bigger rotunda", () => {
  it("is about 30 m across and keeps its height", () => {
    expect(R).toBeGreaterThanOrEqual(14.5);
    expect(H).toBe(11);
  });

  it("moves the columns and the balcony out with the wall", () => {
    expect(COLUMN_RING).toBeGreaterThan(R - 3.5);
    expect(COLUMN_RING + 0.46).toBeLessThan(GALLERY.inner); // in front of the balcony
    expect(R - GALLERY.inner).toBeGreaterThanOrEqual(1.8); // the stairs stay at least as wide as before
    for (const c of columns) expect(Math.hypot(c.x, c.z)).toBeCloseTo(COLUMN_RING, 6);
  });

  it("brings the visitor in between two columns, facing the podium's stairs", () => {
    expect(ARRIVAL).toEqual({ x: 0, z: COLUMN_RING, yaw: 0 });
    const nearest = Math.min(...columns.map((c) => Math.hypot(c.x - ARRIVAL.x, c.z - ARRIVAL.z)));
    expect(nearest).toBeGreaterThan(0.62 + PLAYER_RADIUS);
  });
});

describe("the rotunda's decor", () => {
  it("has benches, planters, lamps and a banner for every room", () => {
    const kinds = new Set(decor.map((piece) => piece.kind));
    expect([...kinds].sort()).toEqual(["bench", "lamp", "planter"]);
    expect(decor.filter((p) => p.kind === "lamp")).toHaveLength(ROOMS * 2);
    expect(BANNER.bottom).toBeGreaterThan(GALLERY.floor + GALLERY.doorH + 1.4); // above the balcony doors' signs
    expect(BANNER.top).toBeLessThan(H);
  });

  it("gives every piece a collider, inside the wall and away from the podium and the columns", () => {
    for (const piece of decor) {
      expect(piece.colliders.length).toBeGreaterThan(0);
      for (const c of piece.colliders) {
        const distance = Math.hypot(c.x, c.z);
        expect(distance + c.r).toBeLessThan(R - 0.2);
        expect(distance - c.r).toBeGreaterThan(PODIUM.radius + 1.5);
        for (const column of columns) expect(Math.hypot(c.x - column.x, c.z - column.z)).toBeGreaterThan(c.r + 0.62 + PLAYER_RADIUS * 2);
      }
    }
  });

  it("leaves a clear way from the podium to every room's door", () => {
    for (let i = 0; i < ROOMS; i += 1) {
      const angle = doorAngle(i, ROOMS);
      const from = { x: Math.cos(angle) * (PODIUM.radius + 0.5), z: Math.sin(angle) * (PODIUM.radius + 0.5) };
      const to = { x: Math.cos(angle) * R, z: Math.sin(angle) * R };
      for (const c of circles) expect(toSegment(c, from, to)).toBeGreaterThan(c.r + DOOR_W / 2);
    }
  });

  it("leaves a clear way from the arrival to the podium's stairs", () => {
    for (const c of circles) expect(toSegment(c, ARRIVAL, { x: 0, z: STAIR_FOOT })).toBeGreaterThan(c.r + PODIUM.stairHalf);
  });

  it("keeps the balcony's stairs free", () => {
    for (const c of circles) {
      const distance = Math.hypot(c.x, c.z);
      if (distance + c.r < GALLERY.inner - PLAYER_RADIUS * 2) continue;
      const margin = Math.asin(Math.min(1, (c.r + PLAYER_RADIUS * 2) / distance));
      expect(Math.abs(angleGap(Math.atan2(c.z, c.x), STAIRS_ANGLE))).toBeGreaterThan(GALLERY.span + margin);
    }
  });

  it("leaves room to walk between two pieces", () => {
    for (const a of decor) {
      for (const b of decor) {
        if (a === b) continue;
        for (const ca of a.colliders) for (const cb of b.colliders) expect(Math.hypot(ca.x - cb.x, ca.z - cb.z)).toBeGreaterThan(ca.r + cb.r + PLAYER_RADIUS * 2);
      }
    }
  });
});
