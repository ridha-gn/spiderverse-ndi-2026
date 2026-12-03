"use client";

// The lock of the Cyber Escape mission hidden in an object of the security room « Cyber Escape
// Challenge », opened beside that object while the camera stays close to it. The puzzles, their
// checks on the server and the saved progress are those of the Cyber Escape game itself
// (src/app/cyber-escape): this panel only frames them as the object the visitor is looking at.
// At the open exit door: the incident report, then « Mission accomplie ».

import { useEffect, useState, type ComponentType, type Ref } from "react";
import { Icon } from "@/components/ui/Icon";
import { displayFont } from "@/lib/fonts";
import { Badge } from "../../cyber-escape/_components/Badge";
import { Chiffre } from "../../cyber-escape/_components/Chiffre";
import { Fichier } from "../../cyber-escape/_components/Fichier";
import { Finale } from "../../cyber-escape/_components/Finale";
import { Portail } from "../../cyber-escape/_components/Portail";
import { Rapport } from "../../cyber-escape/_components/Rapport";
import { Reseau } from "../../cyber-escape/_components/Reseau";
import { Verificateur } from "../../cyber-escape/_components/Verificateur";
import { LOCKS, currentLock, isLockId, lockOf, reachable, type Lock, type LockId, type Progress } from "../../cyber-escape/_lib/mission";
import { askHint, markReported, markSolved, markStarted, useProgress } from "../../cyber-escape/_lib/store";
import { CYBER_EXIT, CYBER_OBJECTS } from "../_lib/cyber";

const PUZZLES: Record<LockId, ComponentType<{ solved: boolean; onSolved: () => void }>> = {
  web: Portail,
  crypto: Chiffre,
  traces: Fichier,
  reseau: Reseau,
  reverse: Verificateur,
  pwn: Badge,
};

/** What the visitor is looking at, on the object itself. */
const SURFACE: Record<LockId, string> = {
  web: "L’écran du poste de garde",
  crypto: "Le message imprimé, au fond du tiroir",
  traces: "Le fichier de la clé USB",
  reseau: "Le journal du pare-feu, sur l’écran de la baie",
  reverse: "Le programme, sur l’ordinateur portable",
  pwn: "La mémoire du lecteur de badge",
};

const quiet = "inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-thread px-4 font-semibold text-white hover:bg-thread";
const SHELL =
  "panel-in theme-toile absolute bottom-0 right-0 max-h-[64dvh] w-full overflow-y-auto rounded-t-2xl bg-night p-4 text-white shadow-2xl sm:top-0 sm:max-h-none sm:max-w-xl sm:rounded-none sm:p-6";

type Props = {
  /** A lock of the mission, or `fin` for the open exit door. */
  lock: string;
  souvenirs: number;
  onLeave: () => void;
  ref?: Ref<HTMLElement>;
};

export function CyberPanel({ lock, souvenirs, onLeave, ref }: Props) {
  const progress = useProgress();
  // The clock of the ending starts the first time a lock of the room is looked at.
  useEffect(markStarted, []);

  return (
    <aside ref={ref} aria-label="Cyber Escape Challenge" className={`${SHELL} ${displayFont.variable}`}>
      <button type="button" onClick={onLeave} data-track="3D : cyber, reculer" className={`${quiet} mb-4`}>
        <span aria-hidden="true">←&nbsp;</span>Reculer
      </button>
      {lock === CYBER_EXIT ? <Exit souvenirs={souvenirs} /> : isLockId(lock) ? <LockPanel id={lock} key={lock} progress={progress} /> : null}
    </aside>
  );
}

