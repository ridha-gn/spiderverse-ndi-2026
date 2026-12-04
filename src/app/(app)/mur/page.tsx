import type { Metadata } from "next";
import { exhibitsOf, findExhibit, openRooms } from "@/content/museum";
import { sources } from "@/content/sources";
import { MurDeLOubli, type PowerFact, type WallBrick, type WallRoom } from "./_components/MurDeLOubli";
import { POWERS } from "./_lib/wall";

export const metadata: Metadata = {
  title: "Le Mur de l’Oubli",
  description: "Un casse-briques dans le musée : chaque brique est un objet du musée. Cassez le mur de l’oubli pour sauver les souvenirs du futur.",
};

// « Le Mur de l'Oubli » (docs/CASSE_SITE_SPEC.md): the challenge « Casse-site », inside the museum.
// The wall is built from the museum's own content: one row per room, one brick per exhibit.
export default function MurPage() {
  const rooms: WallRoom[] = openRooms().map((room) => ({
    slug: room.slug,
    name: room.name,
    souvenirs: exhibitsOf(room.slug, "futur").map((e) => ({ id: e.id, title: e.title })),
  }));
  const bricks: WallBrick[] = openRooms().flatMap((room) =>
    exhibitsOf(room.slug).map((e) => ({ id: e.id, room: e.room, kind: e.kind, year: e.year, title: e.title, icon: e.icon })),
  );
  const powers: PowerFact[] = Object.entries(POWERS).flatMap(([id, power]) => {
    const exhibit = findExhibit(id);
    if (!exhibit) return [];
    const source = sources[exhibit.source];
    return [
      {
        id,
        power,
        room: exhibit.room,
        title: exhibit.title,
        year: exhibit.year,
        cartel: exhibit.cartel,
        source: { publisher: source.publisher, title: source.title, url: source.url, english: source.lang === "en" },
      },
    ];
  });

  return (
    <main id="contenu" data-component="Musée · Mur de l’Oubli" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-8">
      <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Un jeu du musée</p>
      <h1 className="mt-1 font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">Le Mur de l’Oubli</h1>
      <p className="mt-4 max-w-prose text-xl leading-relaxed">
        L’oubli a muré le musée. Chaque brique est l’un de ses objets, rangés salle par salle&nbsp;: cassez le mur pour les
        retrouver, et rendre à chaque salle ses souvenirs du futur.
      </p>
      <MurDeLOubli bricks={bricks} rooms={rooms} powers={powers} />
    </main>
  );
}
