"use client";

// The panel over the view while « Le Mur de l'Oubli » is played on the wall of its room: balls,
// score, record, rooms set free, the last news, and the buttons a phone needs (a computer has keys).

import { useMurPrefs } from "../../(app)/mur/_lib/prefs";
import type { MuseumApi } from "../_three/engine";
import type { ArcadeState } from "../_three/mur-3d";

type Props = {
  state: ArcadeState;
  note: string | null;
  touch: boolean;
  /** No site header above the view: the score can go higher. */
  immersive: boolean;
  api: MuseumApi | null;
};

const KEY = "rounded bg-white/15 px-1.5 py-0.5 font-sans text-white";

export function ArcadePanel({ state, note, touch, immersive, api }: Props) {
  const { best } = useMurPrefs();
  const over = state.phase === "perdu" || state.phase === "gagne";
  const hint = over
    ? touch
      ? "Touchez « Rejouer » pour relever le mur."
      : "Espace ou un clic pour rejouer."
    : state.paused
      ? "Partie en pause."
      : state.phase === "pret"
        ? touch
          ? "Glissez le doigt pour placer la raquette, touchez « Lancer »."
          : "Placez la raquette, puis Espace ou un clic pour lancer la balle."
        : null;

  return (
    // The field fills the view: the score sits above its frame, the rest on the floor below the paddle.
    <section
      aria-label="Le Mur de l’Oubli, sur le mur de la salle"
      className="pointer-events-none absolute inset-0 text-center"
    >
      {/* Read out by screen readers: the news of the game and what to do next. */}
      <p role="status" className="sr-only">
        {[note, hint].filter(Boolean).join(" ")}
      </p>
      <div
        className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-4 py-1.5 ${immersive ? "top-3" : "top-14"}`}
      >
        <h2 className="sr-only">Le Mur de l’Oubli</h2>
        <dl className="flex gap-x-4 text-sm max-sm:gap-x-2.5">
          {[
            ["Balles", state.lives],
            ["Score", state.score],
            ["Record", Math.max(best, state.score)],
            ["Salles", `${state.cleared.length}/${state.rows}`],
          ].map(([label, value]) => (
            <div key={label} className="flex items-baseline gap-1.5">
              <dt className="text-xs text-lavender">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* While the ball waits (before a launch, in a pause, at the end), the middle of the field is free. */}
      {hint && (
        <p className="absolute inset-x-0 top-[55%] mx-auto w-fit max-w-[90%] rounded-xl bg-black/70 px-4 py-2 text-sm">
          {hint}
        </p>
      )}

      <div className="absolute inset-x-0 bottom-2 flex flex-col items-center gap-1.5 px-3">
        {note && (
          <p className="max-w-md rounded-lg bg-[#3a2e14] px-3 py-1 text-sm font-medium">
            {note}
          </p>
        )}
        <div className="pointer-events-auto flex flex-wrap justify-center gap-2">
          {touch && (state.phase === "pret" || over) && !state.paused && (
            <button
              type="button"
              onClick={() => api?.arcade("launch")}
              data-track={`3D : mur, ${over ? "rejouer" : "lancer"}`}
              className="min-h-11 rounded-full bg-primary px-5 font-semibold shadow-lg"
            >
              {over ? "Rejouer" : "Lancer"}
            </button>
          )}
          {!over && (
            <button
              type="button"
              onClick={() => api?.arcade(state.paused ? "resume" : "pause")}
              aria-pressed={state.paused}
              data-track={`3D : mur, ${state.paused ? "reprendre" : "pause"}`}
              className="min-h-11 rounded-full border-2 border-white/80 bg-black/50 px-4 font-semibold"
            >
              {state.paused ? "Reprendre" : "Pause"}
            </button>
          )}
          <button
            type="button"
            onClick={() => api?.arcade("stop")}
            data-track="3D : quitter le mur"
            className="min-h-11 rounded-full border-2 border-white/80 bg-black/50 px-4 font-semibold"
          >
            Quitter le mur
          </button>
          {!touch && (
            <p className="self-center rounded-lg bg-black/60 px-3 py-1.5 text-xs text-lavender max-sm:hidden">
              <kbd className={KEY}>← →</kbd> ou la souris&nbsp;: raquette ·{" "}
              <kbd className={KEY}>Espace</kbd>&nbsp;: lancer ·{" "}
              <kbd className={KEY}>P</kbd>&nbsp;: pause ·{" "}
              <kbd className={KEY}>Échap</kbd>&nbsp;: quitter
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
