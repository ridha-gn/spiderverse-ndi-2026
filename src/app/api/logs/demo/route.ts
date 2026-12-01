import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { logError, requestMeta } from "@/lib/logger";
import { allow, clientIp } from "@/lib/logger/rate-limit";

export const dynamic = "force-dynamic";

const COMPONENT = "Démo · Erreur en direct";

/**
 * « Déclencher une erreur » (logs challenge, feature 6).
 * Runs a query on a table that does not exist: a genuine database error,
 * caught and stored in log_events like any other, so it shows up on the
 * dashboard within seconds. Because it is voluntary, the endpoint answers
 * 202 and mirrors it to the platform logs as info: Vercel monitoring and
 * uptime checks never see a fake outage.
 */
export async function POST(request: Request): Promise<Response> {
  if (!allow(`demo:${clientIp(request)}`, 10, 60_000)) {
    return Response.json({ error: "Trop d’essais, réessayez dans une minute." }, { status: 429 });
  }
  const requestId = crypto.randomUUID();
  try {
    await getDb().execute(sql`select * from table_volontairement_absente`);
    return Response.json({ triggered: false }, { status: 200 }); // not expected
  } catch (error) {
    await logError(COMPONENT, error, { ...requestMeta(request), requestId, demo: true });
    return Response.json({ triggered: true, requestId }, { status: 202 });
  }
}
