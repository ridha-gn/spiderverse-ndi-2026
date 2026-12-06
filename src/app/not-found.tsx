import type { Metadata } from "next";
import Link from "next/link";
import { openRooms } from "@/content/museum";
import { NotFoundReport } from "@/lib/logger/NotFoundReport";
import { Jeton } from "./(app)/table/_components/Jeton";
import { RandomRoom } from "./(app)/table/_components/RandomRoom";

export const metadata: Metadata = { title: "Rien ne va plus" };

// The site's 404, in the colours of the « Casino des Souvenirs » (docs/CASINO_CHALLENGE_SPEC.md, casino bonus).
export default function NotFound() {
  const rooms = openRooms().map((room) => ({ slug: room.slug, name: room.name }));
  return (
    <main id="contenu" data-component="Musée · Page introuvable" className="flex min-h-dvh items-center justify-center bg-night px-4 py-16 text-white">
      <NotFoundReport component="Musée · Page introuvable" />
      <div className="max-w-xl text-center">
        <Jeton className="mx-auto size-16" />
        <p className="mt-6 text-sm font-bold uppercase tracking-widest text-lavender">Erreur 404</p>
        <h1 className="mt-2 font-display text-5xl font-extrabold tracking-tight">Rien ne va plus</h1>
        <p className="mt-4 text-lg text-mist">
          La bille est tombée sur une case vide&nbsp;: cette page n’existe pas, ou plus. Les souvenirs, eux, vous attendent toujours.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 font-semibold text-ink hover:bg-lavender">
            Retour au musée
          </Link>
          <Link href="/table" className="inline-flex min-h-11 items-center rounded-xl bg-warning px-5 font-semibold text-ink hover:bg-white">
            Le Casino des Souvenirs
          </Link>
          <RandomRoom rooms={rooms} />
        </div>
      </div>
    </main>
  );
}
