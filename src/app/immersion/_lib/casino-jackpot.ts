// « Jackpot Souvenir » on its slot machine in the 3D visit, without three.js: the lever (the table's only control) and
// its keys, the three reels' strips (Salle, Année, Impact), what the machine's screen and words say, and the pull,
// planned to stop each reel on the values the server drew. The server pulls the reels; the client only shows them
// landing: each reel stops on the slot opposite the one showing at launch, whose entry is repainted, unseen, with the
// server's value. The room (_three/) and the page both read this file.

import type { TableCard } from "../../(app)/table/_lib/data/deck";
import { COHERENT_CHANCE, JACKPOT_COST, jackpotExplain, type Reels } from "../../(app)/table/_lib/games/jackpot";
import { seeded } from "../../(app)/table/_lib/rng";
import type { JackpotResult } from "../../(app)/table/_lib/store/state";
import { gainLine, gainWords } from "./casino-roulette";
import { REFUSED_BIG, type TableControl } from "./casino-tables";

const NB = " ";
const TAU = Math.PI * 2;

// ─── Controls and keys ───────────────────────────────────────────────────────────────────────────────────────────

export type JackpotControlId = "levier";
/** The control the keyboard starts on: the only one. */
export const JACKPOT_START_FOCUS: JackpotControlId = "levier";

const COST = `${JACKPOT_COST}${NB}jetons`;

/** The machine's one button: its lever, off while a pull is on its way. */
export function jackpotControls(busy: boolean): TableControl[] {
  return [{ id: "levier", label: "Tirer le levier", short: "Tirer le levier", detail: `Miser ${COST}`, pressed: null, disabled: busy }];
}

export type JackpotIntent = { type: "pull" };

/** The keys of the machine; E is not one of them: it belongs to the visit and leaves the table. */
export function jackpotKey(code: string): JackpotIntent | null {
  switch (code) {
    case "Space":
    case "Enter":
    case "NumpadEnter":
      return { type: "pull" };
    default:
      return null;
  }
}

export const JACKPOT_KEYS = `Entrée / Espace${NB}: tirer le levier · E${NB}: quitter`;

const quoted = (title: string) => `«${NB}${title}${NB}»`;

/** The machine's model and its licence (CREDITS.md), said at the table: CC BY asks for the title, the author and the licence. */
export const JACKPOT_CREDIT = `Machine${NB}: ${quoted("Slot-machine")}, nermin, CC BY 4.0`;

// ─── The reels' strips ───────────────────────────────────────────────────────────────────────────────────────────

/** The slots round each reel's drum. */
export const REEL_SLOTS = 20;

export type ReelId = "room" | "year" | "impact";
export const REEL_IDS: readonly ReelId[] = Object.freeze(["room", "year", "impact"] as const);

/** What each reel shows at the payline: the room's name, the year as text, the impact line. */
export type ReelValues = Record<ReelId, string>;

export function reelValuesOf(reels: Reels, roomName: (slug: string) => string): ReelValues {
  return { room: roomName(reels.room), year: String(reels.year), impact: reels.impact };
}

/**
 * A strip of REEL_SLOTS entries from distinct values, in the order given, cycling when there are fewer. Cycling never
 * puts a value next to itself, except across the seam (slot 19 next to slot 0) when the count divides 19: then slot 19
 * takes another value that differs from both its neighbours.
 */
function strip(values: readonly string[]): string[] {
  const distinct = [...new Set(values)];
  if (distinct.length === 0) return Array<string>(REEL_SLOTS).fill("?");
  const entries = Array.from({ length: REEL_SLOTS }, (_, k) => distinct[k % distinct.length]);
  const last = REEL_SLOTS - 1;
  if (distinct.length > 2 && entries[last] === entries[0]) {
    entries[last] = distinct.find((v) => v !== entries[last - 1] && v !== entries[0])!;
  }
  return entries;
}

/**
 * The entries painted round each reel's drum: the deck's distinct rooms (by name), years and impacts, in the deck's
 * order (no randomness: the same deck, the same strips). Exactly REEL_SLOTS each; no two neighbours equal when the
 * deck has at least two distinct values for that reel.
 */
