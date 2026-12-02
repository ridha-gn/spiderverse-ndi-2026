import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { TriggerErrorButton } from "../admin/logs/_components/TriggerErrorButton";
import { displayFont } from "../admin/logs/_lib/fonts";

// Entry page of the logs challenge, separate from the museum (national subject).
// Served at the root of un-cafe-deux-sucres.spiderverse-ndi.xyz (src/lib/subdomains.ts)
// and at /un-cafe-deux-sucres on every other address.

const TITLE = "Un café, deux sucres, trois erreurs dans les logs";
const MUSEUM = "https://spiderverse-ndi.xyz";
const JURY = "https://jury.spiderverse-ndi.xyz";

export const metadata: Metadata = {
  title: `${TITLE} — Spiderverse`,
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
    text: "Un plantage signalé hier, sans heure ni capture. Trois questions : quand, quel composant, quoi faire. Avant que le café ne refroidisse.",
    href: "/admin/logs/scenario",
    cta: "Lancer le scénario",
  },
];

/** The components of the museum that report to the logs, as they appear on the dashboard. */
const WATCHED = ["Musée · Entrée", "Musée · Plan", "Musée · Salle", "Musée · Souvenirs", "Musée · Billet", "Musée · Immersion"];

export default function LogsChallengePage() {
  return (
    <main id="contenu" className={`theme-toile ${displayFont.variable} min-h-dvh bg-night text-white`}>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
        <Logo size={48} />
        <p className="mt-6 text-sm font-bold uppercase tracking-widest text-glow">
          <Icon name="cafe" className="mr-2 text-warning" />
          Défi de la Nuit de l’Info 2026 · équipe Spiderverse
        </p>
        <h1 className="mt-2 max-w-4xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
          {TITLE}
        </h1>
        <p className="mt-5 max-w-3xl text-lg text-lavender">
          Un vrai système de logs pour notre site, le musée «&nbsp;Le Musée qui s’efface&nbsp;». Chaque erreur est
          enregistrée, regroupée avec ses semblables et expliquée en français, pour qu’une personne non technique comprenne
          ce qui s’est passé en moins de cinq minutes.
        </p>

        <ul className="mt-10 grid gap-5 md:grid-cols-2">
          {DOORS.map((door, index) => (
            <li key={door.href} className="flex flex-col rounded-2xl border border-thread bg-panel p-6">
              <p className="text-xs font-bold uppercase tracking-widest text-mist">Étape {index + 1}</p>
              <h2 className="mt-1 font-display text-2xl font-extrabold">{door.title}</h2>
              <p className="mt-2 flex-1 text-lavender">{door.text}</p>
              <Link
                href={door.href}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700"
              >
                {door.cta}
              </Link>
            </li>
          ))}
        </ul>

        <section aria-labelledby="live-title" className="mt-5 rounded-2xl border border-thread bg-panel p-6">
          <p className="text-xs font-bold uppercase tracking-widest text-mist">Étape 3</p>
          <h2 id="live-title" className="mt-1 font-display text-2xl font-extrabold">
            Une erreur en direct
          </h2>
          <p className="mt-2 max-w-3xl text-lavender">
            Provoquez un vrai incident, sans danger&nbsp;: le serveur interroge une table qui n’existe pas. L’erreur est
            enregistrée comme n’importe quelle autre et apparaît en haut du tableau des incidents en quelques secondes.
          </p>
          <div className="mt-4 max-w-sm">
            <TriggerErrorButton />
          </div>
        </section>

        <section aria-labelledby="museum-title" className="mt-5 rounded-2xl border border-mint/40 bg-[#0f3d36] p-6">
          <h2 id="museum-title" className="font-display text-2xl font-extrabold text-mint">
            Le site surveillé&nbsp;: Le Musée qui s’efface
          </h2>
          <p className="mt-2 max-w-3xl text-white/90">
            Les logs viennent de notre sujet national, un musée des réussites de l’humanité de 2006 à 2046. Chaque partie
            du musée signale ses erreurs sous son nom&nbsp;:
          </p>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Composants du musée suivis">
            {WATCHED.map((name) => (
              <li key={name} className="rounded-lg bg-black/25 px-3 py-1 font-mono text-sm">
                {name}
              </li>
            ))}
          </ul>
          <a
            href={MUSEUM}
            className="mt-5 inline-flex min-h-11 items-center rounded-xl border-2 border-mint px-5 font-semibold text-mint hover:bg-mint/10"
          >
            Visiter le musée
          </a>
        </section>

        <p className="mt-8 flex flex-wrap items-center gap-2 text-sm text-mist">
          <Icon name="cle" className="text-glow" />
          Le tableau est réservé à l’équipe&nbsp;: un accès de démonstration (identifiant <strong className="text-white">jury</strong>)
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
