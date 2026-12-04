"use client";

// « Jackpot Souvenir »: three reels, Salle, Année and Impact. When the three describe one and the same card of the
// museum, the visitor wins its legendary edition; otherwise the panel tells which card each reel came from. The
// server pulls the reels; the chance is shown before playing.

import { useState } from "react";
import { percentOf } from "../_lib/ai/odds";
import type { TableRoom } from "../_lib/data/deck";
import { gainText } from "../_lib/games/collection";
import { COHERENT_CHANCE, JACKPOT_COST, jackpotExplain } from "../_lib/games/jackpot";
import { CardSheet, GameCard } from "./Cards";
import styles from "./casino.module.css";
import { Jeton } from "./Jeton";
import { reducedMotion, type CasinoHook } from "./useCasino";
import { GAME_SOUND } from "../_lib/sound";

const NB = " ";
/** Each reel stops a little after the one before. */
const STOP_MS = [900, 1400, 1900];

export function Jackpot({ casino, rooms }: { casino: CasinoHook; rooms: readonly TableRoom[] }) {
  const { view, busy, byId, play, sound } = casino;
  const [stopped, setStopped] = useState(3);
  const [message, setMessage] = useState("");
  /** The result just drawn: a legendary card won is dealt with a halo. */
  const [fresh, setFresh] = useState(false);
  if (!view) return <p className="text-mist">Le jackpot s’allume…</p>;

  const roomName = (slug: string) => rooms.find((r) => r.slug === slug)?.name ?? slug;
  const enough = view.chips >= JACKPOT_COST + 1;
  const result = view.jackpot;
  const rolling = stopped < 3;
  const card = result?.card ? byId.get(result.card) : undefined;
  const from = result ? { room: byId.get(result.from.room), year: byId.get(result.from.year), impact: byId.get(result.from.impact) } : null;

  async function pull() {
    setMessage("");
    setFresh(false);
    sound("jeton");
    const reply = await play({ type: "jackpot" });
    const after = reply.view?.jackpot;
    if (!reply.ok || !after) return;
    if (reducedMotion()) {
      setStopped(3);
      finish(after.card, after.won);
      return;
    }
    setStopped(0);
    sound(GAME_SOUND.jackpot, STOP_MS[2] / 1000);
    STOP_MS.forEach((ms, i) =>
      window.setTimeout(() => {
        setStopped(i + 1);
        sound("arret");
        if (i === 2) finish(after.card, after.won);
      }, ms),
    );
  }

  function finish(cardId: string | null, won: NonNullable<typeof result>["won"]) {
    setFresh(true);
    const got = cardId ? byId.get(cardId) : undefined;
    if (got && won) {
      sound("jackpot");
      setMessage(`Jackpot${NB}! ${gainText(won, got.title)}`);
    } else {
      sound("perdu");
      setMessage("Pas de combinaison cette fois. Lisez d’où vient chaque rouleau.");
    }
  }

  const reels: { label: string; value: string }[] = result
    ? [
        { label: "Salle", value: roomName(result.reels.room) },
        { label: "Année", value: String(result.reels.year) },
        { label: "Impact", value: result.reels.impact },
      ]
    : [
        { label: "Salle", value: "?" },
        { label: "Année", value: "?" },
        { label: "Impact", value: "?" },
      ];

  return (
    <div>
      <p className="text-lavender">
        Trois rouleaux{NB}: une salle, une année, un impact. Si les trois décrivent la même carte du musée, vous gagnez son édition légendaire, en or.
        Sinon, le jackpot vous dit d’où vient chaque rouleau{NB}: même perdu, un tirage apprend qui a fait quoi, et quand.
      </p>
      <p className="mt-2 font-semibold">
        Chance de combinaison cohérente{NB}: 1 chance sur {Math.round(1 / COHERENT_CHANCE)} ({percentOf(COHERENT_CHANCE)}), fixée et la même à chaque tirage.
      </p>

      <div className="mt-4 grid gap-2 sm:grid-cols-[6rem_6rem_minmax(0,1fr)]" aria-hidden={rolling}>
        {reels.map((reel, i) => {
          const turning = i >= stopped;
          return (
            <div key={reel.label} className="overflow-hidden rounded-2xl border-4 border-warning bg-[#0b0d1a] p-3 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-warning">{reel.label}</p>
              <p className={`mt-1 min-h-12 content-center font-display font-extrabold text-white ${i === 2 ? "text-base leading-snug" : "text-2xl"}`}>
                {turning ? (
                  <span className={`block text-mist ${styles.reel}`}>{i === 1 ? "20··" : "· · ·"}</span>
                ) : (
                  reel.value
                )}
              </p>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={busy || rolling || !enough}
        onClick={() => void pull()}
        data-track="Casino : jackpot, tirer"
        className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-warning px-5 text-lg font-extrabold text-ink hover:bg-white disabled:opacity-60"
      >
        Tirer le levier
        <span className="inline-flex items-center gap-1 text-base font-bold">
          (<Jeton className="size-4" /> {JACKPOT_COST})
        </span>
      </button>
      {!enough && (
        <p className="mt-2 text-sm text-mist">
          Il vous faut au moins {JACKPOT_COST + 1} jetons{NB}: le jackpot n’en prend jamais le dernier. Gagnez-en à la Table du Temps ou au Poker des
          Souvenirs.
        </p>
      )}
      <p role="status" className="mt-4 min-h-6 font-semibold text-lavender">
        {rolling ? "Les rouleaux tournent…" : message}
      </p>

      {!rolling && result && from?.room && from.year && from.impact && (
        <p className="mt-1 leading-relaxed">{jackpotExplain({ card: card ?? null, from: { room: from.room, year: from.year, impact: from.impact } }, roomName)}</p>
      )}

      {!rolling && result && card && (
        <div className="mt-4 grid items-start gap-6 sm:grid-cols-[14rem_minmax(0,1fr)]">
          <GameCard card={card} revealed legendary dealt={fresh} discovered={fresh} />
          <div className="rounded-2xl bg-raised p-4">
            <CardSheet card={card} legendary copies={view.collection[card.id]?.copies} />
          </div>
        </div>
      )}
      {!rolling && result && !card && from?.impact && (
        <div className="mt-4 rounded-2xl bg-raised p-4">
          <p className="text-sm text-mist">La carte dont vient l’impact</p>
          <CardSheet card={from.impact} />
        </div>
      )}
      <p className="mt-4 text-sm text-mist">
        Tirages{NB}: {view.stats.jackpot} · cartes légendaires{NB}: {Object.values(view.collection).filter((o) => o.legendary).length}
      </p>
    </div>
  );
}
