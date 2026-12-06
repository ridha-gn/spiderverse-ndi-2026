// The « Galerie haute » as plain numbers (docs/MUSEUM_SPEC.md §14): a balcony
// that runs around the rotunda 4 m above its floor, two curved flights of stairs
// against the wall behind the visitor's arrival, and three doors on the balcony
// that lead to the rooms of the museum's games. No 3D here: the building
// (gallery.ts, world.ts), the miniature and the tests all read the same plan.
//
// The rotunda now has two floors over the same ground: under the balcony, and on
// it. Where the visitor's feet are (`feet`, in metres) says which one they are on.

import { CASINO_GAME, CASINO_ROOM } from "../_lib/casino";
import { CASINO_SIZE } from "../_lib/casino-layout";
import { CYBER_ROOM } from "../_lib/cyber";
import { DOOR_H, PLAYER_RADIUS, PODIUM, R, podiumHeight } from "./plan";
import { SOC } from "./soc-layout";

export const GALLERY = {
  /** Height of the balcony's floor; its slab is 22 cm thick, just above the frames of the rooms' doors (3.72 m). */
  floor: 4,
  slab: 0.22,
  /**
   * Radius of the balcony's inner edge: the balcony is 3.2 m deep, and the ring of columns rises through its
   * edge as if it held it up. Its stairs keep 2.2 m, clear of the columns and of the visitor's arrival.
   */
  inner: R - 3.2,
  stairsInner: R - 2.2,
  /** The parapet along the inner edge: its thickness and its height above the floor. */
  parapet: 0.18,
  parapetHeight: 1.05,
  /** The doors on the balcony, and the hallway behind each: wider than its door, 7 m long, the game's room at its end. */
  doorW: 2.2,
  doorH: 3,
  /** Inside each game's room, the space kept clear in front of the way in. */
  lane: 2.2,
  hall: 7,
  hallW: 3.4,
  hallH: 3.4,
  /**
   * Each flight of stairs: sixteen rises of 25 cm over the 25° of wall left between the arrival and the
   * next room's door. The lowest step is shared by both flights and wide enough (8°) to step onto from the floor.
   */
  steps: 16,
  span: (25 * Math.PI) / 180,
  foot: (4 * Math.PI) / 180,
} as const;

export const RISE = GALLERY.floor / GALLERY.steps;

/** The two flights start together at +z, behind the visitor's arrival, and climb away from each other. */
export const STAIRS_ANGLE = Math.PI / 2;

/** The rooms of the museum's games, behind the balcony's doors. `href` is the game's own page. */
export type GalleryRoom = {
  slug: "galerie-archives" | "galerie-table" | "galerie-mur";
  name: string;
  /** The game it opens, as written on the door. */
  game: string;
  href: string;
  angle: number;
};

export const GALLERY_ROOMS: readonly GalleryRoom[] = [
  // Straight ahead from the arrival, above the first room's door.
  { slug: "galerie-archives", name: CYBER_ROOM, game: "L’Effaceur", href: "/salles/cyber-escape", angle: -Math.PI / 2 },
  // Front left and front right, in the middle of two pairs of columns.
  { slug: "galerie-table", name: CASINO_ROOM, game: CASINO_GAME, href: "/table", angle: (162 * Math.PI) / 180 },
  { slug: "galerie-mur", name: "Le Mur de l’Oubli", game: "Le casse-briques", href: "/mur", angle: (18 * Math.PI) / 180 },
];

export const galleryRoom = (slug: string | undefined) => GALLERY_ROOMS.find((room) => room.slug === slug);

/**
 * The floor of a room behind the balcony: the security room is the same 20 m by 14 m as on its page, the casino a
 * hall of 20 m by 24 m, and the brick wall's room a hall of 16 m by 20 m (the user asked for a much bigger room).
 */
export const roomSize = (slug: string) =>
  slug === "galerie-archives" ? { w: SOC.w, d: SOC.d } : slug === "galerie-table" ? { w: CASINO_SIZE.w, d: CASINO_SIZE.d } : { w: 16, d: 20 };

const TAU = Math.PI * 2;