function LockPanel({ id, progress }: { id: LockId; progress: Progress }) {
  const info = lockOf(id);
  const number = LOCKS.indexOf(info) + 1;
  const solved = progress.solved.includes(id);
  const next = currentLock(progress);
  const Puzzle = PUZZLES[id];
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-widest text-glow">
        Verrou {number} sur {LOCKS.length} · {info.field} <span lang="en">({info.category})</span>
      </p>
      <h2 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">{info.title}</h2>

      {!reachable(progress, id) && next ? (
        <p role="status" className="mt-4 rounded-xl bg-panel p-4 text-lavender">
          <Icon name="cadenas" className="mr-2 text-mist" />
          {CYBER_OBJECTS[id].name} reste verrouillé pour l’instant. Les verrous s’ouvrent dans l’ordre&nbsp;: commencez par{" "}
          <strong className="text-white">{CYBER_OBJECTS[next.id].name.toLowerCase()}</strong> (verrou {LOCKS.indexOf(next) + 1}).
        </p>
      ) : (
        <>
          <p className="mt-3 text-lavender">{info.story}</p>
          {solved && <Opened number={number} lesson={info.lesson} progress={progress} />}
          <section aria-label={SURFACE[id]} className="mt-5 rounded-2xl border-4 border-[#2a2e38] bg-night-deep p-3 shadow-inner sm:p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-mist">{SURFACE[id]}</p>
            <Puzzle solved={solved} onSolved={() => markSolved(id)} />
          </section>
          {!solved && <Hints lock={info} shown={progress.hints[id] ?? 0} />}
        </>
      )}
    </>
  );
}

function Opened({ number, lesson, progress }: { number: number; lesson: string; progress: Progress }) {
  const next = currentLock(progress);
  return (
    <div role="status" className="mt-4 rounded-xl border border-mint/40 bg-[#0f3d36] p-4">
      <p className="font-display text-xl font-extrabold text-mint">
        <Icon name="valide" className="mr-2" />
        Verrou {number} ouvert
      </p>
      <p className="mt-2 text-sm font-bold uppercase tracking-widest text-mint">Ce qu’il faut retenir</p>
      <p className="mt-1 text-white/90">{lesson}</p>
      <p className="mt-3 font-semibold text-white">
        {next ? (
          <>Prochain objet de la salle&nbsp;: {CYBER_OBJECTS[next.id].name.toLowerCase()}.</>
        ) : (
          <>Les six verrous sont ouverts&nbsp;: la porte de sortie est déverrouillée.</>
        )}
      </p>
    </div>
  );
}

/** The open exit door: the incident report, then the end of the mission. */
function Exit({ souvenirs }: { souvenirs: number }) {
  const progress = useProgress();
  /** Set once the report is filed here: the ending then plays its arrival. */
  const [filed, setFiled] = useState(false);
  if (currentLock(progress) !== null) {
    return (
      <p role="status" className="rounded-xl bg-panel p-4 text-lavender">
        <Icon name="cadenas" className="mr-2 text-mist" />
        La porte de sortie reste verrouillée tant que les six verrous ne sont pas ouverts.
      </p>
    );
  }
  return progress.finished !== undefined ? (
    <Finale progress={progress} souvenirs={souvenirs} arriving={filed} />
  ) : (
    <Rapport
      focus
      onFiled={() => {
        setFiled(true);
        markReported();
      }}
    />
  );
}

/** Hints come one at a time, from the vaguest to the most direct, and only when asked for (as on the mission page). */
function Hints({ lock, shown }: { lock: Lock; shown: number }) {
  const total = lock.hints.length;
  return (
    <section aria-labelledby="indices-3d" className="mt-5 rounded-xl bg-panel p-4">
      <h3 id="indices-3d" className="font-display text-lg font-extrabold">
        <Icon name="cle" className="mr-2 text-glow" />
        Indices
      </h3>
      <ol aria-live="polite" className="mt-2 list-decimal space-y-2 pl-5 text-lavender">
        {lock.hints.slice(0, shown).map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ol>
      {shown < total ? (
        <button type="button" onClick={() => askHint(lock.id)} className={`${quiet} mt-3`} data-track="3D : cyber, indice">
          {shown === 0 ? "Demander un indice" : "Indice suivant"} ({shown} sur {total})
        </button>
      ) : (
        <p className="mt-3 text-sm text-mist">Les {total} indices sont affichés.</p>
      )}
    </section>
  );
}
