// Types and limits shared by the server logger, the client logger and /api/logs.
// No Node-only imports here: this file is bundled for the browser too.

import type { Breadcrumb, LogLevel } from "@/db/schema";

export type { Breadcrumb, LogLevel };

export const LOG_LEVELS: readonly LogLevel[] = ["error", "warning", "info"];

export const LIMITS = {
  component: 80,
  message: 1000,
  route: 300,
  userAction: 200,
  userAgent: 400,
  sessionId: 64,
  breadcrumbs: 10,
  breadcrumbLabel: 120,
  /** Max size of the JSON `context` object, in characters. */
  context: 4000,
  /** Max size of one POST /api/logs body, in bytes. */
  body: 16_000,
} as const;

/** Extra information attached to an event (all optional). */
export type LogMeta = {
  route?: string | null;
  userAction?: string | null;
  breadcrumbs?: Breadcrumb[] | null;
  userAgent?: string | null;
  requestId?: string | null;
  sessionId?: string | null;
  source?: "server" | "client";
  scenarioId?: string | null;
  timestamp?: Date;
  /** Voluntary demo error (« Déclencher une erreur »): stored normally, mirrored to the platform logs as info. */
  demo?: boolean;
};

/** Body accepted by POST /api/logs. */
export type ClientLogPayload = {
  level: LogLevel;
  component: string;
  message: string;
  route?: string;
  userAction?: string;
  breadcrumbs?: Breadcrumb[];
  context?: Record<string, unknown>;
  sessionId?: string;
};

export function truncate(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

export function isLogLevel(value: unknown): value is LogLevel {
  return typeof value === "string" && (LOG_LEVELS as readonly string[]).includes(value);
}

/** Keeps the last 10 well-formed breadcrumbs, with bounded labels. */
export function sanitizeBreadcrumbs(value: unknown): Breadcrumb[] | null {
  if (!Array.isArray(value)) return null;
  const crumbs: Breadcrumb[] = [];
  for (const item of value.slice(-LIMITS.breadcrumbs)) {
    if (!item || typeof item !== "object") continue;
    const { at, type, label } = item as Record<string, unknown>;
    if (type !== "page" && type !== "click" && type !== "action") continue;
    const safeLabel = truncate(label, LIMITS.breadcrumbLabel);
    const date = typeof at === "string" ? new Date(at) : null;
    if (!safeLabel || !date || Number.isNaN(date.getTime())) continue;
    crumbs.push({ at: date.toISOString(), type, label: safeLabel });
  }
  return crumbs.length ? crumbs : null;
}

/** Returns the context only if it is a plain object small enough to store. */
export function sanitizeContext(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  try {
    const json = JSON.stringify(value);
    if (json.length <= LIMITS.context) return JSON.parse(json) as Record<string, unknown>;
    return { truncated: true, preview: json.slice(0, LIMITS.context - 100) };
  } catch {
    return null;
  }
}

/**
 * Headers a browser request can carry so a server-side error knows who was
 * affected and what they did just before (see clientLogger.trackingHeaders).
 */
export const TRACKING_HEADERS = { session: "x-session-id", breadcrumbs: "x-breadcrumbs" } as const;

export function readBreadcrumbHeader(value: string | null): Breadcrumb[] | null {
  if (!value || value.length > 4000) return null;
  try {
    return sanitizeBreadcrumbs(JSON.parse(decodeURIComponent(value)));
  } catch {
    return null;
  }
}

/** Turns any thrown value into a message + optional stack. */
export function describeError(error: unknown): { message: string; stack?: string; name?: string; wrapper?: string } {
  if (error instanceof Error) {
    // Libraries often wrap the real error (e.g. Drizzle: "Failed query: …"
    // with the Postgres error in `cause`). Show the root cause; keep the
    // wrapper text for the technical details.
    if (error.cause instanceof Error && error.cause.message) {
      return { message: error.cause.message, stack: error.stack, name: error.cause.name, wrapper: error.message.trim() };
    }
    return { message: error.message || error.name, stack: error.stack, name: error.name };
  }
  if (typeof error === "string") return { message: error };
  try {
    return { message: JSON.stringify(error) ?? String(error) };
  } catch {
    return { message: String(error) };
  }
}
