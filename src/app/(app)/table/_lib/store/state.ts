// Everything the casino keeps about one visitor: chips, collection, what Nova learned, the games in progress,
// achievements. It is the server's to change (actions.ts): the browser keeps it sealed (server/token.ts) and
// only ever sees `viewOf` (view.ts). Reading it back is careful: anything unknown or broken is dropped, and a
// game that cannot be trusted starts again. Never throws.

import type { Card, Choice, Memory, Mode } from "../ai/croupier";
import { type Collection } from "../games/collection";
import { emptyDice, type DiceCount, type DiceStats } from "../games/dice";
import type { Reels } from "../games/jackpot";
import type { PokerCall, PokerHand, PokerOutcome, PokerVariant } from "../games/poker";
import { emptyStats, isAchievement, type AchievementId, type Stats } from "../games/progress";
import { isPeriod, type PeriodId } from "../games/roulette";
import type { Gain } from "../games/collection";
import { HISTORY_MAX, MAX_BET, START_CHIPS, freshRound, type Outcome, type Play, type Round } from "../games/table";

export type RouletteResult = { id: string; period: PeriodId; card: string; won: Gain; credit: boolean };
export type JackpotResult = {
  id: string;
  reels: Reels;
  /** The card the reels describe together, or null. */
  card: string | null;
  /** The card each reel came from. */
  from: { room: string; year: string; impact: string };
  won: Gain | null;
  credit: boolean;
};

export type Table = {
  v: 2;
  chips: number;
  collection: Collection;
  /** Collection points, from duplicates. */
  points: number;
  memory: Memory;
  history: Play[];
  mode: Mode;
  /** The sound effects: on (quietly) until the visitor turns them off. */
  sound: boolean;
  /** The music: on, quiet, from the visitor's first click, until they turn it off (the user's choice, 4 December). */
  music: boolean;
  /** Volumes, 0 to 100. */
  musicVolume: number;
  sfxVolume: number;
  /** The hidden « 777 » and the golden die of the 3D room: each pays once. */
  eggs: { code: boolean; die: boolean };
  /** « Comment jouer » was closed: it no longer opens by itself. */
  guideSeen: boolean;
  round: Round;
  poker: PokerHand | null;
  /** The last cards of the poker, not dealt again too soon. */
  pokerRecent: string[];
  dice: DiceStats;
  diceLast: { dice: DiceCount; results: number[]; faces?: number[] } | null;
  roulette: RouletteResult | null;
  jackpot: JackpotResult | null;
  stats: Stats;
  achievements: AchievementId[];
  /** Ids of the last games paid: a game is never paid twice. */
  spent: string[];
};

export const SPENT_MAX = 40;
/** The volumes a visitor starts with, out of 100. */
export const MUSIC_VOLUME = 25;
export const SFX_VOLUME = 80;

/** A volume from 0 to 100, whole; `fallback` for anything that is not a number. */
export function volume(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(Math.min(100, Math.max(0, value))) : fallback;
}

export const initialTable = (): Table => ({
  v: 2,
  chips: START_CHIPS,
  collection: {},
  points: 0,
  memory: {},
  history: [],
  mode: "ia",
  sound: true,
  music: true,
  musicVolume: MUSIC_VOLUME,
  sfxVolume: SFX_VOLUME,
  eggs: { code: false, die: false },
  guideSeen: false,
  round: freshRound(1),
  poker: null,
  pokerRecent: [],
  dice: emptyDice(),
  diceLast: null,
  roulette: null,
  jackpot: null,
  stats: emptyStats(),
  achievements: [],
  spent: [],
});

// ---- Checks ---------------------------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isKind = (value: unknown): value is "reel" | "futur" => value === "reel" || value === "futur";
const isMode = (value: unknown): value is Mode => value === "ia" || value === "hasard";
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 1e9;
const isId = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 64;
const strings = (value: unknown, max: number): string[] => (Array.isArray(value) ? value.filter(isId).slice(-max) : []);
const counts = (value: unknown, length: number): number[] | null =>
  Array.isArray(value) && value.length === length && value.every(isCount) ? [...value] : null;

function parsePlay(value: unknown, known: ReadonlySet<string>): Play | null {
  if (!isObj(value)) return null;
  const p = value;
  if (!isId(p.id) || !known.has(p.id) || typeof p.arm !== "string" || !isCount(p.bet) || p.bet < 1 || p.bet > MAX_BET) return null;
  if (!isKind(p.guess) || typeof p.right !== "boolean" || !isMode(p.mode)) return null;
  return { id: p.id, arm: p.arm, bet: p.bet, guess: p.guess, right: p.right, mode: p.mode };
}

