"use client";

// Lock 2, « Le message intercepté »: a message in Caesar's cipher, and a wheel
// that reads it with any shift. The player turns it until French appears.

import { useState } from "react";
import { CIPHER, unshift } from "../_lib/pieces";
import { AnswerForm } from "./AnswerForm";

const step = "inline-flex size-11 shrink-0 items-center justify-center rounded-lg border-2 border-thread bg-night text-xl font-bold text-white hover:bg-thread";

export function Chiffre({ solved, onSolved }: { solved: boolean; onSolved: () => void }) {
  const [shift, setShift] = useState(0);
  const turn = (by: number) => setShift((current) => (current + by + 26) % 26);

  return (
    <div>
      <figure className="rounded-xl border border-thread bg-night-deep p-4">
        <figcaption className="text-xs font-bold uppercase tracking-widest text-mist">Message intercepté · 02 h 06</figcaption>
        <p className="mt-2 break-words font-mono text-lg leading-relaxed text-white">{CIPHER}</p>
      </figure>

      <div className="mt-4 rounded-xl border border-thread bg-night p-4">
        <p className="font-semibold" id="roue-titre">
          La roue de déchiffrement
        </p>
        <p className="mt-1 text-sm text-mist">Elle recule chaque lettre du nombre de places choisi dans l’alphabet.</p>
        <div className="mt-3 flex items-center gap-3">
          <button type="button" onClick={() => turn(-1)} className={step} aria-label="Reculer d’un cran">
            −
          </button>
          <label className="flex min-w-0 flex-1 flex-col text-sm font-semibold">
            <span>
              Décalage&nbsp;: <span className="font-mono text-glow">{shift}</span>
            </span>
            <input
              type="range"
              min={0}
              max={25}
              value={shift}
              onChange={(event) => setShift(Number(event.target.value))}
              className="mt-1 min-h-11 w-full accent-glow"
              aria-describedby="roue-titre"
            />
          </label>
          <button type="button" onClick={() => turn(1)} className={step} aria-label="Avancer d’un cran">
            +
          </button>
        </div>
        <p className="mt-3 text-xs font-bold uppercase tracking-widest text-mist">Lecture avec ce décalage</p>
        <p aria-live="polite" className="mt-1 break-words rounded-lg bg-night-deep p-3 font-mono leading-relaxed text-mint">
          {unshift(CIPHER, shift)}
        </p>
      </div>

      <AnswerForm
        lock="crypto"
        label="Le mot de passe donné dans le message"
        help="Un seul mot, tel qu’il est écrit dans le message déchiffré."
        solved={solved}
        onSolved={onSolved}
        done="Message déchiffré. Le complice de l’intrus ne recevra rien."
      />
    </div>
  );
}
