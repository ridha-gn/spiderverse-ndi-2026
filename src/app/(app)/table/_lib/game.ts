// The rules of « La Table du Temps » (docs/CASINO_CHALLENGE_SPEC.md), as plain functions on plain data.
//
// The croupier deals a museum card face down: only its title, its room and its drawing. The visitor bets
// 1 to 3 « jetons de mémoire » on « Fait réel » or « Souvenir du futur », and the card turns over.
// Even money, like red or black at roulette. Chips never run out: below one, the house gives three back,
// since nothing here is real money. A card bet on rightly joins the visitor's collection.

import { chooseCard, learn, type Card, type Choice, type Kind, type Memory, type Mode } from "./croupier";
import type { Rng } from "./rng";

export const START_CHIPS = 10;
export const ROUND_SIZE = 10;
export const MAX_BET = 3;
/** What the house gives back when the visitor has no chip left. */
export const CREDIT = 3;
/** Every fifth right answer in a row pays the jackpot. */
export const JACKPOT_STREAK = 5;
export const JACKPOT = 10;
/** The hidden « 777 »: found once, it pays this once. */
export const EGG_BONUS = 7;
const HISTORY_MAX = 300;

export type Play = { id: string; arm: string; bet: number; guess: Kind; right: boolean; mode: Mode };

export type Outcome = {
  right: boolean;
  bet: number;
  /** Chips won (positive) or lost (negative), the jackpot included. */
  gain: number;
  jackpot: boolean;
  /** The house gave chips back after this play. */
  credit: boolean;
  /** The card joined the collection with this play. */
  collected: boolean;
};

export type Phase = "mise" | "revele" | "fin";

export type Round = {
  number: number;
  /** Ids of the cards dealt in this round, in order. */
  dealt: string[];
  current: Choice | null;
  phase: Phase;
  streak: number;
  last: Outcome | null;
  plays: Play[];
};

export type Table = {
  v: 1;
  chips: number;
  collection: string[];
  memory: Memory;
  history: Play[];
  mode: Mode;
  sound: boolean;
  egg: boolean;
  /** « Comment jouer » was closed: it no longer opens by itself. */
  guideSeen: boolean;
  round: Round;
};

const freshRound = (number: number): Round => ({ number, dealt: [], current: null, phase: "mise", streak: 0, last: null, plays: [] });

export const initialTable = (): Table => ({
  v: 1,
  chips: START_CHIPS,
  collection: [],
  memory: {},
  history: [],
  mode: "ia",
  sound: true,
  egg: false,
  guideSeen: false,
  round: freshRound(1),
});

/** The highest bet allowed now. */
export const maxBet = (table: Table): number => Math.max(1, Math.min(MAX_BET, table.chips));

/**
 * Deals the next card if the table is waiting for one (nothing face down, nothing turned over);
 * ends the round after ROUND_SIZE cards or when the deck is spent.
 */
export function deal(table: Table, deck: readonly Card[], rng: Rng): Table {
  const { round } = table;
  if (round.phase !== "mise" || round.current) return table;
  if (round.plays.length >= ROUND_SIZE) return { ...table, round: { ...round, phase: "fin", current: null } };
  const choice = chooseCard(deck, table.memory, { rng, mode: table.mode, exclude: round.dealt, collected: table.collection });
  if (!choice) return { ...table, round: { ...round, phase: "fin", current: null } };
  return { ...table, round: { ...round, phase: "mise", current: choice, dealt: [...round.dealt, choice.card.id], last: null } };
}

