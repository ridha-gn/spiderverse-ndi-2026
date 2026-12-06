// Where the rotunda's columns and furniture stand, as plain numbers: benches
// between the pairs of columns, planters with small trees on both sides of each
// room's doorway, lamp posts along the inlaid lines that lead to the doors, and
// a banner in each room's colour high on the wall. No 3D here: rotunda-decor.ts
// builds it, and the tests check that nothing blocks a doorway, the stairs or
// the way from the arrival to the podium.

import { GALLERY, STAIRS_ANGLE, UPSTAIRS_FEET, angleGap } from "./gallery-plan";
import { COLUMN_RING, DOOR_W, H, PLAYER_RADIUS, R, doorAngle } from "./plan";

/** `below`: only feet lower than that height are stopped (see Collider in world.ts). */
export type Circle = { x: number; z: number; r: number; below?: number };

export type DecorPiece = {
  kind: "bench" | "planter" | "lamp";
  x: number;
  z: number;
  /** Direction from the rotunda's centre to the piece. */
  angle: number;
  /** What the visitor cannot walk through. */
  colliders: Circle[];
};

/** The columns: one pair halfway between two doors, 0.2 rad apart on each side. */
export function columnSpots(roomCount: number): { x: number; z: number; angle: number }[] {
  const step = (Math.PI * 2) / roomCount;
  return Array.from({ length: roomCount }, (_, i) => -Math.PI / 2 + (i + 0.5) * step).flatMap((middle) =>
    [-0.2, 0.2].map((offset) => {
      const angle = middle + offset;
      return { x: Math.cos(angle) * COLUMN_RING, z: Math.sin(angle) * COLUMN_RING, angle };
    }),
  );
}

export const BENCH = { radius: COLUMN_RING - 1.6, length: 2.2, depth: 0.55 } as const;
export const PLANTER = { radius: R - 1.4, side: DOOR_W / 2 + 1.3, size: 0.5 } as const;
export const LAMP = { radius: 9.4, side: DOOR_W / 2 + 0.9, height: 3.4 } as const;
/** The banners hang high on the wall, above the balcony's doors and their signs, under the cornice. */
export const BANNER = { width: 1.5, bottom: 8.7, top: H - 0.35 } as const;

const at = (angle: number, radius: number) => ({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius });

/** A point `side` metres to the side of the line from the centre towards `angle`, `radius` metres out. */
function beside(angle: number, radius: number, side: number) {
  const a = angle + Math.asin(side / radius);
  return { ...at(a, radius), angle: a };
}

/** True when a circle would stand on the balcony's stairs (or right next to them). */
function onStairs(c: Circle): boolean {
  const distance = Math.hypot(c.x, c.z);
  if (distance + c.r < GALLERY.stairsInner - PLAYER_RADIUS * 2) return false;
  const margin = Math.asin(Math.min(1, (c.r + PLAYER_RADIUS * 2) / distance));
  return Math.abs(angleGap(Math.atan2(c.z, c.x), STAIRS_ANGLE)) <= GALLERY.span + margin;
}

export function rotundaDecor(roomCount: number): DecorPiece[] {
  const pieces: DecorPiece[] = [];
  const step = (Math.PI * 2) / roomCount;

  // Benches between the pairs of columns, facing the podium; none where the visitor arrives.
  for (let i = 0; i < roomCount; i += 1) {
    const angle = -Math.PI / 2 + (i + 0.5) * step;
    if (Math.abs(angleGap(angle, STAIRS_ANGLE)) < 0.3) continue;
    const centre = at(angle, BENCH.radius);
    const tx = -Math.sin(angle);
    const tz = Math.cos(angle);
    const r = BENCH.depth / 2 + 0.08;
    const colliders = [-0.75, 0, 0.75].map((along) => ({ x: centre.x + tx * along, z: centre.z + tz * along, r }));
    pieces.push({ kind: "bench", ...centre, angle, colliders });
  }

  for (let i = 0; i < roomCount; i += 1) {
    const door = doorAngle(i, roomCount);
    for (const side of [-1, 1]) {
      // A planter with a small tree on each side of the doorway, unless the balcony's stairs are there.
      const planter = beside(door, PLANTER.radius, side * PLANTER.side);
      const pot = { x: planter.x, z: planter.z, r: PLANTER.size + 0.05 };
      if (!onStairs(pot)) pieces.push({ kind: "planter", x: planter.x, z: planter.z, angle: planter.angle, colliders: [pot] });
      // A lamp post on each side of the inlaid line that leads to the door.
      const lamp = beside(door, LAMP.radius, side * LAMP.side);
      pieces.push({ kind: "lamp", x: lamp.x, z: lamp.z, angle: lamp.angle, colliders: [{ x: lamp.x, z: lamp.z, r: 0.22 }] });
    }
  }
  // All of it stands on the rotunda's floor: someone on the balcony above walks over it.
  for (const piece of pieces) for (const c of piece.colliders) c.below = UPSTAIRS_FEET;
  return pieces;
}
