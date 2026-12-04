// The logs' signature, drawn once on the entry page: the web that is also a 24-hour clock, with a few
// incidents caught in it. Decorative only (the real one, with real incidents, is on the board).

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

const CAUGHT = [
  { hours: 2.2, f: 0.84, r: 13, color: "var(--color-bug)" },
  { hours: 2.0, f: 0.6, r: 5, color: "var(--color-warning)" },
  { hours: 16.4, f: 0.84, r: 6, color: "var(--color-bug)" },
  { hours: 9.5, f: 0.36, r: 4, color: "var(--color-glow)" },
];

export function WebMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 320" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="var(--color-thread)" strokeWidth="1">
        {Array.from({ length: 12 }, (_, i) => {
          const p = point(i * 2, R);
          return <line key={i} x1={C} y1={C} x2={p.x} y2={p.y} />;
        })}
        {[0.36, 0.6, 0.84].map((f) => (
          <polygon key={f} points={ring(f)} />
        ))}
        <polygon points={ring(1)} stroke="var(--color-silk)" strokeOpacity="0.35" />
      </g>
      {CAUGHT.map(({ hours, f, r, color }) => {
        const p = point(hours, R * f);
        return <circle key={hours} cx={p.x} cy={p.y} r={r} fill={color} stroke="var(--color-night)" strokeWidth="2" />;
      })}
    </svg>
  );
}
