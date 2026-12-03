import { login } from "@/app/cyber-escape/_lib/server/actions";
import { cookieHeader } from "@/app/cyber-escape/_lib/server/session";
import { foreign, game, limited } from "@/app/cyber-escape/_lib/server/http";
import { loginPage } from "@/app/cyber-escape/_lib/server/web";
import { withLogging } from "@/lib/logger";
import { html } from "../../_lib";

export const dynamic = "force-dynamic";

const BODY_MAX = 400;

/**
 * Cyber Escape, Web Security: the admin login, checked on the server against the game's fake account.
 * Right: the challenge is solved and the browser goes to the panel. Wrong: the form again, and the
 * Oblivion Meter drops. The answer is never echoed, only the login typed (letters and dots only).
 */
export const POST = withLogging("Cyber Escape · Portail", async (request: Request) => {
  const g = game(request);
  if (g instanceof Response) return g;
  const refused = foreign(request) ?? limited(g.ip, "answer");
  if (refused) return refused;
  const text = await request.text();
  if (text.length > BODY_MAX) return html(loginPage("Demande trop longue."), 413);
  const form = new URLSearchParams(text);
  const user = form.get("identifiant") ?? "";
  const password = form.get("motdepasse") ?? "";
  const outcome = login(g.state, g.now, g.puzzle, user.slice(0, 60), password.slice(0, 60));
  const cookie = { "Set-Cookie": cookieHeader(outcome.state, g.key) };
  if (outcome.ok) return new Response(null, { status: 303, headers: { Location: "/escape/admin", "Cache-Control": "no-store", ...cookie } });
  const message = outcome.status === 409 ? `${outcome.message} Entrez d’abord dans la salle de sécurité du musée.` : (outcome.message ?? "Connexion refusée.");
  return html(loginPage(message, user), outcome.status === 409 ? 409 : 401, cookie);
});
