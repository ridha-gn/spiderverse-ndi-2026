import { jury, noTimer, reset, start } from "@/app/cyber-escape/_lib/server/actions";
import { game, json, limited, post, reply } from "@/app/cyber-escape/_lib/server/http";
import { toView } from "@/app/cyber-escape/_lib/server/session";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Cyber Escape: where the player stands (the signed cookie read back as a view: no answer in it). */
export const GET = withLogging("Cyber Escape · Session", (request: Request) => {
  const g = game(request);
  if (g instanceof Response) return g;
  const refused = limited(g.ip, "read");
  if (refused) return refused;
  return json({ view: toView(g.state, g.now, g.puzzle) });
});

/** Cyber Escape: enter the room, start again, switch the timer off, or take the judges' shortcut. */
export const POST = withLogging("Cyber Escape · Session", async (request: Request) => {
  const front = await post(request, "command");
  if (front instanceof Response) return front;
  const { g, data } = front;
  switch (data.action) {
    case "start":
      return reply(g, start(g.state, g.now, data.noTimer === true));
    case "reset": {
      const fresh = reset().state;
      return reply(g, start(fresh, g.now, data.noTimer === true));
    }
    case "no-timer":
      return reply(g, noTimer(g.state, g.now));
    case "jury":
      return reply(g, jury(g.puzzle, g.now));
    default:
      return json({ error: "Action inconnue." }, 400);
  }
});
