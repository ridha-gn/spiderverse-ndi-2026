import type { Metadata } from "next";
import { CasinoPage } from "./_components/CasinoPage";
import { tableCards, tableRooms } from "./_lib/data/deck";

export const metadata: Metadata = {
  title: "Casino des Souvenirs — 2046",
  description: "Jouez, découvrez et explorez les souvenirs de demain : la Roue des Connaissances et la Table du Temps, fait réel ou souvenir du futur, avec Nova, l’IA du casino.",
};

export default function TablePage() {
  return <CasinoPage game="table" cards={tableCards()} rooms={tableRooms()} />;
}
