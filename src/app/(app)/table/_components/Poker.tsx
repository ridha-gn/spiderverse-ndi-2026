"use client";

// « Poker des Souvenirs »: Nova states something; « Je te crois » or « Je détecte un bluff », with a bet. Then the
// truth, the clues to spot a bluff, and the source.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import type { TableCard } from "../_lib/data/deck";
import { isBluff, pokerExplain, pokerHint, type PokerCall } from "../_lib/games/poker";
import { maxBet } from "../_lib/games/table";
import { Bet } from "./Bet";
import { CardSheet } from "./Cards";
import { NovaFace } from "./Nova";
import type { CasinoHook } from "./useCasino";
import { GAME_SOUND } from "../_lib/sound";

const NB = " ";

export function Poker({ casino, name }: { casino: CasinoHook; name: string }) {
  const { view, busy, byId, play, sound } = casino;
  const [bet, setBet] = useState(1);
  const [hint, setHint] = useState(false);
  const [message, setMessage] = useState("");
  const believe = useRef<HTMLButtonElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const hand = view?.poker ?? null;
  const card: TableCard | undefined = hand ? byId.get(hand.card) : undefined;

  // A statement is always waiting when the visitor arrives (asked once: an error is shown, not retried in a loop).
  const needsHand = view !== null && (!hand || !card);
  const asked = useRef(false);
  useEffect(() => {
    if (!needsHand || asked.current) return;
    asked.current = true;
    void play({ type: "poker-deal" });
  }, [needsHand, play]);

  if (!view || !hand || !card) return <p className="text-mist">Nova mélange ses souvenirs…</p>;
  const stake = Math.min(bet, maxBet(view.chips));

  async function answer(call: PokerCall) {
    if (!hand || hand.phase !== "annonce" || busy) return;
    sound("carte");
    const result = await play({ type: "poker-answer", game: hand.id, call, bet: stake });
    const after = result.view?.poker;
    if (!result.ok || !after?.outcome || !after.variant) return;
    const { right, bet: staked, credit } = after.outcome;
    window.setTimeout(() => sound(right ? "gagne" : "perdu"), 180);
    setMessage(
      `${right ? "Bien vu" : "Raté"}${NB}: ${isBluff(after.variant) ? "Nova bluffait" : "Nova disait vrai"}. ${right ? "Plus" : "Moins"} ${staked} jeton${staked > 1 ? "s" : ""}.${credit ? ` La maison vous offre trois jetons.` : ""}`,
    );
    window.setTimeout(() => again.current?.focus({ preventScroll: true }), 0);
  }

  async function next() {
    setHint(false);
    setMessage("");
    sound("jeton");
    await play({ type: "poker-deal" });
    sound(GAME_SOUND.poker);
    window.setTimeout(() => believe.current?.focus({ preventScroll: true }), 0);
  }

  // C to believe, B for a bluff, 1 2 3 to bet (kept from the 3D visit's own keys).
  function onKey(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || hand?.phase !== "annonce") return;
    const key = event.key.toLowerCase();
    if (["1", "2", "3"].includes(key) && Number(key) <= maxBet(view!.chips)) {
      event.stopPropagation();
      setBet(Number(key));
    } else if (key === "c" || key === "b") {
      event.stopPropagation();
      void answer(key === "c" ? "crois" : "bluff");
    }
  }

  const explained = hand.variant ? pokerExplain({ variant: hand.variant, claim: hand.claim }, card) : null;

  return (
    <div onKeyDown={onKey}>
      <p className="text-lavender">
        Nova vous annonce un souvenir. Vrai, ou bluff{NB}? Misez sur votre esprit critique{NB}: un bluff change une date, ou fait passer un futur
        imaginé pour un fait (ou l’inverse).
      </p>
      <div className="mt-4 flex items-start gap-3">
        <NovaFace className="size-14 shrink-0" />
        <blockquote className="rounded-2xl rounded-tl-none border border-glow/40 bg-[#0b2a3a] p-4 text-lg font-semibold leading-relaxed text-white">
          {hand.statement}
          <footer className="mt-1 text-sm font-normal text-mist">Nova, {card.roomName}</footer>
        </blockquote>
      </div>

      {hand.phase === "annonce" ? (
        <>
          <div className="mt-4">
            <Bet name={`${name}-mise`} chips={view.chips} value={stake} disabled={busy} onChange={(b) => (setBet(b), sound("jeton"))} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              ref={believe}
              type="button"
              disabled={busy}
              onClick={() => void answer("crois")}
              data-track="Casino : poker, je te crois"
              className="min-h-14 rounded-2xl bg-accent-50 px-4 text-lg font-bold text-accent-700 hover:bg-white disabled:opacity-60"
            >
              <Icon name="valide" className="mr-2" />
              Je te crois
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void answer("bluff")}
              data-track="Casino : poker, bluff"
              className="min-h-14 rounded-2xl border-2 border-bug bg-danger-50 px-4 text-lg font-bold text-danger-700 hover:bg-white disabled:opacity-60"
            >
              <Icon name="croix" className="mr-2" />
              Je détecte un bluff
            </button>
          </div>
          <p className="mt-3 text-sm text-mist">
            Au clavier{NB}: 1, 2 ou 3 pour miser, C pour «{NB}Je te crois{NB}», B pour «{NB}Je détecte un bluff{NB}».
          </p>
          <button type="button" onClick={() => setHint(true)} aria-expanded={hint} className="mt-2 inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
            Demander un indice à Nova
          </button>
          {hint && <p className="rounded-xl bg-raised p-3 text-mist">{pokerHint(hand.imagined)}</p>}
        </>
      ) : (
        explained && (
          <div className="mt-4">
            <p className={`text-2xl font-extrabold ${hand.outcome?.right ? "text-mint" : "text-bug"}`}>
              <Icon name={hand.outcome?.right ? "valide" : "croix"} className="mr-2" />
              {hand.outcome?.right ? "Bien vu" : "Raté"}
            </p>
            <p className="mt-2 text-lg font-semibold">{explained.verdict}</p>
            {explained.clues.length > 0 && (
              <>
                <h3 className="mt-3 font-semibold">Les indices</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-lavender">
                  {explained.clues.map((clue) => (
                    <li key={clue}>{clue}</li>
                  ))}
                </ul>
              </>
            )}
            <div className="mt-4 rounded-2xl bg-raised p-4">
              <CardSheet card={card} />
            </div>
            <button ref={again} type="button" disabled={busy} onClick={() => void next()} data-track="Casino : poker, main suivante" className="mt-4 min-h-11 rounded-xl bg-warning px-5 font-bold text-ink hover:bg-white disabled:opacity-60">
              Nouvelle annonce
            </button>
          </div>
        )
      )}
      <p role="status" className="mt-4 min-h-6 font-semibold text-lavender">
        {message}
      </p>
      <p className="text-sm text-mist">
        Annonces jouées{NB}: {view.stats.pokerPlayed} · justes{NB}: {view.stats.pokerRight} · bluffs démasqués{NB}: {view.stats.bluffsCaught}
      </p>
    </div>
  );
}
