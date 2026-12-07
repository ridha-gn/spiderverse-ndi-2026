import { describe, expect, it } from "vitest";
import { FIELD } from "../../(app)/mur/_lib/wall";
import { SCREEN, STAND, duoArcadeState, fieldFov, toFieldX, toWallX, toWallY } from "./mur-3d";
import type { DuoView } from "../_lib/duo/duo-match";
import { duoWall, tally } from "../_lib/duo/duo-rules";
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

describe("« Le Mur à deux » on the screen", () => {
  const wall = duoWall([{ id: "a1", room: "a", kind: "reel", year: 2010 }], ["a"], false);
  const header = { match: "a1b2c3d4e5f6", host: 0, guest: 1, slow: false, startAt: 1 };
  const view = (screen: DuoView["screen"], role: DuoView["role"] = "host"): DuoView => ({
    screen,
    role,
    countdown: null,
    paddles: [
      { seat: 1, x: 0, w: 120, y: 0, h: 14, name: "Sami", colour: "#F59E0B", me: false, greyed: false },
      { seat: 0, x: 0, w: 120, y: 0, h: 14, name: "Léa", colour: "#14B8A6", me: true, greyed: false },
    ],
    balls: [],
    bricks: [],
    items: [],
    boss: null,
    tally: tally([["s", "L0-0", 0, 0], ["h", "a1", 10, 0, 0]], wall, header),
    partner: { seat: 1, name: "Sami", quiet: false, gone: false },
    pausedBy: screen === "pause" ? "Sami" : null,
    droppedMe: false,
  });

  it("tells the page the team's score, the screen and who plays", () => {
    const state = duoArcadeState(view("jeu"), 7, 3);
    expect(state).toMatchObject({ screen: "jeu", paused: false, score: view("jeu").tally.score, lives: 3, levels: 7, album: 3 });
    expect(state.duo).toMatchObject({ screen: "jeu", role: "host", partner: "Sami", players: ["Léa", "Sami"] });
  });
  it("a pause names who paused; the waiting screens are the welcome's", () => {
    expect(duoArcadeState(view("pause"), 7, 0)).toMatchObject({ screen: "jeu", paused: true, duo: { pausedBy: "Sami" } });
    expect(duoArcadeState(view("attente"), 7, 0).screen).toBe("accueil");
    expect(duoArcadeState(view("fini"), 7, 0).screen).toBe("resultats");
  });
  it("a watcher is told both players' names", () => {
    const watched = { ...view("jeu", "watch"), partner: null };
    expect(duoArcadeState(watched, 7, 0).duo).toMatchObject({ role: "watch", partner: "Léa et Sami" });
  });
});