function parseGain(value: unknown, known: ReadonlySet<string>): Gain | null {
  if (!isObj(value) || !isId(value.card) || !known.has(value.card) || !isCount(value.points)) return null;
  return { card: value.card, isNew: value.isNew === true, legendary: value.legendary === true, points: value.points };
}

function parseOutcome(value: unknown, known: ReadonlySet<string>): Outcome | null {
  if (!isObj(value) || typeof value.right !== "boolean" || !isCount(value.bet) || typeof value.gain !== "number") return null;
  return { right: value.right, bet: value.bet, gain: value.gain, bonus: value.bonus === true, credit: value.credit === true, won: parseGain(value.won, known) };
}

function parseRound(value: unknown, deck: readonly Card[], known: ReadonlySet<string>): Round {
  if (!isObj(value) || !isCount(value.number) || value.number < 1) return freshRound(1);
  const r = value;
  const number = value.number;
  const dealt = strings(r.dealt, 100).filter((id) => known.has(id));
  const plays = Array.isArray(r.plays) ? r.plays.map((p) => parsePlay(p, known)).filter((p): p is Play => p !== null) : [];
  const c = isObj(r.current) ? r.current : null;
  const cardId = c && isObj(c.card) ? c.card.id : null;
  const card = deck.find((d) => d.id === cardId);
  const current: Choice | null =
    card && c && isMode(c.mode) && typeof c.estimate === "number" && isCount(c.seen)
      ? { card, arm: `${card.room}:${card.kind}`, mode: c.mode, estimate: c.estimate, seen: c.seen }
      : null;
  const phase = r.phase === "mise" || r.phase === "revele" || r.phase === "fin" ? r.phase : "mise";
  const last = phase === "revele" ? parseOutcome(r.last, known) : null;
  const game = phase === "mise" && current && isId(r.game) ? r.game : null;
  const usable =
    phase === "fin" ||
    (phase === "mise" && current !== null && game !== null) ||
    (phase === "mise" && current === null && plays.length === dealt.length) ||
    (phase === "revele" && current !== null && last !== null);
  if (!usable) return freshRound(number);
  return { number, dealt, current, game, phase, streak: isCount(r.streak) ? r.streak : 0, last, plays };
}

const VARIANTS: readonly PokerVariant[] = ["vrai-reel", "bluff-annee", "bluff-imagine", "vrai-futur", "bluff-futur"];

function parsePoker(value: unknown, known: ReadonlySet<string>): PokerHand | null {
  if (!isObj(value) || !isId(value.id) || !isId(value.card) || !known.has(value.card)) return null;
  if (!VARIANTS.includes(value.variant as PokerVariant) || !isCount(value.claim)) return null;
  const phase = value.phase === "revele" ? "revele" : "annonce";
  const call = value.call === "crois" || value.call === "bluff" ? (value.call as PokerCall) : null;
  const o = isObj(value.outcome) ? value.outcome : null;
  const outcome: PokerOutcome | null =
    o && typeof o.right === "boolean" && isCount(o.bet) && typeof o.gain === "number" ? { right: o.right, bet: o.bet, gain: o.gain, credit: o.credit === true } : null;
  if (phase === "revele" && (!call || !outcome)) return null;
  return { id: value.id, card: value.card, variant: value.variant as PokerVariant, claim: value.claim, phase, call, outcome };
}

function parseRoulette(value: unknown, known: ReadonlySet<string>): RouletteResult | null {
  if (!isObj(value) || !isId(value.id) || !isPeriod(value.period) || !isId(value.card) || !known.has(value.card)) return null;
  const won = parseGain(value.won, known);
  return won ? { id: value.id, period: value.period, card: value.card, won, credit: value.credit === true } : null;
}

function parseJackpot(value: unknown, known: ReadonlySet<string>): JackpotResult | null {
  if (!isObj(value) || !isId(value.id) || !isObj(value.reels) || !isObj(value.from)) return null;
  const { reels, from } = value;
  if (typeof reels.room !== "string" || !isCount(reels.year) || typeof reels.impact !== "string") return null;
  if (![from.room, from.year, from.impact].every((id) => isId(id) && known.has(id))) return null;
  const card = isId(value.card) && known.has(value.card) ? value.card : null;
  return {
    id: value.id,
    reels: { room: reels.room, year: reels.year, impact: reels.impact },
    card,
    from: { room: from.room as string, year: from.year as string, impact: from.impact as string },
    won: card ? parseGain(value.won, known) : null,
    credit: value.credit === true,
  };
}

