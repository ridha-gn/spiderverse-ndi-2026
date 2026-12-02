import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GRIP, VIEW, reach } from "./viewmodel";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const axis = v(0, 0, -1);
const origin = v(0, 0, 0);

describe("how far a phalanx is from the handle", () => {
  it("measures from the nearest point of the bone, not from its ends", () => {
    // A bone that passes 2 cm above the handle, its ends 5 cm to each side.
    expect(reach(v(-0.05, 0.02, 0), v(0.05, 0.02, 0), origin, axis)).toBeCloseTo(0.02, 6);
  });

  it("uses the nearer end when the bone points away", () => {
    expect(reach(v(0.03, 0, 0), v(0.08, 0, 0), origin, axis)).toBeCloseTo(0.03, 6);
    expect(reach(v(0.08, 0, 0), v(0.03, 0, 0), origin, axis)).toBeCloseTo(0.03, 6);
  });

  it("ignores how far along the handle the bone is", () => {
    expect(reach(v(0.02, 0, -3), v(0.02, 0.01, -3), origin, axis)).toBeCloseTo(0.02, 6);
  });

  it("copes with a bone that runs along the handle", () => {
    expect(reach(v(0.02, 0, 0), v(0.02, 0, -0.04), origin, axis)).toBeCloseTo(0.02, 6);
  });

  it("is zero for a bone that crosses the handle's axis", () => {
    expect(reach(v(-0.01, 0, -0.01), v(0.01, 0, -0.01), origin, axis)).toBeCloseTo(0, 6);
  });
});

describe("the hold", () => {
  it("leaves room for a finger between the bone and the handle at every phalanx", () => {
    for (const pad of GRIP.pad) {
      expect(pad).toBeGreaterThan(0.005);
      expect(pad).toBeLessThan(0.012);
    }
  });

  it("bends no joint further than a real finger does", () => {
    for (const most of GRIP.most) expect(most).toBeLessThanOrEqual(110);
    for (const joint of GRIP.thumb) for (const angle of joint) expect(Math.abs(angle)).toBeLessThanOrEqual(60);
  });

  it("bends the wrist less than 35 degrees", () => {
    const elbow = v(...GRIP.elbow).normalize();
    expect(THREE.MathUtils.radToDeg(elbow.angleTo(v(0, 1, 0)))).toBeLessThan(35);
  });

  it("holds the flashlight at the bottom right, in front of the eye, within arm's reach", () => {
    expect(VIEW.rest.x).toBeGreaterThan(0);
    expect(VIEW.rest.y).toBeLessThan(0);
    expect(VIEW.rest.z).toBeLessThan(-0.2);
    expect(VIEW.rest.length()).toBeLessThan(0.6);
  });

  it("clicks before the thumb's push is over", () => {
    expect(VIEW.click).toBeLessThan(VIEW.push);
  });
});
