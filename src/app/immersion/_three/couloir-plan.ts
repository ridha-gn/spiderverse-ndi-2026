// « Le couloir sombre »: the hidden way behind the exit door of the security room (museum only), as plain
// numbers. No 3D here: couloir.ts builds it, and couloir-plan.test.ts checks the way through it.
//
// Once the Cyber Escape mission is done and the exit door is open, the guard hands the visitor night-vision
// glasses (guard-plan.ts). Behind the door: a corridor in the dark that only the glasses light up. Halfway along,
// a key hangs on the left wall; at the end, stairs go up to a landing, and in the landing's ceiling a hatch opens
// with that key, into the room of « Le Mur de l'Oubli » (its floor hatch, locked from above, hatch.ts).
// The passage is remembered for the visit only (in memory, nothing stored).
//
// The corridor is an area of its own, like a room: entered from z = 0 (the exit door) and running towards -z.

import { PLAYER_RADIUS } from "./plan";
import type { Target } from "./world";

export const COULOIR = {
  id: "couloir-garde",
  name: "Le couloir sombre",
  /** Width of the corridor, and the security door at its start. */
  w: 2.4,
  door: { w: 1.1, h: 2.2 },
  /** Height of the corridor's ceiling, before the stairs. */
  low: 2.8,
  /** The stairs: from `from` to `to` (z), up `rise` metres in `steps` steps. */
  stairs: { from: -10.5, to: -13.5, rise: 2.4, steps: 10 },
  /** The landing at the top of the stairs ends at this wall. */
  end: -16,
  /** Above the stairs and the landing: the ceiling is this high over the landing's floor. */
  headroom: 2.3,
  /** The hatch in the landing's ceiling (centre, and the side of its square opening), by the end wall. */
  hatch: { x: 0, z: -15.3, size: 1.1 },
  /** The ladder up to it, fixed to the landing's end wall. */
  ladder: { w: 0.5, rungs: 7 },
  /** The key, hanging on its hook on the left wall, halfway down the corridor. */
  key: { x: -2.4 / 2 + 0.03, y: 1.45, z: -5.5 },
  /** The glowing marks on the floor that show the way (seen with the glasses): one every `every` metres. */
  marks: { every: 1.6, from: -1.6, to: -10 },
} as const;

/** The floor of the landing, and the ceiling there. */
export const LANDING = COULOIR.stairs.rise;
export const TOP = LANDING + COULOIR.headroom;

const STEP_RUN = (COULOIR.stairs.from - COULOIR.stairs.to) / COULOIR.stairs.steps;
const STEP_RISE = COULOIR.stairs.rise / COULOIR.stairs.steps;
export const STAIRS = { run: STEP_RUN, rise: STEP_RISE } as const;

/** Height of the floor: 0 in the corridor, one level per step, then the landing. */
export function couloirGround(_x: number, z: number): number {
  const { from, to, steps } = COULOIR.stairs;
  if (z >= from) return 0;
  if (z <= to) return LANDING;
  return Math.min(steps, Math.ceil((from - z) / STEP_RUN - 1e-9)) * STEP_RISE;
}

