// The hidden way down from Salle Santé, as plain numbers: where the wall
// opens, where the stairs are, how deep they go, where the armoured door
// stands, and where the visitor may walk. No 3D and no browser here, so the
// room (world.ts), the scenery (quest-passage.ts) and the tests read the same
// plan.
//
// Seen from above (the room's entrance is at z = 0, the room runs towards -z,
// its left wall is at x = -7):
//
//   room │ wall │ passage
//        │      │
//        │  ┌───┤  z = -8      the armoured door (faces the stairs)
//        │  │   │              the corridor, 3.24 m below the room
//        │  │   │  z = -13.75  foot of the stairs
//        │  │ ▒ │              18 steps down, towards +z
//        │  │ ▒ │  z = -19.15  top of the stairs
//    ════╡      │              the opening in the wall, and the landing behind it
//        │  └───┤  z = -20.65
//
// The passage never lies under the room's own floor: the floor's height is a
// function of (x, z) only, so two floors cannot be one above the other.

import { PLAYER_RADIUS, ROOM_W } from "./plan";

const WALL = -ROOM_W / 2;

export const PASSAGE = {
  /** The room that hides it. */
  room: "sante",
  /** The room's left wall, and how thick it is. */
  wall: WALL,
  thick: 0.2,
  /** The opening in the wall: from z0 to z1, up to height h. */
  gap: { z0: -20.65, z1: -19.15, h: 2.2 },
  /** The stairwell and the corridor, between these two x. */
  well: { x0: -9.1, x1: -7.4 },
  step: { rise: 0.18, run: 0.3, count: 18 },
  /** From any floor of the passage to its ceiling. */
  height: 2.6,
  /** The armoured door: where it stands, how wide and how tall its opening is, how deep its frame. */
  door: { z: -8, width: 1.3, height: 2.15, frame: 0.25 },
  /** How far past the open door the visitor can go. */
  beyond: 0.9,
} as const;

/** How far below the room the corridor is, in metres. */
export const PASSAGE_DEPTH = PASSAGE.step.rise * PASSAGE.step.count;
/** Where the stairs reach the corridor. */
export const STAIRS_FOOT = PASSAGE.gap.z1 + PASSAGE.step.run * PASSAGE.step.count;

/** Height of the floor at a point: 0 in the room and on the landing, lower on each step, -3.24 in the corridor. */
export function passageGround(x: number, z: number): number {
  if (x > WALL - PASSAGE.thick || z <= PASSAGE.gap.z1) return 0;
  const steps = Math.min(PASSAGE.step.count, Math.floor((z - PASSAGE.gap.z1) / PASSAGE.step.run) + 1);
  return -steps * PASSAGE.step.rise;
}

/** Height of the ceiling above a point of the passage, or null in the room (which has its own). */
export function passageCeiling(x: number, z: number): number | null {
  if (x > WALL + PLAYER_RADIUS - 0.02) return null;
  if (x > WALL - PASSAGE.thick) return PASSAGE.gap.h;
  return passageGround(x, z) + PASSAGE.height;
}

/** Is this point behind the room's wall (in the opening or further)? */
export const inPassage = (x: number) => x < WALL + PLAYER_RADIUS - 0.02;

/** 0 in the room, then darker and darker: 0.35 on the landing, 1 in the corridor. */
export function passageGloom(x: number, z: number): number {
  if (x > WALL - PASSAGE.thick) return 0;
  return 0.35 + 0.65 * (-passageGround(x, z) / PASSAGE_DEPTH);
}

type Spot = { x: number; z: number };
type Rect = { x0: number; x1: number; z0: number; z1: number };

/**
 * Keeps the visitor inside the passage when that is where they are. `p` is where they try to stand,
 * `room` is the nearest place the room itself would allow. Returns true, and moves `p`, when the
 * passage is the nearer of the two: the visitor is in it, or is walking into its opening.
 * With the panel shut the opening is a wall; with the door shut the corridor ends in front of it.
 */
export function keepInPassage(p: Spot, room: Spot, panelOpen: boolean, doorOpen: boolean): boolean {
  const r = PLAYER_RADIUS;
  const { gap, well, door } = PASSAGE;
  const front = door.z - door.frame / 2 - r; // standing against the door's frame
  const rects: Rect[] = [
    // The opening and the landing behind it.
    { x0: well.x0 + r, x1: panelOpen ? WALL + r + 0.1 : WALL - PASSAGE.thick - r, z0: gap.z0 + r, z1: gap.z1 - r },
    // The stairs and the corridor.
    { x0: well.x0 + r, x1: well.x1 - r, z0: gap.z0 + r, z1: front },
  ];
  if (doorOpen) {
    // Through the door: narrower than the corridor.
    const centre = (well.x0 + well.x1) / 2;
    const half = door.width / 2 - r;
    rects.push({ x0: centre - half, x1: centre + half, z0: front - 0.4, z1: door.z + PASSAGE.beyond });
  }
  let best = Infinity;
  let bx = p.x;
  let bz = p.z;
  for (const rect of rects) {
    const x = Math.min(rect.x1, Math.max(rect.x0, p.x));
    const z = Math.min(rect.z1, Math.max(rect.z0, p.z));
    const distance = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (distance < best) {
      best = distance;
      bx = x;
      bz = z;
    }
  }
  if (best >= (p.x - room.x) ** 2 + (p.z - room.z) ** 2) return false;
  p.x = bx;
  p.z = bz;
  return true;
}
