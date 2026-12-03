// « Roulette Souvenir »: the visitor picks a period, sees the odds, and the ball lands on one card of that
// period, drawn by the server. The two real periods and the imagined one are kept apart: a spin on 2006–2016 or
// 2017–2026 only gives real, sourced facts; a spin on 2027–2046 only gives souvenirs du futur, labelled as such.

import type { Rng } from "../rng";

export type PeriodId = "2006-2016" | "2017-2026" | "2027-2046";
export type Period = { id: PeriodId; from: number; to: number; label: string; fictional: boolean };

export const PERIODS: readonly Period[] = [
  { id: "2006-2016", from: 2006, to: 2016, label: "2006–2016", fictional: false },
  { id: "2017-2026", from: 2017, to: 2026, label: "2017–2026", fictional: false },
  { id: "2027-2046", from: 2027, to: 2046, label: "2027–2046", fictional: true },
];

/** A spin costs chips; it can never take the last one (chips are won at the table and at the poker). */
export const ROULETTE_COST = 2;

export const isPeriod = (value: unknown): value is PeriodId => PERIODS.some((p) => p.id === value);
export const periodOf = (id: PeriodId): Period => PERIODS.find((p) => p.id === id)!;

type Dealt = { id: string; room: string; year: number; kind: "reel" | "futur" };

/** The cards a period can give: real ones for the real periods, imagined ones for 2027–2046. */
export function periodCards<C extends Dealt>(cards: readonly C[], id: PeriodId): C[] {
  const period = periodOf(id);
  return cards.filter((card) => card.year >= period.from && card.year <= period.to && (card.kind === "futur") === period.fictional);
}

export type PeriodOdds = {
  count: number;
  /** The chance of each card of the period: they all have the same. */
  perCard: number;
  /** The chance of a card not yet in the collection. */
  fresh: number;
  /** The chance of each room. */
  byRoom: Record<string, number>;
};

/** The odds shown before the visitor chooses: exact, since the ball lands on any card of the period alike. */
export function periodOdds(cards: readonly Dealt[], id: PeriodId, owned: readonly string[], rooms: readonly string[]): PeriodOdds {
  const pool = periodCards(cards, id);
  const n = pool.length;
  const byRoom = Object.fromEntries(rooms.map((room) => [room, n > 0 ? pool.filter((c) => c.room === room).length / n : 0]));
  return { count: n, perCard: n > 0 ? 1 / n : 0, fresh: n > 0 ? pool.filter((c) => !owned.includes(c.id)).length / n : 0, byRoom };
}

/** Where the ball lands: one card of the period, all alike. Null for an empty period. */
export function spinRoulette<C extends Dealt>(cards: readonly C[], id: PeriodId, rng: Rng): C | null {
  const pool = periodCards(cards, id);
  return pool.length > 0 ? pool[Math.floor(rng() * pool.length)] : null;
}
