import { describe, expect, it } from "vitest";
import { STEP_UP } from "./motion";
import { PASSAGE, PASSAGE_DEPTH, STAIRS_FOOT, inPassage, keepInPassage, passageCeiling, passageGloom, passageGround } from "./passage";
import { PLAYER_RADIUS, ROOM_D, ROOM_W } from "./plan";

/** The nearest place the room itself allows (its four walls, without the entrance). */
const inRoom = (x: number, z: number) => ({
  x: Math.min(ROOM_W / 2 - PLAYER_RADIUS, Math.max(-ROOM_W / 2 + PLAYER_RADIUS, x)),
  z: Math.min(-PLAYER_RADIUS - 0.2, Math.max(-ROOM_D + PLAYER_RADIUS, z)),
});
/** Tries to stand at a point, as the room does: the passage first, the room otherwise. */
function stand(x: number, z: number, panelOpen: boolean, doorOpen: boolean) {
  const p = { x, z };
  const room = inRoom(x, z);
  const kept = keepInPassage(p, room, panelOpen, doorOpen);
  return kept ? { ...p, passage: true } : { ...room, passage: false };
}

const middle = (PASSAGE.gap.z0 + PASSAGE.gap.z1) / 2;
const axis = (PASSAGE.well.x0 + PASSAGE.well.x1) / 2;

describe("the hidden way down: the floor", () => {
  it("is the room's own floor everywhere in the room, even beside the opening", () => {
    expect(passageGround(0, -10)).toBe(0);
    expect(passageGround(-6.6, middle)).toBe(0);
    expect(passageGround(-6.6, -10)).toBe(0);
  });

  it("is level on the landing, then goes down one step at a time to the corridor", () => {
    expect(passageGround(axis, middle)).toBe(0);
    let last = 0;
    for (let z = PASSAGE.gap.z1 + 0.01; z < STAIRS_FOOT + 1; z += 0.05) {
      const ground = passageGround(axis, z);
      expect(last - ground).toBeGreaterThanOrEqual(0);
      expect(last - ground).toBeLessThanOrEqual(STEP_UP); // never a drop the visitor would fall from
      last = ground;
    }
    expect(last).toBeCloseTo(-PASSAGE_DEPTH, 5);
    expect(passageGround(axis, PASSAGE.door.z)).toBeCloseTo(-3.24, 5);
  });

  it("has a ceiling the visitor can stand under at every point", () => {
    expect(passageCeiling(0, -10)).toBeNull();
    expect(passageCeiling(-6.9, middle)).toBe(PASSAGE.gap.h);
    for (let z = PASSAGE.gap.z0; z < PASSAGE.door.z; z += 0.25) {
      expect((passageCeiling(axis, z) ?? 0) - passageGround(axis, z)).toBeCloseTo(PASSAGE.height, 5);
    }
  });

  it("gets darker on the way down", () => {
    expect(passageGloom(0, -10)).toBe(0);
    expect(passageGloom(axis, middle)).toBeCloseTo(0.35, 5);
    expect(passageGloom(axis, PASSAGE.door.z - 1)).toBeCloseTo(1, 5);
  });
});

describe("the hidden way down: where the visitor may stand", () => {
  it("is a wall while the panel is shut", () => {
    const pushed = stand(-6.9, middle, false, false);
    expect(pushed.passage).toBe(false);
    expect(pushed.x).toBeCloseTo(-ROOM_W / 2 + PLAYER_RADIUS, 5);
    expect(inPassage(pushed.x)).toBe(false);
  });

  it("lets the visitor through once the panel is open, but only at the opening", () => {
    const through = stand(-6.9, middle, true, false);
    expect(through.passage).toBe(true);
    expect(through.x).toBeCloseTo(-6.9, 5);
    expect(inPassage(through.x)).toBe(true);
    expect(stand(-6.9, -10, true, false).passage).toBe(false);
    expect(stand(-6.9, PASSAGE.gap.z1 + 0.5, true, false).passage).toBe(false);
  });

  it("does not change anything for a visitor who stays in the room", () => {
    for (const [x, z] of [[0, -3], [-6.5, middle], [6, -22], [-3, -19.9]] as const) {
      const p = stand(x, z, true, true);
      expect(p.passage).toBe(false);
      expect([p.x, p.z]).toEqual([x, z]);
    }
  });

  it("keeps the visitor between the walls of the stairs", () => {
    const left = stand(PASSAGE.well.x0 - 0.3, -16, true, false);
    const right = stand(PASSAGE.well.x1 + 0.1, -16, true, false);
    expect(left.passage && right.passage).toBe(true);
    expect(left.x).toBeCloseTo(PASSAGE.well.x0 + PLAYER_RADIUS, 5);
    expect(right.x).toBeCloseTo(PASSAGE.well.x1 - PLAYER_RADIUS, 5);
  });

  it("stops in front of the door while it is locked, and goes through once it is open", () => {
    const locked = stand(axis, PASSAGE.door.z + 0.5, true, false);
    expect(locked.z).toBeLessThan(PASSAGE.door.z - PASSAGE.door.frame / 2 - PLAYER_RADIUS + 0.001);
    const open = stand(axis, PASSAGE.door.z + 0.5, true, true);
    expect(open.z).toBeCloseTo(PASSAGE.door.z + 0.5, 5);
    // Not through the door's frame: one step forward from against it goes nowhere.
    const front = PASSAGE.door.z - PASSAGE.door.frame / 2 - PLAYER_RADIUS;
    const beside = stand(PASSAGE.well.x1 - PLAYER_RADIUS, front + 0.09, true, true);
    expect(beside.z).toBeCloseTo(front, 5);
    // And no further than the threshold allows.
    expect(stand(axis, PASSAGE.door.z + PASSAGE.beyond + 0.09, true, true).z).toBeCloseTo(PASSAGE.door.z + PASSAGE.beyond, 5);
  });
});
