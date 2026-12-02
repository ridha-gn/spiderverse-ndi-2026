"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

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

  return (
    <div className="mt-8 flex items-center gap-4">
      <Icon name="cafe" size={40} className={cold ? "text-white/40" : "text-warning"} />
      <div className="flex-1">
        <div
          role="progressbar"
          aria-label="Chaleur du café"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(warmth * 100)}
          className="h-3 overflow-hidden rounded-full bg-white/15"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-warning to-bug transition-[width] duration-1000"
            style={{ width: `${warmth * 100}%` }}
          />
        </div>
        <p className="mt-1 text-sm text-white/80">
          {stoppedAfterMs != null
            ? "Chrono arrêté."
            : cold
              ? "Le café est froid… mais continuez !"
              : "Le café refroidit…"}
        </p>
      </div>
      <p className="font-mono text-3xl font-bold text-warning" aria-label={`Temps écoulé : ${mmss(elapsed)}`}>
        {mmss(elapsed)}
      </p>
    </div>
  );
}
