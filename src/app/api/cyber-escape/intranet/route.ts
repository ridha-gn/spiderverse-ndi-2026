import { visit } from "@/app/cyber-escape/_lib/intranet";
import { withLogging } from "@/lib/logger";
import { allow, clientIp } from "@/lib/logger/rate-limit";

export const dynamic = "force-dynamic";

const RATE_LIMIT = { calls: 90, windowMs: 60_000 };

/**
 * Cyber Escape, lock 1: one page of the pretend maintenance portal (?path=/robots.txt).
 * Always 200 with the page as JSON: the « 403 » and « 404 » belong to the pretend site, not to ours.
 */
export const GET = withLogging("Cyber Escape · Portail", async (request: Request) => {
  if (!allow(`cyber-portail:${clientIp(request)}`, RATE_LIMIT.calls, RATE_LIMIT.windowMs)) {
    return Response.json({ error: "Trop de pages demandées en une minute. Soufflez un instant." }, { status: 429 });
  }
  const path = new URL(request.url).searchParams.get("path") ?? "/";
  return Response.json(visit(path), { headers: { "Cache-Control": "no-store" } });
});
