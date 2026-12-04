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
