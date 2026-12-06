"use client";

// A key figure that counts up once, when the board opens. Later values (the 5-second auto-refresh, a new
// error) are shown as they are, without replaying. Reduced motion: the number at once. Screen readers
// always get the real number.

import { useEffect, useState } from "react";
import { countUpValue } from "../_lib/count-up";

const DURATION_MS = 900;

export function CountUp({ value }: { value: number }) {
  const [target] = useState(value);
  const [counting, setCounting] = useState<number | null>(null);

  useEffect(() => {
    if (target === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick() {
      const elapsed = performance.now() - start;
      setCounting(elapsed >= DURATION_MS ? null : countUpValue(target, elapsed, DURATION_MS));
      if (elapsed < DURATION_MS) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setCounting(null);
    };
  }, [target]);

  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{counting ?? value}</span>
    </>
  );
}
