// The visitor's collection of cards: how many copies of each, and whether one is the golden, legendary edition.
// A card won again is a duplicate: it gives collection points, more for rarer cards (cards.ts).

import { DUPLICATE_POINTS, type Rarity } from "../data/cards";

export type Owned = { copies: number; legendary: boolean };
export type Collection = Readonly<Record<string, Owned>>;

/** What winning one copy of a card did. */
export type Gain = {
  card: string;
  /** First copy: the card joins the collection. */
  isNew: boolean;
  /** The legendary edition was won with this copy. */
  legendary: boolean;
  /** Collection points for a duplicate (0 for a new card or a first legendary edition). */
  points: number;
};

/** One more copy of a card; `legendary` for the golden edition won at the jackpot. */
export function addCopy(collection: Collection, card: { id: string; rarity: Exclude<Rarity, "legendaire"> }, legendary = false): { collection: Collection; gain: Gain } {
  const before = collection[card.id];
  if (!before) {
    return { collection: { ...collection, [card.id]: { copies: 1, legendary } }, gain: { card: card.id, isNew: true, legendary, points: 0 } };
  }
  const upgrade = legendary && !before.legendary;
  const points = upgrade ? 0 : DUPLICATE_POINTS[legendary ? "legendaire" : card.rarity];
  return {
    collection: { ...collection, [card.id]: { copies: before.copies + 1, legendary: before.legendary || legendary } },
    gain: { card: card.id, isNew: false, legendary: upgrade, points },
  };
}

export const ownedIds = (collection: Collection): string[] => Object.keys(collection);
export const ownedCount = (collection: Collection): number => Object.keys(collection).length;
export const legendaryCount = (collection: Collection): number => Object.values(collection).filter((owned) => owned.legendary).length;

/** What the visitor reads once a copy is won. */
export function gainText(gain: Gain, title: string): string {
  const points = `${gain.points} point${gain.points > 1 ? "s" : ""} de collection`;
  if (gain.isNew && gain.legendary) return `« ${title} » rejoint votre collection, en édition légendaire.`;
  if (gain.isNew) return `« ${title} » rejoint votre collection.`;
  if (gain.legendary) return `Votre carte « ${title} » passe en édition légendaire.`;
  return `Vous aviez déjà « ${title} » : ce doublon vous rapporte ${points}.`;
}
