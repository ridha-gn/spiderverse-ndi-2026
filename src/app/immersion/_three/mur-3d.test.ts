import { describe, expect, it } from "vitest";
import { FIELD } from "../../(app)/mur/_lib/wall";
import { BASE, FIELD_H, FIELD_W, fieldFov, toFieldX, toWallX, toWallY } from "./mur-3d";

/** The Mur room in the « Galerie haute » (gallery-rooms.ts): 7.2 m wide, 4.6 m high, the player 4.6 m from the wall. */
const ROOM_W = 7.2;
const ROOM_HIGH = 4.6;
const STAND = 4.6;

/** Does a point (metres on the wall, relative to the eye) fall inside the view? */
function seen(x: number, y: number, eye: number, fov: number, aspect: number): boolean {
  const half = Math.tan(((fov / 2) * Math.PI) / 180);
  return Math.abs(y - eye) / STAND <= half && Math.abs(x) / STAND <= half * aspect;
}

describe("Le Mur de l’Oubli on the wall of its room", () => {
  it("maps the game's field onto the wall and back, the top of the field highest", () => {
    expect(toWallX(FIELD.w / 2)).toBe(0);
    expect(toWallX(0)).toBeCloseTo(-FIELD_W / 2);
    expect(toWallY(FIELD.h)).toBe(BASE);
    expect(toWallY(0)).toBeCloseTo(BASE + FIELD_H);
    for (const x of [0, 123, 400, 800]) expect(toFieldX(toWallX(x))).toBeCloseTo(x);
  });

  it("fits inside the room, between the floor and the ceiling", () => {
    expect(FIELD_W + 0.16).toBeLessThan(ROOM_W - 1);
    expect(BASE).toBeGreaterThan(0);
    expect(BASE + FIELD_H + 0.08).toBeLessThan(ROOM_HIGH);
  });

  it("shows the whole field, corners included, on a computer and on a phone held upright", () => {
    const eye = BASE + FIELD_H / 2; // the view is centred on the field
    for (const aspect of [16 / 9, 4 / 3, 1, 360 / 740]) {
      const fov = fieldFov(STAND, aspect);
      expect(fov).toBeGreaterThanOrEqual(40);
      expect(fov).toBeLessThanOrEqual(100);
      for (const [x, y] of [
        [toWallX(0), toWallY(0)],
        [toWallX(FIELD.w), toWallY(FIELD.h)],
      ])
        expect(seen(x, y, eye, fov, aspect)).toBe(true);
    }
  });
});
