import type { Metadata } from "next";
import { CasinoPage } from "../_components/CasinoPage";
import { tableCards, tableRooms } from "../_lib/data/deck";

export const metadata: Metadata = {
  title: "Vitrine de collection — Casino des Souvenirs",
  description: "Toutes vos cartes du casino, leur rareté, leurs doublons et votre titre.",
};

export default function CollectionPage() {
  return <CasinoPage game="collection" cards={tableCards()} rooms={tableRooms()} />;
}
