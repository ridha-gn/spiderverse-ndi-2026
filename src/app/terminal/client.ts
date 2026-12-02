// Who is asking? A terminal tool gets the text version of the museum, a
// browser the normal site, at the same address (challenge « curl-moi ça »).
//
// No import from Next.js: used by src/proxy.ts and tested in client.test.ts.

/** Command-line HTTP clients, recognised by the start of their User-Agent. */
const TERMINAL_AGENTS = /^(curl|wget|httpie|xh|aria2|powershell|libfetch|fetch\b|lwp-request|got\b)/i;

/**
 * True when the request comes from a terminal: a known command-line client, or any client
 * that asks for plain text and not for HTML. Browsers always ask for text/html when they open a
 * page, and their own background requests (Next.js navigation, prefetch) carry an `rsc` header.
 */
export function wantsText(headers: Headers, query?: URLSearchParams): boolean {
  if (query?.get("format") === "texte") return true;
  if (headers.has("rsc") || headers.has("next-router-prefetch")) return false;
  const agent = (headers.get("user-agent") ?? "").trim();
  const accept = (headers.get("accept") ?? "").toLowerCase();
  if (TERMINAL_AGENTS.test(agent)) return true;
  return accept.includes("text/plain") && !accept.includes("text/html");
}

/** The address to show in the commands: the host the visitor typed, reduced to safe characters. */
export function baseUrl(headers: Headers, localProtocol = "http"): string {
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "spiderverse-ndi.xyz").replace(/[^a-z0-9.:-]/gi, "");
  // Only a server on this computer answers in plain http; the site itself is always https.
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  return `${local && localProtocol === "http" ? "http" : "https"}://${host}`;
}
