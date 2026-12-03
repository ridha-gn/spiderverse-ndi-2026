import { describe, expect, it } from "vitest";
import { WALK } from "./motion";
import { stepWalker, type Walker } from "./walker";

const BOUNDS = { x0: -10, x1: 10, z0: -14, z1: 0 };
const still = { forward: 0, strafe: 0, turn: 0, look: 0 };
const at = (x: number, z: number, yaw = 0): Walker => ({ x, z, yaw, pitch: 0 });

describe("walking in the security room", () => {
  it("walks forward at walking speed (yaw 0 looks towards -z)", () => {
    let w = at(0, -2);
    for (let i = 0; i < 60; i++) w = stepWalker(w, { ...still, forward: 1 }, 1 / 60, [], BOUNDS);
    expect(w.x).toBeCloseTo(0, 5);
    expect(w.z).toBeCloseTo(-2 - WALK, 2);
  });

  it("never leaves the room", () => {
    let w = at(0, -7, Math.PI / 4);
    for (let i = 0; i < 600; i++) w = stepWalker(w, { ...still, forward: 1, strafe: 1 }, 1 / 60, [], BOUNDS);
    expect(w.x).toBeGreaterThanOrEqual(BOUNDS.x0 + 0.3 - 1e-9);
    expect(w.x).toBeLessThanOrEqual(BOUNDS.x1 - 0.3 + 1e-9);
    expect(w.z).toBeGreaterThanOrEqual(BOUNDS.z0 + 0.3 - 1e-9);
    expect(w.z).toBeLessThanOrEqual(BOUNDS.z1 - 0.3 + 1e-9);
  });

  it("slides along a box instead of sticking", () => {
    const box = { x0: -5, x1: 5, z0: -6, z1: -4 };
    let w = at(0, -3.5, Math.PI / 4); // heading -z and -x, into the box's long face
    for (let i = 0; i < 30; i++) w = stepWalker(w, { ...still, forward: 1 }, 1 / 60, [box], BOUNDS);
    expect(w.z).toBeGreaterThanOrEqual(box.z1 + 0.3 - 1e-9);
    expect(w.x).toBeLessThan(-0.5); // kept moving sideways along the face
  });

  it("can walk away after touching a box", () => {
    const box = { x0: -2, x1: 2, z0: -6, z1: -4 };
    let w = at(0, -3.7);
    for (let i = 0; i < 30; i++) w = stepWalker(w, { ...still, forward: 1 }, 1 / 60, [box], BOUNDS);
    const touching = w.z;
    for (let i = 0; i < 30; i++) w = stepWalker(w, { ...still, forward: -1 }, 1 / 60, [box], BOUNDS);
    expect(w.z).toBeGreaterThan(touching + 1);
  });

  it("turns and keeps the head between ±0.6 rad", () => {
    let w = at(0, -2);
    w = stepWalker(w, { ...still, turn: 1, look: 5 }, 1, [], BOUNDS);
    expect(w.yaw).not.toBe(0);
    expect(w.pitch).toBeCloseTo(0.6, 5);
  });
});
