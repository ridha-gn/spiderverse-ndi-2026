// « La Roulette Souvenir » on its table in the 3D visit, without three.js: the wheel's ring of pockets, the table's
// controls and keys, what its screen and words say, and the ball's spin, planned to end in a pocket of the period
// played. The server draws the card; the pocket is only where the ball is shown to land (any pocket of that period,
// chosen on the client from a seed). The room (_three/) and the page both read this file.

import type { TableCard } from "../../(app)/table/_lib/data/deck";
import { RARITY_LABEL } from "../../(app)/table/_lib/data/cards";
import { percentOf } from "../../(app)/table/_lib/ai/odds";
import { PERIODS, ROULETTE_COST, periodOdds, periodOf, type PeriodId } from "../../(app)/table/_lib/games/roulette";
import { WHEEL } from "../../(app)/table/_lib/games/wheel";
import { seeded } from "../../(app)/table/_lib/rng";
import type { RouletteResult } from "../../(app)/table/_lib/store/state";
import { REFUSED_BIG, type TableControl } from "./casino-tables";

const NB = " ";
const TAU = Math.PI * 2;

// ─── The ring ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The short label of each period, written on its pockets and its zone of the felt. */
export const PERIOD_SHORT: Readonly<Record<PeriodId, string>> = Object.freeze({ "2006-2016": "06–16", "2017-2026": "17–26", "2027-2046": "27–46" });

export type RingSlot = { kind: "period"; period: PeriodId; label: string } | { kind: "house"; label: "0" | "00" };

export const RING_SLOTS = 38;
const HOUSE_ZERO = 0;
const HOUSE_DOUBLE_ZERO = 19;

/**
 * The 38 slots in wheel order. Not a real roulette's order: slots 0 and 19 are the gold house pockets « 0 » and « 00 »
 * (the ball never lands there), and the other 36 cycle through the three periods, starting after « 0 » and skipping
 * « 00 ». Each period has 12 pockets spread all round, and no two side by side (36 is a multiple of 3, so the cycle
 * also closes cleanly across « 0 »).
 */
export const RING: readonly RingSlot[] = (() => {
  const slots: RingSlot[] = [];
  let k = 0;
  for (let slot = 0; slot < RING_SLOTS; slot++) {
    if (slot === HOUSE_ZERO) slots.push(Object.freeze({ kind: "house", label: "0" }));
    else if (slot === HOUSE_DOUBLE_ZERO) slots.push(Object.freeze({ kind: "house", label: "00" }));
    else {
      const period = PERIODS[k++ % PERIODS.length].id;
      slots.push(Object.freeze({ kind: "period", period, label: PERIOD_SHORT[period] }));
    }
  }
  return Object.freeze(slots);
})();

/** The slots of a period, in wheel order: always 12. */
export function pocketsOf(period: PeriodId): number[] {
  return RING.flatMap((slot, i) => (slot.kind === "period" && slot.period === period ? [i] : []));
}

/** An angle brought into [0, 2π). */
export function wrapAngle(a: number): number {
  const w = a % TAU;
  return w < 0 ? w + TAU : w;
}

const SLOT = TAU / RING_SLOTS;

/**
 * The centre of a slot on the rotor, in radians about +y (three's `rotation.y`: a point at angle a lies at
 * (r cos a, y, −r sin a)). Slot 0 points to +z, and the slots follow one another clockwise seen from above, as on the
 * model's ring (casino-models-report.md). In [0, 2π).
 */
export function slotAngle(slot: number): number {
  return wrapAngle((3 * Math.PI) / 2 - slot * SLOT);
}

/** The pocket the ball is shown to land in: one of the period's 12, the same for the same seed. */
export function chooseSlot(period: PeriodId, seed: number): number {
  const pockets = pocketsOf(period);
  return pockets[Math.floor(seeded(seed)() * pockets.length)];
}

/** A whole number from a spin's id (FNV-1a), the seed of its pocket; the jackpot seeds its pull from its id the same way. */
export function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/**
 * The pocket a spin's ball lands in: one of its period's, seeded by the spin's own id, so that the same spin always
 * shows the same pocket (the landing, and the ball at rest when the table is opened again).
 */
export function spinSlot(spin: Pick<RouletteResult, "id" | "period">): number {
  return chooseSlot(spin.period, seedOf(spin.id));
}

// ─── Controls and keys ───────────────────────────────────────────────────────────────────────────────────────────

