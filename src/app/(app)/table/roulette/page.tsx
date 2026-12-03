import type { Metadata } from "next";
import { CasinoPage } from "../_components/CasinoPage";
import { tableCards, tableRooms } from "../_lib/data/deck";

export const metadata: Metadata = {
  title: "Roulette Souvenir — Casino des Souvenirs",
  description: "Choisissez une période du musée, lisez ses chances, et gagnez l’une de ses cartes.",
};

export default function RoulettePage() {
  return <CasinoPage game="roulette" cards={tableCards()} rooms={tableRooms()} />;
}