/** Height of the ceiling: low in the corridor, high over the stairs and the landing; the doorway's top in it. */
export function couloirCeiling(x: number, z: number): number {
  if (z > -0.3) return COULOIR.door.h;
  return z >= COULOIR.stairs.from ? COULOIR.low : TOP;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Keeps the visitor between the walls, out through the doorway only. */
export function couloirConstrain(p: { x: number; z: number }): void {
  const inDoorway = Math.abs(p.x) < COULOIR.door.w / 2 - PLAYER_RADIUS + 0.1;
  p.x = clamp(p.x, -COULOIR.w / 2 + PLAYER_RADIUS, COULOIR.w / 2 - PLAYER_RADIUS);
  p.z = clamp(p.z, COULOIR.end + PLAYER_RADIUS, inDoorway ? 0.2 : -PLAYER_RADIUS - 0.2);
}

/** Has the visitor walked back into the doorway, to the security room? */
export const couloirExit = (x: number, z: number) => z > -0.35 && Math.abs(x) < COULOIR.door.w / 2;

/** Where the visitor arrives: from the security room just inside the door, facing the corridor; from above on the landing, beside the hatch, facing the stairs. */
export function couloirSpawn(from?: string): { x: number; z: number; yaw: number; y?: number } {
  if (from === "galerie-mur") return { x: 0, z: COULOIR.hatch.z + 0.75, yaw: Math.PI, y: LANDING };
  return { x: 0, z: -1.2, yaw: 0 };
}

/** The glowing marks on the floor, down the corridor (z of each). */
export function couloirMarks(): number[] {
  const marks: number[] = [];
  for (let z = COULOIR.marks.from; z >= COULOIR.marks.to - 1e-9; z -= COULOIR.marks.every) marks.push(Math.round(z * 100) / 100);
  return marks;
}

// ---- The passage, for the visit -------------------------------------------------------------

export type Passage = {
  /** The guard gave the visitor the night-vision glasses. */
  glasses: boolean;
  /** They wear them (G). */
  wearing: boolean;
  /** They took the key from the corridor's wall. */
  key: boolean;
  /** The hatch is open (from below, with the key): it stays open for the visit. */
  hatchOpen: boolean;
};

export const newPassage = (): Passage => ({ glasses: false, wearing: false, key: false, hatchOpen: false });

/** The guard's glasses, taken from his hand: in the visitor's pocket (they put them on with G). */
export const takeGlasses = (p: Passage): Passage => (p.glasses ? p : { ...p, glasses: true });

/** On, or off again (only once they have them). */
export const toggleGlasses = (p: Passage): Passage => (p.glasses ? { ...p, wearing: !p.wearing } : p);

export const takeKey = (p: Passage): Passage => (p.key ? p : { ...p, key: true });

/** The hatch, tried from below: locked without the key, opened with it. */
export function tryHatchBelow(p: Passage): { passage: Passage; result: "locked" | "opened" | "open" } {
  if (p.hatchOpen) return { passage: p, result: "open" };
  if (!p.key) return { passage: p, result: "locked" };
  return { passage: { ...p, hatchOpen: true }, result: "opened" };
}

/** The locks and objects of the passage, as the visitor points at them (couloir.ts, hatch.ts). */
type Lock = Extract<Target, { kind: "verrou" }>;
export const KEY_TARGET: Lock = { kind: "verrou", lock: "couloir-key", name: "La clé de la trappe", verb: "Prendre" };
export const HATCH_BELOW_TARGET: Lock = { kind: "verrou", lock: "couloir-hatch", name: "La trappe du plafond", verb: "Ouvrir" };
export const HATCH_ABOVE_TARGET: Lock = { kind: "verrou", lock: "mur-hatch", name: "Une trappe dans le sol", verb: "Ouvrir" };
/** The ways through, once open. */
export const TO_COULOIR: Target = { kind: "exit", name: "Le couloir sombre", to: COULOIR.id };
export const TO_MUR: Target = { kind: "exit", name: "Le Mur de l’Oubli", to: "galerie-mur" };

/** The floor hatch of « Le Mur de l'Oubli »: in the far-left corner of the room, by the panelling and the screen. */
export const MUR_HATCH = { x: -6.6, z: -18.6, size: 1.1 } as const;

/** Open, the hatch's hole cannot be walked over: a circle around it (the lid stands up at its far side). */
export const HATCH_HOLE = 0.8;

/**
 * Arriving in that room up through the hatch: beside it, facing the middle of the room. (The view's yaw: 0 looks
 * towards -z, and a direction (dx, dz) is looked along with the yaw atan2(-dx, -dz).)
 */
export const MUR_FROM_COULOIR = { x: MUR_HATCH.x + 1.2, z: MUR_HATCH.z + 0.95, yaw: Math.atan2(-(0 - (MUR_HATCH.x + 1.2)), -(-10 - (MUR_HATCH.z + 0.95))) } as const;

/** Arriving back in the security room from the corridor: in front of the exit door, facing the room. */
export const SOC_FROM_COULOIR = { x: 6.5, z: -12.7, yaw: Math.PI } as const;

/** The exit door's lock in the mission's list. */
export const EXIT_LOCK = "door";

/**
 * What a target of the passage does now. The exit door, once open, leads into the corridor, but only once the
 * visitor has the glasses (before, it shows the mission's report as it always did). An open hatch is a way through.
 */
export function passageTarget(target: Target, p: Passage, solved: readonly string[]): Target {
  if (target.kind !== "verrou") return target;
  if (target.lock === EXIT_LOCK && solved.includes(EXIT_LOCK) && p.glasses) return TO_COULOIR;
  if (target.lock === HATCH_ABOVE_TARGET.lock && p.hatchOpen) return TO_COULOIR;
  if (target.lock === HATCH_BELOW_TARGET.lock && p.hatchOpen) return TO_MUR;
  return target;
}

/** What the visitor reads, as a notice. French, with a non-breaking space before : ; ! ? */
export const PASSAGE_NOTES = {
  aboveLocked: "La trappe est verrouillée. Elle ne s’ouvre pas de ce côté.",
  belowLocked: "La trappe est fermée à clé. La clé doit être quelque part dans le couloir…",
  opened: "La clé tourne : la trappe s’ouvre vers le haut.",
  key: "Vous avez pris la clé de la trappe.",
  dark: "Il fait noir comme dans un four. Mettez les lunettes de vision nocturne (touche G).",
  noTorch: "La lampe ne perce pas cette obscurité : seules les lunettes de vision nocturne éclairent le couloir.",
  glassesOn: "Lunettes de vision nocturne : activées.",
  glassesOff: "Lunettes de vision nocturne : retirées.",
  glasses: "Vous avez les lunettes de vision nocturne. Touche G pour les mettre ou les retirer.",
} as const;
export type PassageNote = keyof typeof PASSAGE_NOTES;
