import type { LogLevel } from "@/db/schema";
import { LEVEL_LABEL } from "../_lib/format";

const STYLES: Record<LogLevel, string> = {
  error: "bg-danger-50 text-danger-700",
  warning: "bg-warning-50 text-warning-700",
  info: "bg-primary-50 text-primary-700",
};

export function LevelBadge({ level }: { level: LogLevel }) {
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${STYLES[level]}`}>
      {LEVEL_LABEL[level]}
    </span>
  );
}
