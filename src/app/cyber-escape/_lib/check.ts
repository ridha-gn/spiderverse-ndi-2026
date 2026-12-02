"use client";

import { clientLogger } from "@/lib/logger/client";
import type { LockId } from "./mission";

export type Verdict = "right" | "wrong" | "slow" | "error";

/** Asks the server whether this answer opens this lock. The answer itself is never in the page. */
export async function checkAnswer(lock: LockId, answer: string): Promise<Verdict> {
  try {
    const response = await fetch("/api/cyber-escape/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lock, answer }),
    });
    if (response.status === 429) return "slow";
    // A refused answer (too long, unreadable) is simply a wrong one for the player.
    if (response.status === 400 || response.status === 413) return "wrong";
    if (!response.ok) throw new Error(`réponse ${response.status} du serveur`);
    const body: { ok?: unknown } = await response.json();
    return body.ok === true ? "right" : "wrong";
  } catch (error) {
    clientLogger.exception("Cyber Escape · Réponse", error, { lock });
    return "error";
  }
}

export const VERDICT_TEXT: Record<Exclude<Verdict, "right">, string> = {
  wrong: "Ce n’est pas ça. Vous pouvez réessayer autant de fois que vous voulez.",
  slow: "Trop d’essais en une minute. Soufflez un instant, puis réessayez.",
  error: "La vérification n’a pas répondu. Vérifiez votre connexion, puis réessayez.",
};
