import type { Metadata } from "next";
import Link from "next/link";
import { TableDuTemps } from "./_components/TableDuTemps";
import { tableCards, tableRooms } from "./_lib/deck";

export const metadata: Metadata = {
  title: "La Table du Temps",
  description: "Fait réel ou souvenir du futur ? Misez vos jetons de mémoire sur les cartes du musée, servies par Nova, une IA qui apprend où vous hésitez.",
};

// « La Table du Temps » (docs/CASINO_CHALLENGE_SPEC.md): the museum's cards, Nova the AI croupier, chips of memory.
// The deck is the museum itself (_lib/deck.ts). The same game, with the same progress, is played in the casino room
// of the 3D visit.
export default function TablePage() {
  return (
    <main id="contenu" data-component="Musée · Table du Temps" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-8">
      <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Un jeu du musée</p>
      <h1 className="mt-1 font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">La Table du Temps</h1>
      <p className="mt-4 max-w-prose text-xl leading-relaxed">
        Nova, l’IA du casino, retourne les cartes du musée. Chacune est un fait réel ou un souvenir du futur imaginé&nbsp;: à
        vous de miser sur lequel. Nova apprend où vous hésitez, et vous sert de quoi progresser.
      </p>
      <p className="mt-2 max-w-prose text-ink-muted">
        Aucun argent réel&nbsp;: les jetons de mémoire n’ont aucune valeur et restent dans votre navigateur.
      </p>
      <p className="mt-4">
        <Link
          href="/immersion?salle=casino"
          prefetch={false}
          data-track="Table : jouer en 3D"
          className="inline-flex min-h-11 items-center rounded-xl border-2 border-primary px-4 font-semibold text-primary-700 hover:bg-primary-50"
        >
          Jouer dans le musée en 3D
        </Link>
        <span className="ml-3 text-sm text-ink-muted">au Casino des Souvenirs, avec vos jetons et votre collection.</span>
      </p>
      <TableDuTemps cards={tableCards()} rooms={tableRooms()} />
    </main>
  );
}
