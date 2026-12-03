import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { CHALLENGES, MISSION } from "@/app/cyber-escape/_lib/game";
import { MISSION_URL, SECURITY_URL, SHORTCUT_URL, WALKTHROUGH } from "./guide";

// Jury Hub — the solution guide to the Cyber Escape game (docs/JURY_HUB_SPEC.md),
// for the judges of that challenge: how each of the three challenges is solved, what it
// teaches, and a shortcut to the end of the mission. Served at /jury/cyber-escape.

export const metadata: Metadata = {
  title: "Guide de résolution · Cyber Escape Challenge · Espace jury",
  description: "Comment résoudre les trois défis de «\u00a0L’Effaceur\u00a0», ce que chacun enseigne, et un raccourci vers la fin.",
  // For the judges: the game is more fun for players who have not read it.
  robots: { index: false, follow: false },
};

const button = "inline-flex min-h-11 items-center justify-center rounded-xl px-5 font-semibold";

export default function CyberEscapeGuidePage() {
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/jury" className="flex min-h-11 items-center gap-3 font-bold">
            <Logo />
            Espace jury
          </Link>
          <a href={MISSION_URL} className="flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4">
            Le jeu
          </a>
        </div>
      </header>

      <main id="contenu" className="mx-auto max-w-4xl px-4 py-10">
        <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Pour le jury du défi · Cyber Escape Challenge</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Guide de résolution</h1>
        <p className="mt-4 max-w-prose text-lg text-ink-muted">
          «&nbsp;{MISSION}&nbsp;» est un jeu d’évasion dans la salle de sécurité de notre musée&nbsp;: trois défis dans l’ordre (sécurité
          web, investigation numérique, sécurité réseau), puis le code d’arrêt à la porte de sortie. Cette page montre comment chacun se
          résout et ce qu’il enseigne, sans écrire les réponses&nbsp;: elles sont calculées sur le serveur à partir d’une clé secrète, et
          l’équipe peut les afficher avec <code>npm run escape:solutions</code>. Tout est simulé&nbsp;: L’Effaceur, le portail et les
          Archives sont imaginés, et le jeu n’attaque rien.
        </p>

        <section aria-labelledby="essayer" className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="essayer" className="text-xl font-bold">
            <Icon name="lecture" className="mr-2 text-primary-700" />
            Deux façons d’essayer
          </h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <div>
              <a href={MISSION_URL} className={`${button} bg-primary text-white hover:bg-primary-700`} data-track="Jury : jouer la mission">
                Jouer la mission
              </a>
              <p className="mt-2 text-sm text-ink-muted">
                Comme un joueur&nbsp;: trois indices par défi, demandés seulement si besoin, et un score à la fin. Un mode sans chrono est proposé.
              </p>
            </div>
            <div>
              <a href={SHORTCUT_URL} className={`${button} border-2 border-primary text-primary-700 hover:bg-primary-50`} data-track="Jury : raccourci">
                Voir directement la fin
              </a>
              <p className="mt-2 text-sm text-ink-muted">
                Le jeu propose d’ouvrir les trois défis dans votre navigateur, sans chrono. Chaque équipement et sa leçon restent visibles.
                Le code d’arrêt se lit dans les journaux du pare-feu, et la porte de sortie reste à ouvrir. Pas de score.
              </p>
            </div>
          </div>
          <p className="mt-5 text-sm">
            <Icon name="bouclier" className="mr-1.5 text-primary-700" />
            Les réponses sont vérifiées sur le serveur et ne sont jamais envoyées au navigateur&nbsp;:{" "}
            <a href={SECURITY_URL} className="font-semibold text-primary-700 underline underline-offset-4">
              comment ce jeu est protégé
            </a>
            .
          </p>
        </section>

        <section aria-labelledby="defis" className="mt-12">
          <h2 id="defis" className="text-2xl font-extrabold tracking-tight">
            Les trois défis
          </h2>
          <ol className="mt-5 space-y-5">
            {CHALLENGES.map((challenge, index) => {
              const guide = WALKTHROUGH[challenge.id];
              return (
                <li key={challenge.id}>
                  <article aria-labelledby={`defi-${challenge.id}`} className="rounded-2xl border border-line p-5 sm:p-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                      Défi {index + 1} · {challenge.field} <span lang="en">({challenge.category})</span> · {challenge.equipment}
                    </p>
                    <h3 id={`defi-${challenge.id}`} className="mt-1 text-xl font-bold">
                      {challenge.title}
                    </h3>
                    <p className="mt-2 text-ink-muted">
                      <span className="font-semibold text-ink">Ce qu’il met en scène&nbsp;: </span>
                      {guide.stages}
                    </p>
                    <h4 className="mt-4 font-semibold">Résolution</h4>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5">
                      {guide.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    <p className="mt-3 text-ink-muted">
                      <span className="font-semibold text-ink">Ensuite&nbsp;: </span>
                      {guide.then}
                    </p>
                    <div className="mt-4 rounded-xl bg-success-50 p-4">
                      <h4 className="font-semibold text-success-700">
                        <Icon name="valide" className="mr-1.5" />
                        Ce qu’il faut retenir
                      </h4>
                      <p className="mt-1">{challenge.lesson}</p>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
          <p className="mt-5 max-w-prose text-ink-muted">
            La porte ouverte, le jeu affiche le onzième souvenir du musée («&nbsp;L’Archive inviolable&nbsp;», 2043, imaginé), le badge
            «&nbsp;Archiviste certifié&nbsp;» (11 souvenirs sur 11), le score calculé par le serveur et les trois leçons de la nuit.
          </p>
        </section>

        <p className="mt-12">
          <Link href="/jury" className={`${button} border border-line hover:bg-surface`}>
            Retour à l’espace jury
          </Link>
        </p>
      </main>

      <footer className="border-t border-line bg-surface">
        <p className="mx-auto max-w-4xl px-4 py-6 text-sm text-ink-muted">Nuit de l’Info 2026 · équipe Spiderverse · code sous licence MIT</p>
      </footer>
    </div>
  );
}
