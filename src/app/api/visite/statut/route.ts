// « Visiter à deux »: can this visit be joined now? Answered before the first name is asked, so that a wrong,
// expired or full link is explained at once. Changes nothing.

import { MAX_VISITORS } from "@/app/immersion/_lib/visite";
import { guard, json, refusal, visitBody } from "@/app/immersion/_lib/server/visite-http";
import { presenceStore } from "@/app/immersion/_lib/server/visite-store";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visite à deux · API", async (request: Request) => {
  const refused = guard(request, "join");
  if (refused) return refused;
  const asked = await visitBody(request, { token: false });
  if (asked instanceof Response) return asked;
  const status = await presenceStore().status(asked.code, new Date());
  if (!status.ok) return refusal(status.reason);
  return json({ code: asked.code, count: status.count, max: MAX_VISITORS });
});
