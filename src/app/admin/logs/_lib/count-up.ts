/** The number shown `elapsedMs` into a count-up to `target` lasting `durationMs` (ease-out, whole numbers). */
export function countUpValue(target: number, elapsedMs: number, durationMs: number): number {
  if (elapsedMs >= durationMs) return target;
  const t = Math.max(0, elapsedMs) / durationMs;
  const eased = 1 - (1 - t) ** 3;
  return Math.min(target, Math.round(target * eased));
}
