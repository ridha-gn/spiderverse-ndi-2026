"use client";

// Lock 3, « Le fichier suspect »: one file seen three ways. The picture shows
// nothing, the properties had their author wiped, but the raw bytes still hold
// the path where the file was made, and the path holds a user name.

import { useState } from "react";
import { FILE_BYTES, FILE_NAME, FILE_PROPERTIES, hexRows } from "../_lib/pieces";
import { AnswerForm } from "./AnswerForm";

const VIEWS = [
  { id: "apercu", label: "Aperçu" },
  { id: "proprietes", label: "Propriétés" },
  { id: "octets", label: "Octets bruts" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const ROWS = hexRows(FILE_BYTES);

export function Fichier({ solved, onSolved }: { solved: boolean; onSolved: () => void }) {
  const [view, setView] = useState<View>("apercu");

  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-thread bg-night-deep">
        <div className="flex flex-wrap items-center gap-2 border-b border-thread bg-raised p-2">
          <p className="mr-auto px-2 font-mono text-sm font-semibold">{FILE_NAME}</p>
          <div role="group" aria-label="Façon de regarder le fichier" className="flex flex-wrap gap-2">
            {VIEWS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={view === option.id}
                onClick={() => setView(option.id)}
                className={`inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold ${
                  view === option.id ? "border-mint bg-night text-mint" : "border-thread bg-night text-white hover:bg-thread"
                }`}
                data-track={`Cyber : fichier, ${option.label}`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div aria-live="polite" className="min-h-72 p-4">
          {view === "apercu" ? (
            <Poster />
          ) : view === "proprietes" ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
              {FILE_PROPERTIES.map((property) => (
                <div key={property.label} className="contents">
                  <dt className="text-sm font-semibold text-mist">{property.label}</dt>
                  <dd className={`font-mono text-sm ${property.value.startsWith("(") ? "italic text-mist" : "text-white"}`}>{property.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <div>
              <p className="text-sm text-mist">
                Les {FILE_BYTES.length} premiers octets, comme les montre un outil d’enquête&nbsp;: la position, les octets en hexadécimal, puis
                les mêmes octets lus comme du texte.
              </p>
              <table className="mt-3 font-mono text-xs leading-relaxed sm:text-sm">
                <caption className="sr-only">Octets bruts du fichier {FILE_NAME}</caption>
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Position</th>
                    <th scope="col">Octets</th>
                    <th scope="col">Texte</th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row) => (
                    <tr key={row.offset}>
                      <td className="pr-3 text-mist">{row.offset}</td>
                      <td className="pr-3 text-lavender">{row.hex.join(" ")}</td>
                      <td className="whitespace-pre text-mint">{row.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <AnswerForm
        lock="traces"
        label="Le nom d’utilisateur de celui qui a créé ce fichier"
        help="Le nom de son compte sur son ordinateur, en un mot."
        solved={solved}
        onSolved={onSolved}
        done="Auteur identifié. Son nom est transmis à l’équipe de sécurité du musée."
      />
    </div>
  );
}

/** The picture itself: a fake exhibition poster left by the intruder. Drawn in code. */
function Poster() {
  return (
    <svg viewBox="0 0 300 200" className="mx-auto block h-auto w-full max-w-md" role="img" aria-label={"Une affiche presque vide : « Nouvelle exposition, la salle vide »."}>
      <rect x="10" y="10" width="280" height="180" rx="10" fill="#f6f4ee" />
      <rect x="28" y="28" width="244" height="144" rx="6" fill="none" stroke="#14172b" strokeWidth="2" strokeDasharray="6 6" />
      <text x="150" y="80" textAnchor="middle" fontSize="13" fontWeight="700" fill="#14172b" letterSpacing="3">
        NOUVELLE EXPOSITION
      </text>
      <text x="150" y="112" textAnchor="middle" fontSize="24" fontWeight="800" fill="#14172b">
        La salle vide
      </text>
      <text x="150" y="144" textAnchor="middle" fontSize="12" fill="#5b5f7a" fontStyle="italic">
        des souvenirs&nbsp;? quels souvenirs&nbsp;?
      </text>
    </svg>
  );
}
