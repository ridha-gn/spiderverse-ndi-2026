"use client";

// « Casino des Souvenirs — 2046 » in the 3D visit: the panels opened beside the « Roue des Connaissances » and
// beside Nova, the AI croupier. The game is « La Table du Temps » itself (src/app/(app)/table), with the same
// rules, the same chips, collection and memory (localStorage `musee-table-v1`): what is played here shows on the
// table's page, and the other way round. Only the deal differs: here, the wheel deals. Each room's chance is
// shown before it turns, and it always stops on the room of the card Nova actually dealt.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { Icon } from "@/components/ui/Icon";
import { displayFont } from "@/lib/fonts";
import { HowItWorks, Learned, Reveal, RoundEnd } from "../../(app)/table/_components/TableDuTemps";
import { Jeton } from "../../(app)/table/_components/Jeton";
import type { Card, Kind } from "../../(app)/table/_lib/croupier";
import type { TableCard, TableRoom } from "../../(app)/table/_lib/deck";
import { ROUND_SIZE, byMode, clearCard, deal, maxBet, outcomeText, placeBet, setMode, setSound, type Table } from "../../(app)/table/_lib/game";
import { novaLine } from "../../(app)/table/_lib/nova";
import { percentOf, roomOdds } from "../../(app)/table/_lib/odds";
import { seeded, type Rng } from "../../(app)/table/_lib/rng";
import { playSound, type TableSound } from "../../(app)/table/_lib/sound";
import { updateTable, useTable } from "../../(app)/table/_lib/store";
import { WHEEL, spinDuration, type CasinoView } from "../_lib/casino";

const NB = " ";
const quiet = "inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-thread px-4 font-semibold text-white hover:bg-thread";
const SHELL =
  "panel-in theme-toile absolute bottom-0 right-0 max-h-[64dvh] w-full overflow-y-auto rounded-t-2xl bg-night p-4 text-white shadow-2xl sm:top-0 sm:max-h-none sm:max-w-xl sm:rounded-none sm:p-6";

export type Casino = ReturnType<typeof useCasino>;

/**
 * The casino's game, for the page and the room: the table as saved, what the room must show, and the wheel's
 * spin. A spin deals the next card (the croupier's own choice) and turns the wheel to its room.
 */
