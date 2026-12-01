import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { logError, withTimeout } from "@/lib/logger";

// Always run on request; never cache a health check.
export const dynamic = "force-dynamic";

/** Used by the Jury Hub « En ligne » badge and the uptime monitor. */
export async function GET(request: Request) {
  const time = new Date().toISOString();
  try {
    await withTimeout(getDb().execute(sql`select 1`), 5000, "la requête de santé à la base");
    return Response.json({ status: "ok", db: true, time });
  } catch (error) {
    await logError("API /health", error, { route: "GET /api/health", userAgent: request.headers.get("user-agent") });
    return Response.json({ status: "error", db: false, time }, { status: 503 });
  }
}
