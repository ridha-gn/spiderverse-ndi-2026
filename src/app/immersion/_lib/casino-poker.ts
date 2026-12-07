// « Poker des Souvenirs » at its big oval table in the 3D visit, without three.js: the table's controls and keys, the
// felt's geometry (the oval inside the rail, the two answer zones, the spots of the card and the chips), the card's
// face as the table may show it, and what the table's screen and words say. The server deals and judges; the year and
// the kind of the card show only once it has answered (phase « revele »). The room (_three/) and the page read this file.
//
// The table's own frame: metres, x across (the visitor's left to right), z towards the visitor (+z), y up from the floor.

import { pokerExplain, pokerHint, type PokerCall, type PokerOutcome, type PokerVariant } from "../../(app)/table/_lib/games/poker";
import { RARITY_LABEL } from "../../(app)/table/_lib/data/cards";
import type { Rarity } from "../../(app)/table/_lib/data/cards";
import type { Footprint } from "./casino-layout";
import { REFUSED_BIG, type TableControl } from "./casino-tables";

const NB = " ";

// ─── The table and its felt ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The table: an oval of 2.3 × 1.35 m over its leather rail (`rx`, `rz`: half-axes), its felt at `top` above the floor,
 * and the screen floating behind it, on Nova's side (`screen`: its middle and size, metres).
 */
export const POKER_TABLE = {
  rx: 1.15,
  rz: 0.675,
  top: 0.86,
  screen: { y: 1.78, z: -0.92, w: 1.6, h: 0.9 },
} as const;

/** The felt: the oval inside the rail (half-axes, metres). */
export const FELT = { rx: 1.0, rz: 0.55 } as const;

export type FeltBox = { x: number; z: number; w: number; d: number };

/** The two answer zones, side by side on the visitor's half: « Je te crois » on the left, « Je détecte un bluff » on the right. */
export const POKER_ZONES: Readonly<Record<PokerCall, FeltBox>> = Object.freeze({
  crois: { x: -0.31, z: 0.25, w: 0.44, d: 0.24 },
  bluff: { x: 0.31, z: 0.25, w: 0.44, d: 0.24 },
});

/** Where a card dealt comes to rest: the felt's middle, a little towards the visitor. */
export const POKER_DEAL_SPOT = { x: 0, z: -0.02 } as const;
/** Where the bet chips wait when they are on no zone: in front of the visitor, between the zones (nearer, the rail hides them). */
export const POKER_BET_SPOT = { x: 0, z: 0.27 } as const;
/** The visitor's stack of chips, on their right. */
export const POKER_STACK = { x: 0.74, z: 0.16 } as const;
/** The house's rack, on Nova's side (the chips lost go there, the chips won come from there). */
export const POKER_HOUSE = { x: -0.56, z: -0.3 } as const;
/** The card shoe, on Nova's side, across from the visitor: where its card comes out. */
export const POKER_SHOE = { x: 0.56, z: -0.3 } as const;
/** The card: an oversized display card, so that it reads from the playing spot (width, depth, thickness). */
export const POKER_CARD = { w: 0.19, d: 0.27, t: 0.004 } as const;
/** A chip: radius and thickness. */
export const POKER_CHIP = { r: 0.032, h: 0.009 } as const;
/** The printed medallion « Casino des Souvenirs — 2046 », behind the dealing spot. */
export const POKER_MEDALLION = { x: 0, z: -0.33, r: 0.18 } as const;

/** The call of the zone at (x, z) on the felt, or null for none. */
export function zoneAt(x: number, z: number): PokerCall | null {
  for (const call of ["crois", "bluff"] as const) {
    const zone = POKER_ZONES[call];
    if (Math.abs(x - zone.x) <= zone.w / 2 && Math.abs(z - zone.z) <= zone.d / 2) return call;
  }
  return null;
}

/**
 * Where the bet chips lie: on a zone, in its inner front corner (clear of the card, which comes to rest on the zone's
 * middle, and of its words' middle); on no zone, on the bet's spot in front of the visitor.
 */
export function pokerChipSpot(zone: PokerCall | null): { x: number; z: number } {
  if (zone === null) return { x: POKER_BET_SPOT.x, z: POKER_BET_SPOT.z };
  const box = POKER_ZONES[zone];
  return { x: box.x - Math.sign(box.x) * (box.w / 2 - 0.065), z: box.z + box.d / 2 - 0.055 };
}

/** True when (x, z) is on the felt, `margin` metres inside its edge at least. */
export function insideFelt(x: number, z: number, margin = 0): boolean {
  return (x / (FELT.rx - margin)) ** 2 + (z / (FELT.rz - margin)) ** 2 <= 1;
}

