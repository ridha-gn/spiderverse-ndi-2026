// What the visitor can ask the casino, and what the server does with it. This is the only place where chips,
// cards and achievements change: the browser sends an action (`POST /api/casino`), never a new balance.
// Every game that pays has an id: the action that settles it must name it, and once paid, it is refused.

import { explain, type Kind, type Mode } from "../ai/croupier";
import type { TableCard } from "../data/deck";
import { addCopy, legendaryCount } from "../games/collection";
import { DICE_ROLLS, record, throwDice, type DiceCount, type DiceRolls } from "../games/dice";
import { JACKPOT_COST, pullReels } from "../games/jackpot";
import { dealHand, rightCall, type PokerCall } from "../games/poker";
import { newAchievements, type AchievementId } from "../games/progress";
import { ROULETTE_COST, isPeriod, spinRoulette, type PeriodId } from "../games/roulette";
import { EGG_BONUS, afterLoss, clearCard, deal, maxBet, placeBet } from "../games/table";
import type { Rng } from "../rng";
import { SPENT_MAX, fromLegacy, volume, type Table } from "./state";

const NB = " ";

export type Action =
  | { type: "hello" }
  | { type: "import"; legacy: unknown }
  | { type: "deal" }
  | { type: "bet"; game: string; guess: Kind; bet: number }
  | { type: "clear" }
  | { type: "mode"; mode: Mode }
  | { type: "sound"; on: boolean }
  | { type: "audio"; music?: boolean; musicVolume?: number; sfxVolume?: number }
  | { type: "guide" }
  | { type: "egg"; which: "code" | "die" }
  | { type: "poker-deal" }
  | { type: "poker-answer"; game: string; call: PokerCall; bet: number }
  | { type: "dice"; dice: DiceCount; rolls: DiceRolls }
  | { type: "roulette"; period: PeriodId }
  | { type: "jackpot" };

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isGame = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 64;
const isBet = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);

/** The action as sent by the browser, checked; null for anything else. */
export function parseAction(raw: unknown): Action | null {
  if (!isObj(raw) || typeof raw.type !== "string") return null;
  const a = raw;
  switch (a.type) {
    case "hello":
    case "deal":
    case "clear":
    case "guide":
    case "poker-deal":
    case "jackpot":
      return { type: a.type };
    case "import":
      return { type: "import", legacy: a.legacy };
    case "bet":
      return isGame(a.game) && (a.guess === "reel" || a.guess === "futur") && isBet(a.bet) ? { type: "bet", game: a.game, guess: a.guess, bet: a.bet } : null;
    case "mode":
      return a.mode === "ia" || a.mode === "hasard" ? { type: "mode", mode: a.mode } : null;
    case "sound":
      return typeof a.on === "boolean" ? { type: "sound", on: a.on } : null;
    case "audio": {
      const out: Extract<Action, { type: "audio" }> = { type: "audio" };
      if (a.music !== undefined) {
        if (typeof a.music !== "boolean") return null;
        out.music = a.music;
      }
      for (const key of ["musicVolume", "sfxVolume"] as const) {
        if (a[key] === undefined) continue;
        if (typeof a[key] !== "number" || !Number.isFinite(a[key])) return null;
        out[key] = volume(a[key], 0);
      }
      return Object.keys(out).length > 1 ? out : null;
    }
    case "egg":
      return a.which === "code" || a.which === "die" ? { type: "egg", which: a.which } : null;
    case "poker-answer":
      return isGame(a.game) && (a.call === "crois" || a.call === "bluff") && isBet(a.bet) ? { type: "poker-answer", game: a.game, call: a.call, bet: a.bet } : null;
    case "dice":
      return (a.dice === 1 || a.dice === 2) && DICE_ROLLS.includes(a.rolls as DiceRolls) ? { type: "dice", dice: a.dice, rolls: a.rolls as DiceRolls } : null;
    case "roulette":
      return isPeriod(a.period) ? { type: "roulette", period: a.period } : null;
    default:
      return null;
  }
}

