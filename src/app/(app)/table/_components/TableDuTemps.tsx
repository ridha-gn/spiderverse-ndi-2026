"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/content/museum";
import { ExhibitIcon } from "../../_components/ExhibitIcon";
import { KindBadge } from "../../_components/KindBadge";
import { errorEstimate, explain, seen, type Card, type Kind } from "../_lib/croupier";
import { ROUND_SIZE, byMode, calibration, closeGuide, deal, findEgg, maxBet, newRound, next, placeBet, setMode, setSound, type Table } from "../_lib/game";
import { seeded, type Rng } from "../_lib/rng";
import { playSound, type TableSound } from "../_lib/sound";
import { updateTable, useTable } from "../_lib/store";
import { Jeton } from "./Jeton";

export type TableCard = Card & {
  roomName: string;
  year: number;
  title: string;
  cartel: string;
  icon: IconName;
  seed: string | null;
  source: { publisher: string; title: string; url: string; english: boolean };
};

const KIND_LABEL: Record<Kind, string> = { reel: "Fait réel", futur: "Souvenir du futur" };
const percent = (n: number) => `${Math.round(n * 100)} %`;

export function TableDuTemps({ cards, rooms }: { cards: TableCard[]; rooms: { slug: string; name: string }[] }) {
  const deck = useMemo<Card[]>(() => cards.map(({ id, room, kind }) => ({ id, room, kind })), [cards]);
  const byId = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const table = useTable(deck);
  const [bet, setBet] = useState(1);
  const [message, setMessage] = useState("");
  const rngRef = useRef<Rng | null>(null);
  const typed = useRef("");
  const nextButton = useRef<HTMLButtonElement>(null);
  const guideButton = useRef<HTMLButtonElement>(null);
  const guideTitle = useRef<HTMLHeadingElement>(null);
  // « Comment jouer » opens by itself until it is closed once; the button below the table reopens it.
  const [guideAgain, setGuideAgain] = useState(false);
  const guideOpen = !table.guideSeen || guideAgain;

  const rng = () => (rngRef.current ??= seeded((Date.now() ^ (table.history.length * 2654435761)) >>> 0));
  const sound = (name: TableSound) => table.sound && playSound(name);
  const update = (change: (t: Table) => Table) => updateTable(deck, change);

  // A card is always waiting when the round is under way (first visit, or a game left half dealt).
  useEffect(() => {
    if (table.round.phase === "mise" && !table.round.current) update((t) => deal(t, deck, rng()));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deal once per missing card
  }, [table.round.phase, table.round.current, deck]);

  const round = table.round;
  const current = round.current ? byId.get(round.current.card.id) : undefined;
  const allowed = maxBet(table);
  const stake = Math.min(bet, allowed);

  function choose(guess: Kind) {
    if (round.phase !== "mise" || !current) return;
    const after = placeBet(table, guess, stake);
    if (after === table) return;
    const last = after.round.last!;
    sound("carte");
    window.setTimeout(() => sound(last.jackpot ? "jackpot" : last.right ? "gagne" : "perdu"), 180);
    const parts = [
      last.right ? `Gagné : c’était un ${KIND_LABEL[current.kind].toLowerCase()}. Plus ${last.bet} jeton${last.bet > 1 ? "s" : ""}.` : `Perdu : c’était un ${KIND_LABEL[current.kind].toLowerCase()}. Moins ${last.bet} jeton${last.bet > 1 ? "s" : ""}.`,
      last.jackpot ? "Jackpot : cinq bonnes réponses d’affilée, dix jetons de plus." : "",
      last.credit ? "La maison vous offre trois jetons : ici, on ne perd jamais pour de vrai." : "",
      last.collected ? "La carte rejoint votre collection." : "",
    ];
    setMessage(parts.filter(Boolean).join(" "));
    update(() => after);
    window.setTimeout(() => nextButton.current?.focus(), 0);
  }

  function goOn() {
    setMessage("");
    sound("jeton");
    update((t) => (t.round.phase === "fin" ? newRound(t, deck, rng()) : next(t, deck, rng())));
  }

  function onKey(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    typed.current = (typed.current + key).slice(-3);
    if (typed.current === "777" && !table.egg) {
      update(findEgg);
      sound("jackpot");
      setMessage("Jackpot secret ! Vous avez trouvé le 777 : sept jetons de plus.");
      return;
    }
    if (round.phase === "mise" && ["1", "2", "3"].includes(key) && Number(key) <= allowed) {
      setBet(Number(key));
      sound("jeton");
    } else if (round.phase === "mise" && key === "r") choose("reel");
    else if (round.phase === "mise" && key === "f") choose("futur");
  }

  function closeHowTo() {
    const wasReopened = guideAgain;
    setGuideAgain(false);
    update(closeGuide);
    if (wasReopened) window.setTimeout(() => guideButton.current?.focus(), 0);
  }

  function openHowTo() {
    setGuideAgain(true);
    window.setTimeout(() => guideTitle.current?.focus(), 0);
  }

  const flair = calibration(table.history);
  const modes = byMode(table.history);
  const roundRight = round.plays.filter((p) => p.right).length;

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {guideOpen && <HowToPlay titleRef={guideTitle} onClose={closeHowTo} />}

      {/* The table: keys work while focus is inside it (1 2 3 to bet, R or F to choose). */}
      <section
        aria-labelledby="table-titre"
        onKeyDown={onKey}
        className="rounded-3xl border-4 border-raised bg-panel p-4 text-white shadow-lg sm:p-6"
      >
        <h2 id="table-titre" className="sr-only">
          La table
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-2xl font-extrabold" aria-live="polite">
            <Jeton className="size-8" />
            {table.chips} jeton{table.chips > 1 ? "s" : ""} de mémoire
          </p>
          <p className="text-mist">
            Partie {round.number} · carte {Math.min(round.plays.length + (round.phase === "mise" ? 1 : 0), ROUND_SIZE)} sur {ROUND_SIZE}
            {round.streak >= 2 && <> · {round.streak} bonnes d’affilée</>}
          </p>
        </div>

        {round.phase === "fin" ? (
          <RoundEnd table={table} right={roundRight} onNew={goOn} />
        ) : current ? (
          <div className="mt-6 grid items-start gap-6 sm:grid-cols-[14rem_minmax(0,1fr)]">
            <PlayingCard card={current} revealed={round.phase === "revele"} />
            <div>
              {round.phase === "mise" ? (
                <>
                  <p className="text-lg font-semibold">Fait réel ou souvenir du futur&nbsp;?</p>
                  <fieldset className="mt-4">
                    <legend className="text-mist">Votre mise</legend>
                    <div className="mt-2 flex gap-2">
                      {[1, 2, 3].map((value) => (
                        <label
                          key={value}
                          className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-glow ${
                            stake === value ? "border-warning bg-warning text-ink" : "border-thread text-white"
                          } ${value > allowed ? "cursor-not-allowed opacity-50" : ""}`}
                        >
                          <input
                            type="radio"
                            name="mise"
                            value={value}
                            checked={stake === value}
                            disabled={value > allowed}
                            onChange={() => {
                              setBet(value);
                              sound("jeton");
                            }}
                            className="sr-only"
                          />
                          <Jeton className="size-5" />
                          {value}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => choose("reel")}
                      data-track="Table : miser fait réel"
                      className="min-h-14 rounded-2xl bg-accent-50 px-4 text-lg font-bold text-accent-700 hover:bg-white"
                    >
                      <Icon name="valide" className="mr-2" />
                      Fait réel
                    </button>
                    <button
                      type="button"
                      onClick={() => choose("futur")}
                      data-track="Table : miser souvenir du futur"
                      className="min-h-14 rounded-2xl border-2 border-dashed border-lavender bg-primary-50 px-4 text-lg font-bold text-primary-700 hover:bg-white"
                    >
                      <Icon name="etoile" className="mr-2" />
                      Souvenir du futur
                    </button>
                  </div>
                  <p className="mt-4 text-sm text-mist">
                    Au clavier&nbsp;: 1, 2 ou 3 pour miser, R pour «&nbsp;Fait réel&nbsp;», F pour «&nbsp;Souvenir du futur&nbsp;».
                  </p>
                </>
              ) : (
                <Reveal card={current} table={table} roomName={current.roomName} nextButton={nextButton} onNext={goOn} />
              )}
            </div>
          </div>
        ) : (
          <p className="mt-6 text-mist">Le croupier bat les cartes…</p>
        )}

        <p role="status" className="mt-4 min-h-6 font-semibold text-lavender">
          {message}
        </p>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 border-t border-thread pt-4 text-sm">
          <fieldset>
            <legend className="text-mist">Qui choisit les cartes&nbsp;?</legend>
            <div className="mt-1 flex gap-4">
              {(["ia", "hasard"] as const).map((mode) => (
                <label key={mode} className="flex min-h-11 cursor-pointer items-center gap-2">
                  <input type="radio" name="mode" checked={table.mode === mode} onChange={() => update((t) => setMode(t, mode))} className="size-4 accent-warning" />
                  {mode === "ia" ? "Le croupier (IA)" : "Le hasard"}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 self-end">
            <input type="checkbox" checked={table.sound} onChange={(e) => update((t) => setSound(t, e.target.checked))} className="size-4 accent-warning" />
            Sons de la table
          </label>
          {!guideOpen && (
            <button
              ref={guideButton}
              type="button"
              onClick={openHowTo}
              data-track="Table : comment jouer"
              className="inline-flex min-h-11 items-center gap-2 self-end font-semibold text-glow underline underline-offset-4"
            >
              Comment jouer&nbsp;?
            </button>
          )}
        </div>
      </section>

      <aside className="space-y-8">
        <Learned table={table} rooms={rooms} />
        {modes.ia.count >= 5 && modes.hasard.count >= 5 && (
          <p className="text-sm text-ink-muted">
            Avec le croupier, vous réussissez {percent(modes.ia.right / modes.ia.count)} des cartes, contre{" "}
            {percent(modes.hasard.right / modes.hasard.count)} au hasard. Il vous sert ce qui vous fait hésiter&nbsp;: c’est là
            qu’on progresse.
          </p>
        )}
        <Flair flair={flair} />
        <HowItWorks />
      </aside>

      <Collection cards={cards} collected={table.collection} />
    </div>
  );
}

/** « Comment jouer »: the rules in three steps, open on the first visit until the visitor closes it. */
function HowToPlay({ titleRef, onClose }: { titleRef: React.RefObject<HTMLHeadingElement | null>; onClose: () => void }) {
  return (
    <section aria-labelledby="regles-titre" className="rounded-2xl border-2 border-warning bg-surface p-4 sm:p-6 lg:col-span-2">
      <h2 id="regles-titre" ref={titleRef} tabIndex={-1} className="font-display text-2xl font-extrabold">
        Comment jouer
      </h2>
      <ol className="mt-3 grid gap-4 sm:grid-cols-3">
        <li className="flex gap-3">
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-warning font-extrabold text-ink">
            1
          </span>
          <p>
            Le croupier pose une carte du musée face cachée&nbsp;: vous ne voyez que son titre et sa salle, pas son année.
          </p>
        </li>
        <li className="flex gap-3">
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-warning font-extrabold text-ink">
            2
          </span>
          <p>
            Misez 1, 2 ou 3 jetons, puis choisissez&nbsp;: «&nbsp;Fait réel&nbsp;» (c’est arrivé, entre 2006 et 2026) ou
            «&nbsp;Souvenir du futur&nbsp;» (un futur imaginé, entre 2027 et 2046). Plus vous êtes sûr, plus vous misez.
          </p>
        </li>
        <li className="flex gap-3">
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-warning font-extrabold text-ink">
            3
          </span>
          <p>
            La carte se retourne&nbsp;: si vous avez vu juste, vous gagnez votre mise et la carte rejoint votre collection. Sinon,
            vous perdez votre mise.
          </p>
        </li>
      </ol>
      <p className="mt-4 text-ink-muted">
        Le croupier est une petite intelligence artificielle&nbsp;: il retient les genres de cartes où vous vous trompez et vous en
        sert davantage, pour que vous progressiez. Une partie dure dix cartes, et les jetons n’ont aucune valeur.
      </p>
      <button
        type="button"
        onClick={onClose}
        data-track="Table : fermer comment jouer"
        className="mt-4 min-h-11 rounded-xl bg-ink px-5 font-bold text-white hover:bg-primary"
      >
        J’ai compris
      </button>
    </section>
  );
}

/** The card: face down (title, room, drawing), then turned over (label and year). */
function PlayingCard({ card, revealed }: { card: TableCard; revealed: boolean }) {
  return (
    <div className="mx-auto w-56 [perspective:900px]">
      <div
        className={`relative h-80 transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none ${revealed ? "[transform:rotateY(180deg)]" : ""}`}
      >
        <article
          aria-hidden={revealed}
          className="absolute inset-0 flex flex-col rounded-2xl border-4 border-warning bg-white p-4 text-ink [backface-visibility:hidden]"
        >
          <p className="text-sm font-semibold text-ink-muted">{card.roomName}</p>
          <ExhibitIcon name={card.icon} className="mx-auto my-auto size-24 text-primary" />
          <h3 className="font-display text-xl font-extrabold leading-tight">{card.title}</h3>
          <p className="mt-1 text-sm text-ink-muted">Année cachée</p>
        </article>
        <article
          aria-hidden={!revealed}
          className={`absolute inset-0 flex flex-col rounded-2xl border-4 bg-white p-4 text-ink [backface-visibility:hidden] [transform:rotateY(180deg)] ${
            card.kind === "reel" ? "border-accent" : "border-dashed border-primary"
          }`}
        >
          {/* Filled only once turned over: before, the answer must not be anywhere in the page. */}
          {revealed && (
            <>
              <KindBadge kind={card.kind} />
              <p className="mt-3 font-display text-5xl font-extrabold leading-none">{card.year}</p>
              <ExhibitIcon name={card.icon} className="mx-auto my-auto size-16 text-ink-muted" />
              <h3 className="font-display text-xl font-extrabold leading-tight">{card.title}</h3>
            </>
          )}
        </article>
      </div>
    </div>
  );
}

/** After the bet: the card's full label, its proof, and why the croupier dealt it. */
function Reveal({
  card,
  table,
  roomName,
  nextButton,
  onNext,
}: {
  card: TableCard;
  table: Table;
  roomName: string;
  nextButton: React.RefObject<HTMLButtonElement | null>;
  onNext: () => void;
}) {
  const last = table.round.last;
  const choice = table.round.current;
  return (
    <div>
      <p className={`text-2xl font-extrabold ${last?.right ? "text-mint" : "text-bug"}`}>
        <Icon name={last?.right ? "valide" : "croix"} className="mr-2" />
        {last?.right ? "Gagné" : "Perdu"} · {card.kind === "reel" ? "Fait réel" : "Souvenir du futur — imaginé"}
      </p>
      {last?.jackpot && (
        <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-warning px-4 py-1 font-extrabold text-ink">
          <Icon name="etoile" />
          Jackpot
        </p>
      )}
      <p className="mt-3 leading-relaxed">{card.cartel}</p>
      {card.seed && (
        <p className="mt-2 leading-relaxed text-lavender">
          <span className="font-semibold">Ce qui existe déjà&nbsp;: </span>
          {card.seed}
        </p>
      )}
      <p className="mt-2 text-sm text-mist">
        {card.kind === "reel" ? "Source" : "Source de ce qui existe déjà"}&nbsp;:{" "}
        <a href={card.source.url} target="_blank" rel="noopener noreferrer" className="font-medium text-glow underline underline-offset-4">
          {card.source.publisher} — {card.source.title}
          <span className="sr-only"> (nouvel onglet)</span>
        </a>
        {card.source.english && " (en anglais)"}
      </p>
      {choice && (
        <details className="mt-4 rounded-xl bg-raised p-3">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Pourquoi cette carte&nbsp;?</summary>
          <p className="mt-2 text-mist">{explain(choice, roomName)}</p>
        </details>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button
          ref={nextButton}
          type="button"
          onClick={onNext}
          data-track="Table : carte suivante"
          className="min-h-11 rounded-xl bg-warning px-5 font-bold text-ink hover:bg-white"
        >
          {table.round.plays.length >= ROUND_SIZE ? "Voir le bilan" : "Carte suivante"}
        </button>
        <Link href={`/salles/${card.room}#${card.id}`} className="inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
          Voir dans la {roomName}
        </Link>
      </div>
    </div>
  );
}

function RoundEnd({ table, right, onNew }: { table: Table; right: number; onNew: () => void }) {
  return (
    <div className="mt-6">
      <p className="font-display text-3xl font-extrabold">
        Partie terminée&nbsp;: {right} bonne{right > 1 ? "s" : ""} réponse{right > 1 ? "s" : ""} sur {table.round.plays.length}
      </p>
      <p className="mt-2 text-mist">
        Vos jetons, votre collection et ce que le croupier a appris de vous sont gardés pour la partie suivante.
      </p>
      <button type="button" onClick={onNew} data-track="Table : nouvelle partie" className="mt-5 min-h-11 rounded-xl bg-warning px-5 font-bold text-ink hover:bg-white">
        Nouvelle partie
      </button>
    </div>
  );
}

/** What the AI croupier believes about the visitor, room by room: the same numbers it uses to choose. */
function Learned({ table, rooms }: { table: Table; rooms: { slug: string; name: string }[] }) {
  const cell = (arm: string) =>
    seen(table.memory, arm) === 0 ? (
      <span className="text-ink-muted">pas encore vu</span>
    ) : (
      <>
        {percent(1 - errorEstimate(table.memory, arm))}
        <span className="text-ink-muted"> · {seen(table.memory, arm)}</span>
      </>
    );
  return (
    <section aria-labelledby="appris-titre">
      <h2 id="appris-titre" className="font-display text-xl font-extrabold">
        Ce que le croupier a appris de vous
      </h2>
      <p className="mt-1 text-sm text-ink-muted">Ses chances estimées que vous répondiez juste, et le nombre de cartes jouées.</p>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left">
            <th scope="col" className="py-1 font-semibold">Salle</th>
            <th scope="col" className="py-1 font-semibold">Faits réels</th>
            <th scope="col" className="py-1 font-semibold">Souvenirs</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rooms.map((room) => (
            <tr key={room.slug}>
              <th scope="row" className="py-2 pr-2 text-left font-medium">
                {room.name.replace("Salle ", "")}
              </th>
              <td className="py-2">{cell(`${room.slug}:reel`)}</td>
              <td className="py-2">{cell(`${room.slug}:futur`)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** « Votre flair »: are big bets placed when the visitor is right? */
function Flair({ flair }: { flair: { bet: number; count: number; right: number }[] }) {
  if (flair.every((f) => f.count === 0)) return null;
  const low = flair[0];
  const high = flair[2];
  const verdict =
    high.count >= 3 && low.count >= 3
      ? high.right / high.count > low.right / low.count
        ? "Bien joué : vos grosses mises tombent plus souvent juste que les petites. Votre confiance est bien placée."
        : "Vos grosses mises ne tombent pas plus juste que les petites : misez gros seulement quand vous êtes sûr."
      : "Jouez encore quelques cartes à 1 et à 3 jetons pour voir si votre confiance est bien placée.";
  return (
    <section aria-labelledby="flair-titre">
      <h2 id="flair-titre" className="font-display text-xl font-extrabold">
        Votre flair
      </h2>
      <ul className="mt-2 space-y-1 text-sm">
        {flair.map((f) => (
          <li key={f.bet}>
            Mise de {f.bet} jeton{f.bet > 1 ? "s" : ""}&nbsp;: {f.count === 0 ? "pas encore jouée" : `${f.right} juste${f.right > 1 ? "s" : ""} sur ${f.count}`}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink-muted">{verdict}</p>
    </section>
  );
}

function HowItWorks() {
  return (
    <details className="rounded-xl border border-line p-4 text-sm">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Comment le croupier choisit-il&nbsp;?</summary>
      <div className="mt-2 space-y-2 text-ink-muted">
        <p>
          C’est une petite intelligence artificielle qui apprend en jouant avec vous. Pour chaque genre de carte (une salle, un fait
          réel ou un souvenir), il compte vos bonnes et vos mauvaises réponses.
        </p>
        <p>
          Avant chaque carte, il imagine pour chaque genre un risque d’erreur plausible, tiré au sort selon ce qu’il a vu, et sert le
          genre où ce risque est le plus haut. Ce qui vous fait hésiter revient donc plus souvent, et ce qu’il connaît mal est quand
          même essayé.
        </p>
        <p>
          Cette méthode s’appelle un «&nbsp;bandit manchot&nbsp;», du surnom des machines à sous&nbsp;: chaque genre de carte est une
          machine dont on ignore le gain. Tout se calcule dans votre navigateur&nbsp;: rien n’est envoyé.
        </p>
      </div>
    </details>
  );
}

function Collection({ cards, collected }: { cards: TableCard[]; collected: readonly string[] }) {
  return (
    <section aria-labelledby="collection-titre" className="lg:col-span-2">
      <h2 id="collection-titre" className="font-display text-2xl font-extrabold">
        Votre collection&nbsp;: {collected.length} carte{collected.length > 1 ? "s" : ""} sur {cards.length}
      </h2>
      <p className="mt-1 text-ink-muted">Une carte rejoint la collection quand vous misez juste sur elle.</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card) => {
          const mine = collected.includes(card.id);
          return (
            <li
              key={card.id}
              className={`flex min-h-24 flex-col rounded-xl border-2 p-2 text-sm ${mine ? (card.kind === "reel" ? "border-accent" : "border-dashed border-primary") : "border-line bg-surface text-ink-muted"}`}
            >
              {mine ? (
                <>
                  <span className="font-semibold leading-snug">{card.title}</span>
                  <span className="mt-auto text-ink-muted">
                    {card.year} · {card.kind === "reel" ? "réel" : "imaginé"}
                  </span>
                </>
              ) : (
                <span className="m-auto">Carte à gagner</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
