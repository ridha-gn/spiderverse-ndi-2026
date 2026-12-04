"use client";

import { useEffect, useState } from "react";

function mmss(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * The coffee cools down while the juror investigates. Counts up from the
 * scenario start; the bar empties over `coffeeSeconds`. Stops when solved.
 */
export function CoffeeTimer({
  startedAt,
  coffeeSeconds,
  stoppedAfterMs,
}: {
  startedAt: string;
  coffeeSeconds: number;
  stoppedAfterMs: number | null;
}) {
  const start = new Date(startedAt).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (stoppedAfterMs != null) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [stoppedAfterMs]);

  const elapsed = stoppedAfterMs != null ? stoppedAfterMs / 1000 : now == null ? 0 : (now - start) / 1000;
  const warmth = Math.max(0, 1 - elapsed / coffeeSeconds);
  const cold = warmth === 0;

  // The cup: its coffee level drops as it cools (from full to empty over coffeeSeconds).
  const level = 6 + 30 * (1 - warmth);

  return (
    <div className="mt-8 flex items-center gap-4">
      <div
        role="progressbar"
        aria-label="Chaleur du café"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(warmth * 100)}
        className="shrink-0"
      >
        <svg viewBox="0 0 56 48" width="56" height="48" aria-hidden="true">
          <defs>
            <clipPath id="coffee-cup">
              <path d="M6 6h34v24a12 12 0 0 1-12 12h-10A12 12 0 0 1 6 30z" />
            </clipPath>
          </defs>
          <rect x="6" y={level} width="34" height={42 - level} clipPath="url(#coffee-cup)" fill="var(--color-crema)" opacity={cold ? 0.35 : 0.9} className="transition-[y,height] duration-1000" />
          <path d="M6 6h34v24a12 12 0 0 1-12 12h-10A12 12 0 0 1 6 30z" fill="none" stroke="var(--color-silk)" strokeWidth="2" />
          <path d="M40 12h4a6 6 0 0 1 0 12h-4" fill="none" stroke="var(--color-silk)" strokeWidth="2" />
        </svg>
      </div>
      <p className="flex-1 text-sm text-mist">
        {stoppedAfterMs != null ? "Chrono arrêté." : cold ? "Le café est froid… mais continuez !" : "Le café refroidit…"}
      </p>
      <p className="font-display text-3xl font-extrabold tabular-nums text-crema" aria-label={`Temps écoulé : ${mmss(elapsed)}`}>
        {mmss(elapsed)}
      </p>
    </div>
  );
}
