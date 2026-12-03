"use client";

// The end of the mission: the console restores the souvenirs, the analyst gets
// a grade, and the six lessons of the night are gathered in one place.

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { HINTS_TOTAL, LOCKS, MUSEUM_URL, duration, grade, hintsUsed, type Progress } from "../_lib/mission";

/** How long the restoration takes on screen, when it is played. */
const RESTORE_MS = 2400;

type Props = {
  progress: Progress;
  /** How many souvenirs du futur the museum holds: the console brings them all back. */
  souvenirs: number;
  /** True when the player has just filed the report: the restoration plays and the focus comes here. */
  arriving: boolean;
};

export function Finale({ progress, souvenirs, arriving }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  /** Played only on arrival, and never for a visitor who asked for less motion. */
  const [animate] = useState(() => arriving && typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [restored, setRestored] = useState(animate ? 0 : souvenirs);
  const hints = hintsUsed(progress);
  const { stars, title } = grade(hints);
  const time = duration(progress);

  useEffect(() => {
    if (arriving) heading.current?.focus();
    if (!animate) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const done = Math.min(souvenirs, Math.floor(((performance.now() - start) / RESTORE_MS) * souvenirs) + 1);
      setRestored(done);
      if (done >= souvenirs) window.clearInterval(timer);
    }, 120);
    return () => window.clearInterval(timer);
  }, [arriving, animate, souvenirs]);

  const complete = restored >= souvenirs;

  return (
    <section aria-labelledby="finale-title" className="mt-6 space-y-5">
      <div className="rounded-2xl border border-mint/40 bg-[#0f3d36] p-4 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-mint">
          <Icon name="bouclier" className="mr-2" />
          Rapport accepté · console de restauration relancée
        </p>
        <h2 id="finale-title" ref={heading} tabIndex={-1} className="mt-1 font-display text-3xl font-extrabold focus:outline-none sm:text-4xl">
          Mission accomplie
        </h2>
        <p className="mt-3 max-w-3xl text-white/90">
          L’intrus est identifié, la fuite est coupée et la faille du badge est connue. La console rapatrie les souvenirs copiés
          cette nuit et les remet à leur place dans le musée.
        </p>

        <div className="mt-5">
          <p className="flex justify-between gap-3 text-sm font-semibold">
            <span>Souvenirs restaurés</span>
            <span className="tabular-nums" aria-hidden="true">
              {restored} sur {souvenirs}
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Souvenirs restaurés"
            aria-valuemin={0}
            aria-valuemax={souvenirs}
            aria-valuenow={restored}
            aria-valuetext={`${restored} sur ${souvenirs}`}
            className="mt-2 h-3 overflow-hidden rounded-full bg-black/30"
          >
            <div className="h-full rounded-full bg-mint transition-[width] duration-150 motion-reduce:transition-none" style={{ width: `${(restored / souvenirs) * 100}%` }} />
          </div>
          <p role="status" className="mt-2 min-h-6 text-sm text-white/90">
            {complete && (
              <>
                <Icon name="valide" className="mr-1 text-mint" />
                Les {souvenirs} souvenirs du futur sont de retour dans le musée.
              </>
            )}
          </p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-[1fr_1.4fr]">
        <div className="rounded-2xl border border-thread bg-panel p-4 sm:p-6">
          <p className="text-xs font-bold uppercase tracking-widest text-glow">Votre bilan</p>
          {progress.jury ? (
            <JuryRecord />
          ) : (
            <>
              <p className="mt-2 flex items-center gap-1 text-glow" aria-hidden="true">
                {[1, 2, 3].map((star) => (
                  <Icon key={star} name="etoile" size={28} className={star <= stars ? "text-warning" : "text-thread"} />
                ))}
              </p>
              <p className="mt-2 font-display text-2xl font-extrabold">
                {title}
                <span className="sr-only">, {stars} étoile{stars > 1 ? "s" : ""} sur 3</span>
              </p>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-mist">Verrous ouverts</dt>
                <dd className="font-semibold">
                  {LOCKS.length} sur {LOCKS.length}
                </dd>
                <dt className="text-mist">Indices demandés</dt>
                <dd className="font-semibold">
                  {hints} sur {HINTS_TOTAL}
                </dd>
                {time && (
                  <>
                    <dt className="text-mist">Durée</dt>
                    <dd className="font-semibold">{time}</dd>
                  </>
                )}
              </dl>
              <p className="mt-4 text-sm text-lavender">
                {stars === 3
                  ? "Presque sans aide : vous avez l’œil d’un vrai analyste."
                  : stars === 2
                    ? "Quelques indices, et chaque verrou ouvert : c’est exactement comme cela que l’on apprend."
                    : "Les indices sont là pour apprendre, et vous avez tout ouvert : rejouez quand vous voulez pour faire mieux."}
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-thread bg-panel p-4 sm:p-6">
          <h3 className="font-display text-xl font-extrabold">Les six leçons de la nuit</h3>
          <ol className="mt-3 space-y-3">
            {LOCKS.map((lock, index) => (
              <li key={lock.id}>
                <p className="text-xs font-bold uppercase tracking-widest text-mist">
                  {index + 1}. {lock.field}
                </p>
                <p className="mt-0.5 text-sm text-lavender">{lock.lesson}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="rounded-2xl border border-thread bg-panel p-4 sm:p-6">
        <p className="max-w-3xl text-lavender">
          L’intrus, le portail et les Archives étaient imaginés. Les erreurs, elles, sont celles que l’on rencontre vraiment, et vous
          savez maintenant les reconnaître.
        </p>
        <a
          href={MUSEUM_URL}
          data-track="Cyber : retour au musée"
          className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-lg font-semibold text-white hover:bg-primary-700"
        >
          Retour au musée
        </a>
      </div>
    </section>
  );
}

/** The record when the judges' shortcut opened the locks: no grade was earned, so none is given. */
function JuryRecord() {
  return (
    <>
      <p className="mt-2 font-display text-2xl font-extrabold">
        <Icon name="cle" className="mr-2 text-glow" />
        Parcours jury
      </p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-mist">Verrous ouverts</dt>
        <dd className="font-semibold">
          {LOCKS.length} sur {LOCKS.length}, par le raccourci du jury
        </dd>
        <dt className="text-mist">Rapport d’incident</dt>
        <dd className="font-semibold">rempli</dd>
      </dl>
      <p className="mt-4 text-sm text-lavender">
        Un joueur reçoit ici une note de une à trois étoiles selon les indices demandés, et la durée de sa mission. Pour la vivre en
        entier, recommencez la mission en bas de cette page.
      </p>
    </>
  );
}
