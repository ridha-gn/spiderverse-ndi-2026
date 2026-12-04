// The visitor's learning level (levels.ts), shown beside the casino's title: « Niveau 2 · Curieux ».

import type { Memory } from "../_lib/ai/croupier";
import { levelLabel, levelOf } from "../_lib/ai/levels";

const NB = " ";

export function LevelLine({ memory, className = "" }: { memory: Memory; className?: string }) {
  const level = levelOf(memory);
  const hint = level.next
    ? `${level.mastered} genre${level.mastered > 1 ? "s" : ""} de carte maîtrisé${level.mastered > 1 ? "s" : ""} sur 10. Encore ${level.next.need} pour le niveau ${level.next.name}.`
    : `${level.mastered} genres de carte maîtrisés sur 10${NB}: le plus haut niveau.`;
  return (
    <span className={`inline-flex items-center rounded-full border border-glow/50 px-2.5 py-0.5 text-sm font-bold ${className}`} title={hint}>
      {levelLabel(level)}
    </span>
  );
}
