import type { Metadata } from "next";
import Link from "next/link";
import { ROOMS, exhibitsOf } from "@/content/museum";
import { Rotunda } from "../_components/Rotunda";

export const metadata: Metadata = { title: "Plan du musée" };

// Free visit: every room, in any order (docs/MUSEUM_SPEC.md §5).
export default function MuseumPlanPage() {
  return (
    <main id="contenu" data-component="Musée · Plan" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Plan du musée</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">
        Visitez les salles dans l’ordre que vous voulez. Dans chaque salle, des réussites bien réelles et des
        souvenirs du futur à sauver.
      </p>
      <div className="mt-8">
        <Rotunda
          rooms={ROOMS.map((room) => ({
            slug: room.slug,
            name: room.name,
            icon: room.icon,
            reel: exhibitsOf(room.slug, "reel").length,
            futur: exhibitsOf(room.slug, "futur").length,
          }))}
        />
      </div>
      <h2 className="mt-12 font-display text-2xl font-extrabold">Toutes les salles</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {ROOMS.map((room) => {
          const reel = exhibitsOf(room.slug, "reel").length;
          const futur = exhibitsOf(room.slug, "futur").length;
          const open = reel + futur > 0;
          const body = (
            <>
              <span className="block font-display text-2xl font-extrabold">{room.name}</span>
              <span className="mt-1 block text-ink-muted">{room.intro}</span>
              <span className={`mt-3 block font-semibold ${open ? "text-primary-700" : "text-ink-muted"}`}>
                {open
                  ? `${reel} réussite${reel > 1 ? "s" : ""} · ${futur} souvenir${futur > 1 ? "s" : ""} à sauver`
                  : "Bientôt ouverte"}
              </span>
            </>
          );
          return (
            <li key={room.slug}>
              {open ? (
                <Link
                  href={`/salles/${room.slug}`}
                  data-track={`Entrer : ${room.name}`}
                  className="block h-full rounded-2xl border-2 border-ink p-5 hover:bg-surface"
                >
                  {body}
                </Link>
              ) : (
                <div className="h-full rounded-2xl border-2 border-dashed border-line p-5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
