"use client";

// The two ends of the night. Victory: the door opens, the 11th memory « L’Archive inviolable » is saved, the
// « Archiviste certifié » badge (11 souvenirs sur 11), the score as the server computed it, and the three
// lessons. Failure: the Oblivion Meter reached zero; the player starts again (with or without the timer).

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import { ARCHIVE_MEMORY, BADGE, CHALLENGES, RULES, minutes, solvedCount, type EscapeView } from "../_lib/game";
import { restartGame } from "../_lib/client";
import { button, primaryButton } from "./EquipmentShell";
import styles from "./escape.module.css";

const NB = " ";

function useFocusOnArrival() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return heading;
}

function Lessons({ view }: { view: EscapeView }) {
  return (
    <ol className="mt-3 grid gap-3 md:grid-cols-3">
      {CHALLENGES.map((c) => (
        <li key={c.id} className={`rounded-xl border p-4 ${view.stage[c.id] ? "border-[#3ee08f]/50 bg-[#06251a]" : "border-[#1c3a44] bg-[#0b141b]"}`}>
          <p className="text-xs font-bold uppercase tracking-widest text-[#2dd4bf]">
            {c.field} · <span lang="en">{c.category}</span>
          </p>
          <p className="mt-1 font-bold">{c.title}</p>
          <p className="mt-2 text-sm text-[#cdeee8]">{view.stage[c.id] ? c.lesson : "Défi non résolu cette fois."}</p>
        </li>
      ))}
    </ol>
  );
}

