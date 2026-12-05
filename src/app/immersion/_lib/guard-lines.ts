// What the guard of the security room says (« Cyber Escape Challenge », museum only), and when. The texts are
// in guard-lines.json, so that scripts/voice-guard.mjs records exactly the same sentences; nothing here is a
// fact about the world: he greets the visitor, cheers their progress and brings them a coffee.
//
// The mission has three challenges (« Trois équipements, trois défis »: the web portal at SOC-01, the forensic
// station, the server rack). The archive lockers and the exit door are steps, not challenges, so they are not
// counted: after the first challenge he says « Bien joué ! », after the second « Excellent ! », and after the
// third he brings the visitor a coffee for the last step, the exit door.

import { CHALLENGES } from "../../cyber-escape/_lib/game";
import { sentences } from "./narration";
import LINES from "./guard-lines.json";

export const GUARD_LINES = LINES;
export type GuardLine = keyof typeof GUARD_LINES;

/** One of the guard's lines, ready for the narrator. */
export const guardLine = (key: GuardLine) => ({ id: `garde:${key}`, kind: "guard" as const, sentences: sentences(GUARD_LINES[key]) });

/** The challenges of the mission among the locks done (CyberObject ids). */
export const challengesSolved = (solved: readonly string[]) => CHALLENGES.filter((c) => solved.includes(c.id)).length;

/** What the guard does about the progress: praise (1st, 2nd challenge) or bring a coffee (3rd). */
export type GuardReaction = "first" | "second" | "serve";

/**
 * The reaction to a change of progress, from `before` challenges solved to `after`. `before` is null until the
 * progress is first known: what was solved before the visit is not cheered. Fewer than before (a new game): none.
 */
export function guardReaction(before: number | null, after: number): GuardReaction | null {
  if (before === null || after <= before) return null;
  if (after >= 3) return "serve";
  return after === 2 ? "second" : "first";
}
