// « Les Archives Oubliées », the round chamber behind the armoured door, as
// plain numbers: its size, the three steps of the platform in its middle,
// where the visitor may walk and where the way out is. No 3D and no browser
// here, so the chamber (archives.ts) and the tests read the same plan.
//
// The chamber is an area of its own, like a room: its centre is (0, 0) and its
// doorway is on the +z side.

import { PLAYER_RADIUS } from "./plan";

export const ARCHIVE = {
  id: "archives",
  name: "Les Archives Oubliées",
  radius: 9.5,
  /** Height of the wall, where the dome starts, and of the top of the dome. */
  wall: 4.4,
  top: 9.2,
  /** The platform: three round steps, from the widest to the highest. */
  steps: [
    { r: 3.6, h: 0.15 },
    { r: 3.0, h: 0.3 },
    { r: 2.4, h: 0.45 },
  ],
  /** The cradle of the core, in the middle of the platform: nobody walks through it. */
  pedestal: 0.95,
  /** Height of the middle of the core. */
  core: 2.55,
  door: { width: 1.3, height: 2.15 },
} as const;

/** Height of the floor: 0 around the platform, then one level per step. */
export function archiveGround(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let height = 0;
  for (const step of ARCHIVE.steps) if (r <= step.r) height = step.h;
  return height;
}

/** Keeps the visitor inside the round wall. */
export function archiveConstrain(p: { x: number; z: number }): void {
  const r = Math.hypot(p.x, p.z);
  const max = ARCHIVE.radius - PLAYER_RADIUS;
  if (r <= max) return;
  p.x *= max / r;
  p.z *= max / r;
}

/** Has the visitor walked into the doorway (on the +z side)? */
export const archiveExit = (x: number, z: number) => z > ARCHIVE.radius - 0.8 && Math.abs(x) < ARCHIVE.door.width / 2;

/** Where the visitor arrives: a few steps inside the doorway, facing the core. */
export const ARCHIVE_SPAWN = { x: 0, z: ARCHIVE.radius - 2.2, yaw: 0 } as const;
