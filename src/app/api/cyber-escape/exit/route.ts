import { exit } from "@/app/cyber-escape/_lib/server/actions";
import { json, post, reply, text } from "@/app/cyber-escape/_lib/server/http";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Cyber Escape: the shutdown code at the exit door. Right: the mission is won, and the server computes the score. */
export const POST = withLogging("Cyber Escape · Porte", async (request: Request) => {
  const front = await post(request, "answer");
  if (front instanceof Response) return front;
  const { g, data } = front;
  const code = text(data.code, 20);
  if (code === null) return json({ error: "Code illisible." }, 400);
  return reply(g, exit(g.state, g.now, g.puzzle, code));
});
