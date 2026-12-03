import { brick } from "@/app/cyber-escape/_lib/server/actions";
import { json, post, reply } from "@/app/cyber-escape/_lib/server/http";
import { BRICKS } from "@/app/cyber-escape/_lib/server/secrets";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Cyber Escape: is the USB key behind this brick? Rate limited like an answer. */
export const POST = withLogging("Cyber Escape · Mur", async (request: Request) => {
  const front = await post(request, "answer");
  if (front instanceof Response) return front;
  const { g, data } = front;
  const n = data.brick;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > BRICKS) return json({ error: "Numéro de brique invalide." }, 400);
  return reply(g, brick(g.state, g.now, g.puzzle, n));
});
