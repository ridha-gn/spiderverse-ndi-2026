// The casino room « Casino des Souvenirs — 2046 » of the 3D visit, without three.js: its name, the
// sectors of the « Roue des Connaissances », where the wheel stops, and what the room shows. The room
// (_three/casino-room.ts) and the page (_components/CasinoPanel.tsx) both read it; the page must not load
// three.js before the visit starts. The game itself is « La Table du Temps » (src/app/(app)/table), with the
// same chips, collection and memory: the wheel only shows which room the AI croupier, Nova, dealt from.

/** The room's name, on its door on the balcony and at the top of the screen (gallery-plan.ts). */
export const CASINO_ROOM = "Casino des Souvenirs — 2046";
/** The game played there, the same as on its own page. */
export const CASINO_GAME = "La Table du Temps";

export type WheelSector = { room: string; label: string; colour: string; symbol: "orbite" | "croix" | "feuille" | "puce" | "foule" };

/** The five rooms of the museum, clockwise from the top of the wheel. */
export const WHEEL: readonly WheelSector[] = [
  { room: "espace", label: "Espace", colour: "#5b6cff", symbol: "orbite" },
  { room: "sante", label: "Santé", colour: "#19b3a6", symbol: "croix" },
  { room: "planete", label: "Planète", colour: "#3fae5a", symbol: "feuille" },
  { room: "numerique", label: "Numérique", colour: "#9b5cf6", symbol: "puce" },
  { room: "societe", label: "Société", colour: "#d9a93a", symbol: "foule" },
];

const TAU = Math.PI * 2;
const SECTOR = TAU / WHEEL.length;

/** How long the wheel turns, in milliseconds; at once when the visitor prefers less motion. */
export const SPIN_MS = 3200;
export const spinDuration = (reducedMotion: boolean) => (reducedMotion ? 0 : SPIN_MS);

/**
 * The wheel's turn (clockwise, in radians) that brings sector `index` under the pointer at the top.
 * Sector i is drawn from i·SECTOR to (i+1)·SECTOR clockwise from the top: its middle comes up after
 * turning the wheel back by that much, that is forward by TAU minus it.
 */
export function stopAngle(index: number): number {
  const a = (TAU - (index + 0.5) * SECTOR) % TAU;
  return a < 0 ? a + TAU : a;
}

/** The sector under the pointer for a turn of the wheel. */
export function sectorAt(turn: number): number {
  const t = ((turn % TAU) + TAU) % TAU;
  return Math.floor((((TAU - t) % TAU) / SECTOR) % WHEEL.length);
}

/** The smallest turn, at least `turns` full turns beyond `current`, that stops on sector `index`. */
export function spinTarget(current: number, index: number, turns = 4): number {
  const base = current + turns * TAU;
  const goal = stopAngle(index);
  const at = ((base % TAU) + TAU) % TAU;
  let delta = goal - at;
  if (delta < 0) delta += TAU;
  return base + delta;
}

/** Ease-out over the spin: fast at first, slowing down to a stop, as a wheel does. */
export const spinEase = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export const sectorOf = (room: string) => WHEEL.findIndex((sector) => sector.room === room);

/** What the page tells the room to show. The answer is in it only once the card is turned over. */
export type CasinoView = {
  /** The room the wheel stops on, with the spin's number: a new number turns the wheel again, 0 shows it already stopped. */
  stop: { room: string; spin: number } | null;
  /** The card dealt, face down; `revealed` with its kind and year once the bet is placed. */
  card: { title: string; roomName: string; revealed: { kind: "reel" | "futur"; year: number } | null } | null;
};

export const emptyView: CasinoView = { stop: null, card: null };

/** The two things to press E on, by id (`casino:roue`, `casino:nova`). */
export const CASINO_OBJECTS = {
  roue: { name: "La Roue des Connaissances", verb: "Jouer" },
  nova: { name: "Nova, IA guide", verb: "Parler" },
} as const;
export type CasinoObject = keyof typeof CASINO_OBJECTS;
