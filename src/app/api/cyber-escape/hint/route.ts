import { hint } from "@/app/cyber-escape/_lib/server/actions";
import { json, post, reply } from "@/app/cyber-escape/_lib/server/http";
import { isChallengeId } from "@/app/cyber-escape/_lib/game";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Cyber Escape: the next hint of a challenge. It is recorded in the session, so its cost counts in the score. */
export const POST = withLogging("Cyber Escape · Indice", async (request: Request) => {
  const front = await post(request, "command");
  if (front instanceof Response) return front;
  const { g, data } = front;
  if (!isChallengeId(data.challenge)) return json({ error: "Défi inconnu." }, 400);
  return reply(g, hint(g.state, g.now, data.challenge));
});
