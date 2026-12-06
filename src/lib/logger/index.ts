// Server-side logger. Every caught error in server code goes through here
// (CLAUDE.md §4.7). Browser code uses ./client instead.
//
// Golden rule: logging must never crash the app. Every function below swallows
// its own failures and falls back to console output.

import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { logEvents } from "@/db/schema";
import { fingerprint } from "./fingerprint";
import {
  LIMITS,
  TRACKING_HEADERS,
  describeError,
  readBreadcrumbHeader,
  sanitizeBreadcrumbs,
  sanitizeContext,
  truncate,
  type LogLevel,
  type LogMeta,
} from "./shared";

export type { LogLevel, LogMeta } from "./shared";

/** Retention: keep at most this many rows, and nothing older than this many days. */
export const RETENTION = { maxRows: 10_000, maxDays: 30 } as const;
/** Fraction of inserts that also run the (cheap) retention clean-up. */
const PRUNE_PROBABILITY = 0.05;

/**
 * Stores one event. Never throws.
 * @example await log("error", "API /questions", "Réponse vide de la base", { table: "questions" })
 */
export async function log(
  level: LogLevel,
  component: string,
  message: string,
  context?: Record<string, unknown> | null,
  meta: LogMeta = {},
): Promise<void> {
  const safeComponent = truncate(component, LIMITS.component) ?? "Inconnu";
  const safeMessage = truncate(message, LIMITS.message) ?? "(message vide)";

  // Always mirror to the platform logs (Vercel → Logs) as a second copy.
  // Voluntary demo errors are mirrored as info so they never look like an outage.
  const line = `[${level}] ${safeComponent}: ${safeMessage}`;
  if (meta.demo) console.info(`[démo volontaire] ${line}`);
  else if (level === "error") console.error(line);
  else if (level === "warning") console.warn(line);
  else console.info(line);

  try {
    await getDb()
      .insert(logEvents)
      .values({
        timestamp: meta.timestamp ?? new Date(),
        level,
        component: safeComponent,
        message: safeMessage,
        fingerprint: fingerprint(safeComponent, safeMessage),
        route: truncate(meta.route, LIMITS.route),
        userAction: truncate(meta.userAction, LIMITS.userAction),
        breadcrumbs: sanitizeBreadcrumbs(meta.breadcrumbs),
        userAgent: truncate(meta.userAgent, LIMITS.userAgent),
        context: sanitizeContext(context),
        requestId: truncate(meta.requestId, 64),
        sessionId: truncate(meta.sessionId, LIMITS.sessionId),
        source: meta.source ?? "server",
        scenarioId: meta.scenarioId ?? null,
      });
    if (Math.random() < PRUNE_PROBABILITY) await pruneLogs();
  } catch (storeError) {
    console.error("[logger] could not store the event above:", describeError(storeError).message);
  }
}

/** Logs a caught exception with its stack. Never throws. */
export async function logError(
  component: string,
  error: unknown,
  meta: LogMeta & { context?: Record<string, unknown> } = {},
): Promise<void> {
  const { message, stack, name, wrapper } = describeError(error);
  const { context, ...rest } = meta;
  await log("error", component, message, { ...context, errorName: name, wrapper, stack: stack?.slice(0, 2000) }, rest);
}

export const logger = {
  error: (component: string, message: string, context?: Record<string, unknown>, meta?: LogMeta) =>
    log("error", component, message, context, meta),
  warn: (component: string, message: string, context?: Record<string, unknown>, meta?: LogMeta) =>
    log("warning", component, message, context, meta),
  info: (component: string, message: string, context?: Record<string, unknown>, meta?: LogMeta) =>
    log("info", component, message, context, meta),
  exception: logError,
};

/**
 * Retention: deletes rows older than 30 days, rows beyond the newest 10,000,
 * and jury-scenario runs older than one day. Never throws.
 */
