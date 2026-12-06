// The last 24 hours of errors as 24 thin bars, oldest on the left, the current hour on the right. A quiet
// texture under the error count, not a chart to read: hidden from assistive technology (the figure above
// says the number). No errors: one flat hairline. No animation.

const HEIGHT = 32;

export function ErrorSparkline({ bars }: { bars: number[] }) {
  const peak = Math.max(0, ...bars);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="mt-2 block h-8 w-full"
      viewBox={`0 0 ${bars.length} ${HEIGHT}`}
      preserveAspectRatio="none"
    >
      {peak === 0 ? (
        <line x1={0} x2={bars.length} y1={HEIGHT - 0.5} y2={HEIGHT - 0.5} stroke="var(--color-thread)" strokeWidth={1} />
      ) : (
        bars.map((count, i) => {
          const h = count === 0 ? 1 : Math.max(2, Math.round((count / peak) * HEIGHT));
          return (
            <rect
              key={i}
              x={i + 0.2}
              width={0.6}
              y={HEIGHT - h}
              height={h}
              fill={count === 0 ? "var(--color-thread)" : "var(--color-bug)"}
              fillOpacity={count === 0 ? 1 : 0.7}
            />
          );
        })
      )}
    </svg>
  );
}
