// The hidden way down from Salle Santé, as plain numbers: where the wall
// opens, where the stairs are, the small maze under the room, where the
// armoured door stands, where the visitor may walk, and where the fluorescent
// clues are painted. No 3D and no browser here, so the room (world.ts), the
// scenery (quest-passage.ts), the marks (fluorescence.ts) and the tests read
// the same plan.
//
// Seen from above (the room's entrance is at z = 0, the room runs towards -z,
// its left wall is at x = -7). Every corridor is 1.7 m wide and 3.24 m below
// the room; ✕ is a dead end, ═ the right way.
//
//   z = -6.5           ✕               ✕
//                      │               │
//   z = -10.5   ✕ ─────┼═══════════════╡  first junction: the right way turns west
//                      ║               ║
//                      ║               ║  foot of the stairs (z = -13.75)
//   z = -15.5   door ══╡               ▒  18 steps down, towards +z
//                      │               ▒
//   z = -19.5          ✕               ▒  the opening in the wall (z = -20.65 to -19.15)
//
//            x = -18.5   x = -13.25    x = -8.25      the room's wall at x = -7
//
// At each of the three junctions, going straight on leads to a dead end: only
// the marks say where to turn. The passage never lies under the room's own
// floor: the floor's height is a function of (x, z) only.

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
  /** The stairwell, between these two x. Every corridor of the maze is as wide. */
  well: { x0: -9.1, x1: -7.4 },
  step: { rise: 0.18, run: 0.3, count: 18 },
  /** From any floor of the passage to its ceiling. */
  height: 2.6,
  /** The armoured door: where it stands (it faces +x, the way the visitor comes), its opening, how deep its frame. */
  door: { x: -18.5, z: -15.5, width: 1.3, height: 2.15, frame: 0.25 },
  /** How far past the open door the visitor can go, and where the tunnel behind it ends in light. */
  beyond: 0.9,
  end: 1.7,
} as const;

/** How far below the room the corridor is, in metres. */
export const PASSAGE_DEPTH = PASSAGE.step.rise * PASSAGE.step.count;
/** Where the stairs reach the corridor. */
export const STAIRS_FOOT = PASSAGE.gap.z1 + PASSAGE.step.run * PASSAGE.step.count;
/** Width of every corridor, and half of it. */
export const CORRIDOR = PASSAGE.well.x1 - PASSAGE.well.x0;
const HALF = CORRIDOR / 2;
const AXIS = (PASSAGE.well.x0 + PASSAGE.well.x1) / 2;

export type Spot = { x: number; z: number };
export type Rect = { x0: number; x1: number; z0: number; z1: number };

/** The middle of each corridor's crossings and ends. */
export const NODES = {
  /** Where the corridor starts, at the foot of the stairs. */
  foot: { x: AXIS, z: STAIRS_FOOT + HALF },
  first: { x: AXIS, z: -10.5 },
  second: { x: -13.25, z: -10.5 },
  third: { x: -13.25, z: -15.5 },
  /** In front of the armoured door. */
  door: { x: PASSAGE.door.x, z: PASSAGE.door.z },
  /** The tunnel behind the door, up to the light. */
  beyond: { x: PASSAGE.door.x - PASSAGE.end + HALF, z: PASSAGE.door.z },
  /** The dead ends. */
  ahead: { x: AXIS, z: -6.5 - HALF },
  west: { x: -17.25 + HALF, z: -10.5 },
  north: { x: -13.25, z: -6.75 - HALF },
  south: { x: -13.25, z: -19.5 + HALF },
} as const satisfies Record<string, Spot>;
export type NodeId = keyof typeof NODES;

/** The corridors of the maze, from node to node (the stairs are not one of them). */
export const CORRIDORS: readonly (readonly [NodeId, NodeId])[] = [
  ["foot", "first"],
  ["first", "ahead"],
  ["first", "second"],
  ["second", "west"],
  ["second", "north"],
  ["second", "third"],
  ["third", "south"],
  ["third", "door"],
  ["door", "beyond"],
];
/** The way that leads to the door, junction after junction. */
export const ROUTE: readonly NodeId[] = ["foot", "first", "second", "third", "door"];
/** The three crossings where the visitor has to choose. */
export const JUNCTIONS: readonly NodeId[] = ["first", "second", "third"];
export const DEAD_ENDS: readonly NodeId[] = ["ahead", "west", "north", "south"];

