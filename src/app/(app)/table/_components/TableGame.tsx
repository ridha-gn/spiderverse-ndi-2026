"use client";

// « Roue des Connaissances » + « La Table du Temps »: the wheel shows each room's chance, the server deals a card
// (Nova's choice), the wheel turns to its room, the visitor bets 1 to 3 chips on « Fait réel » or « Souvenir du
// futur », and the card turns over with its explanation. Used on the casino's page and in its 3D room.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { roomOdds, percentOf } from "../_lib/ai/odds";
import type { Kind } from "../_lib/ai/croupier";
import type { TableCard, TableRoom } from "../_lib/data/deck";
import { ROUND_SIZE, maxBet, outcomeText } from "../_lib/games/table";
import { WHEEL } from "../_lib/games/wheel";
import { Bet } from "./Bet";
import { CardSheet, GameCard } from "./Cards";
import { startSpin, useSpin } from "./spin";
import { reducedMotion, type CasinoHook } from "./useCasino";
import { Wheel } from "./Wheel";
import { GAME_SOUND } from "../_lib/sound";

const NB = " ";

type Props = {
  casino: CasinoHook;
  cards: readonly TableCard[];
  rooms: readonly TableRoom[];
  /** Draw the wheel (the casino's page); the 3D room has its own. */
  showWheel: boolean;
  /** Names the radio groups apart when two tables are on screen. */
  name: string;
};

