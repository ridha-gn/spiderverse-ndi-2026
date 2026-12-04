// « Les archives du Mur »: in the brick-breaker's room of the « Galerie haute », the side walls hold one
// archive cabinet per room of the museum. The visitor pulls a cabinet's drawer open by hand and reads its
// file cards: the memories of that room, the same ones the wall's bricks stand for. Plain numbers here,
// no 3D: mur-archives.ts builds the cabinets, and the tests check that they leave the game, the console,
// the plaque and the way in clear.
//
// The room is entered from z = 0 and runs towards -z (gallery-rooms.ts); the screen hangs on the far wall.

import { roomSize } from "./gallery-plan";

export const CABINET = {
  width: 1,
  depth: 0.55,
  height: 2.1,
  /** Four drawers between a plinth and a cornice, each 10 cm high. */
  drawers: 4,
  trim: 0.1,
  /** The drawer that opens (from the top): the second, at chest height. */
  opens: 1,
  /** How far it slides out. */
  pull: 0.42,
  /** The space between two cabinets. */
  gap: 0.2,
} as const;

/** The stretch of each side wall the cabinets stand along: behind the plaque and the console, in front of the screen's edges. */
export const ARCHIVE_SPAN = { near: -4.2, far: -10.2 } as const;

/** The plaque « La page du jeu » on the left wall by the door (gallery-rooms.ts): the panelling leaves it alone. */
export const PLAQUE_SPAN = { near: -1.05, far: -2.75 } as const;

export type CabinetSpot = {
  room: string;
  name: string;
  /** Centre of the cabinet's footprint. */
  x: number;
  z: number;
  /** 1: against the left wall, its drawers towards +x; -1: against the right wall, towards -x. */
  side: 1 | -1;
};

const MUR = roomSize("galerie-mur");

/** Height of the middle of drawer `index` (0 = the top one). */
export function drawerY(index: number): number {
  const h = (CABINET.height - CABINET.trim * 2) / CABINET.drawers;
  return CABINET.height - CABINET.trim - h * (index + 0.5);
}

/**
 * One cabinet per room, in the museum's order: the first half along the left wall, the others along the right
 * one, each row starting by the door. Each row is centred in the span, so few rooms do not huddle at one end.
 */
export function cabinetSpots(rooms: readonly { room: string; name: string }[]): CabinetSpot[] {
  const left = Math.ceil(rooms.length / 2);
  const step = CABINET.width + CABINET.gap;
  const middle = (ARCHIVE_SPAN.near + ARCHIVE_SPAN.far) / 2;
  return rooms.map((r, i) => {
    const side: 1 | -1 = i < left ? 1 : -1;
    const index = side === 1 ? i : i - left;
    const count = side === 1 ? left : rooms.length - left;
    const z = middle + ((count - 1) / 2 - index) * step;
    const x = side * -(MUR.w / 2 - CABINET.depth / 2);
    return { room: r.room, name: r.name, x, z, side };
  });
}

/** What the visitor cannot walk through: the cabinet, its drawers closed. */
export function cabinetCollider(spot: CabinetSpot) {
  return {
    x0: spot.x - CABINET.depth / 2,
    x1: spot.x + CABINET.depth / 2,
    z0: spot.z - CABINET.width / 2,
    z1: spot.z + CABINET.width / 2,
  };
}

/** The front of the open drawer, where the camera looks while its cards are read. */
export function openDrawerCentre(spot: CabinetSpot): { x: number; y: number; z: number } {
  return { x: spot.x + spot.side * (CABINET.depth / 2 + CABINET.pull / 2), y: drawerY(CABINET.opens), z: spot.z };
}

/** The camera comes from the room's side of the cabinet (0 = from +z, π/2 = from +x). */
export const facingOf = (spot: CabinetSpot) => (spot.side * Math.PI) / 2;
