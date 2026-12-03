import { plug, terminal } from "@/app/cyber-escape/_lib/server/actions";
import { json, post, reply, text } from "@/app/cyber-escape/_lib/server/http";
import { evidenceFor } from "@/app/cyber-escape/_lib/server/load-evidence";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * Cyber Escape, Digital Forensics: one line typed at the forensic station's SIMULATED terminal. Nothing is
 * executed: the line is matched against a whitelist (_lib/server/terminal.ts). A password typed for unzip
 * comes apart from the line, so it is never shown back.
 */
export const POST = withLogging("Cyber Escape · Terminal", async (request: Request) => {
  const front = await post(request, "command");
  if (front instanceof Response) return front;
  const { g, data } = front;
  if (data.action === "plug") {
    const outcome = plug(g.state, g.now);
    return reply(g, outcome, { output: outcome.output ?? "" });
  }
  const line = text(data.command, 200);
  const password = data.password === undefined ? undefined : text(data.password, 80);
  if (line === null || password === null) return json({ error: "Commande trop longue." }, 400);
  const outcome = terminal(g.state, g.now, g.puzzle, evidenceFor(g.key), line, password ?? undefined);
  return reply(g, { ...outcome, ok: true }, { output: outcome.output ?? outcome.message ?? "", prompt: outcome.prompt, wrong: outcome.ok === false && !outcome.status });
});
