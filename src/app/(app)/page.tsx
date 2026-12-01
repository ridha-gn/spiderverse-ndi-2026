import type { Metadata } from "next";
import Link from "next/link";
import { ROOMS, exhibitsOf, openRooms } from "@/content/museum";
import { KindBadge } from "./_components/KindBadge";
import { Rotunda } from "./_components/Rotunda";

export const metadata: Metadata = {
  title: { absolute: "Le Musée qui s’efface — Spiderverse, Nuit de l’Info 2026" },
  description:
    "Un musée des réussites de l’Humanité, de 2006 à 2046 : des faits réels et sourcés, et des souvenirs du futur à sauver.",
};

// Entrance of the museum (docs/MUSEUM_SPEC.md §5).
export default function EntrancePage() {
  const first = openRooms()[0];

  return (
    <main id="contenu" data-component="Musée · Entrée" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10 sm:pt-16">
      <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl">
        Le Musée qui s’efface
      </h1>

      {/* 2006 → 2026 is solid history; 2026 → 2046 fades: the whole idea in one line. */}
      <svg viewBox="0 0 600 58" className="mt-8 h-auto w-full max-w-2xl" aria-hidden="true">
        <line x1="8" y1="14" x2="300" y2="14" stroke="#14172B" strokeWidth="4" strokeLinecap="round" />
        <line x1="312" y1="14" x2="592" y2="14" stroke="#4F46E5" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 12" />
        <circle cx="8" cy="14" r="7" fill="#14172B" />
        <circle cx="300" cy="14" r="7" fill="#14B8A6" stroke="#14172B" strokeWidth="2" />
        <circle cx="592" cy="14" r="7" fill="#fff" stroke="#4F46E5" strokeWidth="2" strokeDasharray="3 3" />
        <text x="0" y="52" fontSize="24" fontWeight="700" fill="#14172B">2006</text>
        <text x="300" y="52" textAnchor="middle" fontSize="24" fontWeight="700" fill="#14172B">2026</text>
        <text x="600" y="52" textAnchor="end" fontSize="24" fontWeight="700" fill="#4338CA">2046</text>
      </svg>

      <div className="mt-8 max-w-prose space-y-3 text-xl leading-relaxed">
        <p>Nous revenons d’un bref voyage en 2046. Là-bas, l’humanité a trouvé comment vivre et grandir intelligemment.</p>
        <p>Mais nos souvenirs du futur s’effacent déjà.</p>
        <p>
          Parcourez les réussites de ces vingt dernières années, et aidez-nous à sauver ce que nous avons vu avant
          qu’il ne soit trop tard.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
        {first && (
          <Link
            href={`/salles/${first.slug}`}
            data-track="Commencer la visite"
            className="inline-flex min-h-12 items-center rounded-xl bg-primary px-6 py-3 text-lg font-semibold text-white hover:bg-primary-700"
          >
            Commencer la visite
          </Link>
        )}
        <Link
          href="/immersion"
          data-track="Visite immersive en 3D"
          className="inline-flex min-h-12 items-center rounded-xl border-2 border-ink px-5 py-3 text-lg font-semibold hover:bg-surface"
        >
          Visite immersive en 3D
        </Link>
        <Link
          href="/salles"
          data-track="Voir le plan du musée"
          className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4"
        >
          Voir le plan du musée
        </Link>
      </div>

      <section aria-labelledby="rotunda-title" className="mt-16">
        <h2 id="rotunda-title" className="font-display text-2xl font-extrabold">
          Ou choisissez une salle
        </h2>
        <div className="mt-4">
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
      </section>

      <section aria-labelledby="legend-title" className="mt-14 max-w-3xl">
        <h2 id="legend-title" className="font-display text-2xl font-extrabold">
          Deux sortes d’œuvres
        </h2>
        <dl className="mt-4 space-y-5">
          <div>
            <dt>
              <KindBadge kind="reel" />
            </dt>
            <dd className="mt-2 text-lg">
              Une réussite qui a vraiment eu lieu entre 2006 et 2026. Chaque fait est accompagné de sa source, que vous
              pouvez consulter.
            </dd>
          </div>
          <div>
            <dt>
              <KindBadge kind="futur" />
            </dt>
            <dd className="mt-2 text-lg">
              Un futur possible, entre 2027 et 2046, que nous avons imaginé à partir de recherches bien réelles
              d’aujourd’hui. Répondez à une question pour sauver chaque souvenir.
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