export type RouletteControlId = "p1" | "p2" | "p3" | "lancer";
/** The control the keyboard starts on. */
export const ROULETTE_START_FOCUS: RouletteControlId = "p1";

const PERIOD_CONTROLS: readonly { id: Exclude<RouletteControlId, "lancer">; period: PeriodId }[] = [
  { id: "p1", period: "2006-2016" },
  { id: "p2", period: "2017-2026" },
  { id: "p3", period: "2027-2046" },
];

/** The control of a period's zone on the felt. */
export const periodControl = (period: PeriodId): RouletteControlId => PERIOD_CONTROLS.find((c) => c.period === period)!.id;

/**
 * The table's buttons: the three zones of the felt (the chips are placed on the one pressed) and the « Lancer la bille »
 * plate, off until a period is chosen (nothing is bet yet). All are off while a move is on its way.
 */
export function rouletteControls(period: PeriodId | null, busy: boolean): TableControl[] {
  return [
    ...PERIOD_CONTROLS.map(({ id, period: p }) => {
      const label = periodOf(p).label;
      return { id, label, short: PERIOD_SHORT[p], detail: `Miser ${ROULETTE_COST} jetons sur ${label}`, pressed: period === p, disabled: busy };
    }),
    { id: "lancer", label: "Lancer la bille", short: "Lancer la bille", detail: null, pressed: null, disabled: busy || period === null },
  ];
}

export type RouletteIntent = { type: "period"; period: PeriodId } | { type: "launch" } | { type: "move"; by: -1 | 1 } | { type: "activate" };

