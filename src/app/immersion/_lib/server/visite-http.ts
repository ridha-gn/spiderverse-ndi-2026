// Server only. What the routes of « Visiter à deux » (src/app/api/visite/) share: only the museum's own pages may
// call them, not too often, with a small JSON object. The visit code travels in the body, never in the address,
// so it stays out of the logs. Every refusal is explained in French.

import { allow, clientIp } from "@/lib/logger/rate-limit";
import { GAME_MAX, REFUSALS, SIGNAL_MAX, isSeatToken, normaliseVisitCode, type Refusal } from "../visite";
import { body, fromElsewhere, json } from "./visitors-http";

/**
 * Per server instance. The address is only a key in memory for a minute, never stored. Friends often share one
 * address (the same Wi-Fi), so the updates are counted per seat first, and only loosely per address.
 */
const LIMITS = {
  create: { calls: 6, windowMs: 10 * 60_000 },
  // Checking a code and joining: a handful per visit, and too few to guess codes (32⁴ of them).
  join: { calls: 30, windowMs: 60_000 },
  // About 4–5 updates a second while moving (VISIT_TIMES.active), up to 7 during « Le Mur à deux » plus the
  // urgent ones (a save, a loss): 900 a minute leaves room for retries.
  seat: { calls: 900, windowMs: 60_000 },
  // Four visitors behind one address.
  address: { calls: 3600, windowMs: 60_000 },
  leave: { calls: 30, windowMs: 60_000 },
} as const;

export { json };

const TOO_MANY = "Trop de requêtes : réessayez dans un instant.";
const refuse = (error: string, status: number) => json({ error }, status);

/** Null when the request may go on; otherwise the answer that refuses it. */
export function guard(request: Request, kind: Exclude<keyof typeof LIMITS, "seat" | "address">): Response | null {
  const foreign = fromElsewhere(request);
  if (foreign) return foreign;
  const { calls, windowMs } = LIMITS[kind];
  return allow(`visite:${kind}:${clientIp(request)}`, calls, windowMs) ? null : refuse(TOO_MANY, 429);
}

/** The same for an update of a seat: counted per seat, then per address. */
export function guardSeat(request: Request, token: string): Response | null {
  const foreign = fromElsewhere(request);
  if (foreign) return foreign;
  const seat = allow(`visite:seat:${token}`, LIMITS.seat.calls, LIMITS.seat.windowMs);
  const address = allow(`visite:address:${clientIp(request)}`, LIMITS.address.calls, LIMITS.address.windowMs);
  return seat && address ? null : refuse(TOO_MANY, 429);
}

/** The HTTP status of each refusal. */
const STATUS: Record<Refusal, number> = { unknown: 404, expired: 410, full: 409, gone: 410 };

/** A refusal: its words for the visitor, and its reason for the page. */
export const refusal = (reason: Refusal) => json({ error: REFUSALS[reason], reason }, STATUS[reason]);

/** The request's JSON object with a valid visit code (and token, when asked), or the answer explaining why not. */
export async function visitBody(
  request: Request,
  needs: { token: boolean; game?: boolean },
): Promise<{ code: string; token: string; fields: Record<string, unknown> } | Response> {
  // An update may carry a side of « Le Mur à deux » (8 KB at most) and the direct link's signal beside its pose.
  const fields = await body(request, needs.game ? GAME_MAX + SIGNAL_MAX + 1024 : undefined);
  if (fields instanceof Response) return fields;
  const code = normaliseVisitCode(fields.code);
  if (!code) return refuse("Un code de visite s’écrit avec quatre lettres ou chiffres, comme K7QP.", 400);
  const token = needs.token ? fields.token : "";
  if (needs.token && !isSeatToken(token)) return refuse("Demande illisible.", 400);
  return { code, token: token as string, fields };
}