export function Victory({ view, museum }: { view: EscapeView; museum: number }) {
  const heading = useFocusOnArrival();
  const r = view.result;
  return (
    <section aria-labelledby="victoire" className={`${styles.enter} mx-auto max-w-5xl px-4 py-8 sm:py-12`}>
      <p className={`${styles.granted} text-sm font-bold uppercase tracking-widest text-[#3ee08f]`} lang="en">
        ACCESS GRANTED · EXIT UNLOCKED
      </p>
      <h2 id="victoire" ref={heading} tabIndex={-1} className="mt-2 font-display text-4xl font-extrabold sm:text-5xl">
        L’Effaceur est arrêté.
      </h2>
      <p className="mt-3 max-w-3xl text-lg text-[#cdeee8]">
        Le code d’arrêt a coupé L’Effaceur. La porte de la salle de sécurité s’ouvre, les écrans de la rotonde reprennent leurs couleurs, et un onzième souvenir
        remonte des archives.
      </p>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <article aria-labelledby="souvenir-11" className="rounded-2xl border border-[#2dd4bf]/60 bg-[#0b141b] p-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#fbbf24]">{ARCHIVE_MEMORY.label}</p>
          <h3 id="souvenir-11" className="mt-1 font-display text-3xl font-extrabold">
            {ARCHIVE_MEMORY.title} <span className="text-[#9cc4bc]">· {ARCHIVE_MEMORY.year}</span>
          </h3>
          <p className="mt-3 text-[#e6fffb]">{ARCHIVE_MEMORY.text}</p>
          <p className="mt-4 text-sm text-[#9cc4bc]">
            Le musée gardait {museum} souvenirs du futur. Celui-ci est le onzième{NB}: il n’existe que pour qui a fermé la porte à L’Effaceur.
          </p>
        </article>

        <aside aria-labelledby="badge" className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#fbbf24] bg-[#1d1606] p-6 text-center">
          <span aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-[#fbbf24] text-4xl text-[#fbbf24]">
            <Icon name="bouclier" />
          </span>
          <h3 id="badge" className="mt-3 font-display text-2xl font-extrabold text-[#fde68a]">
            {BADGE.title}
          </h3>
          <p className="mt-1 text-lg font-bold">{BADGE.line}</p>
          <p className="mt-1 text-sm text-[#e8d9b0]">Ticket du musée{NB}: 11 sur 11</p>
        </aside>
      </div>

      <section aria-labelledby="score" className="mt-5 rounded-2xl border border-[#1c3a44] bg-[#0b141b] p-6">
        <h3 id="score" className="font-display text-2xl font-extrabold">
          Score
        </h3>
        {view.jury || !r ? (
          <p className="mt-2 text-[#9cc4bc]">Parcours jury{NB}: les défis ont été ouverts par le raccourci, il n’y a pas de score.</p>
        ) : (
          <dl className="mt-3 grid gap-3 text-center sm:grid-cols-4">
            <div className="rounded-xl bg-[#132030] p-3">
              <dt className="text-xs uppercase tracking-widest text-[#9cc4bc]">Temps restant</dt>
              <dd className="mt-1 text-xl font-bold">{view.noTimer ? "sans chrono" : `+${r.remaining}`}</dd>
            </div>
            <div className="rounded-xl bg-[#132030] p-3">
              <dt className="text-xs uppercase tracking-widest text-[#9cc4bc]">Sans indice</dt>
              <dd className="mt-1 text-xl font-bold">+{r.bonus}</dd>
            </div>
            <div className="rounded-xl bg-[#132030] p-3">
              <dt className="text-xs uppercase tracking-widest text-[#9cc4bc]">Indices</dt>
              <dd className="mt-1 text-xl font-bold">−{r.hintCost}</dd>
            </div>
            <div className="rounded-xl bg-[#06251a] p-3">
              <dt className="text-xs uppercase tracking-widest text-[#3ee08f]">Total</dt>
              <dd className="mt-1 text-3xl font-extrabold text-[#3ee08f]">{r.score}</dd>
            </div>
          </dl>
        )}
        {r && (
          <p className="mt-3 text-sm text-[#9cc4bc]">
            Mission terminée en {minutes(r.seconds)}. Score = secondes restantes + {RULES.noHintBonus}{NB}points par défi résolu sans indice − le coût des indices.
          </p>
        )}
      </section>

      <section aria-labelledby="lecons" className="mt-5">
        <h3 id="lecons" className="font-display text-2xl font-extrabold">
          Ce que la nuit vous a appris
        </h3>
        <Lessons view={view} />
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/salles" className={primaryButton} data-track="cyber : retour au musée">
          Retourner au musée
        </Link>
        <button type="button" className={button} onClick={() => void restartGame(view.noTimer)} data-track="cyber : rejouer">
          Rejouer une nuit
        </button>
      </div>
    </section>
  );
}

export function Failure({ view }: { view: EscapeView }) {
  const heading = useFocusOnArrival();
  const solved = solvedCount(view.stage);
  return (
    <section aria-labelledby="echec" className={`${styles.enter} mx-auto max-w-4xl px-4 py-10 sm:py-16`}>
      <p className="text-sm font-bold uppercase tracking-widest text-[#ff8a80]">Jauge de l’Oubli · 0{NB}%</p>
      <h2 id="echec" ref={heading} tabIndex={-1} className="mt-2 font-display text-4xl font-extrabold sm:text-5xl">
        L’Oubli a gagné cette nuit.
      </h2>
      <p className="mt-3 max-w-3xl text-lg text-[#cdeee8]">
        Les écrans de la rotonde sont blancs. L’Effaceur a fini son travail avant que la porte ne s’ouvre. Défis résolus{NB}: {solved} sur 3. Rien n’est perdu pour de
        bon{NB}: la nuit recommence, et ce que vous avez compris vous fera gagner du temps.
      </p>
      <section aria-labelledby="lecons-echec" className="mt-6">
        <h3 id="lecons-echec" className="font-display text-2xl font-extrabold">
          Ce que vous avez déjà appris
        </h3>
        <Lessons view={view} />
      </section>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" className={primaryButton} onClick={() => void restartGame(false)} autoFocus data-track="cyber : recommencer">
          Recommencer, avec le chrono
        </button>
        <button type="button" className={button} onClick={() => void restartGame(true)} data-track="cyber : recommencer sans chrono">
          Recommencer sans chrono
        </button>
        <Link href="/salles" className={button}>
          Retourner au musée
        </Link>
      </div>
    </section>
  );
}
