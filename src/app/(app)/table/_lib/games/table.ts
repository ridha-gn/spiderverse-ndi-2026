// « La Table du Temps », the casino's main game (docs/CASINO_CHALLENGE_SPEC.md), as plain functions on plain data.
//
// The « Roue des Connaissances » deals a museum card face down: only its title, its room and its drawing. The
// visitor bets 1 to 3 « jetons de mémoire » on « Fait réel » or « Souvenir du futur », and the card turns over.
// Even money, like red or black at roulette. Chips never run out: below one, the house gives three back, since
// nothing here is real money. A card bet on rightly joins the visitor's collection (a duplicate gives points).
// These functions run on the server (store/actions.ts): the browser never computes its own winnings.

import { chooseCard, learn, type Card, type Choice, type Kind } from "../ai/croupier";
import { levelOf } from "../ai/levels";
import type { Rng } from "../rng";
import type { Gain } from "./collection";
import type { Table } from "../store/state";

const NB = " ";

export const START_CHIPS = 10;
export const ROUND_SIZE = 10;
export const MAX_BET = 3;
/** What the house gives back when the visitor has no chip left. */
export const CREDIT = 3;
/** Every fifth right answer in a row pays a bonus. */
export const BONUS_STREAK = 5;
export const STREAK_BONUS = 10;
/** The hidden « 777 » and the golden die: each pays this once. */
export const EGG_BONUS = 7;
export const HISTORY_MAX = 300;
/** Cards dealt among the visitor's last ten are avoided when their kind has others. */
export const RECENT_MAX = 10;

export type Play = { id: string; arm: string; bet: number; guess: Kind; right: boolean; mode: "ia" | "hasard" };

export type Outcome = {
  right: boolean;
  bet: number;
  /** Chips won (positive) or lost (negative), the bonus included. */
  gain: number;
  /** Five right answers in a row: the « Série de 5 » bonus. */
  bonus: boolean;
  /** The house gave chips back after this play. */
  credit: boolean;
  /** The copy of the card won with this play, if the bet was right. */
  won: Gain | null;
};

export type Phase = "mise" | "revele" | "fin";

export type Round = {
  number: number;
  /** Ids of the cards dealt in this round, in order. */
  dealt: string[];
  current: Choice | null;
  /** The id of the deal waiting for a bet: a bet must name it, and a deal is paid once. */
  game: string | null;
  phase: Phase;
  streak: number;
  last: Outcome | null;
  plays: Play[];
};

export const freshRound = (number: number): Round => ({ number, dealt: [], current: null, game: null, phase: "mise", streak: 0, last: null, plays: [] });

/** The highest bet allowed now. */
export const maxBet = (chips: number): number => Math.max(1, Math.min(MAX_BET, chips));

/** Chips after a loss or a spend: below one, the house gives CREDIT back. */
export function afterLoss(chips: number): { chips: number; credit: boolean } {
  return chips < 1 ? { chips: CREDIT, credit: true } : { chips, credit: false };
}

/**
 * Deals the next card if the table is waiting for one (nothing face down, nothing turned over); ends the round
 * after ROUND_SIZE cards or when the deck is spent. `game` is the new deal's id.
 */
export function deal(table: Table, deck: readonly Card[], rng: Rng, game: string): Table {
  const { round } = table;
  if (round.phase !== "mise" || round.current) return table;
  if (round.plays.length >= ROUND_SIZE) return { ...table, round: { ...round, phase: "fin", current: null, game: null } };
  const owned = Object.keys(table.collection);
  // The level (levels.ts) sets the difficulty inside the kind of card Nova chose: common cards (2006–2016) for
  // levels 1–2, rare ones (2017–2026) from level 3. Imagined cards are all « épique »: no preference among them.
  const want = levelOf(table.memory).level <= 2 ? "commune" : "rare";
  const prefer = (card: Card) => "rarity" in card && card.rarity === want;
  const recent = table.history.slice(-RECENT_MAX).map((play) => play.id);
  const choice = chooseCard(deck, table.memory, { rng, mode: table.mode, exclude: round.dealt, collected: owned, recent, prefer });
  if (!choice) return { ...table, round: { ...round, phase: "fin", current: null, game: null } };
  return { ...table, round: { ...round, phase: "mise", current: choice, game, dealt: [...round.dealt, choice.card.id], last: null } };
}

