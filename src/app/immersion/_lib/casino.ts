// The casino room « Casino des Souvenirs — 2046 » of the 3D visit, without three.js: its name, its stations, and
// what the room shows. The room (_three/casino-room.ts) and the page (_components/CasinoPanel.tsx) both read it;
// the page must not load three.js before the visit starts. The games are the casino's own
// (src/app/(app)/table), played against the same server with the same chips and collection; the wheel's maths
// live with them (games/wheel.ts).

import type { NovaLine } from "../../(app)/table/_lib/ai/nova";

export { WHEEL, SPIN_MS, sectorAt, sectorOf, spinDuration, spinEase, spinTarget, stopAngle, type WheelSector } from "../../(app)/table/_lib/games/wheel";

/** The room's name, on its door on the balcony and at the top of the screen (gallery-plan.ts). */
export const CASINO_ROOM = "Casino des Souvenirs — 2046";
/** The games played there, the same as on their own pages. */
export const CASINO_GAME = "Casino des Souvenirs";

/** What the page tells the room to show. The answer is in it only once the card is turned over. */
export type CasinoView = {
  /** The room the wheel stops on, with the spin's number: a new number turns the wheel again, 0 shows it already stopped. */
  stop: { room: string; spin: number } | null;
  /** The card dealt, face down; `revealed` with its kind, year and rarity once the bet is placed. */
  card: { title: string; roomName: string; revealed: { kind: "reel" | "futur"; year: number; rarity: string } | null } | null;
  /** How many cards of the casino are in the visitor's collection, and how many are legendary: the case lights them. */
  owned: number;
  legendary: number;
  /** The golden die was found: it is no longer on its column. */
  dieFound: boolean;
  /** What Nova says now (its bubble in the room), and the station it points the visitor to. */
  nova: { text: string; game: CasinoObject | null };
};

export const emptyView: CasinoView = { stop: null, card: null, owned: 0, legendary: 0, dieFound: false, nova: { text: "", game: null } };

/** The things to press E on, by id (`casino:roue`, `casino:poker`…). */
export const CASINO_OBJECTS = {
  roue: { name: "La Roue des Connaissances", verb: "Jouer" },
  nova: { name: "Nova, IA guide", verb: "Parler" },
  poker: { name: "Le Poker des Souvenirs", verb: "Jouer" },
  des: { name: "Les Dés du Futur", verb: "Jouer" },
  roulette: { name: "La Roulette Souvenir", verb: "Jouer" },
  jackpot: { name: "Le Jackpot Souvenir", verb: "Jouer" },
  collection: { name: "La vitrine de collection", verb: "Regarder" },
  progression: { name: "Tableau de progression", verb: "Consulter" },
  "de-dore": { name: "Un dé doré, oublié là", verb: "Ramasser" },
} as const;
export type CasinoObject = keyof typeof CASINO_OBJECTS;

export const isCasinoObject = (value: string): value is CasinoObject => value in CASINO_OBJECTS;

/** Nova's line, as the room shows it: the game it recommends, or the wheel when it advises a kind of card. */
export function novaView(line: NovaLine): CasinoView["nova"] {
  return { text: line.text, game: line.game ?? (line.mood === "conseil" ? "roue" : null) };
}
