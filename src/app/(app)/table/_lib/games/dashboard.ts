// The visitor's progress at the casino, gathered for the dashboard (« Votre progression »): level, games tried,
// right answers, cards discovered, achievements, what Nova has learned of each kind of card, and the challenge
// to try next. Everything comes from the server's view of the game (store/view.ts): nothing the browser claims.

import { errorEstimate, seen, type Kind } from "../ai/croupier";
import { levelOf, mastered, type Level } from "../ai/levels";
import { novaLine } from "../ai/nova";
import { NATURE_LABEL, type Nature } from "../data/cards";
import type { TableCard, TableRoom } from "../data/deck";
import type { TableView } from "../store/view";
import { ACHIEVEMENTS } from "./progress";

export type GameKey = "roue" | "poker" | "des" | "roulette" | "jackpot";

export type Dashboard = {
  level: Level;
  /** The five games, and how many times each was played (from the server's counters). */
  games: { id: GameKey; name: string; played: number }[];
  /** Games played at least once, out of five. */
  tried: number;
  answers: { right: number; total: number };
  cards: { owned: number; total: number; byNature: { nature: Nature; label: string; owned: number; total: number }[] };
  achievements: { name: string; what: string; done: boolean }[];
  /** The ten kinds of card: how often Nova saw them, the visitor's estimated success, mastered or not. */
  arms: { room: string; roomName: string; kind: Kind; seen: number; success: number; mastered: boolean }[];
  next: { label: string; href: string; why: string };
};

const NEXT: Record<"poker" | "des" | "roulette" | "jackpot" | "collection", { label: string; href: string }> = {
  poker: { label: "Le Poker des Souvenirs", href: "/table/poker" },
  des: { label: "Les Dés du Futur", href: "/table/des" },
  roulette: { label: "La Roulette Souvenir", href: "/table/roulette" },
  jackpot: { label: "Le Jackpot Souvenir", href: "/table/jackpot" },
  collection: { label: "La vitrine de collection", href: "/table/collection" },
};

export function dashboardOf(view: TableView, deck: readonly TableCard[], rooms: readonly TableRoom[]): Dashboard {
  const { stats, memory } = view;
  const games: Dashboard["games"] = [
    { id: "roue", name: "La Roue des Connaissances et Réel ou Futur ?", played: stats.spins },
    { id: "poker", name: "Le Poker des Souvenirs", played: stats.pokerPlayed },
    { id: "des", name: "Les Dés du Futur", played: stats.diceRolled },
    { id: "roulette", name: "La Roulette Souvenir", played: stats.roulette },
    { id: "jackpot", name: "Le Jackpot Souvenir", played: stats.jackpot },
  ];
  const ownedIds = new Set(Object.keys(view.collection));
  const natures: Nature[] = ["decouverte", "innovation", "invention"];
  const done = new Set(mastered(memory));
  const roomName = (slug: string) => rooms.find((r) => r.slug === slug)?.name ?? slug;
  const line = novaLine({ ...view, owned: ownedIds.size }, roomName);
  return {
    level: levelOf(memory),
    games,
    tried: games.filter((g) => g.played > 0).length,
    answers: { right: view.history.filter((p) => p.right).length, total: view.history.length },
    cards: {
      owned: deck.filter((c) => ownedIds.has(c.id)).length,
      total: deck.length,
      byNature: natures.map((nature) => {
        const of = deck.filter((c) => c.nature === nature);
        return { nature, label: NATURE_LABEL[nature], owned: of.filter((c) => ownedIds.has(c.id)).length, total: of.length };
      }),
    },
    achievements: ACHIEVEMENTS.map((a) => ({ name: a.name, what: a.what, done: view.achievements.includes(a.id) })),
    arms: rooms.flatMap((room) =>
      (["reel", "futur"] as const).map((kind) => {
        const arm = `${room.slug}:${kind}`;
        return { room: room.slug, roomName: room.name, kind, seen: seen(memory, arm), success: 1 - errorEstimate(memory, arm), mastered: done.has(arm) };
      }),
    ),
    next: line.game ? { ...NEXT[line.game], why: line.text } : { label: "La Roue des Connaissances", href: "/table", why: line.text },
  };
}