/** The keys of the table; E is not one of them: it belongs to the visit and leaves the table. */
export function rouletteKey(code: string): RouletteIntent | null {
  switch (code) {
    case "Digit1":
    case "Numpad1":
      return { type: "period", period: "2006-2016" };
    case "Digit2":
    case "Numpad2":
      return { type: "period", period: "2017-2026" };
    case "Digit3":
    case "Numpad3":
      return { type: "period", period: "2027-2046" };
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

export function rouletteControlIntent(id: RouletteControlId): RouletteIntent {
  if (id === "lancer") return { type: "launch" };
  return { type: "period", period: PERIOD_CONTROLS.find((c) => c.id === id)!.period };
}

export const ROULETTE_KEYS = `1 / 2 / 3${NB}: période · ← →${NB}: choisir · Entrée / Espace${NB}: jouer · E${NB}: quitter`;

// ─── Screen and words ────────────────────────────────────────────────────────────────────────────────────────────

/** What the table needs to know of a card. */
export type RouletteCard = Pick<TableCard, "id" | "room" | "roomName" | "year" | "title" | "kind" | "rarity">;
/** The last spin, as the server keeps it. */
export type RouletteShown = Pick<RouletteResult, "period" | "card" | "won">;

/** What the screen and the words are made from: the deck, the rooms' slugs, the cards owned, the period, the last spin. */
export type RouletteState = {
  cards: readonly RouletteCard[];
  rooms: readonly string[];
  owned: readonly string[];
  /** The period chosen on the felt (null: none yet). */
  period: PeriodId | null;
  /** The last spin landed (not one still running). */
  result: RouletteShown | null;
};

/** What the roulette table's screen shows; `fictional` puts the « SCÉNARIO FICTIF » stamp on it. */
export type RouletteScreen = { title: string; heading: string; fictional: boolean; big: string; lines: string[] };

const TITLE = "Roulette Souvenir";
const COST = `${ROULETTE_COST} jetons`;

/** A percentage with non-breaking spaces, so « 33 % » never breaks. */
const percent = (chance: number) => percentOf(chance).replace(/ /g, NB);
const quoted = (title: string) => `«${NB}${title}${NB}»`;
const cardsText = (n: number) => (n === 0 ? "Aucune carte" : n === 1 ? "1 carte" : `${n} cartes`);
const nature = (period: PeriodId) => (periodOf(period).fictional ? "Souvenirs du futur — scénarios fictifs" : "Faits réels, sourcés");
const headingOf = (period: PeriodId) => `${periodOf(period).label} · ${nature(period)}`;

/** The wheel's model and its licence (CREDITS.md), said at the table: CC BY asks for the title, the author and the licence. */
export const ROULETTE_CREDIT = `Roue${NB}: ${quoted("Roulette Wheel")}, sipulitrader, CC BY 4.0`;

/** The result shown, if any: the last spin's card, unless another period has been chosen since. */
function landed(state: RouletteState): { result: RouletteShown; card: RouletteCard } | null {
  const { result, period } = state;
  if (!result || (period !== null && period !== result.period)) return null;
  const card = state.cards.find((c) => c.id === result.card);
  return card ? { result, card } : null;
}

function oddsOf(state: RouletteState, period: PeriodId) {
  const odds = periodOdds(state.cards, period, state.owned, state.rooms);
  const rooms = WHEEL.filter((s) => (odds.byRoom[s.room] ?? 0) > 0).map((s) => `${s.label} ${percent(odds.byRoom[s.room])}`);
  return { odds, rooms };
}

/** The gain in one line of a table's screen (the roulette's and the jackpot's). */
export function gainLine(won: RouletteShown["won"]): string {
  if (won.isNew && won.legendary) return `Nouvelle carte, en édition légendaire${NB}!`;
  if (won.isNew) return `Nouvelle carte${NB}!`;
  if (won.legendary) return `Édition légendaire${NB}!`;
  return `Doublon${NB}: +${won.points} point${won.points > 1 ? "s" : ""} de collection`;
}

/** The page's gainText (collection.ts), with non-breaking spaces (the jackpot says it too). */
export function gainWords(won: RouletteShown["won"], title: string): string {
  const points = `${won.points} point${won.points > 1 ? "s" : ""} de collection`;
  if (won.isNew && won.legendary) return `${quoted(title)} rejoint votre collection, en édition légendaire.`;
  if (won.isNew) return `${quoted(title)} rejoint votre collection.`;
  if (won.legendary) return `Votre carte ${quoted(title)} passe en édition légendaire.`;
  return `Vous aviez déjà ${quoted(title)}${NB}: ce doublon vous rapporte ${points}.`;
}

export function rouletteScreen(state: RouletteState): RouletteScreen {
  const shown = landed(state);
  if (shown) {
    const { card, result } = shown;
    const futur = card.kind === "futur";
    return {
      title: TITLE,
      heading: headingOf(result.period),
      fictional: periodOf(result.period).fictional,
      big: card.title,
      lines: [`${card.year} · ${card.roomName}`, futur ? `${RARITY_LABEL[card.rarity]} · Souvenir du futur — imaginé` : RARITY_LABEL[card.rarity], gainLine(result.won)],
    };
  }
  const period = state.period;
  if (!period) {
    return {
      title: TITLE,
      heading: "Faits réels ou souvenirs du futur",
      fictional: false,
      big: "Choisissez une période",
      lines: ["Toutes ses cartes ont la même chance.", `Mise${NB}: ${COST}`],
    };
  }
  const { odds, rooms } = oddsOf(state, period);
  const lines =
    odds.count === 0
      ? ["Cette période n’a pas encore de carte."]
      : [`1 chance sur ${odds.count} chacune (${percent(odds.perCard)})`, `Nouvelle carte pour vous${NB}: ${percent(odds.fresh)}`, rooms.join(" · ")];
  return { title: TITLE, heading: headingOf(period), fictional: periodOf(period).fictional, big: cardsText(odds.count), lines: [...lines, `Mise${NB}: ${COST}`] };
}

/**
 * The screen while a spin is refused (too few chips…): the game's title, the period chosen as heading, « Mise refusée »
 * in large type and the server's French message underneath. The bar shows the odds again at the next choice or launch.
 */
export function rouletteRefusedScreen(period: PeriodId | null, message: string): RouletteScreen {
  return { title: TITLE, heading: period ? headingOf(period) : "Faits réels ou souvenirs du futur", fictional: false, big: REFUSED_BIG, lines: [message] };
}

/** What the table says aloud: the period's odds before a spin, the card after. */
export function rouletteWords(state: RouletteState): string {
  const shown = landed(state);
  if (shown) {
    const { card, result } = shown;
    const parts = [`La bille s’arrête sur ${quoted(card.title)}.`, `${card.year}, ${card.roomName}, carte ${RARITY_LABEL[card.rarity].toLowerCase()}.`];
    if (card.kind === "futur") parts.push("Souvenir du futur — imaginé.");
    parts.push(gainWords(result.won, card.title));
    return parts.join(" ");
  }
  const period = state.period;
  if (!period) {
    const labels = PERIODS.map((p) => p.label);
    return `${TITLE}. Choisissez une période${NB}: ${labels[0]}, ${labels[1]} ou ${labels[2]} (souvenirs du futur imaginés). La bille coûte ${COST}.`;
  }
  const { odds, rooms } = oddsOf(state, period);
  const head = `${TITLE}, période ${periodOf(period).label}, ${nature(period).toLowerCase()}${NB}:`;
  if (odds.count === 0) return `${head} aucune carte pour l’instant.`;
  return [
    `${head} ${cardsText(odds.count).toLowerCase()}, 1 chance sur ${odds.count} chacune (${percent(odds.perCard)}).`,
    `Nouvelle carte pour vous${NB}: ${percent(odds.fresh)}.`,
    `Par salle${NB}: ${rooms.join(", ")}.`,
    `La bille coûte ${COST}.`,
  ].join(" ");
}

/** What the page tells the roulette table to do. */
export type RouletteTableCommand =
  /** Slide the two chips onto that period's zone (null: back to the visitor). */
  | { type: "choose"; period: PeriodId | null }
  /** Spin, the ball ending in that slot (chooseSlot). */
  | { type: "spin"; slot: number }
  /** The ball at once in that slot (null: no spin yet), the rotor standing still. */
  | { type: "rest"; slot: number | null }
  | { type: "set"; busy: boolean; focus: RouletteControlId | null }
  | { type: "screen"; screen: RouletteScreen };

// ─── The spin ────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The wheel's measures, in metres in the wheel's own frame (its axis at x = z = 0), all for the ball's centre:
 * - `track`: the radius it runs round at first (against the bowl's wall, on the rotor's rim);
 * - `rimY`: its height there;
 * - `cone`: the radius where, having dropped off the rim, it meets the ring and starts hopping over the frets;
 * - `pockets`: the radius of the pockets, where it ends;
 * - `pocketY`: its height in a pocket, the lowest it ever goes.
 * They must keep track > cone > pockets and rimY ≥ pocketY (planSpin checks). The code-built stand-in and the model
 * share them.
 */
export type RouletteSizes = Readonly<{ track: number; pockets: number; cone: number; rimY: number; pocketY: number }>;

/** The ball's radius, in metres. */
export const ROULETTE_BALL_RADIUS = 0.009;

/**
 * The model's measures (casino-models-report.md): the rotor's gold rim, top y 0.2353 and outer r 0.2973; the ring's
 * number band from r 0.221 (flat, y 0.1584); the pocket band r 0.169–0.185 (y about 0.163 at its middle). The ball's
 * centre is one ball radius above the rim and the number band; `pocketY` keeps the number band's height, so in a pocket
 * the ball sits about 5 mm into the sloping pocket band, as if in a hollow (the pockets exist only in the texture).
 */
export const ROULETTE_SIZES: RouletteSizes = Object.freeze({
  track: 0.2973 - ROULETTE_BALL_RADIUS,
  rimY: 0.2353 + ROULETTE_BALL_RADIUS,
  cone: 0.221,
  pockets: 0.177,
  pocketY: 0.1584 + ROULETTE_BALL_RADIUS,
});

/** How long a spin lasts, in seconds, from the launch to the ball settled in its pocket. */
export const SPIN_SECONDS = 5;

// Timeline: how long each last part lasts, and when it starts (seconds after the launch).
const SPIRAL_SECONDS = 1.2; // the ball leaves the track and spirals in to its pocket
const HOP_SECONDS = 0.75; // the last part of it: hops over the frets
/** When the ball leaves the track. */
export const SPIRAL_START = SPIN_SECONDS - SPIRAL_SECONDS;
/** When it meets the ring (radius `cone`) and starts hopping. */
export const HOP_START = SPIN_SECONDS - HOP_SECONDS;
const DROP_SECONDS = HOP_START - SPIRAL_START; // off the rim and down onto the ring

const ROTOR_SPEED = 2.6; // rad/s at the launch (about 0.4 turns a second)
/** The rotor's speed once the ball is in (rad/s): the table coasts on from it to a stop (casino-roulette-table.ts). */
export const ROTOR_IDLE = 0.5;
const MIN_TRAVEL = 26; // radians the ball travels round the rotor, at least (about 4 turns, plus up to one more)
const SPEED_KEPT = 0.35; // the share of its speed on the rotor that the ball still has when it leaves the track
const HOP_HEIGHTS = [0.18, 0.08, 0.035]; // each hop's height, as a share of the drop from the rim to the pockets

/** Everything a spin needs to be placed at any time; callers treat it as opaque. */
export type SpinPlan = {
  slot: number;
  sizes: RouletteSizes;
  /** The rotor's angle at the launch, and its speed then (rad/s). */
  rotor0: number;
  rotorSpeed: number;
  /** How far the ball travels round the rotor (radians, against its turn), and its speed on the rotor at the launch and when it leaves the track. */
  travel: number;
  speed0: number;
  speed1: number;
  /** The ball's inward speed (m/s, ≥ 0) when it meets the ring: the drop ends with it and the hops start with it. */
  meetSpeed: number;
  /** The hops over the frets: when each starts and ends (seconds) and how high it goes (metres). */
  hops: readonly { from: number; to: number; height: number }[];
};

/** Where the rotor and the ball are: angles about +y in the wheel's frame (world angles, not relative to the rotor). */
export type SpinPose = { rotor: number; ballAngle: number; ballRadius: number; ballHeight: number };

/**
 * Plans a spin that ends with the ball in `slot`. The rotor turns one way (+y) and slows to its idle speed; the ball
 * runs the other way round the track, slows, leaves it over the last 1.2 s, spirals in, hops two or three times over
 * the frets and ends exactly on the slot, then turns with the rotor. `rotor` is the rotor's angle at the launch (the
 * wheel's current one, so it does not jump); by default the seed picks it. The same arguments give the same spin.
 * `slot` must be a period's pocket (chooseSlot gives one): the ball never lands in « 0 » or « 00 ». Throws on a house
 * pocket, a slot off the ring, or sizes out of order.
 */
export function planSpin(slot: number, seed: number, sizes: RouletteSizes = ROULETTE_SIZES, rotor?: number): SpinPlan {
  if (!Number.isInteger(slot) || slot < 0 || slot >= RING_SLOTS) throw new Error(`planSpin: slot ${slot} is not on the ring (0 to ${RING_SLOTS - 1})`);
  if (RING[slot].kind === "house") throw new Error(`planSpin: slot ${slot} is a house pocket (« 0 » or « 00 »); the ball lands only in a period's pocket`);
  if (!(sizes.rimY >= sizes.pocketY)) throw new Error(`planSpin: RouletteSizes out of order, needs rimY >= pocketY (${sizes.rimY} < ${sizes.pocketY})`);
  if (!(sizes.track > sizes.cone && sizes.cone > sizes.pockets)) {
    throw new Error(`planSpin: RouletteSizes out of order, needs track > cone > pockets (${sizes.track}, ${sizes.cone}, ${sizes.pockets})`);
  }
  const rand = seeded(seed);
  const between = (a: number, b: number) => a + (b - a) * rand();
  const rotor0 = rotor ?? between(0, TAU);
  const ballStart = between(0, TAU);
  const rotorSpeed = ROTOR_SPEED * between(0.9, 1.1);
  // The ball starts at `ballStart` (world): its angle on the rotor must come down by `travel` to the slot's.
  const travel = MIN_TRAVEL + wrapAngle(ballStart - rotor0 - slotAngle(slot));
  // Its speed on the rotor falls in a straight line from speed0 to speed1 while on the track, then to 0 as
  // (1 − u)² over the spiral. The distance covered is the area under that curve.
  const speed0 = travel / (((1 + SPEED_KEPT) / 2) * SPIRAL_START + (SPEED_KEPT * SPIRAL_SECONDS) / 3);
  const speed1 = SPEED_KEPT * speed0;
  // The inward speed where the drop meets the hops, the same on both sides so the spiral has no kink. Below 2 × the
  // distance over the time on both sides, each part's radius keeps going inwards (and on the hops' side it is exactly
  // the old ease-out when that bound is the smaller one).
  const meetSpeed = Math.min((2 * (sizes.track - sizes.cone)) / DROP_SECONDS, (2 * (sizes.cone - sizes.pockets)) / HOP_SECONDS);

  const count = rand() < 0.5 ? 2 : 3;
  const drop = sizes.rimY - sizes.pocketY;
  const heights = HOP_HEIGHTS.slice(0, count).map((h) => h * drop * between(0.85, 1.15));
  // A hop lasts as the square root of its height, as a ball thrown up does.
  const weights = heights.map(Math.sqrt);
  const sum = weights.reduce((a, b) => a + b, 0);
  let from = HOP_START;
  const hops = heights.map((height, i) => {
    const to = i === count - 1 ? SPIN_SECONDS : from + (HOP_SECONDS * weights[i]) / sum;
    const hop = { from, to, height };
    from = to;
    return hop;
  });
  return { slot, sizes, rotor0, rotorSpeed, travel, speed0, speed1, meetSpeed, hops };
}

/** The rotor's angle: its speed falls from rotorSpeed to the idle speed as (1 − t/T)², then stays there. */
function rotorAt(plan: SpinPlan, t: number): number {
  const extra = ((plan.rotorSpeed - ROTOR_IDLE) * SPIN_SECONDS) / 3;
  const left = Math.max(0, 1 - t / SPIN_SECONDS);
  return plan.rotor0 + ROTOR_IDLE * t + extra * (1 - left ** 3);
}

/** How far the ball still has to travel round the rotor at `t` (the area under its speed from t to the end). */
function travelLeft(plan: SpinPlan, t: number): number {
  if (t >= SPIN_SECONDS) return 0;
  if (t >= SPIRAL_START) return (plan.speed1 * SPIRAL_SECONDS * (1 - (t - SPIRAL_START) / SPIRAL_SECONDS) ** 3) / 3;
  const speed = plan.speed0 + ((plan.speed1 - plan.speed0) * t) / SPIRAL_START;
  return (plan.speed1 * SPIRAL_SECONDS) / 3 + ((SPIRAL_START - t) * (speed + plan.speed1)) / 2;
}

/**
 * A cubic from `from` to `to` over `seconds`, leaving at speed `v0` and arriving at speed `v1` (units per second),
 * at `x` from 0 to 1 (cubic Hermite).
 */
function hermite(from: number, v0: number, to: number, v1: number, seconds: number, x: number): number {
  const x2 = x * x;
  const x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * from + (x3 - 2 * x2 + x) * seconds * v0 + (-2 * x3 + 3 * x2) * to + (x3 - x2) * seconds * v1;
}

/**
 * Places the rotor and the ball at `t` seconds after the launch. Returns true once the ball has settled; from then on
 * it turns with the rotor, which keeps its idle speed: ballAngle − rotor = slotAngle(slot) (see angleOnRotor).
 * Allocates nothing: it only writes into `out`.
 */
export function spinPoseAt(plan: SpinPlan, t: number, out: SpinPose): boolean {
  const { sizes } = plan;
  t = Math.max(0, t);
  out.rotor = rotorAt(plan, t);
  out.ballAngle = out.rotor + slotAngle(plan.slot) + travelLeft(plan, t);
  if (t >= SPIN_SECONDS) {
    out.ballRadius = sizes.pockets;
    out.ballHeight = sizes.pocketY;
    return true;
  }
  if (t < SPIRAL_START) {
    // On the track.
    out.ballRadius = sizes.track;
    out.ballHeight = sizes.rimY;
  } else if (t < HOP_START) {
    // Off the rim and down onto the ring, falling faster and faster; inwards from a standstill to the meeting speed.
    const v = (t - SPIRAL_START) / DROP_SECONDS;
    out.ballRadius = hermite(sizes.track, 0, sizes.cone, -plan.meetSpeed, DROP_SECONDS, v);
    out.ballHeight = sizes.pocketY + (sizes.rimY - sizes.pocketY) * (1 - v * v);
  } else {
    // Over the frets into the pocket, each hop lower than the last; inwards from the meeting speed to a standstill.
    const u = (t - HOP_START) / HOP_SECONDS;
    out.ballRadius = hermite(sizes.cone, -plan.meetSpeed, sizes.pockets, 0, HOP_SECONDS, u);
    out.ballHeight = sizes.pocketY;
    for (let i = 0; i < plan.hops.length; i++) {
      const hop = plan.hops[i];
      if (t >= hop.from && t < hop.to) {
        const w = (t - hop.from) / (hop.to - hop.from);
        out.ballHeight = sizes.pocketY + hop.height * 4 * w * (1 - w);
        break;
      }
    }
  }
  return false;
}

/** The ball's angle on the rotor, in [0, 2π): slotAngle(slot) once settled. */
export const angleOnRotor = (pose: SpinPose): number => wrapAngle(pose.ballAngle - pose.rotor);