export async function pruneLogs(): Promise<void> {
  try {
    const db = getDb();
    await db.execute(sql`
      delete from log_events where scenario_id in (
        select id from scenarios where started_at < now() - interval '1 day')`);
    await db.execute(sql`delete from scenarios where started_at < now() - interval '1 day'`);
    await db.execute(
      sql`delete from log_events where timestamp < now() - make_interval(days => ${RETENTION.maxDays})`,
    );
    await db.execute(sql`
      delete from log_events where id in (
        select id from log_events order by timestamp desc offset ${RETENTION.maxRows})`);
  } catch (error) {
    console.error("[logger] retention clean-up failed:", describeError(error).message);
  }
}

export class TimeoutError extends Error {
  constructor(what: string, ms: number) {
    super(`Délai dépassé : ${what} a pris plus de ${ms} ms`);
    this.name = "TimeoutError";
  }
}

/** Rejects with a TimeoutError if `promise` takes longer than `ms`. */
export async function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(what, ms)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Who sent this request and what they did just before (from browser headers). */
export function requestMeta(request: Request): LogMeta {
  const breadcrumbs = readBreadcrumbHeader(request.headers.get(TRACKING_HEADERS.breadcrumbs));
  const lastClick = breadcrumbs?.findLast((c) => c.type !== "page");
  return {
    route: `${request.method} ${new URL(request.url).pathname}`,
    userAgent: request.headers.get("user-agent"),
    sessionId: request.headers.get(TRACKING_HEADERS.session),
    breadcrumbs,
    userAction: lastClick ? `clic : ${lastClick.label}` : null,
  };
}

type RouteHandler<C> =(request: Request, context: C) => Promise<Response> | Response;

/**
 * Components whose refusals are staged on purpose and must not be logged: the Cyber Escape's fake
 * portal answers 403 and 404 pages as part of the game (docs/CYBER_ESCAPE_SPEC.md).
 */
const STAGED_REFUSALS: ReadonlySet<string> = new Set(["Cyber Escape · Portail"]);

/** The `error` text of a JSON error answer, if there is one. Never throws. */
async function errorText(response: Response): Promise<string | null> {
  try {
    if (!response.headers.get("content-type")?.includes("application/json")) return null;
    const body: unknown = await response.clone().json();
    const text = body && typeof body === "object" ? (body as { error?: unknown }).error : null;
    return typeof text === "string" ? text : null;
  } catch {
    return null;
  }
}

/**
 * A handler that answered an error without throwing: a refused request (4xx) is stored as a warning,
 * an error answer (5xx) as an error, with the reason the API gave. Never throws.
 */
export async function logErrorResponse(component: string, request: Request, response: Response, meta: LogMeta = {}): Promise<void> {
  try {
    const { status } = response;
    if (status < 400 || STAGED_REFUSALS.has(component)) return;
    const reason = await errorText(response);
    const what = status >= 500 ? "Réponse en erreur" : "Requête refusée";
    await log(
      status >= 500 ? "error" : "warning",
      component,
      `${what} (${status})${reason ? ` : ${reason}` : ""}`,
      { kind: "http", status },
      { ...requestMeta(request), ...meta },
    );
  } catch (error) {
    console.error("[logger] could not record an error answer:", describeError(error).message);
  }
}

/**
 * Wraps a route handler: any thrown error is logged (with route, request id
 * and user agent) and turned into a clean JSON 500 instead of a crash.
 * Error answers the handler returns itself (4xx, 5xx) are logged too.
 *
 * @example export const GET = withLogging("API /questions", async (req) => { ... })
 */
export function withLogging<C>(component: string, handler: RouteHandler<C>): RouteHandler<C> {
  return async (request, context) => {
    const requestId = crypto.randomUUID();
    try {
      const response = await handler(request, context);
      if (response.status >= 400) await logErrorResponse(component, request, response, { requestId });
      return response;
    } catch (error) {
      await logError(component, error, { ...requestMeta(request), requestId });
      return Response.json(
        { error: "Une erreur est survenue. Elle a été enregistrée.", requestId },
        { status: 500 },
      );
    }
  };
}
