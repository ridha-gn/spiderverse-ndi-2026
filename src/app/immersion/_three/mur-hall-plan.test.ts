import { describe, expect, it } from "vitest";
import { PIECES } from "../../(app)/mur/_lib/art";
import { GALLERY } from "./gallery-plan";
import { CABINET, PLAQUE_SPAN, cabinetCollider, cabinetSpots } from "./mur-archives-plan";
import { SCREEN, STAND } from "./mur-3d";
import {
  BOARD,
  CONSOLE,
  FRAMES,
  HALL,
  MOON,
  PIECE_NAMES,
  PLANE_Z,
  PLINTH,
  TIMELINE,
  boardLines,
  frameSpots,
  plinthCollider,
  plinthSpots,
  stoneGlow,
  yearStones,
} from "./mur-hall-plan";
import { PLAYER_RADIUS } from "./plan";

const STAND_Z = PLANE_Z + STAND;
const CONSOLE_BOX = { x0: CONSOLE.x - 0.8, x1: CONSOLE.x + 0.8, z0: CONSOLE.z - 0.5, z1: CONSOLE.z + 0.5 };
const ROOMS = ["espace", "sante", "planete", "numerique", "societe"].map((room) => ({ room, name: `Salle ${room}` }));
type Box = { x0: number; x1: number; z0: number; z1: number };
const overlap = (a: Box, b: Box, margin = 0) => a.x0 < b.x1 + margin && b.x0 < a.x1 + margin && a.z0 < b.z1 + margin && b.z0 < a.z1 + margin;

