import type { LogLevel } from "@/db/schema";
import { LEVEL_LABEL } from "../_lib/format";

const STYLES: Record<LogLevel, string> = {
  error: "bg-[#3a1f2a] text-bug",
  warning: "bg-[#3a2e14] text-warning",
  info: "bg-[#262b5a] text-glow",
};

export function LevelBadge({ level }: { level: LogLevel }) {
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${STYLES[level]}`}>
      {LEVEL_LABEL[level]}
    </span>
  );
}
