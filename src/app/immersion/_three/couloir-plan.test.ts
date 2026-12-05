import { describe, expect, it } from "vitest";
import {
  COULOIR,
  EXIT_LOCK,
  HATCH_HOLE,
  HATCH_ABOVE_TARGET,
  HATCH_BELOW_TARGET,
  KEY_TARGET,
  LANDING,
  MUR_FROM_COULOIR,
  MUR_HATCH,
  PASSAGE_NOTES,
  SOC_FROM_COULOIR,
  TO_COULOIR,
  TO_MUR,
  TOP,
  couloirCeiling,
  couloirConstrain,
  couloirExit,
  couloirGround,
  couloirMarks,
  couloirSpawn,
  newPassage,
  passageTarget,
  takeGlasses,
  takeKey,
  toggleGlasses,
  tryHatchBelow,
} from "./couloir-plan";
import { HEAD, STEP_UP } from "./motion";
import { PLAYER_RADIUS } from "./plan";
import { HALL, CONSOLE, plinthCollider, plinthSpots } from "./mur-hall-plan";
import { cabinetCollider, cabinetSpots } from "./mur-archives-plan";
import { SOC_COLLIDERS } from "./soc-layout";
import { STAND } from "./mur-3d";
import type { Target } from "./world";

const DOOR: Target = { kind: "verrou", lock: EXIT_LOCK, name: "La porte de sortie", verb: "Examiner" };
const ROOMS = Array.from({ length: 8 }, (_, i) => ({ room: `salle-${i}`, name: `Salle ${i}` }));

/** The distance from a point to a box seen from above (0 inside). */
const toBox = (p: { x: number; z: number }, b: { x0: number; x1: number; z0: number; z1: number }) =>
  Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.z0 - p.z, 0, p.z - b.z1));

describe("the dark corridor behind the exit door", () => {
  it("can be walked from the door to the landing, one step at a time", () => {
    let feet = 0;
    for (let z = -0.5; z >= COULOIR.end + PLAYER_RADIUS; z -= 0.05) {
      const ground = couloirGround(0, z);
      expect(ground - feet).toBeLessThanOrEqual(STEP_UP + 1e-9);
      expect(ground).toBeGreaterThanOrEqual(feet);
      // The head always clears the ceiling.
      expect(couloirCeiling(0, z) - ground).toBeGreaterThan(HEAD);
      feet = ground;
    }
    expect(feet).toBe(LANDING);
  });

  it("goes up ten steps of 24 cm", () => {
    expect(couloirGround(0, COULOIR.stairs.from + 0.01)).toBe(0);
    expect(couloirGround(0, COULOIR.stairs.from - 0.01)).toBeCloseTo(0.24);
    expect(couloirGround(0, COULOIR.stairs.to - 0.01)).toBe(LANDING);
    expect(LANDING).toBe(2.4);
  });

  it("puts the hatch in the landing's ceiling, within reach, and the key on the left wall halfway", () => {
    const { hatch, key } = COULOIR;
    expect(hatch.z - hatch.size / 2).toBeGreaterThan(COULOIR.end);
    expect(hatch.z + hatch.size / 2).toBeLessThan(COULOIR.stairs.to);
    // From the landing, the eyes are under a metre from the hatch.
    expect(TOP - (LANDING + HEAD)).toBeLessThan(1);
    expect(key.x).toBeLessThan(-COULOIR.w / 2 + 0.1);
    expect(key.z).toBeLessThan(-3);
    expect(key.z).toBeGreaterThan(COULOIR.stairs.from);
  });

  it("keeps the visitor between its walls, and leads back to the security room by the door", () => {
    const p = { x: 3, z: -20 };
    couloirConstrain(p);
    expect(p.x).toBeCloseTo(COULOIR.w / 2 - PLAYER_RADIUS);
    expect(p.z).toBeCloseTo(COULOIR.end + PLAYER_RADIUS);
    const wall = { x: 1, z: 1 };
    couloirConstrain(wall);
    expect(wall.z).toBeLessThan(-0.35);
    expect(couloirExit(0, -0.2)).toBe(true);
    expect(couloirExit(0, -2)).toBe(false);
  });

  it("brings the visitor in at the door, or on the landing when they come down the hatch", () => {
    expect(couloirSpawn("galerie-archives")).toEqual({ x: 0, z: -1.2, yaw: 0 });
    const above = couloirSpawn("galerie-mur");
    expect(above.y).toBe(LANDING);
    expect(couloirGround(above.x, above.z)).toBe(LANDING);
    expect(Math.abs(above.z - COULOIR.hatch.z)).toBeLessThan(1);
  });

  it("marks the way on the floor, up to the stairs", () => {
    const marks = couloirMarks();
    expect(marks.length).toBeGreaterThanOrEqual(5);
    expect(Math.min(...marks)).toBeGreaterThan(COULOIR.stairs.from);
  });
});

