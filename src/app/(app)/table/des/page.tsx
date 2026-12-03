import type { Metadata } from "next";
import { CasinoPage } from "../_components/CasinoPage";
import { tableCards, tableRooms } from "../_lib/data/deck";

export const metadata: Metadata = {
  title: "Dés du Futur — Casino des Souvenirs",
  description: "Lancez des dés et comparez les fréquences observées aux probabilités théoriques.",
};

export default function DesPage() {
  return <CasinoPage game="des" cards={tableCards()} rooms={tableRooms()} />;
}