export function reelStrips(cards: readonly Pick<TableCard, "room" | "year" | "impact">[], roomName: (slug: string) => string): Record<ReelId, string[]> {
  return {
    room: strip(cards.map((c) => roomName(c.room))),
    year: strip(cards.map((c) => String(c.year))),
    impact: strip(cards.map((c) => c.impact)),
  };
}

/** The slot a reel stops on: opposite the one showing at launch, so its entry can be repainted with the server's value unseen. */
export function landingSlot(current: number): number {
  return (current + REEL_SLOTS / 2) % REEL_SLOTS;
}

/**
 * After `value` was written on slot `slot` of a reel's entries: the repaints that keep it from showing twice at the
 * payline, as [slot, value] pairs (`entries` is left as it is). A neighbour (slot ± 1, round the drum) that says the
 * same is given another value of the reel's strip that differs from `value` and from its own other neighbour; a strip
 * with fewer than 3 distinct values leaves it.
 */
export function separateNeighbours(entries: readonly string[], slot: number, strip: readonly string[]): [number, string][] {
  const distinct = [...new Set(strip)];
  const repaints: [number, string][] = [];
  if (distinct.length < 3) return repaints;
  const value = entries[slot];
  for (const step of [-1, 1]) {
    const at = (slot + step + REEL_SLOTS) % REEL_SLOTS;
    if (entries[at] !== value) continue;
    const beyond = entries[(at + step + REEL_SLOTS) % REEL_SLOTS];
    const other = distinct.find((v) => v !== value && v !== beyond);
    if (other === undefined) continue;
    repaints.push([at, other]);
  }
  return repaints;
}

const SLOT = TAU / REEL_SLOTS;

/** The drum angle (radians) that brings `slot` to the payline: slot k is at k · 2π / REEL_SLOTS. */
export function reelAngle(slot: number): number {
  return slot * SLOT;
}

// ─── The pull ────────────────────────────────────────────────────────────────────────────────────────────────────

/** How long a pull lasts, in seconds, from the lever's pull to the last reel at rest. */
export const PULL_SECONDS = 3;
/** The lever's full pull, in radians. */
export const LEVER_PULL = 0.9;
/** When each reel comes to rest, left to right (seconds after the pull), whatever the seed: the bar plays « arret » then. */
export const REEL_STOPS: readonly [number, number, number] = Object.freeze([1.7, 2.25, 2.8] as const);

// The lever: down, back up faster and faster, a small spring past its rest, then still.
const LEVER_DOWN = 0.25; // fully pulled at this time
const LEVER_UP = 0.55; // back at its rest, still moving
const LEVER_END = 0.75; // the spring done
const LEVER_SPRING = 0.06; // how far past its rest it springs (radians)

// Each reel: spins up, turns at a steady speed, brakes to just past its stop, then settles back onto it.
const REEL_START = 0.3; // the reels start turning (seconds after the pull)
const SPIN_UP = 0.25;
const BRAKE = 0.4;
const SETTLE = 0.15;
const CRUISE = 3 * TAU; // the steady speed aimed at (rad/s): about 3 turns a second
const MIN_TURNS = 2;
const OVERSHOOT = [0.15, 0.25] as const; // how far past its stop a reel goes, in slots
/** Faster than this (rad/s), a reel is drawn blurred: 3 slots a second. */
const BLUR_SPEED = 3 * SLOT;

type ReelPlan = {
  /** The drum angle at launch, and at rest (from + π + whole turns). */
  from: number;
  to: number;
  /** The steady speed (rad/s), how long it lasts (s), and how far past `to` the reel goes before settling (rad). */
  speed: number;
  cruise: number;
  overshoot: number;
  /** When the reel is furthest, and when it rests (REEL_STOPS). */
  peak: number;
  rest: number;
};

/** Everything a pull needs to be placed at any time; callers treat it as opaque. */
export type PullPlan = { reels: readonly [ReelPlan, ReelPlan, ReelPlan] };

/** The lever's angle and each drum's angle (radians); `blur[i]` while reel i turns faster than 3 slots a second. */
export type PullPose = { lever: number; reels: [number, number, number]; blur: [boolean, boolean, boolean] };

