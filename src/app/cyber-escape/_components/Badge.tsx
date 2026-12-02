"use client";

// Lock 6, « Le lecteur de badge »: the reader's memory, drawn cell by cell as
// the player types. Eight cells for the name, then the role. A ninth character
// overwrites the role: a buffer overflow, shown rather than explained.

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { NAME_CELLS, ROLES, ROLE_NEEDED, ROLE_START, SPARE_CELLS, readBadge, type Reading } from "../_lib/badge";
import { VERDICT_TEXT, checkAnswer } from "../_lib/check";

/** What the reader says once the badge is passed (or, live, what it would say). */
function verdict(reading: Reading): string {
  if (reading.outcome === "vide") return "Le lecteur attend un nom.";
  if (reading.outcome === "plante") return "Le lecteur plante : il a écrit hors de sa mémoire. Il redémarre, porte fermée.";
  const role = ROLES[reading.role];
  if (reading.opens) return `Rôle ${reading.role} : ${role}. La console s’ouvre.`;
  return role
    ? `Rôle ${reading.role} : ${role}. La console est réservée aux administrateurs.`
    : `Rôle « ${reading.role} » inconnu : accès refusé.`;
}

export function Badge({ solved, onSolved }: { solved: boolean; onSolved: () => void }) {
  const [name, setName] = useState("");
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const reading = readBadge(name);
  const spare = [...reading.spill].slice(0, SPARE_CELLS);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (reading.outcome === "vide") {
      setMessage(verdict(reading));
      return;
    }
    setChecking(true);
    const answer = await checkAnswer("pwn", name);
    setChecking(false);
    if (answer === "right") onSolved();
    else setMessage(answer === "wrong" ? verdict(reading) : VERDICT_TEXT[answer]);
  }

  return (
    <div>
      <div className="rounded-xl border border-thread bg-night-deep p-4">
        <p className="text-xs font-bold uppercase tracking-widest text-mist">Lecteur de badge · console de restauration</p>
        <p className="mt-2 text-sm text-lavender">
          Rôles connus&nbsp;: {Object.entries(ROLES).map(([letter, role], index) => (
            <span key={letter}>
              {index > 0 && ", "}
              <span className="font-mono text-white">{letter}</span>&nbsp;=&nbsp;{role}
            </span>
          ))}
          . La console demande le rôle <span className="font-mono text-white">{ROLE_NEEDED}</span>.
        </p>

        <p id="memoire-titre" className="mt-4 text-sm font-semibold">
          La mémoire du lecteur
        </p>
        <ol aria-labelledby="memoire-titre" className="mt-2 grid grid-cols-11 gap-0.5 font-mono sm:gap-1">
          {reading.cells.map((char, index) => {
            const isRole = index === NAME_CELLS;
            const overwritten = isRole && char !== ROLE_START;
            return (
              <li key={index} className="flex flex-col items-center">
                <span aria-hidden="true" className="text-[10px] text-mist sm:text-xs">
                  {isRole ? "rôle" : index + 1}
                </span>
                <span
                  className={`flex aspect-square w-full items-center justify-center rounded-md border-2 text-sm font-bold sm:text-lg ${
                    isRole ? (overwritten ? "border-bug bg-bug/15 text-white" : "border-glow bg-raised text-glow") : char ? "border-thread bg-panel text-white" : "border-thread bg-night text-mist"
                  }`}
                >
                  {char || "·"}
                </span>
                <span className="sr-only">
                  {isRole ? `Case du rôle : ${char}${overwritten ? ", écrasée par le nom" : ""}.` : `Case ${index + 1} du nom : ${char || "vide"}.`}
                </span>
              </li>
            );
          })}
          {Array.from({ length: SPARE_CELLS }, (_, index) => (
            <li key={`hors-${index}`} className="flex flex-col items-center">
              <span aria-hidden="true" className="text-[10px] text-mist sm:text-xs">
                ?
              </span>
              <span
                className={`flex aspect-square w-full items-center justify-center rounded-md border-2 border-dashed text-sm font-bold sm:text-lg ${
                  spare[index] ? "border-bug text-white" : "border-thread text-mist"
                }`}
              >
                {spare[index] ?? "·"}
              </span>
              <span className="sr-only">{`Hors de la mémoire du lecteur : ${spare[index] ?? "rien"}.`}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-mist">Les cases en pointillés ne sont plus à lui&nbsp;: y écrire le fait planter.</p>
        <p aria-live="polite" className="mt-3 rounded-lg bg-night p-3 text-sm">
          <span className="font-semibold text-mist">Avec ce nom&nbsp;: </span>
          <span className="text-white">{verdict(reading)}</span>
        </p>
      </div>

      {solved ? (
        <p role="status" className="mt-5 rounded-xl bg-success-50 p-4 font-semibold text-success-700">
          <Icon name="valide" className="mr-2" />
          Console de restauration ouverte.
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5 rounded-xl border border-thread bg-night p-4">
          <label htmlFor="badge-nom" className="block font-semibold">
            Nom écrit sur le badge
          </label>
          <p id="badge-aide" className="mt-1 text-sm text-mist">
            Le lecteur range le nom en capitales, sans les espaces.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              id="badge-nom"
              value={name}
              maxLength={20}
              onChange={(event) => {
                setName(event.target.value);
                setMessage(null);
              }}
              aria-describedby="badge-aide badge-message"
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              className="min-h-11 min-w-0 flex-1 basis-48 rounded-lg border-2 border-thread bg-night-deep px-3 font-mono uppercase text-white focus:border-glow focus:outline-none"
            />
            <button
              type="submit"
              disabled={checking}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
              data-track="Cyber : badge, passer"
            >
              {checking ? "Lecture…" : "Passer le badge"}
            </button>
          </div>
          <p id="badge-message" role="status" className="mt-2 min-h-6 text-sm font-semibold text-bug">
            {message}
          </p>
        </form>
      )}
    </div>
  );
}
