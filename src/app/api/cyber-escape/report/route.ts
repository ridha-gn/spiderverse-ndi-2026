import { wrongInReport } from "@/app/cyber-escape/_lib/answers";
import { isReportAnswers } from "@/app/cyber-escape/_lib/report";
import { withLogging } from "@/lib/logger";
import { allow, clientIp } from "@/lib/logger/rate-limit";

export const dynamic = "force-dynamic";

/** The same allowance as the locks, and counted with them: one report is one try. */
const RATE_LIMIT = { calls: 20, windowMs: 60_000 };
const BODY_MAX = 200;

/**
 * Cyber Escape: is the incident report right? Answers with the positions of the questions to look at
 * again (`wrong`), never with the right options.
 */
export const POST = withLogging("Cyber Escape · Rapport", async (request: Request) => {
  if (!allow(`cyber:${clientIp(request)}`, RATE_LIMIT.calls, RATE_LIMIT.windowMs)) {
    return Response.json({ error: "Trop d’essais en une minute. Soufflez un instant, puis réessayez." }, { status: 429 });
  }

  let answers: unknown;
  try {
    const text = await request.text();
    if (text.length > BODY_MAX) return Response.json({ error: "Rapport trop long." }, { status: 413 });
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    answers = (parsed as { answers?: unknown }).answers;
  } catch {
    return Response.json({ error: "Demande illisible." }, { status: 400 });
  }

  if (!isReportAnswers(answers)) return Response.json({ error: "Rapport incomplet." }, { status: 400 });
  const wrong = wrongInReport(answers);
  return Response.json({ ok: wrong.length === 0, wrong }, { headers: { "Cache-Control": "no-store" } });
});
