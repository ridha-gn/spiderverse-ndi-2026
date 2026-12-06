// The reception hall, where every immersive visit starts, as plain numbers: its
// size, where the desk and the furniture stand, where the visitor may walk and
// where the doors to the rotunda are. No 3D and no browser here, so the hall
// (reception.ts) and the tests read the same plan.
//
// The hall is an area of its own, like a room: its centre is (0, 0). The visitor
// comes in from the street side (+z) and walks towards the rotunda (−z); the
// desk is on their right.

import { PLAYER_RADIUS } from "./plan";

export const RECEPTION = {
  id: "accueil",
  name: "Accueil",
  width: 14,
  depth: 18,
  height: 5.2,
  /** The glass doors to the rotunda, in the far wall, and the short passage behind them. */
  door: { width: 3, height: 3.1, lane: 1.7 },
  /** The street doors, behind the visitor: scenery, they do not open. */
  street: { width: 3.8, height: 3 },
  /** The desk: a counter along the visitor's path, and two returns that join it to the wall. */
  desk: { x0: 2.7, x1: 3.7, z0: -2, z1: 2, height: 1.08, wing: 0.7 },
  /** Where the receptionist stands, behind the counter... */
  host: { x: 4.4, z: 0 },
  /** ... where a visitor stands to talk to them... */
  guest: { x: 1.85, z: 0 },
  /** ... and the badge reader, on the counter between the two. */
  scanner: { x: 3.02, z: 0.85 },
  /** The carpet that leads from the street doors to the rotunda's. */
  runner: 2.4,
} as const;

const HALF_W = RECEPTION.width / 2;
const HALF_D = RECEPTION.depth / 2;

/**
 * The badge reader: a slim glass totem standing on the counter, its reading window turned towards the
 * visitor (-x) and tilted back a little. A ring of light climbs it while it reads.
 */
export const TOTEM = {
  /** Across the counter (z), through it (x), and its height above the counter's top. */
  width: 0.2,
  depth: 0.1,
  height: 0.46,
  /** The reading window on its face: the height of its middle, its size (w across, h up), how far it leans back (radians). */
  window: { y: 0.3, w: 0.16, h: 0.12, tilt: 0.28 },
} as const;

/**
 * « 2006 – 2046 » on the wall behind the receptionist: an arc of light, a point every five years. The yellow
 * point, with « aujourd’hui » under its year, sits on `today`: the arc's last year, 2046, so the whole arc
 * before it reads as the past.
 */
export const TIMELINE = {
  first: 2006,
  today: 2046,
  last: 2046,
  step: 5,
  /** Half its width (along z), the height of its two ends, and how much higher its top is. */
  half: 2.5,
  base: 1.75,
  rise: 2.6,
  /** The year written beside each point, towards the inside of the arc: how far, and half the width of its sign (the digits fill about a quarter of it). */
  inset: 0.3,
  label: 0.55,
} as const;

/** Where the yellow point sits along the arc, from 0 (its first year) to 1 (its last). */
export const TIMELINE_TODAY_T = (TIMELINE.today - TIMELINE.first) / (TIMELINE.last - TIMELINE.first);

/** A point of the arc, from its first year (t = 0, the visitor's left as they face the wall) to its last (t = 1). */
export function timelinePoint(t: number): { z: number; y: number } {
  const angle = Math.PI * t;
  return { z: -TIMELINE.half * Math.cos(angle), y: TIMELINE.base + TIMELINE.rise * Math.sin(angle) };
}

export type TimelineNode = { year: number; z: number; y: number; imagined: boolean; today: boolean };

/** One point every five years, where it sits on the arc, and whether it is still to come. */
export function timelineNodes(): TimelineNode[] {
  const nodes: TimelineNode[] = [];
  for (let year: number = TIMELINE.first; year <= TIMELINE.last; year += TIMELINE.step) {
    const { z, y } = timelinePoint((year - TIMELINE.first) / (TIMELINE.last - TIMELINE.first));
    nodes.push({ year, z, y, imagined: year > TIMELINE.today, today: year === TIMELINE.today });
  }
  return nodes;
}

/**
 * The check-in's choices, drawn in the air between the visitor (standing at `RECEPTION.guest`, facing the
 * desk) and the counter: glass panels stacked from the top, low enough that the receptionist's face stays
 * visible above them, and the field (a name, a visitor ID) above the choices while one is asked for.
 * `x` is how far into the hall they float (0.7 m in front of the visitor), `y` the middle of the top panel.
 */
export const DIALOGUE = {
  x: 2.55,
  y: 1.52,
  z: 0,
  spacing: 0.1,
  width: 0.46,
  height: 0.08,
  field: { width: 0.46, height: 0.17 },
  /** How far the visitor looks down at them (radians). */
  pitch: -0.22,
} as const;

/** Where each of `count` choice panels floats, the first at the top. */
export function dialogueSlots(count: number): { x: number; y: number; z: number }[] {
  return Array.from({ length: count }, (_, i) => ({ x: DIALOGUE.x, y: DIALOGUE.y - i * DIALOGUE.spacing, z: DIALOGUE.z }));
}

