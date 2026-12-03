import Link from "next/link";
import type { ReactNode } from "react";

// « Casino des Souvenirs — 2046 » (docs/CASINO_CHALLENGE_SPEC.md): the museum's games of chance and knowledge.
// The header stays the same on every game; each game has its own address, and the same game, with the same
// chips and collection, is played in the casino room of the 3D visit.
export default function CasinoLayout({ children }: { children: ReactNode }) {
  return (
    <main id="contenu" data-component="Musée · Casino des Souvenirs" className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8">
      <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Un jeu du musée</p>
      <h1 className="mt-1 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">Casino des Souvenirs — 2046</h1>
      <p className="mt-3 max-w-prose text-xl leading-relaxed">Jouez, découvrez et explorez les souvenirs de demain.</p>
      <p className="mt-2 max-w-prose font-semibold text-ink-muted">Jetons virtuels&nbsp;: aucun argent réel. Ils n’ont aucune valeur et ne s’achètent pas.</p>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Link
          href="/immersion?salle=casino"
          prefetch={false}
          data-track="Casino : jouer en 3D"
          className="inline-flex min-h-11 items-center rounded-xl border-2 border-primary px-4 font-semibold text-primary-700 hover:bg-primary-50"
        >
          Entrer dans le casino en 3D
        </Link>
        <span className="text-sm text-ink-muted">avec vos jetons et votre collection.</span>
      </p>
      {children}
    </main>
  );
}
