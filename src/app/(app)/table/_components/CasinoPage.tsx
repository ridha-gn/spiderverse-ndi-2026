"use client";

// One game of the casino on its page: the bar (chips, title, ticket, games), the game on its dark table, and
// Nova beside it. Every page reads the same game from the server (useCasino), so moving between them keeps it all.

import type { TableCard, TableRoom } from "../_lib/data/deck";
import { CasinoBar } from "./CasinoBar";
import { Collection } from "./Collection";
import { Dashboard } from "./Dashboard";
import { Dice, GoldenDie } from "./Dice";
import { Jackpot } from "./Jackpot";
import { Flair, HowItWorks, Learned, ModeSwitch, NovaSays } from "./Nova";
import { Poker } from "./Poker";
import { Roulette } from "./Roulette";
import { TableGame } from "./TableGame";
import { useCasino } from "./useCasino";
import { useCasinoMusic } from "./useCasinoMusic";

export type GameId = "table" | "poker" | "des" | "roulette" | "jackpot" | "collection" | "progression";

const TITLE: Record<GameId, string> = {
  table: "La Roue des Connaissances et la Table du Temps",
  poker: "Le Poker des Souvenirs",
  des: "Les Dés du Futur",
  roulette: "La Roulette Souvenir",
  jackpot: "Le Jackpot Souvenir",
  collection: "La vitrine de collection",
  progression: "Votre progression",
};

export function CasinoPage({ game, cards, rooms }: { game: GameId; cards: TableCard[]; rooms: TableRoom[] }) {
  const casino = useCasino(cards);
  const { view } = casino;
  useCasinoMusic(view);
  const roomName = (slug: string) => rooms.find((r) => r.slug === slug)?.name ?? slug;

  return (
    <div className="mt-6 space-y-6">
      <CasinoBar casino={casino} total={cards.length} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="jeu-titre" className="rounded-3xl border-4 border-raised bg-panel p-4 text-white shadow-lg sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="jeu-titre" className="font-display text-2xl font-extrabold sm:text-3xl">
              {TITLE[game]}
            </h2>
            {game === "des" && <GoldenDie casino={casino} />}
          </div>
          <div className="mt-4">
            {game === "table" && <TableGame casino={casino} cards={cards} rooms={rooms} showWheel name="page" />}
            {game === "poker" && <Poker casino={casino} name="page" />}
            {game === "des" && <Dice casino={casino} name="page" />}
            {game === "roulette" && <Roulette casino={casino} cards={cards} rooms={rooms} name="page" />}
            {game === "jackpot" && <Jackpot casino={casino} rooms={rooms} />}
            {game === "collection" && <Collection casino={casino} cards={cards} rooms={rooms} />}
            {game === "progression" && <Dashboard casino={casino} cards={cards} rooms={rooms} />}
          </div>
        </section>

        <aside className="space-y-6" aria-label="Nova, l’IA du casino">
          {view && (
            <div className="rounded-3xl bg-panel p-4 text-white">
              <NovaSays view={view} roomName={roomName} />
            </div>
          )}
          {view && game === "table" && (
            <>
              <ModeSwitch casino={casino} name="mode-page" />
              <Learned view={view} rooms={rooms} />
              <Flair view={view} />
            </>
          )}
          <HowItWorks />
        </aside>
      </div>
    </div>
  );
}
