import type { Metadata } from "next";
import { QUESTIONS, allSouvenirs, exhibitsOf, openRooms } from "@/content/museum";
import { displayFont } from "@/lib/fonts";
import { tableCards, tableRooms } from "../(app)/table/_lib/data/deck";
import { Immersion } from "./_components/Immersion";

export const metadata: Metadata = {
  title: "Visite immersive",
  description:
    "Entrez dans le musée en trois dimensions : marchez dans la rotonde, montez jusqu’au portail qui montre tout le musée en miniature, poussez la porte des cinq salles et examinez chaque œuvre de près.",
};

/** Immersive visit: the same museum and the same content, explored in first person. */
export default function ImmersionPage() {
  const rooms = openRooms();

  return (
    <div className={`theme-toile ${displayFont.variable}`}>
      <Immersion
        rooms={rooms.map((r) => ({ slug: r.slug, name: r.name, intro: r.intro, open: true }))}
        exhibits={rooms.flatMap((r) => exhibitsOf(r.slug))}
        questions={QUESTIONS}
        souvenirIds={allSouvenirs().map((e) => e.id)}
        tableCards={tableCards()}
        tableRooms={tableRooms()}
      />
    </div>
  );
}
