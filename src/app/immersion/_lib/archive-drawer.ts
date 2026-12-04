// What a drawer of the archives in the Mur de l'Oubli's room holds: the file cards of one room of the
// museum, in date order. Real successes are always there, with their source. A souvenir du futur shows
// only once the visitor has saved it (by its question in the room, or by clearing its row on the wall):
// until then its card is blank, like the souvenir itself.

import type { Exhibit } from "@/content/museum";

export type ArchiveCard = { exhibit: Exhibit; faded: boolean };

export function archiveDrawer(exhibits: readonly Exhibit[], room: string, saved: readonly string[]): ArchiveCard[] {
  return exhibits
    .filter((e) => e.room === room)
    .sort((a, b) => a.year - b.year || a.id.localeCompare(b.id))
    .map((exhibit) => ({ exhibit, faded: exhibit.kind === "futur" && !saved.includes(exhibit.id) }));
}

const NB = " ";

/** The line under the drawer's title: how many cards, and how many are still blank. */
export function drawerSummary(cards: readonly ArchiveCard[]): string {
  const n = cards.length;
  const blank = cards.filter((c) => c.faded).length;
  const all = `${n}${NB}fiche${n > 1 ? "s" : ""}`;
  if (!blank) return `${all}, toutes lisibles.`;
  return `${all}, dont ${blank}${NB}effacée${blank > 1 ? "s" : ""} à sauver.`;
}