/** (x, z) brought inside the felt, `margin` metres from its edge: a point already inside stays where it is. */
export function clampToFelt(x: number, z: number, margin: number): { x: number; z: number } {
  const a = FELT.rx - margin;
  const b = FELT.rz - margin;
  const k = (x / a) ** 2 + (z / b) ** 2;
  if (k <= 1) return { x, z };
  const s = 1 / Math.sqrt(k);
  return { x: x * s, z: z * s };
}

/**
 * What the card held must keep clear of on the felt, in the table's frame: the shoe, the house's rack and the visitor's
 * stack, each a box (its middle, half-width `hx`, half-depth `hz`) already grown by half the card, so that the card's
 * middle stays outside it. A card there would sink into the walnut, or lie under a bigger target.
 */
export const POKER_KEEP_OUT: readonly { x: number; z: number; hx: number; hz: number }[] = [
  { x: POKER_SHOE.x, z: POKER_SHOE.z, hx: 0.12 + POKER_CARD.w / 2, hz: 0.12 + POKER_CARD.d / 2 },
  { x: POKER_HOUSE.x, z: POKER_HOUSE.z, hx: 0.16 + POKER_CARD.w / 2, hz: 0.055 + POKER_CARD.d / 2 },
  { x: POKER_STACK.x, z: POKER_STACK.z + 0.04, hx: 0.04 + POKER_CARD.w / 2, hz: 0.08 + POKER_CARD.d / 2 },
];
/** How far the card's middle keeps from the felt's edge. */
export const POKER_CARD_MARGIN = 0.12;

/** True when the card's middle at (x, z) keeps clear of the shoe, the rack and the stack. */
export function pokerCardClear(p: { x: number; z: number }): boolean {
  return POKER_KEEP_OUT.every((k) => Math.abs(p.x - k.x) >= k.hx || Math.abs(p.z - k.z) >= k.hz);
}

/**
 * Where the card held goes when the pointer asks for `to` (its middle), from `from` (where it is, always free felt): inside
 * the felt, never onto the shoe, the rack or the stack. Blocked, it slides along whichever axis is free, or stays put.
 */
export function pokerCardMove(from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number } {
  const want = clampToFelt(to.x, to.z, POKER_CARD_MARGIN);
  if (pokerCardClear(want)) return want;
  for (const p of [clampToFelt(want.x, from.z, POKER_CARD_MARGIN), clampToFelt(from.x, want.z, POKER_CARD_MARGIN)]) if (pokerCardClear(p)) return p;
  return { x: from.x, z: from.z };
}

/**
 * How a drag at the poker table ends. Only the button let go (« up ») after the piece has really moved is a drop, which
 * the page may answer. Anything else puts the piece back where it was taken and tells nothing: a short click (moved
 * less than `CLICK_SLOP` pixels), the browser taking the pointer back, a lost capture, the pointer leaving the canvas,
 * the window losing the focus.
 */
export const CLICK_SLOP = 7;
export function pokerDragEnd(how: "up" | "cancel" | "lost" | "leave" | "blur", moved: number): "drop" | "cancel" {
  return how === "up" && moved >= CLICK_SLOP ? "drop" : "cancel";
}

/**
 * What the table covers on the floor in the room, standing at `at` turned by `turn` (its +z towards
 * (sin turn, cos turn)): the box round its oval and the screen behind it.
 */
