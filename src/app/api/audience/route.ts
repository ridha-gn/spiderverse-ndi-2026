// « Conforme by design »: receives one page view from the site's beacon (src/app/conforme/_components/AudienceBeacon.tsx).
// Stores when, which site, which page. The IP address is used in memory only, to slow down floods; the user
// agent only to leave robots out. Neither is stored. Answers 204 whatever happens: the page never waits on it.

import { audienceStore } from "@/app/conforme/_lib/server/store";
import { isRobot, pageOf, siteOf } from "@/app/conforme/_lib/audience";
import { logError } from "@/lib/logger";
import { allow, clientIp } from "@/lib/logger/rate-limit";

export const dynamic = "force-dynamic";

/** Per address and per server instance: a person browsing never comes near it. */
const RATE_LIMIT = { calls: 60, windowMs: 60_000 };
const MAX_BODY = 300;

const done = () => new Response(null, { status: 204 });

export async function POST(request: Request): Promise<Response> {
  // Only our own pages count: a request from another site is ignored.
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return new Response(null, { status: 403 });
  if (!allow(`audience:${clientIp(request)}`, RATE_LIMIT.calls, RATE_LIMIT.windowMs)) return new Response(null, { status: 429 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return new Response(null, { status: 413 });

  let path: string | null = null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return new Response(null, { status: 413 });
    path = pageOf((JSON.parse(text) as { path?: unknown })?.path);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!path || isRobot(request.headers.get("user-agent"))) return done();

  try {
    await audienceStore().record({ at: new Date(), site: siteOf(request.headers.get("host")), path });
  } catch (error) {
    await logError("Conforme · Mesure d’audience", error);
  }
  return done();
}