/**
 * Plans a pull from the three slots showing at launch. Each reel turns forward (its angle grows) at least two full
 * turns and ends on landingSlot(from[i]), at REEL_STOPS[i]. The seed picks the number of turns (so the three reels turn
 * at about the same speed) and the overshoot; the same arguments give the same pull. Throws on a slot off the drum.
 */
export function planPull(from: readonly [number, number, number], seed: number): PullPlan {
  for (const slot of from) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= REEL_SLOTS) throw new Error(`planPull: slot ${slot} is not on the drum (0 to ${REEL_SLOTS - 1})`);
  }
  const rand = seeded(seed);
  const reel = (i: number): ReelPlan => {
    const start = reelAngle(from[i]);
    const rest = REEL_STOPS[i];
    const peak = rest - SETTLE;
    const cruise = peak - REEL_START - SPIN_UP - BRAKE;
    // The distance covered per rad/s of steady speed: half the spin-up, the cruise, half the brake.
    const span = SPIN_UP / 2 + cruise + BRAKE / 2;
    const overshoot = (OVERSHOOT[0] + (OVERSHOOT[1] - OVERSHOOT[0]) * rand()) * SLOT;
    const turnsAimed = (CRUISE * span - Math.PI - overshoot) / TAU;
    const turns = Math.max(MIN_TURNS, rand() < 0.5 ? Math.floor(turnsAimed) : Math.ceil(turnsAimed));
    const to = start + Math.PI + turns * TAU;
    return { from: start, to, speed: (to + overshoot - start) / span, cruise, overshoot, peak, rest };
  };
  return { reels: [reel(0), reel(1), reel(2)] };
}

const smooth = (x: number) => x * x * (3 - 2 * x);

function leverAt(t: number): number {
  if (t <= 0 || t >= LEVER_END) return 0;
  if (t < LEVER_DOWN) return LEVER_PULL * smooth(t / LEVER_DOWN);
  if (t < LEVER_UP) return LEVER_PULL * Math.cos((Math.PI / 2) * ((t - LEVER_DOWN) / (LEVER_UP - LEVER_DOWN)));
  return -LEVER_SPRING * Math.sin(Math.PI * ((t - LEVER_UP) / (LEVER_END - LEVER_UP)));
}

/** Writes reel i's angle into out.reels[i] and its blur into out.blur[i]. */
function placeReel(plan: ReelPlan, t: number, i: number, out: PullPose): void {
  const { from, speed: v, cruise } = plan;
  const u = t - REEL_START;
  let angle: number;
  let speed: number;
  if (u <= 0) {
    angle = from;
    speed = 0;
  } else if (u < SPIN_UP) {
    angle = from + (v * u * u) / (2 * SPIN_UP);
    speed = (v * u) / SPIN_UP;
  } else if (u < SPIN_UP + cruise) {
    angle = from + v * (SPIN_UP / 2 + (u - SPIN_UP));
    speed = v;
  } else if (t < plan.peak) {
    const w = u - SPIN_UP - cruise;
    angle = from + v * (SPIN_UP / 2 + cruise + w - (w * w) / (2 * BRAKE));
    speed = v * (1 - w / BRAKE);
  } else if (t < plan.rest) {
    // Back from just past the stop onto it, easing in and out.
    const s = (t - plan.peak) / SETTLE;
    angle = plan.to + plan.overshoot * (1 - smooth(s));
    speed = (plan.overshoot * 6 * s * (1 - s)) / SETTLE;
  } else {
    angle = plan.to;
    speed = 0;
  }
  out.reels[i] = angle;
  out.blur[i] = speed > BLUR_SPEED;
}

/**
 * Places the lever and the three drums at `t` seconds after the pull. Returns true once all three reels rest (from
 * REEL_STOPS[2] on). Allocates nothing: it only writes into `out`.
 */
export function pullPoseAt(plan: PullPlan, t: number, out: PullPose): boolean {
  t = Math.max(0, t);
  out.lever = leverAt(t);
  for (let i = 0; i < 3; i++) placeReel(plan.reels[i], t, i, out);
  return t >= Math.max(REEL_STOPS[2], LEVER_END);
}

// ─── Screen and words ────────────────────────────────────────────────────────────────────────────────────────────

/** What the machine needs to know of a card. */
export type JackpotCard = Pick<TableCard, "id" | "room" | "roomName" | "year" | "title" | "kind" | "rarity" | "impact">;