/** The middle of the field panel: its bottom edge one spacing above the top choice's bottom edge. */
export function dialogueField(): { x: number; y: number; z: number } {
  return { x: DIALOGUE.x, y: DIALOGUE.y + DIALOGUE.spacing - DIALOGUE.height / 2 + DIALOGUE.field.height / 2, z: DIALOGUE.z };
}

type Box = { x0: number; x1: number; z0: number; z1: number };

/** What stands on the floor and cannot be walked through. The scenery is built from the same list. */
export const RECEPTION_FURNITURE = {
  counter: { x0: RECEPTION.desk.x0, x1: RECEPTION.desk.x1, z0: RECEPTION.desk.z0, z1: RECEPTION.desk.z1 } as Box,
  wings: [
    { x0: RECEPTION.desk.x1, x1: HALF_W, z0: RECEPTION.desk.z0, z1: RECEPTION.desk.z0 + RECEPTION.desk.wing },
    { x0: RECEPTION.desk.x1, x1: HALF_W, z0: RECEPTION.desk.z1 - RECEPTION.desk.wing, z1: RECEPTION.desk.z1 },
  ] as Box[],
  bench: { x0: -HALF_W + 0.25, x1: -HALF_W + 0.95, z0: -1.9, z1: 1.9 } as Box,
  /** Two short rope barriers that guide visitors to the middle of the doors. */
  ropes: [
    { x0: -3.6, x1: -1.9, z0: -6.1, z1: -5.9 },
    { x0: 1.9, x1: 3.6, z0: -6.1, z1: -5.9 },
  ] as Box[],
  /** A plant in each corner. */
  plants: [
    { x: -HALF_W + 0.8, z: HALF_D - 0.8 },
    { x: HALF_W - 0.8, z: HALF_D - 0.8 },
    { x: -HALF_W + 0.8, z: -HALF_D + 0.8 },
    { x: HALF_W - 0.8, z: -HALF_D + 0.8 },
  ],
} as const;

/** A plant fills its corner up to the two walls, so that nobody is squeezed between the pot and a wall. */
const corner = (plant: { x: number; z: number }): Box => ({
  x0: plant.x < 0 ? -HALF_W : plant.x - 0.45,
  x1: plant.x < 0 ? plant.x + 0.45 : HALF_W,
  z0: plant.z < 0 ? -HALF_D : plant.z - 0.45,
  z1: plant.z < 0 ? plant.z + 0.45 : HALF_D,
});

export const RECEPTION_COLLIDERS: Box[] = [
  RECEPTION_FURNITURE.counter,
  ...RECEPTION_FURNITURE.wings,
  RECEPTION_FURNITURE.bench,
  ...RECEPTION_FURNITURE.ropes,
  ...RECEPTION_FURNITURE.plants.map(corner),
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Half of the doorway a visitor's body fits through. */
const DOOR_HALF = RECEPTION.door.width / 2 - PLAYER_RADIUS;

/**
 * Keeps the visitor inside the hall. With the doors open, the middle of the far wall lets
 * them through into the short passage that leads to the rotunda.
 */
export function receptionConstrain(p: { x: number; z: number }, doorsOpen: boolean): void {
  const wall = -HALF_D + PLAYER_RADIUS;
  const through = doorsOpen && Math.abs(p.x) <= DOOR_HALF + 0.1;
  p.z = clamp(p.z, through ? -(HALF_D + RECEPTION.door.lane) : wall, HALF_D - PLAYER_RADIUS);
  const reach = p.z < wall ? DOOR_HALF : HALF_W - PLAYER_RADIUS;
  p.x = clamp(p.x, -reach, reach);
}

/** Has the visitor walked through the doors, into the passage? */
export const receptionExit = (x: number, z: number) => z < -HALF_D - 0.7 && Math.abs(x) < RECEPTION.door.width / 2;

/** The doors slide open for a visitor who comes close to them. */
export const nearReceptionDoors = (x: number, z: number) => Math.hypot(x, z + HALF_D) < 4.6;

/** The receptionist greets a visitor who has walked a few steps into the hall, towards the desk. */
export const hostGreets = (x: number, z: number) => Math.hypot(x - RECEPTION.host.x, z - RECEPTION.host.z) < 6;

/** Right against the doors to the rotunda: where a visitor without a badge is told why they stay shut. */
export const atReceptionDoors = (x: number, z: number) => z < -HALF_D + 1.2 && Math.abs(x) < RECEPTION.door.width / 2 + 0.5;

/** Height of the ceiling: lower under the lintel and in the passage. */
export const receptionCeiling = (z: number) => (z < -HALF_D + 0.3 ? RECEPTION.door.height : RECEPTION.height);

/** Where the visitor arrives: just inside the street doors, facing the hall. */
export const RECEPTION_SPAWN = { x: 0, z: HALF_D - 2.4, yaw: 0 } as const;
