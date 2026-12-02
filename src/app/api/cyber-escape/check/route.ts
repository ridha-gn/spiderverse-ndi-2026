import { ANSWER_MAX, isRight } from "@/app/cyber-escape/_lib/answers";
import { isLockId } from "@/app/cyber-escape/_lib/mission";
import { withLogging } from "@/lib/logger";
import { allow, clientIp } from "@/lib/logger/rate-limit";

export const dynamic = "force-dynamic";

/** Per IP and per server instance: plenty for a player, too slow to try every answer. */
const RATE_LIMIT = { calls: 20, windowMs: 60_000 };
const BODY_MAX = 400;

/**
 * Cyber Escape: is this the right answer for this lock? Answers « oui » or « non », nothing else:
 * the right answer is never sent back, and a wrong one is not echoed.
 */
export const POST = withLogging("Cyber Escape · Réponse", async (request: Request) => {
  if (!allow(`cyber:${clientIp(request)}`, RATE_LIMIT.calls, RATE_LIMIT.windowMs)) {
    return Response.json({ error: "Trop d’essais en une minute. Soufflez un instant, puis réessayez." }, { status: 429 });
  }

  let body: { lock?: unknown; answer?: unknown };
  try {
    const text = await request.text();
    if (text.length > BODY_MAX) return Response.json({ error: "Réponse trop longue." }, { status: 413 });
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed;
  } catch {
    return Response.json({ error: "Demande illisible." }, { status: 400 });
  }

  if (!isLockId(body.lock) || typeof body.answer !== "string" || body.answer.length > ANSWER_MAX) {
    return Response.json({ error: "Demande incomplète." }, { status: 400 });
  }
  return Response.json({ ok: isRight(body.lock, body.answer) }, { headers: { "Cache-Control": "no-store" } });
});