/** The floor of a corridor: the rectangle between its two nodes, widened to the corridor's width. */
export function corridorRect([a, b]: readonly [NodeId, NodeId], margin = 0): Rect {
  const p = NODES[a];
  const q = NODES[b];
  const reach = HALF - margin;
  return { x0: Math.min(p.x, q.x) - reach, x1: Math.max(p.x, q.x) + reach, z0: Math.min(p.z, q.z) - reach, z1: Math.max(p.z, q.z) + reach };
}
/** The floor of the stairs, from the opening's landing to the corridor. */
export const STAIRS_RECT: Rect = { x0: PASSAGE.well.x0, x1: PASSAGE.well.x1, z0: PASSAGE.gap.z0, z1: STAIRS_FOOT };
export const MAZE_RECTS: Rect[] = CORRIDORS.map((corridor) => corridorRect(corridor));
const inside = (r: Rect, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

/** A piece of wall of the maze, seen from above: from (x0, z0) to (x1, z1), its face turned towards (nx, nz). */
export type WallPiece = { x0: number; z0: number; x1: number; z1: number; nx: number; nz: number };

/**
 * The walls of the maze: every side of a corridor that does not open onto another corridor (or onto
 * the stairs). Pieces on the same line are merged, so no two walls are drawn on top of each other.
 */
export function mazeWalls(): WallPiece[] {
  const open = [...MAZE_RECTS, STAIRS_RECT];
  const lines = new Map<string, { along: "x" | "z"; at: number; nx: number; nz: number; spans: [number, number][] }>();
  const E = 0.01;
  for (const r of MAZE_RECTS) {
    // Each side: the line it lies on, which way it faces (into the corridor), and its extent.
    const sides = [
      { along: "z" as const, at: r.x0, nx: 1, nz: 0, from: r.z0, to: r.z1 },
      { along: "z" as const, at: r.x1, nx: -1, nz: 0, from: r.z0, to: r.z1 },
      { along: "x" as const, at: r.z0, nx: 0, nz: 1, from: r.x0, to: r.x1 },
      { along: "x" as const, at: r.z1, nx: 0, nz: -1, from: r.x0, to: r.x1 },
    ];
    for (const side of sides) {
      // Walk along the side in small steps: a wall where the point just behind it is in no corridor.
      const spans: [number, number][] = [];
      const steps = Math.round((side.to - side.from) / 0.05);
      let start: number | null = null;
      for (let i = 0; i <= steps; i += 1) {
        const t = side.from + ((side.to - side.from) * i) / steps;
        const probe = Math.min(side.to - E, Math.max(side.from + E, t));
        const bx = side.along === "z" ? side.at - side.nx * E : probe;
        const bz = side.along === "z" ? probe : side.at - side.nz * E;
        const solid = !open.some((o) => inside(o, bx, bz));
        if (solid && start === null) start = t;
        if ((!solid || i === steps) && start !== null) {
          const end = solid ? t : side.from + ((side.to - side.from) * (i - 1)) / steps;
          if (end - start > 0.04) spans.push([start, end]);
          start = null;
        }
      }
      const key = `${side.along}:${side.at.toFixed(3)}:${side.nx}:${side.nz}`;
      const line = lines.get(key) ?? { along: side.along, at: side.at, nx: side.nx, nz: side.nz, spans: [] };
      line.spans.push(...spans);
      lines.set(key, line);
    }
  }
  const pieces: WallPiece[] = [];
  for (const line of lines.values()) {
    const spans = line.spans.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const span of spans) {
      const last = merged[merged.length - 1];
      if (last && span[0] <= last[1] + 0.06) last[1] = Math.max(last[1], span[1]);
      else merged.push([...span]);
    }
    for (const [a, b] of merged) {
      if (line.along === "z") pieces.push({ x0: line.at, z0: a, x1: line.at, z1: b, nx: line.nx, nz: line.nz });
      else pieces.push({ x0: a, z0: line.at, x1: b, z1: line.at, nx: line.nx, nz: line.nz });
    }
  }
  return pieces;
}

