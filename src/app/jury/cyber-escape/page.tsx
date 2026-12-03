import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { LOCKS, MISSION } from "@/app/cyber-escape/_lib/mission";
import { REPORT } from "@/app/cyber-escape/_lib/report";
import { MISSION_URL, REPORT_IDEAS, SECURITY_URL, SHORTCUT_URL, WALKTHROUGH } from "./guide";

// Jury Hub — the solution guide to the Cyber Escape game (docs/JURY_HUB_SPEC.md),
// for the judges of that challenge: how each lock opens, what it teaches, and a
// shortcut to the end of the mission. Served at /jury/cyber-escape.

export const metadata: Metadata = {
  title: "Guide de résolution · Cyber Escape Challenge · Espace jury",
  description: "Comment ouvrir chacun des six verrous d’« Alerte aux Archives », ce que chacun enseigne, et un raccourci vers la fin.",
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
          «&nbsp;{MISSION}&nbsp;» est un jeu d’évasion dans les coulisses de notre musée&nbsp;: six verrous à ouvrir dans l’ordre,
          un par catégorie du défi, puis un rapport d’incident. Cette page montre comment chacun s’ouvre et ce qu’il enseigne. Tout
          est simulé&nbsp;: l’intrus, le portail et les Archives sont imaginés, et le jeu n’attaque rien.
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
                Comme un joueur&nbsp;: trois indices par verrou, demandés seulement si besoin, et une note à la fin.
              </p>
            </div>
            <div>
              <a href={SHORTCUT_URL} className={`${button} border-2 border-primary text-primary-700 hover:bg-primary-50`} data-track="Jury : raccourci">
                Voir directement la fin
              </a>
              <p className="mt-2 text-sm text-ink-muted">
                Le jeu propose d’ouvrir les six verrous dans votre navigateur. Chaque énigme et sa leçon restent visibles, et le
                rapport d’incident reste à remplir. La note est remplacée par «&nbsp;Parcours jury&nbsp;».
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

        <section aria-labelledby="verrous" className="mt-12">
          <h2 id="verrous" className="text-2xl font-extrabold tracking-tight">
            Les six verrous
          </h2>
          <ol className="mt-5 space-y-5">
            {LOCKS.map((lock, index) => {
              const guide = WALKTHROUGH[lock.id];
              return (
                <li key={lock.id}>
                  <article aria-labelledby={`verrou-${lock.id}`} className="rounded-2xl border border-line p-5 sm:p-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                      Verrou {index + 1} · {lock.field} <span lang="en">({lock.category})</span>
                    </p>
                    <h3 id={`verrou-${lock.id}`} className="mt-1 text-xl font-bold">
                      {lock.title}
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
                    <div className="mt-4 rounded-xl bg-success-50 p-4">
                      <h4 className="font-semibold text-success-700">
                        <Icon name="valide" className="mr-1.5" />
                        Ce qu’il faut retenir
                      </h4>
                      <p className="mt-1">{lock.lesson}</p>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="rapport" className="mt-12">
          <h2 id="rapport" className="text-2xl font-extrabold tracking-tight">
            Le rapport d’incident
          </h2>
          <p className="mt-2 max-w-prose text-ink-muted">
            Une fois les six verrous ouverts, la console demande un rapport, comme après une vraie attaque&nbsp;: sept questions à
            choix. Les mauvaises options sont les erreurs que les verrous ont mises en scène. Le serveur dit quelles parties revoir,
            jamais quelle option est juste. Voici l’idée attendue pour chacune.
          </p>
          <ol className="mt-5 space-y-3">
            {REPORT.map((part, index) => (
              <li key={part.part} className="rounded-xl border border-line p-4">
                <p className="font-semibold">
                  {index + 1}. {part.part}&nbsp;: {part.question}
                </p>
                <p className="mt-1 text-ink-muted">{REPORT_IDEAS[index]}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 max-w-prose text-ink-muted">
            Le rapport accepté, la console restaure les souvenirs du futur du musée, puis affiche le bilan du joueur et les six leçons
            de la nuit, avec un lien de retour au musée.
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