describe("the passage, for the visit", () => {
  it("starts with nothing, and the glasses are put on and off only once given", () => {
    const p = newPassage();
    expect(p).toEqual({ glasses: false, wearing: false, key: false, hatchOpen: false });
    expect(toggleGlasses(p)).toBe(p);
    const given = takeGlasses(p);
    expect(given.wearing).toBe(false);
    expect(toggleGlasses(given).wearing).toBe(true);
    expect(toggleGlasses(toggleGlasses(given)).wearing).toBe(false);
  });

  it("opens the hatch from below only with the key, and it stays open", () => {
    const p = newPassage();
    expect(tryHatchBelow(p).result).toBe("locked");
    const opened = tryHatchBelow(takeKey(p));
    expect(opened.result).toBe("opened");
    expect(opened.passage.hatchOpen).toBe(true);
    expect(tryHatchBelow(opened.passage).result).toBe("open");
  });

  it("keeps the exit door's report until the glasses are given, then leads into the corridor", () => {
    const p = newPassage();
    expect(passageTarget(DOOR, p, [])).toBe(DOOR);
    expect(passageTarget(DOOR, p, [EXIT_LOCK])).toBe(DOOR);
    expect(passageTarget(DOOR, takeGlasses(p), [])).toBe(DOOR);
    expect(passageTarget(DOOR, takeGlasses(p), ["web", EXIT_LOCK])).toBe(TO_COULOIR);
  });

  it("keeps the hatch locked from above until it is opened from below, then both ways lead through", () => {
    const p = newPassage();
    expect(passageTarget(HATCH_ABOVE_TARGET, p, [])).toBe(HATCH_ABOVE_TARGET);
    expect(passageTarget(HATCH_BELOW_TARGET, p, [])).toBe(HATCH_BELOW_TARGET);
    const open = { ...p, hatchOpen: true };
    expect(passageTarget(HATCH_ABOVE_TARGET, open, [])).toBe(TO_COULOIR);
    expect(passageTarget(HATCH_BELOW_TARGET, open, [])).toBe(TO_MUR);
    expect(passageTarget(KEY_TARGET, open, [])).toBe(KEY_TARGET);
  });

  it("speaks French with a non-breaking space before : ; ! ?", () => {
    for (const text of Object.values(PASSAGE_NOTES)) expect(text).not.toMatch(/ [!?:;]/);
    expect(PASSAGE_NOTES.aboveLocked).toMatch(/verrouillée/);
  });
});

describe("where the passage comes out", () => {
  it("puts the floor hatch in the far-left corner of the Mur room, clear of everything there", () => {
    const h = MUR_HATCH.size / 2;
    expect(MUR_HATCH.x - h).toBeGreaterThan(-HALL.w / 2 + 0.3);
    expect(MUR_HATCH.z - h).toBeGreaterThan(-HALL.d + 0.4);
    expect(MUR_HATCH.x).toBeLessThan(-5); // left of the screen
    const box = { x0: MUR_HATCH.x - h, x1: MUR_HATCH.x + h, z0: MUR_HATCH.z - h, z1: MUR_HATCH.z + h };
    for (const c of [...cabinetSpots(ROOMS).map(cabinetCollider), ...plinthSpots().map(plinthCollider)]) {
      expect(Math.max(c.x0 - box.x1, box.x0 - c.x1, c.z0 - box.z1, box.z0 - c.z1)).toBeGreaterThan(0.5);
    }
    // Far from the console and from where the wall is played.
    expect(Math.hypot(MUR_HATCH.x - CONSOLE.x, MUR_HATCH.z - CONSOLE.z)).toBeGreaterThan(5);
    expect(Math.hypot(MUR_HATCH.x, MUR_HATCH.z - (-HALL.d + 0.25 + STAND))).toBeGreaterThan(5);
  });

  it("brings the visitor up beside the hatch, not over it, and back in the security room before the exit door", () => {
    expect(Math.hypot(MUR_FROM_COULOIR.x - MUR_HATCH.x, MUR_FROM_COULOIR.z - MUR_HATCH.z)).toBeGreaterThan(HATCH_HOLE + PLAYER_RADIUS + 0.2);
    // The hole's circle covers the whole square opening.
    expect(HATCH_HOLE).toBeGreaterThanOrEqual(Math.SQRT1_2 * MUR_HATCH.size);
    for (const c of SOC_COLLIDERS) expect(toBox(SOC_FROM_COULOIR, c)).toBeGreaterThanOrEqual(PLAYER_RADIUS);
  });
});
