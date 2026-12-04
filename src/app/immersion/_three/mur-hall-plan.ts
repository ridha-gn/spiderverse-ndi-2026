// The hall of « Le Mur de l'Oubli » in the « Galerie haute », as plain numbers: a large room (16 m by 20 m,
// 9 m high) with the museum screen on its far wall, and around the walk to it:
//   - a giant crescent moon under a ceiling of stars, like the game's ball;
//   - a path of years on the floor, 2006 by the door to 2046 by the screen, like the light that follows the ball;
//   - the eight museum pieces the bricks are shaped like, life-size on their plinths;
//   - on the side walls, the memories' photos, in the order of their years, above the archive cabinets;
//   - by the door, the wall's record board.
// No 3D here: mur-hall.ts builds it, and mur-hall-plan.test.ts checks that it leaves the way clear.
//
// The room is entered from z = 0 and runs towards -z (gallery-rooms.ts).

import { PIECES, YEARS, type Piece } from "../../(app)/mur/_lib/art";
import { roomSize } from "./gallery-plan";

const ROOM = roomSize("galerie-mur");

export const HALL = {
  w: ROOM.w,
  d: ROOM.d,
  /** Taller than the other rooms: the screen is 10 m wide, and the moon hangs above the walk. */
  high: 9,
} as const;

/** The screen's surface, just in front of the far wall's bricks. */
export const PLANE_Z = -HALL.d + 0.25;

/** The console that starts the game: beside the walk, a little behind where the player stands to play. */
export const CONSOLE = { x: 3.2, z: -11.4, turn: -0.5 } as const;

/** The path of years on the floor, down the middle of the room: one stone every five years. */
export const TIMELINE = {
  step: 5,
  /** The first stone (2006), just inside the door, and the last (2046), before the place to play. */
  near: -2.4,
  far: -10.4,
  /** Each stone, in metres. */
  w: 1.5,
  d: 0.62,
} as const;

export type YearStone = { year: number; z: number; futur: boolean };

/** 2006, 2011, … 2046: the stones of the path, from the door to the screen. After 2026, souvenirs du futur. */
export function yearStones(): YearStone[] {
  const count = Math.round((YEARS.to - YEARS.from) / TIMELINE.step) + 1;
  return Array.from({ length: count }, (_, i) => ({
    year: YEARS.from + i * TIMELINE.step,
    z: TIMELINE.near + ((TIMELINE.far - TIMELINE.near) * i) / (count - 1),
    futur: YEARS.from + i * TIMELINE.step > 2026,
  }));
}

/** How lit a stone is when the visitor stands at `z`: 1 under their feet, fading over two metres. */
export function stoneGlow(stone: YearStone, z: number): number {
  return Math.max(0, 1 - Math.abs(stone.z - z) / 2);
}

/** The museum pieces, their French name on the plinth. */
export const PIECE_NAMES: Record<Piece, string> = {
  fusee: "La fusée",
  satellite: "Le satellite",
  globe: "Le globe",
  vase: "Le vase",
  tableau: "Le tableau",
  buste: "Le buste",
  parchemin: "Le parchemin",
  cristal: "Le cristal",
};

export const PLINTH = { size: 0.8, height: 1, /** each side of the walk */ x: 3.6 } as const;

export type PlinthSpot = { piece: Piece; x: number; z: number; side: 1 | -1 };

/** The eight pieces in two rows of four, either side of the path of years; their labels face the walk. */
export function plinthSpots(): PlinthSpot[] {
  return PIECES.map((piece, i) => {
    const side: 1 | -1 = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    return { piece, x: side * PLINTH.x, z: -3.6 - row * 2, side };
  });
}

export function plinthCollider(spot: PlinthSpot) {
  const h = PLINTH.size / 2 + 0.05;
  return { x0: spot.x - h, x1: spot.x + h, z0: spot.z - h, z1: spot.z + h };
}

/** The photos along the side walls: above the cabinets, from near the door to near the screen. */
export const FRAMES = { y: 3.7, w: 1.3, h: 1, near: -3.4, far: -18.2, perSide: 8 } as const;

export type FrameSpot<T> = { item: T; x: number; z: number; side: 1 | -1 };

/**
 * Up to sixteen memories, oldest first, spread evenly over everything that has a picture; left wall and right
 * wall take turns, so walking towards the screen goes forward in time on both sides.
 */
export function frameSpots<T extends { year: number }>(items: readonly T[]): FrameSpot<T>[] {
  const sorted = [...items].sort((a, b) => a.year - b.year);
  const count = Math.min(sorted.length, FRAMES.perSide * 2);
  const picked = Array.from({ length: count }, (_, i) => sorted[count === 1 ? 0 : Math.round((i * (sorted.length - 1)) / (count - 1))]);
  const gap = (FRAMES.far - FRAMES.near) / (FRAMES.perSide - 1);
  return picked.map((item, i) => {
    const side: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const slot = Math.floor(i / 2);
    // 1: the left wall, the picture facing +x.
    return { item, side, x: side * -(HALL.w / 2 - 0.04), z: FRAMES.near + slot * gap };
  });
}

/** The record board, on the right wall by the door, facing the room. */
export const BOARD = { x: HALL.w / 2 - 0.04, y: 1.75, z: -2.2, w: 2, h: 1.2 } as const;

/** The moon above the path of years, and the light that makes it a crescent. */
export const MOON = { x: 0, y: 6.4, z: -8.5, r: 1.3 } as const;

/** French text of the record board. `opened`/`total`: the cases opened in the game on the screen. */
export function boardLines(best: number, opened: number, total: number): string[] {
  const nb = (n: number) => n.toLocaleString("fr-FR");
  return [
    `Meilleur score : ${nb(best)}`,
    total > 0 ? `Souvenirs retrouvés : ${nb(opened)} / ${nb(total)}` : "Souvenirs retrouvés : —",
  ];
}
