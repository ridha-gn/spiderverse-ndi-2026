import { describe, expect, it } from "vitest";
import { FIELD } from "../../(app)/mur/_lib/wall";
import { SCREEN, STAND, fieldFov, toFieldX, toWallX, toWallY } from "./mur-3d";
import { HALL } from "./mur-hall-plan";

/** The Mur hall in the « Galerie haute » (mur-hall-plan.ts): 16 m wide, 9 m high, the player 7.7 m from the screen. */
const ROOM_W = HALL.w;
const ROOM_HIGH = HALL.high;

/** Does a point (metres on the wall) fall inside the view, the eye level with the screen's centre? */
function seen(x: number, y: number, fov: number, aspect: number): boolean {
  const eye = SCREEN.base + SCREEN.h / 2;
  const half = Math.tan(((fov / 2) * Math.PI) / 180);
  return Math.abs(y - eye) / STAND <= half + 1e-9 && Math.abs(x) / STAND <= half * aspect + 1e-9;
}

describe("Le Mur de l’Oubli on the museum screen of its room", () => {
  it("draws the game's field inside the screen and maps a pointer back onto it", () => {
    expect(toWallX(FIELD.w / 2)).toBeCloseTo(0);
    for (const [x, y] of [
      [0, 0],
      [FIELD.w, FIELD.h],
    ]) {
      expect(Math.abs(toWallX(x))).toBeLessThan(SCREEN.w / 2);
      expect(toWallY(y)).toBeGreaterThan(SCREEN.base);
      expect(toWallY(y)).toBeLessThan(SCREEN.base + SCREEN.h);
    }
    expect(toWallY(0)).toBeGreaterThan(toWallY(FIELD.h)); // the top of the field is highest
    for (const x of [0, 123, 400, 800]) expect(toFieldX(toWallX(x))).toBeCloseTo(x);
  });

  it("hangs in the room, between the floor and the ceiling, clear of the side walls", () => {
    expect(SCREEN.w + 0.14).toBeLessThan(ROOM_W - 1);
    expect(SCREEN.w / SCREEN.h).toBeCloseTo(16 / 9);
    expect(SCREEN.base).toBeGreaterThan(0.1);
    // From where the game is played, the eyes (1.65 m) look up at the screen's centre by less than 15°.
    expect(Math.atan((SCREEN.base + SCREEN.h / 2 - 1.65) / STAND)).toBeLessThan((15 * Math.PI) / 180);
    expect(SCREEN.base + SCREEN.h + 0.07).toBeLessThan(ROOM_HIGH);
  });

  it("shows the whole screen, corners included, on a computer and on a phone held upright", () => {
    for (const aspect of [16 / 9, 4 / 3, 1, 360 / 740]) {
      const fov = fieldFov(STAND, aspect);
      expect(fov).toBeGreaterThanOrEqual(40);
      expect(fov).toBeLessThanOrEqual(110);
      for (const sx of [-1, 1]) for (const sy of [0, 1]) expect(seen((sx * SCREEN.w) / 2, SCREEN.base + sy * SCREEN.h, fov, aspect)).toBe(true);
    }
  });
});
