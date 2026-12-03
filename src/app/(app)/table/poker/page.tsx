import type { Metadata } from "next";
import { CasinoPage } from "../_components/CasinoPage";
import { tableCards, tableRooms } from "../_lib/data/deck";

export const metadata: Metadata = {
  title: "Poker des Souvenirs — Casino des Souvenirs",
  description: "Nova dit vrai ou bluffe : démasquez les fausses dates et les futurs qui se font passer pour des faits.",
};

export default function PokerPage() {
  return <CasinoPage game="poker" cards={tableCards()} rooms={tableRooms()} />;
}
