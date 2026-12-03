import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exhibitsOf, findExhibit, findRoom, nextRoom, openRooms, questionFor } from "@/content/museum";
import { ExhibitCard } from "../../_components/ExhibitCard";
import { SouvenirCard } from "../../_components/SouvenirCard";

type Params = Promise<{ salle: string }>;

export function generateStaticParams() {
  return openRooms().map((room) => ({ salle: room.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const room = findRoom((await params).salle);
  return { title: room?.name ?? "Salle" };
}

// One room: the real successes first, then the souvenirs du futur to save.
export default async function RoomPage({ params }: { params: Params }) {
  const room = findRoom((await params).salle);
  if (!room) notFound();
  const reels = exhibitsOf(room.slug, "reel");
  const futurs = exhibitsOf(room.slug, "futur");
  if (reels.length + futurs.length === 0) notFound();

  const rooms = openRooms();
  const position = rooms.findIndex((r) => r.slug === room.slug) + 1;
  const next = nextRoom(room.slug);

  return (
    <main id="contenu" data-component="Musée · Salle" className="mx-auto w-full max-w-3xl px-4 pb-16 pt-8">
      <p className="text-ink-muted">
        <Link href="/salles" className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4">
          Plan du musée
        </Link>{" "}
        · Salle {position} sur {rooms.length}
      </p>
      <h1 className="mt-2 font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">{room.name}</h1>
      <p className="mt-4 max-w-prose text-xl leading-relaxed">{room.intro}</p>

      <section aria-labelledby="reels-title" className="mt-12">
        <h2 id="reels-title" className="font-display text-3xl font-extrabold">
          Les réussites
        </h2>
        <div className="mt-6 space-y-12">
          {reels.map((exhibit) => (
            <ExhibitCard key={exhibit.id} exhibit={exhibit} />
          ))}
        </div>
      </section>

      {futurs.length > 0 && (
        <section aria-labelledby="futurs-title" className="mt-16">
          <h2 id="futurs-title" className="font-display text-3xl font-extrabold">
            Souvenirs du futur
          </h2>
          <p className="mt-2 max-w-prose text-lg text-ink-muted">
            Voici ce que nous avons aperçu en 2046. Ces souvenirs sont imaginés, et ils s’effacent&nbsp;: à vous de
            les sauver.
          </p>
          <div className="mt-6 space-y-8">
            {futurs.map((exhibit) => {
              const question = questionFor(exhibit.id);
              const about = question ? findExhibit(question.about) : undefined;
              if (!question || !about) return null;
              return <SouvenirCard key={exhibit.id} exhibit={exhibit} question={question} aboutTitle={about.title} />;
            })}
          </div>
        </section>
      )}

      <aside aria-labelledby="table-title" className="mt-14 rounded-2xl border-2 border-warning bg-warning-50 p-5">
        <h2 id="table-title" className="font-display text-xl font-extrabold">
          Fait réel ou souvenir du futur&nbsp;?
        </h2>
        <p className="mt-1">
          Les cartes de cette salle vous attendent au Casino des Souvenirs&nbsp;: misez vos jetons virtuels, et Nova, l’IA du casino, vous servira
          ce qui vous fait hésiter.
        </p>
        <Link
          href="/table"
          data-track={`Casino des Souvenirs depuis ${room.name}`}
          className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4"
        >
          Entrer au Casino des Souvenirs
        </Link>
      </aside>

      <nav aria-label="Suite de la visite" className="mt-10 border-t border-line pt-6">
        {next ? (
          <Link
            href={`/salles/${next.slug}`}
            data-track={`Salle suivante : ${next.name}`}
            className="inline-flex min-h-12 items-center rounded-xl bg-primary px-6 py-3 text-lg font-semibold text-white hover:bg-primary-700"
          >
            Salle suivante&nbsp;: {next.name}
          </Link>
        ) : (
          <Link
            href="/billet"
            data-track="Terminer la visite"
            className="inline-flex min-h-12 items-center rounded-xl bg-primary px-6 py-3 text-lg font-semibold text-white hover:bg-primary-700"
          >
            Terminer la visite
          </Link>
        )}
      </nav>
    </main>
  );
}