export function TableGame({ casino, cards, rooms, showWheel, name }: Props) {
  const { view, busy, byId, play, sound } = casino;
  const spin = useSpin();
  const [bet, setBet] = useState(1);
  const [message, setMessage] = useState("");
  const typed = useRef("");
  const nextButton = useRef<HTMLButtonElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const realButton = useRef<HTMLButtonElement>(null);
  const deck = useMemo(() => cards.map(({ id, room, kind }) => ({ id, room, kind })), [cards]);
  const roomName = (slug: string) => rooms.find((r) => r.slug === slug)?.name ?? slug;

  const round = view?.round;
  const current = round?.current ? byId.get(round.current.card) : undefined;
  const turning = Boolean(current && spin.spinning && spin.card === current.id);
  const waiting = round?.phase === "mise" && Boolean(current) && !turning;

  const odds = useMemo(
    () => (view ? roomOdds(deck, view.memory, { mode: view.mode, exclude: view.round.dealt, rooms: WHEEL.map((s) => s.room) }) : null),
    [deck, view],
  );

  // Once the wheel has stopped, the bet is the next thing to do.
  useEffect(() => {
    if (waiting) realButton.current?.focus({ preventScroll: true });
  }, [waiting]);

  if (!view || !round) return <p className="mt-6 text-mist">Nova prépare la table…</p>;
  const allowed = maxBet(view.chips);
  const stake = Math.min(bet, allowed);

  async function turn() {
    setMessage("");
    sound("jeton");
    const result = await play({ type: "deal" });
    const dealt = result.view?.round.current;
    if (!result.ok || !dealt) return;
    const ms = startSpin(dealt.card, reducedMotion());
    if (ms > 0) sound(GAME_SOUND.roue, ms / 1000);
    window.setTimeout(() => sound("carte"), ms);
    if (result.view?.round.phase === "fin") setMessage("Le paquet est épuisé pour cette partie.");
  }

  async function choose(guess: Kind) {
    if (!waiting || !current || busy || !round?.game) return;
    sound("carte");
    const result = await play({ type: "bet", game: round.game, guess, bet: stake });
    const last = result.view?.round.last;
    const kind = result.view?.round.current?.kind;
    if (!result.ok || !last || !kind) return;
    window.setTimeout(() => sound(last.bonus ? "jackpot" : last.won?.isNew ? "decouverte" : last.right ? "gagne" : "perdu"), 180);
    setMessage(outcomeText(last, kind));
    window.setTimeout(() => nextButton.current?.focus({ preventScroll: true }), 0);
  }

  async function back() {
    setMessage("");
    sound("jeton");
    await play({ type: "clear" });
    window.setTimeout(() => launch.current?.focus({ preventScroll: true }), 0);
  }

  // 1 2 3 to bet, R or F to choose; « 777 » typed anywhere at the table is a secret.
  function onKey(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    typed.current = (typed.current + key).slice(-3);
    if (typed.current === "777" && view && !view.eggs.code) {
      event.stopPropagation();
      void play({ type: "egg", which: "code" }).then((r) => {
        if (!r.ok) return;
        sound("jackpot");
        setMessage(`Jackpot secret${NB}! Vous avez trouvé le 777${NB}: sept jetons de plus.`);
      });
      return;
    }
    if (!waiting) return;
    if (["1", "2", "3"].includes(key) && Number(key) <= allowed) {
      event.stopPropagation();
      setBet(Number(key));
      sound("jeton");
    } else if (key === "r" || key === "f") {
      event.stopPropagation();
      void choose(key === "r" ? "reel" : "futur");
    }
  }

  const right = round.plays.filter((p) => p.right).length;
  const cardNumber = Math.min(round.plays.length + (round.phase === "mise" && round.current ? 1 : 0), ROUND_SIZE);

  return (
    <div onKeyDown={onKey}>
      <p className="text-xs font-bold uppercase tracking-widest text-glow">
        La Table du Temps · partie {round.number} · carte {Math.max(cardNumber, 1)} sur {ROUND_SIZE}
        {round.streak >= 2 && ` · ${round.streak} bonnes d’affilée`}
      </p>

      {round.phase === "fin" ? (
        <div className="mt-4">
          <p className="font-display text-3xl font-extrabold">
            Partie terminée{NB}: {right} bonne{right > 1 ? "s" : ""} réponse{right > 1 ? "s" : ""} sur {round.plays.length}
          </p>
          <p className="mt-2 text-mist">Vos jetons, votre collection et ce que Nova a appris de vous sont gardés pour la partie suivante.</p>
          <button type="button" ref={launch} disabled={busy} onClick={() => void back()} data-track="Casino : nouvelle partie" className="mt-5 min-h-11 rounded-xl bg-warning px-5 font-bold text-ink hover:bg-white disabled:opacity-60">
            Nouvelle partie
          </button>
        </div>
      ) : !current ? (
        <div className={showWheel ? "mt-4 grid items-center gap-6 sm:grid-cols-[16rem_minmax(0,1fr)]" : "mt-3"}>
          {showWheel && <Wheel room={null} />}
          <div>
            <p className="text-lavender">La roue désigne la salle du musée d’où vient votre prochaine carte. Ses chances, avant qu’elle tourne{NB}:</p>
            <ul className="mt-3 space-y-2" aria-label="Chances de chaque salle">
              {WHEEL.map((sector) => (
                <li key={sector.room} className="flex items-center gap-3">
                  <span aria-hidden="true" className="size-4 shrink-0 rounded-full" style={{ background: sector.colour }} />
                  <span className="w-24 shrink-0 font-semibold">{sector.label}</span>
                  <span aria-hidden="true" className="block h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full rounded-full" style={{ width: `${Math.round((odds?.[sector.room] ?? 0) * 100)}%`, background: sector.colour }} />
                  </span>
                  <span className="w-14 shrink-0 text-right tabular-nums">{percentOf(odds?.[sector.room] ?? 0)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-mist">
              {view.mode === "ia"
                ? `Mode IA${NB}: ces chances sont estimées en rejouant 4${NB}000 fois le tirage de Nova sur ce qu’elle sait de vous.`
                : `Mode hasard${NB}: chaque salle a la part des cartes qu’il lui reste.`}
            </p>
            <button
              ref={launch}
              type="button"
              onClick={() => void turn()}
              disabled={busy}
              data-track="Casino : lancer la roue"
              className="mt-4 min-h-12 w-full rounded-2xl bg-warning px-5 text-lg font-extrabold text-ink hover:bg-white disabled:opacity-60"
            >
              Lancer la roue
            </button>
          </div>
        </div>
      ) : (
        <div className={`mt-4 grid items-start gap-6 ${showWheel || round.phase === "revele" ? "sm:grid-cols-[14rem_minmax(0,1fr)]" : ""}`}>
          <div className="space-y-4">
            {showWheel && turning && <Wheel room={current.room} />}
            {!turning && <GameCard card={current} revealed={round.phase === "revele"} dealt={spin.card === current.id} discovered={round.last?.won?.isNew === true} />}
          </div>
          <div>
            {turning ? (
              <p className="text-lg font-semibold text-lavender">La roue tourne…</p>
            ) : round.phase === "mise" ? (
              <>
                <p className="text-lavender">
                  La roue s’est arrêtée sur la <strong className="text-white">{roomName(current.room)}</strong>. Nova vous sert une carte, face cachée.
                </p>
                <p className="mt-3 text-lg font-semibold">Fait réel ou souvenir du futur{NB}?</p>
                <div className="mt-3">
                  <Bet name={`${name}-mise`} chips={view.chips} value={stake} disabled={busy} onChange={(b) => (setBet(b), sound("jeton"))} />
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    ref={realButton}
                    type="button"
                    disabled={busy}
                    onClick={() => void choose("reel")}
                    data-track="Casino : miser fait réel"
                    className="min-h-14 rounded-2xl bg-accent-50 px-4 text-lg font-bold text-accent-700 hover:bg-white disabled:opacity-60"
                  >
                    <Icon name="valide" className="mr-2" />
                    Fait réel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void choose("futur")}
                    data-track="Casino : miser souvenir du futur"
                    className="min-h-14 rounded-2xl border-2 border-dashed border-lavender bg-primary-50 px-4 text-lg font-bold text-primary-700 hover:bg-white disabled:opacity-60"
                  >
                    <Icon name="etoile" className="mr-2" />
                    Souvenir du futur
                  </button>
                </div>
                <p className="mt-3 text-sm text-mist">
                  Au clavier{NB}: 1, 2 ou 3 pour miser, R pour «{NB}Fait réel{NB}», F pour «{NB}Souvenir du futur{NB}».
                </p>
              </>
            ) : (
              <Reveal card={current} view={view} nextButton={nextButton} onNext={() => void back()} busy={busy} />
            )}
          </div>
        </div>
      )}

      <p role="status" className="mt-4 min-h-6 font-semibold text-lavender">
        {turning ? "" : message}
      </p>
    </div>
  );
}

/** After the bet: won or lost, the card's full sheet, and why Nova dealt it. */
function Reveal({
  card,
  view,
  nextButton,
  onNext,
  busy,
}: {
  card: TableCard;
  view: NonNullable<CasinoHook["view"]>;
  nextButton: React.RefObject<HTMLButtonElement | null>;
  onNext: () => void;
  busy: boolean;
}) {
  const last = view.round.last;
  const why = view.round.current?.why;
  return (
    <div>
      <p className={`text-2xl font-extrabold ${last?.right ? "text-mint" : "text-bug"}`}>
        <Icon name={last?.right ? "valide" : "croix"} className="mr-2" />
        {last?.right ? "Gagné" : "Perdu"} · {card.kind === "reel" ? "Fait réel" : "Souvenir du futur — imaginé"}
      </p>
      {last?.bonus && (
        <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-warning px-4 py-1 font-extrabold text-ink">
          <Icon name="etoile" />
          Série de 5{NB}: +10 jetons
        </p>
      )}
      {!last?.right && (
        <p className="mt-2 text-lavender">
          {card.kind === "reel"
            ? `C’est arrivé en ${card.year}, et une source le prouve${NB}: c’est la marque d’un fait réel.`
            : `C’est un futur imaginé pour ${card.year}${NB}: après 2026, rien ne peut encore être prouvé.`}
        </p>
      )}
      <div className="mt-3">
        <CardSheet card={card} />
      </div>
      {why && (
        <details className="mt-3 rounded-xl bg-raised p-3">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Pourquoi cette carte{NB}?</summary>
          <p className="mt-2 text-mist">{why}</p>
        </details>
      )}
      <button
        ref={nextButton}
        type="button"
        disabled={busy}
        onClick={onNext}
        data-track="Casino : revenir à la roue"
        className="mt-4 min-h-11 rounded-xl bg-warning px-5 font-bold text-ink hover:bg-white disabled:opacity-60"
      >
        {view.round.plays.length >= ROUND_SIZE ? "Voir le bilan" : "Revenir à la roue"}
      </button>
    </div>
  );
}