describe("the hall of the Mur de l’Oubli", () => {
  it("is a much bigger room, the screen on its far wall and the player in front of it", () => {
    expect(HALL.w).toBeGreaterThanOrEqual(16);
    expect(HALL.d).toBeGreaterThanOrEqual(20);
    expect(SCREEN.w).toBeLessThan(HALL.w - 4);
    expect(SCREEN.base + SCREEN.h).toBeLessThan(HALL.high - 2);
    expect(STAND_Z).toBeLessThan(-HALL.d / 2);
    // The console is within a few steps of the place to play, beside the walk.
    expect(Math.hypot(CONSOLE.x, CONSOLE.z - STAND_Z)).toBeLessThan(4);
    expect(CONSOLE_BOX.x1).toBeLessThan(HALL.w / 2);
  });

  it("lays the path of years from 2006 by the door to 2046 before the screen, one stone every five years", () => {
    const stones = yearStones();
    expect(stones.map((s) => s.year)).toEqual([2006, 2011, 2016, 2021, 2026, 2031, 2036, 2041, 2046]);
    expect(stones[0].z).toBeCloseTo(TIMELINE.near);
    expect(stones.at(-1)!.z).toBeCloseTo(TIMELINE.far);
    for (let i = 1; i < stones.length; i += 1) expect(stones[i].z).toBeLessThan(stones[i - 1].z - TIMELINE.d);
    expect(TIMELINE.near).toBeLessThan(-GALLERY.lane / 2);
    expect(TIMELINE.far).toBeGreaterThan(STAND_Z);
    // Only the years after today are imagined.
    expect(stones.filter((s) => s.futur).map((s) => s.year)).toEqual([2031, 2036, 2041, 2046]);
  });

  it("lights the stone under the visitor's feet and lets the others fade", () => {
    const [first, second] = yearStones();
    expect(stoneGlow(first, first.z)).toBe(1);
    expect(stoneGlow(first, second.z)).toBeGreaterThan(0);
    expect(stoneGlow(first, first.z - 3)).toBe(0);
  });

  it("stands the eight museum pieces either side of the path, clear of it, of the console and of the archives", () => {
    const spots = plinthSpots();
    expect(spots.map((s) => s.piece)).toEqual([...PIECES]);
    for (const piece of PIECES) expect(PIECE_NAMES[piece]).toMatch(/^L[ea’]/);
    const cabinets = cabinetSpots([...ROOMS, { room: "extra", name: "Salle extra" }]).map(cabinetCollider);
    for (const s of spots) {
      const c = plinthCollider(s);
      expect(Math.abs(s.x) - PLINTH.size / 2).toBeGreaterThan(TIMELINE.w / 2 + PLAYER_RADIUS * 2);
      expect(c.x0).toBeGreaterThan(-HALL.w / 2);
      expect(c.x1).toBeLessThan(HALL.w / 2);
      expect(c.z1).toBeLessThan(-GALLERY.lane / 2);
      expect(c.z0).toBeGreaterThan(STAND_Z); // behind the player: never between them and the screen
      expect(overlap(c, CONSOLE_BOX, PLAYER_RADIUS * 2)).toBe(false);
      for (const cab of cabinets) expect(overlap(c, cab, PLAYER_RADIUS * 2)).toBe(false);
      for (const other of spots) if (other !== s) expect(overlap(c, plinthCollider(other), PLAYER_RADIUS * 2)).toBe(false);
    }
  });

  it("hangs up to sixteen photos on the side walls, oldest by the door, above the cabinets", () => {
    const items = Array.from({ length: 34 }, (_, i) => ({ id: `x-${i}`, year: 2006 + ((i * 7) % 41) }));
    const spots = frameSpots(items);
    expect(spots).toHaveLength(FRAMES.perSide * 2);
    for (const side of [1, -1] as const) {
      const row = spots.filter((s) => s.side === side);
      expect(row).toHaveLength(FRAMES.perSide);
      for (let i = 1; i < row.length; i += 1) {
        expect(row[i].z).toBeLessThan(row[i - 1].z - FRAMES.w - 0.2); // never touching
        expect(row[i].item.year).toBeGreaterThanOrEqual(row[i - 1].item.year);
      }
      for (const s of row) {
        expect(Math.abs(s.x)).toBeLessThan(HALL.w / 2);
        expect(Math.abs(s.x)).toBeGreaterThan(HALL.w / 2 - 0.1);
        expect(s.z).toBeLessThan(PLAQUE_SPAN.far);
        expect(s.z).toBeGreaterThan(-HALL.d + 1);
      }
    }
    // The first and the last memory are both on the walls, and no memory twice.
    expect(spots[0].item.year).toBe(Math.min(...items.map((i) => i.year)));
    expect(spots.at(-1)!.item.year).toBe(Math.max(...items.map((i) => i.year)));
    expect(new Set(spots.map((s) => s.item.id)).size).toBe(spots.length);
    // The bottom of a frame and its caption stay above the cabinets' boards (2.1 m + 0.47 m).
    expect(FRAMES.y - FRAMES.h / 2 - 0.5).toBeGreaterThan(CABINET.height + 0.47);
    expect(FRAMES.y + FRAMES.h / 2).toBeLessThan(HALL.high);
    // With fewer memories than frames, each one once.
    expect(frameSpots(items.slice(0, 3))).toHaveLength(3);
    expect(frameSpots([])).toHaveLength(0);
  });

  it("puts the record board by the door, on the right wall, clear of the cabinets", () => {
    expect(BOARD.x).toBeCloseTo(HALL.w / 2 - 0.04);
    expect(BOARD.z + BOARD.w / 2).toBeLessThan(-GALLERY.doorW / 2 + 0.1);
    const right = cabinetSpots(ROOMS).filter((s) => s.side === -1).map(cabinetCollider);
    for (const c of right) expect(BOARD.z - BOARD.w / 2).toBeGreaterThan(c.z1);
    expect(boardLines(12345, 3, 24)).toEqual(["Meilleur score : 12 345", "Souvenirs retrouvés : 3 / 24"]);
    expect(boardLines(0, 0, 0)[1]).toBe("Souvenirs retrouvés : —");
  });

  it("hangs the moon over the walk, under the ceiling and well above every head", () => {
    expect(MOON.y - MOON.r).toBeGreaterThan(4);
    expect(MOON.y + MOON.r).toBeLessThan(HALL.high - 0.5);
    expect(MOON.z).toBeLessThan(TIMELINE.near);
    expect(MOON.z).toBeGreaterThan(TIMELINE.far);
  });
});
