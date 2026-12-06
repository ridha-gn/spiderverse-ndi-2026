// A visitor with a personal badge enters a new room of the 3D visit, or earns the MVP card in the Archives
// Oubliées: the register adds it to their badge (never removes anything) and answers with their new level.
// The ID travels in the body, never in the address, and is never logged.

import { COUNTED_ROOMS } from "@/app/immersion/_lib/progress";
import { normaliseCode } from "@/app/immersion/_lib/visitor";
import { body, guard, json, text } from "@/app/immersion/_lib/server/visitors-http";
import { visitorStore } from "@/app/immersion/_lib/server/visitors-store";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

const UNREADABLE = "Progression illisible.";

export const POST = withLogging("Musée · Visiteurs · API", async (request: Request) => {
  const refused = guard(request, "progress");
  if (refused) return refused;
  const asked = await body(request);
  if (asked instanceof Response) return asked;
  const code = normaliseCode(text(asked.code));
  if (!code.ok) return json({ error: code.error }, 400);
  const { rooms, mvp } = asked;
  if (!Array.isArray(rooms) || rooms.some((id) => typeof id !== "string") || typeof mvp !== "boolean") {
    return json({ error: UNREADABLE }, 400);
  }
  // Rooms that do not count (or do not exist) are ignored, not refused: an older page may send them.
  const counted = COUNTED_ROOMS.filter((id) => rooms.includes(id));
  const visitor = await visitorStore().progress(code.code, { rooms: counted, mvp }, new Date());
  return visitor ? json(visitor) : json({ error: "Aucun badge ne porte ce numéro." }, 404);
});
