import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { withLogging } from "@/lib/logger";
import { allow, clientIp } from "@/lib/logger/rate-limit";

export const dynamic = "force-dynamic";

/**
 * « Déclencher une erreur » (logs challenge, feature 6).
 * Runs a query on a table that does not exist: a genuine database error,
 * caught by withLogging(), stored in log_events, and harmless.
 */
export const POST = withLogging("Démo · Erreur en direct", async (request) => {
  if (!allow(`demo:${clientIp(request)}`, 10, 60_000)) {
    return Response.json({ error: "Trop d’essais, réessayez dans une minute." }, { status: 429 });
  }
  await getDb().execute(sql`select * from table_volontairement_absente`);
  return Response.json({ ok: true }); // never reached
});
