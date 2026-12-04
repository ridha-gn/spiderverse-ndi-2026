"use client";

// « La vitrine de collection »: every card of the casino, room by room. A card won shows its rarity frame, its
// year and its copies, and opens its full sheet; a card still missing shows only what its back shows (title and
// room), so the collection never gives a game's answer away.

import { useRef, useState } from "react";
import { ExhibitIcon } from "../../_components/ExhibitIcon";
import { RARITY_LABEL } from "../_lib/data/cards";
import type { TableCard, TableRoom } from "../_lib/data/deck";
import { legendaryCount, ownedCount } from "../_lib/games/collection";
import { billetLine, titleOf } from "../_lib/games/progress";
import { LevelLine } from "./Level";
import { CardSheet, RarityBadge } from "./Cards";
import styles from "./casino.module.css";
import type { CasinoHook } from "./useCasino";
import { GAME_SOUND } from "../_lib/sound";

const NB = " ";

export function Collection({ casino, cards, rooms }: { casino: CasinoHook; cards: readonly TableCard[]; rooms: readonly TableRoom[] }) {
  const { view, byId, sound } = casino;
  const [open, setOpen] = useState<string | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  if (!view) return <p className="text-mist">La vitrine s’éclaire…</p>;

  const owned = ownedCount(view.collection);
  const legendary = legendaryCount(view.collection);
  const { title, next } = titleOf(owned);
  const chosen = open ? byId.get(open) : undefined;
  const chosenOwned = open ? view.collection[open] : undefined;

  function show(id: string) {
    setOpen(id);
    sound(GAME_SOUND.collection);
    window.setTimeout(() => sheet.current?.focus({ preventScroll: false }), 0);
  }

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        <p className="rounded-2xl bg-raised p-4">
          <span className="block text-sm text-mist">Votre titre</span>
          <span className="font-display text-xl font-extrabold">{title}</span>
          <LevelLine memory={view.memory} className="mt-1" />
          {next && (
            <span className="block text-sm text-mist">
              Prochain{NB}: {next.title}, à {next.at} cartes
            </span>
          )}
        </p>
        <p className="rounded-2xl bg-raised p-4">
          <span className="block text-sm text-mist">Cartes gagnées</span>
          <span className="font-display text-xl font-extrabold">
            {owned} sur {cards.length}
          </span>
          <span className="block text-sm text-mist">
            dont {legendary} légendaire{legendary > 1 ? "s" : ""} · {billetLine(owned, cards.length)}
          </span>
        </p>
        <p className="rounded-2xl bg-raised p-4">
          <span className="block text-sm text-mist">Points de collection</span>
          <span className="font-display text-xl font-extrabold">{view.points}</span>
          <span className="block text-sm text-mist">Chaque doublon rapporte des points{NB}: 1, 2, 3 ou 5 selon sa rareté.</span>
        </p>
      </div>

      <p className="mt-4 text-sm text-mist">
        Raretés{NB}: {(["commune", "rare", "epique", "legendaire"] as const).map((r) => RARITY_LABEL[r]).join(", ")}. Commune{NB}: un fait réel
        jusqu’en 2016. Rare{NB}: un fait réel de 2017 à 2026. Épique{NB}: un souvenir du futur, imaginé. Légendaire{NB}: l’édition en or, gagnée au
        Jackpot Souvenir.
      </p>

      {rooms.map((room) => {
        const inRoom = cards.filter((card) => card.room === room.slug);
        if (inRoom.length === 0) return null;
        const got = inRoom.filter((card) => view.collection[card.id]).length;
        return (
          <section key={room.slug} aria-labelledby={`vitrine-${room.slug}`} className="mt-6">
            <h3 id={`vitrine-${room.slug}`} className="font-display text-lg font-extrabold">
              {room.name} <span className="text-sm font-semibold text-mist">({got} sur {inRoom.length})</span>
            </h3>
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {inRoom.map((card) => {
                const mine = view.collection[card.id];
                const rarity = mine?.legendary ? "legendaire" : card.rarity;
                return (
                  <li key={card.id}>
                    {mine ? (
                      <button
                        type="button"
                        onClick={() => show(card.id)}
                        aria-pressed={open === card.id}
                        className={`flex h-full w-full flex-col rounded-xl border-4 bg-white p-2 text-left text-ink hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 ${styles[rarity]}`}
                      >
                        <span className="flex items-center justify-between gap-1">
                          <RarityBadge rarity={rarity} />
                          <span className="text-xs font-bold">×{mine.copies}</span>
                        </span>
                        <ExhibitIcon name={card.icon} className="mx-auto my-2 size-8 text-primary" />
                        <span className="text-sm font-bold leading-tight">{card.title}</span>
                        <span className="text-xs text-ink-muted">
                          {card.year}
                          {card.kind === "futur" ? " · scénario fictif" : ""}
                        </span>
                      </button>
                    ) : (
                      <div className="flex h-full flex-col rounded-xl border-2 border-dashed border-thread p-2 text-mist">
                        <span className="text-xs font-semibold">Pas encore gagnée</span>
                        <ExhibitIcon name={card.icon} className="mx-auto my-2 size-8 opacity-40" />
                        <span className="text-sm font-semibold leading-tight">{card.title}</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {chosen && chosenOwned && (
        <div ref={sheet} tabIndex={-1} className="mt-6 rounded-2xl bg-raised p-4 focus:outline-none" aria-live="polite">
          <CardSheet card={chosen} legendary={chosenOwned.legendary} copies={chosenOwned.copies} />
          <button type="button" onClick={() => setOpen(null)} className="mt-2 min-h-11 rounded-xl border-2 border-thread px-4 font-semibold hover:border-white">
            Fermer la fiche
          </button>
        </div>
      )}
    </div>
  );
}
