"use client";

// The full-screen frame of an equipment: its name plate and status light, the challenge's brief, the
// device itself, the hints (paid for in points), and once solved « ACCESS GRANTED » and what it teaches.
// Escape, or « Retour à la salle », goes back to the room.

import { useEffect, useRef, type ReactNode } from "react";
import { RULES, challengeOf, type ChallengeId, type EquipmentState, type EscapeView } from "../_lib/game";
import { askHint } from "../_lib/client";
import { EvidencePanel } from "./Guide";
import styles from "./escape.module.css";

const LIGHT: Record<EquipmentState, { colour: string; label: string }> = {
  locked: { colour: "text-[#ff6b5e]", label: "VERROUILLÉ" },
  open: { colour: "text-[#fbbf24]", label: "EN ATTENTE" },
  solved: { colour: "text-[#3ee08f]", label: "ACCESS GRANTED" },
};

export const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#2dd4bf] px-4 font-bold text-[#e6fffb] hover:bg-[#2dd4bf]/15 disabled:cursor-not-allowed disabled:opacity-50";
export const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#2dd4bf] px-4 font-bold text-[#04110f] hover:bg-[#5eead4] disabled:cursor-not-allowed disabled:opacity-50";
export const field =
  "min-h-11 w-full rounded-lg border border-[#1c3a44] bg-[#05080d] px-3 font-mono text-[#e6fffb] placeholder:text-[#9cc4bc]/70";

type Props = {
  title: string;
  host: string;
  state: EquipmentState;
  challenge?: ChallengeId;
  view: EscapeView;
  onClose: () => void;
  children: ReactNode;
  /** Shown above the device, instead of the challenge's brief. */
  intro?: ReactNode;
};

export function EquipmentShell({ title, host, state, challenge, view, onClose, children, intro }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !(event.target instanceof HTMLInputElement && event.target.type === "password")) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const info = challenge ? challengeOf(challenge) : null;
  const light = LIGHT[state];

  return (
    <section role="dialog" aria-modal="true" aria-labelledby="equipement-titre" className={`${styles.enter} fixed inset-0 z-50 overflow-y-auto bg-[#05080d]/[0.97]`}>
      <div className="mx-auto max-w-6xl px-3 py-3 sm:px-6 sm:py-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1c3a44] pb-3">
          <div className="min-w-0">
            <p className={`${styles.fade} text-xs font-bold uppercase tracking-widest text-[#2dd4bf]`}>
              {info ? `${info.field} · ${info.category}` : "Salle de sécurité"} · {host}
            </p>
            <h2 id="equipement-titre" ref={heading} tabIndex={-1} className="mt-1 font-display text-xl font-extrabold sm:text-3xl">
              {title}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <p className={`flex items-center gap-2 text-sm font-bold ${light.colour}`} role="status">
              <span aria-hidden="true" className={`${styles.led} ${state === "open" ? styles.blink : ""}`} />
              <span lang={state === "solved" ? "en" : undefined}>{light.label}</span>
            </p>
            <button type="button" onClick={onClose} className={button} data-track="cyber : retour à la salle">
              <span aria-hidden="true">←</span> Retour à la salle <kbd className="hidden text-xs text-[#9cc4bc] sm:inline">Échap</kbd>
            </button>
          </div>
        </header>

        {state === "solved" && info && (
          <div role="status" className={`${styles.granted} mt-4 rounded-xl border border-[#3ee08f]/60 bg-[#06251a] p-4`}>
            <p className="font-display text-2xl font-extrabold tracking-wide text-[#3ee08f] sm:text-3xl">
              <span lang="en">ACCESS GRANTED</span> <span className="text-base font-bold text-[#c6f6dc]">· accès accordé</span>
            </p>
            <p className="mt-2 text-sm font-bold uppercase tracking-widest text-[#3ee08f]">Ce qu’il faut retenir</p>
            <p className="mt-1 text-[#e6fffb]">{info.lesson}</p>
          </div>
        )}

        {state !== "solved" && (intro ?? (info && <p className={`${styles.fade} mt-4 max-w-3xl text-[#9cc4bc]`}>{info.brief}</p>))}

        <EvidencePanel evidence={view.evidence} className="mt-4" />

        <div className="mt-4">{children}</div>

        {challenge && state === "open" && <Hints challenge={challenge} view={view} />}
      </div>
    </section>
  );
}

function Hints({ challenge, view }: { challenge: ChallengeId; view: EscapeView }) {
  const shown = view.hints[challenge];
  const next = shown.length;
  const more = next < RULES.hintsPerChallenge;
  return (
    <section aria-labelledby={`indices-${challenge}`} className="mt-6 rounded-xl border border-[#1c3a44] bg-[#0b141b] p-4">
      <h3 id={`indices-${challenge}`} className="font-display text-lg font-extrabold">
        Indices <span className="text-sm font-normal text-[#9cc4bc]">— gratuits, du plus vague au plus précis</span>
      </h3>
      <ol aria-live="polite" className="mt-2 list-decimal space-y-2 pl-5 text-[#cdeee8]">
        {shown.map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ol>
      {more ? (
        <button type="button" onClick={() => void askHint(challenge)} className={`${button} mt-3`} data-track="cyber : indice">
          Indice {next + 1} sur {RULES.hintsPerChallenge}
        </button>
      ) : (
        <p className="mt-3 text-sm text-[#9cc4bc]">Les trois indices sont affichés.</p>
      )}
    </section>
  );
}
