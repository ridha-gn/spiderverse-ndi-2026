import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { TriggerErrorButton } from "../admin/logs/_components/TriggerErrorButton";
import { displayFont } from "../admin/logs/_lib/fonts";
import { WebMark } from "./WebMark";

// Entry page of the logs challenge, separate from the museum (national subject).
// Served at the root of un-cafe-deux-sucres.spiderverse-ndi.xyz (src/lib/subdomains.ts)
// and at /un-cafe-deux-sucres on every other address.

const TITLE = "Un café, deux sucres, trois erreurs dans les logs";
const MUSEUM = "https://spiderverse-ndi.xyz";
const JURY = "https://jury.spiderverse-ndi.xyz";

export const metadata: Metadata = {
  title: TITLE,
  description: "Le système de logs du musée « Le Musée qui s’efface » : chaque erreur regroupée, expliquée et datée.",
};

const DOORS = [
  {
    title: "Le tableau des incidents",
    text: "Toutes les erreurs du musée, regroupées, avec leur heure, le composant touché, la cause probable et l’action à faire.",
    href: "/admin/logs",
    cta: "Ouvrir le tableau",
  },
  {
    title: "Le scénario jury chronométré",
    text: "Un plantage signalé hier, sans heure ni capture. Trois questions : quand, quel composant, quoi faire. Avant que le café ne refroidisse.",
    href: "/admin/logs/scenario",
    cta: "Lancer le scénario",
  },
];

/** The components of the museum that report to the logs, as they appear on the dashboard. */
const WATCHED = ["Musée · Entrée", "Musée · Plan", "Musée · Salle", "Musée · Souvenirs", "Musée · Billet", "Musée · Immersion"];

export default function LogsChallengePage() {
  return (
    <main id="contenu" className={`theme-toile theme-logs ${displayFont.variable} min-h-dvh bg-night text-silk`}>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-16">
        <header className="grid items-center gap-10 lg:grid-cols-[1fr_19rem]">
          <div>
            <Logo size={44} />
            <p className="mt-6 flex items-center gap-2 text-mist">
              <Icon name="cafe" className="text-crema" />
              Défi de la Nuit de l’Info 2026, équipe Spiderverse
            </p>
            <h1 className="mt-3 max-w-4xl font-display text-4xl font-extrabold leading-[1.04] tracking-tight text-silk sm:text-6xl">
              {TITLE}
            </h1>
            <p className="mt-6 max-w-[62ch] text-lg leading-relaxed text-mist">
              Un vrai système de logs pour notre site, le musée «&nbsp;Le Musée qui s’efface&nbsp;». Chaque erreur est
              enregistrée, regroupée avec ses semblables et expliquée en français, pour qu’une personne non technique
              comprenne ce qui s’est passé en moins de cinq minutes.
            </p>
          </div>
          <WebMark className="hidden w-full lg:block" />
        </header>

        <ol className="mt-14 border-t border-thread" aria-label="Les trois façons d’essayer">
          {DOORS.map((door, index) => (
            <Step key={door.href} number={index + 1} title={door.title} text={door.text}>
              <Link
                href={door.href}
                className="inline-flex min-h-11 items-center rounded-[6px] bg-glow px-5 font-semibold whitespace-nowrap text-night transition-colors hover:bg-silk"
              >
                {door.cta}
              </Link>
            </Step>
          ))}
          <Step
            number={3}
            title="Une erreur en direct"
            text="Provoquez un vrai incident, sans danger : le serveur interroge une table qui n’existe pas. L’erreur est enregistrée comme n’importe quelle autre et apparaît en haut du tableau des incidents en quelques secondes."
          >
            <TriggerErrorButton />
          </Step>
        </ol>

        <section aria-labelledby="museum-title" className="mt-14 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <h2 id="museum-title" className="font-display text-2xl font-extrabold text-silk">
              Le site surveillé&nbsp;: Le Musée qui s’efface
            </h2>
            <p className="mt-2 max-w-[62ch] text-mist">
              Les logs viennent de notre sujet national, un musée des réussites de l’humanité de 2006 à 2046. Chaque
              partie du musée signale ses erreurs sous son nom&nbsp;:
            </p>
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Composants du musée suivis">
              {WATCHED.map((name) => (
                <li key={name} className="rounded-[6px] border border-thread px-2.5 py-1 text-sm text-silk">
                  {name}
                </li>
              ))}
            </ul>
          </div>
          <a
            href={MUSEUM}
            className="inline-flex min-h-11 w-fit items-center rounded-[6px] border border-silk/60 px-5 font-semibold text-silk transition-colors hover:bg-silk/10"
          >
            Visiter le musée
          </a>
        </section>

        <p className="mt-12 flex flex-wrap items-center gap-2 border-t border-thread pt-6 text-sm text-mist">
          <Icon name="cle" className="text-glow" />
          Le tableau est réservé à l’équipe&nbsp;: un accès de démonstration (identifiant <strong className="text-silk">jury</strong>)
          est indiqué sur
          <a href={JURY} className="font-semibold text-glow underline underline-offset-4">
            l’espace jury
          </a>
          .
        </p>
      </div>
    </main>
  );
}

/** One way in: its number in the sequence, what it is, and how to open it. */
function Step({ number, title, text, children }: { number: number; title: string; text: string; children: ReactNode }) {
  return (
    <li className="grid gap-x-6 gap-y-3 border-b border-thread py-7 sm:grid-cols-[2.5rem_1fr_auto] sm:items-center">
      <span aria-hidden="true" className="font-display text-3xl font-extrabold tabular-nums text-glow">
        {number}
      </span>
      <div>
        <h2 className="font-display text-2xl font-extrabold text-silk">{title}</h2>
        <p className="mt-1.5 max-w-[62ch] text-mist">{text}</p>
      </div>
      <div className="sm:justify-self-end">{children}</div>
    </li>
  );
}
