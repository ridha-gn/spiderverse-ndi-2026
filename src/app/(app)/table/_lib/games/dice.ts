// « Dés du Futur »: a lesson on chance. The visitor rolls one or two virtual dice, once, ten or a hundred times,
// and compares the theoretical probabilities with the frequencies observed so far. With few rolls they differ
// a lot; with many, they come close: the law of large numbers. The rolls are drawn by the server, like every
// draw of the casino; no chips are at stake.

import type { Rng } from "../rng";

const NB = " ";

export type DiceCount = 1 | 2;
export const DICE_ROLLS = [1, 10, 100] as const;
export type DiceRolls = (typeof DICE_ROLLS)[number];

/** How many times each value came up: faces 1 to 6 with one die, sums 2 to 12 with two. */
export type DiceStats = { one: number[]; two: number[] };

export const emptyDice = (): DiceStats => ({ one: Array(6).fill(0), two: Array(11).fill(0) });

/** The values a roll can give. */
export const diceValues = (dice: DiceCount): number[] => (dice === 1 ? [1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

/** The theoretical probability of each value: 1/6 for a face, and (6 − |s − 7|)/36 for a sum. */
export function theory(dice: DiceCount): number[] {
  return dice === 1 ? Array(6).fill(1 / 6) : diceValues(2).map((s) => (6 - Math.abs(s - 7)) / 36);
}

const face = (rng: Rng) => 1 + Math.floor(rng() * 6);

/** `rolls` rolls of `dice` dice: each result is a face, or the sum of the two. `faces` are the last roll's faces. */
export function throwDice(rng: Rng, dice: DiceCount, rolls: number): { results: number[]; faces: number[] } {
  const results: number[] = [];
  let faces: number[] = [];
  for (let i = 0; i < rolls; i += 1) {
    const first = face(rng);
    faces = dice === 1 ? [first] : [first, face(rng)];
    results.push(faces[0] + (faces[1] ?? 0));
  }
  return { results, faces };
}

export const roll = (rng: Rng, dice: DiceCount, rolls: number): number[] => throwDice(rng, dice, rolls).results;

export function record(stats: DiceStats, dice: DiceCount, results: readonly number[]): DiceStats {
  const counts = [...(dice === 1 ? stats.one : stats.two)];
  for (const value of results) counts[value - (dice === 1 ? 1 : 2)] += 1;
  return dice === 1 ? { ...stats, one: counts } : { ...stats, two: counts };
}

export const total = (counts: readonly number[]) => counts.reduce((a, b) => a + b, 0);

/** The observed frequency of each value (all zero before the first roll). */
export function frequencies(stats: DiceStats, dice: DiceCount): number[] {
  const counts = dice === 1 ? stats.one : stats.two;
  const n = total(counts);
  return counts.map((c) => (n > 0 ? c / n : 0));
}

/** The largest gap between a theoretical probability and its observed frequency. */
export function largestGap(stats: DiceStats, dice: DiceCount): number {
  const seen = frequencies(stats, dice);
  return Math.max(...theory(dice).map((p, i) => Math.abs(p - seen[i])));
}

/** The simple explanation, for where the visitor stands. */
export function lesson(stats: DiceStats, dice: DiceCount): string {
  const n = total(dice === 1 ? stats.one : stats.two);
  const gap = Math.round(largestGap(stats, dice) * 100);
  const what =
    dice === 1
      ? `Avec un dé, chaque face a la même probabilité${NB}: 1 chance sur 6, environ 17${NB}%.`
      : `Avec deux dés, les sommes ne se valent pas${NB}: 7 sort le plus souvent (6 façons sur 36), 2 et 12 le moins (1 façon sur 36).`;
  if (n === 0) return `${what} Lancez les dés pour comparer la théorie à ce que vous observez.`;
  if (n < 50) {
    return `${what} Après ${n} lancer${n > 1 ? "s" : ""}, les fréquences s’écartent encore beaucoup des probabilités (jusqu’à ${gap} points)${NB}: avec peu d’essais, le hasard fait de grands écarts.`;
  }
  if (n < 500) {
    return `${what} Après ${n} lancers, l’écart le plus grand n’est plus que de ${gap} points. Continuez${NB}: plus on lance, plus les fréquences se rapprochent des probabilités.`;
  }
  return `${what} Après ${n} lancers, les fréquences collent aux probabilités (écart maximal${NB}: ${gap} points). C’est la loi des grands nombres${NB}: sur beaucoup d’essais, le hasard devient prévisible.`;
}
