import type { Metadata } from "next";
import { CasinoPage } from "../_components/CasinoPage";
import { tableCards, tableRooms } from "../_lib/data/deck";

export const metadata: Metadata = {
  title: "Jackpot Souvenir — Casino des Souvenirs",
  description: "Salle, année, impact : alignez les trois rouleaux d’une même carte et gagnez son édition légendaire.",
};

export default function JackpotPage() {
  return <CasinoPage game="jackpot" cards={tableCards()} rooms={tableRooms()} />;
}
