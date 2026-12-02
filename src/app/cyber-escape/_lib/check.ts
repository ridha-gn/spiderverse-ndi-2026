"use client";

import { clientLogger } from "@/lib/logger/client";
import type { LockId } from "./mission";
import type { OptionId } from "./report";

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

export type ReportVerdict = { verdict: Verdict; wrong: number[] };

/** Sends the incident report; the server says which questions to look at again. */
export async function checkReport(answers: readonly OptionId[]): Promise<ReportVerdict> {
  try {
    const response = await fetch("/api/cyber-escape/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers }),
    });
    if (response.status === 429) return { verdict: "slow", wrong: [] };
    if (!response.ok) throw new Error(`réponse ${response.status} du serveur`);
    const body: { ok?: unknown; wrong?: unknown } = await response.json();
    const wrong = Array.isArray(body.wrong) ? body.wrong.filter((index): index is number => Number.isInteger(index)) : [];
    return { verdict: body.ok === true ? "right" : "wrong", wrong };
  } catch (error) {
    clientLogger.exception("Cyber Escape · Rapport", error, {});
    return { verdict: "error", wrong: [] };
  }
}

export const VERDICT_TEXT: Record<Exclude<Verdict, "right">, string> = {
  wrong: "Ce n’est pas ça. Vous pouvez réessayer autant de fois que vous voulez.",
  slow: "Trop d’essais en une minute. Soufflez un instant, puis réessayez.",
  error: "La vérification n’a pas répondu. Vérifiez votre connexion, puis réessayez.",
};
