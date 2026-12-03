// « Jackpot Souvenir »: three reels, Salle, Année and Impact. When the three belong to one and the same card of
// the museum, the combination is coherent and the visitor wins that card's legendary edition. Otherwise the
// panel explains which card each reel came from, so even a miss teaches who did what, and when.
// The server pulls the reels. The chance of a coherent pull is fixed and shown before playing.

import type { Rng } from "../rng";

const NB = " ";

export const JACKPOT_COST = 2;
/** The chance that the three reels come from one card: shown to the visitor as « 1 chance sur 5 ». */
export const COHERENT_CHANCE = 0.2;

export type Reels = { room: string; year: number; impact: string };

type Slot = { id: string; room: string; year: number; impact: string };

/** The card the three reels describe together, if there is one. */
export function coherentCard<C extends Slot>(cards: readonly C[], reels: Reels): C | null {
  return cards.find((card) => card.room === reels.room && card.year === reels.year && card.impact === reels.impact) ?? null;
}

const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

/**
 * A pull. With COHERENT_CHANCE, the three reels show one card. Otherwise each reel shows a different card's
 * room, year and impact, chosen so that together they describe no card at all.
 */
export function pullReels<C extends Slot>(cards: readonly C[], rng: Rng): { reels: Reels; card: C | null; from: { room: C; year: C; impact: C } } {
  if (rng() < COHERENT_CHANCE) {
    const card = pick(rng, cards);
    return { reels: { room: card.room, year: card.year, impact: card.impact }, card, from: { room: card, year: card, impact: card } };
  }
  for (let tries = 0; tries < 50; tries += 1) {
    const a = pick(rng, cards);
    const b = pick(rng, cards);
    const c = pick(rng, cards);
    const reels = { room: a.room, year: b.year, impact: c.impact };
    if (!coherentCard(cards, reels)) return { reels, card: null, from: { room: a, year: b, impact: c } };
  }
  // A deck where every pull is coherent (one card only): it pays.
  const card = cards[0];
  return { reels: { room: card.room, year: card.year, impact: card.impact }, card, from: { room: card, year: card, impact: card } };
}

/** What the reels meant: the card they describe, or which card each one came from. */
export function jackpotExplain(
  pulled: { card: { title: string } | null; from: { room: { title: string }; year: { title: string }; impact: { title: string; room: string; year: number } } },
  roomName: (slug: string) => string,
): string {
  if (pulled.card) return `Combinaison cohérente${NB}: la salle, l’année et l’impact sont ceux de «${NB}${pulled.card.title}${NB}».`;
  const impact = pulled.from.impact;
  return `Pas de combinaison${NB}: cet impact est celui de «${NB}${impact.title}${NB}», de la ${roomName(impact.room)}, en ${impact.year}. L’année vient de «${NB}${pulled.from.year.title}${NB}».`;
}
