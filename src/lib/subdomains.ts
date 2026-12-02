// One subdomain per challenge, all served by this same app (see CLAUDE.md §3).
// The main domain spiderverse-ndi.xyz is the national subject, the museum.
//
// `home` is the page shown at the root of the subdomain. Every other path on a
// subdomain is the same app, so links between pages keep working.
// `text` is what a terminal (curl) gets at the root instead, when it differs.

export type Subdomain = { challenge: string; home?: string; text?: string };

export const SUBDOMAINS: Record<string, Subdomain> = {
  // « curl-moi ça »: like the main domain, a browser gets the museum and curl gets the text version.
  "curl-moi-ca": { challenge: "curl-moi ça" },
  // « Un café, deux sucres, trois erreurs dans les logs »: the logs dashboard (behind its login).
  "un-cafe-deux-sucres": { challenge: "Un café, deux sucres, trois erreurs dans les logs", home: "/admin/logs" },
  // Not a challenge: the Jury Hub.
  jury: { challenge: "Jury Hub", home: "/jury", text: "/terminal/jury" },
};

/** The subdomain a request came to (« jury » for jury.spiderverse-ndi.xyz), or null for the main domain. */
export function subdomainOf(host: string | null): Subdomain | null {
  const first = (host ?? "").toLowerCase().split(".")[0];
  return Object.hasOwn(SUBDOMAINS, first) ? SUBDOMAINS[first] : null;
}
