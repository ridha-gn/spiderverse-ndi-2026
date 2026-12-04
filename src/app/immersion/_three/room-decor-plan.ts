// Where each exhibition room's own scenery stands, as plain numbers: no 3D and no
// browser here, so the scenery (room-decor.ts) and the tests read the same plan.
//
// Every room is the same box (plan.ts: ROOM_W × ROOM_D × ROOM_H, its entrance at
// z = 0, the room running towards −z), with the display cases at the same places
// (roomSlots). What makes a room its own (themes.ts) stays out of the visitor's
// way: against the walls behind the cases, high above the aisle, or flat on the
// floor. The only things that stand on the floor are listed by `floorProps`, and
// the room adds them to its colliders.

import { ROOM_D, ROOM_H, ROOM_W } from "./plan";

export type Box = { x0: number; x1: number; z0: number; z1: number };

const HALF_W = ROOM_W / 2;

/** The left wall carries the room's name: nothing goes in front of it there (z, and from this height up). */
export const NAME_SIGN = { z0: -6.25, z1: -0.95, y0: 2.45 };

/** Seven bays down each side, between the display cases: hull ribs (Espace), arches and beams (Société). */
export const BAYS: readonly number[] = Array.from({ length: 7 }, (_, k) => -3.55 - 2.9 * k);

/** True if a piece standing against the left wall at depth z would cover the room's name. */
export const coversName = (z: number, halfWidth: number) => z + halfWidth > NAME_SIGN.z0 && z - halfWidth < NAME_SIGN.z1;

// ---- Espace ------------------------------------------------------------------------
export const ESPACE = {
  /** Arched ribs of the hull: a post against each wall, a curve, a beam under the ceiling. */
  ribs: BAYS.filter((z) => !coversName(z, 0.2)),
  rib: { post: 0.18, depth: 0.3, curve: 1.3 },
  /** Round windows behind the cases: on the Earth, on a nebula. */
  porthole: { y: 2.0, r: 0.42 },
  /** Runway lights along both sides of the aisle. */
  runway: { x: 1.75, from: -3.2, to: -19.6, step: 0.82 },
  /** The ringed planet turning high above the middle of the room. */
  planet: { x: 0, y: 4.6, z: -12.4, r: 0.72, ring: 1.35 },
} as const;

// ---- Santé ---------------------------------------------------------------------------
export const SANTE = {
  /** White tiles up to here; the hidden panel of the wall is exactly as tall, so its edges fall in the joints. */
  tiles: 2.2,
  tile: 0.3,
  /** The heartbeat line runs along both long walls at this height. */
  heartbeat: { y: 2.4, beat: 2.4 },
  /** The rounded coves where the walls meet the ceiling. */
  cove: 0.45,
  /** The double helix stands upright above the middle of the aisle, high enough to walk under. */
  helix: { x: 0, z: -12.2, y0: 3.5, y1: 5.4, r: 0.45, turns: 2 },
} as const;

// ---- Planète -------------------------------------------------------------------------
export const PLANETE = {
  /** A planter against the wall behind each display case (its z), and a living wall of leaves above it. */
  planter: { depth: 0.5, length: 1.7, height: 0.55 },
  living: { y0: 0.6, y1: 2.35, length: 2.3 },
  /** Two trees in the far corners, behind the souvenirs. */
  trees: [
    { x: -5.85, z: -21.55 },
    { x: 5.85, z: -21.55 },
  ],
  trunk: 0.2,
  crown: 1.05,
  /** Vines hang from the beams of the glass roof (x), never lower than this. */
  vines: { x: [-2.35, 2.35], lowest: 3.5 },
} as const;

// ---- Numérique -----------------------------------------------------------------------
/** Where the secret quest's objects are in this room (quest-world.ts): the racks leave them clear. */
export const NUMERIQUE_KEEP_CLEAR: readonly Box[] = [
  // The locked case, against the right wall.
  { x0: 5.5, x1: HALF_W, z0: -19.6, z1: -17.0 },
  // The microscope's bench, near the entrance on the right.
  { x0: 3.8, x1: HALF_W, z0: -4.6, z1: -1.6 },
];