export type Context = {
  deck: readonly TableCard[];
  rng: Rng;
  /** A new, unique game id. */
  newId: () => string;
  /** No saved game came with the action (a first visit): only then can an old save be brought over. */
  fresh: boolean;
};

export type ActError = { status: 400 | 409; message: string };
export type ActResult = { table: Table; error?: ActError; unlocked: AchievementId[] };

const ALREADY: ActError = { status: 409, message: `Cette partie a déjà été jouée${NB}: elle ne peut pas être payée deux fois.` };
const bad = (message: string): ActError => ({ status: 400, message });
const spend = (table: Table, id: string): string[] => [...table.spent, id].slice(-SPENT_MAX);

/** Applies one action. An action that cannot apply changes nothing and says why. */
export function act(before: Table, action: Action, ctx: Context): ActResult {
  const result = apply(before, action, ctx);
  if (result.error) return { table: before, error: result.error, unlocked: [] };
  const table = result.table;
  const unlocked = newAchievements(table.achievements, { stats: table.stats, legendary: legendaryCount(table.collection) });
  return { table: unlocked.length > 0 ? { ...table, achievements: [...table.achievements, ...unlocked] } : table, unlocked };
}

function apply(table: Table, action: Action, ctx: Context): { table: Table; error?: ActError } {
  const { deck, rng } = ctx;
  const cardOf = (id: string) => deck.find((card) => card.id === id);

  switch (action.type) {
    case "hello":
      return { table };

    case "import":
      if (!ctx.fresh) return { table, error: bad("Une partie est déjà en cours dans ce navigateur.") };
      return { table: fromLegacy(action.legacy, deck) };

    case "deal": {
      const after = deal(table, deck, rng, ctx.newId());
      if (after === table) return { table };
      const dealt = after.round.current !== null && after.round.current !== table.round.current;
      return { table: dealt ? { ...after, stats: { ...after.stats, spins: after.stats.spins + 1 } } : after };
    }

    case "bet": {
      const { round } = table;
      if (round.phase !== "mise" || !round.current || round.game !== action.game) {
        return { table, error: table.spent.includes(action.game) ? ALREADY : bad("Aucune carte n’attend cette mise.") };
      }
      if (action.bet < 1 || action.bet > maxBet(table.chips)) return { table, error: bad(`Misez de 1 à ${maxBet(table.chips)} jetons.`) };
      let after = placeBet(table, action.guess, action.bet);
      const last = after.round.last!;
      const card = cardOf(round.current.card.id);
      if (last.right && card) {
        const { collection, gain } = addCopy(after.collection, card);
        after = { ...after, collection, points: after.points + gain.points, round: { ...after.round, last: { ...last, won: gain } } };
      }
      return { table: { ...after, spent: spend(table, action.game) } };
    }

    case "clear":
      return { table: clearCard(table) };

    case "mode":
      return { table: { ...table, mode: action.mode } };

    case "sound":
      return { table: { ...table, sound: action.on } };

    case "audio":
      return {
        table: {
          ...table,
          music: action.music ?? table.music,
          musicVolume: action.musicVolume ?? table.musicVolume,
          sfxVolume: action.sfxVolume ?? table.sfxVolume,
        },
      };

    case "guide":
      return { table: { ...table, guideSeen: true } };

    case "egg":
      if (table.eggs[action.which]) return { table };
      return { table: { ...table, chips: table.chips + EGG_BONUS, eggs: { ...table.eggs, [action.which]: true } } };

    case "poker-deal": {
      // A statement waiting for an answer stays: asking again does not change it for an easier one.
      if (table.poker?.phase === "annonce") return { table };
      const hand = dealHand(deck, rng, ctx.newId(), table.pokerRecent);
      return { table: { ...table, poker: hand, pokerRecent: [...table.pokerRecent, hand.card].slice(-6) } };
    }

    case "poker-answer": {
      const hand = table.poker;
      if (!hand || hand.phase !== "annonce" || hand.id !== action.game) {
        return { table, error: table.spent.includes(action.game) ? ALREADY : bad("Nova n’attend pas de réponse à cette annonce.") };
      }
      if (action.bet < 1 || action.bet > maxBet(table.chips)) return { table, error: bad(`Misez de 1 à ${maxBet(table.chips)} jetons.`) };
      const right = action.call === rightCall(hand.variant);
      const { chips, credit } = afterLoss(table.chips + (right ? action.bet : -action.bet));
      const caught = right && action.call === "bluff";
      return {
        table: {
          ...table,
          chips,
          poker: { ...hand, phase: "revele", call: action.call, outcome: { right, bet: action.bet, gain: chips - table.chips, credit } },
          stats: {
            ...table.stats,
            pokerPlayed: table.stats.pokerPlayed + 1,
            pokerRight: table.stats.pokerRight + (right ? 1 : 0),
            bluffsCaught: table.stats.bluffsCaught + (caught ? 1 : 0),
          },
          spent: spend(table, action.game),
        },
      };
    }

    case "dice": {
      const { results, faces } = throwDice(rng, action.dice, action.rolls);
      return {
        table: {
          ...table,
          dice: record(table.dice, action.dice, results),
          diceLast: { dice: action.dice, results, faces },
          stats: { ...table.stats, diceRolled: table.stats.diceRolled + action.rolls * action.dice },
        },
      };
    }

    case "roulette": {
      if (table.chips < ROULETTE_COST + 1) {
        return { table, error: bad(`La roulette coûte ${ROULETTE_COST} jetons et vous en laisse au moins un${NB}: il vous en faut ${ROULETTE_COST + 1}. Gagnez-en à la Table du Temps ou au Poker des Souvenirs.`) };
      }
      const card = spinRoulette(deck, action.period, rng);
      if (!card) return { table, error: bad("Aucune carte dans cette période.") };
      const { collection, gain } = addCopy(table.collection, card);
      const id = ctx.newId();
      return {
        table: {
          ...table,
          chips: table.chips - ROULETTE_COST,
          collection,
          points: table.points + gain.points,
          roulette: { id, period: action.period, card: card.id, won: gain, credit: false },
          stats: { ...table.stats, roulette: table.stats.roulette + 1 },
          spent: spend(table, id),
        },
      };
    }

    case "jackpot": {
      if (table.chips < JACKPOT_COST + 1) {
        return { table, error: bad(`Le jackpot coûte ${JACKPOT_COST} jetons et vous en laisse au moins un${NB}: il vous en faut ${JACKPOT_COST + 1}. Gagnez-en à la Table du Temps ou au Poker des Souvenirs.`) };
      }
      const pulled = pullReels(deck, rng);
      const id = ctx.newId();
      let collection = table.collection;
      let won = null;
      if (pulled.card) {
        const added = addCopy(collection, pulled.card, true);
        collection = added.collection;
        won = added.gain;
      }
      return {
        table: {
          ...table,
          chips: table.chips - JACKPOT_COST,
          collection,
          points: table.points + (won?.points ?? 0),
          jackpot: {
            id,
            reels: pulled.reels,
            card: pulled.card?.id ?? null,
            from: { room: pulled.from.room.id, year: pulled.from.year.id, impact: pulled.from.impact.id },
            won,
            credit: false,
          },
          stats: { ...table.stats, jackpot: table.stats.jackpot + 1 },
          spent: spend(table, id),
        },
      };
    }
  }
}

/** « Pourquoi cette carte ? », written on the server where Nova's reasons are known. */
export function whyText(table: Table, deck: readonly TableCard[]): string | null {
  const choice = table.round.current;
  if (!choice || table.round.phase !== "revele") return null;
  const card = deck.find((c) => c.id === choice.card.id);
  return card ? explain(choice, card.roomName) : null;
}
