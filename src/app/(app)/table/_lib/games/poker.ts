// « Poker des Souvenirs »: Nova states something about a card of the museum, and the visitor says « Je te crois »
// or « Je détecte un bluff ». The point is critical thinking: a real fact with a wrong date, a real fact passed
// off as imagined, an imagined future passed off as history. Every statement is built from the museum's own
// card (title and year): a bluff only changes the date or the label, so no invented fact is ever shown as true,
// and once the visitor has answered, the truth, the clues and the source are shown.

import type { Rng } from "../rng";

const NB = " ";

/**
 * How the statement relates to the card.
 * - `vrai-reel`: a real fact, with its year. Nova tells the truth.
 * - `bluff-annee`: a real fact, with a wrong year.
 * - `bluff-imagine`: a real fact passed off as a future imagined.
 * - `vrai-futur`: an imagined future, said to be imagined, with its year. Nova tells the truth.
 * - `bluff-futur`: an imagined future passed off as something that already happened.
 */
export type PokerVariant = "vrai-reel" | "bluff-annee" | "bluff-imagine" | "vrai-futur" | "bluff-futur";
export type PokerCall = "crois" | "bluff";

export type PokerOutcome = { right: boolean; bet: number; gain: number; credit: boolean };

export type PokerHand = {
  /** The hand's id: an answer must name it, and a hand is paid once. */
  id: string;
  card: string;
  variant: PokerVariant;
  /** The year Nova states. */
  claim: number;
  phase: "annonce" | "revele";
  call: PokerCall | null;
  outcome: PokerOutcome | null;
};

export const isBluff = (variant: PokerVariant) => variant.startsWith("bluff");
export const rightCall = (variant: PokerVariant): PokerCall => (isBluff(variant) ? "bluff" : "crois");

const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

/** A wrong year for a real fact: two to six years off, still between 2006 and 2026. */
function wrongYear(rng: Rng, year: number): number {
  const options: number[] = [];
  for (let d = 2; d <= 6; d += 1) for (const y of [year - d, year + d]) if (y >= 2006 && y <= 2026) options.push(y);
  return pick(rng, options);
}

/**
 * A new hand: a card (not one of the `recent` ones when possible), then the truth half of the time. A real
 * card's bluff is a wrong year or « imagined »; an imagined card's bluff is « it already happened ».
 */
export function dealHand(cards: readonly { id: string; kind: "reel" | "futur"; year: number }[], rng: Rng, id: string, recent: readonly string[]): PokerHand {
  const fresh = cards.filter((card) => !recent.includes(card.id));
  const card = pick(rng, fresh.length > 0 ? fresh : cards);
  const truth = rng() < 0.5;
  let variant: PokerVariant;
  let claim: number;
  if (card.kind === "reel") {
    if (truth) {
      variant = "vrai-reel";
      claim = card.year;
    } else if (rng() < 0.5) {
      variant = "bluff-annee";
      claim = wrongYear(rng, card.year);
    } else {
      variant = "bluff-imagine";
      claim = 2028 + Math.floor(rng() * 18);
    }
  } else if (truth) {
    variant = "vrai-futur";
    claim = card.year;
  } else {
    variant = "bluff-futur";
    claim = 2008 + Math.floor(rng() * 18);
  }
  return { id, card: card.id, variant, claim, phase: "annonce", call: null, outcome: null };
}

/** Whether Nova says the card is imagined (true of a « vrai-futur », false of a « bluff-imagine »): the wording shows it. */
export const claimsImagined = (variant: PokerVariant) => variant === "vrai-futur" || variant === "bluff-imagine";

/** What Nova says. The same two wordings for truths and bluffs, so the wording gives nothing away. */
export function statement(hand: Pick<PokerHand, "variant" | "claim">, title: string): string {
  return claimsImagined(hand.variant)
    ? `«${NB}${title}${NB}»${NB}: ce n’est pas encore arrivé. C’est un souvenir du futur, imaginé pour ${hand.claim}.`
    : `«${NB}${title}${NB}»${NB}: c’est arrivé, en ${hand.claim}.`;
}

/** A hint before answering: how to check, never the answer. */
export function pokerHint(imagined: boolean): string {
  return imagined
    ? `Un souvenir du futur se passe entre 2027 et 2046 et ne peut pas être prouvé. Demandez-vous si ce titre décrit plutôt quelque chose de déjà daté et vérifiable.`
    : `Un fait réel a une date précise et une source qui le prouve. Est-ce plausible avant 2026${NB}? Et cette année est-elle la bonne${NB}?`;
}

/** After the answer: was it a bluff, and the clues to spot it. */
export function pokerExplain(hand: Pick<PokerHand, "variant" | "claim">, card: { year: number; seed: string | null }): { verdict: string; clues: string[] } {
  switch (hand.variant) {
    case "vrai-reel":
      return {
        verdict: `Nova disait vrai${NB}: c’est un fait réel, daté de ${card.year} par sa source.`,
        clues: [`Une date précise, et une source sérieuse qui la confirme${NB}: ce sont les signes d’un fait réel.`],
      };
    case "bluff-annee":
      return {
        verdict: `Bluff${NB}! Ce fait a bien eu lieu, mais en ${card.year}, pas en ${hand.claim}.`,
        clues: [
          `Un vrai fait avec une fausse date est un piège courant${NB}: il a l’air sérieux.`,
          `Le bon réflexe${NB}: vérifier la date dans la source, plutôt que de se fier à sa mémoire.`,
        ],
      };
    case "bluff-imagine":
      return {
        verdict: `Bluff${NB}! Ce n’est pas un souvenir du futur${NB}: c’est un fait réel, arrivé en ${card.year}.`,
        clues: [`Présenter un fait prouvé comme une invention, c’est aussi tromper${NB}: on fait douter de ce qui est vrai.`, `Ce fait a une date et une source qui le prouvent.`],
      };
    case "vrai-futur":
      return {
        verdict: `Nova disait vrai${NB}: c’est un scénario imaginé pour ${card.year}. Aucune source ne peut prouver un futur.`,
        clues: card.seed ? [`Il s’inspire de ce qui existe déjà${NB}: ${card.seed}`] : [],
      };
    case "bluff-futur":
      return {
        verdict: `Bluff${NB}! Cela n’est jamais arrivé${NB}: c’est un souvenir du futur, imaginé pour ${card.year}.`,
        clues: [
          `Aucune source ne prouve cet événement${NB}: seule existe la recherche dont il s’inspire.`,
          ...(card.seed ? [`Ce qui existe vraiment aujourd’hui${NB}: ${card.seed}`] : []),
        ],
      };
  }
}
