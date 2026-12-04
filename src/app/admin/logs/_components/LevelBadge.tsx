import type { LogLevel } from "@/db/schema";
import { LEVEL_LABEL } from "../_lib/format";
import { LEVEL_COLOR } from "../_lib/theme";

/** « Erreur », « Alerte » or « Info »: the level's colour on a light tint of itself, with a dot. */
export function LevelBadge({ level }: { level: LogLevel }) {
  const color = LEVEL_COLOR[level];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 text-xs font-semibold"
      style={{ color, backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)` }}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {LEVEL_LABEL[level]}
    </span>
  );
}
