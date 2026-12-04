"use client";

// « Casino des Souvenirs — 2046 » in the 3D visit: the panel opened beside a station of the casino room. Each game
// is the casino's own component (src/app/(app)/table/_components), played against the same server with the same
// chips, collection and memory: what is played here shows on the casino's pages, and the other way round. Only
// the wheel differs: here it is the room's, turned by the same spin (spin.ts).

import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { displayFont } from "@/lib/fonts";
import { CasinoNav, HowToPlay } from "../../(app)/table/_components/CasinoBar";
import { AudioControls } from "../../(app)/table/_components/AudioControls";
import { Collection } from "../../(app)/table/_components/Collection";
import { Dashboard } from "../../(app)/table/_components/Dashboard";
import { Dice, DieFace } from "../../(app)/table/_components/Dice";
import { Jackpot } from "../../(app)/table/_components/Jackpot";
import { Jeton } from "../../(app)/table/_components/Jeton";
import { ModeSwitch, NovaPanelBody, NovaSays } from "../../(app)/table/_components/Nova";
import { Poker } from "../../(app)/table/_components/Poker";
import { Roulette } from "../../(app)/table/_components/Roulette";
import { TableGame } from "../../(app)/table/_components/TableGame";
import type { CasinoHook } from "../../(app)/table/_components/useCasino";
import type { TableCard, TableRoom } from "../../(app)/table/_lib/data/deck";
import { billetLine, titleOf } from "../../(app)/table/_lib/games/progress";
import { LevelLine } from "../../(app)/table/_components/Level";
import { CASINO_OBJECTS, type CasinoObject } from "../_lib/casino";

const NB = " ";
const quiet = "inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-thread px-4 font-semibold text-white hover:bg-thread";
const SHELL =
  "panel-in theme-toile absolute bottom-0 right-0 max-h-[64dvh] w-full overflow-y-auto rounded-t-2xl bg-night p-4 text-white shadow-2xl sm:top-0 sm:max-h-none sm:max-w-xl sm:rounded-none sm:p-6";

type Props = {
  casino: CasinoHook;
  what: CasinoObject;
  cards: readonly TableCard[];
  rooms: readonly TableRoom[];
  onLeave: () => void;
  ref?: Ref<HTMLElement>;
};

export function CasinoPanel({ casino, what, cards, rooms, onLeave, ref }: Props) {
  const { view, status } = casino;
  const roomName = (slug: string) => rooms.find((r) => r.slug === slug)?.name ?? slug;
  const owned = view ? Object.keys(view.collection).length : 0;
  // Nova greets the visitor who comes to talk to it (only with the effects on).
  const { sound } = casino;
  const greeted = useRef(false);
  useEffect(() => {
    if (what !== "nova" || greeted.current || !view) return;
    greeted.current = true;
    sound("nova");
  }, [what, view, sound]);

  // The visit's own keys (move, flashlight…) stay out of the games' keys.
  function onKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") event.stopPropagation();
  }

  return (
    <aside ref={ref} aria-label={CASINO_OBJECTS[what].name} onKeyDown={onKey} className={`${SHELL} ${displayFont.variable}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onLeave} data-track={`3D : casino, reculer (${what})`} className={quiet}>
          <span aria-hidden="true">←{NB}</span>Reculer
        </button>
        {view && (
          <p className="flex items-center gap-2 text-lg font-extrabold" aria-live="polite">
            <Jeton className="size-6" />
            {view.chips} jeton{view.chips > 1 ? "s" : ""}
          </p>
        )}
      </div>
      <h2 className="font-display text-2xl font-extrabold sm:text-3xl">{CASINO_OBJECTS[what].name}</h2>
      {view && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-mist">
          <span>
            {titleOf(owned).title} · {billetLine(owned, cards.length)}
          </span>
          <LevelLine memory={view.memory} className="text-white" />
        </p>
      )}
      {status.error && (
        <p role="alert" className="mt-3 rounded-xl border-2 border-bug bg-danger-50 p-3 font-semibold text-danger-700">
          {status.error}
        </p>
      )}
      <div className="mt-4">
        {what === "roue" && <TableGame casino={casino} cards={cards} rooms={rooms} showWheel={false} name="salle" />}
        {what === "poker" && <Poker casino={casino} name="salle" />}
        {what === "des" && <Dice casino={casino} name="salle" />}
        {what === "roulette" && <Roulette casino={casino} cards={cards} rooms={rooms} name="salle" />}
        {what === "jackpot" && <Jackpot casino={casino} rooms={rooms} />}
        {what === "collection" && <Collection casino={casino} cards={cards} rooms={rooms} />}
        {what === "de-dore" && <GoldenDieFound casino={casino} />}
        {what === "progression" && <Dashboard casino={casino} cards={cards} rooms={rooms} />}
        {what === "nova" && view && (
          <div className="space-y-5">
            <NovaSays view={view} roomName={roomName} links={false} />
            <p className="text-sm text-mist">Les phrases de Nova sont écrites à l’avance et choisies selon votre jeu{NB}: aucune n’est générée.</p>
            <HowToPlay casino={casino} open />
            <ModeSwitch casino={casino} name="mode-salle" />
            <div className="rounded-2xl bg-surface p-4 text-ink">
              <NovaPanelBody casino={casino} rooms={rooms} />
            </div>
            <AudioControls casino={casino} />
          </div>
        )}
      </div>
      <div className="mt-6 border-t border-thread pt-3">
        <p className="text-sm text-mist">
          Les autres jeux sont aux autres bornes de la salle, ou dans leurs pages{NB}:
        </p>
        <CasinoNav />
        <p className="mt-3 text-sm text-mist">Jetons virtuels{NB}: aucun argent réel. C’est le serveur du musée qui tire et qui compte.</p>
      </div>
    </aside>
  );
}

/** The golden die of the room: picked up once, seven chips. */
function GoldenDieFound({ casino }: { casino: CasinoHook }) {
  const { view, play, sound } = casino;
  // Whether it was already found when the panel opened (a second visit to the column).
  const [already] = useState(() => view?.eggs.die === true);
  const [result, setResult] = useState<"found" | "error" | null>(null);
  const state = already ? "already" : (result ?? "idle");
  const asked = useRef(false);
  useEffect(() => {
    if (!view || asked.current || already) return;
    asked.current = true;
    void play({ type: "egg", which: "die" }).then((r) => {
      setResult(r.ok ? "found" : "error");
      if (r.ok) sound("jackpot");
    });
  }, [view, already, play, sound]);
  return (
    <div className="flex items-start gap-4">
      <DieFace value={6} gold className="size-16 shrink-0" />
      <p role="status" className="text-lg font-semibold">
        {state === "found"
          ? `Vous avez trouvé le dé doré${NB}: sept jetons de plus${NB}!`
          : state === "already"
            ? "Vous avez déjà trouvé ce dé doré. Il ne paie qu’une fois."
            : state === "error"
              ? "Le dé n’a pas pu être ramassé. Réessayez dans un instant."
              : "Vous ramassez le dé…"}
      </p>
    </div>
  );
}
