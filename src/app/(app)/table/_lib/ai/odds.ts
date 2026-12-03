// The chance that each room of the museum comes up next, shown before the wheel of the casino room turns.
//
// With Nova (the AI croupier, croupier.ts), the next card comes from the kind of card (a room × real or
// imagined) whose sampled error rate is the highest. That chance has no simple formula, so it is
// estimated the honest way: by running the very same draw many times on what Nova has learned so far
// and counting where it lands. With pure chance, it is exact: the share of the cards left in each room.
// The wheel then stops on the room of the card actually dealt, never on another.

import { armOf, betaSample, type Card, type Memory, type Mode } from "./croupier";
import { seeded } from "../rng";

export type Odds = Readonly<Record<string, number>>;

/** Shares that add up to 1 (all zero stays all zero). */
export function normalise(weights: Readonly<Record<string, number>>): Record<string, number> {
  const total = Object.values(weights).reduce((sum, w) => sum + Math.max(0, w), 0);
  return Object.fromEntries(Object.entries(weights).map(([key, w]) => [key, total > 0 ? Math.max(0, w) / total : 0]));
}

/**
 * For each room, the chance that the next card comes from it. Rooms with no card left get 0.
 * `samples` draws in « ia » mode, from a fixed seed: the same memory always shows the same odds.
 */
export function roomOdds(
  deck: readonly Card[],
  memory: Memory,
  options: { mode: Mode; exclude: readonly string[]; rooms: readonly string[]; samples?: number; seed?: number },
): Odds {
  const { mode, exclude, rooms, samples = 4000, seed = 2046 } = options;
  const left = deck.filter((card) => !exclude.includes(card.id));
  const counts: Record<string, number> = Object.fromEntries(rooms.map((room) => [room, 0]));
  if (left.length === 0) return counts;

  if (mode === "hasard") {
    for (const card of left) counts[card.room] = (counts[card.room] ?? 0) + 1;
    return normalise(counts);
  }

  const arms = [...new Set(left.map(armOf))];
  const roomOf = new Map(arms.map((arm) => [arm, arm.slice(0, arm.lastIndexOf(":"))]));
  const rng = seeded(seed);
  for (let i = 0; i < samples; i += 1) {
    let best = arms[0];
    let bestDraw = -1;
    for (const arm of arms) {
      const { right, wrong } = memory[arm] ?? { right: 0, wrong: 0 };
      const draw = betaSample(rng, 1 + wrong, 1 + right);
      if (draw > bestDraw) {
        best = arm;
        bestDraw = draw;
      }
    }
    const room = roomOf.get(best)!;
    counts[room] = (counts[room] ?? 0) + 1;
  }
  return normalise(counts);
}

/** « 23 % », the way the wheel's panel writes a chance; a chance above zero is never shown as 0 %. */
export function percentOf(chance: number): string {
  const value = Math.round(chance * 100);
  return `${chance > 0 && value === 0 ? "< 1" : value} %`;
}
