// The casino's tables in the 3D visit, without three.js: what the dice table's controls are, which keys drive
// them, and what its screen and words say. The room (_three/casino-room.ts) and the page both read it.

import { frequencies, lesson, theory, total, diceValues, type DiceCount, type DiceRolls, type DiceStats } from "../../(app)/table/_lib/games/dice";
import type { CasinoObject } from "./casino";

const NB = "\u00a0";

/**
 * The games played on a table in the room, not on a side panel: the dice, the roulette (its rules: casino-roulette.ts),
 * the jackpot, on its slot machine (casino-jackpot.ts), and on a computer the poker, at its big oval table
 * (casino-poker.ts).
 */
export type TableGame = "des" | "roulette" | "jackpot" | "poker";
/**
 * The games played on their table everywhere: the dice, the roulette and the jackpot. The poker is played at its table
 * on a computer only (POKER_COMPUTER); elsewhere, like every other station of the casino (the Roue, Nova, the case, the
 * board, the golden die), it keeps its side panel.
 */
export const TABLE_GAMES: readonly TableGame[] = ["des", "roulette", "jackpot"];
/** A computer: a fine pointer (a mouse) and a wide screen. Only there are the poker's card and chips moved by hand. */
export const POKER_COMPUTER = "(pointer: fine) and (min-width: 1024px)";
/** Whether a station is played at its table: `computer` is whether POKER_COMPUTER matches (the poker's table needs it). */
export const playsOnTable = (id: CasinoObject, computer = false): id is TableGame =>
  (TABLE_GAMES as readonly string[]).includes(id) || (computer && id === "poker");

/**
 * A button of the table: the two plates choose the number of dice (pressed or not), the chips throw. `short` is what is
 * written on the piece in the room and on the page's button; the button's name starts with it (what a voice-control
 * user says is what they see), followed by `detail` when the short label needs words (« ×1 — Lancer une fois »).
 * `label` is the full name, for the room's pointer prompt and the audience measure.
 */
export type TableControl = { id: string; label: string; short: string; detail: string | null; pressed: boolean | null; disabled: boolean };

export type DiceControlId = "un-de" | "deux-des" | "x1" | "x10" | "x100";
/** The control the keyboard starts on. */
export const DICE_START_FOCUS: DiceControlId = "x1";

export function diceControls(dice: DiceCount, busy: boolean): TableControl[] {
  return [
    { id: "un-de", label: "Un dé", short: `1${NB}dé`, detail: null, pressed: dice === 1, disabled: busy },
    { id: "deux-des", label: "Deux dés", short: `2${NB}dés`, detail: null, pressed: dice === 2, disabled: busy },
    { id: "x1", label: "Lancer une fois", short: "×1", detail: "Lancer une fois", pressed: null, disabled: busy },
    { id: "x10", label: "Lancer 10 fois", short: "×10", detail: "Lancer 10 fois", pressed: null, disabled: busy },
    { id: "x100", label: "Lancer 100 fois", short: "×100", detail: "Lancer 100 fois", pressed: null, disabled: busy },
  ];
}

export type DiceIntent = { type: "dice"; dice: DiceCount } | { type: "throw"; rolls: DiceRolls } | { type: "move"; by: -1 | 1 } | { type: "activate" };

/** The keys of the table; E is not one of them: it belongs to the visit and leaves the table. */
export function diceKey(code: string): DiceIntent | null {
  switch (code) {
    case "Digit1":
    case "Numpad1":
      return { type: "dice", dice: 1 };
    case "Digit2":
    case "Numpad2":
      return { type: "dice", dice: 2 };
    case "KeyT":
      return { type: "throw", rolls: 10 };
    case "KeyC":
      return { type: "throw", rolls: 100 };
    case "ArrowLeft":
      return { type: "move", by: -1 };
    case "ArrowRight":
      return { type: "move", by: 1 };
    case "Space":
    case "Enter":
    case "NumpadEnter":
      return { type: "activate" };
    default:
      return null;
  }
}

export function controlIntent(id: DiceControlId): DiceIntent {
  switch (id) {
    case "un-de":
      return { type: "dice", dice: 1 };
    case "deux-des":
      return { type: "dice", dice: 2 };
    case "x1":
      return { type: "throw", rolls: 1 };
    case "x10":
      return { type: "throw", rolls: 10 };
    case "x100":
      return { type: "throw", rolls: 100 };
  }
}

/** The last throw, as the server keeps it; `faces` may be missing on an old save. */
export type DiceLast = { dice: DiceCount; results: number[]; faces?: number[] } | null;

/** What the dice table's screen shows; `counts` are the throws behind `observed`, one per value (the fill reads them). */
export type DiceScreen = { title: string; big: string; values: number[]; theory: number[]; observed: number[]; counts: number[]; throws: string; lesson: string };

const countOf = (stats: DiceStats, dice: DiceCount) => total(dice === 1 ? stats.one : stats.two);

const throwsText = (n: number) => (n === 0 ? "Aucun lancer" : n === 1 ? "1 lancer" : `${n} lancers`);

/** The last throw's total, from its faces or (an old save) its result. */
const lastTotal = (last: NonNullable<DiceLast>) => (last.faces?.length ? last.faces.reduce((a, b) => a + b, 0) : last.results[last.results.length - 1]);