export function pokerFootprint(at: { x: number; z: number }, turn: number): Footprint {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  // The oval's half-extents once turned, and the screen's two ends.
  const hx = Math.hypot(POKER_TABLE.rx * c, POKER_TABLE.rz * s);
  const hz = Math.hypot(POKER_TABLE.rx * s, POKER_TABLE.rz * c);
  let x0 = -hx;
  let x1 = hx;
  let z0 = -hz;
  let z1 = hz;
  const { z: sz, w } = POKER_TABLE.screen;
  for (const lx of [-w / 2, w / 2]) {
    const x = lx * c + sz * s;
    const z = -lx * s + sz * c;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  const m = 0.02;
  return { x0: at.x + x0 - m, x1: at.x + x1 + m, z0: at.z + z0 - m, z1: at.z + z1 + m };
}

// ─── Controls and keys ───────────────────────────────────────────────────────────────────────────────────────────

export type PokerControlId = "donner" | "mise-1" | "mise-2" | "mise-3" | "crois" | "bluff" | "indice";
export type PokerPhase = "aucune" | "annonce" | "revele";

/** The pieces the visitor can grab on the felt with the mouse. */
export type PokerPiece = "card" | "chips";
/**
 * What a target of the table is (`control` of a `casino-control` target of game « poker »): a control, the stack
 * (« mise »: a click cycles the bet, nextBet), or a piece that can be dragged (« carte », « jetons »).
 */
export type PokerTargetId = PokerControlId | "mise" | "carte" | "jetons";

const chips = (n: number) => `${n}${NB}jeton${n > 1 ? "s" : ""}`;

/**
 * The table's controls, in the bar's order. The bets and the answers (and the hint) are on only during an announcement
 * (« annonce »), the bets up to `maxBet`; « Nouvelle main » only outside one; nothing while `busy`.
 */
export function pokerControls(phase: PokerPhase, bet: number, maxBet: number, busy: boolean): TableControl[] {
  const open = phase === "annonce" && !busy;
  const bets = [1, 2, 3].map(
    (k): TableControl => ({ id: `mise-${k}`, label: `Miser ${chips(k)}`, short: chips(k), detail: null, pressed: bet === k, disabled: !open || k > maxBet }),
  );
  return [
    { id: "donner", label: "Nouvelle main", short: "Nouvelle main", detail: null, pressed: null, disabled: busy || phase === "annonce" },
    ...bets,
    { id: "crois", label: "Je te crois", short: "Je te crois", detail: null, pressed: null, disabled: !open },
    { id: "bluff", label: "Je détecte un bluff", short: "Je détecte un bluff", detail: null, pressed: null, disabled: !open },
    { id: "indice", label: "Demander un indice à Nova", short: "Indice", detail: "Demander un indice à Nova", pressed: null, disabled: !open },
  ];
}

/** The control the keyboard starts on: « Je te crois » during an announcement, « Nouvelle main » otherwise. */
export function pokerStartFocus(phase: PokerPhase): PokerControlId {
  return phase === "annonce" ? "crois" : "donner";
}

export type PokerIntent =
  | { type: "deal" }
  | { type: "bet"; bet: 1 | 2 | 3 }
  | { type: "answer"; call: PokerCall }
  | { type: "hint" }
  | { type: "move"; by: -1 | 1 }
  | { type: "activate" };

/** The keys of the table; E is not one of them: it belongs to the visit and leaves the table. */
export function pokerKey(code: string): PokerIntent | null {
  switch (code) {
    case "KeyN":
      return { type: "deal" };
    case "Digit1":
    case "Numpad1":
      return { type: "bet", bet: 1 };
    case "Digit2":
    case "Numpad2":
      return { type: "bet", bet: 2 };
    case "Digit3":
    case "Numpad3":
      return { type: "bet", bet: 3 };
    case "KeyC":
      return { type: "answer", call: "crois" };
    case "KeyB":
      return { type: "answer", call: "bluff" };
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

export function pokerControlIntent(id: PokerControlId): PokerIntent {
  switch (id) {
    case "donner":
      return { type: "deal" };
    case "mise-1":
      return { type: "bet", bet: 1 };
    case "mise-2":
      return { type: "bet", bet: 2 };
    case "mise-3":
      return { type: "bet", bet: 3 };
    case "crois":
    case "bluff":
      return { type: "answer", call: id };
    case "indice":
      return { type: "hint" };
  }
}

/** The bet after a click on the stack: one more, back to 1 past the maximum. */
export function nextBet(bet: number, maxBet: number): number {
  return bet >= maxBet ? 1 : bet + 1;
}

export const POKER_KEYS = `N${NB}: nouvelle main · 1 2 3${NB}: miser · C${NB}: je te crois · B${NB}: bluff · ← →${NB}: choisir · Entrée / Espace${NB}: jouer · E${NB}: quitter`;

// ─── The card ────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the table needs to know of the card of the hand (from the casino's deck). */
export type PokerCardInfo = { title: string; roomName: string; year: number; kind: "reel" | "futur"; rarity: Exclude<Rarity, "legendaire">; seed: string | null };

/** What the card shows on the felt: its year and its kind only once revealed (null until then). */
export type PokerCardFace = { title: string; roomName: string; rarity: string; year: number | null; kind: "reel" | "futur" | null };

export function pokerFace(card: PokerCardInfo, revealed: boolean): PokerCardFace {
  return { title: card.title, roomName: card.roomName, rarity: RARITY_LABEL[card.rarity], year: revealed ? card.year : null, kind: revealed ? card.kind : null };
}

// ─── Screen and words ────────────────────────────────────────────────────────────────────────────────────────────

/** The hand as the page knows it (the view's `poker`): `variant` and `outcome` only once revealed. */
export type PokerHandView = {
  statement: string;
  imagined: boolean;
  claim: number;
  phase: "annonce" | "revele";
  variant: PokerVariant | null;
  outcome: PokerOutcome | null;
};

/** What the screen and the words are made from: the hand (null: none dealt), its card, the bet chosen, the hint asked. */
export type PokerState = { hand: PokerHandView | null; card: PokerCardInfo | null; bet: number; hint: boolean };

/** What the table's screen shows; `verdict` colours it once the answer is known. */
export type PokerScreen = { title: string; heading: string; big: string; lines: string[]; verdict: "juste" | "faux" | null };

const TITLE = "Poker des Souvenirs";
const QUESTION = `Vrai, ou bluff${NB}?`;
const SLIDE = "Glissez la carte sur votre réponse";
const stake = (bet: number) => `Mise${NB}: ${chips(bet)}`;

function gainText(outcome: PokerOutcome): string[] {
  const lines = [outcome.right ? `Mise gagnée${NB}: +${chips(outcome.bet)}` : `Mise perdue${NB}: −${chips(outcome.bet)}`];
  if (outcome.credit) lines.push("La maison vous offre trois jetons.");
  return lines;
}

/** The answer read: the verdict and its clues (null while the hand is not revealed or its card is unknown). */
function explained(state: PokerState) {
  const { hand, card } = state;
  if (!hand || hand.phase !== "revele" || !hand.variant || !hand.outcome || !card) return null;
  return { ...pokerExplain({ variant: hand.variant, claim: hand.claim }, card), outcome: hand.outcome, card };
}

export function pokerScreen(state: PokerState): PokerScreen {
  const { hand } = state;
  if (!hand) return { title: TITLE, heading: QUESTION, big: "Nouvelle main", lines: [`Cliquez sur le sabot ou appuyez sur N${NB}: Nova annonce un souvenir.`], verdict: null };
  const done = explained(state);
  if (!done) {
    const lines = [SLIDE, stake(state.bet)];
    if (state.hint) lines.push(pokerHint(hand.imagined));
    return { title: TITLE, heading: QUESTION, big: hand.statement, lines, verdict: null };
  }
  const right = done.outcome.right;
  return {
    title: TITLE,
    heading: right ? "Bien vu" : "Raté",
    big: done.verdict,
    lines: [...done.clues, ...gainText(done.outcome), `Source${NB}: dans la ${done.card.roomName}`],
    verdict: right ? "juste" : "faux",
  };
}

/**
 * The screen the table is built with, and keeps while nobody plays it at the table (a phone plays the poker in the side
 * panel; a computer has not sat down yet): the game's name and question, no key and no click named.
 */
export function pokerIdleScreen(): PokerScreen {
  return { title: TITLE, heading: QUESTION, big: `Nova dit vrai, ou bluffe${NB}?`, lines: ["Un souvenir du musée, vrai ou inventé."], verdict: null };
}

/** The screen while an answer is refused (a bet above the maximum, a stale hand): « Mise refusée » and the server's message. */
export function pokerRefusedScreen(message: string): PokerScreen {
  return { title: TITLE, heading: QUESTION, big: REFUSED_BIG, lines: [message], verdict: null };
}

/** What the table says aloud: the invitation, then Nova's statement and the bet, then the verdict, the clues and the gain. */
export function pokerWords(state: PokerState): string {
  const { hand } = state;
  if (!hand) return `${TITLE}. Nova annonce un souvenir du musée${NB}: vrai, ou bluff${NB}? Nouvelle main${NB}: N, ou le sabot.`;
  const done = explained(state);
  if (!done) {
    const parts = [`Nova annonce${NB}: ${hand.statement}`, `${stake(state.bet)}.`, "Glissez la carte sur votre réponse, ou appuyez sur C ou B."];
    if (state.hint) parts.push(pokerHint(hand.imagined));
    return parts.join(" ");
  }
  return [`${done.outcome.right ? "Bien vu" : "Raté"}.`, done.verdict, ...done.clues, ...gainText(done.outcome).map((line) => `${line}.`.replace("..", "."))].join(" ");
}

// ─── What the page tells the table ───────────────────────────────────────────────────────────────────────────────

/** What the page tells the poker table to do. */
export type PokerTableCommand =
  /** A new hand: the card slides out of the shoe to the felt's middle, face up (no year, no kind). */
  | { type: "deal"; face: PokerCardFace }
  /** The bet chosen: that many chips slide from the stack to where the bet lies. */
  | { type: "bet"; bet: number }
  /** The server's answer: the card turns over on the zone of `call` (revealed face), then the chips go or come back. */
  | { type: "answer"; call: PokerCall; face: PokerCardFace; right: boolean; gain: number }
  /** Everything at once (null face: no hand, the card in the shoe; a revealed face lies on the zone of `call`). */
  | { type: "rest"; face: PokerCardFace | null; bet: number; call: PokerCall | null }
  | { type: "set"; busy: boolean; focus: PokerControlId | null }
  | { type: "screen"; screen: PokerScreen };
