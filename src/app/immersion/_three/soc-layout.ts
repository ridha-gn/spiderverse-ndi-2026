// The security room of « Cyber Escape Challenge » as plain numbers: its size, where each object stands,
// what the player bumps into and where they arrive. No 3D here, so the plan can be tested on its own
// (soc-layout.test.ts); soc-room.ts builds the meshes from it, for the museum and for the game's page.
//
// The room is entered from z = 0 (its doorway in the middle of the south wall) and runs to z = -14;
// x runs from -10 (west) to 10 (east). North wall: the archive lockers, the CCTV wall and the exit door.
// Middle: the SOC-01 desk. West: the archive shelves, the forensic station, the whiteboard. East: the
// racks with the firewall, the UPS, the switch, the coffee corner. South wall: three posters.

import { DECOR, DECOR_IDS } from "@/app/cyber-escape/_lib/decor";
import type { CyberLock } from "../_lib/cyber";
import type { Box } from "./walker";

export const SOC = { w: 20, d: 14, h: 3.6 } as const;
export const SOC_BOUNDS: Box = { x0: -SOC.w / 2, x1: SOC.w / 2, z0: -SOC.d, z1: 0 };

/** Where the player arrives on the game's page: by the doorway, facing SOC-01. */
export const SOC_SPAWN = { x: 0, z: -1.6, yaw: 0 } as const;

/** The steel cabinet of the 24 archive lockers on the north wall (centre x = -6.5): its size and how high it stands. */
export const LOCKER_UNIT = { w: 2.8, h: 2.2, d: 0.42, frame: 0.04, bottom: 0.1 } as const;

/** Directions the camera looks at an object from (0 = from +z, π/2 = from +x, -π/2 = from -x, π = from -z). */
const FROM = { south: 0, east: Math.PI / 2, west: -Math.PI / 2, north: Math.PI } as const;

export type Spot = {
  lock: CyberLock;
  /** Centre of the invisible box the player aims at. */
  centre: [number, number, number];
  size: [number, number, number];
  /** For the close-up: how far the camera stands, and from which side. */
  distance: number;
  facing: number;
  elevation?: number;
};

const EQUIPMENT_SPOTS: Spot[] = [
  { lock: "web", centre: [0, 1.15, -9.3], size: [3, 1.1, 1.4], distance: 2.3, facing: FROM.south, elevation: 0.1 },
  { lock: "wall", centre: [-6.5, 1.2, -13.7], size: [3.2, 2.2, 0.6], distance: 2.8, facing: FROM.south },
  { lock: "forensics", centre: [-8.6, 1.0, -6], size: [1.4, 0.8, 2.2], distance: 1.7, facing: FROM.east, elevation: 0.35 },
  { lock: "network", centre: [9.0, 1.15, -8.25], size: [1.4, 2.3, 2.7], distance: 2.6, facing: FROM.west },
  { lock: "door", centre: [6.8, 1.25, -13.7], size: [2.6, 2.5, 0.6], distance: 2.6, facing: FROM.south },
];

const DECOR_SPOTS: Record<(typeof DECOR_IDS)[number], Omit<Spot, "lock">> = {
  cctv: { centre: [0, 1.9, -13.75], size: [6.2, 2.7, 0.5], distance: 4.2, facing: FROM.south },
  clock: { centre: [-6.5, 3.1, -13.75], size: [1.4, 0.6, 0.5], distance: 2.2, facing: FROM.south, elevation: -0.2 },
  whiteboard: { centre: [-9.75, 1.75, -2.8], size: [0.5, 1.5, 2.4], distance: 2.3, facing: FROM.east },
  shelves: { centre: [-9.45, 1.2, -10.5], size: [1.1, 2.4, 3.8], distance: 2.8, facing: FROM.east },
  // One counter, two things to use: the machine at its south end, the snacks at its north end.
  coffee: { centre: [9.35, 1.0, -2.35], size: [1.3, 1.0, 1.3], distance: 1.9, facing: FROM.west },
  snacks: { centre: [9.35, 1.0, -1.3], size: [1.3, 1.0, 0.6], distance: 1.6, facing: FROM.west },
  ups: { centre: [9.4, 0.6, -5.6], size: [1.0, 1.2, 0.9], distance: 1.9, facing: FROM.west, elevation: 0.3 },
  switch: { centre: [9.75, 2.0, -4.2], size: [0.5, 0.6, 1.1], distance: 1.7, facing: FROM.west, elevation: -0.1 },
  cables: { centre: [4.7, 0.12, -8.8], size: [5.2, 0.3, 1.2], distance: 2.4, facing: FROM.south, elevation: 0.7 },
  "poster-passwords": { centre: [-7, 1.7, -0.2], size: [1.2, 1.6, 0.4], distance: 2, facing: FROM.north },
  "poster-phishing": { centre: [-4, 1.7, -0.2], size: [1.2, 1.6, 0.4], distance: 2, facing: FROM.north },
  "poster-updates": { centre: [4.5, 1.7, -0.2], size: [1.2, 1.6, 0.4], distance: 2, facing: FROM.north },
  balcony: { centre: [1.9, 1.9, -0.2], size: [0.9, 0.5, 0.4], distance: 1.6, facing: FROM.north },
};

/** Everything that can be used, in the museum (with the way back to the balcony) or on the game's page. */
export function socSpots(museum: boolean): Spot[] {
  const decor = DECOR_IDS.filter((id) => museum || !DECOR[id].museumOnly).map((id): Spot => ({ lock: `decor-${id}`, ...DECOR_SPOTS[id] }));
  return [...EQUIPMENT_SPOTS, ...decor];
}

/** What the player cannot walk through (the walls are SOC_BOUNDS). */
export const SOC_COLLIDERS: Box[] = [
  { x0: -1.6, x1: 1.6, z0: -9.9, z1: -8.3 }, // SOC-01 desk and its chair
  { x0: -9.2, x1: -8.0, z0: -7.1, z1: -4.9 }, // forensic station
  { x0: -10, x1: -8.9, z0: -12.4, z1: -8.6 }, // archive shelves
  { x0: 8.6, x1: 10, z0: -9.6, z1: -6.9 }, // racks
  { x0: 8.9, x1: 10, z0: -6.1, z1: -5.1 }, // UPS
  { x0: 8.8, x1: 10, z0: -3, z1: -1 }, // coffee corner
  { x0: -8.4, x1: -4.6, z0: -14, z1: -13.45 }, // archive lockers
  { x0: -3.2, x1: 3.2, z0: -14, z1: -13.8 }, // CCTV wall
  { x0: 5.4, x1: 8.2, z0: -14, z1: -13.75 }, // exit door and keypad
];
