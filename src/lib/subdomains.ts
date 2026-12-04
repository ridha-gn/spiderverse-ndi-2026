// One subdomain per challenge, all served by this same app (see CLAUDE.md §3).
// The main domain spiderverse-ndi.xyz is the national subject, the museum.
//
// `home` is the page shown at the root of the subdomain. Every other path on a
// subdomain is the same app, so links between pages keep working.
// `text` is what a terminal (curl) gets at the root instead, when it differs.

// `pages` are the challenge's own pages, given a short address on its subdomain:
// cyber-escape.spiderverse-ndi.xyz/mission is /cyber-escape/mission, and the long
// address on that subdomain sends to the short one. The main domain keeps the long ones.

export type Subdomain = { challenge: string; home?: string; text?: string; pages?: readonly string[] };

export const SUBDOMAINS: Record<string, Subdomain> = {
  // « curl-moi ça »: like the main domain, a browser gets the museum and curl gets the text version.
  "curl-moi-ca": { challenge: "curl-moi ça" },
  // « Un café, deux sucres, trois erreurs dans les logs »: the challenge's own entry page,
  // which leads to the dashboard (behind its login) and to the museum it watches.
  "un-cafe-deux-sucres": { challenge: "Un café, deux sucres, trois erreurs dans les logs", home: "/un-cafe-deux-sucres" },
  // « Cyber Escape Challenge »: the challenge's own entry page, which leads to the mission.
  "cyber-escape": { challenge: "Cyber Escape Challenge", home: "/cyber-escape", pages: ["mission", "securite"] },
  // « All in sur l’expérience utilisateur »: the museum's casino, each game at a short address (all-in.…/poker).
  "all-in": {
    challenge: "All in sur l’expérience utilisateur",
    home: "/table",
    pages: ["poker", "des", "roulette", "jackpot", "collection", "progression"],
  },
  // « Casse-site »: Le Mur de l’Oubli, the museum's brick-breaker.
  "casse-site": { challenge: "Casse-site", home: "/mur" },
  // « Conforme by design »: the whole site is the challenge, so its root is the live audience statistics
  // (the last step of the jury's test visit); the legal notice and the privacy policy are linked from every page.
  conforme: { challenge: "Conforme by design", home: "/statistiques" },
  // Not a challenge: the Jury Hub.
  jury: { challenge: "Jury Hub", home: "/jury", text: "/terminal/jury" },
};

/** The subdomain a request came to (« jury » for jury.spiderverse-ndi.xyz), or null for the main domain. */
export function subdomainOf(host: string | null): Subdomain | null {
  const first = (host ?? "").toLowerCase().split(".")[0];
  return Object.hasOwn(SUBDOMAINS, first) ? SUBDOMAINS[first] : null;
}

const firstSegment = (pathname: string) => pathname.split("/")[1] ?? "";

/** On a challenge's subdomain, the app's page behind a short address (/mission → /cyber-escape/mission), or null. */
export function pageOf(site: Subdomain, pathname: string): string | null {
  if (!site.home || !site.pages?.includes(firstSegment(pathname))) return null;
  return `${site.home}${pathname}`;
}

/** On a challenge's subdomain, the short address for a long one (/cyber-escape/mission → /mission, /cyber-escape → /), or null. */
export function shortOf(site: Subdomain, pathname: string): string | null {
  if (!site.home || !site.pages) return null;
  if (pathname === site.home || pathname === `${site.home}/`) return "/";
  if (!pathname.startsWith(`${site.home}/`)) return null;
  const rest = pathname.slice(site.home.length);
  return site.pages.includes(firstSegment(rest)) ? rest : null;
}
