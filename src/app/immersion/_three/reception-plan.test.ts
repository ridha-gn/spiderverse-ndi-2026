import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER_RADIUS } from "./plan";
import {
  RECEPTION,
  RECEPTION_COLLIDERS,
  RECEPTION_SPAWN,
  atReceptionDoors,
  hostGreets,
  nearReceptionDoors,
  receptionCeiling,
  receptionConstrain,
  receptionExit,
} from "./reception-plan";
import { collide } from "./world";

const halfW = RECEPTION.width / 2;
const halfD = RECEPTION.depth / 2;

/** One step of the engine: the furniture, the walls, the furniture again. */
function settle(x: number, z: number, doorsOpen: boolean) {
  const p = new THREE.Vector3(x, 1.65, z);
  collide(p, RECEPTION_COLLIDERS);
  receptionConstrain(p, doorsOpen);
  collide(p, RECEPTION_COLLIDERS);
  return p;
}

/** Walks in a straight line, a few centimetres at a time, and says where the visitor ends up. */
function walk(from: { x: number; z: number }, to: { x: number; z: number }, doorsOpen: boolean) {
  let p = new THREE.Vector3(from.x, 1.65, from.z);
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.05);
  for (let i = 0; i < steps; i += 1) {
    const dx = to.x - p.x;
    const dz = to.z - p.z;
    const left = Math.hypot(dx, dz);
    if (left < 0.05) break;
    p = settle(p.x + (dx / left) * 0.05, p.z + (dz / left) * 0.05, doorsOpen);
  }
  return p;
}

describe("the reception hall", () => {
  it("lets the visitor arrive on free floor, facing the doors of the rotunda", () => {
    const p = settle(RECEPTION_SPAWN.x, RECEPTION_SPAWN.z, false);
    expect([p.x, p.z]).toEqual([RECEPTION_SPAWN.x, RECEPTION_SPAWN.z]);
    expect(RECEPTION_SPAWN.yaw).toBe(0); // yaw 0 looks towards −z, where the doors are
    expect(RECEPTION_SPAWN.z).toBeGreaterThan(0);
  });

  it("keeps the visitor inside the walls, whichever way they walk", () => {
    for (const [x, z] of [[-40, 0], [40, 0], [0, 40], [-40, 40], [40, 40], [-40, -40], [40, -40], [5, -40], [-5, -40], [-40, 6], [40, 6]]) {
      const p = walk(RECEPTION_SPAWN, { x, z }, true);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(halfW - PLAYER_RADIUS + 1e-9);
      expect(p.z).toBeLessThanOrEqual(halfD - PLAYER_RADIUS + 1e-9);
      expect(p.z).toBeGreaterThanOrEqual(-halfD + PLAYER_RADIUS - 1e-9);
    }
  });

  it("has a clear way from the street doors to the rotunda's, and to the desk", () => {
    const doors = walk(RECEPTION_SPAWN, { x: 0, z: -halfD - 1 }, true);
    expect(receptionExit(doors.x, doors.z)).toBe(true);
    const desk = walk(RECEPTION_SPAWN, RECEPTION.guest, false);
    expect(desk.x).toBeCloseTo(RECEPTION.guest.x, 1);
    expect(desk.z).toBeCloseTo(RECEPTION.guest.z, 1);
  });

  it("stops the visitor at the doors while they are closed", () => {
    const p = walk(RECEPTION_SPAWN, { x: 0, z: -halfD - 1 }, false);
    expect(p.z).toBeCloseTo(-halfD + PLAYER_RADIUS, 5);
    expect(receptionExit(p.x, p.z)).toBe(false);
  });

  it("only lets the visitor out through the doorway, not through the wall beside it", () => {
    const p = walk({ x: 4, z: -6.5 }, { x: 4, z: -halfD - 1 }, true);
    expect(p.z).toBeGreaterThanOrEqual(-halfD + PLAYER_RADIUS - 1e-9);
    // In the passage, the visitor stays between its two walls.
    const inside = settle(1.15, -halfD - 1, true);
    expect(inside.z).toBeCloseTo(-halfD - 1, 5);
    expect(Math.abs(inside.x)).toBeLessThanOrEqual(RECEPTION.door.width / 2 - PLAYER_RADIUS + 1e-9);
  });

  it("keeps the visitor on their side of the desk", () => {
    // Straight at the receptionist, then round each end of the counter: the desk always stops them.
    for (const start of [RECEPTION.guest, { x: 5, z: 5 }, { x: 5, z: -5 }]) {
      const p = walk(start, RECEPTION.host, true);
      const behind = p.x > RECEPTION.desk.x1 && p.z > RECEPTION.desk.z0 && p.z < RECEPTION.desk.z1;
      expect(behind, `from ${start.x}, ${start.z}`).toBe(false);
    }
  });

  it("puts the badge reader on the counter, within reach of the visitor", () => {
    const { scanner, desk, guest } = RECEPTION;
    expect(scanner.x).toBeGreaterThan(desk.x0);
    expect(scanner.x).toBeLessThan(desk.x1);
    expect(scanner.z).toBeGreaterThan(desk.z0);
    expect(scanner.z).toBeLessThan(desk.z1);
    expect(Math.hypot(scanner.x - guest.x, scanner.z - guest.z)).toBeLessThan(1.6);
  });

  it("stands the receptionist behind the counter, who greets a visitor walking in", () => {
    const { host, desk, guest } = RECEPTION;
    // Behind the counter, between its two returns, with room for the arms: not in the furniture.
    expect(host.x).toBeGreaterThan(desk.x1 + 0.4);
    expect(host.x).toBeLessThan(halfW - 0.4);
    expect(host.z).toBeGreaterThan(desk.z0 + desk.wing);
    expect(host.z).toBeLessThan(desk.z1 - desk.wing);
    // Not at the street doors, but well before the visitor reaches the desk or the far doors.
    expect(hostGreets(RECEPTION_SPAWN.x, RECEPTION_SPAWN.z)).toBe(false);
    expect(hostGreets(guest.x, guest.z)).toBe(true);
    expect(hostGreets(0, 0)).toBe(true);
  });

  it("knows when a visitor stands against the doors, to say why they are still shut", () => {
    expect(atReceptionDoors(RECEPTION_SPAWN.x, RECEPTION_SPAWN.z)).toBe(false);
    expect(atReceptionDoors(RECEPTION.guest.x, RECEPTION.guest.z)).toBe(false);
    // Stopped by the closed doors, the visitor is right there.
    const stopped = walk(RECEPTION_SPAWN, { x: 0, z: -halfD - 1 }, false);
    expect(atReceptionDoors(stopped.x, stopped.z)).toBe(true);
    // Against the wall beside them, they are not.
    expect(atReceptionDoors(5, -halfD + 0.5)).toBe(false);
  });

  it("opens its doors for a visitor who comes close, and has a lower ceiling under them", () => {
    expect(nearReceptionDoors(RECEPTION_SPAWN.x, RECEPTION_SPAWN.z)).toBe(false);
    expect(nearReceptionDoors(0, -halfD + 2)).toBe(true);
    expect(receptionCeiling(0)).toBe(RECEPTION.height);
    expect(receptionCeiling(-halfD - 1)).toBe(RECEPTION.door.height);
  });
});
