// The museum's register of visitors: a new visitor chooses a name at the reception of the 3D visit, and gets a
// visitor ID for their badge. The name and the ID are never logged.

import { checkName } from "@/app/immersion/_lib/visitor";
import { body, guard, json, text } from "@/app/immersion/_lib/server/visitors-http";
import { visitorStore } from "@/app/immersion/_lib/server/visitors-store";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visiteurs · API", async (request: Request) => {
  const refused = guard(request, "create");
  if (refused) return refused;
  const asked = await body(request);
  if (asked instanceof Response) return asked;
  const name = checkName(text(asked.name));
  if (!name.ok) return json({ error: name.error }, 400);
  return json(await visitorStore().create(name.name, new Date()), 201);
});