export function useCasino(cards: readonly TableCard[]) {
  const deck = useMemo<Card[]>(() => cards.map(({ id, room, kind }) => ({ id, room, kind })), [cards]);
  const byId = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const table = useTable(deck);
  const [spinning, setSpinning] = useState(false);
  /** How many times the wheel turned during this visit, and the card it dealt last. */
  const [spun, setSpun] = useState<{ count: number; id: string | null }>({ count: 0, id: null });
  const rngRef = useRef<Rng | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const update = (change: (t: Table) => Table) => updateTable(deck, change);
  const current = table.round.current ? byId.get(table.round.current.card.id) : undefined;

  function spin(): boolean {
    if (spinning || table.round.phase !== "mise" || table.round.current) return false;
    const rng = (rngRef.current ??= seeded((Date.now() ^ (table.history.length * 2654435761)) >>> 0));
    const after = deal(table, deck, rng);
    update(() => after);
    const dealt = after.round.current;
    if (!dealt) return false;
    setSpun((s) => ({ count: s.count + 1, id: dealt.card.id }));
    const ms = spinDuration(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setSpinning(ms > 0);
    window.clearTimeout(timer.current);
    if (ms > 0) timer.current = window.setTimeout(() => setSpinning(false), ms);
    return true;
  }

  // A card already waiting (dealt on the table's page) shows the wheel already stopped on its room.
  const view: CasinoView = {
    stop: current ? { room: current.room, spin: current.id === spun.id ? spun.count : 0 } : null,
    card:
      current && !spinning
        ? {
            title: current.title,
            roomName: current.roomName,
            revealed: table.round.phase === "revele" ? { kind: current.kind, year: current.year } : null,
          }
        : null,
  };

  return { table, deck, current, spinning, view, spin, update };
}

type Props = {
  casino: Casino;
  /** `roue`: the wheel and the card; `nova`: the AI croupier, its advice and what it learned. */
  what: "roue" | "nova";
  rooms: readonly TableRoom[];
  onLeave: () => void;
  ref?: Ref<HTMLElement>;
};

export function CasinoPanel({ casino, what, rooms, onLeave, ref }: Props) {
  const roomName = (slug: string) => rooms.find((r) => r.slug === slug)?.name ?? slug;
  return (
    <aside ref={ref} aria-label={what === "roue" ? "La Roue des Connaissances" : "Nova, IA guide"} className={`${SHELL} ${displayFont.variable}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onLeave} data-track={`3D : casino, reculer (${what})`} className={quiet}>
          <span aria-hidden="true">←{NB}</span>Reculer
        </button>
        <p className="flex items-center gap-2 text-lg font-extrabold">
          <Jeton className="size-6" />
          {casino.table.chips} jeton{casino.table.chips > 1 ? "s" : ""}
        </p>
      </div>
      {what === "roue" ? <Wheel casino={casino} roomName={roomName} /> : <Nova casino={casino} rooms={rooms} roomName={roomName} />}
      <p className="mt-6 border-t border-thread pt-3 text-sm text-mist">Jetons virtuels{NB}: aucun argent réel. Votre partie reste dans ce navigateur.</p>
    </aside>
  );
}

function Wheel({ casino, roomName }: { casino: Casino; roomName: (slug: string) => string }) {
  const { table, deck, current, spinning, update } = casino;
  const round = table.round;
  const [bet, setBet] = useState(1);
  const [message, setMessage] = useState("");
  const nextButton = useRef<HTMLButtonElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const realButton = useRef<HTMLButtonElement>(null);
  const allowed = maxBet(table);
  const stake = Math.min(bet, allowed);
  const sound = (name: TableSound) => table.sound && playSound(name);

  const odds = useMemo(
    () => roomOdds(deck, table.memory, { mode: table.mode, exclude: round.dealt, rooms: WHEEL.map((s) => s.room) }),
    [deck, table.memory, table.mode, round.dealt],
  );

  // Once the wheel has stopped, the bet is the next thing to do.
  const waiting = round.phase === "mise" && Boolean(current) && !spinning;
  useEffect(() => {
    if (waiting) realButton.current?.focus();
  }, [waiting]);

  function turn() {
    setMessage("");
    if (!casino.spin()) return;
    sound("jeton");
    window.setTimeout(() => sound("carte"), spinDuration(window.matchMedia("(prefers-reduced-motion: reduce)").matches));
  }

  function choose(guess: Kind) {
    if (!waiting || !current) return;
    const after = placeBet(table, guess, stake);
    if (after === table) return;
    const last = after.round.last!;
    sound("carte");
    window.setTimeout(() => sound(last.jackpot ? "jackpot" : last.right ? "gagne" : "perdu"), 180);
    setMessage(outcomeText(last, current.kind));
    update(() => after);
    window.setTimeout(() => nextButton.current?.focus(), 0);
  }

  function back() {
    setMessage("");
    sound("jeton");
    update(clearCard);
    window.setTimeout(() => launch.current?.focus(), 0);
  }

  // 1 2 3 to bet, R or F to choose: kept from the 3D visit's own keys (F is its flashlight).
  function onKey(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || !waiting) return;
    const key = event.key.toLowerCase();
    if (["1", "2", "3"].includes(key) && Number(key) <= allowed) {
      event.stopPropagation();
      setBet(Number(key));
      sound("jeton");
    } else if (key === "r" || key === "f") {
      event.stopPropagation();
      choose(key === "r" ? "reel" : "futur");
    }
  }

  const right = round.plays.filter((p) => p.right).length;
  return (
    <div onKeyDown={onKey}>
      <p className="text-xs font-bold uppercase tracking-widest text-glow">
        La Table du Temps · partie {round.number} · carte {Math.min(round.plays.length + (round.phase === "mise" ? 1 : 0), ROUND_SIZE)} sur {ROUND_SIZE}
      </p>
      <h2 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">La Roue des Connaissances</h2>

      {round.phase === "fin" ? (
        <RoundEnd table={table} right={right} onNew={back} />
      ) : !current ? (
        <>
          <p className="mt-3 text-lavender">
            La roue désigne la salle du musée d’où vient votre prochaine carte. Voici ses chances, avant qu’elle tourne{NB}:
          </p>
          <ul className="mt-4 space-y-2" aria-label="Chances de chaque salle">
            {WHEEL.map((sector) => (
              <li key={sector.room} className="flex items-center gap-3">
                <span aria-hidden="true" className="size-4 shrink-0 rounded-full" style={{ background: sector.colour }} />
                <span className="w-28 shrink-0 font-semibold">{sector.label}</span>
                <span aria-hidden="true" className="block h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <span className="block h-full rounded-full" style={{ width: `${Math.round(odds[sector.room] * 100)}%`, background: sector.colour }} />
                </span>
                <span className="w-14 shrink-0 text-right tabular-nums">{percentOf(odds[sector.room])}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-mist">
            {table.mode === "ia"
              ? `Nova (IA) choisit la carte${NB}: ces chances sont estimées en rejouant 4${NB}000 fois son tirage sur ce que l’IA sait de vous.`
              : `Le hasard choisit la carte${NB}: chaque salle a la part des cartes qu’il lui reste.`}
          </p>
          <button
            ref={launch}
            type="button"
            onClick={turn}
            data-track="3D : casino, lancer la roue"
            className="mt-5 min-h-12 w-full rounded-2xl bg-warning px-5 text-lg font-extrabold text-ink hover:bg-white"
          >
            Lancer la roue
          </button>
        </>
      ) : spinning ? (
        <p className="mt-4 text-lg font-semibold text-lavender">La roue tourne…</p>
      ) : round.phase === "mise" ? (
        <>
          <p className="mt-3 text-lavender">
            La roue s’arrête sur la <strong className="text-white">{roomName(current.room)}</strong>. Nova vous sert une carte, face cachée{NB}:
          </p>
          <p className="mt-3 rounded-2xl border-2 border-warning bg-panel p-4">
            <span className="block font-display text-xl font-extrabold">{current.title}</span>
            <span className="mt-1 block text-sm text-mist">{current.roomName} · Année cachée</span>
          </p>
          <p className="mt-4 text-lg font-semibold">Fait réel ou souvenir du futur{NB}?</p>
          <fieldset className="mt-3">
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
                    name="mise-3d"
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
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              ref={realButton}
              type="button"
              onClick={() => choose("reel")}
              data-track="3D : casino, miser fait réel"
              className="min-h-14 rounded-2xl bg-accent-50 px-4 text-lg font-bold text-accent-700 hover:bg-white"
            >
              <Icon name="valide" className="mr-2" />
              Fait réel
            </button>
            <button
              type="button"
              onClick={() => choose("futur")}
              data-track="3D : casino, miser souvenir du futur"
              className="min-h-14 rounded-2xl border-2 border-dashed border-lavender bg-primary-50 px-4 text-lg font-bold text-primary-700 hover:bg-white"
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
        <div className="mt-4">
          <Reveal
            card={current}
            table={table}
            roomName={current.roomName}
            nextButton={nextButton}
            onNext={back}
            nextLabel={round.plays.length >= ROUND_SIZE ? "Voir le bilan" : "Revenir à la roue"}
          />
        </div>
      )}

      <p role="status" className="mt-4 min-h-6 font-semibold text-lavender">
        {spinning ? "" : message}
      </p>
    </div>
  );
}

function Nova({ casino, rooms, roomName }: { casino: Casino; rooms: readonly TableRoom[]; roomName: (slug: string) => string }) {
  const { table, update } = casino;
  const line = novaLine(table, roomName);
  const modes = byMode(table.history);
  const share = (m: { count: number; right: number }) => percentOf(m.right / m.count);
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-widest text-glow">IA guide du casino</p>
      <h2 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">Nova</h2>
      <p className="mt-3 rounded-2xl rounded-tl-none border border-glow/40 bg-[#0b2a3a] p-4 text-lg leading-relaxed" aria-live="polite">
        {line.text}
      </p>
      <p className="mt-2 text-sm text-mist">Les phrases de Nova sont écrites à l’avance et choisies selon votre jeu{NB}: aucune n’est générée.</p>

      <h3 className="mt-6 font-display text-xl font-extrabold">Comment jouer</h3>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-lavender">
        <li>À la roue, regardez les chances de chaque salle, puis lancez-la{NB}: elle s’arrête sur la salle de votre carte.</li>
        <li>
          Misez 1, 2 ou 3 jetons{NB}: «{NB}Fait réel{NB}» (arrivé entre 2006 et 2026, avec sa source) ou «{NB}Souvenir du futur{NB}» (imaginé, entre 2027
          et 2046).
        </li>
        <li>La carte se retourne{NB}: vu juste, vous gagnez votre mise et la carte rejoint votre collection{NB}; sinon, vous la perdez.</li>
      </ol>

      <fieldset className="mt-6">
        <legend className="font-display text-xl font-extrabold">Qui choisit les cartes{NB}?</legend>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          {(["ia", "hasard"] as const).map((mode) => (
            <label key={mode} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input type="radio" name="mode-3d" checked={table.mode === mode} onChange={() => update((t) => setMode(t, mode))} className="size-4 accent-warning" />
              {mode === "ia" ? "Nova (IA)" : "Le hasard"}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-mist">
          {modes.ia.count >= 5 && modes.hasard.count >= 5
            ? `Avec Nova, vous réussissez ${share(modes.ia)} des cartes, contre ${share(modes.hasard)} au hasard. L’IA vous sert ce qui vous fait hésiter${NB}: c’est là qu’on progresse.`
            : `Jouez au moins cinq cartes dans chaque mode pour comparer vos résultats (${modes.ia.count} avec Nova, ${modes.hasard.count} au hasard pour l’instant).`}
        </p>
      </fieldset>

      <div className="mt-6 space-y-4 rounded-2xl bg-surface p-4 text-ink">
        <Learned table={table} rooms={[...rooms]} />
        <HowItWorks />
      </div>

      <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-2">
        <input type="checkbox" checked={table.sound} onChange={(e) => update((t) => setSound(t, e.target.checked))} className="size-4 accent-warning" />
        Sons de la table
      </label>
    </div>
  );
}