/** The visitor bets on the card waiting face down. Invalid bets change nothing. */
export function placeBet(table: Table, guess: Kind, bet: number): Table {
  const { round } = table;
  const choice = round.current;
  if (round.phase !== "mise" || !choice || !Number.isInteger(bet) || bet < 1 || bet > maxBet(table)) return table;

  const right = guess === choice.card.kind;
  const streak = right ? round.streak + 1 : 0;
  const jackpot = right && streak % JACKPOT_STREAK === 0;
  let chips = table.chips + (right ? bet : -bet) + (jackpot ? JACKPOT : 0);
  const credit = chips < 1;
  if (credit) chips = CREDIT;
  const collected = right && !table.collection.includes(choice.card.id);
  const play: Play = { id: choice.card.id, arm: choice.arm, bet, guess, right, mode: choice.mode };

  return {
    ...table,
    chips,
    collection: collected ? [...table.collection, choice.card.id] : table.collection,
    memory: learn(table.memory, choice.arm, right),
    history: [...table.history, play].slice(-HISTORY_MAX),
    round: {
      ...round,
      phase: "revele",
      streak,
      plays: [...round.plays, play],
      last: { right, bet, gain: chips - table.chips, jackpot, credit, collected },
    },
  };
}

/** After a card is turned over: the next one, or the end of the round. */
export function next(table: Table, deck: readonly Card[], rng: Rng): Table {
  if (table.round.phase !== "revele") return table;
  return deal({ ...table, round: { ...table.round, current: null, phase: "mise" } }, deck, rng);
}

/**
 * Clears the table without dealing: after a card is turned over, the next one waits (or the round ends after
 * ten); after the end of a round, a new round waits. In the casino room of the 3D visit, the wheel deals.
 */
export function clearCard(table: Table): Table {
  const { round } = table;
  if (round.phase === "fin") return { ...table, round: freshRound(round.number + 1) };
  if (round.phase !== "revele") return table;
  return { ...table, round: { ...round, current: null, last: null, phase: round.plays.length >= ROUND_SIZE ? "fin" : "mise" } };
}

const KIND_NAME: Record<Kind, string> = { reel: "fait réel", futur: "souvenir du futur" };

/** What the visitor hears once the card is turned over: won or lost, the jackpot, the house's credit, the collection. */
export function outcomeText(outcome: Outcome, kind: Kind): string {
  const chips = (n: number) => `${n} jeton${n > 1 ? "s" : ""}`;
  return [
    outcome.right
      ? `Gagné : c’était un ${KIND_NAME[kind]}. Plus ${chips(outcome.bet)}.`
      : `Perdu : c’était un ${KIND_NAME[kind]}. Moins ${chips(outcome.bet)}.`,
    outcome.jackpot ? "Jackpot : cinq bonnes réponses d’affilée, dix jetons de plus." : "",
    outcome.credit ? "La maison vous offre trois jetons : ici, on ne perd jamais pour de vrai." : "",
    outcome.collected ? "La carte rejoint votre collection." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** A new round: chips, collection and the croupier's memory are kept. */
export function newRound(table: Table, deck: readonly Card[], rng: Rng): Table {
  return deal({ ...table, round: freshRound(table.round.number + 1) }, deck, rng);
}

/** Switching between the AI croupier and pure chance. The card waiting keeps the mode it was dealt with. */
export const setMode = (table: Table, mode: Mode): Table => ({ ...table, mode });
export const setSound = (table: Table, sound: boolean): Table => ({ ...table, sound });
export const closeGuide = (table: Table): Table => (table.guideSeen ? table : { ...table, guideSeen: true });

/** The hidden « 777 »: pays once. */
export function findEgg(table: Table): Table {
  return table.egg ? table : { ...table, egg: true, chips: table.chips + EGG_BONUS };
}

/** « Votre flair »: for each bet, how many cards and how many right. Shows whether confidence was well placed. */
export function calibration(plays: readonly Play[]): { bet: number; count: number; right: number }[] {
  return [1, 2, 3].map((bet) => {
    const mine = plays.filter((play) => play.bet === bet);
    return { bet, count: mine.length, right: mine.filter((play) => play.right).length };
  });
}

/** Success rate in each mode, over the whole history: does the AI croupier make the game harder than chance? */
export function byMode(plays: readonly Play[]): Record<Mode, { count: number; right: number }> {
  const of = (mode: Mode) => {
    const mine = plays.filter((play) => play.mode === mode);
    return { count: mine.length, right: mine.filter((play) => play.right).length };
  };
  return { ia: of("ia"), hasard: of("hasard") };
}

// ---- Reading what the browser kept --------------------------------------------------------------

const isKind = (value: unknown): value is Kind => value === "reel" || value === "futur";
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : []);

function parsePlay(value: unknown, known: ReadonlySet<string>): Play | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  if (typeof p.id !== "string" || !known.has(p.id) || typeof p.arm !== "string" || !isCount(p.bet) || p.bet < 1 || p.bet > MAX_BET) return null;
  if (!isKind(p.guess) || typeof p.right !== "boolean" || (p.mode !== "ia" && p.mode !== "hasard")) return null;
  return { id: p.id, arm: p.arm, bet: p.bet, guess: p.guess, right: p.right, mode: p.mode };
}

