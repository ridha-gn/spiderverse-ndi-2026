import { dayWord, formatTime } from "./format";
import type { IncidentRow } from "./queries";

/**
 * The one-sentence answer at the top of the dashboard:
 *   « Hier à 02:13, Musée · Souvenirs a planté 40 fois. »
 * `worst` is the most frequent error incident of the current view.
 */
export function verdictHeadline(worst: IncidentRow | undefined, now = new Date()): string {
  if (!worst) return "Rien à signaler : aucune erreur sur cette période.";
  const times = worst.count === 1 ? "une fois" : `${worst.count} fois`;
  return `${dayWord(worst.firstSeen, now)} à ${formatTime(worst.firstSeen)}, ${worst.component} a planté ${times}.`;
}

/** Most frequent error incident (ties: the most recent one). */
export function worstIncident(incidents: IncidentRow[]): IncidentRow | undefined {
  return incidents
    .filter((i) => i.level === "error")
    .sort((a, b) => b.count - a.count || b.lastSeen.getTime() - a.lastSeen.getTime())[0];
}
