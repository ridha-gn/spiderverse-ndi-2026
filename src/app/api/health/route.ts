import { neon } from "@neondatabase/serverless";

// Always run on request; never cache a health check.
export const dynamic = "force-dynamic";

export async function GET() {
  const time = new Date().toISOString();
  const url = process.env.DATABASE_URL;

  if (!url) {
    return Response.json({ status: "error", db: false, time, error: "DATABASE_URL is not set" }, { status: 503 });
  }

  try {
    const sql = neon(url);
    await sql`select 1`;
    return Response.json({ status: "ok", db: true, time });
  } catch (error) {
    console.error("[health] database check failed", error);
    return Response.json({ status: "error", db: false, time }, { status: 503 });
  }
}
