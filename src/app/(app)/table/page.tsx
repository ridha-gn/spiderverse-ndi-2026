import type { Metadata } from "next";
import { findRoom, openRooms, exhibitsOf } from "@/content/museum";
import { sources } from "@/content/sources";
import { TableDuTemps, type TableCard } from "./_components/TableDuTemps";

export const metadata: Metadata = {
  title: "La Table du Temps",
  description: "Fait réel ou souvenir du futur ? Misez vos jetons de mémoire sur les cartes du musée, servies par un croupier qui apprend où vous hésitez.",
};

// « La Table du Temps » (docs/CASINO_CHALLENGE_SPEC.md): the museum's cards, a croupier, chips of memory.
// The deck is the museum itself: every exhibit of every open room, real and imagined.
export default function TablePage() {
  const rooms = openRooms().map((room) => ({ slug: room.slug, name: room.name }));
  const cards: TableCard[] = openRooms().flatMap((room) =>
    exhibitsOf(room.slug).map((exhibit) => {
      const source = sources[exhibit.source];
      return {
        id: exhibit.id,
        room: exhibit.room,
        roomName: findRoom(exhibit.room)?.name ?? "",
        kind: exhibit.kind,
        year: exhibit.year,
        title: exhibit.title,
        cartel: exhibit.cartel,
        icon: exhibit.icon,
        seed: exhibit.seed ?? null,
        source: { publisher: source.publisher, title: source.title, url: source.url, english: source.lang === "en" },
      };
    }),
  );

  return (
    <main id="contenu" data-component="Musée · Table du Temps" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-8">
      <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Un jeu du musée</p>
      <h1 className="mt-1 font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">La Table du Temps</h1>
      <p className="mt-4 max-w-prose text-xl leading-relaxed">
        Le croupier retourne les cartes du musée. Chacune est un fait réel ou un souvenir du futur imaginé&nbsp;: à vous de
        miser sur lequel. Il apprend où vous hésitez, et vous sert de quoi progresser.
      </p>
      <p className="mt-2 max-w-prose text-ink-muted">
        Aucun argent réel&nbsp;: les jetons de mémoire n’ont aucune valeur et restent dans votre navigateur.
      </p>
      <TableDuTemps cards={cards} rooms={rooms} />
    </main>
  );
}
