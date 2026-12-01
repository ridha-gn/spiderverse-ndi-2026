import type { Metadata } from "next";
import { QUESTIONS, ROOMS, allSouvenirs, exhibitsOf, findRoom } from "@/content/museum";
import { displayFont } from "@/lib/fonts";
import { Immersion } from "./_components/Immersion";

export const metadata: Metadata = {
  title: "Visite immersive",
  description: "Entrez dans le musée en trois dimensions : marchez dans la rotonde et explorez la Salle Espace.",
};

// The room that already exists in 3D. The others open here as they are built.
const ROOM_3D = "espace";

/** Immersive visit: the same museum and the same content, explored in first person. */
export default function ImmersionPage() {
  const room = findRoom(ROOM_3D);
  if (!room) return null;
  const exhibits = exhibitsOf(room.slug);
  const ids = new Set(exhibits.map((e) => e.id));

  return (
    <div className={`theme-toile ${displayFont.variable}`}>
      <Immersion
        rooms={ROOMS.map((r) => ({ slug: r.slug, name: r.name, open: r.slug === ROOM_3D }))}
        room={{ slug: room.slug, name: room.name }}
        exhibits={exhibits}
        questions={QUESTIONS.filter((q) => ids.has(q.restores))}
        souvenirIds={allSouvenirs().map((e) => e.id)}
      />
    </div>
  );
}