/** What the screen and the words are made from: the deck, the rooms' names, the last pull landed (not one still running). */
export type JackpotState = {
  cards: readonly JackpotCard[];
  roomName: (slug: string) => string;
  result: Pick<JackpotResult, "reels" | "card" | "from" | "won"> | null;
};

/** What the machine's screen shows; `card`, the legendary card won, is drawn with its halo. */
export type JackpotScreen = {
  title: string;
  heading: string;
  big: string;
  lines: string[];
  card: { title: string; year: number; roomName: string; futur: boolean } | null;
};

const TITLE = "Jackpot Souvenir";
const HEADING = "Salle · Année · Impact";
const CHANCE = `1 chance sur ${Math.round(1 / COHERENT_CHANCE)}`;

/** The last pull read against the deck: its reels' values, the card won (if known) and the explanation (null if a card is unknown). */
function readPull(state: JackpotState, result: NonNullable<JackpotState["result"]>) {
  const byId = (id: string) => state.cards.find((c) => c.id === id);
  const values = reelValuesOf(result.reels, state.roomName);
  const card = result.card ? (byId(result.card) ?? null) : null;
  const room = byId(result.from.room);
  const year = byId(result.from.year);
  const impact = byId(result.from.impact);
  const explain =
    room && year && impact && (result.card === null || card) ? jackpotExplain({ card, from: { room, year, impact } }, state.roomName) : null;
  return { values, card, explain };
}

export function jackpotScreen(state: JackpotState): JackpotScreen {
  const { result } = state;
  if (!result) {
    return { title: TITLE, heading: HEADING, big: CHANCE, lines: [`Mise${NB}: ${COST}`, `Jetons virtuels${NB}: aucun argent réel`], card: null };
  }
  const { values, card, explain } = readPull(state, result);
  const shown = REEL_IDS.map((id) => values[id]).join(" · ");
  const explained = explain ? [explain] : [];
  if (result.card === null) return { title: TITLE, heading: "Pas de combinaison", big: shown, lines: explained, card: null };
  const gain = result.won ? [gainLine(result.won)] : [];
  if (!card) return { title: TITLE, heading: `Jackpot${NB}!`, big: shown, lines: [...explained, ...gain], card: null };
  return {
    title: TITLE,
    heading: `Jackpot${NB}!`,
    big: card.title,
    lines: [shown, ...explained, ...gain],
    card: { title: card.title, year: card.year, roomName: card.roomName, futur: card.kind === "futur" },
  };
}

/**
 * The screen while a pull is refused (too few chips…): the game's title, the reels' names as heading, « Mise refusée »
 * in large type and the server's French message underneath.
 */
export function jackpotRefusedScreen(message: string): JackpotScreen {
  return { title: TITLE, heading: HEADING, big: REFUSED_BIG, lines: [message], card: null };
}

/** What the machine says aloud: the chance and the cost before a pull; the reels, what they meant and the gain after. */
export function jackpotWords(state: JackpotState): string {
  const { result } = state;
  if (!result) {
    return `${TITLE}. Trois rouleaux${NB}: une salle, une année, un impact. S’ils décrivent la même carte du musée, vous gagnez son édition légendaire${NB}: ${CHANCE}. Le levier coûte ${COST}.`;
  }
  const { values, card, explain } = readPull(state, result);
  const parts = [`Les rouleaux s’arrêtent sur ${values.room}, ${values.year}, ${quoted(values.impact)}.`];
  if (explain) parts.push(explain);
  if (result.card !== null) {
    parts.push(`Jackpot${NB}!`);
    if (card && result.won) parts.push(gainWords(result.won, card.title));
  }
  return parts.join(" ");
}

/** What the page tells the slot machine to do. */
export type JackpotTableCommand =
  /** Pull the lever, the reels stopping on these values (painted on each reel's landing slot). */
  | { type: "pull"; values: ReelValues; seed: number }
  /** The reels at once on these values (null: no pull yet), the lever up. */
  | { type: "rest"; values: ReelValues | null }
  | { type: "set"; busy: boolean; focus: JackpotControlId | null }
  | { type: "screen"; screen: JackpotScreen };
