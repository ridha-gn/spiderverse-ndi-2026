"use client";

// « Dés du Futur »: roll one or two dice, once, ten or a hundred times; compare the theoretical probabilities with
// the frequencies observed, on an animated histogram and in a table; read what it means.

import { useState } from "react";
import { DICE_ROLLS, diceValues, frequencies, lesson, theory, total, type DiceCount, type DiceRolls } from "../_lib/games/dice";
import styles from "./casino.module.css";
import type { CasinoHook } from "./useCasino";
import { GAME_SOUND } from "../_lib/sound";

const NB = " ";
const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}${NB}%`;

/** A die's face, drawn. */
export function DieFace({ value, className = "", gold = false }: { value: number; className?: string; gold?: boolean }) {
  const dots: Record<number, [number, number][]> = {
    1: [[12, 12]],
    2: [[7, 7], [17, 17]],
    3: [[7, 7], [12, 12], [17, 17]],
    4: [[7, 7], [17, 7], [7, 17], [17, 17]],
    5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]],
    6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]],
  };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect x="1" y="1" width="22" height="22" rx="5" fill={gold ? "#f5d27a" : "#fff"} stroke={gold ? "#b45309" : "#14172b"} strokeWidth="1.5" />
      {(dots[value] ?? []).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.1" fill={gold ? "#7c2d12" : "#14172b"} />
      ))}
    </svg>
  );
}

export function Dice({ casino, name }: { casino: CasinoHook; name: string }) {
  const { view, busy, play, sound } = casino;
  const [dice, setDice] = useState<DiceCount>(view?.diceLast?.dice ?? 2);
  const [message, setMessage] = useState("");
  if (!view) return <p className="text-mist">Les dés arrivent…</p>;

  const values = diceValues(dice);
  const probs = theory(dice);
  const freqs = frequencies(view.dice, dice);
  const counts = dice === 1 ? view.dice.one : view.dice.two;
  const n = total(counts);
  const top = Math.max(...probs, ...freqs, 0.01);
  const last = view.diceLast?.dice === dice ? view.diceLast.results : null;

  async function roll(rolls: DiceRolls) {
    sound("jeton");
    const result = await play({ type: "dice", dice, rolls });
    const got = result.view?.diceLast?.results;
    if (!result.ok || !got) return;
    sound(GAME_SOUND.des);
    setMessage(
      rolls === 1
        ? `Résultat${NB}: ${got[0]}.`
        : `${rolls} lancers${NB}: le ${dice === 1 ? "résultat" : "total"} le plus fréquent de cette série est ${mostFrequent(got)}.`,
    );
  }

  return (
    <div>
      <p className="text-lavender">
        Lancez des dés virtuels, tirés au sort par le serveur. Sur le graphique, la ligne pointillée dorée est la probabilité théorique, et la barre la
        fréquence observée sur tous vos lancers.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <fieldset disabled={busy}>
          <legend className="text-mist">Combien de dés{NB}?</legend>
          <div className="mt-1 flex gap-4">
            {([1, 2] as const).map((d) => (
              <label key={d} className="flex min-h-11 cursor-pointer items-center gap-2">
                <input type="radio" name={`${name}-des`} checked={dice === d} onChange={() => setDice(d)} className="size-4 accent-warning" />
                {d === 1 ? "Un dé" : "Deux dés (somme)"}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          {DICE_ROLLS.map((rolls) => (
            <button
              key={rolls}
              type="button"
              disabled={busy}
              onClick={() => void roll(rolls)}
              data-track={`Casino : dés, lancer ${rolls}`}
              className="min-h-11 rounded-xl bg-warning px-4 font-bold text-ink hover:bg-white disabled:opacity-60"
            >
              Lancer {rolls === 1 ? "une fois" : `${rolls} fois`}
            </button>
          ))}
        </div>
      </div>

      {last && last.length === 1 && (
        <div className="mt-4 flex items-center gap-3" aria-hidden="true">
          {dice === 1 ? (
            <DieFace value={last[0]} className="size-14" />
          ) : (
            <span className="font-display text-4xl font-extrabold">{last[0]}</span>
          )}
        </div>
      )}
      <p role="status" className="mt-3 min-h-6 font-semibold text-lavender">
        {message}
      </p>

      {/* The histogram: theory as a gold line, observation as the bar. */}
      <div className="mt-4 rounded-2xl bg-raised p-4" aria-hidden="true">
        <div className="flex h-44 items-end gap-1.5">
          {values.map((value, i) => (
            <div key={value} className="relative flex h-full flex-1 flex-col justify-end">
              <span className={`block w-full rounded-t bg-glow ${styles.bar}`} style={{ height: `${(freqs[i] / top) * 100}%` }} />
              <span className="absolute left-0 right-0 border-t-2 border-dashed border-warning" style={{ bottom: `${(probs[i] / top) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1.5 text-center text-xs text-mist">
          {values.map((value) => (
            <span key={value} className="flex-1">
              {value}
            </span>
          ))}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-4 text-xs text-mist">
          <span>
            <span className="mr-1 inline-block h-2 w-4 rounded bg-glow align-middle" />
            fréquence observée
          </span>
          <span>
            <span className="mr-1 inline-block w-4 border-t-2 border-dashed border-warning align-middle" />
            probabilité théorique
          </span>
        </p>
      </div>

      <p className="mt-4 leading-relaxed">{lesson(view.dice, dice)}</p>

      <details className="mt-3 rounded-xl bg-raised p-3">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">Le tableau des chiffres ({n} lancer{n > 1 ? "s" : ""})</summary>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left">
              <th scope="col" className="py-1">
                {dice === 1 ? "Face" : "Somme"}
              </th>
              <th scope="col" className="py-1">
                Probabilité
              </th>
              <th scope="col" className="py-1">
                Observé
              </th>
            </tr>
          </thead>
          <tbody>
            {values.map((value, i) => (
              <tr key={value} className="border-t border-thread">
                <th scope="row" className="py-1 text-left font-medium">
                  {value}
                </th>
                <td className="py-1">{pct(probs[i])}</td>
                <td className="py-1">
                  {pct(freqs[i])} ({counts[i]})
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function mostFrequent(results: readonly number[]): number {
  const counts = new Map<number, number>();
  for (const r of results) counts.set(r, (counts.get(r) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

/** The golden die, hidden on the casino's page as in its 3D room: seven chips, once. */
export function GoldenDie({ casino }: { casino: CasinoHook }) {
  const { view, play, sound, busy } = casino;
  const [found, setFound] = useState(false);
  if (!view) return null;
  if (view.eggs.die) {
    return found ? (
      <p role="status" className="text-sm font-semibold text-warning">
        Vous avez trouvé le dé doré{NB}: sept jetons de plus.
      </p>
    ) : null;
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        void play({ type: "egg", which: "die" }).then((r) => {
          if (!r.ok) return;
          setFound(true);
          sound("jackpot");
        })
      }
      data-track="Casino : dé doré"
      className="inline-flex size-11 items-center justify-center rounded-lg opacity-60 hover:opacity-100 focus-visible:opacity-100"
    >
      <DieFace value={6} gold className="size-5" />
      <span className="sr-only">Un dé doré, oublié là</span>
    </button>
  );
}
