import { brick } from "@/app/cyber-escape/_lib/server/actions";
import { json, post, reply } from "@/app/cyber-escape/_lib/server/http";
import { BRICKS } from "@/app/cyber-escape/_lib/server/secrets";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Cyber Escape: is the USB key in this archive locker? Rate limited like an answer. */
export const POST = withLogging("Cyber Escape · Casiers", async (request: Request) => {
  const front = await post(request, "answer");
  if (front instanceof Response) return front;
  const { g, data } = front;
  const n = data.brick;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > BRICKS) return json({ error: "Numéro de casier invalide." }, 400);
  const outcome = brick(g.state, g.now, g.puzzle, n);
  // `empty`: the locker opened and holds no key (a refusal keeps it shut and has a status of its own).
  return reply(g, outcome, !outcome.ok && !outcome.status ? { empty: true } : {});
});
