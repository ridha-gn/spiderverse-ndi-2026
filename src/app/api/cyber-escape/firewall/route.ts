import { block } from "@/app/cyber-escape/_lib/server/actions";
import { BUILT_IN_RULES, connections, logs, type Rule } from "@/app/cyber-escape/_lib/server/firewall";
import { game, json, limited, post, reply, text, type Game } from "@/app/cyber-escape/_lib/server/http";
import { toView } from "@/app/cyber-escape/_lib/server/session";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

function firewallView(g: Game) {
  const rules: Rule[] = [
    ...BUILT_IN_RULES,
    ...g.state.fw.map((ip, i) => ({ id: `u${i + 1}`, action: "DENY" as const, from: ip, to: "any", port: "any", note: "Ajoutée par l’Archiviste (toutes directions)", builtIn: false })),
  ];
  return { connections: connections(g.puzzle), rules, logs: logs(g.puzzle, g.state.stage.network) };
}

/** Cyber Escape, Network Security: what the firewall shows. Locked until the evidence is analysed. */
export const GET = withLogging("Cyber Escape · Pare-feu", (request: Request) => {
  const g = game(request);
  if (g instanceof Response) return g;
  const refused = limited(g.ip, "read");
  if (refused) return refused;
  if (!g.state.stage.forensics) return json({ error: "Le pare-feu reste verrouillé tant que la preuve n’est pas analysée." }, 403);
  return json({ ...firewallView(g), view: toView(g.state, g.now, g.puzzle) });
});

/** Cyber Escape, Network Security: a DENY rule for an address. Judged on the server. */
export const POST = withLogging("Cyber Escape · Pare-feu", async (request: Request) => {
  const front = await post(request, "answer");
  if (front instanceof Response) return front;
  const { g, data } = front;
  const ip = text(data.ip, 40);
  if (ip === null) return json({ error: "Adresse illisible." }, 400);
  const outcome = block(g.state, g.now, g.puzzle, ip);
  const after = { ...g, state: outcome.state };
  return reply(g, outcome, after.state.stage.forensics ? firewallView(after) : {});
});
