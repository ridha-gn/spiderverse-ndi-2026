import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER_RADIUS, collide } from "./world";

const at = (x: number, z: number) => new THREE.Vector3(x, 1.65, z);

describe("collide (the visitor cannot walk through things)", () => {
  it("lets feet that are above a floor-level obstacle pass over it", () => {
    const pot = { x: 0, z: 0, r: 0.55, below: 2.8 };
    const upstairs = at(0.3, 0);
    collide(upstairs, [pot], 4);
    expect(upstairs.x).toBeCloseTo(0.3, 9);
    const downstairs = at(0.3, 0);
    collide(downstairs, [pot], 0);
    expect(downstairs.x).toBeCloseTo(0.55 + PLAYER_RADIUS, 9);
  });

  it("pushes the visitor out of a column", () => {
    const p = at(0.3, 0);
    collide(p, [{ x: 0, z: 0, r: 0.6 }]);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(0.6 + PLAYER_RADIUS, 5);
    expect(p.x).toBeGreaterThan(0); // pushed back the way they came
  });

  it("leaves the visitor alone when far from a column", () => {
    const p = at(3, 3);
    collide(p, [{ x: 0, z: 0, r: 0.6 }]);
    expect([p.x, p.z]).toEqual([3, 3]);
  });

  it("stops the visitor at the side of a display case", () => {
    const box = { x0: -0.5, x1: 0.5, z0: -0.5, z1: 0.5 };
    const p = at(0.7, 0);
    collide(p, [box]);
    expect(p.x).toBeCloseTo(0.5 + PLAYER_RADIUS, 5);
    expect(p.z).toBe(0);
  });

  it("slides around the corner of a display case", () => {
    const box = { x0: -0.5, x1: 0.5, z0: -0.5, z1: 0.5 };
    const p = at(0.7, 0.7);
    collide(p, [box]);
    expect(Math.hypot(p.x - 0.5, p.z - 0.5)).toBeCloseTo(PLAYER_RADIUS, 5);
  });

  it("ejects a visitor who ends up inside a case by the nearest side", () => {
    const box = { x0: -0.5, x1: 0.5, z0: -0.5, z1: 0.5 };
    const p = at(0.4, 0.1);
    collide(p, [box]);
    expect(p.x).toBeCloseTo(0.5 + PLAYER_RADIUS, 5);
  });

  it("never changes the eye height", () => {
    const p = at(0.1, 0.1);
    collide(p, [{ x: 0, z: 0, r: 1 }]);
    expect(p.y).toBe(1.65);
  });
});

describe("3D models", () => {
  it("has a model for every exhibit of the museum, and no model without an exhibit", async () => {
    const { MODEL_IDS } = await import("./objects");
    const { EXHIBITS } = await import("@/content/museum");
    expect([...MODEL_IDS].sort()).toEqual(EXHIBITS.map((e) => e.id).sort());
  });
});
