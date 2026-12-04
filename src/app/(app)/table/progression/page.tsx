import type { Metadata } from "next";
import { CasinoPage } from "../_components/CasinoPage";
import { tableCards, tableRooms } from "../_lib/data/deck";

export const metadata: Metadata = {
  title: "Votre progression — Casino des Souvenirs",
  description: "Votre niveau, vos parties, vos bonnes réponses, vos cartes, vos succès et le prochain défi conseillé par Nova.",
};

export default function ProgressionPage() {
  return <CasinoPage game="progression" cards={tableCards()} rooms={tableRooms()} />;
}