/** Height of the floor at a point: 0 in the room and on the landing, lower on each step, -3.24 in the maze. */
export function passageGround(x: number, z: number): number {
  if (x > WALL - PASSAGE.thick) return 0;
  if (x < PASSAGE.well.x0) return -PASSAGE_DEPTH;
  if (z <= PASSAGE.gap.z1) return 0;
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

/** 0 in the room, then darker and darker: 0.35 on the landing, 1 in the maze. */
export function passageGloom(x: number, z: number): number {
  if (x > WALL - PASSAGE.thick) return 0;
  return 0.35 + 0.65 * (-passageGround(x, z) / PASSAGE_DEPTH);
}

/** Where a visitor standing against the shut door's frame is. */
export const DOOR_FRONT = PASSAGE.door.x + PASSAGE.door.frame / 2 + PLAYER_RADIUS;

/** Where the visitor may stand: rectangles their centre must stay in. */
export function walkable(panelOpen: boolean, doorOpen: boolean): Rect[] {
  const r = PLAYER_RADIUS;
  const { gap, well, door } = PASSAGE;
  const rects: Rect[] = [
    // The opening and the landing behind it.
    { x0: well.x0 + r, x1: panelOpen ? WALL + r + 0.1 : WALL - PASSAGE.thick - r, z0: gap.z0 + r, z1: gap.z1 - r },
    // The stairs, and on into the first corridor.
    { x0: well.x0 + r, x1: well.x1 - r, z0: gap.z0 + r, z1: NODES.foot.z },
  ];
  for (const corridor of CORRIDORS) {
    if (corridor[0] === "door") continue;
    const rect = corridorRect(corridor, r);
    // The way to the door stops against its frame.
    if (corridor[1] === "door") rect.x0 = DOOR_FRONT;
    rects.push(rect);
  }
  if (doorOpen) {
    // Through the door: narrower than the corridor.
    const half = door.width / 2 - r;
    rects.push({ x0: door.x - PASSAGE.beyond, x1: DOOR_FRONT + 0.4, z0: door.z - half, z1: door.z + half });
  }
  return rects;
}

/**
 * Keeps the visitor inside the passage when that is where they are. `p` is where they try to stand,
 * `room` is the nearest place the room itself would allow. Returns true, and moves `p`, when the
 * passage is the nearer of the two: the visitor is in it, or is walking into its opening.
 * With the panel shut the opening is a wall; with the door shut the corridor ends in front of it.
 */
export function keepInPassage(p: Spot, room: Spot, panelOpen: boolean, doorOpen: boolean): boolean {
  let best = Infinity;
  let bx = p.x;
  let bz = p.z;
  for (const rect of walkable(panelOpen, doorOpen)) {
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

// ---- The fluorescent clues -------------------------------------------------
// Painted with an ink that only shows under ultraviolet light. They follow the right way and nothing
// else: footprints on every step and along the route, a handprint at the mouth of the right corridor
// at each junction, an arrow on the floor where the route turns, a last handprint and a seal at the door.

export type ClueKind = "foot" | "hand" | "arrow" | "seal";
export type Vec = { x: number; y: number; z: number };
export type Clue = {
  kind: ClueKind;
  /** The middle of the mark, a few millimetres off its surface. */
  at: Vec;
  /** The way the surface faces. */
  normal: Vec;
  /** Which way is "up" in the drawing: where the toes, the fingers or the arrow point. */
  up: Vec;
  /** Width and height of the square it is drawn in, in metres. */
  size: number;
  /** Drawn mirrored: a left foot, a left hand. */
  mirror: boolean;
};

const UP: Vec = { x: 0, y: 1, z: 0 };
/** Handprints are pressed at about this height above the floor. */
export const HAND_HEIGHT = 1.35;
/** Footprints: one every this many metres along the route. */
export const STRIDE = 0.6;

const unit = (x: number, z: number) => {
  const length = Math.hypot(x, z) || 1;
  return { x: x / length, z: z / length };
};
/** A handprint on a wall, its fingers leaning a little towards where the visitor should go. */
function hand(x: number, y: number, z: number, nx: number, nz: number, go: { x: number; z: number }, mirror = false): Clue {
  const lean = 0.42; // about 25 degrees
  const along = go.x * -nz + go.z * nx >= 0 ? 1 : -1; // is "go" to the right or the left of the wall, seen from the corridor?
  const sx = -nz * along * Math.sin(lean);
  const sz = nx * along * Math.sin(lean);
  return { kind: "hand", at: { x: x + nx * 0.006, y, z: z + nz * 0.006 }, normal: { x: nx, y: 0, z: nz }, up: { x: sx, y: Math.cos(lean), z: sz }, size: 0.24, mirror };
}
const floorMark = (kind: ClueKind, x: number, y: number, z: number, go: { x: number; z: number }, size: number, mirror = false): Clue => ({
  kind,
  at: { x, y: y + 0.01, z },
  normal: UP,
  up: { x: go.x, y: 0, z: go.z },
  size,
  mirror,
});

export function buildClues(): Clue[] {
  const clues: Clue[] = [];
  const { gap, step, well } = PASSAGE;
  const forward = { x: 0, z: 1 };
  // One footprint on each step, left and right in turn, going down.
  for (let k = 1; k <= step.count; k += 1) {
    const left = k % 2 === 1;
    clues.push(floorMark("foot", AXIS + (left ? 0.14 : -0.14), -k * step.rise, gap.z1 + (k - 0.5) * step.run, forward, 0.26, left));
  }
  // Two handprints on the walls of the stairs, as if someone had steadied themselves going down.
  clues.push(hand(well.x1, -6 * step.rise + HAND_HEIGHT, gap.z1 + 5.5 * step.run, -1, 0, forward));
  clues.push(hand(well.x0, -13 * step.rise + HAND_HEIGHT, gap.z1 + 12.5 * step.run, 1, 0, forward, true));

  // Then footprints along the route, about one stride apart, still left and right in turn.
  const floor = -PASSAGE_DEPTH;
  const path = [{ x: AXIS, z: STAIRS_FOOT }, ...ROUTE.slice(1).map((id) => NODES[id])];
  const last = path.length - 1;
  path[last] = { x: PASSAGE.door.x + 1.0, z: PASSAGE.door.z }; // they stop a step before the door
  let left = false;
  let travelled = STRIDE * 0.75;
  for (let i = 0; i < last; i += 1) {
    const a = path[i];
    const b = path[i + 1];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const go = unit(b.x - a.x, b.z - a.z);
    while (travelled <= length) {
      left = !left;
      const side = left ? -1 : 1; // the visitor's right is (-go.z, go.x)
      const x = a.x + go.x * travelled + -go.z * side * 0.13;
      const z = a.z + go.z * travelled + go.x * side * 0.13;
      clues.push(floorMark("foot", x, floor, z, go, 0.26, left));
      travelled += STRIDE;
    }
    travelled -= length;
  }

  // At each junction: an arrow on the floor where the route turns, and a handprint just inside the right
  // corridor, on its far wall as the visitor arrives, at the height of a hand.
  for (let i = 1; i < ROUTE.length - 1; i += 1) {
    const here = NODES[ROUTE[i]];
    const from = NODES[ROUTE[i - 1]];
    const to = NODES[ROUTE[i + 1]];
    const go = unit(to.x - here.x, to.z - here.z);
    const came = unit(here.x - from.x, here.z - from.z);
    clues.push(floorMark("arrow", here.x + go.x * 0.15, floor, here.z + go.z * 0.15, go, 0.6));
    // The far side of the mouth: the wall of the new corridor on the side the visitor was walking towards.
    const nx = -came.x;
    const nz = -came.z;
    const x = here.x + go.x * (HALF + 0.6) + came.x * HALF;
    const z = here.z + go.z * (HALF + 0.6) + came.z * HALF;
    clues.push(hand(x, floor + HAND_HEIGHT, z, nx, nz, go, i % 2 === 0));
  }

  // At the door: a last handprint on the frame beside the reader, and a seal on the floor in front of it.
  const door = PASSAGE.door;
  const pier = (CORRIDOR - door.width) / 2;
  const toDoor = { x: -1, z: 0 };
  // On the pier across the opening from the reader (the reader is on the visitor's right, towards -z): its fingers lean towards the opening.
  clues.push(hand(door.x + door.frame / 2, floor + HAND_HEIGHT, door.z + door.width / 2 + pier / 2, 1, 0, { x: 0, z: -1 }, true));
  clues.push(floorMark("seal", door.x + 0.75, floor, door.z, toDoor, 0.55));
  return clues;
}

export const CLUES: readonly Clue[] = buildClues();
