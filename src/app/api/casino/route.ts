import { handleCasino } from "@/app/(app)/table/_lib/server/handle";
import { TOKEN_MAX, casinoKey } from "@/app/(app)/table/_lib/server/token";
import { logger, withLogging } from "@/lib/logger";
import { allow, clientIp } from "@/lib/logger/rate-limit";

export const dynamic = "force-dynamic";

/** Per IP and per server instance: far more than a player clicks, too few to hammer the server. */
const RATE_LIMIT = { calls: 120, windowMs: 60_000 };
const BODY_MAX = TOKEN_MAX + 4_000;

/**
 * « Casino des Souvenirs — 2046 »: every action of the casino (deal, bet, poker, dice, roulette, jackpot…).
 * Body: `{ token, action }`, where `token` is the sealed state the browser keeps (null on a first visit).
 * Answer: `{ token, view }`, or `{ error }`. The browser never sends chips: only what the visitor chose.
 * Nothing personal is sent or stored.
 */
export const POST = withLogging("Casino · API", async (request: Request) => {
  if (!allow(`casino:${clientIp(request)}`, RATE_LIMIT.calls, RATE_LIMIT.windowMs)) {
    return Response.json({ error: "Trop de coups en une minute. Soufflez un instant, puis rejouez." }, { status: 429 });
  }
  const key = casinoKey();
  if (!key) {
    await logger.error("Casino · API", "No CASINO_SECRET or DATABASE_URL: the casino cannot seal its games.");
    return Response.json({ error: "Le casino est fermé pour le moment." }, { status: 503 });
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > BODY_MAX) return Response.json({ error: "Demande trop longue." }, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "Demande illisible." }, { status: 400 });
  }

  const reply = handleCasino(body, { key });
  return Response.json(reply.body, { status: reply.status, headers: { "Cache-Control": "no-store" } });
});