function bigText(dice: DiceCount, last: DiceLast): string {
  if (!last || last.dice !== dice) return "Lancez les dés";
  const faces = last.faces;
  if (dice === 1) return String(faces?.[0] ?? last.results[last.results.length - 1]);
  if (faces && faces.length === 2) return `${faces[0]} + ${faces[1]} = ${faces[0] + faces[1]}`;
  return `Total ${lastTotal(last)}`;
}

/** True when `to` can fill from `from`: the same histogram (same values), with other counts. */
export function canFill(from: DiceScreen, to: DiceScreen): boolean {
  return from.values.join() === to.values.join() && from.counts.join() !== to.counts.join();
}

/**
 * The screen `to` while its histogram fills from `from`'s, at `t` from 0 to 1: each value's count goes from the old one
 * to the new one in whole throws, and the bars show the frequencies of those counts. Everything else is `to`'s already
 * (the result and the lesson show at once). At 1 it is `to`; histograms that differ (another number of dice) do not fill.
 */
export function fillScreen(from: DiceScreen, to: DiceScreen, t: number): DiceScreen {
  if (t >= 1 || from.values.join() !== to.values.join()) return to;
  const k = Math.max(0, t);
  const counts = to.counts.map((c, i) => {
    const before = from.counts[i] ?? 0;
    return before + Math.round((c - before) * k);
  });
  const n = counts.reduce((a, b) => a + b, 0);
  return { ...to, counts, observed: counts.map((c) => (n > 0 ? c / n : 0)) };
}

export function diceScreen(stats: DiceStats, dice: DiceCount, last: DiceLast): DiceScreen {
  return {
    title: "Dés du Futur",
    big: bigText(dice, last),
    values: diceValues(dice),
    theory: theory(dice),
    observed: frequencies(stats, dice),
    counts: [...(dice === 1 ? stats.one : stats.two)],
    throws: throwsText(countOf(stats, dice)),
    lesson: lesson(stats, dice),
  };
}

/** The big line of a table's screen when the casino refuses a move (spec §5.1: the refusal shows on the screen too). */
export const REFUSED_BIG = "Mise refusée";

/**
 * The dice screen while a move is refused: the same histogram (nothing was thrown), « Mise refusée » in large type, the
 * number of dice where the throws are counted, and the server's French message where the lesson goes. The bar shows the
 * normal screen again at the next choice or throw.
 */
export function diceRefusedScreen(stats: DiceStats, dice: DiceCount, last: DiceLast, message: string): DiceScreen {
  return { ...diceScreen(stats, dice, last), big: REFUSED_BIG, throws: dice === 1 ? "Un dé" : "Deux dés", lesson: message };
}

/** The faces the dice show before any throw. */
export const DICE_IDLE_FACES = [5, 3] as const;

/**
 * The faces the dice lie on at rest for the last throw: its own faces; on an old save without them, the server's face
 * with one die, and with two the idle faces if they add up to its total, else the first pair a ≤ b that does (so the
 * dice never contradict the screen). Null: no throw, the dice show the idle faces.
 */
export function restingFaces(last: DiceLast): number[] | null {
  if (!last) return null;
  if (last.faces?.length) return last.faces;
  const result = last.results[last.results.length - 1];
  if (result === undefined) return null;
  if (last.dice === 1) return [result];
  const [a, b] = DICE_IDLE_FACES;
  if (a + b === result) return [a, b];
  for (let low = 1; low <= 6; low++) {
    const high = result - low;
    if (high >= low && high <= 6) return [low, high];
  }
  return null;
}

function lastWords(last: NonNullable<DiceLast>): string {
  const faces = last.faces;
  if (last.dice === 1) return `Dernier lancer${NB}: ${faces?.[0] ?? lastTotal(last)}.`;
  if (faces && faces.length === 2) return `Dernier lancer${NB}: ${faces[0]} et ${faces[1]}, total ${faces[0] + faces[1]}.`;
  return `Dernier lancer${NB}: total ${lastTotal(last)}.`;
}

/** What the table says aloud: the number of dice, the counts, the last throw, and the lesson. */
export function diceWords(stats: DiceStats, dice: DiceCount, last: DiceLast): string {
  const n = countOf(stats, dice);
  const head = dice === 1 ? "Un dé." : "Deux dés.";
  if (n === 0) return `${head} Aucun lancer pour l’instant.`;
  const parts = [head, `${throwsText(n)}.`];
  if (last && last.dice === dice) parts.push(lastWords(last));
  parts.push(lesson(stats, dice));
  return parts.join(" ");
}

export const DICE_KEYS = `1 / 2${NB}: nombre de dés · ← →${NB}: choisir · Entrée / Espace${NB}: jouer · T${NB}: 10 fois · C${NB}: 100 fois · E${NB}: quitter`;

/** What the page tells the dice table to do. */
export type DiceTableCommand =
  | { type: "set"; dice: DiceCount; busy: boolean; focus: DiceControlId | null }
  | { type: "throw"; faces: number[] }
  | { type: "rest"; faces: number[] | null }
  /** `fill`: a result has just landed, and the histogram fills from the screen shown (canFill / fillScreen). */
  | { type: "screen"; screen: DiceScreen; fill?: boolean };
