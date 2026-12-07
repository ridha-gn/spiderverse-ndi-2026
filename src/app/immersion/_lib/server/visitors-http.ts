// Server only. What the four routes of the visitor register (src/app/api/visiteurs/) share: only the museum's
// own pages may call them, not too often, with a small JSON object. Every refusal is explained in French.

import { allow, clientIp } from "@/lib/logger/rate-limit";

/** Per address and per server instance: a visitor never comes near these. */
const LIMITS = {
  create: { calls: 5, windowMs: 10 * 60_000 },
  find: { calls: 10, windowMs: 60_000 },
  remove: { calls: 10, windowMs: 60_000 },
  // One call per counted room entered (ten at most per visit), and a few retries.
  progress: { calls: 60, windowMs: 60_000 },
} as const;
const BODY_MAX = 1024;

export const json = (body: unknown, status = 200) => Response.json(body, { status });
const refuse = (error: string, status: number) => json({ error }, status);

/**
 * Null when the request may go on; otherwise the answer that refuses it. `Sec-Fetch-Site` and `Origin` are
 * set by the browser, not by the page: a request sent from another site is refused.
 */
export function guard(request: Request, kind: keyof typeof LIMITS): Response | null {
  const foreign = fromElsewhere(request);
  if (foreign) return foreign;
  const { calls, windowMs } = LIMITS[kind];
  if (!allow(`visiteurs:${kind}:${clientIp(request)}`, calls, windowMs)) {
    return refuse("Trop d’essais : réessayez dans quelques minutes.", 429);
  }
  return null;
}

/** The answer that refuses a request sent from another site (null: it comes from the museum's own pages). */
export function fromElsewhere(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return refuse("Requête refusée : elle ne vient pas du musée.", 403);
  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
    try {
      if (new URL(origin).host !== host) return refuse("Requête refusée : elle ne vient pas du musée.", 403);
    } catch {
      return refuse("Requête refusée.", 403);
    }
  }
  return null;
}

/** A small JSON object (at most `max` characters), or the answer explaining why not. */
export async function body(request: Request, max = BODY_MAX): Promise<Record<string, unknown> | Response> {
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return refuse("Demande illisible.", 415);
  if (Number(request.headers.get("content-length") ?? 0) > max) return refuse("Demande trop longue.", 413);
  const text = await request.text();
  if (text.length > max) return refuse("Demande trop longue.", 413);
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    return parsed as Record<string, unknown>;
  } catch {
    return refuse("Demande illisible.", 400);
  }
}

/** A field of the request that must be text. */
export const text = (value: unknown): string => (typeof value === "string" ? value : "");
