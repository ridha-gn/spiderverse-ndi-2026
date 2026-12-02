"use client";

// Lock 4, « La fuite »: the Archives' network log between 02:00 and 02:15.
// Two tools a real analyst would use, sorting by volume and keeping only what
// leaves the network, show the one machine sending the souvenirs out.

import { useState } from "react";
import { NETWORK_LOG, isOutside, volume, type Exchange } from "../_lib/pieces";
import { AnswerForm } from "./AnswerForm";

const toggle = (on: boolean) =>
  `inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold ${on ? "border-mint bg-night text-mint" : "border-thread bg-night text-white hover:bg-thread"}`;

export function Reseau({ solved, onSolved }: { solved: boolean; onSolved: () => void }) {
  const [bySize, setBySize] = useState(false);
  const [outOnly, setOutOnly] = useState(false);

  const rows: Exchange[] = NETWORK_LOG.filter((exchange) => !outOnly || isOutside(exchange.to));
  if (bySize) rows.sort((a, b) => b.kb - a.kb);

  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-thread bg-night-deep">
        <div className="flex flex-wrap items-center gap-2 border-b border-thread bg-raised p-2">
          <p className="mr-auto px-2 text-sm font-semibold">Journal du réseau · 02 h 00 → 02 h 15</p>
          <button type="button" aria-pressed={bySize} onClick={() => setBySize(!bySize)} className={toggle(bySize)} data-track="Cyber : réseau, trier">
            Trier par volume
          </button>
          <button type="button" aria-pressed={outOnly} onClick={() => setOutOnly(!outOnly)} className={toggle(outOnly)} data-track="Cyber : réseau, sortant">
            Seulement ce qui sort du musée
          </button>
        </div>
        <p className="px-4 pt-3 text-sm text-mist">
          Les machines du musée ont une adresse qui commence par <span className="font-mono text-white">10.</span>&nbsp;: toutes les
          autres sont à l’extérieur.
        </p>
        <table className="mt-2 w-full text-left text-xs sm:text-sm">
          <caption className="sr-only">
            {rows.length} échanges{outOnly ? " vers l’extérieur" : ""}, {bySize ? "du plus gros au plus petit" : "dans l’ordre de l’heure"}
          </caption>
          <thead className="border-b border-thread text-mist">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold sm:px-4">
                Heure
              </th>
              <th scope="col" className="py-2 pr-2 font-semibold">
                De → vers
              </th>
              <th scope="col" className="py-2 pr-2 font-semibold">
                Port
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold sm:pr-4">
                Volume
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-thread font-mono">
            {rows.map((exchange) => (
              <tr key={exchange.time}>
                <td className="px-3 py-2 align-top text-mist sm:px-4">{exchange.time}</td>
                <td className="py-2 pr-2 align-top">
                  {/* On a narrow screen a line breaks between the address and the name, never inside them. */}
                  <span className="block text-white">
                    <span className="whitespace-nowrap">{exchange.from}</span> <span className="whitespace-nowrap text-mist">{exchange.fromName}</span>
                  </span>
                  <span className="block text-lavender">
                    <span className="whitespace-nowrap">→ {exchange.to}</span> <span className="whitespace-nowrap text-mist">{exchange.toName}</span>
                  </span>
                </td>
                <td className="py-2 pr-2 align-top text-lavender">{exchange.port}</td>
                <td className="whitespace-nowrap py-2 pr-3 text-right align-top text-white sm:pr-4">{volume(exchange.kb)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AnswerForm
        lock="reseau"
        label="L’adresse de la machine du musée qui fait fuir les souvenirs"
        help="Son adresse (quatre nombres séparés par des points) ou son nom."
        solved={solved}
        onSolved={onSolved}
        done="Machine débranchée du réseau. Plus rien ne sort des Archives."
      />
    </div>
  );
}
