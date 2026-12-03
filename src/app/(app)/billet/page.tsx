import { ARCHIVE_MEMORY } from "@/app/cyber-escape/_lib/game";
import type { Metadata } from "next";
import { allSouvenirs, exhibitsOf, findRoom, openRooms } from "@/content/museum";
import { sources, type SourceId } from "@/content/sources";
import { Ticket } from "../_components/Ticket";

export const metadata: Metadata = { title: "Votre billet" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Exit of the museum: the visit summary and every source (docs/MUSEUM_SPEC.md §5).
export default async function TicketPage({ searchParams }: { searchParams: SearchParams }) {
  const souvenirs = allSouvenirs().map((e) => ({
    id: e.id,
    title: e.title,
    year: e.year,
    room: e.room,
    roomName: findRoom(e.room)?.name ?? "",
  }));

  // A shared link looks like /billet?s=espace-f1,espace-f2. Only known ids are kept.
  const raw = (await searchParams).s;
  // The 11th, « L’Archive inviolable », comes from the Cyber Escape Challenge.
  const shared = typeof raw === "string" ? raw.split(",").filter((id) => id === ARCHIVE_MEMORY.id || souvenirs.some((s) => s.id === id)) : null;

  const usedSources = [
    ...new Set<SourceId>(openRooms().flatMap((room) => exhibitsOf(room.slug).map((e) => e.source))),
  ];

  return (
    <main id="contenu" className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
        {shared ? "Un billet du musée" : "Votre billet"}
      </h1>
      <div className="mt-6">
        <Ticket souvenirs={souvenirs} sharedIds={shared} tableTotal={openRooms().reduce((n, room) => n + exhibitsOf(room.slug).length, 0)} />
      </div>

      <section aria-labelledby="sources-title" className="mt-14">
        <h2 id="sources-title" className="font-display text-2xl font-extrabold">
          Toutes les sources de la visite
        </h2>
        <p className="mt-1 text-ink-muted">Chaque fait réel présenté dans le musée vient de l’une de ces pages.</p>
        <ul className="mt-4 space-y-3">
          {usedSources.map((id) => {
            const source = sources[id];
            return (
              <li key={id}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary-700 underline underline-offset-4"
                >
                  {source.title}
                  <span className="sr-only"> (nouvel onglet)</span>
                </a>
                <span className="text-ink-muted">
                  {" "}
                  — {source.publisher}
                  {source.lang === "en" && " (en anglais)"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
