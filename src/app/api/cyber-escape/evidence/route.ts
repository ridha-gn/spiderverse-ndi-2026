import { evidenceAnswer } from "@/app/cyber-escape/_lib/server/actions";
import { json, post, reply, text } from "@/app/cyber-escape/_lib/server/http";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Cyber Escape, Digital Forensics: The Eraser's session key, checked on the server. */
export const POST = withLogging("Cyber Escape · Preuve", async (request: Request) => {
  const front = await post(request, "answer");
  if (front instanceof Response) return front;
  const { g, data } = front;
  const key = text(data.sessionKey, 60);
  if (key === null) return json({ error: "Clé illisible." }, 400);
  return reply(g, evidenceAnswer(g.state, g.now, g.puzzle, key));
});
