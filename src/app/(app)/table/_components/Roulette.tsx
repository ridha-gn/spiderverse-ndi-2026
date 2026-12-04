"use client";

// « Roulette Souvenir »: choose a period, read its odds, spin; the ball lands on a card of that period. The two
// real periods and the imagined one are shown apart: 2027–2046 gives only scenarios, stamped as fictional.

import { useState } from "react";
import { percentOf } from "../_lib/ai/odds";
import type { TableCard, TableRoom } from "../_lib/data/deck";
import { gainText } from "../_lib/games/collection";
import { PERIODS, ROULETTE_COST, periodOdds, type PeriodId } from "../_lib/games/roulette";
import { WHEEL } from "../_lib/games/wheel";
import { CardSheet, FictionStamp, GameCard } from "./Cards";
import styles from "./casino.module.css";
import { Jeton } from "./Jeton";
import { reducedMotion, type CasinoHook } from "./useCasino";
import { GAME_SOUND } from "../_lib/sound";

const NB = " ";
const BALL_MS = 1800;

export function Roulette({ casino, cards, rooms, name }: { casino: CasinoHook; cards: readonly TableCard[]; rooms: readonly TableRoom[]; name: string }) {
  const { view, busy, byId, play, sound } = casino;
  const [period, setPeriod] = useState<PeriodId>("2006-2016");
  const [rolling, setRolling] = useState(false);
  const [message, setMessage] = useState("");
  /** The result just drawn: its card is dealt onto the table, with a halo if it is new. */
  const [fresh, setFresh] = useState(false);
  if (!view) return <p className="text-mist">La roulette s’installe…</p>;

  const owned = Object.keys(view.collection);
  const slugs = rooms.map((r) => r.slug);
  const enough = view.chips >= ROULETTE_COST + 1;
  const result = view.roulette;
  const card = result ? byId.get(result.card) : undefined;

  async function spin() {
    setMessage("");
    setFresh(false);
    sound("jeton");
    const reply = await play({ type: "roulette", period });
    const after = reply.view?.roulette;
    if (!reply.ok || !after) return;
    const ms = reducedMotion() ? 0 : BALL_MS;
    setRolling(ms > 0);
    if (ms > 0) sound(GAME_SOUND.roulette, ms / 1000);
    window.setTimeout(() => {
      setRolling(false);
      setFresh(true);
      const won = byId.get(after.card);
      sound(after.won.isNew ? "decouverte" : "gagne");
      setMessage(won ? `La bille s’arrête sur «${NB}${won.title}${NB}». ${gainText(after.won, won.title)}` : "");
    }, ms);
  }

  return (
    <div>
      <p className="text-lavender">
        Choisissez une période. La bille s’arrête sur l’une de ses cartes, toutes avec la même chance, et vous la gagnez. Les faits réels et les
        souvenirs du futur ne se mélangent jamais.
      </p>
      <fieldset className="mt-4" disabled={busy || rolling}>
        <legend className="font-semibold">La période, et ses chances</legend>
        <div className="mt-2 grid gap-3 md:grid-cols-3">
          {PERIODS.map((p) => {
            const odds = periodOdds(cards, p.id, owned, slugs);
            const checked = period === p.id;
            return (
              <label
                key={p.id}
                className={`flex cursor-pointer flex-col rounded-2xl border-2 p-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-glow ${
                  checked ? "border-warning bg-raised" : "border-thread"
                } ${p.fictional ? "border-dashed" : ""}`}
              >
                <span className="flex items-center gap-2">
                  <input type="radio" name={`${name}-periode`} checked={checked} onChange={() => setPeriod(p.id)} className="size-4 accent-warning" />
                  <span className="font-display text-xl font-extrabold">{p.label}</span>
                </span>
                <span className="mt-1 text-sm font-semibold">{p.fictional ? "Souvenirs du futur — scénarios fictifs" : "Faits réels, sourcés"}</span>
                {p.fictional && (
                  <span className="mt-1">
                    <FictionStamp />
                  </span>
                )}
                <span className="mt-2 text-sm text-mist">
                  {odds.count} cartes · 1 chance sur {odds.count} chacune ({percentOf(odds.perCard)})
                </span>
                <span className="text-sm text-mist">Nouvelle carte pour vous{NB}: {percentOf(odds.fresh)}</span>
                <span className="mt-1 text-xs text-mist">
                  {WHEEL.filter((s) => odds.byRoom[s.room] > 0)
                    .map((s) => `${s.label} ${percentOf(odds.byRoom[s.room])}`)
                    .join(" · ")}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <button
        type="button"
        disabled={busy || rolling || !enough}
        onClick={() => void spin()}
        data-track="Casino : roulette, lancer"
        className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-warning px-5 text-lg font-extrabold text-ink hover:bg-white disabled:opacity-60"
      >
        Lancer la bille
        <span className="inline-flex items-center gap-1 text-base font-bold">
          (<Jeton className="size-4" /> {ROULETTE_COST})
        </span>
      </button>
      {!enough && (
        <p className="mt-2 text-sm text-mist">
          Il vous faut au moins {ROULETTE_COST + 1} jetons{NB}: la roulette n’en prend jamais le dernier. Gagnez-en à la Table du Temps ou au Poker des
          Souvenirs.
        </p>
      )}

      {rolling && (
        <div className="mt-6 flex items-center gap-4">
          <div className="relative size-24 rounded-full border-4 border-warning bg-[conic-gradient(#7c3aed_0_12.5%,#14172b_0_25%,#7c3aed_0_37.5%,#14172b_0_50%,#7c3aed_0_62.5%,#14172b_0_75%,#7c3aed_0_87.5%,#14172b_0)]">
            <span className={`absolute inset-0 ${styles.ball}`}>
              <span className="absolute left-1/2 top-1 size-3 -translate-x-1/2 rounded-full bg-white shadow" />
            </span>
          </div>
          <p className="text-lg font-semibold text-lavender">La bille tourne…</p>
        </div>
      )}
      <p role="status" className="mt-4 min-h-6 font-semibold text-lavender">
        {rolling ? "" : message}
      </p>

      {!rolling && result && card && (
        <div className="mt-2 grid items-start gap-6 sm:grid-cols-[14rem_minmax(0,1fr)]">
          <GameCard card={card} revealed legendary={view.collection[card.id]?.legendary} dealt={fresh} discovered={fresh && result.won.isNew} />
          <div className="rounded-2xl bg-raised p-4">
            <p className="text-sm text-mist">Dernière bille · {PERIODS.find((p) => p.id === result.period)?.label}</p>
            <CardSheet card={card} legendary={view.collection[card.id]?.legendary} copies={view.collection[card.id]?.copies} />
          </div>
        </div>
      )}
    </div>
  );
}
