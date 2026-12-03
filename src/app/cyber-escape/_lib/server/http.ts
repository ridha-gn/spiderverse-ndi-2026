// Server only. What every route of the game does before and after a move: find the key, read the signed
// cookie, refuse requests from other sites, read a small JSON body, slow down guessing, and send the new
// state back in the cookie.

import { allow, clientIp } from "@/lib/logger/rate-limit";
import { logger } from "@/lib/logger";
import { toView, cookieHeader, freshState, readCookie, unseal, type State } from "./session";
import { escapeKey, puzzle, type Puzzle } from "./secrets";

export type Game = { key: Buffer; puzzle: Puzzle; state: State; now: number; ip: string };

/** Per address and per server instance: plenty for a player, too slow to try every answer. */
export const LIMITS = {
  answer: { calls: 30, windowMs: 60_000 },
  command: { calls: 120, windowMs: 60_000 },
  read: { calls: 240, windowMs: 60_000 },
} as const;

const NO_STORE = { "Cache-Control": "no-store" };

export function json(body: unknown, status = 200, state?: State, key?: Buffer): Response {
  const headers = new Headers(NO_STORE);
  if (state && key) headers.append("Set-Cookie", cookieHeader(state, key));
  return Response.json(body, { status, headers });
}

/** The game for this request, or the response to send instead (no key configured). */
export function game(request: Request): Game | Response {
  const found = escapeKey();
  if (!found) {
    void logger.error("Cyber Escape · Configuration", "Aucune clé : ESCAPE_SECRET et DATABASE_URL sont absents.");
    return json({ error: "Le jeu n’est pas configuré sur ce serveur." }, 503);
  }
  const state = unseal(readCookie(request), found.key) ?? freshState();
  return { key: found.key, puzzle: puzzle(found.key), state, now: Date.now(), ip: clientIp(request) };
}

/** Too many requests of this kind from this address in the last minute? */
export function limited(ip: string, kind: keyof typeof LIMITS): Response | null {
  const { calls, windowMs } = LIMITS[kind];
  if (allow(`cyber-escape:${kind}:${ip}`, calls, windowMs)) return null;
  return json({ error: "Trop d’essais en une minute. Soufflez un instant, puis réessayez." }, 429);
}

/**
 * A move must come from the game's own pages: a request sent by another site is refused (the cookie is
 * SameSite=Strict anyway). `Sec-Fetch-Site` and `Origin` are set by the browser, not by the page.
 */
export function foreign(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return json({ error: "Requête refusée\u00a0: elle ne vient pas du jeu." }, 403);
  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    try {
      if (new URL(origin).host !== host) return json({ error: "Requête refusée\u00a0: elle ne vient pas du jeu." }, 403);
    } catch {
      return json({ error: "Requête refusée." }, 403);
    }
  }
  return null;
}

const BODY_MAX = 600;

/** A small JSON object, or a response explaining why not. */
export async function body(request: Request): Promise<Record<string, unknown> | Response> {
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return json({ error: "Demande illisible." }, 415);
  const text = await request.text();
  if (text.length > BODY_MAX) return json({ error: "Demande trop longue." }, 413);
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    return parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Demande illisible." }, 400);
  }
}

/** The answer to a move: the new view, what to say, and the new state in the cookie. */
export function reply(g: Game, outcome: { state: State; ok: boolean; message?: string; status?: number }, extra: object = {}): Response {
  return json({ ok: outcome.ok, message: outcome.message, ...extra, view: toView(outcome.state, g.now, g.puzzle) }, outcome.status ?? 200, outcome.state, g.key);
}

/** The usual front of a POST route: key, origin, rate limit, body. */
export async function post(request: Request, kind: keyof typeof LIMITS): Promise<{ g: Game; data: Record<string, unknown> } | Response> {
  const g = game(request);
  if (g instanceof Response) return g;
  const refused = foreign(request) ?? limited(g.ip, kind);
  if (refused) return refused;
  const data = await body(request);
  if (data instanceof Response) return data;
  return { g, data };
}

export const text = (value: unknown, max: number): string | null => (typeof value === "string" && value.length <= max ? value : null);
