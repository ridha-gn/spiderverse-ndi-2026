// Checks the player's answers. Server only: it is called by the route
// /api/cyber-escape/check, so no answer is ever in the code sent to the browser.
//
// The repository is public, so the answers are not written here either: only
// their fingerprint (SHA-256 of a fixed prefix, the lock and the answer). That
// keeps a reader of the code from being spoiled; it is not a strong protection
// (short answers can be guessed by trying), and it protects nothing of value.

import { createHash, timingSafeEqual } from "node:crypto";
import type { LockId } from "./mission";

export const ANSWER_MAX = 80;

const PREFIX = "spiderverse-cyber-escape-2026";

/** Fingerprints of the right answers. A lock that is not built yet has none: nothing opens it. */
const FINGERPRINTS: Partial<Record<LockId, string>> = {
  web: "248438bbbd7c98243455fbfa20bea1b197a50d4a81b9e8be03480f7ae0ff2f33",
};

/** Players should not lose on a capital letter or a space: « Stagiaire : Noyau-2046 » is « stagiaire:noyau-2046 ». */
export function normalise(answer: string): string {
  return answer.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

export function fingerprint(lock: LockId, answer: string): string {
  return createHash("sha256").update(`${PREFIX}:${lock}:${normalise(answer)}`).digest("hex");
}

export function isRight(lock: LockId, answer: string): boolean {
  const expected = FINGERPRINTS[lock];
  if (!expected || answer.length > ANSWER_MAX) return false;
  // Compared in constant time, as one should compare any secret.
  return timingSafeEqual(Buffer.from(fingerprint(lock, answer), "hex"), Buffer.from(expected, "hex"));
}
