import { describe, expect, it } from "vitest";
import { EQUIPMENT_IDS } from "@/app/cyber-escape/_lib/game";
import { DECOR_IDS } from "@/app/cyber-escape/_lib/decor";
import { SOC, SOC_BOUNDS, SOC_COLLIDERS, SOC_SPAWN, socSpots } from "./soc-layout";

const inside = (x: number, z: number, b: { x0: number; x1: number; z0: number; z1: number }) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

describe("the security room's plan", () => {
  it("is 20 m wide and 14 m deep, entered from z = 0", () => {
    expect([SOC.w, SOC.d]).toEqual([20, 14]);
    expect(SOC_BOUNDS).toEqual({ x0: -10, x1: 10, z0: -14, z1: 0 });
  });

  it("every equipment and decoration can be used", () => {
    const museum = socSpots(true).map((s) => s.lock).sort();
    expect(museum).toEqual([...EQUIPMENT_IDS, ...DECOR_IDS.map((id) => `decor-${id}`)].sort());
    expect(socSpots(false).map((s) => s.lock)).not.toContain("decor-balcony");
    expect(socSpots(false).map((s) => s.lock)).not.toContain("decor-snacks");
    expect(new Set(museum).size).toBe(museum.length);
  });

  it("puts every object inside the room", () => {
    for (const spot of socSpots(true)) {
      expect(inside(spot.centre[0], spot.centre[2], SOC_BOUNDS), spot.lock).toBe(true);
      expect(spot.centre[1], spot.lock).toBeGreaterThan(0);
      expect(spot.centre[1], spot.lock).toBeLessThan(SOC.h);
    }
  });

  it("the spawn is inside the room and in no collider", () => {
    expect(inside(SOC_SPAWN.x, SOC_SPAWN.z, SOC_BOUNDS)).toBe(true);
    for (const box of SOC_COLLIDERS) expect(inside(SOC_SPAWN.x, SOC_SPAWN.z, box)).toBe(false);
  });

  it("colliders stay inside the walls", () => {
    for (const box of SOC_COLLIDERS) {
      expect(box.x0).toBeGreaterThanOrEqual(SOC_BOUNDS.x0);
      expect(box.x1).toBeLessThanOrEqual(SOC_BOUNDS.x1);
      expect(box.z0).toBeGreaterThanOrEqual(SOC_BOUNDS.z0);
      expect(box.z1).toBeLessThanOrEqual(SOC_BOUNDS.z1);
      expect(box.x0).toBeLessThan(box.x1);
      expect(box.z0).toBeLessThan(box.z1);
    }
  });

  it("leaves the doorway free", () => {
    for (const box of SOC_COLLIDERS) expect(inside(0, -0.5, box)).toBe(false);
  });

  it("puts the snacks beside the coffee machine, on the same counter, without overlapping its aim", () => {
    const spots = socSpots(true);
    const coffee = spots.find((s) => s.lock === "decor-coffee")!;
    const snacks = spots.find((s) => s.lock === "decor-snacks")!;
    const counter = SOC_COLLIDERS.find((b) => inside(9.45, -2, b))!;
    expect(inside(snacks.centre[0], snacks.centre[2], counter)).toBe(true);
    const gap = Math.abs(snacks.centre[2] - coffee.centre[2]);
    expect(gap).toBeGreaterThanOrEqual((snacks.size[2] + coffee.size[2]) / 2);
    expect(Math.abs(snacks.centre[2] - coffee.centre[2])).toBeLessThan(1.6);
  });
});
