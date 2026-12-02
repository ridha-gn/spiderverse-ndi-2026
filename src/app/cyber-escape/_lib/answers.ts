// Checks the player's answers. Server only: it is called by the route
// /api/cyber-escape/check, so no answer is ever in the code sent to the browser.
//
// The repository is public, so the answers are not written here either: only
// their fingerprint (SHA-256 of a fixed prefix, the lock and the answer). That
// keeps a reader of the code from being spoiled; it is not a strong protection
// (short answers can be guessed by trying), and it protects nothing of value.

import { createHash, timingSafeEqual } from "node:crypto";
import { readBadge } from "./badge";
import type { LockId } from "./mission";

export const ANSWER_MAX = 80;

const PREFIX = "spiderverse-cyber-escape-2026";

/** Fingerprints of the right answers; a lock may accept more than one (lock 4: the address or the machine's name). */
const FINGERPRINTS: Readonly<Record<Exclude<LockId, "pwn">, readonly string[]>> = {
  web: ["248438bbbd7c98243455fbfa20bea1b197a50d4a81b9e8be03480f7ae0ff2f33"],
  crypto: ["8364271317efb88d0d94f5d270d3aeccab4815f7b21e81f0ce56596fa62f0fbe"],
  traces: ["b2e9c6e72a695349fe9b0c23ae7a4334f10e6893a3bef2675321429f8b3d07fd"],
  reseau: [
    "fce54f354857430046804ba8338fcddffb8b628f4f768021a59e50c5320bfdd6",
    "584536c5ed1903374f97ff3e142d95d09b44c6e36471b44b6604dbda78f8d24e",
  ],
  reverse: ["0ff741490d2663b7b2e20fc8b0705a1f92c2d8ce516ba92f5f3cfdd30780b5bd"],
};

/** Players should not lose on a capital letter or a space: « Stagiaire : Noyau-2046 » is « stagiaire:noyau-2046 ». */
export function normalise(answer: string): string {
  return answer.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

export function fingerprint(lock: LockId, answer: string): string {
  return createHash("sha256").update(`${PREFIX}:${lock}:${normalise(answer)}`).digest("hex");
}

export function isRight(lock: LockId, answer: string): boolean {
  if (answer.length > ANSWER_MAX) return false;
  // Lock 6 has many right answers (any badge that overflows onto the role): the pretend reader decides.
  if (lock === "pwn") return readBadge(answer).opens;
  const mine = Buffer.from(fingerprint(lock, answer), "hex");
  // Compared in constant time, as one should compare any secret, and against every accepted answer.
  let found = false;
  for (const expected of FINGERPRINTS[lock]) found = timingSafeEqual(mine, Buffer.from(expected, "hex")) || found;
  return found;
}
