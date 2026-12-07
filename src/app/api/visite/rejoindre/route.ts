// « Visiter à deux »: a friend opens the link and takes a seat in the visit, with the first name shown above
// their head. Up to four visitors per visit.

import { checkVisitName, newSeatToken } from "@/app/immersion/_lib/visite";
import { guard, json, refusal, visitBody } from "@/app/immersion/_lib/server/visite-http";
import { presenceStore } from "@/app/immersion/_lib/server/visite-store";
import { text } from "@/app/immersion/_lib/server/visitors-http";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visite à deux · API", async (request: Request) => {
  const refused = guard(request, "join");
  if (refused) return refused;
  const asked = await visitBody(request, { token: false });
  if (asked instanceof Response) return asked;
  const name = checkVisitName(text(asked.fields.name));
  if (!name.ok) return json({ error: name.error }, 400);
  const token = newSeatToken();
  const joined = await presenceStore().join(asked.code, name.name, token, new Date());
  if (!joined.ok) return refusal(joined.reason);
  return json({ code: joined.code, seat: joined.seat, token }, 201);
});
