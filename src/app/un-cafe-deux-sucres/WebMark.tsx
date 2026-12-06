// The logs' signature, drawn once on the entry page: the web that is also a 24-hour clock, with a few
// incidents caught in it. Decorative only (the real one, with real incidents, is on the board).

import type { LogLevel } from "@/db/schema";
import { WEB_DROPS } from "@/app/admin/logs/_lib/login-scene";

const C = 160;
const R = 130;

function point(hours: number, radius: number) {
  const angle = (hours / 24) * 2 * Math.PI - Math.PI / 2;
  return { x: C + radius * Math.cos(angle), y: C + radius * Math.sin(angle) };
}

const ring = (f: number) =>
  Array.from({ length: 12 }, (_, i) => {
    const p = point(i * 2, R * f);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(" ");

// The first four drops of the login scene's web, so both pictures show the same catch.
const CAUGHT = WEB_DROPS.slice(0, 4);
const LEVEL_VAR: Record<LogLevel, string> = {
  error: "var(--color-bug)",
  warning: "var(--color-warning)",
  info: "var(--color-glow)",
};

export function WebMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 320" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="var(--color-thread)" strokeWidth="1">
        {Array.from({ length: 12 }, (_, i) => {
          const p = point(i * 2, R);
          return <line key={i} x1={C} y1={C} x2={p.x.toFixed(1)} y2={p.y.toFixed(1)} />;
        })}
        {[0.36, 0.6, 0.84].map((f) => (
          <polygon key={f} points={ring(f)} />
        ))}
        <polygon points={ring(1)} stroke="var(--color-silk)" strokeOpacity="0.35" />
      </g>
      {CAUGHT.map(({ hours, f, size, level }) => {
        const p = point(hours, R * f);
        return (
          <circle
            key={hours}
            cx={p.x.toFixed(1)}
            cy={p.y.toFixed(1)}
            r={Math.round(13 * size)}
            fill={LEVEL_VAR[level]}
            stroke="var(--color-night)"
            strokeWidth="2"
          />
        );
      })}
    </svg>
  );
}
