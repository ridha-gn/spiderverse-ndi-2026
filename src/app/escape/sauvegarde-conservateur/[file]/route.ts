import { escapeKey, puzzle } from "@/app/cyber-escape/_lib/server/secrets";
import { BACKUP, forbidden } from "@/app/cyber-escape/_lib/server/web";
import { withLogging } from "@/lib/logger";
import { html, plain } from "../../_lib";

export const dynamic = "force-dynamic";

/** Cyber Escape, Web Security: one file of the curator's backup folder. A name is a key of a fixed list: no file is read. */
export const GET = withLogging("Cyber Escape · Portail", async (_request: Request, context: { params: Promise<{ file: string }> }) => {
  const { file } = await context.params;
  const entry = BACKUP.find((f) => f.name === file);
  if (!entry) return html("<!doctype html><title>404 Not Found</title><h1>404 Not Found</h1>", 404);
  if (entry.status === 403 || !entry.body) return html(forbidden(), 403);
  const found = escapeKey();
  if (!found) return html("<h1>503</h1>", 503);
  return plain(entry.body(puzzle(found.key)), 200, entry.type);
});
