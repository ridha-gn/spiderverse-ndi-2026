// « Cyber Escape Challenge », the security room of the Archives: the room the player stands in during
// the mission. Each of its objects hides one of the six locks (the PC opens the portal, the drawer
// holds the intercepted message, and so on). Plain data and plain functions, no drawing here:
// the picture is _components/Salle.tsx. No answer either, like everything in _lib except answers.ts.

import { LOCK_IDS, reachable, type LockId, type Progress } from "./mission";

export const ROOM_NAME = "Cyber Escape Challenge";

/** Where an object sits on the picture, in the picture's own units (800 × 450, y downwards). */
export type Spot = { x: number; y: number; w: number; h: number };

export type RoomObject = {
  lock: LockId;
  /** What the object is, as the player reads it. */
  name: string;
  /** What the player does with it, in a few words. */
  action: string;
  spot: Spot;
};

export const ROOM_SIZE = { w: 800, h: 450 } as const;

/** One object per lock, in the order of the locks. */
export const ROOM_OBJECTS: readonly RoomObject[] = [
  { lock: "web", name: "Le poste de garde", action: "Allumer l’ordinateur", spot: { x: 352, y: 150, w: 150, h: 130 } },
  { lock: "crypto", name: "Le tiroir du bureau", action: "Ouvrir le tiroir", spot: { x: 372, y: 312, w: 116, h: 66 } },
  { lock: "traces", name: "La brique descellée", action: "Retirer la brique", spot: { x: 178, y: 150, w: 132, h: 110 } },
  { lock: "reseau", name: "La baie des serveurs", action: "Inspecter le pare-feu", spot: { x: 30, y: 84, w: 124, h: 290 } },
  { lock: "reverse", name: "L’ordinateur portable", action: "Lire le programme", spot: { x: 510, y: 222, w: 96, h: 74 } },
  { lock: "pwn", name: "La porte de sortie", action: "Passer le badge", spot: { x: 628, y: 76, w: 150, h: 304 } },
];

/** Shut: not yet reachable; next: the one to open now (or reachable again); open: solved. */
export type ObjectState = "shut" | "next" | "open";

export function objectState(progress: Progress, lock: LockId): ObjectState {
  if (progress.solved.includes(lock)) return "open";
  return reachable(progress, lock) ? "next" : "shut";
}

/**
 * The Oblivion meter: how much of the museum's memory is still fading, in percent. Atmosphere only:
 * it goes down with every lock opened and never makes the player lose.
 */
export function oblivion(progress: Progress): number {
  const open = LOCK_IDS.filter((id) => progress.solved.includes(id)).length;
  return Math.round(100 - (open * 100) / LOCK_IDS.length);
}

/** The exit door opens once the six locks are. */
export const doorOpen = (progress: Progress) => LOCK_IDS.every((id) => progress.solved.includes(id));
