// A returning visitor types their visitor ID (on another device): the register finds their badge. The ID
// travels in the body, never in the address, and is never logged.

import { normaliseCode } from "@/app/immersion/_lib/visitor";
import { body, guard, json, text } from "@/app/immersion/_lib/server/visitors-http";
import { visitorStore } from "@/app/immersion/_lib/server/visitors-store";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visiteurs · API", async (request: Request) => {
  const refused = guard(request, "find");
  if (refused) return refused;
  const asked = await body(request);
  if (asked instanceof Response) return asked;
  const code = normaliseCode(text(asked.code));
  if (!code.ok) return json({ error: code.error }, 400);
  const visitor = await visitorStore().find(code.code, new Date());
  return visitor ? json(visitor) : json({ error: "Aucun badge ne porte ce numéro." }, 404);
});
