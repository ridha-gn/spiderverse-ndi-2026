// The museum's floor plan as plain numbers: how big the rotunda and the rooms
// are, where each door and each display case stands, and the shape of the
// podium in the middle of the rotunda (a round platform reached by one flight
// of stairs). No 3D and no browser here: the real building (world.ts), the
// miniature in the portal (miniature.ts) and the tests all read the same plan.
//
// Units are metres. x and z are the floor; the rotunda's centre is (0, 0).

export const PLAYER_RADIUS = 0.42;

// ---- The rotunda and its doorways -----------------------------------------
export const R = 15; // wall radius: the rotunda is 30 m across
export const H = 11; // wall height, the dome starts here (tall enough for the « Galerie haute » balcony, 4 m up)
export const DOOR_W = 2.6;
export const DOOR_H = 3.4;
export const LANE = 3.6; // depth of the doorway passages

/** The ring of pale stone columns, 2.8 m in front of the wall (the balcony's edge is just behind them). */
export const COLUMN_RING = R - 2.8;

/** Arriving in the museum: between two columns, facing the podium's stairs and the portal above them. */
export const ARRIVAL = { x: 0, z: COLUMN_RING, yaw: 0 } as const;

/** Direction of a door seen from the centre; the first room is straight ahead (towards -z). */
export const doorAngle = (index: number, count: number) => -Math.PI / 2 + (index * Math.PI * 2) / count;

// ---- An exhibition room ----------------------------------------------------
export const ROOM_W = 14;
export const ROOM_D = 23;
export const ROOM_H = 5.6;

export type Slot<T> = { exhibit: T; x: number; z: number; rotation: number };

/**
 * Where each display case stands in its room (the entrance is at z = 0, the room runs towards -z):
 * real exhibits line both walls in date order, the souvenirs wait side by side at the far end.
 */
export function roomSlots<T extends { kind: "reel" | "futur"; year: number }>(exhibits: readonly T[]): Slot<T>[] {
  const reels = exhibits.filter((e) => e.kind === "reel").sort((a, b) => a.year - b.year);
  const futurs = exhibits.filter((e) => e.kind === "futur").sort((a, b) => a.year - b.year);
  return [
    ...reels.map((exhibit, index) => {
      const left = index % 2 === 0;
      return { exhibit, x: left ? -4.3 : 4.3, z: -5 - index * 2.9, rotation: left ? Math.PI / 2 : -Math.PI / 2 };
    }),
    ...futurs.map((exhibit, index) => ({ exhibit, x: (index - (futurs.length - 1) / 2) * 4.6, z: -ROOM_D + 2.6, rotation: 0 })),
  ];
}

// ---- The podium: a round platform and the stairs that lead to it ------------
export const PODIUM = {
  /** Radius of the platform, and how high it stands above the rotunda's floor. */
  radius: 4,
  height: 1.32,
  /** Eight rises of 16.5 cm: seven steps, the eighth rise arrives on the platform. */
  steps: 8,
  rise: 0.165,
  tread: 0.34,
  /** The flight runs along +z (towards the entrance) and is 3.2 m wide. */
  stairHalf: 1.6,
  /** Radius of the balustrade around the platform, and how thick it is on each side. */
  rail: 3.85,
  railHalf: 0.12,
  /** Thickness of the walls on both sides of the stairs. */
  cheek: 0.35,
} as const;

/** Where the first step begins, measured from the centre. */
export const STAIR_FOOT = PODIUM.radius + (PODIUM.steps - 1) * PODIUM.tread;

/** Height of the floor under a point of the rotunda: 0, a step, or the platform. */
export function podiumHeight(x: number, z: number): number {
  if (Math.hypot(x, z) <= PODIUM.radius) return PODIUM.height;
  if (z > 0 && Math.abs(x) <= PODIUM.stairHalf) {
    if (z <= PODIUM.radius) return PODIUM.height; // the landing that joins the stairs to the round platform
    const below = Math.floor((z - PODIUM.radius) / PODIUM.tread) + 1; // 1 = the first step down
    if (below < PODIUM.steps) return PODIUM.height - below * PODIUM.rise;
  }
  return 0;
}

/**
 * The balustrade around the platform: nobody walks through it, from either side.
 * The only way up or down is the flight of stairs.
 */
export function podiumConstrain(p: { x: number; z: number }): void {
  const inner = PODIUM.rail - PODIUM.railHalf - PLAYER_RADIUS;
  const outer = PODIUM.radius + PODIUM.railHalf + PLAYER_RADIUS;
  const distance = Math.hypot(p.x, p.z);
  if (distance <= inner || distance >= outer) return;
  if (p.z > 0 && Math.abs(p.x) < PODIUM.stairHalf) return;
  const to = (distance < PODIUM.rail ? inner : outer) / distance;
  p.x *= to;
  p.z *= to;
}

/** The two walls on the sides of the stairs, as boxes the visitor cannot enter. */
export const STAIR_WALLS = [-1, 1].map((side) => ({
  x0: side < 0 ? -PODIUM.stairHalf - PODIUM.cheek : PODIUM.stairHalf,
  x1: side < 0 ? -PODIUM.stairHalf : PODIUM.stairHalf + PODIUM.cheek,
  z0: 2.8,
  z1: STAIR_FOOT + 0.45,
}));

// ---- The portal and its miniature museum ----------------------------------
export const PORTAL = {
  /** Radius of the great ring, and the height of its centre above the platform. */
  ring: 1.25,
  pivot: 1.75,
  /** Radius of everything the visitor cannot walk through (base and cradle). */
  solid: 1.3,
} as const;

/** The miniature is the real plan, 37 times smaller: it fits inside the great ring. */
export const MINI_SCALE = 1 / 37;

/** Centre of a room in the plan of the whole museum (rotunda at the origin), from its door's direction. */
export function roomCentre(angle: number): { x: number; z: number } {
  const distance = R + LANE + ROOM_D / 2;
  return { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance };
}
