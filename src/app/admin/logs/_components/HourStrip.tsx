import { useId } from "react";
import { busiestHour, hourTotal, type HourBucket } from "../_lib/hours";
import { LEVEL_COLOR, TOILE } from "../_lib/theme";

// The web's clock unrolled: one column per hour of the day (Paris time), occurrences stacked by level
// (errors on top). Read with the web above it: the tallest column is the hour of the crash.

const W = 480;
const H = 76;
const BASE = 74;
const SLOT = W / 24;
const BAR = SLOT - 6;
const LEVELS = ["info", "warning", "error"] as const;

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

function summary(hours: HourBucket[]): string {
  const top = busiestHour(hours);
  if (!top) return "Aucune occurrence sur la période.";
  const parts = [
    top.error && plural(top.error, "erreur", "erreurs"),
    top.warning && plural(top.warning, "alerte", "alertes"),
    top.info && plural(top.info, "info", "infos"),
  ].filter(Boolean);
  return `Heure la plus chargée : ${top.hour} h, ${parts.join(", ")}.`;
}

export function HourStrip({ buckets, caption }: { buckets: HourBucket[]; caption: string }) {
  const id = useId();
  const max = Math.max(1, ...buckets.map(hourTotal));
  const empty = !busiestHour(buckets);
  const scale = (BASE - 8) / max;

  return (
    <figure className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-labelledby={`${id}-cap`} aria-describedby={`${id}-sum`}>
        <line x1={0} x2={W} y1={BASE + 0.5} y2={BASE + 0.5} stroke={TOILE.thread} />
        {buckets.map((b) => {
          let y = BASE;
          return (
            <g key={b.hour}>
              {LEVELS.map((level) => {
                const h = b[level] * scale;
                if (!h) return null;
                y -= h;
                return <rect key={level} x={b.hour * SLOT + 3} y={y} width={BAR} height={Math.max(1.5, h)} rx={1.5} fill={LEVEL_COLOR[level]} />;
              })}
            </g>
          );
        })}
      </svg>
      {/* Hour ticks in HTML, so they keep their size when the chart shrinks on a phone. */}
      <div aria-hidden="true" className="relative h-5 text-xs tabular-nums text-mist">
        {[0, 6, 12, 18].map((hour) => (
          <span key={hour} className="absolute top-0.5" style={{ left: `${(hour / 24) * 100}%` }}>
            {`${hour} h`}
          </span>
        ))}
      </div>
      <figcaption id={`${id}-cap`} className="mt-1 text-sm text-mist">
        Occurrences par heure de la journée, {caption}
      </figcaption>
      {/* An empty period is said where everyone can see it, so the bare baseline does not read as a broken chart. */}
      <p id={`${id}-sum`} className={empty ? "mt-1 text-sm text-mist" : "sr-only"}>
        {summary(buckets)}
      </p>
      <table className="sr-only">
        <caption>Occurrences par heure, {caption}</caption>
        <thead>
          <tr>
            <th scope="col">Heure</th>
            <th scope="col">Erreurs</th>
            <th scope="col">Alertes</th>
            <th scope="col">Infos</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.hour}>
              <th scope="row">{`${b.hour} h`}</th>
              <td>{b.error}</td>
              <td>{b.warning}</td>
              <td>{b.info}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
