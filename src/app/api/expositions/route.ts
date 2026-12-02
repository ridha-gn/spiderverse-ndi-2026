import { exhibitsOf, findRoom, openRooms, type Room } from "@/content/museum";
import { sources } from "@/content/sources";
import { withLogging } from "@/lib/logger";

// « API /expositions »: the museum's rooms and exhibits as JSON, from the same content files as the
// pages. It reports its errors to the logs challenge under the name « API /expositions », the
// component the logs dashboard and the jury scenario talk about.
//
// GET /api/expositions            → every open room, with its counts
// GET /api/expositions?salle=…    → one room and its exhibits
// Souvenirs du futur are listed (title, year, label) but not revealed: they are saved in the visit.

// Reads ?salle= on each request (a static route would drop the query).
export const dynamic = "force-dynamic";

const IMAGINED = "Souvenir du futur — imaginé";

function roomSummary(room: Room) {
  return {
    salle: room.slug,
    nom: room.name,
    reussites: exhibitsOf(room.slug, "reel").length,
    souvenirs: exhibitsOf(room.slug, "futur").length,
  };
}

function roomDetail(room: Room) {
  return {
    ...roomSummary(room),
    introduction: room.intro,
    oeuvres: exhibitsOf(room.slug).map((e) =>
      e.kind === "reel"
        ? {
            id: e.id,
            type: "Fait réel",
            annee: e.year,
            titre: e.title,
            cartel: e.cartel,
            source: { titre: sources[e.source].title, editeur: sources[e.source].publisher, url: sources[e.source].url },
          }
        : { id: e.id, type: IMAGINED, annee: e.year, titre: e.title },
    ),
  };
}

export const GET = withLogging("API /expositions", (request: Request) => {
  const slug = new URL(request.url).searchParams.get("salle");
  if (!slug) return Response.json({ musee: "Le Musée qui s’efface", salles: openRooms().map(roomSummary) });
  const room = findRoom(slug);
  if (!room || exhibitsOf(room.slug).length === 0) {
    return Response.json({ error: `Salle inconnue : ${slug}`, salles: openRooms().map((r) => r.slug) }, { status: 404 });
  }
  return Response.json(roomDetail(room));
});
