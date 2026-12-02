"use client";

// The mission: six locks to open in order. This file is the frame around them
// (progress, story, hints, what each lock teaches, restart); each lock's own
// puzzle is a component of its own.

import Link from "next/link";
import { useState, type ComponentType } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { CHALLENGE, LOCKS, MISSION, currentLock, lockOf, reachable, type Lock, type LockId } from "../_lib/mission";
import { askHint, markSolved, resetMission, useProgress } from "../_lib/store";
import { Badge } from "./Badge";
import { Chiffre } from "./Chiffre";
import { Fichier } from "./Fichier";
import { Portail } from "./Portail";
import { Reseau } from "./Reseau";
import { Verificateur } from "./Verificateur";

/** The puzzle of each lock that is built. */
const PUZZLES: Partial<Record<LockId, ComponentType<{ solved: boolean; onSolved: () => void }>>> = {
  web: Portail,
  crypto: Chiffre,
  traces: Fichier,
  reseau: Reseau,
  reverse: Verificateur,
  pwn: Badge,
};

const primary = "inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700";
const quiet = "inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-thread px-4 font-semibold text-white hover:bg-thread";

export function Mission() {
  const progress = useProgress();
  /** The lock the player chose to look at; otherwise the first one still shut. */
  const [picked, setPicked] = useState<LockId | null>(null);
  const [confirming, setConfirming] = useState(false);

  const next = currentLock(progress);
  const active = lockOf(picked && reachable(progress, picked) ? picked : (next ?? LOCKS[LOCKS.length - 1]).id);
  const number = LOCKS.indexOf(active) + 1;
  const solved = progress.solved.includes(active.id);
  const following = LOCKS[number] ?? null;
  const Puzzle = PUZZLES[active.id];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/cyber-escape" className="flex min-h-11 items-center gap-3 font-display text-lg font-extrabold">
          <Logo size={32} />
          {CHALLENGE}
        </Link>
        <p className="text-sm font-semibold text-mist" role="status">
          {progress.solved.length} verrou{progress.solved.length > 1 ? "s" : ""} ouvert{progress.solved.length > 1 ? "s" : ""} sur {LOCKS.length}
        </p>
      </header>

      <h1 className="mt-6 font-display text-3xl font-extrabold leading-tight sm:text-5xl">
        <span className="block text-sm font-bold uppercase tracking-widest text-bug">02&nbsp;h&nbsp;14 · les souvenirs s’effacent</span>
        {MISSION}
      </h1>

      <nav aria-label="Les six verrous" className="mt-6">
        <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {LOCKS.map((lock, index) => {
            const open = progress.solved.includes(lock.id);
            const here = lock.id === active.id;
            const can = reachable(progress, lock.id);
            return (
              <li key={lock.id}>
                <button
                  type="button"
                  disabled={!can}
                  aria-current={here ? "step" : undefined}
                  onClick={() => setPicked(lock.id)}
                  data-track={`Cyber : verrou ${index + 1}`}
                  className={`flex min-h-16 w-full flex-col items-start justify-between rounded-xl border-2 p-2 text-left text-xs font-semibold disabled:opacity-50 ${
                    here ? "border-glow bg-raised" : "border-thread bg-panel hover:bg-raised"
                  }`}
                >
                  <span className="flex w-full items-center justify-between text-sm">
                    {index + 1}
                    <Icon name={open ? "valide" : "cadenas"} className={open ? "text-mint" : "text-mist"} />
                  </span>
                  <span className="mt-1 text-mist">{lock.field}</span>
                  <span className="sr-only">{open ? ", ouvert" : can ? ", à ouvrir" : ", pas encore accessible"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section aria-labelledby="lock-title" className="mt-6 rounded-2xl border border-thread bg-panel p-4 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-glow">
          Verrou {number} sur {LOCKS.length} · {active.field} <span lang="en">({active.category})</span>
        </p>
        <h2 id="lock-title" className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
          {active.title}
        </h2>

        {!active.ready || !Puzzle ? (
          <p className="mt-4 rounded-xl bg-night p-4 text-lavender">
            <Icon name="cadenas" className="mr-2 text-mist" />
            Ce verrou est en cours d’installation. {active.brief}
          </p>
        ) : (
          <>
            <p className="mt-3 max-w-3xl text-lavender">{active.story}</p>
            {solved && (
              <div role="status" className="mt-4 rounded-xl border border-mint/40 bg-[#0f3d36] p-4">
                <p className="font-display text-xl font-extrabold text-mint">
                  <Icon name="valide" className="mr-2" />
                  Verrou {number} ouvert
                </p>
                <p className="mt-2 text-sm font-bold uppercase tracking-widest text-mint">Ce qu’il faut retenir</p>
                <p className="mt-1 text-white/90">{active.lesson}</p>
                {following && (
                  <button type="button" onClick={() => setPicked(following.id)} className={`${primary} mt-4`} data-track="Cyber : verrou suivant">
                    Verrou suivant&nbsp;: {following.title}
                  </button>
                )}
              </div>
            )}
            <div className="mt-5">
              <Puzzle
                solved={solved}
                onSolved={() => {
                  setPicked(active.id); // stay here to read what the lock teaches
                  markSolved(active.id);
                }}
              />
            </div>
            {!solved && <Hints lock={active} shown={progress.hints[active.id] ?? 0} />}
          </>
        )}
      </section>

      <footer className="mt-6 flex flex-wrap items-center gap-3 text-sm text-mist">
        <p className="mr-auto max-w-xl">Tout est simulé&nbsp;: ce jeu n’attaque rien et ne contient aucune vraie faille.</p>
        {confirming ? (
          <p className="flex flex-wrap items-center gap-2" role="alert">
            Tout refermer&nbsp;?
            <button
              type="button"
              className={quiet}
              onClick={() => {
                resetMission();
                setPicked(null);
                setConfirming(false);
              }}
              data-track="Cyber : recommencer, oui"
            >
              Oui, recommencer
            </button>
            <button type="button" className={quiet} onClick={() => setConfirming(false)}>
              Annuler
            </button>
          </p>
        ) : (
          <button type="button" className={quiet} onClick={() => setConfirming(true)} data-track="Cyber : recommencer">
            Recommencer la mission
          </button>
        )}
      </footer>
    </div>
  );
}

/** Hints come one at a time, from the vaguest to the most direct, and only when asked for. */
function Hints({ lock, shown }: { lock: Lock; shown: number }) {
  const total = lock.hints.length;
  return (
    <section aria-labelledby="hints-title" className="mt-5 rounded-xl bg-night p-4">
      <h3 id="hints-title" className="font-display text-lg font-extrabold">
        <Icon name="cle" className="mr-2 text-glow" />
        Indices
      </h3>
      <ol aria-live="polite" className="mt-2 list-decimal space-y-2 pl-5 text-lavender">
        {lock.hints.slice(0, shown).map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ol>
      {shown < total ? (
        <button type="button" onClick={() => askHint(lock.id)} className={`${quiet} mt-3`} data-track="Cyber : indice">
          {shown === 0 ? "Demander un indice" : "Indice suivant"} ({shown} sur {total})
        </button>
      ) : (
        <p className="mt-3 text-sm text-mist">Les {total} indices sont affichés.</p>
      )}
    </section>
  );
}
