// The visitor's learning level at the casino, from what Nova (the croupier, croupier.ts) has learned of them.
// A kind of card (a room × real or imagined) is « mastered » once Nova has seen the visitor answer it at least
// three times and estimates their error on it at 35 % or less (the mean of Beta(1 + wrong, 1 + right)). Five
// levels follow the number of kinds mastered, out of ten. The level measures learning; the casino's title
// (progress.ts) measures the collection, and both are shown.

import { errorEstimate, seen, type Memory } from "./croupier";

export const MASTERY = { seen: 3, maxError: 0.35 } as const;

export const LEVELS = [
  { level: 1, name: "Débutant", from: 0 },
  { level: 2, name: "Curieux", from: 2 },
  { level: 3, name: "Explorateur", from: 4 },
  { level: 4, name: "Expert", from: 6 },
  { level: 5, name: "Maître du temps", from: 8 },
] as const;

export type Level = {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  /** Kinds of card mastered, out of ten. */
  mastered: number;
  /** The next level, and how many more kinds it needs; null at the top. */
  next: { name: string; need: number } | null;
};

/** The kinds of card (arms) the visitor has mastered. */
export function mastered(memory: Memory): string[] {
  return Object.keys(memory).filter((arm) => seen(memory, arm) >= MASTERY.seen && errorEstimate(memory, arm) <= MASTERY.maxError);
}

export function levelOf(memory: Memory): Level {
  const count = mastered(memory).length;
  let index = 0;
  LEVELS.forEach((l, i) => {
    if (count >= l.from) index = i;
  });
  const next = LEVELS[index + 1];
  return { level: LEVELS[index].level, name: LEVELS[index].name, mastered: count, next: next ? { name: next.name, need: next.from - count } : null };
}

/** « Niveau 2 · Curieux ». */
export const levelLabel = (level: Pick<Level, "level" | "name">): string => `Niveau ${level.level} · ${level.name}`;