/** The visitor's state as stored, checked piece by piece against the deck. A fresh state for anything else. */
export function parseTable(raw: unknown, deck: readonly Card[]): Table {
  const fresh = initialTable();
  if (!isObj(raw) || raw.v !== 2) return fresh;
  const t = raw;
  const known = new Set(deck.map((card) => card.id));

  const memory: Record<string, { right: number; wrong: number }> = {};
  if (isObj(t.memory)) {
    for (const [arm, value] of Object.entries(t.memory)) {
      if (isObj(value) && isCount(value.right) && isCount(value.wrong) && arm.length <= 40) memory[arm] = { right: value.right, wrong: value.wrong };
    }
  }
  const collection: Record<string, { copies: number; legendary: boolean }> = {};
  if (isObj(t.collection)) {
    for (const [id, value] of Object.entries(t.collection)) {
      if (known.has(id) && isObj(value) && isCount(value.copies) && value.copies >= 1) collection[id] = { copies: value.copies, legendary: value.legendary === true };
    }
  }
  const s = isObj(t.stats) ? t.stats : {};
  const stats = emptyStats();
  for (const key of Object.keys(stats) as (keyof typeof stats)[]) if (isCount(s[key])) stats[key] = s[key] as number;
  const eggs = isObj(t.eggs) ? t.eggs : {};
  const dice = isObj(t.dice) ? t.dice : {};
  const last = isObj(t.diceLast) ? t.diceLast : null;
  const lastDice = last && (last.dice === 1 || last.dice === 2) ? (last.dice as DiceCount) : null;
  const lastResults = last && Array.isArray(last.results) && last.results.length <= 100 && last.results.every(isCount) ? (last.results as number[]) : null;

  const lastFaces =
    last && lastResults && lastDice && lastResults.length > 0 && Array.isArray(last.faces) && last.faces.length === lastDice &&
    last.faces.every((f) => Number.isInteger(f) && f >= 1 && f <= 6) &&
    (last.faces as number[]).reduce((a, b) => a + b, 0) === lastResults[lastResults.length - 1]
      ? (last.faces as number[])
      : undefined;

  return {
    v: 2,
    chips: isCount(t.chips) && t.chips >= 1 ? t.chips : START_CHIPS,
    collection,
    points: isCount(t.points) ? t.points : 0,
    memory,
    history: Array.isArray(t.history) ? t.history.map((p) => parsePlay(p, known)).filter((p): p is Play => p !== null).slice(-HISTORY_MAX) : [],
    mode: isMode(t.mode) ? t.mode : "ia",
    sound: t.sound === true,
    // A save from before the music existed gets the new default (on); a visitor who turned it off keeps it off.
    music: typeof t.music === "boolean" ? t.music : true,
    musicVolume: volume(t.musicVolume, MUSIC_VOLUME),
    sfxVolume: volume(t.sfxVolume, SFX_VOLUME),
    eggs: { code: eggs.code === true, die: eggs.die === true },
    guideSeen: t.guideSeen === true,
    round: parseRound(t.round, deck, known),
    poker: parsePoker(t.poker, known),
    pokerRecent: strings(t.pokerRecent, 6).filter((id) => known.has(id)),
    dice: { one: counts(dice.one, 6) ?? emptyDice().one, two: counts(dice.two, 11) ?? emptyDice().two },
    diceLast: lastDice && lastResults ? { dice: lastDice, results: lastResults, ...(lastFaces ? { faces: lastFaces } : {}) } : null,
    roulette: parseRoulette(t.roulette, known),
    jackpot: parseJackpot(t.jackpot, known),
    stats,
    achievements: Array.isArray(t.achievements) ? [...new Set(t.achievements.filter(isAchievement))] : [],
    spent: strings(t.spent, SPENT_MAX),
  };
}

/**
 * A game saved by the first version of the table (browser only, `musee-table-v1`), brought over once. Its chips
 * were never checked by a server, so they are capped; the collection and what Nova learned are kept.
 */
export const LEGACY_CHIPS_MAX = 40;

export function fromLegacy(raw: unknown, deck: readonly Card[]): Table {
  const fresh = initialTable();
  if (!isObj(raw) || raw.v !== 1) return fresh;
  const known = new Set(deck.map((card) => card.id));
  const t = raw;
  const v2 = parseTable(
    {
      ...fresh,
      chips: isCount(t.chips) ? Math.min(t.chips, LEGACY_CHIPS_MAX) : START_CHIPS,
      memory: t.memory,
      history: t.history,
      mode: t.mode,
      eggs: { code: t.egg === true, die: false },
      guideSeen: t.guideSeen === true,
      collection: Object.fromEntries(strings(t.collection, 500).filter((id) => known.has(id)).map((id) => [id, { copies: 1, legendary: false }])),
    },
    deck,
  );
  return v2;
}
