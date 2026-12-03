import { game, json, limited } from "@/app/cyber-escape/_lib/server/http";
import { evidenceFor } from "@/app/cyber-escape/_lib/server/load-evidence";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * Cyber Escape, Digital Forensics: the evidence file itself, for players who want to open it with their own
 * tools (exiftool, binwalk, unzip). Only once the key is out of the wall.
 */
export const GET = withLogging("Cyber Escape · Preuve", (request: Request) => {
  const g = game(request);
  if (g instanceof Response) return g;
  const refused = limited(g.ip, "read");
  if (refused) return refused;
  if (!g.state.stage.gate) return json({ error: "Vous n’avez pas encore la clé de preuve." }, 403);
  const { file } = evidenceFor(g.key);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": 'attachment; filename="photo.png"',
      "Cache-Control": "no-store",
    },
  });
});
