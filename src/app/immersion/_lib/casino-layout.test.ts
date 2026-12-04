import { describe, expect, it } from "vitest";
import { CASINO_SIZE, casinoLayout, type Footprint } from "./casino-layout";

const { w, d, high } = CASINO_SIZE;
const L = casinoLayout(w, d);

/** The distance between two boxes on the floor (0 when they touch or overlap). */
const gap = (a: Footprint, b: Footprint) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.z0 - b.z1, b.z0 - a.z1));
const point = (x: number, z: number): Footprint => ({ x0: x, x1: x, z0: z, z1: z });

describe("the casino's size", () => {
  it("is a hall of 20 by 24 m, 10 m high (the user's choice)", () => {
    expect([w, d, high]).toEqual([20, 24, 10]);
  });

  it("fills its long walls with a colonnade, at least four columns a side", () => {
    expect(L.columns.filter((c) => c.x < 0).length).toBeGreaterThanOrEqual(4);
    expect(L.columns.filter((c) => c.x > 0).length).toBeGreaterThanOrEqual(4);
    for (const c of L.columns) expect(Math.abs(c.x)).toBeGreaterThan(w / 2 - 0.6);
  });
});

describe("casinoLayout", () => {
  it("keeps every footprint inside the walls, and the free-standing ones 0.3 m from them", () => {
    for (const { id, box, onWall } of L.footprints) {
      expect(box.x0, id).toBeGreaterThanOrEqual(-w / 2);
      expect(box.x1, id).toBeLessThanOrEqual(w / 2);
      expect(box.z0, id).toBeGreaterThanOrEqual(-d);
      expect(box.z1, id).toBeLessThanOrEqual(0);
      if (onWall) continue;
      expect(box.x0, id).toBeGreaterThanOrEqual(-w / 2 + 0.3);
      expect(box.x1, id).toBeLessThanOrEqual(w / 2 - 0.3);
      expect(box.z0, id).toBeGreaterThanOrEqual(-d + 0.3);
    }
  });

  it("leaves at least 1.2 m of floor between any two footprints", () => {
    const all = L.footprints;
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) expect(gap(all[i].box, all[j].box), `${all[i].id} / ${all[j].id}`).toBeGreaterThanOrEqual(1.2);
    }
  });

  it("keeps a clear corridor from the entrance to the stage", () => {
    expect(L.corridor.x0).toBeLessThanOrEqual(-0.7);
    expect(L.corridor.x1).toBeGreaterThanOrEqual(0.7);
    expect(L.corridor.z1).toBeGreaterThanOrEqual(-0.3);
    expect(L.corridor.z0).toBeLessThanOrEqual(L.stage.z + L.stage.r);
    for (const { id, box } of L.footprints.filter((f) => f.id !== "stage")) expect(gap(box, L.corridor), id).toBeGreaterThan(0);
  });

  it("puts Nova's posts on free floor, inside the walls", () => {
    expect(L.posts.length).toBeGreaterThanOrEqual(5);
    for (const post of L.posts) {
      expect(Math.abs(post.x)).toBeLessThan(w / 2 - 0.5);
      expect(post.z).toBeLessThan(-0.5);
      expect(post.z).toBeGreaterThan(-d + 0.5);
      for (const { id, box } of L.footprints) expect(gap(point(post.x, post.z), box), `post ${post.x},${post.z} / ${id}`).toBeGreaterThanOrEqual(0.5);
    }
  });

  it("hangs the board and the door on a wall, clear of every footprint", () => {
    for (const thing of [L.board, L.door]) {
      expect(Math.abs(thing.x)).toBeCloseTo(w / 2 - 0.05, 5);
      const half = 0.8;
      const box: Footprint = { x0: thing.x - 0.3, x1: thing.x + 0.3, z0: thing.z - half, z1: thing.z + half };
      for (const { id, box: other } of L.footprints) expect(gap(box, other), id).toBeGreaterThanOrEqual(0.3);
    }
  });

  it("hangs the lanterns over free floor, well below the ceiling", () => {
    expect(L.lanterns.length).toBeGreaterThanOrEqual(5);
    for (const lantern of L.lanterns) {
      expect(high - lantern.y).toBeGreaterThanOrEqual(1.2);
      for (const { id, box } of L.footprints) expect(gap(point(lantern.x, lantern.z), box), id).toBeGreaterThanOrEqual(0.8);
    }
  });
});
