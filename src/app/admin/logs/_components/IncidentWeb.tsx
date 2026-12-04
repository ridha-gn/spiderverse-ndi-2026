import type { LogLevel } from "@/db/schema";
import { formatTime, parisClock } from "../_lib/format";
import type { IncidentRow } from "../_lib/queries";
import { stackLabels } from "../_lib/labels";
import { LEVEL_COLOR, TOILE } from "../_lib/theme";

// « La Toile »: the incidents of the current view drawn on a spider web that
// doubles as a 24-hour clock. Angle = time the incident started (midnight at
// the top, clockwise), size = number of occurrences, ring = level (errors on
// the outer ring). The crash a juror is looking for is the biggest dot.

const W = 420;
const H = 360;
const CX = 210;
const CY = 180;
const R = 130;
const MAX_DOTS = 14;
const RING: Record<LogLevel, number> = { error: 0.84, warning: 0.6, info: 0.36 };

function point(hours: number, radius: number) {
  const angle = (hours / 24) * 2 * Math.PI - Math.PI / 2;
  return { x: CX + radius * Math.cos(angle), y: CY + radius * Math.sin(angle) };
}

function ringPoints(fraction: number) {
  return Array.from({ length: 12 }, (_, i) => {
    const p = point(i * 2, R * fraction);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(" ");
}

function fit(text: string, availablePx: number, charPx: number) {
  const max = Math.max(4, Math.floor(availablePx / charPx));
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function IncidentWeb({ incidents, highlight }: { incidents: IncidentRow[]; highlight?: string }) {
  const shown = [...incidents].sort((a, b) => b.count - a.count).slice(0, MAX_DOTS);
  const max = Math.max(1, ...shown.map((i) => i.count));
  const placed: { x: number; y: number }[] = [];

  const dots = shown.map((incident, index) => {
    const hours = parisClock(incident.firstSeen);
    const base = R * RING[incident.level];
    let p = point(hours, base);
    // Nudge along the spoke when two incidents started at about the same time.
    for (let k = 1; k < 6 && placed.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 18); k += 1) {
      p = point(hours, base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15);
    }
    placed.push(p);
    return { incident, ...p, size: 4 + 13 * Math.sqrt(incident.count / max), labelled: index < 2 };
  });

  // Put each label on whichever side of its dot has more room, then keep two labels from overlapping.
  const labels = dots
    .filter((d) => d.labelled)
    .map(({ incident, x, y, size }) => {
      const roomRight = W - (x + size + 8) - 4;
      const roomLeft = x - size - 8 - 4;
      const right = roomRight >= roomLeft;
      return { incident, y: y - 4, right, tx: right ? x + size + 8 : x - size - 8, room: right ? roomRight : roomLeft };
    });
  const labelY = stackLabels(labels);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-labelledby="web-title web-desc">
      <title id="web-title">Toile des incidents</title>
      <desc id="web-desc">
        Chaque point est un incident. Sa position indique l’heure où il a commencé (minuit en haut, dans le sens des
        aiguilles d’une montre) et sa taille le nombre d’occurrences.
      </desc>

      <g stroke={TOILE.thread} strokeWidth="1" fill="none" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => {
          const p = point(i * 2, R);
          return <line key={i} x1={CX} y1={CY} x2={p.x} y2={p.y} />;
        })}
        {[0.36, 0.6, 0.84, 1].map((f) => (
          <polygon
            key={f}
            points={ringPoints(f)}
            pathLength={1}
            className="web-ring"
            stroke={f === 1 ? TOILE.silk : TOILE.thread}
            strokeOpacity={f === 1 ? 0.35 : 1}
          />
        ))}
      </g>
      {[0, 6, 12, 18].map((h) => {
        const p = point(h, R + 20);
        return (
          <text key={h} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fill={TOILE.mist} fontSize="12" aria-hidden="true">
            {`${h} h`}
          </text>
        );
      })}

      {dots.length === 0 && (
        <text x={CX} y={CY} textAnchor="middle" dominantBaseline="middle" fill={TOILE.mist} fontSize="14">
          Aucun incident sur la toile
        </text>
      )}

      {dots.map(({ incident, x, y, size }) => (
        <a
          key={incident.fingerprint}
          href={`/admin/logs/${incident.fingerprint}`}
          className="web-dot"
          aria-label={`${incident.component} : ${incident.count} occurrence${incident.count > 1 ? "s" : ""}, à partir de ${formatTime(incident.firstSeen)}. Ouvrir le diagnostic.`}
        >
          {incident.fingerprint === highlight && (
            <circle cx={x} cy={y} r={size} fill="none" stroke={LEVEL_COLOR[incident.level]} strokeWidth="2" className="web-ripple" />
          )}
          <circle className="web-core" cx={x} cy={y} r={size} fill={LEVEL_COLOR[incident.level]} stroke={TOILE.night} strokeWidth="2" />
        </a>
      ))}

      {labels.map(({ incident, tx, right, room }, i) => (
        <text key={`l-${incident.fingerprint}`} x={tx} y={labelY[i]} textAnchor={right ? "start" : "end"} aria-hidden="true">
          <tspan fill={TOILE.silk} fontSize="14" fontWeight="600">
            {fit(incident.component, room, 8.4)}
          </tspan>
          <tspan x={tx} dy="16" fill={TOILE.mist} fontSize="12" className="tabular-nums">
            {`${incident.count} × · ${formatTime(incident.firstSeen)}`}
          </tspan>
        </text>
      ))}
    </svg>
  );
}
