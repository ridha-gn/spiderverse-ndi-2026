// « Visiter à deux »: a visitor leaves the visit (« Quitter la visite à deux », or the tab is closed): their row
// is deleted at once.

import { guard, visitBody } from "@/app/immersion/_lib/server/visite-http";
import { presenceStore } from "@/app/immersion/_lib/server/visite-store";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visite à deux · API", async (request: Request) => {
  const refused = guard(request, "leave");
  if (refused) return refused;
  const asked = await visitBody(request, { token: true });
  if (asked instanceof Response) return asked;
  await presenceStore().leave(asked.code, asked.token);
  return new Response(null, { status: 204 });
});
