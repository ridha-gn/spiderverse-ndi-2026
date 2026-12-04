import { formatDateTime, formatTime } from "./format";

// The incident page's « Chronologie »: occurrences per minute, or per hour when they spread over more
// than three hours (Paris time). Only the latest 200 occurrences are loaded; the note says so.

const MAX_BUCKETS = 20;

/** Occurrence times (any order) → the latest 20 buckets, oldest first. */
export function timelineBuckets(times: Date[]): { label: string; n: number }[] {
  if (!times.length) return [];
  const sorted = [...times].sort((a, b) => a.getTime() - b.getTime());
  const perHour = sorted[sorted.length - 1].getTime() - sorted[0].getTime() > 3 * 3_600_000;
  const buckets = new Map<string, number>();
  for (const t of sorted) {
    const label = perHour ? `${formatDateTime(t).slice(0, -3)}h` : formatTime(t);
    buckets.set(label, (buckets.get(label) ?? 0) + 1);
  }
  return [...buckets.entries()].slice(-MAX_BUCKETS).map(([label, n]) => ({ label, n }));
}

const count = new Intl.NumberFormat("fr-FR");

/** « Les 200 dernières occurrences sur 1 234 » when not every occurrence is shown, else null. */
export function timelineNote(total: number, shown: number): string | null {
  if (shown >= total) return null;
  return `Les ${count.format(shown)} dernières occurrences sur ${count.format(total)}`;
}
