"use client";

// Lock 5, « Le vérificateur »: the intruder's password checker, as code. It
// never holds the password in plain text, but it must hold everything needed
// to compare it, so reading it backwards gives the password.

import { CHECKER, LETTER_CODES } from "../_lib/pieces";
import { AnswerForm } from "./AnswerForm";

export function Verificateur({ solved, onSolved }: { solved: boolean; onSolved: () => void }) {
  return (
    <div>
      <figure className="overflow-hidden rounded-xl border border-thread bg-night-deep">
        <figcaption className="border-b border-thread bg-raised px-4 py-2 text-sm font-semibold">verrou-poste.js · trouvé sur le poste de l’intrus</figcaption>
        {/* The code is focusable so that, on a narrow screen, it can be scrolled with the keyboard. */}
        <pre tabIndex={0} aria-label="Le code du vérificateur" className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-mint sm:text-sm">
          <code lang="en">{CHECKER}</code>
        </pre>
      </figure>

      <details className="mt-4 rounded-xl border border-thread bg-night p-4">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">Table des codes des lettres</summary>
        <p className="mt-2 text-sm text-mist">
          Pour un ordinateur, chaque lettre est un nombre. <span className="font-mono">charCodeAt</span> donne ce nombre.
        </p>
        <ul className="mt-3 grid grid-cols-4 gap-2 font-mono text-sm sm:grid-cols-7 md:grid-cols-9">
          {LETTER_CODES.map(({ letter, code }) => (
            <li key={letter} className="rounded-lg bg-night-deep px-2 py-1 text-center">
              <span className="text-white">{letter}</span> <span className="text-mist">= {code}</span>
            </li>
          ))}
        </ul>
      </details>

      <AnswerForm
        lock="reverse"
        label="Le mot de passe accepté par ce programme"
        help="Un mot en minuscules."
        solved={solved}
        onSolved={onSolved}
        done="Poste déverrouillé. Il ne reste qu’une porte : la console de restauration."
      />
    </div>
  );
}
