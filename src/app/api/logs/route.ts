import { log } from "@/lib/logger";
import { allow, clientIp } from "@/lib/logger/rate-limit";
import {
  LIMITS,
  isLogLevel,
  sanitizeBreadcrumbs,
  sanitizeContext,
  truncate,
} from "@/lib/logger/shared";

export const dynamic = "force-dynamic";

/** Per IP and per server instance. */
const RATE_LIMIT = { calls: 30, windowMs: 60_000 };

/**
 * Receives errors captured in the browser (src/lib/logger/client.ts).
 * Accepts only small, well-formed payloads and never echoes data back.
 */
export async function POST(request: Request): Promise<Response> {
  if (!allow(`logs:${clientIp(request)}`, RATE_LIMIT.calls, RATE_LIMIT.windowMs)) {
    return new Response(null, { status: 429 });
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > LIMITS.body) return new Response(null, { status: 413 });

  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > LIMITS.body) return new Response(null, { status: 413 });
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return new Response(null, { status: 400 });
  }

  const component = truncate(body.component, LIMITS.component);
  const message = truncate(body.message, LIMITS.message);
  if (!isLogLevel(body.level) || !component || !message) {
    return new Response(null, { status: 400 });
  }

  await log(body.level, component, message, sanitizeContext(body.context), {
    source: "client",
    route: truncate(body.route, LIMITS.route),
    userAction: truncate(body.userAction, LIMITS.userAction),
    breadcrumbs: sanitizeBreadcrumbs(body.breadcrumbs),
    sessionId: truncate(body.sessionId, LIMITS.sessionId),
    userAgent: request.headers.get("user-agent"),
  });

  return new Response(null, { status: 204 });
}
