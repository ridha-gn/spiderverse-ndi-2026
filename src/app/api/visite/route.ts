// « Visiter à deux »: a visitor creates a shared visit of the 3D museum. They get its code (for the link they
// share) and the secret token of their own seat. The first name and the code are never logged.

import { checkVisitName, newSeatToken } from "@/app/immersion/_lib/visite";
import { guard, json } from "@/app/immersion/_lib/server/visite-http";
import { presenceStore } from "@/app/immersion/_lib/server/visite-store";
import { body, text } from "@/app/immersion/_lib/server/visitors-http";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visite à deux · API", async (request: Request) => {
  const refused = guard(request, "create");
  if (refused) return refused;
  const asked = await body(request);
  if (asked instanceof Response) return asked;
  const name = checkVisitName(text(asked.name));
  if (!name.ok) return json({ error: name.error }, 400);
  const token = newSeatToken();
  const created = await presenceStore().create(name.name, token, new Date());
  if (!created.ok) return json({ error: "Impossible de créer la visite pour le moment." }, 503);
  return json({ code: created.code, seat: created.seat, token }, 201);
});
