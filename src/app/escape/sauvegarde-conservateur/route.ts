import { escapeKey, puzzle } from "@/app/cyber-escape/_lib/server/secrets";
import { backupIndex } from "@/app/cyber-escape/_lib/server/web";
import { withLogging } from "@/lib/logger";
import { html } from "../_lib";

export const dynamic = "force-dynamic";

/** Cyber Escape, Web Security: the curator's backup folder, listed by a careless web server (« autoindex »). */
export const GET = withLogging("Cyber Escape · Portail", () => {
  const found = escapeKey();
  if (!found) return html("<h1>503</h1>", 503);
  return html(backupIndex(puzzle(found.key)));
});
