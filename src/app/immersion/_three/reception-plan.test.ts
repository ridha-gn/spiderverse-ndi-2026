import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER_RADIUS } from "./plan";
import {
  DIALOGUE,
  RECEPTION,
  RECEPTION_COLLIDERS,
  TIMELINE,
  TIMELINE_TODAY_T,
  TOTEM,
  dialogueField,
  dialogueSlots,
  timelineNodes,
  timelinePoint,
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

describe("the hall's timeline and badge totem", () => {
  const nodes = timelineNodes();

  it("marks every five years from 2006 to 2046, the yellow point on 2046 at the arc's right end", () => {
    expect(nodes.map((n) => n.year)).toEqual([2006, 2011, 2016, 2021, 2026, 2031, 2036, 2041, 2046]);
    const today = nodes.filter((n) => n.today);
    expect(today.map((n) => n.year)).toEqual([2046]);
    expect(today[0]).toBe(nodes[nodes.length - 1]);
    expect(TIMELINE_TODAY_T).toBe(1);
    // 2026 is an ordinary point now, and no point comes after the yellow one: the whole arc is teal.
    expect(nodes.find((n) => n.year === 2026)!.today).toBe(false);
    for (const n of nodes) expect(n.imagined).toBe(false);
    // Read from left to right by a visitor facing the wall (towards +x): the earliest year on their left (-z).
    expect(nodes[0].z).toBeLessThan(nodes[nodes.length - 1].z);
  });

  it("keeps the yellow point's bigger sign on the wall, inside the arc's end", () => {
    const end = nodes[nodes.length - 1];
    const labelZ = end.z - TIMELINE.inset; // the year is written towards the inside of the arc
    expect(labelZ + TIMELINE.label * 1.3).toBeLessThan(3.4 - 0.25);
  });

  it("fits on the wall behind the receptionist: between the pilasters, above the counter, under the beams", () => {
    for (let t = 0; t <= 1; t += 0.01) {
      const p = timelinePoint(t);
      expect(Math.abs(p.z) + TIMELINE.label).toBeLessThan(3.4 - 0.25);
      expect(p.y).toBeGreaterThan(RECEPTION.desk.height + 0.6);
      expect(p.y + 0.1).toBeLessThan(RECEPTION.height - 0.3);
    }
  });

  it("stands the totem on the counter, its window turned towards the visitor", () => {
    const { x, z } = RECEPTION.scanner;
    expect(x - TOTEM.depth / 2).toBeGreaterThan(RECEPTION.desk.x0);
    expect(x + TOTEM.depth / 2).toBeLessThan(RECEPTION.desk.x1);
    expect(z - TOTEM.width / 2).toBeGreaterThan(RECEPTION.desk.z0);
    expect(z + TOTEM.width / 2).toBeLessThan(RECEPTION.desk.z1);
    expect(TOTEM.window.y + TOTEM.window.h / 2).toBeLessThan(TOTEM.height);
    expect(TOTEM.window.tilt).toBeGreaterThan(0);
  });
});


describe("the check-in choices, drawn between the visitor and the desk", () => {
  it("float in the visitor's line of sight, one under the other, without overlapping", () => {
    expect(DIALOGUE.spacing).toBeGreaterThanOrEqual(DIALOGUE.height + 0.02);
    for (const count of [1, 2, 3]) {
      const slots = dialogueSlots(count);
      expect(slots).toHaveLength(count);
      for (const slot of slots) {
        expect(slot.x).toBeGreaterThan(1.95);
        expect(slot.x).toBeLessThan(2.6);
        expect(Math.abs(slot.z)).toBeLessThanOrEqual(0.9);
        expect(slot.y).toBeGreaterThanOrEqual(1.2);
        expect(slot.y).toBeLessThanOrEqual(1.9);
      }
      for (let i = 1; i < count; i += 1) expect(slots[i].y).toBeLessThan(slots[i - 1].y);
    }
  });

  it("leaves room for the field above the choices, under 2.1 m", () => {
    const top = dialogueSlots(1)[0];
    const fieldBottom = dialogueField().y - DIALOGUE.field.height / 2;
    expect(fieldBottom).toBeGreaterThan(top.y + DIALOGUE.height / 2);
    expect(fieldBottom + DIALOGUE.field.height).toBeLessThan(2.1);
  });
});
