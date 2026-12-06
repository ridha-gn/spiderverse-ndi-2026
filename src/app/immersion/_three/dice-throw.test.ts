import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FACE_NORMALS, THROW_SECONDS, planThrow, poseAt, restingQuaternion, type DieFace } from "./dice-throw";

const tray = { x0: -0.4, x1: 0.4, z0: -0.25, z1: 0.25, floor: 0 };
const SIZE = 0.09;
const HALF = SIZE / 2;
const newPose = () => ({ position: new THREE.Vector3(), quaternion: new THREE.Quaternion() });
const upOf = (face: DieFace, q: THREE.Quaternion) => new THREE.Vector3(...FACE_NORMALS[face]).applyQuaternion(q).y;

describe("a throw planned to end on the server's faces", () => {
  it("rests each face up, whatever the turn about the vertical", () => {
    for (const face of [1, 2, 3, 4, 5, 6] as const)
      for (const yaw of [0, 1, 2.5]) expect(upOf(face, restingQuaternion(face, yaw))).toBeCloseTo(1, 6);
  });

  it("gives opposite faces that add to 7", () => {
    for (const face of [1, 2, 3] as const) {
      const a = FACE_NORMALS[face];
      const b = FACE_NORMALS[(7 - face) as DieFace];
      expect(a.map((v, i) => v + b[i])).toEqual([0, 0, 0]);
    }
  });

  it("ends exactly on the faces asked, apart, inside the tray, never through its floor", () => {
    for (const seed of [1, 2, 3, 99]) {
      const plan = planThrow([4, 3], tray, SIZE, seed);
      const pose = newPose();
      for (let t = 0; t <= THROW_SECONDS; t += 1 / 60) {
        for (const die of plan) {
          poseAt(die, t, pose);
          expect(pose.position.y).toBeGreaterThanOrEqual(tray.floor + HALF - 1e-6);
          expect(pose.position.x).toBeGreaterThanOrEqual(tray.x0 + HALF - 1e-6);
          expect(pose.position.x).toBeLessThanOrEqual(tray.x1 - HALF + 1e-6);
          expect(pose.position.z).toBeGreaterThanOrEqual(tray.z0 + HALF - 1e-6);
          expect(pose.position.z).toBeLessThanOrEqual(tray.z1 - HALF + 1e-6);
        }
      }
      const ends = plan.map((die) => {
        poseAt(die, THROW_SECONDS, pose);
        return { p: pose.position.clone(), q: pose.quaternion.clone() };
      });
      expect(ends[0].p.distanceTo(ends[1].p)).toBeGreaterThan(SIZE * 1.3);
      expect(upOf(4, ends[0].q)).toBeCloseTo(1, 6);
      expect(upOf(3, ends[1].q)).toBeCloseTo(1, 6);
      expect(poseAt(plan[0], THROW_SECONDS, pose)).toBe(true);
      expect(poseAt(plan[0], THROW_SECONDS / 2, pose)).toBe(false);
    }
  });

  it("ends every die in the back part of the tray, at least 1.5 sizes from the front wall's limit", () => {
    // The visitor and the camera are at +z: the front bound of a die's centre is tray.z1 - HALF.
    const front = tray.z1 - HALF;
    const pose = newPose();
    for (let seed = 1; seed <= 200; seed++) {
      for (const faces of [[4, 3], [6]] as DieFace[][]) {
        for (const die of planThrow(faces, tray, SIZE, seed)) {
          poseAt(die, THROW_SECONDS, pose);
          expect(pose.position.z).toBeLessThanOrEqual(front - 1.5 * SIZE + 1e-9);
          expect(pose.position.z).toBeGreaterThanOrEqual(tray.z0 + HALF - 1e-9);
        }
      }
    }
  });

  it("plans one die for one face", () => {
    const plan = planThrow([6], tray, SIZE, 7);
    expect(plan).toHaveLength(1);
    const pose = newPose();
    poseAt(plan[0], 5, pose);
    expect(upOf(6, pose.quaternion)).toBeCloseTo(1, 6);
  });

  it("starts above the visitor's edge, and clamps time outside the throw", () => {
    const plan = planThrow([1, 2], tray, SIZE, 4);
    const a = newPose();
    const b = newPose();
    for (const die of plan) {
      poseAt(die, 0, a);
      expect(a.position.z).toBeGreaterThan(tray.z1 - 3 * SIZE);
      expect(a.position.z).toBeLessThanOrEqual(tray.z1 - HALF + 1e-6);
      expect(a.position.y).toBeGreaterThan(tray.floor + HALF);
      poseAt(die, -3, b);
      expect(b.position.distanceTo(a.position)).toBe(0);
      poseAt(die, THROW_SECONDS, a);
      poseAt(die, THROW_SECONDS + 4, b);
      expect(b.position.distanceTo(a.position)).toBe(0);
      expect(b.quaternion.angleTo(a.quaternion)).toBeCloseTo(0, 5);
    }
  });

  it("is the same throw for the same seed", () => {
    const a = planThrow([2, 5], tray, SIZE, 5);
    const b = planThrow([2, 5], tray, SIZE, 5);
    const pa = newPose();
    const pb = newPose();
    a.forEach((die, i) => {
      poseAt(die, 0.7, pa);
      poseAt(b[i], 0.7, pb);
      expect(pa.position.distanceTo(pb.position)).toBe(0);
      expect(pa.quaternion.angleTo(pb.quaternion)).toBeCloseTo(0, 5);
    });
  });
});