/** The signed difference between two directions, between -π and π. */
export function angleGap(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

/** Feet above this height are nearer the balcony's floor than the rotunda's. */
export const UPSTAIRS_FEET = GALLERY.floor - 1.2;
/** Feet nearer the balcony's floor than the rotunda's: the visitor is upstairs (or near the top of the stairs). */
export const upstairs = (feet: number) => feet > UPSTAIRS_FEET;

/** On the stairs: which step the point is on (1 = the lowest, `steps` = level with the balcony), or 0 off them. */
export function stairStep(x: number, z: number): number {
  if (Math.hypot(x, z) < GALLERY.stairsInner) return 0;
  const away = Math.abs(angleGap(Math.atan2(z, x), STAIRS_ANGLE));
  if (away > GALLERY.span) return 0;
  if (away <= GALLERY.foot) return 1;
  return Math.min(GALLERY.steps, Math.floor((away - GALLERY.foot) / STEP_ANGLE) + 2);
}

/** The angle each step after the first covers. */
export const STEP_ANGLE = (GALLERY.span - GALLERY.foot) / (GALLERY.steps - 1);

/** The directions (from the centre) between which step `index` of a flight lies; `side` is -1 or 1. */
export function stepArc(index: number, side: -1 | 1): [number, number] {
  const from = index === 1 ? 0 : GALLERY.foot + (index - 2) * STEP_ANGLE;
  const to = index === 1 ? GALLERY.foot : GALLERY.foot + (index - 1) * STEP_ANGLE;
  const a = STAIRS_ANGLE + side * from;
  const b = STAIRS_ANGLE + side * to;
  return a < b ? [a, b] : [b, a];
}

/** Height of the floor under a point of the rotunda, for feet at height `feet`: the floor, the podium, a step, or the balcony. */
export function rotundaGround(x: number, z: number, feet = 0): number {
  const step = stairStep(x, z);
  if (step) return step * RISE;
  if (upstairs(feet) && onBalcony(x, z)) return GALLERY.floor;
  return podiumHeight(x, z);
}

/** Height of the ceiling above a point: under the balcony, in a doorway, or the dome. */
export function rotundaCeiling(x: number, z: number, feet = 0): number {
  const distance = Math.hypot(x, z);
  if (upstairs(feet)) return distance > R - 0.3 ? GALLERY.floor + GALLERY.doorH : Infinity;
  if (stairStep(x, z)) return Infinity;
  if (distance > R - 0.3) return DOOR_H;
  if (distance >= GALLERY.inner - 0.05 && !besideStairs(x, z)) return GALLERY.floor - GALLERY.slab;
  return Infinity;
}

/** In the directions of the stairs, where the balcony stops (and leaves the stairs their own, narrower parapet). */
const besideStairs = (x: number, z: number) => Math.abs(angleGap(Math.atan2(z, x), STAIRS_ANGLE)) <= GALLERY.span;

/** Over the balcony's floor (anywhere from its edge to the wall, except where the stairs arrive). */
const onBalcony = (x: number, z: number) => Math.hypot(x, z) >= GALLERY.inner && !besideStairs(x, z);

/** Where the visitor's centre may come closest to the rotunda's centre while on the balcony, and on the stairs. */
export const PARAPET_EDGE = GALLERY.inner + GALLERY.parapet + PLAYER_RADIUS;
export const STAIRS_PARAPET_EDGE = GALLERY.stairsInner + GALLERY.parapet + PLAYER_RADIUS;

/**
 * The parapet: from the second step up, and all along the balcony, nobody leans or falls over it. Where the
 * stairs arrive the balcony is narrower; the short piece of parapet between the two holds the same way.
 */
export function parapetConstrain(p: { x: number; z: number }, feet: number): void {
  if (feet < RISE * 1.5) return;
  const distance = Math.hypot(p.x, p.z);
  const edge = besideStairs(p.x, p.z) ? STAIRS_PARAPET_EDGE : PARAPET_EDGE;
  // On the podium the feet are high too, but far from the parapet.
  if (distance <= PODIUM.radius + 2 || distance >= edge) return;
  p.x *= edge / distance;
  p.z *= edge / distance;
}

/** A doorway seen from the centre: how far along its direction a point is, and how far to its side. */
export function alongDoor(p: { x: number; z: number }, angle: number) {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  return { forward: p.x * dx + p.z * dz, lateral: -p.x * dz + p.z * dx, dx, dz };
}

/** The thickness of the rotunda's wall at a doorway: the door is this deep, then the hallway widens. */
const DOORWAY_DEPTH = 0.4;

/**
 * Upstairs, in a game's doorway or its hallway: keeps the visitor between its walls (as wide as the door in the
 * doorway, as wide as the hallway beyond) and short of its far end, and says so. False anywhere else.
 */
export function hallwayClamp(p: { x: number; z: number }): boolean {
  for (const room of GALLERY_ROOMS) {
    const { forward, lateral, dx, dz } = alongDoor(p, room.angle);
    const door = GALLERY.doorW / 2 - PLAYER_RADIUS + 0.05;
    if (forward <= 0 || Math.abs(lateral) >= door + 0.25) {
      // Already past the doorway, in the wider hallway?
      if (!(forward > R + DOORWAY_DEPTH && Math.abs(lateral) < GALLERY.hallW / 2 + 0.25)) continue;
    }
    const inHall = forward > R + DOORWAY_DEPTH;
    const side = inHall ? GALLERY.hallW / 2 - PLAYER_RADIUS : door;
    const l = Math.min(side, Math.max(-side, lateral));
    // Coming back from the hallway into the doorway, the door's frame stops a visitor walking along a wall.
    const f = Math.min(forward, R + GALLERY.hall - 0.4);
    const back = !inHall || Math.abs(lateral) <= door ? f : Math.max(f, R + DOORWAY_DEPTH + PLAYER_RADIUS);
    p.x = dx * back - dz * l;
    p.z = dz * back + dx * l;
    return true;
  }
  return false;
}

/** Upstairs, at the far end of a game's hallway: the room it leads to. */
export function hallwayEnd(p: { x: number; z: number }): GalleryRoom | null {
  for (const room of GALLERY_ROOMS) {
    const { forward, lateral } = alongDoor(p, room.angle);
    if (forward > R + GALLERY.hall - 1.6 && Math.abs(lateral) < GALLERY.hallW / 2) return room;
  }
  return null;
}

/** Where a visitor coming out of a room of the gallery stands: on the balcony, in front of its door, facing the centre. */
export function balconySpawn(room: GalleryRoom) {
  const distance = R - 1.05;
  const dx = Math.cos(room.angle);
  const dz = Math.sin(room.angle);
  return { x: dx * distance, z: dz * distance, yaw: Math.atan2(dx, dz), y: GALLERY.floor };
}
