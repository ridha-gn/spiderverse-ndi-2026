// The « Roue des Connaissances »: one sector per room of the museum, and where it stops. The server deals the
// card (actions.ts, `deal`); the wheel only turns to that card's room, on the casino's page (Wheel.tsx) and in
// the casino room of the 3D visit (immersion/_three/casino-room.ts). It never picks a result of its own.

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