export const NUMERIQUE = {
  rack: { width: 0.8, depth: 0.6, height: 2.1 },
  /** Runs of racks against each wall (from z0 down to z1). */
  runs: [
    { side: -1, z0: -1.4, z1: -22.6 },
    { side: 1, z0: -4.8, z1: -16.8 },
    { side: 1, z0: -19.8, z1: -22.6 },
  ],
  /** Two screens of scrolling code on the far wall, on each side of the souvenirs' lettering. */
  screens: { x: 5.15, y: 3.35, w: 2.4, h: 1.5 },
  /** Cable trays under the ceiling. */
  trays: { x: 3.6, y: 4.95, width: 0.5 },
  /** The raised floor's tiles. */
  grid: 0.6,
} as const;

/** The racks of the data centre, one box each. */
export function racks(): Box[] {
  const { width, depth } = NUMERIQUE.rack;
  const boxes: Box[] = [];
  for (const run of NUMERIQUE.runs) {
    for (let z = run.z0; z - width >= run.z1 - 1e-9; z -= width + 0.02) {
      const x = run.side * (HALF_W - depth / 2);
      boxes.push({ x0: x - depth / 2, x1: x + depth / 2, z0: z - width, z1: z });
    }
  }
  return boxes;
}

// ---- Société -------------------------------------------------------------------------
export const SOCIETE = {
  /** An arcade along each long wall: pillars at the bays, round arches between them. */
  arcade: { pillar: 0.36, depth: 0.22, spring: 3.0 },
  /** Windows open in the arches of the right wall; the sun comes in through them. */
  windows: { y0: 1.25 },
  /** Wooden beams across the ceiling, at the bays. */
  beam: { y: ROOM_H - 0.13, width: 0.22 },
  /** Strings of pennants across the room. */
  pennants: { z: [-6.45, -12.25, -18.05], high: 4.75, sag: 0.75 },
  /** The round mosaic in the middle of the floor. */
  mosaic: { x: 0, z: -11.8, r: 2.4 },
} as const;

/** The pillars of the arcade on one side: the left wall keeps its name clear. */
export const pillarsOn = (side: -1 | 1) => BAYS.filter((z) => side === 1 || !coversName(z, SOCIETE.arcade.pillar / 2));

// ---- What stands on each room's floor ------------------------------------------------
export function floorProps(slug: string): Box[] {
  if (slug === "planete") {
    const { depth, length } = PLANETE.planter;
    // Behind each display case (both walls), as the cases stand: reel z values from plan.ts.
    const planters = PLANTER_Z.flatMap(({ side, z }) => {
      const x = side * (HALF_W - depth / 2);
      return [{ x0: x - depth / 2, x1: x + depth / 2, z0: z - length / 2, z1: z + length / 2 }];
    });
    const trees = PLANETE.trees.map(({ x, z }) => ({ x0: x - 0.45, x1: x + 0.45, z0: z - 0.45, z1: z + 0.45 }));
    return [...planters, ...trees];
  }
  if (slug === "numerique") return racks();
  return [];
}

/** The planters stand behind the display cases' places (roomSlots: −5 − 2.9·k, left for even k). */
export const PLANTER_Z: readonly { side: -1 | 1; z: number }[] = Array.from({ length: 6 }, (_, k) => ({
  side: (k % 2 === 0 ? -1 : 1) as -1 | 1,
  z: -5 - 2.9 * k,
}));

/** The far wall's lettering (world.ts): the screens stay beside it. */
export const SOUVENIRS_SIGN = { x0: -3.2, x1: 3.2, y0: 3.9 - 1.0, y1: 3.9 + 1.0 };

export const ROOM = { halfWidth: HALF_W, depth: ROOM_D, height: ROOM_H };
