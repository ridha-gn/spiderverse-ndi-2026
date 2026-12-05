// « Supprimer mon profil »: the visitor's name, ID and level are deleted at once. The answer is the same
// whether the ID existed or not, so it tells nothing about who is in the register.

import { normaliseCode } from "@/app/immersion/_lib/visitor";
import { body, guard, json, text } from "@/app/immersion/_lib/server/visitors-http";
import { visitorStore } from "@/app/immersion/_lib/server/visitors-store";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visiteurs · API", async (request: Request) => {
  const refused = guard(request, "remove");
  if (refused) return refused;
  const asked = await body(request);
  if (asked instanceof Response) return asked;
  const code = normaliseCode(text(asked.code));
  if (!code.ok) return json({ error: code.error }, 400);
  await visitorStore().remove(code.code);
  return new Response(null, { status: 204 });
});
