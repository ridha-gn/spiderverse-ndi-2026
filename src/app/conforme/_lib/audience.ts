// « Conforme by design » — the site's own audience measurement, privacy by design.
//
// A page view is three facts and nothing else: when, which of our sites, which page. No cookie, nothing
// written in the browser, no identifier, no IP address or user agent stored: the request's address is used
// only in memory to slow down floods, and its user agent only to leave robots out. The only thing read in the
// browser is the visitor's own refusal (OPT_OUT_KEY), to respect it: keeping a choice is exempt (art. 82).
// Counting therefore needs no consent and the statistics are anonymous from the start.
//
// This file is shared by the browser (the beacon) and the server (the API and the statistics page).

import { SUBDOMAINS } from "@/lib/subdomains";

/** One page view, as stored. */
export type Hit = { at: Date; site: string; path: string };

/** How long page views are kept. The CNIL allows 25 months for exempt audience data; we keep 13. */
export const RETENTION_MONTHS = 13;

/** The browser setting that turns counting off on this device (a choice, kept like the other preferences). */
export const OPT_OUT_KEY = "musee-audience-off";

/** The API the beacon posts to. */
export const AUDIENCE_API = "/api/audience";

/** Pages that are never counted: the team's own tools. */
const PRIVATE = /^\/(admin|api|terminal)(\/|$)/;

/** The first segment of every page of the app that can be visited. Anything else is not counted (no free text on the public page). */
const FIRST_SEGMENTS = new Set([
  "",
  "salles",
  "billet",
  "mur",
  "table",
  "immersion",
  "jury",
  "cyber-escape",
  "un-cafe-deux-sucres",
  "interface",
  "mentions-legales",
  "confidentialite",
  "statistiques",
  // Short addresses on the Cyber Escape subdomain.
  "mission",
  "securite",
]);

/**
 * The page to count, from the path the browser sent, or null when it is not one of ours.
 * Query strings and fragments are never kept (they could carry anything).
 */
export function pageOf(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 120) return null;
  const path = raw.split(/[?#]/)[0].toLowerCase().replace(/\/+$/, "") || "/";
  if (!path.startsWith("/") || PRIVATE.test(path)) return null;
  const segments = path.split("/").slice(1);
  if (segments.length > 3 || !FIRST_SEGMENTS.has(segments[0])) return null;
  if (!segments.every((s, i) => (i === 0 && s === "") || /^[a-z0-9-]{1,40}$/.test(s))) return null;
  return path;
}

/** Which of our sites a request came to, from its Host header: « musee » for the main domain, else the subdomain's name. */
export function siteOf(host: string | null): string {
  const first = (host ?? "").toLowerCase().split(":")[0].split(".")[0];
  return Object.hasOwn(SUBDOMAINS, first) ? first : "musee";
}

/** Robots, previews and automated browsers: not visitors. The user agent is read for this test only, never stored. */
export function isRobot(userAgent: string | null): boolean {
  if (!userAgent) return true;
  return /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|scrapy/i.test(userAgent);
}

/** A readable name for a site, for the statistics page. */
export function siteName(site: string): string {
  return site === "musee" ? "spiderverse-ndi.xyz" : `${site}.spiderverse-ndi.xyz`;
}
