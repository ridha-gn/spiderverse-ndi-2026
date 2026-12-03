import { game } from "@/app/cyber-escape/_lib/server/http";
import { adminPage } from "@/app/cyber-escape/_lib/server/web";
import { withLogging } from "@/lib/logger";
import { html } from "../_lib";

export const dynamic = "force-dynamic";

/** Cyber Escape, Web Security: the admin panel, only once the login succeeded (the signed session says so). */
export const GET = withLogging("Cyber Escape · Portail", (request: Request) => {
  const g = game(request);
  if (g instanceof Response) return g;
  if (!g.state.stage.web) return new Response(null, { status: 302, headers: { Location: "/escape/archives-admin", "Cache-Control": "no-store" } });
  return html(adminPage(g.puzzle));
});