/**
 * The table as stored in the browser, checked piece by piece against the deck: anything unknown or
 * broken is dropped, and a round that cannot be trusted starts again. Never throws.
 */
export function parseTable(raw: unknown, deck: readonly Card[]): Table {
  const fresh = initialTable();
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return fresh;
  const t = raw as Record<string, unknown>;
  const known = new Set(deck.map((card) => card.id));

  const memory: Record<string, { right: number; wrong: number }> = {};
  if (t.memory && typeof t.memory === "object") {
    for (const [arm, value] of Object.entries(t.memory as Record<string, unknown>)) {
      const r = value as { right?: unknown; wrong?: unknown } | null;
      if (r && isCount(r.right) && isCount(r.wrong)) memory[arm] = { right: r.right, wrong: r.wrong };
    }
  }
  const history = Array.isArray(t.history) ? t.history.map((p) => parsePlay(p, known)).filter((p): p is Play => p !== null).slice(-HISTORY_MAX) : [];

  let round = fresh.round;
  const r = t.round as Record<string, unknown> | undefined;
  if (r && typeof r === "object" && isCount(r.number) && r.number >= 1) {
    const dealt = strings(r.dealt).filter((id) => known.has(id));
    const plays = Array.isArray(r.plays) ? r.plays.map((p) => parsePlay(p, known)).filter((p): p is Play => p !== null) : [];
    const c = r.current as { card?: Card; arm?: string; mode?: Mode; estimate?: number; seen?: number } | null;
    const card = c?.card && deck.find((d) => d.id === c.card?.id);
    const current: Choice | null =
      card && c && (c.mode === "ia" || c.mode === "hasard") && typeof c.estimate === "number" && isCount(c.seen)
        ? { card, arm: `${card.room}:${card.kind}`, mode: c.mode, estimate: c.estimate, seen: c.seen }
        : null;
    const phase = r.phase === "mise" || r.phase === "revele" || r.phase === "fin" ? r.phase : "mise";
    const last = phase === "revele" ? (r.last as Outcome | null) : null;
    const usable = phase === "fin" || current !== null || (phase === "mise" && plays.length === dealt.length);
    if (usable && (phase !== "revele" || (last && typeof last.right === "boolean"))) {
      round = { number: r.number, dealt, current, phase, streak: isCount(r.streak) ? r.streak : 0, last, plays };
    } else {
      round = freshRound(r.number);
    }
  }

  return {
    v: 1,
    chips: isCount(t.chips) && t.chips >= 1 ? t.chips : START_CHIPS,
    collection: [...new Set(strings(t.collection).filter((id) => known.has(id)))],
    memory,
    history,
    mode: t.mode === "hasard" ? "hasard" : "ia",
    sound: t.sound !== false,
    egg: t.egg === true,
    guideSeen: t.guideSeen === true,
    round,
  };
}
