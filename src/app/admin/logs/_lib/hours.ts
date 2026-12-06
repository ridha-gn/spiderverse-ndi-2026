import type { LogLevel } from "@/db/schema";

// The board's hourly strip: every occurrence of the period folded onto the 24 hours of the day (Paris
// time), so each bar sits under the same hour as on the web. Levels stay apart so an hour full of
// harmless info never looks like a crash.

export type HourBucket = { hour: number; error: number; warning: number; info: number };

export const hourTotal = (b: HourBucket) => b.error + b.warning + b.info;

/** Rows of (hour, level, count) from the database → the 24 hours of the day, in order. */
export function foldHours(rows: { hour: number; level: LogLevel; n: number }[]): HourBucket[] {
  const hours = Array.from({ length: 24 }, (_, hour): HourBucket => ({ hour, error: 0, warning: 0, info: 0 }));
  for (const row of rows) {
    if (!Number.isInteger(row.hour) || row.hour < 0 || row.hour > 23) continue;
    hours[row.hour][row.level] += row.n;
  }
  return hours;
}

/** The hour with the most occurrences (the earlier one on a tie), or null when nothing happened. */
export function busiestHour(hours: HourBucket[]): HourBucket | null {
  let best: HourBucket | null = null;
  for (const h of hours) if (hourTotal(h) > (best ? hourTotal(best) : 0)) best = h;
  return best;
}

/**
 * Where the sparkline's 24 hours start: the top of the hour, 23 hours back. The newest bar then holds only the
 * current hour, never the same hour of yesterday. (Paris is a whole number of hours from UTC.)
 */
export function lastDayStart(now: Date): Date {
  const hour = 3_600_000;
  return new Date(Math.floor(now.getTime() / hour) * hour - 23 * hour);
}

/**
 * The last 24 hours of errors, oldest first, the last bar being `currentHour` (Paris time). `hours` is the
 * fold of the errors since `lastDayStart`, so each hour of the day appears exactly once.
 */
export function lastDayBars(hours: HourBucket[], currentHour: number): number[] {
  const errorsAt = new Map(hours.map((b) => [b.hour, b.error]));
  return Array.from({ length: 24 }, (_, i) => errorsAt.get((currentHour + 1 + i) % 24) ?? 0);
}