/** The visitor bets on the card waiting face down. Invalid bets change nothing. The copy won is added by the caller. */
export function placeBet(table: Table, guess: Kind, bet: number): Table {
  const { round } = table;
  const choice = round.current;
  if (round.phase !== "mise" || !choice || !Number.isInteger(bet) || bet < 1 || bet > maxBet(table.chips)) return table;

  const right = guess === choice.card.kind;
  const streak = right ? round.streak + 1 : 0;
  const bonus = right && streak % BONUS_STREAK === 0;
  const { chips, credit } = afterLoss(table.chips + (right ? bet : -bet) + (bonus ? STREAK_BONUS : 0));
  const play: Play = { id: choice.card.id, arm: choice.arm, bet, guess, right, mode: choice.mode };

  return {
    ...table,
    chips,
    memory: learn(table.memory, choice.arm, right),
    history: [...table.history, play].slice(-HISTORY_MAX),
    stats: { ...table.stats, bestStreak: Math.max(table.stats.bestStreak, streak) },
    round: {
      ...round,
      phase: "revele",
      streak,
      game: null,
      plays: [...round.plays, play],
      last: { right, bet, gain: chips - table.chips, bonus, credit, won: null },
    },
  };
}

/**
 * Clears the table without dealing: after a card is turned over, the wheel waits for the next spin (or the
 * round ends after ten); after the end of a round, a new round waits.
 */
export function clearCard(table: Table): Table {
  const { round } = table;
  if (round.phase === "fin") return { ...table, round: freshRound(round.number + 1) };
  if (round.phase !== "revele") return table;
  return { ...table, round: { ...round, current: null, game: null, last: null, phase: round.plays.length >= ROUND_SIZE ? "fin" : "mise" } };
}

const KIND_NAME: Record<Kind, string> = { reel: "fait réel", futur: "souvenir du futur" };
const chipsText = (n: number) => `${n} jeton${n > 1 ? "s" : ""}`;

/** What the visitor hears once the card is turned over: won or lost, the bonus, the house's credit, the collection. */
export function outcomeText(outcome: Outcome, kind: Kind): string {
  return [
    outcome.right
      ? `Gagné${NB}: c’était un ${KIND_NAME[kind]}. Plus ${chipsText(outcome.bet)}.`
      : `Perdu${NB}: c’était un ${KIND_NAME[kind]}. Moins ${chipsText(outcome.bet)}.`,
    outcome.bonus ? `Série de cinq${NB}: cinq bonnes réponses d’affilée, dix jetons de plus.` : "",
    outcome.credit ? `La maison vous offre trois jetons${NB}: ici, on ne perd jamais pour de vrai.` : "",
    outcome.won?.isNew ? "La carte rejoint votre collection." : "",
    outcome.won && !outcome.won.isNew && outcome.won.points > 0 ? `Doublon${NB}: ${outcome.won.points} point${outcome.won.points > 1 ? "s" : ""} de collection.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** « Votre flair »: for each bet, how many cards and how many right. Shows whether confidence was well placed. */
export function calibration(plays: readonly Play[]): { bet: number; count: number; right: number }[] {
  return [1, 2, 3].map((bet) => {
    const mine = plays.filter((play) => play.bet === bet);
    return { bet, count: mine.length, right: mine.filter((play) => play.right).length };
  });
}

/** Success rate in each mode, over the whole history: does the AI croupier make the game harder than chance? */
export function byMode(plays: readonly Play[]): Record<"ia" | "hasard", { count: number; right: number }> {
  const of = (mode: "ia" | "hasard") => {
    const mine = plays.filter((play) => play.mode === mode);
    return { count: mine.length, right: mine.filter((play) => play.right).length };
  };
  return { ia: of("ia"), hasard: of("hasard") };
}
